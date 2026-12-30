// The programs the other steps need. Docker, Git and Node.js must be installed; pnpm and the Supabase
// CLI are fetched by npx in a fixed version, so a newcomer has less to install. Compose may be the plugin of
// Docker or the separate program docker-compose, as Homebrew installs it.
package main

import (
	"errors"
	"fmt"
	"os/exec"
	"strings"
	"sync"
)

const (
	pnpmPackage     = "pnpm@8.15.9"
	supabasePackage = "supabase@3.8.0"
)

var requiredTools = []struct{ command, where string }{
	{"docker", "https://docs.docker.com/get-docker/"},
	{"git", "https://git-scm.com/downloads"},
	{"npx", "Node.js 20 or newer, https://nodejs.org"},
}

func isInstalled(command string) bool {
	_, err := exec.LookPath(command)
	return err == nil
}

func missingTools(installed func(string) bool) error {
	var missing []string
	for _, tool := range requiredTools {
		if !installed(tool.command) {
			missing = append(missing, fmt.Sprintf("%s is not installed: %s", tool.command, tool.where))
		}
	}
	if len(missing) == 0 {
		return nil
	}
	return errors.New(strings.Join(missing, "\n") + "\nInstall what is missing, open a new terminal and try again.")
}

func checkTools() error {
	if err := missingTools(isInstalled); err != nil {
		return err
	}
	if err := exec.Command("docker", "info").Run(); err != nil {
		return errors.New("Docker does not answer. Open Docker Desktop, wait until it is ready and try again.")
	}
	if !hasComposePlugin() && !isInstalled("docker-compose") {
		return errors.New("Docker has no Compose plugin. Install Docker Desktop, or see https://docs.docker.com/compose/install/")
	}
	return nil
}

var hasComposePlugin = sync.OnceValue(func() bool {
	return exec.Command("docker", "compose", "version").Run() == nil
})

func composeProgram(hasPlugin bool, installed func(string) bool) []string {
	if !hasPlugin && installed("docker-compose") {
		return []string{"docker-compose"}
	}
	return []string{"docker", "compose"}
}

func supabaseCommand(installed func(string) bool, args ...string) []string {
	if installed("supabase") {
		return append([]string{"supabase"}, args...)
	}
	return append([]string{"npx", "--yes", supabasePackage}, args...)
}
