// "Cường đạo bang hội": between 12:00 and 22:00, when the server has five guilds of level 3 or more, bandits raid the
// ground of one of them for an hour; a team of three members of level 30 can fight them (activity table of the client).
// The script of npc 1679 sets the ten wins, the 1500 contribution of each fighter for a win and the 5000 guild money
// lost when the hour is over. How often a guild is picked is not in the original: here every two hours. The table names
// experience as a prize too but no amount, so a win pays only what the fight itself gives.
package bandits

import (
	"errors"
	"sync"
	"time"

	"mcgame-server/internal/application/outbreak"
	"mcgame-server/internal/domain/eventplan"
)

const (
	Bandit       = 1679
	MapID        = 49
	MinLevel     = 30
	MinTeam      = 3
	MinGuilds    = 5
	GuildLevel   = 3
	Contribution = 1500
	Loss         = 5000
	Wins         = 10

	banditIDs  = 890000
	startGrace = 5 * time.Minute
)

var (
	ErrTeam  = errors.New("team of three guild members needed")
	ErrGuild = errors.New("not the raided guild")
)

type Siege struct {
	mu     sync.Mutex
	now    func() time.Time
	guild  int64
	until  time.Time
	beaten int
	slot   eventplan.Session
}

func NewSiege() *Siege { return &Siege{now: time.Now} }

func NewRaid(spots func(mapID int) [][2]int) *outbreak.Raid {
	return outbreak.NewPlanned(outbreak.Plan{
		MinLevel: MinLevel, FirstID: banditIDs, Once: []int{Bandit}, OpenAt: func(time.Time) bool { return true },
	}, spots)
}

func slotAt(now time.Time) (eventplan.Session, bool) {
	slot, opened := eventplan.Last(eventplan.GuildRaid, now)
	return slot, opened && now.Before(slot.Close) && now.Before(slot.Open.Add(startGrace))
}

func (s *Siege) Due() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	slot, ok := slotAt(s.now())
	if !ok || s.guild != 0 || slot.Open.Equal(s.slot.Open) {
		return false
	}
	s.slot = slot
	return true
}

func (s *Siege) Begin(guildID int64) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.guild, s.beaten, s.until = guildID, 0, s.slot.Close
}

func (s *Siege) Guild() int64 {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.guild
}

func (s *Siege) Won(guildID int64) (left int, counted bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.guild == 0 || s.guild != guildID || !s.now().Before(s.until) {
		return 0, false
	}
	s.beaten++
	left = Wins - s.beaten
	if left <= 0 {
		s.guild = 0
	}
	return max(left, 0), true
}

func (s *Siege) Lost() (guildID int64, lost bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.guild == 0 || s.now().Before(s.until) {
		return 0, false
	}
	guildID, s.guild = s.guild, 0
	return guildID, true
}

func (s *Siege) CalledOff() (guildID int64, calledOff bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	stopped := eventplan.Of(eventplan.GuildRaid).StoppedAt
	if s.guild == 0 || stopped.IsZero() || !stopped.Before(s.until) {
		return 0, false
	}
	guildID, s.guild = s.guild, 0
	return guildID, true
}
