/** The people a player knows: friends, the black list, enemies, a teacher and students. */
import type { Value } from "../net/channel.ts";
import { dict, listOf, type Dict } from "./battle.ts";
import { numberOf } from "./hero.ts";
import type { Session } from "./session.ts";

export const [FRIEND, BLACK, ENEMY] = [1, 2, 3] as const;
export type Kind = typeof FRIEND | typeof BLACK | typeof ENEMY;
/** Sworn brothers and sisters. The original only shows them here, nobody is added or dropped by hand. */
export const SWORN = 6;
/** How many of each kind fit, as in the original. */
export const MOST: Readonly<Record<Kind, number>> = { [FRIEND]: 120, [BLACK]: 30, [ENEMY]: 100 };
export interface Relation { readonly id: number; readonly other: string; readonly name: string; readonly kind: number; readonly near: number; readonly online: boolean; readonly level: number; readonly job: number }
export interface Student { readonly id: string; readonly name: string; readonly told: number; readonly points: number }
export interface Teacher { readonly id: string; readonly name: string; readonly told: number }
/** A group on a map. Where its leader stands is told in tens of dots, as on the map of the original. */
export interface Team { readonly leader: string; readonly name: string; readonly level: number; readonly count: number; /** The number of the channel as players see it, from 1. */ readonly line?: number; readonly spot?: readonly [x: number, y: number] }

export const TITLES = ["Không có", "Vi nhân sư biểu", "Tuân tuân thiện dụ", "Hối nhân bất quyện", "Nhân tài thi giáo", "Hậu đức thụ nhân", "Vạn thánh chi sư"] as const;
export const STUDENTS = [0, 5, 10, 15, 20, 25, 30] as const;
/** The points a teacher needs for the next title, by the title now. */
export const NEXT_TITLE: Readonly<Record<number, number>> = { 1: 200_000, 2: 800_000, 3: 20_000_000, 4: 200_000_000, 5: 1_000_000_000 };

export function relationsOf(all: Value | undefined): readonly Relation[] {
  return Object.values(dict(all)).map(dict).map(({ id, otherId, name, type, num, data }) => {
    const about = dict(data);
    return { id: Number(id), other: String(otherId), name: String(name), kind: Number(type), near: Number(num ?? 0), online: about.classId !== undefined, level: Number(about.level ?? 0), job: Number(about.classId ?? 0) };
  }).sort((one, two) => Number(two.online) - Number(one.online) || two.near - one.near || one.name.localeCompare(two.name, "vi"));
}
/** The level of the last report stands before the experience it brought. */
const toldOf = (value: Value | undefined): number => Number(String(value ?? "0").split("|")[0]);
export const teacherOf = (self: Dict): Teacher | undefined => (numberOf(self, "ti") > 0 ? { id: String(self.ti), name: String(self.tn ?? ""), told: toldOf(self.ll) } : undefined);

/** Why nobody new came onto a list, before the server is asked. */
export function problemOf(name: string, kind: Kind, all: readonly Relation[]): string | undefined {
  const same = (one: number): boolean => all.some((other) => other.kind === one && other.name === name);
  if (kind === FRIEND && same(BLACK)) return "Người này đã trong danh sách đen, không thể kết thành bạn!";
  if (kind === BLACK && same(FRIEND)) return "Người này đã trong danh sách bạn bè, không thể đưa vào danh sách đen!";
  if (same(kind)) return { [FRIEND]: "Bạn bè đã tồn tại!", [BLACK]: "Danh sách đen đã tồn tại!", [ENEMY]: "Kẻ thù đã tồn tại" }[kind];
  if (all.filter((one) => one.kind === kind).length >= MOST[kind]) return `Danh sách đã đạt giới hạn là ${MOST[kind]} người, vui lòng xóa bớt trước khi thêm!`;
  return undefined;
}
export interface Contact { readonly id: string; readonly name: string }
/** People of the last whispers, the newest first. */
export function contactsOf(said: readonly { readonly room: string; readonly who: string; readonly person?: string }[]): readonly Contact[] {
  const all = said.filter(({ room }) => room === "whisper").map(({ who, person }) => ({ id: person ?? "", name: who.replace(/^Bạn nói với /, "").replace(/ nói với bạn$/, "") })).filter(({ name }) => name).reverse();
  return all.filter(({ name }, index) => all.findIndex((one) => one.name === name) === index);
}

export const teamOf = ({ leaderId, leaderName, leaderLevel, members, line, posX, posY }: Dict): Team => ({
  leader: String(leaderId), name: String(leaderName ?? ""), level: Number(leaderLevel ?? 0), count: listOf(members).length,
  ...(line === undefined ? {} : { line: Number(line) + 1 }),
  ...(posX === undefined || posY === undefined ? {} : { spot: [Math.trunc(Number(posX) / 10), Math.trunc(Number(posY) / 10)] as const }),
});
/** How near one has to stand to the leader to ask to be let in, in tens of dots, and how many fit into a group. */
export const [NEAR_LEADER, MOST_IN_TEAM] = [30, 5];
export const isNear = (one: readonly [number, number] | undefined, other: readonly [number, number] | undefined): boolean => one === undefined || other === undefined || Math.hypot(one[0] - other[0], one[1] - other[1]) <= NEAR_LEADER;

