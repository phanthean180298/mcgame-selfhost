/** Shift and a press on a thing or a pet write its name into the bar of the chat. As in the original it happens when the button goes down, so a hand that moves a little does not drag the thing instead. */
import type { ChatLink } from "../game/chatLinks.ts";
import { idOf, nameOf, shownRank, type Pet } from "../game/pets.ts";

const LEFT_BUTTON = 0;
/** What already hangs on the mouse is put down first, see carry.ts. */
const isHolding = (): boolean => document.documentElement.dataset.holding !== undefined;
export const petLink = (pet: Pet): ChatLink => ({ pet: idOf(pet), rank: shownRank(pet), name: nameOf(pet) });
const say = (detail: ChatLink): void => { document.dispatchEvent(new CustomEvent("chat-link", { detail })); };

export function namesInChat(element: HTMLElement, link: ChatLink): void {
  element.addEventListener("mousedown", (event) => {
    if (!event.shiftKey || event.button !== LEFT_BUTTON || isHolding()) return;
    /** Neither the focus nor a drag may follow. */
    event.preventDefault();
    say(link);
  });
  element.addEventListener("click", (event) => {
    if (!event.shiftKey || isHolding()) return;
    event.stopImmediatePropagation();
    /** A press of a key has no button that goes down. */
    if (event.detail === 0) say(link);
  });
}
