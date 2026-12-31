// Reads the loosely typed values of the answers.
package main

import (
	"strconv"

	"github.com/yutopp/go-amf0"
)

func object(value any) map[string]any {
	switch v := value.(type) {
	case map[string]any:
		return v
	case amf0.ECMAArray:
		return map[string]any(v)
	}
	return nil
}

func list(value any) []any {
	switch v := value.(type) {
	case []any:
		return v
	case amf0.ECMAArray:
		values := make([]any, len(v))
		for key, item := range v {
			if i, err := strconv.Atoi(key); err == nil && i < len(values) {
				values[i] = item
			}
		}
		return values
	}
	return nil
}

func number(value any) int {
	switch v := value.(type) {
	case float64:
		return int(v)
	case int:
		return v
	case int64:
		return int(v)
	case string:
		n, _ := strconv.ParseFloat(v, 64)
		return int(n)
	}
	return 0
}
