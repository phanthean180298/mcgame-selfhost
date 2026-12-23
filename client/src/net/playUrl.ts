const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/** The password travels inside the connection, so plain ws:// is refused anywhere but on this machine. */
export function checkedPlayUrl(raw: string | undefined): string {
  if (!raw) throw new Error("VITE_PLAY_URL is not set");
  const url = new URL(raw);
  const isLocal = LOCAL_HOSTS.includes(url.hostname);
  if (url.protocol === "wss:" || (url.protocol === "ws:" && isLocal)) return url.href;
  throw new Error(`VITE_PLAY_URL must use wss:// outside this machine: ${raw}`);
}
