/** From the game back to the choice of characters: the page starts anew, and the account waits a few seconds in this tab. It is taken out at the first look. */
export interface Account { readonly user: string; readonly proof: string }
const KEPT = "vudl.comeBack";
const FRESH = 30_000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export function keepAccount(account: Account, store: Store = sessionStorage, now = Date.now()): void {
  store.setItem(KEPT, JSON.stringify({ ...account, until: now + FRESH }));
}
export function takeAccount(store: Store = sessionStorage, now = Date.now()): Account | undefined {
  const kept = store.getItem(KEPT);
  if (!kept) return undefined;
  store.removeItem(KEPT);
  try {
    const { user, proof, until } = JSON.parse(kept) as Partial<Account & { until: number }>;
    return user && proof && Number(until) >= now ? { user, proof } : undefined;
  } catch { return undefined; }
}
