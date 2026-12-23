import "@fontsource/alfa-slab-one/400.css";
import "@fontsource/be-vietnam-pro/400.css";
import "@fontsource/be-vietnam-pro/600.css";
import "./style.css";
import { checkedPlayUrl } from "./net/playUrl.ts";
import { startApp } from "./ui/app.ts";

const host = document.querySelector<HTMLElement>("#app");
if (!host) throw new Error("the page has no #app element");

startApp(host, {
  url: checkedPlayUrl(import.meta.env.VITE_PLAY_URL as string | undefined),
  createView: async (stage) => (await import("./world/pixiView.ts")).createPixiView(stage),
});
