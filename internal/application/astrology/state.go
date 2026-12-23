// Open-sourced by BaoLT

// State encode/decode helpers for the astrology feature-state JSONB blob.
// The blob is persisted under feature_key="magic_array" in character_stat_features.
package astrology

func decodeState(raw map[string]interface{}) *AstrologicState {
	state := &AstrologicState{
		StarsCollected: toIntSlice(raw["starsCollected"]),
		StarsToPick:    toIntSlice(raw["starsToPick"]),
		Shown:          toIntSlice(raw["shown"]),
		Completed:      toIntSlice(raw["completed"]),
	}
	state.Cycle, _ = raw["cycle"].(string)
	state.PickCount, _ = toInt(raw["pickCount"])
	state.RefreshCount, _ = toInt(raw["refreshCount"])
	state.BuyPickCount, _ = toInt(raw["buyPickCount"])
	formulas, _ := raw["formulas"].([]interface{})
	for _, formula := range formulas {
		state.Formulas = append(state.Formulas, toIntSlice(formula))
	}
	return state
}

func encodeState(state *AstrologicState) map[string]interface{} {
	formulas := make([]interface{}, 0, len(state.Formulas))
	for _, formula := range state.Formulas {
		formulas = append(formulas, fromInts(formula))
	}
	return map[string]interface{}{
		"cycle":          state.Cycle,
		"pickCount":      float64(state.PickCount),
		"refreshCount":   float64(state.RefreshCount),
		"buyPickCount":   float64(state.BuyPickCount),
		"starsCollected": fromInts(state.StarsCollected),
		"starsToPick":    fromInts(state.StarsToPick),
		"shown":          fromInts(state.Shown),
		"completed":      fromInts(state.Completed),
		"formulas":       formulas,
	}
}

func fromInts(values []int) []interface{} {
	out := make([]interface{}, len(values))
	for i, value := range values {
		out[i] = float64(value)
	}
	return out
}

func toInt(v interface{}) (int, bool) {
	switch x := v.(type) {
	case float64:
		return int(x), true
	case int:
		return x, true
	case int64:
		return int(x), true
	}
	return 0, false
}

func toIntSlice(v interface{}) []int {
	arr, ok := v.([]interface{})
	if !ok {
		return []int{}
	}
	out := make([]int, 0, len(arr))
	for _, elem := range arr {
		if n, ok := toInt(elem); ok {
			out = append(out, n)
		}
	}
	return out
}
