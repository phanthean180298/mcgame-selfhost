// Arrays with holes arrive as ECMA arrays, also deep inside of what a client sends. PlainAMF turns them
// into maps by their index, so that what is checked and stored has only the two plain kinds of containers.
package utils

import (
	"fmt"

	amf0 "github.com/yutopp/go-amf0"
)

func PlainAMF(raw interface{}) interface{} {
	switch value := raw.(type) {
	case amf0.ECMAArray:
		return PlainAMF(map[string]interface{}(value))
	case map[interface{}]interface{}:
		named := make(map[string]interface{}, len(value))
		for key, inner := range value {
			named[fmt.Sprintf("%v", key)] = PlainAMF(inner)
		}
		return named
	case map[string]interface{}:
		plain := make(map[string]interface{}, len(value))
		for key, inner := range value {
			plain[key] = PlainAMF(inner)
		}
		return plain
	case []interface{}:
		plain := make([]interface{}, len(value))
		for index, inner := range value {
			plain[index] = PlainAMF(inner)
		}
		return plain
	}
	return raw
}
