// Cena da estação Segurança (canvas de efeitos): cada ataque é um bólido real, um por vez. A camada em foco no
// painel (E.lay) decide em que altitude ele é parado; o painel, as camadas e o contador ficam no motor.

const cl = (v) => Math.max(0, Math.min(1, v));
const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);

// open sky to the right of the text column. The bursts happen above the limb, so they may also be over the panel,
// which hangs below it; only its light on the clouds goes behind the panel.
// On an upright phone or tablet the text sits above the sky and the panel at the foot: the whole width is open (the
// text column spans it, so "right of it" would put every threat past the screen's edge).
function skyX(E, W, H) {
  if (!E.isWide(W, H) && !E.isLand(W, H)) return W * (0.16 + Math.random() * 0.68);
  const lo = Math.max(W * 0.5, ((E.tbR && E.tbR[2]) || 0) + 60);
  return lo + Math.random() * Math.max(40, W * 0.86 - lo);
}
// colour of hot matter cooling down, e from 0 (white-hot) to 1 (dull red)
function heat(e) {
  const K = [[0, 255, 248, 235], [0.15, 255, 214, 150], [0.45, 255, 150, 80], [1, 190, 80, 45]];
  let i = 1;
  while (i < K.length - 1 && e > K[i][0]) i++;
  const a = K[i - 1], b = K[i], t = cl((e - a[0]) / (b[0] - a[0]));
  return [0, 1, 2].map((c) => Math.round(a[c + 1] + (b[c + 1] - a[c + 1]) * t));
}
const rgba = (c, a) => 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + Math.max(0, a).toFixed(3) + ')';

