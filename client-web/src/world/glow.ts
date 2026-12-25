/** Rims of light. First the white one round a figure under the mouse, as in the original. One filter serves everybody, because only one figure wears it at a time. */
import { Color, defaultFilterVert, Filter, GlProgram } from "pixi.js";

const RIM = 4;
const fragment = `
in vec2 vTextureCoord;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform highp vec4 uInputSize;
uniform highp vec4 uInputClamp;
float near(float angle, float far) {
  vec2 spot = vTextureCoord + vec2(cos(angle), sin(angle)) * far * uInputSize.zw;
  return texture(uTexture, clamp(spot, uInputClamp.xy, uInputClamp.zw)).a;
}
void main() {
  vec4 own = texture(uTexture, vTextureCoord);
  float inner = 0.0;
  float outer = 0.0;
  for (int step = 0; step < 12; step++) {
    float angle = float(step) * 0.5235988;
    inner = max(inner, near(angle, ${RIM / 2}.0));
    outer = max(outer, near(angle, ${RIM}.0));
  }
  float rim = max(inner, outer * 0.45) * (1.0 - own.a);
  finalColor = own + vec4(rim);
}`;
/** The soft light round a weapon, in one colour. Weapons of one colour share a filter. */
const SOFT = 5;
const light = fragment.replaceAll(`${RIM / 2}.0`, "2.0").replaceAll(`${RIM}.0`, `${SOFT}.0`).replace("uniform sampler2D uTexture;", "uniform sampler2D uTexture;\nuniform vec3 uColour;").replace("own + vec4(rim)", "own + vec4(uColour * rim, rim)");
const lights = new Map<string, Filter>();
export function lightFilter(colour: string): Filter {
  const known = lights.get(colour);
  if (known) return known;
  const filter = new Filter({ glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment: light, name: "light" }), resources: { light: { uColour: { value: new Float32Array(new Color(colour).toRgbArray()), type: "vec3<f32>" } } }, padding: SOFT + 2, resolution: "inherit" });
  lights.set(colour, filter);
  return filter;
}
let glow: Filter | undefined;
export const glowFilter = (): Filter => (glow ??= new Filter({ glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: "glow" }), padding: RIM + 2, resolution: "inherit" }));
