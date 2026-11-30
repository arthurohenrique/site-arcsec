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
uniform sampler2D uGround;
#ifdef MW
uniform sampler2D uMW;
#endif
#ifdef NL
uniform sampler2D uNL;
#endif
uniform vec3 uLate;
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
//@U
const vec2 TEX = vec2(2400.0, 896.0);
const vec2 ATL = vec2(2048.0, 1024.0);
const float YH = 90.0;
const float PIV = 0.84;
const vec4 HUB = vec4(1700.0, 700.0, 1925.0, 990.0);
const vec3 NAVY = vec3(0.0588, 0.0784, 0.1608);
// Ground plate (satellite photo, loaded after the stage starts): a plane GK times deeper than the cloud sea, so the
// same screen row meets it GK times farther away and it slides less with the camera. GS = world units per texture
// width, G0 = the texture point under the bottom of the screen (just off the coast of Rio, so bays and coastline sit
// near the camera and land fills the distance). Photo: NASA Blue Marble Next Generation (public domain), via GIBS.
const float GK = 1.25;
const float GS = 12000.0;
const vec2 G0 = vec2(0.62, 0.69);
const vec2 SUN = vec2(-260.0, 520.0);
// City lights are only seen at night, from orbit, where the ground is dark: they are drawn GLS times smaller than the
// day plate (cities as points, not blobs). Measured on the Começar station: the screen below the quote reads
// v = GL0.y - 0.29..0.57, so GL0.y = 1.35 (past the edge: the plate is mirrored) keeps the open sea under the text
// and puts the lit coast of Rio between the quote and the horizon, the inland towns fading towards the limb.
const vec2 GL0 = vec2(0.55, 1.35);
const float GLS = 4.0;
vec2 gUV;
vec2 gUVL;
float gFog;
vec3 cityL;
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
// What a gap in the cloud sea shows: the ground, darkened by the shadow of the clouds right above it (sun from
// behind and to the left) and fading into "base" (the old navy/sky fill) with distance, as air piles up.
vec3 groundAt(vec2 p, vec3 base) {
  float dg = max((p.y - YH) / (TEX.y - YH), 0.035) / GK;
  vec2 w = vec2(p.x - 1200.0 - uCam * (dg - PIV), 806.0) / dg;
  gUV = G0 + vec2(w.x, -w.y) / GS;
  gUVL = GL0 + vec2(w.x, -w.y) * GLS / GS;
  gFog = 1.0 - exp(-w.y / 9000.0);
  vec3 g = texture2D(uGround, gUV).rgb;
  vec2 c = w + SUN;
  float dc = 806.0 / max(c.y, 806.0);
  vec2 uc = vec2(TEX.x * mirror1((1200.0 + c.x * dc) / TEX.x), YH + dc * (TEX.y - YH)) / TEX;
  float cov = keyOf(lum(texture2D(uDeck, uc).rgb), texture2D(uM2, uc).b * 255.0) * smoothstep(0.035, 0.08, dc);
  g *= 1.0 - 0.6 * cov;
  // 11 km of air between the camera and the ground: it adds its own blue light (airlight), more over dark sea
  g = g * 1.15 + vec3(0.03, 0.05, 0.095);
  return mix(g, base, gFog);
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
  vec3 base = mix(c0, NAVY, f);
  if (uLate.x > 0.0 && A1 < 0.999) {
    base = mix(base, groundAt(p, base), uLate.x);
#ifdef NL
    // the cities of the same crop, as the night satellite saw them; they shine through the gaps (and faintly
    // through thin cloud), dimmed by the air with distance. main() adds them on the night side only.
    if (uLate.z > 0.0) {
      // mip bias -1.5: a town is a few texels, so the usual mip average would put it out
      vec3 nl = max(texture2D(uNL, gUVL, -1.5).rgb - vec3(0.06, 0.05, 0.13), 0.0);
      // soft ceiling: small towns keep their glow, the metropolis does not burn out
      nl = 1.0 - exp(-nl * 2.2);
      cityL = nl * 1.5 * (1.0 - gFog) * (1.0 - 0.85 * A1) * uLate.x * uLate.z;
    }
#endif
  }
  return pre1 + (1.0 - A1) * base;
}
// The atmosphere seen edge-on, by altitude in km: colors measured down a column of a daytime ISS photo of the limb
// (iss067e070919, NASA, public domain), haze white over the cloud tops, bright blue through the stratosphere, black
// by the mesopause. Chained mixes = piecewise-linear lookup.
vec3 limbAt(float km) {
  vec3 c = vec3(0.843, 0.902, 0.961);
  c = mix(c, vec3(0.796, 0.886, 0.953), clamp(km / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.604, 0.792, 0.929), clamp((km - 10.0) / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.353, 0.643, 0.878), clamp((km - 20.0) / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.137, 0.424, 0.694), clamp((km - 30.0) / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.024, 0.216, 0.392), clamp((km - 40.0) / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.008, 0.086, 0.184), clamp((km - 50.0) / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.004, 0.035, 0.071), clamp((km - 60.0) / 10.0, 0.0, 1.0));
  c = mix(c, vec3(0.0, 0.004, 0.02), clamp((km - 70.0) / 15.0, 0.0, 1.0));
  return c * (1.0 - smoothstep(85.0, 100.0, km));
}
#ifdef MW
// The Milky Way behind the stars: the galactic band of a real all-sky map, tilted across the upper sky, 150 degrees
// of it across the screen width. It is the farthest layer, so it slides least with the pointer (uNight.w).
vec3 milkyAt(vec2 q) {
  // falling to the right: above the headline on the left, behind the (opaque) panel on the right, with the bright
  // galactic core in the gap between them and clear of the menu
  vec2 r = q - vec2(0.5 * uLay.x, 0.18 * uLay.y) + vec2(uNight.w * 2.0, 0.0);
  float dg = 150.0 / uLay.x;
  vec2 g = vec2(dot(r, vec2(0.951, 0.309)), dot(r, vec2(-0.309, 0.951))) * dg;
  vec2 uv = vec2(0.5 + g.x / 360.0, 0.5 + g.y / 90.0);
  vec3 c = max(texture2D(uMW, uv).rgb - 0.07, 0.0) * 1.4;
  return c * (1.0 - smoothstep(0.38, 0.5, abs(uv.y - 0.5)));
}
#endif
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
  cityL = vec3(0.0);
  vec3 col;
  vec3 starC = vec3(0.0);
  if (dist >= 0.0) {
    float hy = apex0 + dist * uAsc.z;
    float dep = clamp((96.0 + (hy - 575.0) / uLay.z - YH) / 806.0, 0.0, 1.0);
    col = heroAt(vec2(q.x + uLook.y * (0.3 + 0.7 * dep), hy));
    // at the horizon the ground is seen through the whole air column: it melts into the limb's base color, so the
    // planet's edge has no hard seam (as in the ISS photo)
    col = mix(col, vec3(0.843, 0.902, 0.961), smoothstep(0.0, 0.7, a) * 0.9 * exp(-dist / 10.0));
    col *= mix(vec3(1.0), vec3(1.15, 0.72, 0.5), dusk * 0.9);
  } else {
    float up = -dist;
    vec3 photo = skyAt(vec2(q.x + uLook.y * 0.3, apex0 - up * uAsc.w));
    vec3 space = mix(vec3(0.03, 0.07, 0.17), vec3(0.006, 0.01, 0.028), smoothstep(0.0, 0.6 * uLay.y, up));
    // inside the atmosphere the sky is the photo; from above, the limb profile over space (uMoon.w = px per km)
    vec3 atm = space + limbAt(up / max(uMoon.w, 0.05));
    col = mix(photo, atm, smoothstep(0.0, 0.7, a));
    vec3 glowC = mix(vec3(0.38, 0.62, 1.0), vec3(1.0, 0.48, 0.18), dusk);
    col += glowC * a * (0.3 * exp(-up / 2.2) + 0.2 * dusk * exp(-up / 26.0));
    starC = starsAt(q, k) * uLook.w * smoothstep(12.0, 140.0, up);
#ifdef MW
    // faint by day (IA), fuller at night (Começar)
    if (uLate.y > 0.0) starC += milkyAt(q) * uLook.w * uLate.y * mix(0.75, 0.35, uNight.x) * smoothstep(12.0, 140.0, up);
#endif
    starC += vec3(0.22, 0.5, 1.0) * a * (0.5 * exp(-up / 1.8) + 0.08 * exp(-up / 14.0)) * (1.0 - day) * uNight.x;
  }
  vec3 dark = col * mix(0.28, 1.0, day) * uNight.x;
  float ml = dot(col, vec3(0.3, 0.55, 0.15));
  vec3 moon = vec3(0.30, 0.40, 0.62) * pow(max(ml, 0.0), 1.8) + vec3(0.003, 0.005, 0.014);
  moon += vec3(0.045, 0.06, 0.10) * exp(-abs(dist) / 34.0) + vec3(0.02, 0.03, 0.055) * exp(-abs(dist) / 120.0);
  col = mix(dark, moon, uMoon.x) * uMoon.y;
  // city lights switch on behind the terminator as it sweeps across (they are light, not lit: no darkening)
  col += cityL * (1.0 - day) * uMoon.y;
  col += vec3(0.42, 0.6, 1.0) * uMoon.z * (0.2 * exp(-abs(dist) / 16.0) + 0.07 * exp(-abs(dist) / 110.0)) * uMoon.y;
  gl_FragColor = vec4(col + starC * uMoon.y, 1.0);
}`;
