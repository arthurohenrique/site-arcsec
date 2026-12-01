// Fragment shader of the stage: photo layers of the cloud sea, atmosphere, orbit and night.
// //@G0..//@G3 are replaced at runtime with the tuft instances, //@U with their uniforms and //@X with the
// extensions/defines of the chosen form (see engine fsFull()). With TUFT_GRAD the tuft lookups take explicit
// gradients, so the compiler can really skip the tufts a pixel does not touch inside a loop.
export const STAGE_FS = String.raw`//@X
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform sampler2D uDeck;
uniform sampler2D uPuff;
uniform sampler2D uM1;
uniform sampler2D uM2;
uniform sampler2D uNoise;
uniform sampler2D uAtl;
uniform sampler2D uSky;
uniform vec2 uRes;
uniform vec4 uLay;
uniform float uTime;
uniform vec3 uOff;
uniform float uCam;
uniform float uFx;
uniform vec4 uAsc;
uniform vec4 uLook;
uniform vec4 uNight;
uniform vec4 uMoon;
uniform float uAtm;
//@U
const vec2 TEX = vec2(2400.0, 896.0);
const vec2 ATL = vec2(2048.0, 1024.0);
const float YH = 90.0;
const float PIV = 0.84;
const vec4 HUB = vec4(1700.0, 700.0, 1925.0, 990.0);
const vec3 NAVY = vec3(0.0588, 0.0784, 0.1608);
vec3 pre0;
float A0;
vec3 pre1;
float A1;
vec4 nz(vec2 q) { return texture2D(uNoise, q); }
float lum(vec3 c) { return dot(c, vec3(85.0)); }
float keyOf(float L, float bg) { return smoothstep(8.0, 32.0, L - bg) * smoothstep(108.0, 148.0, L); }
float mirror1(float u) { float m = mod(u, 2.0); return m > 1.0 ? 2.0 - m : m; }
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float inZone(vec2 c, vec4 z, float m) {
  vec2 a = smoothstep(z.xy - m, z.xy, c) * (1.0 - smoothstep(z.zw, z.zw + m, c));
  return a.x * a.y;
}
void over2(vec3 c, float a, float ae, vec3 under, float bg, float light) {
  vec3 co = mix(under, c, a);
  float k = min(keyOf(lum(co), bg), ae);
  pre1 = pre1 * (1.0 - k) + co * light * k;
  A1 = A1 * (1.0 - k) + k;
  pre0 = pre0 * (1.0 - ae) + c * light * ae;
  A0 = A0 * (1.0 - ae) + ae;
}
void puff(vec2 pb, vec2 w, float bd, vec3 sel, float anc, float seed, float light) {
  pb.x = mod(pb.x, TEX.x);
  vec4 nb = nz(pb / 560.0 + vec2(seed - uTime * 0.011, seed * 1.7 + uTime * 0.006));
  vec2 ub = (pb + mix((nb.rg - 0.5) * 6.0 * bd * uFx, w, anc)) / TEX;
  vec3 m2 = texture2D(uM2, ub).rgb;
  float a = anc > 0.5 ? m2.r : dot(texture2D(uM1, ub).rgb, sel);
  if (a < 0.002) return;
  float e = (1.0 - anc) * 0.26 * uFx * smoothstep(0.38, 0.72, nb.b);
  float ae = clamp((a - e) / (1.0 - e), 0.0, 1.0);
  over2(texture2D(uPuff, ub).rgb, a, ae, texture2D(uDeck, ub).rgb, m2.b * 255.0, light);
}
#ifdef TUFT_GRAD
#define ATL_AT(uv) texture2DGradEXT(uAtl, uv, gx / ATL, gy / ATL)
#define NZ_AT(uv) texture2DGradEXT(uNoise, uv, gx / 896.0, gy / 896.0)
#else
#define ATL_AT(uv) texture2D(uAtl, uv)
#define NZ_AT(uv) nz(uv)
#endif
void tuft(vec2 p, vec4 I, vec4 R, vec2 sc, float seed, float light, vec3 deck, float bg, vec4 dp) {
  vec2 gx = dp.xy * sc, gy = dp.zw * sc;
  float cx = mod(I.x + I.z * uTime + uCam * (I.w - PIV), TEX.x);
  vec2 a = vec2(mod(p.x - cx + 1200.0, TEX.x) - 1200.0, p.y - I.y) * sc;
  if (abs(a.x) > R.z || abs(a.y) > R.w) return;
  float f = 1.0 - inZone(vec2(cx, I.y), HUB, 60.0);
  if (f < 0.003) return;
  vec4 nb = NZ_AT(a / 896.0 + vec2(seed - uTime * 0.011, seed * 1.7 + uTime * 0.006));
  vec2 ua = (R.xy + a + (nb.rg - 0.5) * 9.6 * I.w * uFx) / ATL;
  float al = ATL_AT(ua + vec2(0.5, 0.0)).r * f;
  if (al < 0.002) return;
  float e = 0.26 * uFx * smoothstep(0.38, 0.72, nb.b);
  float ae = clamp((al - e) / (1.0 - e), 0.0, 1.0);
  over2(ATL_AT(ua).rgb, al, ae, deck, bg, light);
}
vec3 skyAt(vec2 hp) {
  float s = uLay.z;
  vec2 uv = vec2((hp.x - uLay.w) / (2400.0 * s), (hp.y - 575.0 + 800.0 * s) / (1600.0 * s));
  vec3 c = texture2D(uSky, vec2(mirror1(uv.x), clamp(uv.y, 0.0, 1.0))).rgb;
  float t = length(vec2((hp.x - 0.5 * uLay.x) / 919.2, (hp.y - 630.0) / 183.8));
  vec4 g = t < 0.4 ? mix(vec4(0.0, 0.1342, 0.0765, 0.16), vec4(0.0, 0.0588, 0.0847, 0.10), t / 0.4)
                   : mix(vec4(0.0, 0.0588, 0.0847, 0.10), vec4(0.0), clamp((t - 0.4) / 0.3, 0.0, 1.0));
  return c * (1.0 - g.a) + g.rgb;
}
vec3 heroAt(vec2 hp) {
  float s = uLay.z;
  vec2 p = vec2((hp.x - uLay.w) / s, 96.0 + (hp.y - 575.0) / s);
  float d = clamp((p.y - YH) / (TEX.y - YH), 0.0, 1.0);
  float dd = max(d, 0.035);
  float t = uTime;
  float xm = TEX.x * mirror1(p.x / TEX.x);
  vec2 P = vec2((xm - 1200.0) / dd, 806.0 / dd);
  vec4 n1 = nz(P / 760.0 + vec2(-t * 0.010, t * 0.004));
  vec4 n2 = nz(P / 330.0 + vec2(-t * 0.017, -t * 0.009));
  vec2 warp = ((n1.rg - 0.5) * 1.6 + (n2.gr - 0.5) * 0.8) * 4.2 * dd * uFx;
  float sh = nz(P / 2900.0 + vec2(-t * 0.0042, t * 0.0011)).b;
  float light = 1.0 + 0.18 * uFx * (sh - 0.5) * smoothstep(0.02, 0.22, d);
  vec2 ud = (vec2(xm, p.y) + warp - vec2(uCam * (d - PIV), 0.0)) / TEX;
  vec3 deck = texture2D(uDeck, ud).rgb;
  vec3 m2 = texture2D(uM2, ud).rgb;
  float bg = m2.b * 255.0;
  float v = (p.y - 96.0) / 800.0;
  float dense = 1.0 - smoothstep(0.10, 0.62, v);
  float Ld = lum(deck);
  float veil = 0.42 * smoothstep(92.0, 150.0, Ld) * (1.0 - smoothstep(0.30, 0.82, v));
  float sk = keyOf(Ld, bg) * (1.0 - m2.r);
#ifdef TUFT_GRAD
  vec4 dp = vec4(dFdx(p), dFdy(p));
#else
  vec4 dp = vec4(0.0);
#endif
  A0 = m2.g;
  A1 = dense + (1.0 - dense) * max(veil, sk);
  pre0 = deck * light * A0;
  pre1 = deck * light * A1;
  puff(p - vec2(uOff.x + uCam * (0.32 - PIV), 0.0), warp, 0.32, vec3(1.0, 0.0, 0.0), 0.0, 0.0, light);
//@G0
  puff(p - vec2(uOff.y + uCam * (0.52 - PIV), 0.0), warp, 0.52, vec3(0.0, 1.0, 0.0), 0.0, 3.1, light);
//@G1
  puff(p - vec2(uOff.z + uCam * (0.76 - PIV), 0.0), warp, 0.76, vec3(0.0, 0.0, 1.0), 0.0, 5.7, light);
//@G2
  puff(p - vec2(uCam * (d - PIV), 0.0), warp, 0.84, vec3(0.0), 1.0, 8.3, light);
//@G3
  float fe = smoothstep(0.0, 0.07, v) * (1.0 - smoothstep(0.92, 1.0, v));
  pre1 *= fe;
  A1 *= fe;
  vec3 c0 = pre0 + (1.0 - A0) * skyAt(hp);
  float y = hp.y;
  float f = y < 746.0 ? 0.55 * clamp((y - 620.0) / 126.0, 0.0, 1.0) : min(1.0, 0.55 + 0.45 * (y - 746.0) / 154.0);
  return pre1 + (1.0 - A1) * mix(c0, NAVY, f);
}
// The atmosphere is computed, not painted: single scattering of sunlight in a real Earth atmosphere (Rayleigh for the
// air, Mie for the haze), in km and optical depths so it holds in mediump. Above the limb each pixel is a tangent
// ray at height h: its optical depth is the Chapman path, density times sqrt(2 pi R H) (565 km of air at the
// surface, 219 km of haze). Below the limb the ray reaches the planet through more air the closer it is to the
// horizon (air mass). Thick paths scatter out the blue and turn white, thin ones are blue, and the starlight and
// the planet behind are dimmed by the same transmittance: the limb gets its volume from that, not from a texture.
const vec3 TR0 = vec3(3.28, 7.63, 18.7);
const float TM0 = 4.6;
const vec3 TRV = vec3(0.046, 0.108, 0.265);
const float TMV = 0.06;
const vec3 SUNC = vec3(1.0, 0.97, 0.92);
vec3 scatter(vec3 tr, float tm, out vec3 T) {
  vec3 t = tr + vec3(tm);
  T = exp(-t);
  vec3 s = tr + vec3(tm * 0.8);
  return SUNC * s / max(t, vec3(1e-4)) * (1.0 - T);
}
vec3 starsAt(vec2 q, float k) {
  vec3 acc = vec3(0.0);
  for (int L = 0; L < 2; L++) {
    float fl = float(L);
    float cs = mix(23.0, 67.0, fl);
    vec2 qq = q + vec2(uNight.w * mix(3.0, 8.0, fl), 0.0);
    vec2 cell = floor(qq / cs);
    float h = hash(cell + fl * 17.0);
    if (h > mix(0.20, 0.34, fl)) continue;
    vec2 sp = (cell + 0.2 + 0.6 * vec2(hash(cell + 3.1), hash(cell + 7.7))) * cs;
    float dpx = length(qq - sp) * k;
    float r = mix(0.75, 1.15, fl);
    float b = mix(0.45, 1.0, fl) * (0.3 + 0.7 * hash(cell + 9.2));
    float tw = 0.78 + 0.22 * sin(uTime * (0.8 + 2.0 * hash(cell + 4.4)) + h * 60.0);
    acc += mix(vec3(0.78, 0.86, 1.0), vec3(1.0, 0.93, 0.85), hash(cell + 1.3)) * b * tw * exp(-dpx * dpx / (r * r));
  }
  return acc;
}
void main() {
  float k = uRes.x / uLay.x;
  vec2 q = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / k;
  float a = uLook.x;
  float dx = q.x - 0.5 * uLay.x;
  float Rc = uAsc.y;
  float sag = Rc > 0.0 ? Rc - sqrt(max(Rc * Rc - dx * dx, 0.0)) : 0.0;
  float yL = uAsc.x + sag + uLook.z * dx;
  float dist = q.y - yL;
  float apex0 = 575.0 + 27.0 * uLay.z;
  float day = smoothstep(uNight.y - uNight.z, uNight.y + uNight.z, q.x);
  float dusk = (1.0 - abs(2.0 * day - 1.0)) * step(0.001, uNight.z);
  vec3 col;
  vec3 starC = vec3(0.0);
  // the atmosphere fades in as the camera climbs (none in the hero); the sun is to the upper left, so the air is a
  // little brighter on that side, and orange where the terminator crosses it
  float wa = smoothstep(0.0, 0.5, a);
  vec3 sun = (0.85 + 0.3 * (1.0 - smoothstep(0.0, uLay.x, q.x))) * mix(vec3(1.0), vec3(1.25, 0.7, 0.45), dusk);
  vec3 T;
  if (dist >= 0.0) {
    float hy = apex0 + dist * uAsc.z;
    float dep = clamp((96.0 + (hy - 575.0) / uLay.z - YH) / 806.0, 0.0, 1.0);
    col = heroAt(vec2(q.x + uLook.y * (0.3 + 0.7 * dep), hy));
    // aerial perspective: the planet is seen through air mass m (38 at the limb, ~2 a few hundred px in)
    float m = min(38.0, 1.0 / (sqrt(dist / uAtm * 0.000717) + 0.026));
    vec3 L = scatter(TRV * m, TMV * m, T) * sun;
    // multiple scattering whitens what reaches us through thick air: the planet is dimmed, not reddened
    vec3 Tw = mix(vec3((T.r + T.g + T.b) / 3.0), T, 0.4);
    col = mix(col, col * Tw + L * 0.8, wa);
    col *= mix(vec3(1.0), vec3(1.15, 0.72, 0.5), dusk * 0.9);
  } else {
    float up = -dist;
    vec3 photo = skyAt(vec2(q.x + uLook.y * 0.3, apex0 - up * uAsc.w));
    vec3 space = mix(vec3(0.03, 0.07, 0.17), vec3(0.006, 0.01, 0.028), smoothstep(0.0, 0.6 * uLay.y, up));
    float keep = mix(1.0, exp(-up / 24.0), smoothstep(0.0, 0.7, a));
    col = mix(space, photo, keep);
    // tangent ray at height hk (km): 80 px over the limb is the mesopause, ~85 km
    float hk = up / uAtm * 1.06;
    vec3 L = scatter(TR0 * exp(-hk / 8.0), TM0 * exp(-hk / 1.2), T) * sun;
    col = mix(col, col * T + L * 1.1, wa);
    starC = starsAt(q, k) * uLook.w * smoothstep(12.0, 140.0, up) * mix(vec3(1.0), T, wa);
    starC += vec3(0.22, 0.5, 1.0) * a * (0.5 * exp(-up / 1.8) + 0.08 * exp(-up / 14.0)) * (1.0 - day) * uNight.x;
  }
  vec3 dark = col * mix(0.28, 1.0, day) * uNight.x;
  float ml = dot(col, vec3(0.3, 0.55, 0.15));
  vec3 moon = vec3(0.30, 0.40, 0.62) * pow(max(ml, 0.0), 1.8) + vec3(0.003, 0.005, 0.014);
  moon += vec3(0.045, 0.06, 0.10) * exp(-abs(dist) / 34.0) + vec3(0.02, 0.03, 0.055) * exp(-abs(dist) / 120.0);
  col = mix(dark, moon, uMoon.x) * uMoon.y;
  col += vec3(0.42, 0.6, 1.0) * uMoon.z * (0.2 * exp(-abs(dist) / 16.0) + 0.07 * exp(-abs(dist) / 110.0)) * uMoon.y;
  // Começar (uMoon.w = 1 + phase of the dawn, 0 when off): an orbital sunrise over the night side. Sunlight grazing
  // the limb from below the horizon lights the high air first (the Earth's shadow sinks as the sun comes up), after
  // a long path through the low air that takes out the blue: so the first light is a thin blue thread, then the
  // orange and red band under it, then the sun itself, flattened by refraction, and its glare. Before it, the
  // night limb shows the oxygen airglow, a faint green line some 95 km up.
  if (uMoon.w > 0.5) {
    float ph = uMoon.w - 1.0;
    float nk = smoothstep(0.05, 0.3, 1.0 - uNight.x) * uMoon.y;
    float xs = 0.9 * uLay.x;
    float dxs = xs - 0.5 * uLay.x;
    float yS = uAsc.x + (Rc > 0.0 ? Rc - sqrt(max(Rc * Rc - dxs * dxs, 0.0)) : 0.0) + uLook.z * dxs;
    float upx = -dist, hx = abs(q.x - xs);
    float hk = max(upx, 0.0) / uAtm * 1.06;
    float above = step(0.0, upx);
    float Lx = mix(140.0, 1300.0, ph * sqrt(ph));
    float along = exp(-hx / Lx);
    float hs = mix(44.0, -4.0, smoothstep(0.0, 0.85, ph)) + hx * 0.012 * (1.0 - ph);
    float lit = smoothstep(hs - 3.0, hs + 6.0, hk);
    vec3 dens = TR0 * exp(-hk / 8.0);
    float haze = TM0 * exp(-hk / 1.2);
    vec3 Tt = exp(-(dens + vec3(haze)) * 1.6);
    vec3 dawn = SUNC * Tt * (dens * 0.05 + vec3(haze * 0.06)) * lit * along * smoothstep(0.04, 0.3, ph) * 42.0 * above;
    // the clouds just under the limb near the sun catch the red light first
    float below = max(dist, 0.0);
    dawn += vec3(1.0, 0.46, 0.22) * 0.16 * exp(-hx / (Lx * 0.55)) * exp(-below / 46.0) * smoothstep(0.35, 0.85, ph) * (1.0 - above);
    // the sun: rises out of the limb, reddened and squashed while low, then white
    float el = mix(-36.0, 15.0, smoothstep(0.7, 1.0, ph));
    vec2 sp = vec2(xs, yS - el);
    float sq = mix(0.5, 1.0, smoothstep(0.0, 16.0, el));
    // (smoothstep with edge0 >= edge1 and pow with a negative base are undefined in GLSL: some GPUs return NaN)
    float disc = (1.0 - smoothstep(0.88, 1.06, length((q - sp) / vec2(8.5, 8.5 * sq)))) * above;
    vec3 sunC = mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.96, 0.9), smoothstep(0.0, 13.0, el));
    float rs = length(q - sp), seen = smoothstep(-14.0, 3.0, el);
    float glare = exp(-rs / 18.0) * 1.1 + exp(-rs / 95.0) * 0.32 + exp(-abs(q.y - sp.y) / 2.5) * exp(-abs(q.x - sp.x) / 240.0) * 0.45;
    // airglow: on the night limb, washed out as the dawn light comes along it
    float agu = (hk - 95.0) / 5.5;
    float ag = exp(-agu * agu) * above * (1.0 - 0.85 * along * smoothstep(0.2, 0.9, ph));
    col += (dawn + sunC * (disc * 5.0 + glare * seen) + vec3(0.32, 0.78, 0.42) * 0.12 * ag) * nk;
  }
  gl_FragColor = vec4(col + starC * uMoon.y, 1.0);
}`;
