// Production start-up check: the server refuses to run with a missing or example secret.
// Errors name the setting, never its value.
package config

import (
	"errors"
	"fmt"
	"strings"
)

const productionEnvironment = "production"

const minSecretLength = 16

const fakeSMSProvider = "fake"

var exampleSecrets = []string{"postgres", "password", "admin", "secret", "changeme", "your-", "example"}

func (c *Config) validateProduction() error {
	if c.Server.Environment != productionEnvironment {
		return nil
	}
	return errors.Join(
		checkSecret("auth_database.password", c.AuthDatabase.Password),
		checkSecret("database.password", c.Database.Password),
		checkSecret("redis.password", c.Redis.Password),
		checkSecret("admin_http.secret", c.AdminHTTP.Secret),
		checkSecret("account_http.identity_key", c.AccountHTTP.IdentityKey),
		c.AccountHTTP.checkSMS(),
	)
}

func (c AccountHTTPConfig) checkSMS() error {
	if c.Enabled && c.SMSProvider == fakeSMSProvider {
		return errors.New("production refuses the fake SMS provider while the account pages are on")
	}
	return nil
}

func checkSecret(name string, value string) error {
	if len(value) < minSecretLength {
		return fmt.Errorf("production needs %s with at least %d characters", name, minSecretLength)
	}
	lower := strings.ToLower(value)
	for _, example := range exampleSecrets {
		if strings.HasPrefix(lower, example) {
			return fmt.Errorf("production refuses the example value of %s", name)
		}
	}
	return nil
}
