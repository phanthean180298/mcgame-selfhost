/** A cloud that lives: one small picture, stirred on the graphics card by a noise that repeats without a seam. In the picture grey is the light and alpha how thick the cloud is. */
import { Assets, Mesh, MeshGeometry, Shader, Texture } from "pixi.js";

const VERTEX = `in vec2 aPosition; in vec2 aUV; out vec2 vUV; out vec2 vAt;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main() { vUV = aUV; vAt = aPosition; gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0); }`;
/** The speeds of the noise times ROUND are whole numbers, so the start of a new round is not seen. */
const FRAGMENT = `precision highp float; in vec2 vUV; in vec2 vAt; out vec4 finalColor;
uniform sampler2D uTexture; uniform sampler2D uNoise; uniform vec4 uColor;
uniform float uTime; uniform vec2 uGrain; uniform vec2 uStir; uniform vec3 uEdge; uniform float uAlpha; uniform float uRim;
uniform vec3 uDark; uniform vec3 uMiddle; uniform vec3 uLight; uniform vec4 uTone; uniform vec3 uFocus;
void main() {
  vec2 one = texture(uNoise, vUV * uGrain + uTime * vec2(0.012, 0.004)).rg;
  vec2 two = texture(uNoise, vUV * uGrain * 1.9 + 0.37 - uTime * vec2(0.009, -0.016)).rg;
  vec4 cloud = texture(uTexture, vUV + (one + two - 1.0) * uStir);
  float light = cloud.r / max(cloud.a, 0.004);
  float body = smoothstep(uEdge.x, uEdge.y, cloud.a + (one.r + two.g - 1.0) * uEdge.z) * smoothstep(0.0, 0.1, cloud.a);
  vec3 paint = mix(mix(uDark, uMiddle, smoothstep(uTone.x, uTone.y, light)), uLight, smoothstep(uTone.z, uTone.w, light));
  paint = mix(paint, uDark * 0.82, uRim * (1.0 - smoothstep(0.55, 1.0, cloud.a)));
  float open = uFocus.z > 0.0 ? mix(0.22, 1.0, smoothstep(uFocus.z * 0.45, uFocus.z, distance(vAt, uFocus.xy))) : 1.0;
  float alpha = body * uAlpha * open * uColor.a;
  finalColor = vec4(paint * alpha, alpha);
}`;
export const ROUND = 1000;
type Three = readonly [number, number, number];
interface Look { readonly grain: readonly [number, number]; readonly stir: readonly [number, number]; readonly edge: Three; readonly rim: number; readonly tone: readonly [number, number, number, number]; readonly dark: string; readonly middle: string; readonly light: string }
/** The veil drifts over the sky, the seat carries a pet. */
const LOOKS = {
  veil: { grain: [1.5, 0.8], stir: [0.05, 0.05], edge: [0.02, 0.95, 0.5], rim: 0, tone: [0.12, 0.5, 0.45, 0.82], dark: "#a9c4dc", middle: "#dfeaf3", light: "#ffffff" },
  seat: { grain: [0.7, 0.6], stir: [0.045, 0.055], edge: [0.2, 0.55, 0.12], rim: 0.8, tone: [0.2, 0.42, 0.56, 0.72], dark: "#6aa6e0", middle: "#bfe0fa", light: "#ffffff" },
} as const satisfies Readonly<Record<string, Look>>;

