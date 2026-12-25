// The archiver. pg_receivewal writes 16 MB change files into the spool through a replication slot,
// so nothing is lost while this container is down (up to the slot's size limit). Every minute the
// current file is closed (after a small marker, because an unused file never closes), finished files are encrypted into the archive, and the stamp is touched
// only when the change file asked for on the previous round has arrived and a recent full copy
// exists. A new or lost slot (first start, after a restore, after a long stop) means the changes have
// a gap, so the archive starts over with a new full copy. Each database cluster has its own directory, named by its system identifier.
package main

import (
	"context"
	"crypto/hpke"
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"log"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"slices"
	"strings"
	"time"
)

const (
	slotName      = "mcgame_backup"
	roundEvery    = time.Minute
	copyEvery     = 24 * time.Hour
	keepFor       = 14 * 24 * time.Hour
	fewestCopies  = 2
	stampFreshFor = 5 * time.Minute
	copyName      = "20060102T150405Z"
)

var finishedChange = regexp.MustCompile(`^([0-9A-F]{24}|[0-9A-F]{8}\.history)$`)

type archiver struct {
	root     string
	spool    string
	public   hpke.PublicKey
	awaiting string
}

func stampPath() string { return filepath.Join(os.Getenv("BACKUP_ROOT"), "last_ok") }

func stampIsFresh(path string) error {
	info, err := os.Stat(path)
	if err != nil {
		return err
	}
	if age := time.Since(info.ModTime()); age > stampFreshFor {
		return fmt.Errorf("the archive has been behind for %s", age.Round(time.Second))
	}
	return nil
}

func query(ctx context.Context, sql string) (string, error) {
	out, err := exec.CommandContext(ctx, "psql", "-XqtA", "-v", "ON_ERROR_STOP=1", "-c", sql).Output()
	var failed *exec.ExitError
	if errors.As(err, &failed) {
		return "", fmt.Errorf("%w: %s", err, strings.TrimSpace(string(failed.Stderr)))
	}
	return strings.TrimSpace(string(out)), err
}

func runArchiver(ctx context.Context) error {
	raw, err := base64.StdEncoding.DecodeString(strings.TrimSpace(os.Getenv("BACKUP_PUBLIC_KEY")))
	if err != nil {
		return errors.New("BACKUP_PUBLIC_KEY is not valid; run make game up to create it")
	}
	public, err := suite.NewPublicKey(raw)
	if err != nil {
		return errors.New("BACKUP_PUBLIC_KEY is missing or not valid; run make game up to create it")
	}
	cluster, err := query(ctx, "select system_identifier from pg_control_system()")
	if err != nil {
		return fmt.Errorf("the database does not answer: %w", err)
	}
	a := &archiver{root: filepath.Join(os.Getenv("BACKUP_ROOT"), cluster), spool: filepath.Join(os.Getenv("BACKUP_SPOOL"), cluster), public: public}
	for _, dir := range []string{a.spool, a.copies(), a.changes()} {
		if err := os.MkdirAll(dir, 0o700); err != nil {
			return err
		}
	}
	if key := os.Getenv("BACKUP_VAULT_KEY_FILE"); key != "" {
		if err := a.store(key, filepath.Join(a.root, "pgsodium_root.key"+encryptedSuffix)); err != nil {
			return fmt.Errorf("vault key: %w", err)
		}
	}
	return a.run(ctx)
}

func (a *archiver) copies() string  { return filepath.Join(a.root, "base") }
func (a *archiver) changes() string { return filepath.Join(a.root, "wal") }

func (a *archiver) run(ctx context.Context) error {
	if err := a.prepareSlot(ctx); err != nil {
		return fmt.Errorf("replication slot: %w", err)
	}
	create := exec.CommandContext(ctx, "pg_receivewal", "--slot", slotName, "--create-slot", "--if-not-exists")
	if out, err := create.CombinedOutput(); err != nil {
		return fmt.Errorf("replication slot: %w: %s", err, out)
	}
	stream := exec.CommandContext(ctx, "pg_receivewal", "-D", a.spool, "--slot", slotName, "--no-password")
	stream.Cancel = func() error { return stream.Process.Signal(os.Interrupt) }
	stream.Stderr = os.Stderr
	if err := stream.Start(); err != nil {
		return err
	}
	ended := make(chan error, 1)
	go func() { ended <- stream.Wait() }()

	ticker := time.NewTicker(roundEvery)
	defer ticker.Stop()
	for {
		err := a.round(ctx)
		if err != nil && ctx.Err() == nil {
			log.Printf("backup round failed: %v", err)
		}
		if reportErr := a.report(ctx, err); reportErr != nil && ctx.Err() == nil {
			log.Printf("backup state not reported: %v", reportErr)
		}
		select {
		case <-ctx.Done():
			<-ended
			return a.collect()
		case err := <-ended:
			return fmt.Errorf("pg_receivewal stopped: %w", err)
		case <-ticker.C:
		}
	}
}

