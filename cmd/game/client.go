// The game in the browser: `game client` puts the prepared pictures (branch art) where client-web looks
// for them, builds the client and shows it on 127.0.0.1:5191. `game play` does everything from the first
// setup on. A picture folder that did not come from the branch is left alone.
package main

import (
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"time"
)

const (
	artBranch     = "art"
	clientAddress = "127.0.0.1:5191"
)

func picturesFolder() (string, error) {
	if files := os.Getenv("CLIENT_WEB_FILES"); files != "" {
		return filepath.Join(files, "public"), nil
	}
	home, err := os.UserHomeDir()
	if err != nil {
		return "", err
	}
	return filepath.Join(home, "Library", "Caches", "mcgame-client-web", "public"), nil
}

func exists(parts ...string) bool {
	_, err := os.Stat(filepath.Join(parts...))
	return err == nil
}

func (s *stack) git(args ...string) error {
	return attach(exec.Command("git", append([]string{"-C", s.root}, args...)...)).Run()
}

func (s *stack) fetchPictures() error {
	return s.git("fetch", "origin", "+refs/heads/"+artBranch+":refs/remotes/origin/"+artBranch)
}

func (s *stack) pictures() error {
	folder, err := picturesFolder()
	if err != nil {
		return err
	}
	hasPictures := exists(folder, "art", "data", "worn.json")
	if hasPictures && !exists(folder, ".git") {
		return nil
	}
	fmt.Println("===> Fetching the pictures (about 500 MB the first time)...")
	if hasPictures {
		if err := s.fetchPictures(); err != nil {
			fmt.Fprintln(os.Stderr, "warning: no newer pictures fetched:", err)
			return nil
		}
		return attach(exec.Command("git", "-C", folder, "merge", "--ff-only", "origin/"+artBranch)).Run()
	}
	if err := s.fetchPictures(); err != nil {
		return fmt.Errorf("the pictures could not be fetched from GitHub: %w", err)
	}
	if err := s.git("worktree", "prune"); err != nil {
		return err
	}
	if err := s.git("worktree", "add", "-B", artBranch, folder, "origin/"+artBranch); err != nil {
		return fmt.Errorf("the pictures could not be put in %s (the folder must be empty or not exist): %w", folder, err)
	}
	return nil
}

func (s *stack) pnpm(args ...string) error {
	cmd := attach(exec.Command("npx", append([]string{"--yes", pnpmPackage}, args...)...))
	cmd.Dir = filepath.Join(s.root, "client-web")
	return cmd.Run()
}

func answers(address string) bool {
	connection, err := net.DialTimeout("tcp", address, time.Second)
	if err != nil {
		return false
	}
	connection.Close()
	return true
}

func (s *stack) client() error {
	if err := s.pictures(); err != nil {
		return err
	}
	fmt.Println("===> Building the client...")
	if err := s.pnpm("install", "--frozen-lockfile"); err != nil {
		return fmt.Errorf("the packages of the client could not be installed: %w", err)
	}
	if err := s.pnpm("run", "build"); err != nil {
		return fmt.Errorf("the client could not be built: %w", err)
	}
	if answers(clientAddress) {
		fmt.Printf("The client is already open at http://%s; reload the page.\n", clientAddress)
		return nil
	}
	fmt.Printf("\n===> Open http://%s to play. Keep this window open; Ctrl+C stops the client.\n\n", clientAddress)
	return s.pnpm("run", "preview")
}

func (s *stack) play() error {
	if !exists(s.envPath) {
		if err := s.setup(); err != nil {
			return err
		}
	}
	if err := s.up(); err != nil {
		return err
	}
	if err := s.firstAccount(); err != nil {
		return err
	}
	return s.client()
}
