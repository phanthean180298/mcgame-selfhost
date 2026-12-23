import { beforeEach, expect, test, vi } from "vitest";
import { startApp } from "../src/ui/app.ts";
import type { WorldView } from "../src/world/view.ts";
import { entered, FakeServer, no, ok } from "./fakeServer.ts";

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
  server.rules["session.sign_in"] = ({ data }) => (data.takeOver ? ok({ characters: [] }) : no("already_online"));
  expect(buttonNamed("Vào ở đây").hidden).toBe(true);
  await signIn();
  await vi.waitFor(() => expect(buttonNamed("Vào ở đây").hidden).toBe(false));
  buttonNamed("Vào ở đây").click();
  await vi.waitFor(() => find(".chooser"));
});

test("creates a character with the chosen looks, then returns to the list", async () => {
  server.rules["character.create"] = ({ data }) =>
    ok({ characters: [{ id: "5", name: data.name, level: 1, profession: data.profession, body: data.body }] });
  server.rules["session.sign_in"] = () => ok({ characters: [] });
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
  expect(find(".toast").textContent).toBe("<img src=x>");
  expect(document.querySelector(".toast img")).toBeNull();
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
