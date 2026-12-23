// Reason of a change, carried in the context to the database, where the ledger triggers store it.
package audit

import "context"

type reasonKey struct{}

func WithReason(ctx context.Context, reason string) context.Context {
	return context.WithValue(ctx, reasonKey{}, reason)
}

func Reason(ctx context.Context) string {
	reason, _ := ctx.Value(reasonKey{}).(string)
	return reason
}
