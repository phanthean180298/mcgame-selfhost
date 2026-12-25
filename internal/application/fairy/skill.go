// Open-sourced by BaoLT

// Fairy skill / state / lifecycle operations.
//
//	onSkill            teach a skill from a Bí Kíp Tinh Linh item -> {flag,id,sindex,skill}
//	                   stores the level-1 TBL_SKILL id (via SkillItemToTblSkill map)
//	upFairySkill       upgrade a learned skill 1->2->3 via TBL_SKILL chain;
//	                   consumes ITEM_FAIRY_SKILL_UP_ITEM=3583 (1 book lv1->2, 3 books lv2->3)
//	fairySkillConfigChange store the active skill config (fire-and-forget, no push)
//	changeFairyState   toggle guard(1)/rest(0), the first guard binds the fairy -> push onFairyOn/onFairyOff (+onUpdateFairy)
//	delFairy           release a fairy -> push onDelFairy
//
// skillIndex (int, 1-based = tab*4 + N where N=button 1..4) maps to the persisted
// skillFlag key as sindex = "s"+skillIndex (range s1..s20). The integer->sN mapping
// comes from FairySkillCanvas.as: upSkill(N) with skillIndex = selectedTabIndex*4 + N.
// nextSkillSlot iterates s1..s20 to find the first empty slot.
package fairy

import (
	"context"
	"errors"
	"strconv"
)

const (
	ItemFairySkillUpItem = 3583

	fairyStateRest  = 0
	fairyStateGuard = 1

	skillMaxLevel = 3

	skillConfigLists = 3
	skillConfigSlots = 5
)

var ErrSkillLevel = errors.New("Cấp độ trưởng thành của tinh linh quá thấp")

var ErrSkillMaxLevel = errors.New("Kỹ năng đã đạt cấp tối đa")

type SkillResult struct {
	Flag   bool
	ID     int64
	Sindex string
	Skill  int
	Code   int
}

type StateChange struct {
	CharID  int64
	FairyID int64
	State   int
	ResCode int64
	Rested  []int64
}

func skillIndexToSindex(skillIndex int) string {
	if skillIndex < 1 {
		skillIndex = 1
	}
	return "s" + strconv.Itoa(skillIndex)
}

func (s *Service) OnSkill(ctx context.Context, charID, fairyID, skillBookSlotID int64) (*SkillResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	f, ok := state.fairy(fairyID)
	if !ok {
		return &SkillResult{Flag: false, Code: 2}, ErrFairyMissing
	}
	item, err := s.items.GetItemByID(ctx, charID, skillBookSlotID)
	if err != nil {
		return nil, err
	}
	if item == nil {
		return &SkillResult{Flag: false, Code: 2}, ErrItemNotFound
	}
	skillID, mapped := SkillItemToTblSkill[item.TemplateID]
	if !mapped {
		return &SkillResult{Flag: false, Code: 2}, ErrItemNotFound
	}
	for _, learned := range f.SkillFlag {
		if s.sameSkillFamily(learned, skillID) {
			return &SkillResult{Flag: false, Code: 1}, ErrSkillDuplicate
		}
	}
	if s.gameData != nil {
		if book := s.gameData.GetItem(item.TemplateID); book != nil && gexpToLv(f.Gexp) < int(book.ReqLevel) {
			return &SkillResult{Flag: false, Code: 1}, ErrSkillLevel
		}
	}
	sindex := s.nextSkillSlot(f)
	if sindex == "" {
		return &SkillResult{Flag: false, Code: 2}, ErrSkillFailed
	}
	if _, _, err := s.items.ConsumeItemStackByID(ctx, charID, skillBookSlotID, 1); err != nil {
		return &SkillResult{Flag: false, Code: 2}, err
	}
	f.SkillFlag[sindex] = skillID
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	return &SkillResult{Flag: true, ID: fairyID, Sindex: sindex, Skill: skillID}, nil
}

func (s *Service) UpSkill(ctx context.Context, charID, fairyID int64, skillIndex int) (*SkillResult, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	f, ok := state.fairy(fairyID)
	if !ok {
		return &SkillResult{Flag: false, Code: 2}, ErrFairyMissing
	}
	if skillIndex < 1 || skillIndex > 20 {
		return &SkillResult{Flag: false, Code: 2}, ErrSkillFailed
	}
	sindex := skillIndexToSindex(skillIndex)
	currentID, exists := f.SkillFlag[sindex]
	if !exists {
		return &SkillResult{Flag: false, Code: 2}, ErrSkillFailed
	}
	if s.skillData == nil {
		return &SkillResult{Flag: true, ID: fairyID, Sindex: sindex, Skill: currentID}, nil
	}
	cur := s.skillData.GetSkill(currentID)
	if cur == nil {
		return &SkillResult{Flag: false, Code: 2}, ErrSkillFailed
	}
	if int(cur.Level) >= skillMaxLevel {
		return &SkillResult{Flag: false, Code: 3}, ErrSkillMaxLevel
	}
	newID := 0
	for _, sk := range s.skillData.GetAllSkills() {
		if sk.CodeName == cur.CodeName && int(sk.Level) == int(cur.Level)+1 {
			newID = int(sk.ID)
			break
		}
	}
	if newID == 0 {
		return &SkillResult{Flag: false, Code: 2}, ErrSkillFailed
	}
	bookCount := 1
	if int(cur.Level) == 2 {
		bookCount = 3
	}
	ok2, err := s.items.ConsumeItemsByTemplateID(ctx, charID, ItemFairySkillUpItem, bookCount)
	if err != nil {
		return &SkillResult{Flag: false, Code: 2}, err
	}
	if !ok2 {
		return &SkillResult{Flag: false, Code: 2}, ErrSkillFailed
	}
	f.SkillFlag[sindex] = newID
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	return &SkillResult{Flag: true, ID: fairyID, Sindex: sindex, Skill: newID}, nil
}

