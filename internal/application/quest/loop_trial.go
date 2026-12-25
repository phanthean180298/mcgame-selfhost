// The cultivation loop (id 6) sends the player to the champion of one of the six clans. The champions stand on the
// clan maps all the time, unlike the bosses of loop_boss.go, but their rows name no quest, so the pairs are kept here.
package quest

var loopTrialByNPC = map[int]int{
	1152: 7532,
	1153: 7533,
	1154: 7534,
	1155: 7535,
	1156: 7536,
	1157: 7537,
}

func (s *Service) LoopTrialNpcQuest(npcID int) (int, bool) {
	questID, ok := loopTrialByNPC[npcID]
	return questID, ok
}
