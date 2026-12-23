import type { Body, CharacterList, EndReason, ErrorCode, EventMessage, SignInRequest, WorldEntered } from "@protocol";
import { backoffMs } from "../net/backoff.ts";
import { Connection, LostError, RefusedError, type SocketFactory } from "../net/connection.ts";
import { isAnswering } from "../net/serverProbe.ts";
import { Play, type PlayProblem } from "../play/play.ts";

/** The server allows one try every 5 seconds, failed ones included. */
const CREATE_GAP_MS = 5200;
const ENTER_RETRY_MS = 2200;
const ENTER_TRIES = 3;
/** The server wants a new try every 10 to 15 seconds and gives the place away after 45. */
const QUEUE_RETRY_MS = 12_000;

/** Trying again on its own cannot help with these. */
const FINAL_PROBLEMS: ReadonlySet<Problem> = new Set<Problem>([
  "bad_credentials",
  "account_locked",
  "play_time_over",
  "identity_required",
]);

/** `turned_away`: the server is up but took no connection, such as too many from one address. */
export type Problem = ErrorCode | "unreachable" | "turned_away";
export type Ending = Exclude<EndReason, "server_closing"> | "old_client";

export type SessionState =
  | { readonly phase: "signedOut"; readonly isBusy: boolean; readonly problem?: Problem; readonly queue?: number }
  | {
      readonly phase: "characters";
      readonly list: CharacterList;
      readonly isBusy: boolean;
      readonly problem?: Problem;
      readonly canCreateAt: number;
    }
  | { readonly phase: "world"; readonly play: Play }
  | { readonly phase: "reconnecting"; readonly attempt: number; readonly play?: Play; readonly queue?: number }
  | { readonly phase: "ended"; readonly reason: Ending };

export interface SessionHandlers {
  onState(state: SessionState): void;
  onNotice(text: string): void;
  /** Empty when the server has none set. */
  onAgeRating(rating: string): void;
  onRefused(problem: PlayProblem): void;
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
  private play: Play | undefined;
  private canCreateAt = 0;
  /** Raised by every new intent; work started under an older number stops. */
  private run = 0;
  private wake: (() => void) | undefined;

  constructor(
    private readonly url: string,
    private readonly handlers: SessionHandlers,
    private readonly createSocket?: SocketFactory,
    private readonly probe: (url: string) => Promise<boolean> = isAnswering,
  ) {}

  get state(): SessionState {
    return this.current;
  }

  /** Connects as soon as the page opens, because the age rating must show before anyone signs in. */
  async greet(): Promise<void> {
    const run = this.run;
    try {
      await this.openLink().ready;
    } catch (error) {
      if (run === this.run && problemOf(error) === "old_client") this.end("old_client");
    }
  }

  async signIn(username: string, password: string, takeOver: boolean): Promise<void> {
    const run = ++this.run;
    this.set({ phase: "signedOut", isBusy: true });
    try {
      const list = await this.requestSignIn({ username, password, takeOver }, run, (queue) =>
        this.set({ phase: "signedOut", isBusy: true, queue }),
      );
      if (!list || run !== this.run) return;
      this.credentials = { username, password };
      this.showCharacters(list);
    } catch (error) {
      if (run !== this.run) return;
      const problem = problemOf(error);
      if (problem === "old_client") return this.end("old_client");
      const isTurnedAway = problem === "unreachable" && (await this.probe(this.url));
      if (run !== this.run) return;
      this.set({ phase: "signedOut", isBusy: false, problem: isTurnedAway ? "turned_away" : problem });
    }
  }

  async createCharacter(name: string, profession: number, body: Body): Promise<void> {
    const { link, current } = this;
    if (!link || current.phase !== "characters" || current.isBusy || Date.now() < this.canCreateAt) return;
    const run = ++this.run;
    this.showCharacters(current.list, { isBusy: true });
    try {
      const list = await link.request("character.create", { name, profession, body });
      this.canCreateAt = Date.now() + CREATE_GAP_MS;
      if (run === this.run) this.showCharacters(list);
    } catch (error) {
      this.canCreateAt = Date.now() + CREATE_GAP_MS;
      if (run !== this.run || error instanceof LostError) return;
      this.showCharacters(current.list, { problem: problemOf(error) });
    }
  }

  async enter(characterId: string): Promise<void> {
    const { link, current } = this;
    if (!link || current.phase !== "characters" || current.isBusy) return;
    const run = ++this.run;
    this.showCharacters(current.list, { isBusy: true });
    this.characterId = characterId;
    try {
      await this.requestEnter(link, characterId, run);
    } catch (error) {
      if (run !== this.run || error instanceof LostError) return;
      this.characterId = undefined;
      this.showCharacters(current.list, { problem: problemOf(error) });
    }
  }

