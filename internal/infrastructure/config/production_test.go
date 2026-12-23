// Tests for the production secret check.
package config

import (
	"strings"
	"testing"
)

func TestValidateProduction(t *testing.T) {
	good := strings.Repeat("k3", 16)
	cases := map[string]struct {
		environment string
		redis       string
		wantErr     bool
	}{
		"development allows empty": {environment: "development"},
		"production with secrets":  {environment: "production", redis: good},
		"production empty":         {environment: "production", wantErr: true},
		"production example":       {environment: "production", redis: "your-super-secret-value", wantErr: true},
	}
	for name, tc := range cases {
		t.Run(name, func(t *testing.T) {
			var cfg Config
			cfg.Server.Environment = tc.environment
			cfg.AuthDatabase.Password, cfg.Database.Password, cfg.AdminHTTP.Secret, cfg.AccountHTTP.IdentityKey = good, good, good, good
			cfg.Redis.Password = tc.redis
			err := cfg.validateProduction()
			if (err != nil) != tc.wantErr {
				t.Fatalf("error = %v, wantErr %v", err, tc.wantErr)
			}
			if err != nil && tc.redis != "" && strings.Contains(err.Error(), tc.redis) {
				t.Fatal("the error shows the secret")
			}
		})
	}
}
