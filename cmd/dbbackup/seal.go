// The file format: a header, the HPKE key share, then gzip data in sealed blocks. Each block has a
// 4-byte length in front; the last one is sealed with its own label, so a file cut short, with
// blocks swapped or with bytes added is refused.
package main

import (
	"bufio"
	"bytes"
	"compress/gzip"
	"crypto/ecdh"
	"crypto/hpke"
	"encoding/binary"
	"errors"
	"fmt"
	"io"
)

const (
	header          = "MCGBAK01"
	blockSize       = 1 << 20
	sealOverhead    = 16
	encryptedSuffix = ".gz.enc"
)

var (
	suite     = hpke.DHKEM(ecdh.X25519())
	kdf       = hpke.HKDFSHA256()
	cipher    = hpke.ChaCha20Poly1305()
	moreLabel = []byte("more")
	lastLabel = []byte("last")

	errDamaged = errors.New("the backup file is damaged, incomplete or made for another key")
)

type sealer struct {
	out    io.Writer
	sender *hpke.Sender
	block  bytes.Buffer
}

func (s *sealer) Write(data []byte) (int, error) {
	written := 0
	for len(data) > 0 {
		if s.block.Len() == blockSize {
			if err := s.flush(moreLabel); err != nil {
				return written, err
			}
		}
		part := min(len(data), blockSize-s.block.Len())
		s.block.Write(data[:part])
		data = data[part:]
		written += part
	}
	return written, nil
}

func (s *sealer) flush(label []byte) error {
	sealed, err := s.sender.Seal(label, s.block.Bytes())
	if err != nil {
		return err
	}
	s.block.Reset()
	if err := binary.Write(s.out, binary.BigEndian, uint32(len(sealed))); err != nil {
		return err
	}
	_, err = s.out.Write(sealed)
	return err
}

func encrypt(out io.Writer, in io.Reader, public hpke.PublicKey) error {
	share, sender, err := hpke.NewSender(public, kdf, cipher, []byte(header))
	if err != nil {
		return err
	}
	if _, err := out.Write(append([]byte(header), share...)); err != nil {
		return err
	}
	sealed := &sealer{out: out, sender: sender}
	packed := gzip.NewWriter(sealed)
	if _, err := io.Copy(packed, in); err != nil {
		return err
	}
	if err := packed.Close(); err != nil {
		return err
	}
	return sealed.flush(lastLabel)
}

type opener struct {
	in        *bufio.Reader
	recipient *hpke.Recipient
	block     []byte
	finished  bool
}

func (o *opener) Read(data []byte) (int, error) {
	for len(o.block) == 0 {
		if o.finished {
			return 0, io.EOF
		}
		if err := o.next(); err != nil {
			return 0, err
		}
	}
	n := copy(data, o.block)
	o.block = o.block[n:]
	return n, nil
}

func (o *opener) next() error {
	var size uint32
	if err := binary.Read(o.in, binary.BigEndian, &size); err != nil || size > blockSize+sealOverhead {
		return errDamaged
	}
	sealed := make([]byte, size)
	if _, err := io.ReadFull(o.in, sealed); err != nil {
		return errDamaged
	}
	_, err := o.in.Peek(1)
	if err != nil && !errors.Is(err, io.EOF) {
		return err
	}
	label := moreLabel
	if o.finished = err != nil; o.finished {
		label = lastLabel
	}
	if o.block, err = o.recipient.Open(label, sealed); err != nil {
		return errDamaged
	}
	return nil
}

func decrypt(out io.Writer, in io.Reader, private hpke.PrivateKey) error {
	start := make([]byte, len(header)+len(private.PublicKey().Bytes()))
	if _, err := io.ReadFull(in, start); err != nil || string(start[:len(header)]) != header {
		return errDamaged
	}
	recipient, err := hpke.NewRecipient(start[len(header):], private, kdf, cipher, []byte(header))
	if err != nil {
		return errDamaged
	}
	opened := &opener{in: bufio.NewReaderSize(in, blockSize), recipient: recipient}
	packed, err := gzip.NewReader(opened)
	if err != nil {
		return errDamaged
	}
	if _, err := io.Copy(out, packed); err != nil {
		return fmt.Errorf("unpack: %w", err)
	}
	return nil
}
