import { beforeEach, expect, test, vi } from "vitest";
import { startApp } from "../src/ui/app.ts";
import type { WorldView } from "../src/world/view.ts";
import { battleRound, battleStart, entered, FakeServer, fighter, ME, no, ok, step } from "./fakeServer.ts";

const find = <E extends HTMLElement>(selector: string): E => {
  const found = document.querySelector<E>(selector);
  if (!found) throw new Error(`nothing matches ${selector}`);
  return found;
};
const buttonNamed = (name: string) =>
  [...document.querySelectorAll("button")].find((button) => button.textContent?.includes(name))!;

let server: FakeServer;
let view: WorldView;

beforeEach(() => {
  document.body.innerHTML = '<div id="app"></div>';
  server = new FakeServer();
  view = { draw: vi.fn(), toMap: (point) => point, destroy: vi.fn() };
  startApp(find("#app"), { url: "ws://x", createView: async () => view, createSocket: server.createSocket });
});

async function signIn() {
  find<HTMLInputElement>("#username").value = "a";
  find<HTMLInputElement>("#password").value = "secret";
  find("form").dispatchEvent(new Event("submit", { cancelable: true }));
}
async function play() {
  await signIn();
  await vi.waitFor(() => find(".character").click());
  await vi.waitFor(() => find(".world"));
}

test("offers to take over an account that is playing elsewhere", async () => {
  server.rules["session.sign_in"] = ({ data }) => (data.takeOver ? ok({ characters: [], limit: 4 }) : no("already_online"));
  expect(buttonNamed("Vào ở đây").hidden).toBe(true);
  await signIn();
  await vi.waitFor(() => expect(buttonNamed("Vào ở đây").hidden).toBe(false));
  buttonNamed("Vào ở đây").click();
  await vi.waitFor(() => find(".chooser"));
});

test("creates a character with the chosen looks, then returns to the list", async () => {
  server.rules["character.create"] = ({ data }) =>
    ok({ characters: [{ id: "5", name: data.name, level: 1, profession: data.profession, body: data.body }], limit: 1 });
  server.rules["session.sign_in"] = () => ok({ characters: [], limit: 4 });
  await signIn();
  await vi.waitFor(() => find(".chooser"));
  buttonNamed("Tạo nhân vật").click();
  find<HTMLInputElement>("#character-name").value = " Mơ ";
  find<HTMLInputElement>('input[value="male"]').checked = true;
  find<HTMLInputElement>('input[name="profession"][value="4"]').checked = true;
  find(".create-form").dispatchEvent(new Event("submit", { cancelable: true }));
  await vi.waitFor(() => expect(find(".character").textContent).toContain("Mơ"));
  expect(server.sent("character.create")[0]?.data).toEqual({ name: "Mơ", profession: 4, body: "male" });
  expect(find(".create-form").hidden).toBe(true);
  expect(buttonNamed("Tạo nhân vật").hidden).toBe(true);
});

test("plays: draws the world, shows a gate in reach and passes it", async () => {
  server.rules["world.use_gate"] = () => ok({}, [{ event: "world.entered", data: entered({ others: [] }) }]);
  server.rules["character.enter"] = () =>
    ok({}, [{ event: "world.entered", data: entered({ self: { ...entered().self, x: 950 } }) }]);
  await play();
  await vi.waitFor(() => expect(view.draw).toHaveBeenCalled());
  await vi.waitFor(() => expect(find(".place").textContent).toContain("1 người khác"));
  find(".gate-button").click();
  await vi.waitFor(() => expect(find(".place").textContent).toContain("Chỉ có bạn"), { timeout: 3000 });
  expect(server.sent("world.use_gate")[0]?.data).toEqual({ gateId: "g1" });
});