const NOISE_SIZE = 128;
const NOISE_CELLS = [[4, 1], [8, 0.5], [16, 0.25], [32, 0.12]] as const;
const ease = (t: number): number => t * t * (3 - 2 * t);
/** Noise whose right edge fits its left one and whose foot fits its top, one value from 0 to 1 for each dot. */
export function seamlessNoise(size: number, dice: () => number): Float32Array {
  const sum = new Float32Array(size * size);
  const whole = NOISE_CELLS.reduce((all, [, weight]) => all + weight, 0);
  for (const [cells, weight] of NOISE_CELLS) {
    const grid = Array.from({ length: cells * cells }, dice);
    const at = (x: number, y: number): number => grid[(y % cells) * cells + (x % cells)]!;
    for (let dot = 0; dot < sum.length; dot += 1) {
      const [u, v] = [((dot % size) / size) * cells, (Math.floor(dot / size) / size) * cells];
      const [i, j] = [Math.floor(u), Math.floor(v)];
      const [s, t] = [ease(u - i), ease(v - j)];
      sum[dot]! += (weight / whole) * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t);
    }
  }
  return sum.map((value) => Math.min(1, Math.max(0, (value - 0.5) * 1.7 + 0.5)));
}
let noise: Texture | undefined;
function noiseTexture(): Texture {
  if (noise) return noise;
  const canvas = Object.assign(document.createElement("canvas"), { width: NOISE_SIZE, height: NOISE_SIZE });
  const brush = canvas.getContext("2d")!;
  const picture = brush.createImageData(NOISE_SIZE, NOISE_SIZE);
  const [red, green] = [seamlessNoise(NOISE_SIZE, Math.random), seamlessNoise(NOISE_SIZE, Math.random)];
  red.forEach((value, dot) => picture.data.set([value * 255, green[dot]! * 255, 0, 255], dot * 4));
  brush.putImageData(picture, 0, 0);
  noise = Texture.from(canvas);
  noise.source.addressMode = "repeat";
  return noise;
}
const shapes = new Map<string, MeshGeometry>();
/** Clouds of one size share their corners. The middle of a cloud is its own spot. */
function shapeOf(width: number, height: number): MeshGeometry {
  const key = `${width}/${height}`;
  const [w, h] = [width / 2, height / 2];
  const shape = shapes.get(key) ?? new MeshGeometry({ positions: new Float32Array([-w, -h, w, -h, w, h, -w, h]), uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), indices: new Uint32Array([0, 1, 2, 0, 2, 3]) });
  shapes.set(key, shape);
  return shape;
}
const colour = (hex: string): Float32Array => new Float32Array([1, 3, 5].map((from) => parseInt(hex.slice(from, from + 2), 16) / 255));

export const cloudPicture = (name: string): Promise<Texture> => Assets.load<Texture>(`/art/sky/${name}.webp`);

export class Cloud extends Mesh<MeshGeometry, Shader> {
  private readonly own: { uTime: number; readonly uFocus: Float32Array };
  private readonly start = Math.random() * ROUND;

  constructor(texture: Texture, look: keyof typeof LOOKS, [width, height]: readonly [number, number], thick = 1) {
    const { grain, stir, edge, rim, tone, dark, middle, light } = LOOKS[look];
    const cloud = {
      uTime: { value: 0, type: "f32" }, uGrain: { value: new Float32Array(grain), type: "vec2<f32>" }, uStir: { value: new Float32Array(stir), type: "vec2<f32>" }, uEdge: { value: new Float32Array(edge), type: "vec3<f32>" },
      uAlpha: { value: thick, type: "f32" }, uRim: { value: rim, type: "f32" }, uTone: { value: new Float32Array(tone), type: "vec4<f32>" }, uFocus: { value: new Float32Array(3), type: "vec3<f32>" },
      uDark: { value: colour(dark), type: "vec3<f32>" }, uMiddle: { value: colour(middle), type: "vec3<f32>" }, uLight: { value: colour(light), type: "vec3<f32>" },
    };
    const { source } = noiseTexture();
    const shader = Shader.from({ gl: { vertex: VERTEX, fragment: FRAGMENT, name: "living-cloud" }, resources: { uTexture: texture.source, uSampler: texture.source.style, uNoise: source, uNoiseSampler: source.style, cloud } });
    super({ geometry: shapeOf(width, height), shader });
    this.own = (shader.resources.cloud as { uniforms: { uTime: number; uFocus: Float32Array } }).uniforms;
  }
  /** The time in seconds, from any start. */
  live(seconds: number): void { this.own.uTime = (seconds + this.start) % ROUND; }
  /** Thin around this point of the layer, so that nobody there is hidden. */
  open(x: number, y: number, reach: number): void { this.own.uFocus.set([(x - this.x) / this.scale.x, (y - this.y) / this.scale.y, reach / Math.abs(this.scale.x)]); }
  override destroy(options?: Parameters<Mesh["destroy"]>[0]): void {
    const { shader } = this;
    super.destroy(options);
    shader?.destroy();
  }
}
