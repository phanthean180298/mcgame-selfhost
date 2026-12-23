// The server is full. Position is the place in the waiting line, 1 is next.
package errors

import "fmt"

type ServerFull struct{ Position int }

func (e *ServerFull) Error() string {
	return fmt.Sprintf("server is full, place %d in the line", e.Position)
}

func (e *ServerFull) Unwrap() error { return ErrServerMaintenance }
