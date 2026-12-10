// The climb, in parallax. Scrolling down takes the camera up, and the stage alone says it slowly (the horizon sinks
// and curves, the sky goes dark). Two layers over the stage, under the text, make it felt as motion:
// - Wisps: on the way from the hero up to the stratosphere the camera goes through the last clouds. Real cloud tufts
//   (the same photo atlas as the cloud sea, tufts.webp) come in from the top and fall past the camera, faster and
//   bigger the closer they are: the world goes down, so we go up. Only during that passage; the stations stay clean.
// - Ice crystals: thin vertical streaks that only show while the page moves (and as fast as it moves), up to orbit.
// Nothing here with reduced motion (the engine does not call it then).
const sm = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// the larger tufts of the atlas, by their index in STAGE_SPR ([cx, cy, half w, half h], in the colour half)
const PICK = [29, 7, 0, 2, 27, 21, 1, 20, 19, 8];

// Cut the picked tufts out of the atlas (colour on the left half, alpha on the right one) into small canvases,
// a little lighter than in the cloud sea (seen close, against the sky), and a blurred copy for the near ones.
export function buildWisps(img, SPR) {
  const out = [];
  try {
    for (const i of PICK) {
      const s = SPR[i];
      if (!s) continue;
      const pad = 6;
      const w = Math.ceil(s[2] * 2 + pad * 2), h = Math.ceil(s[3] * 2 + pad * 2);
      const x0 = Math.floor(s[0] - s[2] - pad), y0 = Math.floor(s[1] - s[3] - pad);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(img, x0 + 1024, y0, w, h, 0, 0, w, h);
      const A = g.getImageData(0, 0, w, h).data;
      g.clearRect(0, 0, w, h);
      g.drawImage(img, x0, y0, w, h, 0, 0, w, h);
      const D = g.getImageData(0, 0, w, h);
      const P = D.data;
      for (let k = 0; k < P.length; k += 4) {
        // (the colour half bleeds its background past the tuft's edge: the alpha is eased in so the rim stays clean)
        const a = Math.max(0, (A[k] / 255 - 0.12) / 0.88);
        P[k] = P[k] * 0.7 + 255 * 0.3;
        P[k + 1] = P[k + 1] * 0.7 + 255 * 0.3;
        P[k + 2] = P[k + 2] * 0.7 + 255 * 0.3;
        P[k + 3] = Math.round(255 * a * a * (3 - 2 * a));
      }
      g.putImageData(D, 0, 0);
      // the blurred copy, for the wisps right by the camera
      const b = document.createElement('canvas');
      b.width = w + 24;
      b.height = h + 24;
      const gb = b.getContext('2d');
      if ('filter' in gb) gb.filter = 'blur(5px)';
      gb.drawImage(c, 12, 12);
      out.push({ c: c, b: b, w: w, h: h });
    }
  } catch (e) {
    return [];
  }
  return out;
}

// The wisps' places: each crosses the middle of the screen at its own moment of the passage (t), so they come one
// after the other; depth d sets size, speed, blur and how much the pointer moves them.
export function seedWisps(n, sprites) {
  const L = [];
  let r = 0.37;
  const rnd = () => (r = (r * 9301 + 0.4927) % 1);
  for (let i = 0; i < n; i++) {
    const d = 0.25 + 1.25 * rnd();
    L.push({
      s: Math.floor(rnd() * sprites),
      d: d,
      t: 0.12 + 0.8 * ((i + rnd() * 0.8) / n),
      x: -0.08 + 1.16 * rnd(),
      flip: rnd() < 0.5 ? -1 : 1
    });
  }
  // far ones first, near ones over them
  return L.sort((a, b) => a.d - b.d);
}

export function seedCrystals(n) {
  const L = [];
  let r = 0.71;
  const rnd = () => (r = (r * 9301 + 0.2111) % 1);
  for (let i = 0; i < n; i++) L.push({ x: rnd(), y: rnd(), d: 0.2 + 0.8 * rnd() });
  return L;
}

// E: the engine; P, G: this frame's pose and geometry; vel: scroll speed in px/s (smoothed).
// Returns false when there was nothing to draw (the canvas is then cleared once by the caller).
export function drawAscent(E, ctx, G, P, vel) {
  const T = E.T, W = G.vw, H = G.vh, ys = E.ys;
  if (!T || T.hs.length < 2) return false;
  // the passage from the hero (end of its hold) to the stratosphere (start of the agent's hold)
  const p0 = T.he[0], p1 = T.hs[1], Lp = Math.max(1, p1 - p0);
  const t = (ys - p0) / Lp;
  const envW = sm(-0.05, 0.12, t) * (1 - sm(0.9, 1.08, t));
  // the crystals: from the hero up to orbit (pc 2 is the satellite), and only while moving
  const pc = P.pc || 0;
  const mv = sm(40, 700, Math.abs(vel));
  const envC = sm(0.05, 0.4, pc) * (1 - sm(1.4, 2.0, pc)) * mv;
  if (envW < 0.003 && envC < 0.003) return false;
  ctx.clearRect(0, 0, W, H);
  const cam = E.cam || 0;
  if (envW >= 0.003 && E.wisps && E.wisps.length) {
    const S = E.wisps;
    for (const w of E.wispL) {
      const sp = S[w.s % S.length];
      const v = 0.55 + 1.25 * w.d;
      // centred on the screen at its moment t of the passage, falling as the camera climbs
      const yc = 0.5 * H + (t - w.t) * Lp * v;
      const ww = W * (0.1 + 0.3 * w.d);
      const sc = ww / sp.w;
      // (a slight stretch along the fall when the page moves fast: motion blur, the cheap way)
      const st = 1 + Math.min(0.5, (Math.abs(vel) / H) * 0.12 * w.d);
      // (flattened: seen edge-on as the camera passes their level, they read as veils more than as puffs)
      const fl = 0.62;
      const hh = sp.h * sc * st * fl;
      if (yc + hh < -20 || yc - hh > H + 20) continue;
      const xc = w.x * W + cam * 26 * w.d;
      const near = w.d > 1.0;
      const a = envW * (near ? 0.26 : 0.42 - 0.12 * w.d);
      if (a < 0.01) continue;
      ctx.globalAlpha = a;
      const im = near ? sp.b : sp.c;
      const iw = (near ? sp.w + 24 : sp.w) * sc, ih = (near ? sp.h + 24 : sp.h) * sc * st * fl;
      ctx.save();
      ctx.translate(xc, yc);
      ctx.scale(w.flip, 1);
      ctx.drawImage(im, -iw / 2, -ih / 2, iw, ih);
      ctx.restore();
    }
  }
  if (envC >= 0.003 && E.crys) {
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#eaf2ff';
    const span = H + 60;
    for (const c of E.crys) {
      const v = 0.35 + 1.1 * c.d;
      // they fall with the climb, and wrap round
      let y = (c.y * span + ys * v) % span;
      if (y < 0) y += span;
      y -= 30;
      const x = c.x * W + cam * 14 * c.d;
      const len = Math.min(46, 2 + (Math.abs(vel) * 0.018) * c.d);
      ctx.globalAlpha = envC * (0.18 + 0.42 * c.d);
      ctx.lineWidth = 0.6 + 0.9 * c.d;
      ctx.beginPath();
      ctx.moveTo(x, y - len);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
  return true;
}