test("shows a notice as plain text", async () => {
  await play();
  server.socket.push({ event: "notice", data: { text: "<img src=x>" } });
  expect(find(".notice p").textContent).toBe("<img src=x>");
  expect(document.querySelector(".notice img")).toBeNull();
  server.socket.push({ event: "battle.started", data: battleStart() });
  await vi.waitFor(() => find(".battle"));
  find(".notice button").click();
  expect(document.querySelector(".notice")).toBeNull();
});

test("shows the age rating before signing in and in the world, and nothing when it is not set", async () => {
  await vi.waitFor(() => expect(find(".age-rating").textContent).toBe("16+"));
  expect(document.querySelector(".sign-in")).not.toBeNull();
  await play();
  expect(find(".age-rating").hidden).toBe(false);
  server.rules["session.hello"] = () => ok({ protocol: 1, serverTime: 0, ageRating: "" });
  server.socket.drop();
  await vi.waitFor(() => expect(find(".age-rating").hidden).toBe(true), { timeout: 3000 });
});

test("explains that the play time of today is over", async () => {
  await play();
  server.socket.push({ event: "notice", data: { text: "Hẹn gặp lại." } });
  server.socket.push({ event: "session.ended", data: { reason: "play_time_over" } });
  expect(document.querySelector(".notice")).toBeNull();
  expect(find(".centred").textContent).toContain("60 phút");
});

test("keeps the map on screen while reconnecting, and never stores the password", async () => {
  await play();
  server.isDown = true;
  server.socket.drop();
  expect(find(".link-note").hidden).toBe(false);
  expect(document.querySelector(".world")).not.toBeNull();
  expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("secret");
  expect(document.cookie).toBe("");
  buttonNamed("Đăng xuất");
  find(".link-note button").click();
  expect(document.querySelector(".sign-in")).not.toBeNull();
  expect(view.destroy).toHaveBeenCalled();
});

test("fights: the order goes out, the round is shown, and the rewards close the battle", async () => {
  const won = battleRound({ steps: [step({ amount: 50, targetHp: 0 })], fighters: [fighter({ hp: 0 }), ME], ended: true, outcome: "won" });
  server.rules["battle.act"] = () => ok({}, [{ event: "battle.round", data: won }]);
  server.rules["battle.finish"] = () =>
    ok({ exp: 12, money: 3, leveledUp: true, items: [{ itemId: 9, kind: "material", count: 2, quality: 1 }] });
  await play();
  server.socket.push({ event: "battle.started", data: battleStart() });
  await vi.waitFor(() => find(".battle"));
  expect(find(".map-layer").inert).toBe(true);
  const [, second] = document.querySelectorAll<HTMLElement>(".fighter.enemy");
  second!.click();
  buttonNamed("Đánh").click();
  await vi.waitFor(() => expect(find(".summary").textContent).toContain("Kinh nghiệm +12"), { timeout: 4000 });
  expect(server.sent("battle.act")[0]?.data).toEqual({ action: "attack", target: 3, skillId: 0, itemId: "" });
  expect(find(".summary").textContent).toContain("Nguyên liệu số 9 ×2");
  find(".summary button").click();
  await vi.waitFor(() => expect(document.querySelector(".battle")).toBeNull());
  expect(find(".map-layer").inert).toBe(false);
});

test("bag: shows items, uses one and shows the new bag", async () => {
  const potion = { id: "77", itemId: 2, kind: "consumable", place: "bag", slot: 1, count: 2, quality: 0, bound: false, usableInBattle: true, healsHp: 50, healsMp: 0 };
  server.rules["bag.list"] = () => ok({ items: [potion] });
  server.rules["bag.use"] = () => ok({ items: [] });
  await play();
  buttonNamed("Túi đồ").click();
  await vi.waitFor(() => find(".item").click());
  await vi.waitFor(() => expect(buttonNamed("Dùng").disabled).toBe(false));
  expect(find(".bag footer").textContent).toContain("hồi 50 máu");
  buttonNamed("Dùng").click();
  await vi.waitFor(() => expect(find(".shelves").textContent).toContain("Túi đang trống"));
  expect(server.sent("bag.use")[0]?.data).toEqual({ id: "77" });
});