function glow(ctx, x, y, r, stops) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.283);
  ctx.fill();
}
// a soft ellipse of light lying on the cloud sea (flattened by the grazing view)
function groundLight(ctx, x, y, rx, ry, c, a) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, ry / rx);
  glow(ctx, 0, 0, rx, [[0, rgba(c, a)], [0.4, rgba(c, a * 0.45)], [1, rgba(c, 0)]]);
  ctx.restore();
}
// a puff of smoke lit by the sun from the upper left: bright side, grey-blue shadow side
function smoke(ctx, x, y, r, a) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.3, r * 0.05, x, y, r);
  g.addColorStop(0, 'rgba(244,238,230,' + a.toFixed(3) + ')');
  g.addColorStop(0.45, 'rgba(196,200,212,' + (a * 0.75).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(120,132,156,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, 6.283);
  ctx.fill();
}
function reticle(ctx, x, y, s, a) {
  ctx.strokeStyle = 'rgba(240,246,255,' + a.toFixed(3) + ')';
  ctx.lineWidth = 1;
  const k = s * 0.45;
  ctx.beginPath();
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
    ctx.moveTo(x + sx * s, y + sy * (s - k));
    ctx.lineTo(x + sx * s, y + sy * s);
    ctx.lineTo(x + sx * (s - k), y + sy * s);
  });
  ctx.stroke();
}
function label(ctx, E, txt, x, y, a) {
  ctx.font = '600 10px ' + E.font;
  ctx.textAlign = 'center';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
  ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * a).toFixed(3) + ')';
  ctx.fillText(txt, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

// One threat at a time, as a real fireball: it comes in almost invisible, ignites in the air and slows into slow
// motion, leaves a smoke train lit by the sun, and is stopped at the altitude of the layer in focus. Prevenção: it
// explodes high up (airburst) and the flash lights the cloud sea. Detecção: it breaks into pieces and each one is
// tracked until it burns out. Resposta: it gets deep, and the terminal burst happens right over the clouds.
export function drawBolide(E, ctx, G, v, dt, L) {
  const W = G.vw, sc = G.vh < 700 ? 0.5 : 1, Rc = G.Rc;
  if (!E.metImg) {
    E.metImg = new Image();
    E.metImg.onload = () => { E.metOk = true; };
    E.metImg.src = '/journey/perseid.webp';
  }
  const S = E.bo || (E.bo = { wait: 0.8, cur: null, puffs: [], debris: [], frags: [], flashes: [], lights: [], labels: [] });
  if (!S.cur) {
    S.wait -= dt;
    if (S.wait <= 0 || E.protoAt) {
      const at = E.protoAt;
      E.protoAt = null;
      const layer = E.lay;
      const tx = at ? at.x : skyX(E, W, G.vh);
      const ty = E.arcY(L, layer, tx);
      const ang = rnd(0.52, 0.72);
      const dx = -Math.cos(ang), dy = Math.sin(ang);
      const d0 = (ty - ((E.hdrH || 64) + 24)) / dy;
      S.cur = { x: tx - dx * d0, y: ty - dy * d0, dx: dx, dy: dy, layer: layer, user: !!at, type: E.THR[Math.floor(Math.random() * E.THR.length)], tr: [], age: 0, b: 0, lp: null };
    }
  }
  const top = 95 * sc;
  const m = S.cur;
  if (m) {
    const h = Math.hypot(m.x - L.cx, m.y - L.cy) - Rc;
    const dens = cl((top + 25 * sc - h) / (70 * sc));
    m.dens = dens;
    const ts = 1 - 0.7 * sm(0, 0.35, dens);
    const sp = 430 * ts;
    m.x += m.dx * sp * dt;
    m.y += m.dy * sp * dt;
    m.age += dt;
    m.b = 0.1 + 0.9 * Math.pow(dens, 1.2) * (dens > 0.2 ? 0.86 + 0.14 * Math.random() : 1);
    m.tr.push({ x: m.x, y: m.y, t: E.fxClock });
    while (m.tr.length && E.fxClock - m.tr[0].t > 1.2) m.tr.shift();
    if (dens > 0.05 && (!m.lp || Math.hypot(m.x - m.lp.x, m.y - m.lp.y) > 6)) {
      m.lp = { x: m.x, y: m.y };
      S.puffs.push({ x: m.x, y: m.y, t: 0, r0: (2 + 5 * m.b) * sc, rg: (16 + 10 * m.b) * sc, a0: 0.08 + 0.22 * m.b, life: 4.5 });
    }
    if (dens > 0.3 && Math.random() < dt * 14 * dens) {
      const q = rnd(-30, 30);
      S.debris.push({ x: m.x, y: m.y, vx: m.dx * sp * 0.8 - m.dy * q, vy: m.dy * sp * 0.8 + m.dx * q, t: 0, l: rnd(0.25, 0.5), smoke: false });
    }
    if (Math.hypot(m.x - L.cx, m.y - L.cy) <= L.r[m.layer]) burst(E, S, G, L, m, sc);
  }
  // light the event throws on the cloud sea below it
  ctx.globalCompositeOperation = 'lighter';
  if (m && m.b > 0.25) groundLight(ctx, m.x, E.limbY(G, m.x) + 40 * sc, 150 * sc * m.b, 26 * sc * m.b, [255, 214, 170], 0.16 * m.b);
  for (let k = S.lights.length - 1; k >= 0; k--) {
    const g = S.lights[k];
    g.t += dt;
    const a = (g.t < 0.08 ? g.t / 0.08 : Math.exp(-(g.t - 0.08) / 0.8)) * g.k;
    if (g.t > 4) { S.lights.splice(k, 1); continue; }
    groundLight(ctx, g.x, g.y, g.rx, g.ry, [255, 226, 186], 0.42 * a);
  }
  // smoke train and burst clouds: real smoke, so drawn over (not added)
  ctx.globalCompositeOperation = 'source-over';
  for (let k = S.puffs.length - 1; k >= 0; k--) {
    const p = S.puffs[k];
    p.t += dt;
    if (p.t > p.life) { S.puffs.splice(k, 1); continue; }
    p.x += (p.vx || 0) * dt + 3 * sc * dt;
    p.y += (p.vy || 0) * dt;
    if (p.vx) { p.vx *= Math.exp(-1.6 * dt); p.vy *= Math.exp(-1.6 * dt); }
    const r = p.r0 + p.rg * Math.sqrt(p.t / p.life);
    smoke(ctx, p.x, p.y, r, p.a0 * Math.min(1, p.t / 0.12) * (1 - sm(0.45, 1, p.t / p.life)));
  }
  ctx.globalCompositeOperation = 'lighter';
  // the hot wake (a photographed meteor) and the fireball
  if (m) {
    const f0 = m.tr[0], run = f0 ? Math.hypot(m.x - f0.x, m.y - f0.y) : 0, len = Math.min(run, (40 + 150 * m.b) * sc);
    if (E.metOk && len > 2) {
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(Math.atan2(-m.dy, -m.dx));
      ctx.globalAlpha = v * Math.min(1, 0.25 + m.b);
      ctx.drawImage(E.metImg, -2, -7 * sc - 2 * m.b, len + 2, 14 * sc + 4 * m.b);
      ctx.restore();
      ctx.globalAlpha = v;
    }
    const b = m.b * Math.min(1, m.age / 0.2);
    glow(ctx, m.x, m.y, (10 + 46 * b) * sc, [[0, 'rgba(255,236,206,' + (0.3 * b).toFixed(3) + ')'], [1, 'rgba(255,170,110,0)']]);
    glow(ctx, m.x, m.y, (4 + 15 * b) * sc, [[0, 'rgba(255,252,246,' + Math.min(1, 0.4 + b).toFixed(3) + ')'], [0.5, 'rgba(210,228,255,' + (0.45 * b).toFixed(3) + ')'], [1, 'rgba(255,200,150,0)']]);
  }
  // pieces of a fragmented threat (Detecção): each one burns on its own and is tracked
  for (let k = S.frags.length - 1; k >= 0; k--) {
    const f = S.frags[k];
    f.t += dt;
    if (f.t > f.l) {
      S.flashes.push({ x: f.x, y: f.y, t: 0, k: 0.35, full: false });
      S.frags.splice(k, 1);
      if (!S.frags.length) S.labels.push({ x: f.x, y: f.y - 18 * sc, t: 0, txt: 'FRAGMENTOS NEUTRALIZADOS' });
      continue;
    }
    const drag = Math.exp(-1.3 * dt);
    f.vx *= drag;
    f.vy *= drag;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    if (!f.lp || Math.hypot(f.x - f.lp.x, f.y - f.lp.y) > 5) {
      f.lp = { x: f.x, y: f.y };
      S.puffs.push({ x: f.x, y: f.y, t: 0, r0: 2 * sc, rg: 10 * sc, a0: 0.16, life: 3 });
    }
    const b = 0.9 * (1 - f.t / f.l);
    glow(ctx, f.x, f.y, (5 + 16 * b) * sc, [[0, 'rgba(255,248,236,' + Math.min(1, 0.3 + b).toFixed(3) + ')'], [0.4, 'rgba(255,200,140,' + (0.4 * b).toFixed(3) + ')'], [1, 'rgba(255,160,100,0)']]);
    ctx.globalCompositeOperation = 'source-over';
    reticle(ctx, f.x, f.y, 11 * sc + 3 * Math.sin(f.t * 8), 0.85 * sm(0, 0.15, f.t));
    if (f.id === 0) label(ctx, E, 'DETECTADO · ' + S.frags.length, f.x, f.y - 20 * sc, sm(0, 0.2, f.t));
    ctx.globalCompositeOperation = 'lighter';
  }
  // debris of a burst and the bits ablated in flight: they brake hard in the air and cool from white to red
  ctx.lineCap = 'round';
  ctx.lineWidth = 1.3;
  for (let k = S.debris.length - 1; k >= 0; k--) {
    const p = S.debris[k];
    p.t += dt;
    const e = p.t / p.l;
    if (e >= 1) { S.debris.splice(k, 1); continue; }
    const drag = Math.exp(-2.4 * dt);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.smoke && Math.random() < dt * 20) S.puffs.push({ x: p.x, y: p.y, t: 0, r0: 1.5 * sc, rg: 7 * sc, a0: 0.12, life: 2.5 });
    ctx.strokeStyle = rgba(heat(e * 0.9), 1 - e);
    ctx.beginPath();
    ctx.moveTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    ctx.lineTo(p.x + 0.01, p.y);
    ctx.stroke();
  }
  // the bursts: a sphere of light that swells and fades, and for the big ones a flash over the whole sky
  for (let k = S.flashes.length - 1; k >= 0; k--) {
    const f = S.flashes[k];
    f.t += dt;
    if (f.t > 1.6) { S.flashes.splice(k, 1); continue; }
    const I = f.k * (f.t < 0.05 ? f.t / 0.05 : Math.exp(-(f.t - 0.05) / 0.35));
    if (f.full) {
      ctx.fillStyle = 'rgba(255,246,232,' + (0.22 * I).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, G.vh);
    }
    const R = (20 + 120 * Math.sqrt(f.t)) * sc * (0.5 + 0.5 * f.k);
    glow(ctx, f.x, f.y, R, [[0, 'rgba(255,252,244,' + Math.min(1, I).toFixed(3) + ')'], [0.25, 'rgba(255,224,180,' + (0.5 * I).toFixed(3) + ')'], [1, 'rgba(255,190,140,0)']]);
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let k = S.labels.length - 1; k >= 0; k--) {
    const l = S.labels[k];
    l.t += dt;
    if (l.t > 2.6) { S.labels.splice(k, 1); continue; }
    label(ctx, E, l.txt, l.x, l.y - l.t * 6, sm(0, 0.25, l.t) * (1 - sm(1.8, 2.6, l.t)));
  }
  track(E, S, G, L, sc, dt, ctx);
}
function burst(E, S, G, L, m, sc) {
  const lay = m.layer, x = m.x, y = m.y, dir = Math.atan2(m.dy, m.dx);
  const ly = E.limbY(G, x);
  const big = lay === 0 ? 1 : lay === 1 ? 0.75 : 0.9;
  S.flashes.push({ x: x, y: y, t: 0, k: big, full: lay !== 1 });
  // light on the clouds: wide and soft from high up, tight and strong from close
  S.lights.push({ x: x, y: ly + (lay === 2 ? 22 : 40) * sc, t: 0, k: big, rx: (lay === 0 ? 420 : lay === 1 ? 300 : 260) * sc, ry: (lay === 0 ? 70 : 52) * sc });
  const n = lay === 1 ? 14 : 30;
  for (let i = 0; i < n; i++) {
    const a = dir + rnd(-1, 1), v = rnd(70, 260) * sc;
    S.debris.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: rnd(0.7, 1.6), smoke: i % 3 === 0 });
  }
  for (let i = 0; i < 16; i++) {
    const a = Math.random() * 6.283, r = rnd(0, 16) * sc;
    S.puffs.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r * 0.7, vx: Math.cos(dir) * rnd(20, 60) * sc, vy: Math.sin(dir) * rnd(10, 40) * sc, t: 0, r0: rnd(5, 10) * sc, rg: rnd(30, 52) * sc, a0: 0.26, life: rnd(4.5, 6.5) });
  }
  if (lay === 1) {
    for (let i = 0; i < 4; i++) {
      const a = dir + rnd(-0.6, 0.6), v = rnd(110, 190) * sc;
      S.frags.push({ id: i, x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: rnd(1.3, 1.9) });
    }
  }
  S.labels.push({ x: x, y: y - 34 * sc, t: 0, txt: m.type.toUpperCase() + ' · ' + E.LAY[lay][0].toUpperCase() });
  const km = (Math.hypot(x - L.cx, y - L.cy) - G.Rc) / sc * KM;
  S.hit = { t: 0, x: x, y: y, layer: lay, type: m.type, user: m.user, km: km };
  E.reportStop(m.type, lay, m.user);
  S.cur = null;
  S.wait = lay === 1 ? 4.6 : 4;
}


