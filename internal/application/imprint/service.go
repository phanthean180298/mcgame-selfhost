// Open-sourced by BaoLT

// Imprint book (Moyintuce): eight pages, each opened by owning a set of three fashion items and then
// raised to level 10 with Ma Ấn Phẩm. Every open page adds the properties of its level for the class
// of the character. The powder is sold in four packs with a small number of sales a day.
package imprint

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"mcgame-server/internal/domain/activity"
	"mcgame-server/internal/domain/character"
	"mcgame-server/internal/gamedata/models"
)

const (
	PowderItemID = 6874
	MaxLevel     = 10
	OpenGold     = 5990
	Packs        = 4
	stateKey     = "imprint_book"
	dayFormat    = "20060102"
)

var (
	ErrRetry   = errors.New("imprint book changed at the same time")
	ErrPage    = errors.New("no such page in the imprint book")
	ErrOpen    = errors.New("imprint page is already open")
	ErrClosed  = errors.New("imprint page is not open")
	ErrMax     = errors.New("imprint page is at the highest level")
	ErrSoldOut = errors.New("imprint powder pack is sold out today")
)

type Pack struct {
	Count, Price, Daily int
	Bound               bool
}

var packs = [Packs]Pack{
	{Count: 255, Price: 12990, Daily: 3},
	{Count: 10, Price: 888, Daily: 3},
	{Count: 10, Price: 1688, Daily: 3, Bound: true},
	{Count: 10, Price: 888, Daily: 3},
}

type Book struct {
	Pages  map[int]int `json:"pages"`
	Day    string      `json:"day"`
	Bought [Packs]int  `json:"bought"`
}

type Templates interface {
	GetMytcSuit(id int) *models.MytcSuitTemplate
	FindMytcDetail(page, level int) *models.MytcDetailTemplate
}

type Characters interface {
	FindByID(ctx context.Context, id int64) (*character.Character, error)
}

type Service struct {
	states     activity.States
	data       Templates
	characters Characters
	now        func() time.Time
}

func NewService(states activity.States, data Templates, characters Characters) *Service {
	return &Service{states: states, data: data, characters: characters, now: time.Now}
}

func (b Book) Left(pack int) int {
	return max(0, packs[pack-1].Daily-b.Bought[pack-1])
}

func PackOf(number int) (Pack, bool) {
	if number < 1 || number > Packs {
		return Pack{}, false
	}
	return packs[number-1], true
}

func (s *Service) load(ctx context.Context, charID int64) (int, Book, error) {
	book := Book{}
	version, raw, err := s.states.Get(ctx, charID, stateKey)
	if err != nil {
		return 0, book, fmt.Errorf("load imprint book: %w", err)
	}
	if len(raw) > 0 {
		if err := json.Unmarshal(raw, &book); err != nil {
			return 0, book, fmt.Errorf("read imprint book: %w", err)
		}
	}
	if book.Pages == nil {
		book.Pages = map[int]int{}
	}
	if today := s.now().Format(dayFormat); book.Day != today {
		book.Day, book.Bought = today, [Packs]int{}
	}
	return version, book, nil
}

func (s *Service) change(ctx context.Context, charID int64, edit func(*Book) error) (Book, error) {
	version, book, err := s.load(ctx, charID)
	if err != nil {
		return book, err
	}
	if err := edit(&book); err != nil {
		return book, err
	}
	raw, err := json.Marshal(book)
	if err != nil {
		return book, fmt.Errorf("write imprint book: %w", err)
	}
	saved, err := s.states.Save(ctx, charID, stateKey, version, raw)
	if err != nil {
		return book, fmt.Errorf("save imprint book: %w", err)
	}
	if !saved {
		return book, ErrRetry
	}
	return book, nil
}

func (s *Service) Book(ctx context.Context, charID int64) (Book, error) {
	_, book, err := s.load(ctx, charID)
	return book, err
}

func (s *Service) Set(page int) ([]int, error) {
	suit := s.data.GetMytcSuit(page)
	if suit == nil {
		return nil, ErrPage
	}
	return []int{int(suit.M1), int(suit.M2), int(suit.M3)}, nil
}

func (s *Service) Open(ctx context.Context, charID int64, page int) (Book, error) {
	return s.change(ctx, charID, func(book *Book) error {
		if s.data.FindMytcDetail(page, 1) == nil {
			return ErrPage
		}
		if book.Pages[page] > 0 {
			return ErrOpen
		}
		book.Pages[page] = 1
		return nil
	})
}

func (s *Service) LevelCost(ctx context.Context, charID int64, page int) (level, cost int, err error) {
	book, err := s.Book(ctx, charID)
	if err != nil {
		return 0, 0, err
	}
	level = book.Pages[page]
	if level < 1 {
		return 0, 0, ErrClosed
	}
	next := s.data.FindMytcDetail(page, level+1)
	if level >= MaxLevel || next == nil {
		return level, 0, ErrMax
	}
	return level, int(next.Cost), nil
}

func (s *Service) LevelUp(ctx context.Context, charID int64, page, from int) (Book, error) {
	return s.change(ctx, charID, func(book *Book) error {
		if from < 1 || from >= MaxLevel || book.Pages[page] != from {
			return ErrRetry
		}
		book.Pages[page]++
		return nil
	})
}

func (s *Service) Buy(ctx context.Context, charID int64, pack int) (Book, error) {
	return s.change(ctx, charID, func(book *Book) error {
		if _, ok := PackOf(pack); !ok {
			return ErrPage
		}
		if book.Left(pack) == 0 {
			return ErrSoldOut
		}
		book.Bought[pack-1]++
		return nil
	})
}

func (s *Service) Props(ctx context.Context, charID int64) (map[int]float64, error) {
	book, err := s.Book(ctx, charID)
	if err != nil || len(book.Pages) == 0 {
		return nil, err
	}
	owner, err := s.characters.FindByID(ctx, charID)
	if err != nil || owner == nil {
		return nil, err
	}
	total := map[int]float64{}
	for page, level := range book.Pages {
		row := s.data.FindMytcDetail(page, level)
		if row == nil {
			continue
		}
		for prop, value := range parseProps(classProps(row, int(owner.ClassID))) {
			total[prop] += value
		}
	}
	return total, nil
}

func classProps(row *models.MytcDetailTemplate, class int) string {
	columns := []string{row.C1, row.C2, row.C3, row.C4, row.C5, row.C6}
	if class < 1 || class > len(columns) {
		return ""
	}
	return columns[class-1]
}

func parseProps(text string) map[int]float64 {
	props := map[int]float64{}
	for _, part := range strings.Split(text, "|") {
		name, amount, found := strings.Cut(part, ":")
		prop, err := strconv.Atoi(strings.TrimSpace(name))
		value, valueErr := strconv.ParseFloat(strings.TrimSpace(amount), 64)
		if found && err == nil && valueErr == nil && prop > 0 && value > 0 {
			props[prop] += value
		}
	}
	return props
}