  /** Choosing another character needs a new connection. */
  changeCharacter(): void {
    this.characterId = undefined;
    this.dropPlay();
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
    link.ready.then(
      ({ ageRating }) => this.handlers.onAgeRating(ageRating ?? ""),
      () => undefined,
    );
    return link;
  }

  private receive(message: EventMessage): void {
    switch (message.event) {
      case "world.entered":
        this.enterWorld(message.data);
        break;
      case "notice":
        this.handlers.onNotice(message.data.text);
        break;
      case "session.ended":
        if (message.data.reason !== "server_closing") this.end(message.data.reason);
        break;
      default:
        this.play?.handle(message);
    }
  }

  /** The first map after entering makes a new Play; gates and reconnects keep it. */
  private enterWorld(entered: WorldEntered): void {
    if (this.play) this.play.enterWorld(entered);
    else {
      this.play = new Play(entered, {
        request: (op, data) => (this.link ? this.link.request(op, data) : Promise.reject(new LostError())),
        onRefused: (code) => this.handlers.onRefused(code),
      });
    }
    this.set({ phase: "world", play: this.play });
  }

  private dropPlay(): void {
    this.play?.leave();
    this.play = undefined;
  }

  private lost(): void {
    this.link = undefined;
    if (this.credentials && this.current.phase !== "reconnecting") void this.reconnect({ isPlanned: false });
  }

  private async reconnect({ isPlanned }: { isPlanned: boolean }): Promise<void> {
    const run = ++this.run;
    const { credentials, play } = this;
    if (!credentials) return;
    for (let attempt = 0; run === this.run; attempt++) {
      this.set({ phase: "reconnecting", attempt, ...(play && { play }) });
      if (attempt > 0 || !isPlanned) await this.pause(backoffMs(attempt));
      if (run !== this.run) return;
      try {
        await this.resume(credentials, run, (queue) =>
          this.set({ phase: "reconnecting", attempt, queue, ...(play && { play }) }),
        );
        return;
      } catch (error) {
        if (run !== this.run) return;
        const problem = problemOf(error);
        if (problem === "old_client") return this.end("old_client");
        if (FINAL_PROBLEMS.has(problem)) {
          this.forget();
          this.set({ phase: "signedOut", isBusy: false, problem });
          return;
        }
      }
    }
  }

  private async resume(credentials: Credentials, run: number, onQueue: (position: number) => void): Promise<void> {
    this.openLink();
    const list = await this.requestSignIn({ ...credentials, takeOver: true }, run, onQueue);
    if (!list || run !== this.run) return;
    const { link } = this;
    if (!link) throw new LostError();
    const { characterId } = this;
    if (!characterId) return this.showCharacters(list);
    try {
      await this.requestEnter(link, characterId, run);
    } catch (error) {
      if (run !== this.run || !(error instanceof RefusedError)) throw error;
      this.characterId = undefined;
      this.dropPlay();
      this.showCharacters(list, { problem: error.code });
    }
  }

  /** Signs in, standing in line while the server is full. Nothing when the player has moved on meanwhile. */
  private async requestSignIn(
    request: SignInRequest,
    run: number,
    onQueue: (position: number) => void,
  ): Promise<CharacterList | undefined> {
    let isQueued = false;
    while (run === this.run) {
      try {
        const link = this.link?.isOpen ? this.link : this.openLink();
        await link.ready;
        return await link.request("session.sign_in", request);
      } catch (error) {
        if (run !== this.run) return undefined;
        const problem = problemOf(error);
        if (problem === "server_full" || (problem === "too_fast" && isQueued)) {
          isQueued = true;
          if (error instanceof RefusedError && problem === "server_full") onQueue(error.position ?? 1);
          await new Promise((resolve) => setTimeout(resolve, QUEUE_RETRY_MS));
        } else if (error instanceof LostError && isQueued) {
          // The place in line outlives the connection, so one new connection is worth a try.
          isQueued = false;
        } else throw error;
      }
    }
    return undefined;
  }

  private async requestEnter(link: Connection, characterId: string, run: number): Promise<void> {
    for (let tries = 1; ; tries++) {
      try {
        await link.request("character.enter", { characterId });
        if (run === this.run) this.play?.loadOwnThings();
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
    this.dropPlay();
    this.wake?.();
    this.link?.close();
    this.link = undefined;
  }

  private showCharacters(
    list: CharacterList,
    extra: { isBusy?: boolean; problem?: Problem } = {},
  ): void {
    this.set({ phase: "characters", list, isBusy: false, canCreateAt: this.canCreateAt, ...extra });
  }

  private set(state: SessionState): void {
    this.current = state;
    this.handlers.onState(state);
  }
}
