// Continuous backup of Postgres. It runs next to pg_receivewal and pg_basebackup in the backup
// container and is also the tool that reads the archive during a restore.
//
//	dbbackup keygen <private key file>   writes a new private key, prints the public key
//	dbbackup run                         streams changes and takes a daily full copy
//	dbbackup open <file.enc>             writes the decrypted, unpacked file to stdout
//	dbbackup fetch <directory> <name>    the same for one change file (restore_command)
//	dbbackup pick <directory> <moment>   prints the full copy a restore to that moment starts from
//	dbbackup healthy                     exits 0 while the archive is up to date
//
// Files are packed with gzip and encrypted for BACKUP_PUBLIC_KEY, so this machine cannot read its
// own archive; open and fetch need the private key file named by BACKUP_PRIVATE_KEY_FILE.
package main

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
)

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	if err := command(ctx, os.Args[1:], os.Stdout); err != nil {
		log.Fatal(err)
	}
}

func command(ctx context.Context, args []string, out io.Writer) error {
	switch {
	case len(args) == 2 && args[0] == "keygen":
		return keygen(args[1], out)
	case len(args) == 1 && args[0] == "run":
		return runArchiver(ctx)
	case len(args) == 2 && args[0] == "open":
		return openFile(args[1], out)
	case len(args) == 3 && args[0] == "fetch":
		return openFile(filepath.Join(args[1], filepath.Base(args[2])+encryptedSuffix), out)
	case len(args) == 3 && args[0] == "pick":
		return pickCopy(args[1], args[2], out)
	case len(args) == 1 && args[0] == "healthy":
		return stampIsFresh(stampPath())
	default:
		return errors.New("usage: dbbackup <keygen FILE|run|open FILE|fetch DIR NAME|pick DIR MOMENT|healthy>")
	}
}

func keygen(path string, out io.Writer) error {
	private, err := suite.GenerateKey()
	if err != nil {
		return err
	}
	raw, err := private.Bytes()
	if err != nil {
		return err
	}
	file, err := os.OpenFile(path, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0o600)
	if err != nil {
		return err
	}
	_, writeErr := fmt.Fprintln(file, base64.StdEncoding.EncodeToString(raw))
	if err := errors.Join(writeErr, file.Close()); err != nil {
		return err
	}
	_, err = fmt.Fprintln(out, base64.StdEncoding.EncodeToString(private.PublicKey().Bytes()))
	return err
}

func openFile(path string, out io.Writer) error {
	text, err := os.ReadFile(os.Getenv("BACKUP_PRIVATE_KEY_FILE"))
	if err != nil {
		return errors.New("the private key file cannot be read; set BACKUP_PRIVATE_KEY_FILE")
	}
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(string(text)))
	if err != nil {
		return errors.New("the private key file is damaged")
	}
	private, err := suite.NewPrivateKey(raw)
	if err != nil {
		return errors.New("the private key file is damaged")
	}
	file, err := os.Open(path)
	if err != nil {
		return err
	}
	defer file.Close()
	return decrypt(out, file, private)
}
