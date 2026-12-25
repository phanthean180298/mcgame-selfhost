// Open-sourced by BaoLT

// Jewel upgrade handlers: combine N jewels for a chance to produce the next-tier jewel.
// Uses nextJewelTid from the item template to determine the upgraded jewel template.
package item

import "mcgame-server/internal/infrastructure/rtmp"

func (h *Handler) JewelUpdateOne(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.jewelUpdate(ctx, args, false)
}

func (h *Handler) JewelUpdateAll(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.jewelUpdate(ctx, args, true)
}

func (h *Handler) jewelUpdate(ctx *rtmp.RPCContext, args []interface{}, all bool) (interface{}, error) {
	req, err := h.readComposeRequest(ctx, args)
	if err != nil {
		return nil, err
	}
	product, ok := h.jewelProduct(req)
	if !ok {
		return map[string]interface{}{"flag": false}, nil
	}
	return h.compose(ctx, req, product, all)
}
