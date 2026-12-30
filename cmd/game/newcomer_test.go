// Steps a newcomer goes through: tools, account, folder of the pictures.
package main

import (
	"bufio"
	"path/filepath"
	"strings"
	"testing"

	"golang.org/x/crypto/bcrypt"
)

func TestMissingToolsNamesEachOne(t *testing.T) {
	err := missingTools(func(command string) bool { return command == "git" })
	if err == nil || !strings.Contains(err.Error(), "docker is not") || !strings.Contains(err.Error(), "npx is not") || strings.Contains(err.Error(), "git is not") {
		t.Fatalf("got %v", err)
	}
	if err := missingTools(func(string) bool { return true }); err != nil {
		t.Fatal(err)
	}
}

func TestSupabaseComesFromNpxWhenNotInstalled(t *testing.T) {
	if got := supabaseCommand(func(string) bool { return true }, "db"); strings.Join(got, " ") != "supabase db" {
		t.Fatalf("got %v", got)
	}
	if got := supabaseCommand(func(string) bool { return false }, "db"); strings.Join(got, " ") != "npx --yes "+supabasePackage+" db" {
		t.Fatalf("got %v", got)
	}
}

func TestComposeIsThePluginOrTheSeparateProgram(t *testing.T) {
	yes, no := func(string) bool { return true }, func(string) bool { return false }
	for want, got := range map[string][]string{
		"docker compose":  composeProgram(true, yes),
		"docker-compose":  composeProgram(false, yes),
		"docker compose ": append(composeProgram(false, no), ""),
	} {
		if strings.Join(got, " ") != want {
			t.Fatalf("got %v, want %s", got, want)
		}
	}
}

func TestStoredPasswordIsBcryptOfMD5(t *testing.T) {
	hash, err := storedPassword("123456")
	if err != nil {
		t.Fatal(err)
	}
	if err := bcrypt.CompareHashAndPassword([]byte(hash), []byte("e10adc3949ba59abbe56e057f20f883e")); err != nil {
		t.Fatal(err)
	}
}

func TestAskRepeatsUntilTheAnswerFits(t *testing.T) {
	name, err := ask(bufio.NewReader(strings.NewReader("Ab\nx'; drop\nhocsinh1\r\n")), "", checkName)
	if err != nil || name != "hocsinh1" {
		t.Fatalf("got %q, %v", name, err)
	}
	if _, err := ask(bufio.NewReader(strings.NewReader("ab")), "", checkName); err == nil {
		t.Fatal("a wrong last answer must end with an error")
	}
	if err := checkPassword("12345"); err == nil {
		t.Fatal("a short password must be refused")
	}
}

func TestPicturesFolderFollowsTheSetting(t *testing.T) {
	t.Setenv("CLIENT_WEB_FILES", filepath.Join("some", "place"))
	folder, err := picturesFolder()
	if err != nil || folder != filepath.Join("some", "place", "public") {
		t.Fatalf("got %q, %v", folder, err)
	}
}
