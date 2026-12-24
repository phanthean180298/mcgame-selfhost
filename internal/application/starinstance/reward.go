// Open-sourced by BaoLT

// Reward formulas for Tinh Giới Thập Nhị Cung wins.
package starinstance

func StarPntForLevel(level int) int {
	return level * 10
}

const (
	shardsPerWin   = 1
	shardBeforeOne = 3315
)

func ShardForPalace(sid int) (templateID, count int) {
	return shardBeforeOne + sid, shardsPerWin
}
