/** Walks to a goal. Where no road leads, Tiêu Diêu Phù carries the player: one with an end date at once, everything else after a question. */
import { lying, Places } from "../game/items.ts";
import { wayTo } from "../game/quests.ts";
import { PURSES } from "../game/shop.ts";
import { fareFor, landingFor } from "../game/world.ts";
import type { Goal, Scene } from "../world/scene.ts";
import { askBox, attempt } from "./ask.ts";
import { roads } from "./data.ts";

export function farTravel(scene: Scene, ui: HTMLElement, tell: (words: string) => void): (goal: Goal) => Promise<void> {
  const fly = async (goal: Goal, map: number, group: boolean, name: string): Promise<void> => {
    const { session } = scene;
    if (!session) return;
    if (scene.fighting) return tell("Đang trong trận, chưa dịch chuyển được.");
    scene.stay();
    scene.aim(goal);
    let arrived = false;
    const flight = async (): Promise<void> => { arrived = Boolean((await session.ask(group ? "useTransportGroup" : "useTransport", map)).success); };
    await attempt(session, tell, flight(), `Chưa đến được ${name}.`);
    if (!arrived) scene.stay();
  };
  return async (goal) => {
    const { ways, names } = await roads();
    const { session, mapId } = scene;
    const landing = mapId === goal.map || wayTo(ways, mapId, goal.map) ? undefined : landingFor(ways, goal.map);
    if (!session || landing === undefined) return scene.travel(goal);
    if (scene.follows) return tell("Bạn đang đi theo nhóm trưởng.");
    if (scene.fighting) return tell("Đang trong trận, chưa dịch chuyển được.");
    const name = names[goal.map] ?? "bản đồ đó";
    const { free, words } = fareFor([...lying(session.things, Places.bag).values()], scene.leads, Date.now(), PURSES[session.pay.gold]!);
    if (free) return fly(goal, landing, scene.leads, name);
    askBox(ui, "Dịch chuyển", `Chưa có đường đi bộ đến ${name}. Dùng Tiêu Diêu Phù để đến đó? ${words}`, "Dịch chuyển", () => void fly(goal, landing, scene.leads, name));
  };
}
