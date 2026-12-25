// Class and couple skill books: which first level skill each book teaches. The book rows name no skill id,
// so the pairs come from the same name, class and level in both tables; book 1415 "Tà Năng Kết Giới" is
// skill 3422 "Kết Giới Tà Năng". The book is the whole price of the first level.
package skill

import (
	"context"

	domainskill "mcgame-server/internal/domain/skill"
	pkgerrors "mcgame-server/pkg/errors"
)

var skillByBook = map[int]int{
	44: 1010, 45: 1098, 46: 1086, 106: 1716, 107: 1726, 108: 1746, 109: 1736, 115: 1757, 116: 1767, 117: 1778,
	118: 1789, 119: 1830, 120: 1809, 121: 1840, 123: 1799, 124: 1851, 129: 1862, 130: 1819, 132: 1872, 270: 1882,
	134: 1892, 135: 1903, 136: 1977, 137: 1923, 138: 1933, 139: 1913, 140: 1955, 141: 1943, 142: 1967, 143: 1990,
	144: 2002, 145: 2012, 146: 2652, 147: 2032, 148: 2043, 149: 2057, 150: 2067, 151: 2078, 152: 2089, 153: 2100,
	154: 2114, 155: 2124, 157: 2134, 159: 2144, 160: 2154, 161: 2164, 162: 2175, 165: 2205, 166: 2195, 167: 2185,
	168: 2215, 169: 2225, 170: 2235, 171: 2245, 172: 2258, 173: 2267, 174: 2278, 175: 2289, 176: 2299, 177: 3139,
	1317: 3305, 1414: 3421, 1415: 3422, 1416: 3390, 1417: 3423, 1418: 3426, 1419: 3424, 1727: 3774,
}

func SkillOfBook(bookID int) (int, bool) {
	skillID, ok := skillByBook[bookID]
	return skillID, ok
}

func (s *Service) LearnSkillByBook(ctx context.Context, charID int64, bookID int) (*domainskill.CharacterSkill, error) {
	skillID, ok := SkillOfBook(bookID)
	if !ok {
		return nil, pkgerrors.ErrNotFound
	}
	template, char, err := s.validateNormalSkillRequest(ctx, charID, skillID, false)
	if err != nil {
		return nil, err
	}
	learned, err := s.skillRepo.FindByCharacterID(ctx, charID)
	if err != nil {
		return nil, err
	}
	if current, _ := s.findSkillFamilyEntry(learned, template); current != nil {
		return nil, ErrSkillAlreadyLearned
	}
	return s.createNormalSkill(ctx, charID, skillID, template, char)
}