const ASKED_TEACHER = ["", "Chờ đối phương xác nhận thỉnh cầu bái sư của bạn!", "Người bạn muốn bái sư không online!", "Đối phương và bạn không cùng kênh hoặc người chơi không tồn tại!", "Cấp độ đối phương không đủ, không thể nhận bạn làm đồ đệ!", "Bạn đã có sư phụ rồi!", "Số lượng đồ đệ của đối phương đã đầy hoặc không đủ điều kiện nhận đồ đệ!"];
const ASKED_STUDENT = ["", "Chờ đối phương xác nhận yêu cầu nhận đồ đệ của bạn!", "Người chơi bạn muốn nhận đồ đệ không online!", "Đối phương và bạn không cùng kênh hoặc người chơi không tồn tại!", "Cấp độ của bạn không đủ, không thể nhận đối phương làm đồ đệ!", "Đối phương đã có sư phụ!", "Đồ đệ của bạn đã đầy hoặc bạn không phù hợp điều kiện nhận đồ đệ!", "Đối phương và bạn không cùng kênh!", "Dám nhận sư phụ của mình làm đồ đệ, không sợ bị trục xuất khỏi sư môn sao?"];
const REPORTED = ["", "Hồi báo thành công!", "Sư phụ của bạn không tồn tại!", "Hồi báo thất bại!", "Sư phụ của bạn không online!", "Sư phụ của bạn và bạn không cùng kênh!"];
const TO_TEACHER = 1;

export interface FriendEvents { tell(words: string): void; ask(title: string, words: string, done: () => void): void }

export class Friends {
  relations: readonly Relation[] = [];
  students: readonly Student[] = [];
  teacher: Teacher | undefined;
  readonly changed = new Set<() => void>();

  constructor(private readonly session: Session, private readonly events: FriendEvents) {
    this.teacher = teacherOf(session.self);
    const hear = (call: string, act: (about: Dict) => void): void => session.listen(call, (value) => { act(dict(value)); this.draw(); });
    session.listen("onInitViewImC", (all) => { this.relations = relationsOf(all); this.draw(); });
    session.listen("onAddRelationByName", (id) => { if (Number(id) === -1) events.tell("Người chơi này không tồn tại, hoặc đã có trong danh sách."); else void this.load(); });
    session.listen("onDelRelationship", (id) => { this.relations = this.relations.filter((one) => one.id !== Number(id)); this.draw(); });
    session.listen("onInitTS", (all) => { this.students = Object.values(dict(all)).map(dict).map(({ id, name, ll, honor }) => ({ id: String(id), name: String(name), told: toldOf(ll), points: Number(honor ?? 0) })); this.draw(); });
    hear("onFindTeacher", ({ i, n }) => events.ask("Bái sư", `${String(n)} muốn bái bạn làm sư phụ. Bạn có đồng ý không?`, () => this.act("acceptStudent", Number(i))));
    hear("onFindStudent", ({ i, n }) => events.ask("Nhận đồ đệ", `${String(n)} muốn nhận bạn làm đồ đệ. Bạn có đồng ý không?`, () => this.act("acceptTeacher", Number(i))));
    hear("onMakeTS", ({ t, i, n, l }) => {
      if (t === TO_TEACHER) { this.students = [...this.students, { id: String(i), name: String(n), told: Number(l), points: 0 }]; events.tell(`Bạn đã nhận ${String(n)} làm đồ đệ!`); return; }
      this.teacher = { id: String(i), name: String(n), told: Number(l) };
      events.tell(`Bạn đã bái ${String(n)} làm sư phụ!`);
    });
    hear("onDelST", ({ t, i, n }) => {
      if (t === TO_TEACHER) this.students = this.students.filter(({ id }) => id !== String(i));
      else this.teacher = undefined;
      events.tell(`Quan hệ sư đồ với ${String(n)} đã giải trừ.`);
    });
    hear("onReportTS", ({ n }) => { events.tell(`Đồ đệ ${String(n)} đã hồi báo cho bạn!`); void this.loadStudents(); });
  }
  async load(): Promise<void> { await this.session.askQuiet("initViewImC"); }
  async loadStudents(): Promise<void> { await this.session.askQuiet("initTS"); }
  add(name: string, kind: Kind): void {
    const problem = problemOf(name, kind, this.relations);
    if (problem) return this.events.tell(problem);
    /** The server tells a refusal on its own. */
    this.session.ask("addRelationByName", name, kind).catch(() => undefined);
  }
  drop(id: number): void { this.act("delRelationship", id); }
  askTeacher(name: string): void { void this.answered(ASKED_TEACHER, "findTeacher", name); }
  askStudent(name: string): void { void this.answered(ASKED_STUDENT, "findStudent", name); }
  report(): void {
    this.answered(REPORTED, "reportTS").then((answer) => { if (answer.ll !== undefined && this.teacher) { this.teacher = { ...this.teacher, told: toldOf(answer.ll) }; this.draw(); } }).catch(() => undefined);
  }
  leaveTeacher(): void { this.act("delTeacher"); }
  dismiss(student: string): void { this.act("delST", Number(student)); }
  raise(): void { this.act("upTeacher"); }
  /** The groups whose leaders stand on a map. */
  async teams(map: number): Promise<readonly Team[]> {
    return listOf((await this.session.ask("groupListOfMap", map)).groups).map(dict).map(teamOf);
  }
  private act(call: string, ...args: readonly Value[]): void {
    const { notes } = this.session;
    this.session.askQuiet(call, ...args).catch(() => { if (this.session.notes === notes) this.events.tell("Chưa làm được việc này, hãy thử lại sau."); });
  }
  private async answered(words: readonly string[], call: string, ...args: readonly Value[]): Promise<Dict> {
    try {
      const answer = await this.session.ask(call, ...args);
      const said = words[Number(answer.f)];
      if (said) this.events.tell(said);
      return answer;
    } catch { this.events.tell("Chưa làm được việc này, hãy thử lại sau."); return {}; }
  }
  private draw(): void { for (const draw of this.changed) draw(); }
}
