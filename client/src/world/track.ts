import type { Actor } from "@protocol";
import { distance, samePoint, towards, type Point } from "./geometry.ts";

/** Where an actor is drawn, and the point it is walking to. */
export interface Track {
  readonly actor: Actor;
  readonly at: Point;
  readonly to: Point;
  readonly speed: number;
  readonly facesLeft: boolean;
}

/** Slightly longer than the usual gap between two points, so that others walk without stopping. */
const GLIDE_SECONDS = 0.75;

export const isWalking = (track: Track): boolean => !samePoint(track.at, track.to);

export function standing(actor: Actor): Track {
  const at = { x: actor.x, y: actor.y };
  return { actor, at, to: at, speed: 0, facesLeft: false };
}

export function headingTo(track: Track, to: Point, speed: number): Track {
  const facesLeft = to.x === track.at.x ? track.facesLeft : to.x < track.at.x;
  return { ...track, to, speed, facesLeft };
}

export const glideTo = (track: Track, to: Point): Track =>
  headingTo(track, to, distance(track.at, to) / GLIDE_SECONDS);

export const placedAt = (track: Track, at: Point): Track => ({ ...track, at, to: at, speed: 0 });

export const advance = (track: Track, seconds: number): Track =>
  isWalking(track) ? { ...track, at: towards(track.at, track.to, track.speed * seconds) } : track;
