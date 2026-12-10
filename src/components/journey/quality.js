// Quality levels of the journey, for machines without a dedicated GPU. One level drives every costly part of the
// page: the stage's resolution and idle rate, the three 3D objects (pixel density, antialiasing, the satellite's
// shadows, texture filtering and resolution, frame rate, how often their live screens are uploaded), the parallax and
// the 2D effects. Nothing is ever swapped out: the 3D objects are always there, only drawn more cheaply (their cards
// stay only for when they cannot be built at all, or for reduced motion).
//
//   high  dedicated GPU (or an Apple GPU): everything as designed
//   mid   integrated GPU (Intel UHD/Iris/Arc, AMD Radeon Graphics/Vega, phones): 3D at 1x density, no satellite
//         shadows, 3D at up to 60 fps, screens uploaded 20 times a second, a lighter stage and parallax
//   low   weak integrated GPU (4 cores or 4 GB or less), or a machine that could not keep up: 3D at 0.75x without
//         antialiasing, at 30 fps, its screens at 60% resolution uploaded 12 times a second; the stage at its lowest
//         resolution and 20 fps at rest
//   min   the extreme: software rendering (the GPU emulated on the CPU), or a machine that could not keep up even at
//         low: 3D at 0.5x and 24 fps, screens at half resolution and 8 a second, the stage at 15 fps at rest, no
//         parallax
//
// The level is a first guess from the GPU's name and the machine (detectLevel); the engine then watches the frame
// rate and steps down on its own (3D density first, down to 0.5x, then the stage's resolution, then the level), and
// remembers a lower level for this machine (saveLevel), so the next visit starts there. ?q=high|mid|low|min forces
// one (and turns the watching off). Antialiasing and the screens' resolution are set when an object is built: a
// level reached later lowers everything else.
export const ORDER = ['high', 'mid', 'low', 'min'];
export const LEVELS = {
  // d3: top pixel density of the 3D objects; f3: their top frame rate; aa: antialiasing; shadow: the satellite's
  // shadow map (0: none); aniso: texture filtering; tex: resolution of the live screens (site, chat, checklist);
  // scr: their uploads per second; rs/rsTop: the stage's starting and top render scale (engine.RS index); idle: ms
  // between stage frames at rest; wisps/crys: the parallax's cloud wisps and ice crystals; fxD: density of the 2D
  // effects
  high: { name: 'high', d3: 1.5, f3: 95, aa: true, shadow: 2048, aniso: 8, tex: 1, scr: 30, rs: 4, rsTop: 6, idle: 29, wisps: 14, crys: 70, fxD: 1.5 },
  mid: { name: 'mid', d3: 1, f3: 60, aa: true, shadow: 0, aniso: 2, tex: 1, scr: 20, rs: 2, rsTop: 4, idle: 33, wisps: 8, crys: 45, fxD: 1 },
  low: { name: 'low', d3: 0.75, f3: 30, aa: false, shadow: 0, aniso: 1, tex: 0.6, scr: 12, rs: 0, rsTop: 2, idle: 50, wisps: 4, crys: 30, fxD: 1 },
  min: { name: 'min', d3: 0.5, f3: 24, aa: false, shadow: 0, aniso: 1, tex: 0.5, scr: 8, rs: 0, rsTop: 0, idle: 66, wisps: 0, crys: 0, fxD: 1 }
};
// the lowest density the frame-rate watch takes the 3D objects to (in CSS pixels)
export const D3_FLOOR = 0.5;
const KEY = 'arcsec.q';
const KEEP = 14 * 24 * 3600 * 1000;

// The GPU's name, from a throwaway 1x1 context (released at once), so the level is known before anything is built.
export function probeGpu() {
  try {
    // Chrome refuses a context that would be much slower than usual (software rendering, a blocklisted driver) when
    // asked to: the first try says whether there is such a caveat, the second gets a context anyway
    let c = document.createElement('canvas');
    c.width = c.height = 1;
    let gl = c.getContext('webgl', { failIfMajorPerformanceCaveat: true });
    const caveat = !gl;
    if (!gl) {
      c = document.createElement('canvas');
      c.width = c.height = 1;
      gl = c.getContext('webgl') || c.getContext('experimental-webgl');
    }
    if (!gl) return { gl: false, name: '' };
    let name = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      name = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    } catch (e) {
      /* hidden: judged by the machine alone */
    }
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return { gl: true, name: name, caveat: caveat };
  } catch (e) {
    return { gl: false, name: '' };
  }
}

export function detectLevel(gpu) {
  if (!gpu || !gpu.gl) return 'min';
  const r = gpu.name || '';
  const cores = navigator.hardwareConcurrency || 8;
  const mem = navigator.deviceMemory || 8;
  const thin = cores <= 4 || mem <= 4;
  if (/swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(r)) return 'min';
  if (gpu.caveat || cores <= 2) return 'low';
  const discrete = /nvidia|geforce|quadro|rtx|gtx|radeon (rx|pro|r9|r7|hd [5-9])|radeon\(tm\) (rx|pro)|arc\(tm\) a|arc a\d|apple (gpu|m\d)/i.test(r);
  if (discrete) return thin ? 'mid' : 'high';
  const integrated = /intel|uhd|iris|hd graphics|radeon\(tm\) (vega \d+ )?graphics|radeon graphics|vega \d+|mali|adreno|powervr|videocore|apple a\d/i.test(r);
  if (integrated) return thin ? 'low' : 'mid';
  // renderer hidden or unknown: by the machine
  return thin ? 'low' : 'mid';
}

// A lower level remembered for this machine (set when it could not keep up), for up to 14 days.
export function savedLevel() {
  try {
    const v = JSON.parse(window.localStorage.getItem(KEY) || 'null');
    if (v && LEVELS[v.q] && Date.now() - v.t < KEEP) return v.q;
  } catch (e) {
    /* no storage: none */
  }
  return null;
}
export function saveLevel(q) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ q: q, t: Date.now() }));
  } catch (e) {
    /* no storage: only this visit */
  }
}
export function forcedLevel() {
  try {
    const m = /[?&]q=(high|mid|low|min)(?:&|$)/.exec(window.location.search);
    return m ? m[1] : null;
  } catch (e) {
    return null;
  }
}
// the lower of two levels
export function lower(a, b) {
  if (!a) return b;
  if (!b) return a;
  return ORDER.indexOf(a) >= ORDER.indexOf(b) ? a : b;
}
