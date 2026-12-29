/** The pets that stand for their owner while the owner is away: at the manor and in the rooms of the ghosts it is one team. */
import { PLACES, teamFor, teamOf } from "../game/petArena.ts";
import type { Session } from "../game/session.ts";
import type { TeamWork } from "./petTeamPanel.ts";

const GUARDS = `Hướng dẫn thiết lập:
1. Pet xuất chiến phải {#FF0000|khóa}
2. Chọn pet tham chiến từ danh sách và đặt vào bảng cấu hình xuất chiến bên phải, tối đa {#00FF00|5} con, mỗi loại chỉ được xuất hiện một lần.
3. Vị trí pet trong bảng chính là vị trí khi chiến đấu ({#00FF00|Từ trái sang phải tương ứng chiến trường từ dưới lên, đối thủ ngược lại}). Mỗi pet có thể thiết lập AI riêng. Nếu không, hệ thống sẽ điều khiển ngẫu nhiên.
4. Thuộc tính cấu hình không bao gồm tu luyện, kỹ năng và buff khác của nhân vật, chỉ chịu ảnh hưởng từ thuộc tính pet, khắc ấn, hộ vệ chiến thú và trang bị pet. Khi pet mạnh hơn, nhớ thiết lập lại và lưu! Việc canh giữ pet ở bản đồ này không ảnh hưởng hoạt động ở nơi khác.`;
const FARM = 1;
export const defenceTeam = (session: Session, isForRooms: boolean): TeamWork => ({
  title: "Thiết lập pet", guide: GUARDS, yes: "Lưu thiết lập", done: "Đã lưu đội pet canh giữ.", open: PLACES,
  load: async () => teamOf((await session.askFor("onGetPetConf", "getPetConf")).conf1),
  save: async (team) => { await session.ask("petFightConf", teamFor(team), FARM, isForRooms); },
});
