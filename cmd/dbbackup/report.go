// Reports the state of the archive to public.backup_status, which the admin page shows. A report
// that fails is only logged: the archive itself never depends on it.
package main

import (
	"context"
	"fmt"
	"io/fs"
	"path/filepath"
	"strings"
	"time"
)

func (a *archiver) report(ctx context.Context, roundErr error) error {
	newest, err := a.newestCopy()
	if err != nil && roundErr == nil {
		roundErr = err
	}
	_, err = query(ctx, reportSQL(roundErr, newest, treeSize(a.root)))
	return err
}

func reportSQL(roundErr error, newest time.Time, size int64) string {
	copyAt, problem := "null", "null"
	if !newest.IsZero() {
		copyAt = quoteLiteral(newest.UTC().Format(time.RFC3339))
	}
	if roundErr != nil {
		problem = quoteLiteral(roundErr.Error())
	}
	return fmt.Sprintf("select public.record_backup_status(%t, %s, %d, %s)", roundErr == nil, copyAt, size, problem)
}

func quoteLiteral(text string) string {
	text = strings.ReplaceAll(text, "\x00", "")
	return "E'" + strings.NewReplacer(`\`, `\\`, `'`, `''`).Replace(text) + "'"
}

func treeSize(root string) int64 {
	var total int64
	_ = filepath.WalkDir(root, func(_ string, entry fs.DirEntry, err error) error {
		if err != nil || entry.IsDir() {
			return nil
		}
		if info, err := entry.Info(); err == nil {
			total += info.Size()
		}
		return nil
	})
	return total
}
