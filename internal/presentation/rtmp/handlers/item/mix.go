// Open-sourced by BaoLT

// Material mixing handlers for upgrading item quality through combination.
package item

import "mcgame-server/internal/infrastructure/rtmp"

func (h *Handler) MaterialMixOne(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.materialMix(ctx, args, false)
}

func (h *Handler) MaterialMixAll(ctx *rtmp.RPCContext, args []interface{}) (interface{}, error) {
	return h.materialMix(ctx, args, true)
}

func (h *Handler) materialMix(ctx *rtmp.RPCContext, args []interface{}, all bool) (interface{}, error) {
	req, err := h.readComposeRequest(ctx, args)
	if err != nil {
		return nil, err
	}
	product, ok := h.materialProduct(ctx, req)
	if !ok {
		return map[string]interface{}{"flag": false}, nil
	}
	return h.compose(ctx, req, product, all)
}
