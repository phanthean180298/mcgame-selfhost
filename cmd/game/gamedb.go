// Game database access (port of the matching steps in docker/utils/game.sh): the password of the
// game_server role the game connects as, the key of the identity records (losing it makes them
// unreadable for good), and the test accounts loaded outside production.
package main

import (
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
)

const (
	gameDBPasswordKey = "GAME_DB_PASSWORD"
	identityKeyKey    = "GAME_IDENTITY_KEY"
)

func ensureGameSecrets(env *envFile) error {
	for _, key := range []string{gameDBPasswordKey, identityKeyKey} {
		if env.get(key) != "" {
			continue
		}
		secret, err := genHex(32)
		if err != nil {
			return err
		}
		env.set(key, secret)
	}
	return env.save()
}

func (s *stack) psqlInput(db, sql string) error {
	cmd := s.composeCmd("exec", "-T", "db", "psql", "-U", "postgres", "-d", db, "-v", "ON_ERROR_STOP=1", "-q", "-o", "/dev/null")
	cmd.Stdin = strings.NewReader(sql)
	cmd.Stderr = os.Stderr
	return cmd.Run()
}

func (s *stack) setGameDBPassword(db, password string) error {
	if err := s.psqlInput(db, fmt.Sprintf("alter role game_server login password '%s';\n", password)); err != nil {
		return fmt.Errorf("could not set the game_server password: %w", err)
	}
	return nil
}

func (s *stack) seedTestAccounts(db, environment string) error {
	if environment == "production" {
		return nil
	}
	seeds, err := filepath.Glob(filepath.Join(s.root, "supabase", "seeds", "dev", "*.sql"))
	if err != nil {
		return err
	}
	fmt.Println("===> Loading the test accounts...")
	for _, seed := range seeds {
		data, err := os.ReadFile(seed)
		if err != nil {
			return err
		}
		if err := s.psqlInput(db, string(data)); err != nil {
			return fmt.Errorf("loading %s: %w", filepath.Base(seed), err)
		}
	}
	return nil
}

func (s *stack) pushMigrations(dbURL string, withSeeds bool) error {
	args := []string{"db", "push", "--workdir", s.root, "--db-url", dbURL}
	if withSeeds {
		args = append(args, "--include-seed")
	}
	command := supabaseCommand(isInstalled, append(args, "--yes")...)
	push := attach(exec.Command(command[0], command[1:]...))
	push.Env = append(os.Environ(), "PGSSLMODE=disable")
	if err := push.Run(); err != nil {
		return fmt.Errorf("supabase db push failed (it needs the Supabase CLI, or Node.js to fetch it): %w", err)
	}
	return nil
}
