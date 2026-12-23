SET local check_function_bodies = off;

ALTER TABLE "player"."auctions"
  ADD CONSTRAINT "auctions_stack_not_negative" CHECK ((stack_count >= 0));

ALTER TABLE "player"."character_items"
  ADD CONSTRAINT "character_items_stack_not_negative" CHECK ((stack_count >= 0));

ALTER TABLE "player"."character_wallet"
  ADD CONSTRAINT "character_wallet_not_negative" CHECK (((gold >= 0) AND (gold_bind >= 0) AND (money >= 0) AND (money_bind >= 0)));

ALTER TABLE "player"."guild_warehouse"
  ADD CONSTRAINT "guild_warehouse_stack_not_negative" CHECK ((stack_count >= 0));
