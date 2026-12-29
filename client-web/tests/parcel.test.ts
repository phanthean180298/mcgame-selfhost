import { expect, test } from "vitest";
import { hasGift, mailOf } from "../src/game/mail.ts";
import { isPaid, parcelRefusal, parcelWords, payQuestion, takeRefusal } from "../src/game/parcel.ts";
import { ownedOf } from "../src/game/items.ts";
import { petOf } from "../src/game/pets.ts";

const thing = ownedOf({ id: 12, tid: 4841, sid: 2101, type: 28, stackNum: 2, color: 1, binded: false });
const pet = petOf({ id: 7, petName: "Mèo" });
const row = { id: 7, senderId: 3, sn: "Lan", receiverId: 185, subject: "Bán", text: "", money: 0, gold: 0, codFlag: 1, codMoney: 40, codGold: 5, itemType: 39, itemId: 7, stackNum: 1, pet: { id: 7, petName: "Mèo" }, date: 1, readDate: -1 };

test("sends every field as the original does", () => {
  expect(parcelWords({})).toEqual({ codFlag: -1, codMoney: 0, codGold: 0, money: 0, gold: 0, type: -1, id: -1, readDate: -1 });
  expect(parcelWords({ thing, asks: { money: 3, gold: 4 } })).toMatchObject({ codFlag: 1, codMoney: 3, codGold: 4, type: 9, id: 12 });
  expect(parcelWords({ pet, gives: { money: 1, gold: 2 } })).toMatchObject({ codFlag: -1, money: 1, gold: 2, type: 39, id: 7 });
});
test("refuses more than the purse holds and a price for nothing", () => {
  const self = { money: 10, gold: 1 };
  expect(parcelRefusal({ gives: { money: 11, gold: 0 } }, self)).toBe("Lỗi số vàng điền vào!");
  expect(parcelRefusal({ asks: { money: 5, gold: 0 } }, self)).toContain("phải kèm");
  expect(parcelRefusal({ thing, asks: { money: 5, gold: 0 } }, self)).toBeUndefined();
  expect(parcelRefusal({ asks: { money: 0, gold: 0 } }, self)).toBeUndefined();
});
test("reads a mail with a pet that asks for a payment", () => {
  const mail = mailOf(row);
  expect([hasGift(mail), isPaid(mail), mail.gift]).toEqual([true, true, undefined]);
  expect(payQuestion(mail)).toBe("Đây là thư {#FF0000|Thu phí}, vui lòng đọc kỹ để tránh bị lừa. \nXác nhận trả [{#FF0000|5}] vàng và [{#FF0000|40}] bạc cho [Lan]?");
  expect(payQuestion(mailOf({ ...row, codGold: 0 }))).toContain("trả [{#FF0000|40}] bạc cho");
});
test("a thing of a player keeps its stars", () => {
  const { gift } = mailOf({ ...row, itemType: 19, itemId: 12, thing: { id: 5, tid: 12, type: 18, upgradeNum: 6, stackNum: 1 } });
  expect([gift?.equipment, gift?.thing?.stars]).toEqual([true, 6]);
});
test("tells why a mail cannot be taken", () => {
  const session = { self: { money: 40, gold: 5, petMaxNum: 1 }, things: new Map(), pets: new Map() };
  expect(takeRefusal(mailOf(row), session)).toBeUndefined();
  expect(takeRefusal(mailOf(row), { ...session, self: { money: 39, gold: 5, petMaxNum: 1 } })).toContain("đủ tiền");
  expect(takeRefusal(mailOf(row), { ...session, pets: new Map([[1, pet]]) })).toContain("túi pet");
});
