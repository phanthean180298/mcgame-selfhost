const PROBE_MS = 5000;

/** The web address behind a game address: the same place, asked over plain HTTP. */
export function webUrlOf(playUrl: string): string {
  return playUrl.replace(/^ws/, "http");
}

/**
 * A page cannot read why a WebSocket was turned away. Any answer to a plain request, whatever it says, tells that
 * the network and the server are fine and that it was the connection itself that was refused.
 */
export async function isAnswering(playUrl: string): Promise<boolean> {
  try {
    await fetch(webUrlOf(playUrl), {
      mode: "no-cors",
      cache: "no-store",
      credentials: "omit",
      signal: AbortSignal.timeout(PROBE_MS),
    });
    return true;
  } catch {
    return false;
  }
}