func (s *Service) SetSkillConfig(ctx context.Context, charID, fairyID int64, config map[string]interface{}) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return err
	}
	f, ok := state.fairy(fairyID)
	if !ok {
		return ErrFairyMissing
	}
	f.Config = cleanSkillConfig(config)
	return s.saveState(ctx, charID, state)
}

func (s *Service) ChangeState(ctx context.Context, charID, fairyID int64, newState int) (*StateChange, error) {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return nil, err
	}
	f, ok := state.fairy(fairyID)
	if !ok {
		return nil, ErrFairyMissing
	}
	if newState != fairyStateGuard {
		newState = fairyStateRest
	}
	rested := make([]int64, 0, 1)
	if newState == fairyStateGuard {
		for id, other := range state.Fairies {
			if other != nil && id != fairyID && other.State == fairyStateGuard {
				other.State = fairyStateRest
				rested = append(rested, id)
			}
		}
	}
	f.State = newState
	if newState == fairyStateGuard {
		f.Binded = 1
	}
	if err := s.saveState(ctx, charID, state); err != nil {
		return nil, err
	}
	resCode := int64(0)
	if newState == fairyStateGuard {
		resCode = s.skinResCode(ctx, charID, f.Tid)
	}
	return &StateChange{CharID: charID, FairyID: fairyID, State: newState, ResCode: resCode, Rested: rested}, nil
}

func (s *Service) Delete(ctx context.Context, charID, fairyID int64) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	state, err := s.loadState(ctx, charID)
	if err != nil {
		return err
	}
	if _, ok := state.fairy(fairyID); !ok {
		return ErrFairyMissing
	}
	delete(state.Fairies, fairyID)
	return s.saveState(ctx, charID, state)
}

func (s *Service) nextSkillSlot(f *Fairy) string {
	for i := 0; i < 20; i++ {
		key := "s" + strconv.Itoa(i+1)
		if _, ok := f.SkillFlag[key]; !ok {
			return key
		}
	}
	return ""
}

func (s *Service) skinResCode(ctx context.Context, charID int64, tid int) int64 {
	if skin, err := s.loadSkinState(ctx, charID); err == nil && skin.ActFairy > 0 {
		tid = skin.ActFairy
	}
	if s.gameData == nil {
		return 0
	}
	template := s.gameData.GetFairyTempalte(tid)
	if template == nil {
		return 0
	}
	return int64(template.Rc)
}

func (s *Service) GuardLook(ctx context.Context, charID int64) (int64, bool) {
	state, err := s.loadState(ctx, charID)
	if err != nil {
		return 0, false
	}
	for _, f := range state.Fairies {
		if f != nil && f.State == fairyStateGuard {
			code := s.skinResCode(ctx, charID, f.Tid)
			return code, code > 0
		}
	}
	return 0, false
}

func (s *Service) sameSkillFamily(learned, wanted int) bool {
	if learned == wanted {
		return true
	}
	if s.skillData == nil {
		return false
	}
	a, b := s.skillData.GetSkill(learned), s.skillData.GetSkill(wanted)
	return a != nil && b != nil && a.CodeName == b.CodeName
}

func cleanSkillConfig(config map[string]interface{}) map[string]interface{} {
	clean := map[string]interface{}{}
	selected, ok := intFrom(config[skillConfigSel])
	if !ok || selected < -1 || selected >= skillConfigLists {
		selected = -1
	}
	clean[skillConfigSel] = selected
	for i := 0; i < skillConfigLists; i++ {
		list, ok := config[strconv.Itoa(i)].(map[string]interface{})
		if !ok {
			continue
		}
		row := map[string]interface{}{}
		for slot := 0; slot < skillConfigSlots; slot++ {
			key := "c" + strconv.Itoa(slot)
			id, ok := intFrom(list[key])
			if !ok || id <= 0 {
				id = -1
			}
			row[key] = id
		}
		clean[strconv.Itoa(i)] = row
	}
	return clean
}
