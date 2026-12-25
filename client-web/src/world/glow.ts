/** The white rim round a figure under the mouse, as in the original. One filter serves everybody, because only one figure wears it at a time. */
import { defaultFilterVert, Filter, GlProgram } from "pixi.js";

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
let glow: Filter | undefined;
export const glowFilter = (): Filter => (glow ??= new Filter({ glProgram: GlProgram.from({ vertex: defaultFilterVert, fragment, name: "glow" }), padding: RIM + 2, resolution: "inherit" }));
