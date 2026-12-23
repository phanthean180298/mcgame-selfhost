import type { SessionState } from "../session/session.ts";

export type StateOf<P extends SessionState["phase"]> = Extract<SessionState, { phase: P }>;

export interface Screen<S> {
  readonly root: HTMLElement;
  update(state: S): void;
  destroy?(): void;
}
