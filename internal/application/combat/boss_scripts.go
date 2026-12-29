// Skills of the bosses that the original server drove by a script of its own (creature column "aiid", and the
// bosses of the nine floors): the data gives them no skill list. Their skills are in the original skill table,
// used by no other monster, in blocks that follow the order in which the bosses were added. A skill is given to
// a boss because its name or text names that boss, or because it lies in the block of its group; which of the two
// is noted per boss in docs/memory/boss-skills.md. Nothing here is a number: the sizes are those of the table.
// The lists of 1193, 1194, 2012 and 2013 and all but the last skill of Rada were seen in filmed fights.
package combat

const (
	atulaWorld, atulaBook, atulaNine = 786, 1930, 1306

	passiveKind  = 11
	mirrorKind   = 13
	killSkill    = 23
	summonSkill  = 24
	othersTarget = 13

	fullCut = 100
)

var bossScripts = map[int][]int{
	786: {6026, 6027, 6028, 6029}, 1930: {6026, 6027, 6028, 6029}, 1306: {6026, 6027, 6028, 6029},
	806: {6040, 6041, 6042}, 1932: {6040, 6041, 6042}, 1312: {6040, 6041, 6042},
	817: {6044, 6045, 6046}, 1933: {6044, 6045, 6046}, 1931: {3303},
	1193: {5876, 5877, 5878}, 2012: {5876, 5877, 5878}, 1194: {5880}, 2013: {5880},
	1303: {6015, 6016, 6018}, 1304: {6015, 6016, 6018},

	1245: {5894, 5895}, 1252: {5894, 5895}, 1284: {5981, 5982}, 1305: {5981, 5982},
	1246: {5898, 5899, 5900}, 1247: {5896, 5897}, 1248: {5901},
	1285: {5987, 5988, 5989}, 1286: {5984, 5985, 5986}, 1287: {5990, 5991}, 1288: {5992, 5993, 5994},
	1289: {5995}, 1290: {5995}, 1291: {5995},

	1255: {5935, 5936, 5937, 5938, 5939}, 1256: {5937, 5938},
	1300: {6020, 6021, 6022, 6023, 6024}, 1301: {6021, 6022},

	1272: {5963, 5964}, 1273: {5963, 5964}, 1315: {5963, 5964},
	1274: {5965, 5966}, 1275: {5967, 5968, 5975}, 1276: {5972, 5973}, 1277: {5976, 5977}, 1278: {5970, 5971},
	1280: {5978}, 1281: {5979}, 1282: {5980},
	1269: {5996, 5997, 6017}, 1292: {5998}, 1293: {6001}, 1294: {5999}, 1295: {6000}, 1296: {6002, 6003}, 1297: {6004, 6005},
	1307: {6030, 6031, 6032}, 1308: {6033, 6034}, 1309: {6035, 6036}, 1310: {6037, 6038}, 1311: {6039},

	2182: {6791, 6792, 6793}, 2183: {6807, 6808, 6812}, 2184: {6800, 6801, 6802}, 2185: {6809, 6810, 6811},
	2186: {6803, 6804, 6805, 6806}, 2187: {6803, 6804, 6805, 6806}, 2188: {6803, 6804, 6805, 6806},
	2189: {6794, 6795, 6796}, 2190: {6794, 6795, 6796}, 2191: {6797, 6798, 6799},
	2192: {6813, 6814, 6816, 6817, 6818, 6819}, 2193: {6820, 6821, 6822},
	2194: {6823, 6826, 6829, 6830}, 2195: {6824, 6825, 6827, 6829},
	2196: {6831, 6832, 6833, 6834, 6835, 6836, 6837},
	2235: {6857, 6863}, 2236: {6866, 6867, 6868, 6869}, 2237: {6857, 6863}, 2238: {6858, 6864}, 2239: {6859, 6865},
	2240: {6871, 6872, 6873, 6874, 6884}, 2241: {6875, 6876}, 2242: {6877, 6883}, 2243: {6878, 6879},
	2244: {6880, 6885, 6888}, 2245: {6881, 6882, 6887},

	2288: {71052}, 2289: {71053}, 2320: {71064, 71065},
	2327: {71069, 71070}, 2328: {71071}, 2329: {71073}, 2330: {71074},
}

func (a *GamedataSkillAdapter) GetCreatureSkillIDs(creatureTemplateID int) []int {
	if a.manager == nil || creatureTemplateID <= 0 {
		return nil
	}
	listed := bossScripts[creatureTemplateID]
	if entries := a.manager.GetCreatureSkills(creatureTemplateID); len(entries) > 0 {
		listed = make([]int, 0, len(entries))
		for _, entry := range entries {
			listed = append(listed, int(entry.Sid))
		}
	}
	ids, seen := make([]int, 0, len(listed)), map[int]bool{}
	for _, id := range listed {
		if id <= 0 || seen[id] || !a.usable(id) {
			continue
		}
		seen[id] = true
		ids = append(ids, id)
	}
	return ids
}

func (a *GamedataSkillAdapter) usable(skillID int) bool {
	template := a.manager.GetSkill(skillID)
	if template == nil {
		return false
	}
	switch int(template.Type) {
	case passiveKind, mirrorKind:
		return false
	case summonSkill:
		return revivesByText(template.Description)
	}
	return true
}

func (a *GamedataSkillAdapter) HuntsStrongest(creatureTemplateID int) bool {
	switch creatureTemplateID {
	case atulaWorld, atulaBook, atulaNine:
		return true
	}
	return false
}