test("chat: a message shows only when the server sends it back, as plain text", async () => {
  server.rules["chat.say"] = () => ok();
  await play();
  buttonNamed("Chat").click();
  await vi.waitFor(() => find(".chat-form"));
  find<HTMLInputElement>(".chat-form input:not([type=radio])").value = "<b>chào</b>";
  find(".chat-form").dispatchEvent(new Event("submit", { cancelable: true }));
  await vi.waitFor(() => expect(server.sent("chat.say")[0]?.data).toEqual({ scope: "map", text: "<b>chào</b>" }));
  expect(find(".chat-log").textContent).not.toContain("chào");
  server.socket.push({ event: "chat.message", data: { scope: "map", actorId: "1", name: "Mận", text: "<b>chào</b>" } });
  await vi.waitFor(() => expect(find(".chat-log").textContent).toContain("Mận: <b>chào</b>"));
});

test("a defeated character is offered the way to safety", async () => {
  server.rules["world.go_safe"] = () => ok();
  await play();
  const numbers = { level: 3, exp: 0, expToNext: 9, hp: 0, hpMax: 9, mp: 0, mpMax: 9, attack: 1, defense: 1, magicAttack: 1, magicDefense: 1, money: 0, moneyBound: 0, gold: 0, goldBound: 0 };
  server.socket.push({ event: "self.changed", data: numbers });
  await vi.waitFor(() => expect(find(".fallen").hidden).toBe(false));
  find(".fallen button").click();
  await vi.waitFor(() => expect(server.sent("world.go_safe")).toHaveLength(1));
});

test("in battle: offers only items that work there", async () => {
  const item = { itemId: 1, kind: "consumable", place: "bag", slot: 1, count: 2, quality: 0, bound: false, healsHp: 50, healsMp: 0 };
  server.rules["bag.list"] = () =>
    ok({ items: [{ ...item, id: "77", usableInBattle: true }, { ...item, id: "78", itemId: 3, usableInBattle: false }] });
  server.rules["battle.act"] = () => ok();
  await play();
  server.socket.push({ event: "battle.started", data: battleStart() });
  await vi.waitFor(() => find(".battle"));
  buttonNamed("Thuốc").click();
  await vi.waitFor(() => expect(find(".commands").textContent).toContain("Đồ dùng số 1 ×2"));
  expect(find(".commands").textContent).not.toContain("Đồ dùng số 3");
  buttonNamed("Đồ dùng số 1").click();
  await vi.waitFor(() => expect(server.sent("battle.act")[0]?.data).toMatchObject({ action: "item", itemId: "77" }));
});

test("a full server shows the place in line, and the player can leave it", async () => {
  server.rules["session.sign_in"] = () => ({ ok: false, code: "server_full", position: 4 });
  await signIn();
  await vi.waitFor(() => expect(find(".sign-in-form").textContent).toContain("đứng thứ 4"));
  buttonNamed("Rời hàng chờ").click();
  expect(find(".sign-in-form").textContent).not.toContain("đứng thứ 4");
  expect(buttonNamed("Đăng nhập").hidden).toBe(false);
});

test("says why equipment may be refused", async () => {
  const helmet = { id: "9", itemId: 751, kind: "equipment", place: "bag", slot: 0, count: 1, quality: 0, bound: false, usableInBattle: false, healsHp: 0, healsMp: 0 };
  server.rules["bag.list"] = () => ok({ items: [helmet] });
  server.rules["bag.use"] = () => no("not_usable");
  await play();
  buttonNamed("Túi đồ").click();
  await vi.waitFor(() => find(".item").click());
  await vi.waitFor(() => expect(buttonNamed("Mặc").disabled).toBe(false));
  buttonNamed("Mặc").click();
  await vi.waitFor(() => expect(find(".toast").textContent).toContain("chưa đủ cấp"));
});
