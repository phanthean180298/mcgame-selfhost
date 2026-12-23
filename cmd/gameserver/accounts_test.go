// Tests for the feature switches set in the dashboard.
package main

import "testing"

func TestFeatureGate(t *testing.T) {
	gate := featureGate(func(name string) bool { return name != "pk" }, gatedMethods)
	if gate("pkInvite") == nil {
		t.Fatal("pkInvite must be refused while PK is off")
	}
	if gate("marriageRequest") != nil || gate("say") != nil {
		t.Fatal("other methods must pass")
	}
}
