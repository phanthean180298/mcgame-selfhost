# Pet Guard (Hộ Vệ, Chiến Thú)

State: `player.character_feature_states.pet_guard_data`.

- `lvData` "0" to "4": level of the holy beast (0) and the four war beasts (1 to 4). The client has no level 0, so a missing level is 1.
- `petData`: "0" to "4" are the pets standing at the five beasts. "11" to "45" are the guards: tens digit = war beast, ones digit = guard place.

## Stats (`internal/application/pet/pet_guard_bonus.go`)

Table `data.data_tbl_pet_guard`: rows by `sid` (war beast) and `lev` (1 to 30), values are raw / 10000. Same formula as `PetGuardPanel.as`.

- The pet at war beast 1 to 4 gets the four stats of that beast × (1 + sum of its guards' percent). A guard gives 0.0016 / 0.08 / 0.4 / 2 / 10 percent from white to orange.
- The pet at the holy beast gets all sixteen stats × the holy percent (0 / 3 / 8 / 15 / 25 by level) × (1 + 1 to 5 percent by the pet's own colour) on top.
- Guards get nothing. Properties 59, 60, 62, 63 and critical damage (71) are shares of one in the table and percent in the pet.
- Check: with everything full the HP is 84036.09, equal to `PET_GUARD_MAX_PROP` of the client (`pet_guard_bonus_test.go`).

## Upgrade (`pet_guard_upgrade.go`)

- `upGuardSid(sid, costType)`: cost type 1 = gold, 2 = token.
- Holy beast: highest level 5, token `petguardout`, gold 7500 / 15000 / 25000 / 38000, tokens 75 / 150 / 250 / 380.
- War beasts: highest level 30, token `petguardin`, price from the table row of the current level.

## Placing

- One war beast takes at most three pets of the same kind.

## Files

- `internal/application/pet/pet_guard.go`: state, placing. `internal/presentation/rtmp/handlers/pet/pet_guard.go`: RPCs `getPetGuardData`, `movePetToPetGuardSid`, `putDownPet`, `upGuardSid`.
