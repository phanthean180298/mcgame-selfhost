// A few bytes must not make the decoder reserve gigabytes or recurse without end.
package amf0

import (
	"bytes"
	"testing"
)

func TestArrayLengthIsNotTrusted(t *testing.T) {
	var v interface{}
	if err := NewDecoder(bytes.NewReader([]byte{byte(MarkerStrictArray), 0x7f, 0xff, 0xff, 0xff})).Decode(&v); err == nil {
		t.Fatal("an array of two billion elements was accepted")
	}
}

func TestDepthIsLimited(t *testing.T) {
	var v interface{}
	body := bytes.Repeat([]byte{byte(MarkerStrictArray), 0, 0, 0, 1}, 1000)
	if err := NewDecoder(bytes.NewReader(append(body, byte(MarkerNull)))).Decode(&v); err == nil {
		t.Fatal("1000 levels were accepted")
	}
}
