import type { Body, CharacterSummary, EndReason, ErrorCode, EventMessage } from "@protocol";
import { backoffMs } from "../net/backoff.ts";
import { Connection, LostError, RefusedError, type SocketFactory } from "../net/connection.ts";
import { World } from "../world/world.ts";

/** The server allows one try every 5 seconds, failed ones included. */
const CREATE_GAP_MS = 5200;
const ENTER_RETRY_MS = 2200;
const ENTER_TRIES = 3;

export type Problem = ErrorCode | "unreachable";
export type Ending = Exclude<EndReason, "server_closing"> | "old_client";

export type SessionState =
  | { readonly phase: "signedOut"; readonly isBusy: boolean; readonly problem?: Problem }
  | {
      readonly phase: "characters";
      readonly characters: readonly CharacterSummary[];
      readonly isBusy: boolean;
      readonly problem?: Problem;
      readonly canCreateAt: number;
    }
  | { readonly phase: "world"; readonly world: World }
  | { readonly phase: "reconnecting"; readonly attempt: number; readonly world?: World }
  | { readonly phase: "ended"; readonly reason: Ending };

export interface SessionHandlers {
  onState(state: SessionState): void;
  onNotice(text: string): void;
  onRefused(code: ErrorCode): void;
}

interface Credentials {
  readonly username: string;
  readonly password: string;
}

const problemOf = (error: unknown): Problem => (error instanceof RefusedError ? error.code : "unreachable");

/**
 * Everything between opening the page and standing on a map, reconnecting included.
 * The password is held here in memory only, because the server has no session token yet.
 */
export class Session {
  private current: SessionState = { phase: "signedOut", isBusy: false };
  private credentials: Credentials | undefined;
  private characterId: string | undefined;
  private link: Connection | undefined;
  private canCreateAt = 0;
  /** Raised by every new intent; work started under an older number stops. */
  private run = 0;
  private wake: (() => void) | undefined;

  constructor(
    private readonly url: string,
    private readonly handlers: SessionHandlers,
    private readonly createSocket?: SocketFactory,
  ) {}

  get state(): SessionState {
    return this.current;
  }

  async signIn(username: string, password: string, takeOver: boolean): Promise<void> {
    const run = ++this.run;
    this.set({ phase: "signedOut", isBusy: true });
    try {
      const link = this.link?.isOpen ? this.link : this.openLink();
      await link.ready;
      const { characters } = await link.request("session.sign_in", { username, password, takeOver });
      if (run !== this.run) return;
      this.credentials = { username, password };
      this.showCharacters(characters);
    } catch (error) {
      if (run !== this.run) return;
      if (problemOf(error) === "old_client") this.end("old_client");
      else this.set({ phase: "signedOut", isBusy: false, problem: problemOf(error) });
    }
  }

  async createCharacter(name: string, profession: number, body: Body): Promise<void> {
    const { link, current } = this;
    if (!link || current.phase !== "characters" || current.isBusy || Date.now() < this.canCreateAt) return;
    const run = ++this.run;
    this.showCharacters(current.characters, { isBusy: true });
    try {
      const { characters } = await link.request("character.create", { name, profession, body });
      this.canCreateAt = Date.now() + CREATE_GAP_MS;
      if (run === this.run) this.showCharacters(characters);
    } catch (error) {
      this.canCreateAt = Date.now() + CREATE_GAP_MS;
      if (run !== this.run || error instanceof LostError) return;
      this.showCharacters(current.characters, { problem: problemOf(error) });
    }
  }

  async enter(characterId: string): Promise<void> {
    const { link, current } = this;
    if (!link || current.phase !== "characters" || current.isBusy) return;
    const run = ++this.run;
    this.showCharacters(current.characters, { isBusy: true });
    this.characterId = characterId;
    try {
      await this.requestEnter(link, characterId, run);
    } catch (error) {
      if (run !== this.run || error instanceof LostError) return;
      this.characterId = undefined;
      this.showCharacters(current.characters, { problem: problemOf(error) });
    }
  }

  /** Choosing another character needs a new connection. */
  changeCharacter(): void {
    this.characterId = undefined;
    void this.reconnect({ isPlanned: true });
  }

  signOut(): void {
    this.forget();
    this.set({ phase: "signedOut", isBusy: false });
  }

