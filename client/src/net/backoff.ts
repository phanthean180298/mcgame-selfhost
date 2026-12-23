const STEPS_MS = [1000, 2000, 4000, 8000, 16000, 30000] as const;
const JITTER = 0.25;

/** Pause before reconnect number `attempt` (0 is the first), with up to 25% taken off at random. */
export function backoffMs(attempt: number, random: () => number = Math.random): number {
  const step = STEPS_MS[Math.min(attempt, STEPS_MS.length - 1)] ?? 30000;
  return Math.round(step * (1 - JITTER * random()));
}
