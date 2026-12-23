// Items whose only purpose is a feature this server does not have yet. They are neither sold nor dropped,
// so nobody pays for something that does nothing. Types used by a working feature (magic weapon stones,
// star items, fairy skill books) are not listed even though double-clicking them does nothing.
// Remove a type here when its feature is finished.
package item

var unfinishedTypes = map[int]bool{
	515: true,
	517: true,
	518: true,
	525: true,
	527: true,
}

var neededByQuest = map[int]bool{
	2391: true,
	2392: true,
}

var usedByWings = map[int]bool{
	2843: true,
	2906: true,
	2907: true,
	2937: true,
	3017: true,
	3021: true,
}

func IsUnfinished(templateID, templateType int) bool {
	return unfinishedTypes[templateType] && !neededByQuest[templateID] && !usedByWings[templateID]
}