func (a *archiver) round(ctx context.Context) error {
	if err := a.collect(); err != nil {
		return err
	}
	newest, err := a.newestCopy()
	if err != nil {
		return err
	}
	if time.Since(newest) > copyEvery || exists(a.gapMark()) {
		if err := a.fullCopy(ctx); err != nil {
			return fmt.Errorf("full copy: %w", err)
		}
		if err := removeIfThere(a.gapMark()); err != nil {
			return err
		}
		if err := a.prune(time.Now()); err != nil {
			return fmt.Errorf("remove old copies: %w", err)
		}
	}
	arrived := a.awaiting != "" && exists(filepath.Join(a.changes(), a.awaiting+encryptedSuffix))
	if a.awaiting != "" && !arrived {
		return fmt.Errorf("change file %s has not arrived", a.awaiting)
	}
	if arrived {
		if err := os.WriteFile(stampPath(), []byte(a.awaiting+"\n"), 0o644); err != nil {
			return err
		}
	}
	if _, err := query(ctx, "select pg_logical_emit_message(true, 'mcgame_backup', '')"); err != nil {
		return err
	}
	a.awaiting, err = query(ctx, "select pg_walfile_name(pg_switch_wal())")
	return err
}

func (a *archiver) collect() error {
	entries, err := os.ReadDir(a.spool)
	if err != nil {
		return err
	}
	for _, entry := range entries {
		if !finishedChange.MatchString(entry.Name()) {
			continue
		}
		from := filepath.Join(a.spool, entry.Name())
		if err := a.store(from, filepath.Join(a.changes(), entry.Name()+encryptedSuffix)); err != nil {
			return err
		}
		if err := os.Remove(from); err != nil {
			return err
		}
	}
	return nil
}

func (a *archiver) store(from, to string) error {
	in, err := os.Open(from)
	if err != nil {
		return err
	}
	defer in.Close()
	return a.write(to, in)
}

func (a *archiver) write(to string, in io.Reader) error {
	part := to + ".part"
	out, err := os.OpenFile(part, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	if err := errors.Join(encrypt(out, in, a.public), out.Sync(), out.Close()); err != nil {
		return errors.Join(err, os.Remove(part))
	}
	return os.Rename(part, to)
}

func (a *archiver) fullCopy(ctx context.Context) error {
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	name := time.Now().UTC().Format(copyName)
	source := exec.CommandContext(ctx, "pg_basebackup", "-D", "-", "-Ft", "-X", "fetch", "--checkpoint=fast", "--no-password")
	source.Stderr = os.Stderr
	pipe, err := source.StdoutPipe()
	if err != nil {
		return err
	}
	if err := source.Start(); err != nil {
		return err
	}
	target := filepath.Join(a.copies(), name+".tar"+encryptedSuffix)
	pending := target + ".unchecked"
	writeErr := a.write(pending, pipe)
	if writeErr != nil {
		cancel()
	}
	if err := errors.Join(writeErr, source.Wait()); err != nil {
		return errors.Join(err, removeIfThere(pending))
	}
	log.Printf("full copy %s stored", name)
	return os.Rename(pending, target)
}

func (a *archiver) copyTimes() ([]time.Time, error) {
	entries, err := os.ReadDir(a.copies())
	if err != nil {
		return nil, err
	}
	var times []time.Time
	for _, entry := range entries {
		if at, err := time.Parse(copyName, strings.TrimSuffix(entry.Name(), ".tar"+encryptedSuffix)); err == nil {
			times = append(times, at)
		}
	}
	slices.SortFunc(times, func(x, y time.Time) int { return x.Compare(y) })
	return times, nil
}

func (a *archiver) newestCopy() (time.Time, error) {
	times, err := a.copyTimes()
	if err != nil || len(times) == 0 {
		return time.Time{}, err
	}
	return times[len(times)-1], nil
}

func (a *archiver) prune(now time.Time) error {
	times, err := a.copyTimes()
	if err != nil {
		return err
	}
	for len(times) > fewestCopies && now.Sub(times[0]) > keepFor {
		if err := os.Remove(filepath.Join(a.copies(), times[0].Format(copyName)+".tar"+encryptedSuffix)); err != nil {
			return err
		}
		times = times[1:]
	}
	if len(times) == 0 {
		return nil
	}
	entries, err := os.ReadDir(a.changes())
	if err != nil {
		return err
	}
	for _, entry := range entries {
		info, err := entry.Info()
		if err != nil {
			return err
		}
		if strings.Contains(entry.Name(), ".history") || !info.ModTime().Before(times[0].Add(-time.Hour)) {
			continue
		}
		if err := os.Remove(filepath.Join(a.changes(), entry.Name())); err != nil {
			return err
		}
	}
	return nil
}

func (a *archiver) gapMark() string { return filepath.Join(a.root, "copy_needed") }

func (a *archiver) prepareSlot(ctx context.Context) error {
	status, err := query(ctx, "select coalesce(wal_status, 'lost') from pg_replication_slots where slot_name = '"+slotName+"'")
	if err != nil || (status != "" && status != "lost") {
		return err
	}
	if status == "lost" {
		if _, err := query(ctx, "select pg_drop_replication_slot('"+slotName+"')"); err != nil {
			return err
		}
	}
	return a.startOver()
}

func (a *archiver) startOver() error {
	if err := a.collect(); err != nil {
		return err
	}
	leftovers, err := filepath.Glob(filepath.Join(a.spool, "*.partial"))
	if err != nil {
		return err
	}
	for _, path := range leftovers {
		if err := os.Remove(path); err != nil {
			return err
		}
	}
	return os.WriteFile(a.gapMark(), nil, 0o600)
}

func exists(path string) bool {
	_, err := os.Stat(path)
	return err == nil
}

func removeIfThere(path string) error {
	if err := os.Remove(path); err != nil && !errors.Is(err, os.ErrNotExist) {
		return err
	}
	return nil
}
