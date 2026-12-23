SET local check_function_bodies = off;

REVOKE ALL ON TABLE "player"."character_activity_states" FROM "game_server";

GRANT DELETE, INSERT, SELECT, UPDATE ON TABLE "player"."character_activity_states" TO "game_server";
