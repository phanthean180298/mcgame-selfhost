/**
 * The prepared pictures and tables lie on a branch of their own, `art`, so that the code stays light. Without them only the sign-in screen can be drawn, so
 * the page says what is missing and where it goes.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";

const escaped = (text: string): string => text.replace(/[&<>]/g, (sign) => `&#${sign.charCodeAt(0)};`);

/** One file that every game needs. */
export const hasArt = (pictures: string): boolean => existsSync(join(pictures, "art", "data", "worn.json"));

export const missingArtWords = (pictures: string): readonly string[] => [
  "Thiếu bộ hình của game",
  "Bộ hình nằm ở nhánh art trên GitHub, nặng khoảng 500 MB. Trong thư mục dự án chạy lệnh dưới đây, xong thì tải lại trang:",
  "go run ./cmd/game client",
  `Hình sẽ nằm trong ${join(pictures, "art")}`,
];

export function missingArtPage(pictures: string): string {
  const [title, ...rest] = missingArtWords(pictures).map(escaped);
  return `<!doctype html><html lang="vi"><meta charset="utf-8"><title>${title}</title><body style="font:18px/1.6 sans-serif;max-width:44em;margin:4em auto;padding:0 1em"><h1>${title}</h1>${rest.map((line) => `<p>${line}</p>`).join("")}</body></html>`;
}

interface Answer { statusCode: number; setHeader(name: string, value: string): void; end(body: string): void }
interface Asked { readonly url?: string | undefined }
interface Server { readonly middlewares: { use(act: (request: Asked, answer: Answer, next: () => void) => void): unknown } }

const isPage = (url = "/"): boolean => /^\/(index\.html)?(\?|$)/.test(url);

/** Looks again at every page, so no restart is needed after the pictures are in place. */
export const tellMissingArt = (pictures: string) => (server: Server): void => {
  if (!hasArt(pictures)) console.warn(`\n${missingArtWords(pictures).join("\n")}\n`);
  server.middlewares.use((request, answer, next) => {
    if (!isPage(request.url) || hasArt(pictures)) return next();
    answer.statusCode = 503;
    answer.setHeader("Content-Type", "text/html; charset=utf-8");
    answer.end(missingArtPage(pictures));
  });
};
