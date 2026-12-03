/** Maximum gradient stops drawn on the GPU; gradients with more go to the canvas layer. */
export const MAX_STOPS = 8;

/** `u_kind`: what attribute 0/1 hold. */
export const KIND_PATH = 0;
export const KIND_SEGMENT = 1;
export const KIND_SYMBOL = 2;

/** `u_paint`: how the fragment is coloured. */
export const PAINT_SOLID = 0;
export const PAINT_GRADIENT = 1;
export const PAINT_TEXTURE = 2;

/**
 * One vertex shader for the three geometry kinds (all positions in CSS px):
 * - path: attribute 0 is a vertex (x, y);
 * - segment: attribute 0 is the capsule template (t, along, across), attribute 1 the
 *   instance (x0, y0, x1, y1);
 * - symbol: attribute 0 is the shape template (x, y at size 1), attribute 1 the instance
 *   (x, y, size, depth layer).
 */
export const VERTEX = `#version 300 es
layout(location = 0) in vec3 a_v;
layout(location = 1) in vec4 a_i;
uniform int u_kind;
uniform vec2 u_size;
uniform float u_half;
uniform float u_layers;
out vec2 v_pos;
void main() {
  vec2 p;
  if (u_kind == ${KIND_SEGMENT}) {
    vec2 d = a_i.zw - a_i.xy;
    float len = length(d);
    vec2 t = len > 1e-6 ? d / len : vec2(1.0, 0.0);
    vec2 n = vec2(-t.y, t.x);
    p = mix(a_i.xy, a_i.zw, a_v.x) + (t * a_v.y + n * a_v.z) * u_half;
  } else if (u_kind == ${KIND_SYMBOL}) {
    p = a_i.xy + a_v.xy * a_i.z;
  } else {
    p = a_v.xy;
  }
  v_pos = p;
  // Layered symbols: later layers are nearer (depth test LESS).
  float z = u_layers > 0.0 ? 1.0 - 2.0 * (a_i.w + 1.0) / (u_layers + 1.0) : 0.0;
  gl_Position = vec4(p.x / u_size.x * 2.0 - 1.0, 1.0 - p.y / u_size.y * 2.0, z, 1.0);
}
`;

/**
 * Solid colour, linear gradient (up to MAX_STOPS stops, clamped ends) or a texture
 * (the canvas fallback layer). Output is premultiplied, like the canvas compositing.
 */
export const FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_pos;
uniform int u_paint;
uniform vec4 u_color;
uniform float u_alpha;
uniform vec2 u_g0;
uniform vec2 u_gd;
uniform int u_stops;
uniform float u_offsets[${MAX_STOPS}];
uniform vec4 u_colors[${MAX_STOPS}];
uniform sampler2D u_tex;
uniform vec2 u_size;
out vec4 outColor;
void main() {
  if (u_paint == ${PAINT_TEXTURE}) {
    outColor = texture(u_tex, v_pos / u_size) * u_alpha;
    return;
  }
  vec4 c = u_color;
  if (u_paint == ${PAINT_GRADIENT}) {
    float t = clamp(dot(v_pos - u_g0, u_gd), 0.0, 1.0);
    c = u_colors[0];
    if (t > u_offsets[0]) {
      c = u_colors[u_stops - 1];
      for (int i = 1; i < ${MAX_STOPS}; i++) {
        if (i >= u_stops) break;
        if (t <= u_offsets[i]) {
          float a = u_offsets[i - 1];
          float w = u_offsets[i] - a;
          c = mix(u_colors[i - 1], u_colors[i], w > 0.0 ? (t - a) / w : 1.0);
          break;
        }
      }
    }
  }
  float alpha = c.a * u_alpha;
  outColor = vec4(c.rgb * alpha, alpha);
}
`;