// ------------------------------------------------------------------ the card: the threat of the moment, and links
// The card says in one strong line what is happening and in one quiet line where (altitude from the real scale of
// the scene, 1.06 km per px). From its top edge, next to that title, a tracking line runs to the fireball, and
// one to each fragment of a split threat.
const KM = 1.06;
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
function link(ctx, x0, y0, x1, y1, a, t) {
  if (a < 0.01) return;
  ctx.save();
  ctx.lineWidth = 1;
  ctx.setLineDash([4, 5]);
  ctx.lineDashOffset = t * 26;
  ctx.strokeStyle = 'rgba(232,240,255,' + (0.55 * a).toFixed(3) + ')';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,255,255,' + (0.9 * a).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(x0, y0, 2.4, 0, 6.283);
  ctx.fill();
  ctx.restore();
}
function track(E, S, G, L, sc, dt, ctx) {
  const Rc = G.Rc, now = E.fxClock;
  const kmOf = (x, y) => Math.max(0, (Math.hypot(x - L.cx, y - L.cy) - Rc) / sc * KM);
  const m = S.cur, hit = S.hit;
  if (hit) hit.t += dt;
  let st = 'idle', title = 'Céu limpo', desc = 'Toque ou clique no céu para simular um ataque.';
  if (m) {
    const d = m.dens || 0, who = cap(m.type) + (m.user ? ' (seu)' : '');
    st = 'on';
    title = who + (d <= 0.02 ? ' a caminho' : ' em rastreio');
    desc = (d <= 0.02 ? 'Aproximando a ' : d < 0.3 ? 'Entrando na atmosfera a ' : 'Rastreado a ') + Math.round(kmOf(m.x, m.y)) + ' km.';
  } else if (S.frags.length) {
    st = 'on';
    title = 'Ameaça fragmentada';
    desc = S.frags.length + (S.frags.length === 1 ? ' pedaço seguido' : ' pedaços seguidos') + ' até queimar.';
  } else if (hit && hit.t < 3.2) {
    st = 'hit';
    title = cap(hit.type) + ' parado na ' + E.LAY[hit.layer][0];
    desc = 'Contido a ' + Math.round(hit.km) + ' km de altitude.';
  }
  // the static leader of the station gives way to the tracking lines while something is tracked
  E.trkA = (E.trkA || 0) + ((st === 'idle' ? 0 : 1) - (E.trkA || 0)) * Math.min(1, dt * 4);
  const p = E.p2;
  if (!p) return;
  S.tkT = (S.tkT || 0) - dt;
  if (S.tkT <= 0) {
    S.tkT = 0.15;
    const el = S.trkEl || (S.trkEl = p.querySelector('.trk'));
    if (el && el.getAttribute('data-st') !== st) el.setAttribute('data-st', st);
    E.setText(p, 'tt', title);
    E.setText(p, 'td', desc);
  }
  if (!E.isWide(G.vw, G.vh)) return;
  // the card's position is what place() last wrote (no layout read)
  const k = (p._pk || '').split('|');
  if (k.length < 2 || k[1] === '') return;
  const ax = +k[0] + 34, ay = +k[1];
  ctx.globalCompositeOperation = 'source-over';
  if (m && m.age > 0.25) {
    const a = sm(0.25, 0.7, m.age);
    link(ctx, ax, ay, m.x, m.y, a, now);
    if ((m.dens || 0) > 0.02) {
      ctx.strokeStyle = 'rgba(240,246,255,' + (0.75 * a).toFixed(3) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(m.x, m.y, (13 + 2 * Math.sin(now * 6)) * sc, 0, 6.283);
      ctx.stroke();
    }
  }
  S.frags.forEach((f, i) => link(ctx, ax + i * 9, ay, f.x, f.y, sm(0, 0.2, f.t), now));
  if (hit && !m && !S.frags.length && hit.t < 1.4) link(ctx, ax, ay, hit.x, hit.y, 1 - sm(0.4, 1.4, hit.t), now);
}
