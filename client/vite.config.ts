import { fileURLToPath } from "node:url";
import { loadEnv, type Plugin } from "vite";
import { defineConfig } from "vitest/config";
import { checkedPlayUrl } from "./src/net/playUrl.ts";
import { webUrlOf } from "./src/net/serverProbe.ts";
import { checkCredits } from "./tools/checkCredits.ts";

const pathOf = (relative: string): string => fileURLToPath(new URL(relative, import.meta.url));
const clientRoot = pathOf(".");

function contentPolicy(playUrl: string): Plugin {
  const policy = [
    "default-src 'self'",
    `connect-src 'self' data: ${new URL(playUrl).origin} ${new URL(webUrlOf(playUrl)).origin}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "style-src 'self' 'unsafe-inline'",
    "worker-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
  ].join("; ");
  return {
    name: "content-policy",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: policy }, injectTo: "head-prepend" },
    ],
  };
}

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, clientRoot, "");
  const packRoot = pathOf(`./content/${env.CONTENT_PACK ?? "base"}`);
  const isBuild = command === "build";
  return {
    base: "./",
    resolve: { alias: { "@protocol": pathOf("../docs/protocol/play.ts"), "@pack": packRoot } },
    server: {
      host: "127.0.0.1",
      port: 5173,
      strictPort: true,
      fs: { allow: [clientRoot, pathOf("../docs/protocol")] },
    },
    build: { target: "es2022", assetsInlineLimit: 0 },
    plugins: isBuild ? [checkCredits(packRoot, clientRoot), contentPolicy(checkedPlayUrl(env.VITE_PLAY_URL))] : [],
    test: {
      environment: "happy-dom",
      include: ["tests/**/*.test.ts"],
      coverage: { include: ["src/**/*.ts", "tools/**/*.ts"], exclude: ["src/main.ts", "src/world/pixiView.ts"] },
    },
  };
});
