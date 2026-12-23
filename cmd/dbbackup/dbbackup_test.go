package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"encoding/base64"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestEncrypt_RoundTripAndDamage(t *testing.T) {
	private, err := suite.GenerateKey()
	if err != nil {
		t.Fatal(err)
	}
	for _, size := range []int{0, 1, blockSize, 3*blockSize + 7} {
		plain := make([]byte, size)
		_, _ = rand.Read(plain)
		var sealed, opened bytes.Buffer
		if err := encrypt(&sealed, bytes.NewReader(plain), private.PublicKey()); err != nil {
			t.Fatal(err)
		}
		if err := decrypt(&opened, bytes.NewReader(sealed.Bytes()), private); err != nil || !bytes.Equal(opened.Bytes(), plain) {
			t.Fatalf("size %d: %v", size, err)
		}
		raw := sealed.Bytes()
		flipped := bytes.Clone(raw)
		flipped[len(flipped)/2] ^= 1
		other, _ := suite.GenerateKey()
		if decrypt(&opened, bytes.NewReader(raw), other) == nil {
			t.Fatal("another key opened the file")
		}
		for name, bad := range map[string][]byte{"flipped": flipped, "cut": raw[:len(raw)-1], "longer": append(bytes.Clone(raw), 0), "empty": nil} {
			if decrypt(&opened, bytes.NewReader(bad), private) == nil {
				t.Fatalf("size %d: %s file accepted", size, name)
			}
		}
		if size > 2*blockSize {
			if decrypt(&opened, bytes.NewReader(raw[:len(header)+32+4+blockSize+sealOverhead]), private) == nil {
				t.Fatal("a file cut between two blocks was accepted")
			}
		}
	}
}

func TestKeygenCollectFetch(t *testing.T) {
	dir := t.TempDir()
	keyFile := filepath.Join(dir, "key")
	var public bytes.Buffer
	if err := command(context.Background(), []string{"keygen", keyFile}, &public); err != nil {
		t.Fatal(err)
	}
	if command(context.Background(), []string{"keygen", keyFile}, &public) == nil {
		t.Fatal("an existing key must not be replaced")
	}
	raw, err := base64.StdEncoding.DecodeString(strings.SplitN(public.String(), "\n", 2)[0])
	if err != nil {
		t.Fatal(err)
	}
	key, err := suite.NewPublicKey(raw)
	if err != nil {
		t.Fatal(err)
	}
	a := &archiver{root: dir, spool: filepath.Join(dir, "spool"), public: key}
	for _, d := range []string{a.spool, a.changes(), a.copies()} {
		if err := os.MkdirAll(d, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	name := "0000000100000000000000A1"
	for _, file := range []string{name, "0000000100000000000000A2.partial"} {
		if err := os.WriteFile(filepath.Join(a.spool, file), []byte("changes"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if err := a.collect(); err != nil {
		t.Fatal(err)
	}
	left, _ := os.ReadDir(a.spool)
	if len(left) != 1 || !strings.HasSuffix(left[0].Name(), ".partial") {
		t.Fatalf("spool: %v", left)
	}
	t.Setenv("BACKUP_PRIVATE_KEY_FILE", keyFile)
	var out bytes.Buffer
	if err := command(context.Background(), []string{"fetch", a.changes(), name}, &out); err != nil || out.String() != "changes" {
		t.Fatalf("%q, %v", out.String(), err)
	}
	if command(context.Background(), []string{"fetch", a.changes(), "0000000100000000000000A2"}, &out) == nil {
		t.Fatal("a missing change file must be an error")
	}
}

func TestPrune_KeepsWhatTheOldestCopyNeeds(t *testing.T) {
	now := time.Date(2026, 12, 23, 12, 0, 0, 0, time.UTC)
	a := &archiver{root: t.TempDir()}
	for _, d := range []string{a.changes(), a.copies()} {
		if err := os.MkdirAll(d, 0o700); err != nil {
			t.Fatal(err)
		}
	}
	day := 24 * time.Hour
	touch := func(path string, at time.Time) {
		if err := os.WriteFile(path, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		if err := os.Chtimes(path, at, at); err != nil {
			t.Fatal(err)
		}
	}
	for _, age := range []time.Duration{20 * day, 13 * day, day} {
		touch(filepath.Join(a.copies(), now.Add(-age).Format(copyName)+".tar"+encryptedSuffix), now.Add(-age))
	}
	touch(filepath.Join(a.changes(), "old"), now.Add(-15*day))
	touch(filepath.Join(a.changes(), "needed"), now.Add(-13*day))
	touch(filepath.Join(a.changes(), "00000002.history"+encryptedSuffix), now.Add(-19*day))
	if err := a.prune(now); err != nil {
		t.Fatal(err)
	}
	copies, _ := os.ReadDir(a.copies())
	changes, _ := os.ReadDir(a.changes())
	if len(copies) != 2 || len(changes) != 2 || exists(filepath.Join(a.changes(), "old")) {
		t.Fatalf("copies %v, changes %v", copies, changes)
	}
}

func TestStartOver_AsksForACopyAndDropsUnfinishedChanges(t *testing.T) {
	private, err := suite.GenerateKey()
	if err != nil {
		t.Fatal(err)
	}
	a := &archiver{root: t.TempDir(), spool: t.TempDir(), public: private.PublicKey()}
	if err := os.MkdirAll(a.changes(), 0o700); err != nil {
		t.Fatal(err)
	}
	for _, name := range []string{"00000001000000000000001C", "00000001000000000000001D.partial"} {
		if err := os.WriteFile(filepath.Join(a.spool, name), []byte("x"), 0o600); err != nil {
			t.Fatal(err)
		}
	}
	if err := a.startOver(); err != nil {
		t.Fatal(err)
	}
	left, _ := os.ReadDir(a.spool)
	if len(left) != 0 || !exists(a.gapMark()) || !exists(filepath.Join(a.changes(), "00000001000000000000001C"+encryptedSuffix)) {
		t.Fatalf("spool %v", left)
	}
}