  /** The network came back or the page is visible again: do not sit out the rest of the pause. */
  retryNow(): void {
    this.wake?.();
  }

  private openLink(): Connection {
    this.link?.close();
    const link: Connection = new Connection(
      this.url,
      {
        onEvent: (message) => {
          if (link === this.link) this.receive(message);
        },
        onLost: () => {
          if (link === this.link) this.lost();
        },
      },
      this.createSocket,
    );
    this.link = link;
    return link;
  }

  private receive(message: EventMessage): void {
    switch (message.event) {
      case "world.entered":
        this.set({ phase: "world", world: this.createWorld(message.data) });
        break;
      case "notice":
        this.handlers.onNotice(message.data.text);
        break;
      case "session.ended":
        if (message.data.reason !== "server_closing") this.end(message.data.reason);
        break;
      default:
        if (this.current.phase === "world") this.current.world.handle(message);
    }
  }

  private createWorld(entered: ConstructorParameters<typeof World>[0]): World {
    const request: Connection["request"] = (op, data) =>
      this.link ? this.link.request(op, data) : Promise.reject(new LostError());
    return new World(entered, {
      move: (point) => request("world.move", { x: point.x, y: point.y }),
      useGate: (gateId) => request("world.use_gate", { gateId }),
      onRefused: (code) => this.handlers.onRefused(code),
    });
  }

  private lost(): void {
    this.link = undefined;
    if (this.credentials && this.current.phase !== "reconnecting") void this.reconnect({ isPlanned: false });
  }

  private async reconnect({ isPlanned }: { isPlanned: boolean }): Promise<void> {
    const run = ++this.run;
    const { credentials, current } = this;
    if (!credentials) return;
    const world = current.phase === "world" && !isPlanned ? current.world : undefined;
    for (let attempt = 0; run === this.run; attempt++) {
      this.set({ phase: "reconnecting", attempt, ...(world && { world }) });
      if (attempt > 0 || !isPlanned) await this.pause(backoffMs(attempt));
      if (run !== this.run) return;
      try {
        await this.resume(credentials, run);
        return;
      } catch (error) {
        if (run !== this.run) return;
        const problem = problemOf(error);
        if (problem === "old_client") return this.end("old_client");
        if (problem === "bad_credentials" || problem === "account_locked") {
          this.forget();
          this.set({ phase: "signedOut", isBusy: false, problem });
          return;
        }
      }
    }
  }

  private async resume(credentials: Credentials, run: number): Promise<void> {
    const link = this.openLink();
    await link.ready;
    const { characters } = await link.request("session.sign_in", { ...credentials, takeOver: true });
    if (run !== this.run) return;
    const { characterId } = this;
    if (!characterId) return this.showCharacters(characters);
    try {
      await this.requestEnter(link, characterId, run);
    } catch (error) {
      if (run !== this.run || !(error instanceof RefusedError)) throw error;
      this.characterId = undefined;
      this.showCharacters(characters, { problem: error.code });
    }
  }

  private async requestEnter(link: Connection, characterId: string, run: number): Promise<void> {
    for (let tries = 1; ; tries++) {
      try {
        await link.request("character.enter", { characterId });
        return;
      } catch (error) {
        const canRetry = problemOf(error) === "too_fast" && tries < ENTER_TRIES;
        if (!canRetry) throw error;
        await new Promise((resolve) => setTimeout(resolve, ENTER_RETRY_MS));
        if (run !== this.run) return;
      }
    }
  }

  private pause(ms: number): Promise<void> {
    return new Promise((resolve) => {
      const finish = (): void => {
        clearTimeout(timer);
        this.wake = undefined;
        resolve();
      };
      const timer = setTimeout(finish, ms);
      this.wake = finish;
    });
  }

  private end(reason: Ending): void {
    this.forget();
    this.set({ phase: "ended", reason });
  }

  private forget(): void {
    this.run++;
    this.credentials = undefined;
    this.characterId = undefined;
    this.wake?.();
    this.link?.close();
    this.link = undefined;
  }

  private showCharacters(
    characters: readonly CharacterSummary[],
    extra: { isBusy?: boolean; problem?: Problem } = {},
  ): void {
    this.set({ phase: "characters", characters, isBusy: false, canCreateAt: this.canCreateAt, ...extra });
  }

  private set(state: SessionState): void {
    this.current = state;
    this.handlers.onState(state);
  }
}
