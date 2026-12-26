// `game account` adds an account for playing: the browser client has no registration. It asks for the name
// and the password; the password is stored the way the game does it, bcrypt of its MD5.
package main

import (
	"bufio"
	"crypto/md5"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"os"
	"regexp"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

const shortestPassword = 6

var accountName = regexp.MustCompile(`^[a-z][a-z0-9_]{3,19}$`)

func storedPassword(password string) (string, error) {
	sum := md5.Sum([]byte(password))
	hash, err := bcrypt.GenerateFromPassword([]byte(hex.EncodeToString(sum[:])), bcrypt.DefaultCost)
	return string(hash), err
}

func ask(answers *bufio.Reader, question string, check func(string) error) (string, error) {
	for {
		fmt.Print(question)
		line, err := answers.ReadString('\n')
		answer := strings.TrimSpace(line)
		problem := check(answer)
		if problem == nil {
			return answer, nil
		}
		if err != nil {
			return "", problem
		}
		fmt.Println(problem)
	}
}

func checkName(name string) error {
	if !accountName.MatchString(name) {
		return errors.New("the name needs 4 to 20 small letters, digits or _, and starts with a letter")
	}
	return nil
}

func checkPassword(password string) error {
	if len(password) < shortestPassword {
		return fmt.Errorf("the password needs at least %d characters", shortestPassword)
	}
	return nil
}

func (s *stack) databaseName() (string, error) {
	env, err := loadEnv(s.envPath)
	if err != nil {
		return "", fmt.Errorf("missing docker/.env; run: game setup")
	}
	return env.get("POSTGRES_DB"), nil
}

func (s *stack) account(input io.Reader) error {
	db, err := s.databaseName()
	if err != nil {
		return err
	}
	fmt.Println("===> A new account to play with")
	reader := bufio.NewReader(input)
	name, err := ask(reader, "Name: ", checkName)
	if err != nil {
		return err
	}
	password, err := ask(reader, "Password (shown while you type): ", checkPassword)
	if err != nil {
		return err
	}
	hash, err := storedPassword(password)
	if err != nil {
		return err
	}
	added, err := s.psql(db, fmt.Sprintf("insert into public.accounts (username, password_hash, secondary_password, email) values ('%s', '%s', '', '') on conflict (username) do nothing returning 'added'", name, hash))
	if err != nil {
		return fmt.Errorf("the account could not be saved; is the stack up (game up)? %w", err)
	}
	if !strings.HasPrefix(added, "added") {
		return fmt.Errorf("the name %s is taken; run game account again with another one", name)
	}
	fmt.Printf("Account %s is ready.\n", name)
	return nil
}

func (s *stack) firstAccount() error {
	db, err := s.databaseName()
	if err != nil {
		return err
	}
	count, err := s.psql(db, "select count(*) from public.accounts")
	if err != nil {
		return err
	}
	if count != "0" {
		return nil
	}
	return s.account(os.Stdin)
}
