-- Before invited players enter the test host: no trade between players, no gold inside a trade, no
-- auction, no top-up. The running server reads the change at once. Fails, and changes nothing, if one
-- of the switches is missing. To try trade again after the test: set the first two back to true.
begin;
update "public"."game_tuning" set "value" = 'false'::jsonb
 where "key" in ('feature_trade_enabled', 'feature_gold_transfer_enabled', 'feature_auction_enabled');
do $$
begin
    if (select count(*) from "public"."game_tuning"
         where "key" in ('feature_trade_enabled', 'feature_gold_transfer_enabled', 'feature_auction_enabled')
           and "value" = 'false'::jsonb) <> 3 then
        raise exception 'a trade switch is missing';
    end if;
    if not exists (select 1 from "public"."gm_settings" where "key" = 'donate_enabled' and "value"::text in ('false', '"false"')) then
        raise exception 'top-up is not switched off';
    end if;
end
$$;
commit;
