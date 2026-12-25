/**
 * Lets the demo page speak to the game server in the original protocol. Runs inside the local dev
 * server only: it accepts pages of this machine, and connects to nothing but 127.0.0.1:1935.
 */
import type { Plugin } from "vite";
import type { Value } from "./amf.ts";
import { Remote } from "./rtmp.ts";
import { acceptSocket, type BrowserSocket } from "./socket.ts";

const HOST = "127.0.0.1";
const PORT = Number(process.env.DEMO_GAME_PORT ?? 1935);
const PATH = "/remote";
const APPS = /^(tcn|master\/test|scene|line\/\d{1,2})$/;
const isLocal = (origin = ""): boolean => /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin);

type Request = { readonly connect: readonly Value[]; readonly app: string } | { readonly id: number; readonly call: string; readonly args: readonly Value[] };

export function bridge(): Plugin {
  return {
    name: "original-protocol-bridge",
    apply: "serve",
    configureServer(server) {
      server.httpServer?.on("upgrade", (request, stream) => {
        if (request.url !== PATH) return;
        if (!isLocal(request.headers.origin)) return void stream.destroy();
        let remote: Remote | undefined;
        const page: BrowserSocket = acceptSocket(
          request,
          stream,
          (text) => {
            const message = JSON.parse(text) as Request;
            if ("connect" in message) {
              const app = message.app.replace(/^\/+|\/+$/g, "");
              if (remote || !APPS.test(app)) return page.close();
              remote = new Remote(HOST, PORT, app, message.connect, {
                onCall: (call, args) => page.send(JSON.stringify({ call, args })),
                onReply: (id, ok, value) => page.send(JSON.stringify({ id, ok, value })),
                onClose: () => page.close(),
              });
            } else remote?.call(message.id, message.call, message.args);
          },
          () => remote?.close(),
        );
      });
    },
  };
}
