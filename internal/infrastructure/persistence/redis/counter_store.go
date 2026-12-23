// Counters and one-time records that expire, for login lockout, OTP limits and pending requests.
package redisstore

import (
	"context"
	"errors"
	"time"

	"github.com/redis/go-redis/v9"

	infraredis "mcgame-server/internal/infrastructure/redis"
)

var incrementScript = redis.NewScript(`
local count = redis.call('INCR', KEYS[1])
if ARGV[2] == '1' or count == 1 then redis.call('PEXPIRE', KEYS[1], ARGV[1]) end
return count`)

type ExpiringStore struct {
	client *infraredis.Client
}

func NewExpiringStore(client *infraredis.Client) *ExpiringStore {
	return &ExpiringStore{client: client}
}

func (s *ExpiringStore) Count(ctx context.Context, key string) (int64, error) {
	count, err := s.client.GetClient().Get(ctx, key).Int64()
	if errors.Is(err, redis.Nil) {
		return 0, nil
	}
	return count, err
}

func (s *ExpiringStore) Increment(ctx context.Context, key string, ttl time.Duration) (int64, error) {
	return incrementScript.Run(ctx, s.client.GetClient(), []string{key}, ttl.Milliseconds(), "1").Int64()
}

func (s *ExpiringStore) IncrementInWindow(ctx context.Context, key string, ttl time.Duration) (int64, error) {
	return incrementScript.Run(ctx, s.client.GetClient(), []string{key}, ttl.Milliseconds(), "0").Int64()
}

func (s *ExpiringStore) Reset(ctx context.Context, key string) error {
	return s.client.GetClient().Del(ctx, key).Err()
}

func (s *ExpiringStore) Put(ctx context.Context, key string, value []byte, ttl time.Duration) error {
	return s.client.GetClient().Set(ctx, key, value, ttl).Err()
}

func (s *ExpiringStore) Read(ctx context.Context, key string) ([]byte, bool, error) {
	value, err := s.client.GetClient().Get(ctx, key).Bytes()
	if errors.Is(err, redis.Nil) {
		return nil, false, nil
	}
	return value, err == nil, err
}

func (s *ExpiringStore) Take(ctx context.Context, key string) (bool, error) {
	removed, err := s.client.GetClient().Del(ctx, key).Result()
	return removed == 1, err
}
