/** A bag that lets the player pick, in the places of the original (MultiItemPanel.as, 204 x 244): the bag, three things on a page, and the chosen one beside the button. */
import type { Choice, Choices } from "../game/bag.ts";
import { colorOf } from "../game/quality.ts";
import type { Owned } from "../game/items.ts";
import type { Session } from "../game/session.ts";
import { petTemplate } from "./data.ts";
import { at, make, wordsOf } from "./dom.ts";
import { button, slot, type Item } from "./frame.ts";
import { see } from "./itemView.ts";
import { dropWindow, originalWindow, pager, showWindow } from "./original.ts";
import { petItem } from "./petPick.ts";
import { petTip } from "./tips.ts";

const SIZE = { width: 204, height: 244 };
const ON_PAGE = 3;
const [SLOT, LEFT, ROWS] = [34, 34, [101, 136, 172]] as const;

const sampleOf = ({ equipment, template, count, quality }: Choice): Owned => ({ id: 0, equipment, template, place: 0, count, color: colorOf(quality), stars: 0, prefix: 0, bound: false, bonuses: [] });
async function itemOf(choice: Choice): Promise<Item> {
  if (!choice.pet) return (await see(sampleOf(choice))).item;
  const looks = await petTemplate(choice.template);
  if (!looks) return { name: `Pet ${choice.template}`, picture: "", quality: "common", count: choice.count };
  const growRate = choice.quality / 10;
  const pet = { id: 0, petName: looks.name ?? "", growRate, element: looks.element ?? 0, creatureData: looks, property: { ...looks, growRate } };
  return { ...petItem(pet), count: choice.count, tip: () => petTip(pet) };
}

export class GiftPick {
  private box: HTMLElement | undefined;
  constructor(private readonly session: Session, private readonly ui: HTMLElement, private readonly tell: (words: string) => void) {}

  async open({ bag, picks, list }: Choices): Promise<void> {
    this.close();
    const owned = [...this.session.things.values()].find(({ place }) => place === bag);
    const items = new Map(await Promise.all(list.map(async (choice) => [choice, await itemOf(choice)] as const)));
    let [left, more, page, chosen]: [readonly Choice[], number, number, Choice | undefined] = [list, picks, 0, undefined];
    const words = at(make("p", "gift-words"), 12, 75, 180, 24);
    const places = make("div");
    const pages = pager((step) => { page += step; draw(); });
    const draw = (): void => {
      const most = Math.max(1, Math.ceil(left.length / ON_PAGE));
      page = Math.min(page, most - 1);
      const shown = left.slice(page * ON_PAGE, (page + 1) * ON_PAGE);
      words.textContent = chosen ? items.get(chosen)!.name : `Có thể nhận ${more} vật phẩm bên bảng dưới.`;
      words.dataset.quality = chosen ? items.get(chosen)!.quality : "";
      places.replaceChildren(...ROWS.map((top, index) => {
        const choice = shown[index];
        const place = choice ? slot(items.get(choice), () => { chosen = choice; draw(); }) : slot(undefined);
        place.ariaPressed = String(choice !== undefined && choice === chosen);
        return at(place, LEFT, top, SLOT, SLOT);
      }), at(slot(chosen && items.get(chosen)), 118, 136, SLOT, SLOT));
      take.disabled = !chosen;
      pages.view.hidden = left.length <= ON_PAGE;
      pages.show(page, most);
    };
    const take = button("Nhận", "plain", () => {
      const wanted = chosen;
      if (!wanted) return;
      take.disabled = true;
      this.session.pick(bag, wanted.at).then((again) => {
        if (!again) return this.close();
        [left, more, chosen] = [left.filter((one) => one !== wanted), more - 1, undefined];
        draw();
      }).catch((error: unknown) => { this.tell(wordsOf(error)); draw(); });
    });
    const box = originalWindow("Túi quà", SIZE, () => this.close(), at(slot(owned && (await see(owned)).item), 85, 39, SLOT, SLOT), words, places, at(make("span", "", "==>"), 85, 144), at(take, 112, 184, 47, 23), at(pages.view, 27, 213, 150, 23));
    box.classList.add("gift-pick");
    this.box = box;
    draw();
    showWindow(this.ui, box);
  }
  close(): void {
    dropWindow(this.box);
    this.box = undefined;
  }
}
