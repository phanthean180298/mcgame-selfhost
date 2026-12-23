SET local check_function_bodies = off;

REVOKE ALL ON TABLE "public"."game_tuning" FROM "anon";

REVOKE ALL ON TABLE "public"."game_tuning" FROM "authenticated";

REVOKE ALL ON TABLE "public"."gateway_config" FROM "anon";

REVOKE ALL ON TABLE "public"."gateway_config" FROM "authenticated";

REVOKE ALL ON TABLE "public"."gm_settings" FROM "anon";

REVOKE ALL ON TABLE "public"."gm_settings" FROM "authenticated";

REVOKE ALL ON TABLE "public"."server_settings" FROM "anon";

REVOKE ALL ON TABLE "public"."server_settings" FROM "authenticated";

ALTER TABLE "public"."game_tuning"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."gateway_config"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."gm_settings"
  ENABLE ROW LEVEL SECURITY;

ALTER TABLE "public"."server_settings"
  ENABLE ROW LEVEL SECURITY;
