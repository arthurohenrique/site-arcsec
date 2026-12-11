// O sol da abertura (o céu a 11 km): por cima do mar de nuvens o céu já é escuro, então o disco fica branco e duro,
// com um clarão curto e quente em volta. Ajustes escolhidos no protótipo (public/prototipos/abertura-sol.html):
// tamanho 3×, brilho 115%, sem raios de difração, com reflexos de lente e com o brilho do sol nas nuvens.
// Duas camadas:
//   sky (atrás do título): clarão largo do céu, coroa, disco e o brilho no mar de nuvens logo abaixo do horizonte;
//   lens (na frente do título, em "screen"): reflexos da lente na linha que vai do sol ao centro da tela.
// O sol fica preso ao horizonte (desce com ele quando a subida o afunda) e some na passagem do hero para a
// estratosfera, como as nuvens da subida (ascent.js).

const cl = (v) => Math.max(0, Math.min(1, v));
const sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const al = (v) => cl(v).toFixed(3);

export const SUN = { x: 0.8, y: 0.17, size: 3, gain: 1.15 };

// reflexos: posição na linha sol -> centro (0 = sol, 1 = centro, >1 = além dele), raio (em raios do disco), cor
const GHOSTS = [
  { k: 0.35, r: 0.9, c: [255, 210, 150], a: 0.07, hex: true },
  { k: 0.62, r: 0.45, c: [140, 255, 210], a: 0.12 },
  { k: 0.86, r: 1.6, c: [120, 180, 255], a: 0.04, hex: true },
  { k: 1.18, r: 0.7, c: [255, 170, 120], a: 0.1, hex: true },
  { k: 1.42, r: 2.6, c: [150, 200, 255], a: 0.045, ring: true },
  { k: 1.75, r: 1.1, c: [190, 150, 255], a: 0.07, hex: true },
];

function glow(g, x, y, r, stops) {
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [o, c] of stops) gr.addColorStop(o, c);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

function hexPath(g, x, y, r, rot) {
  g.beginPath();
  for (let i = 0; i < 6; i++) {
    const t = rot + (i * Math.PI) / 3;
    if (i) g.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
    else g.moveTo(x + Math.cos(t) * r, y + Math.sin(t) * r);
  }
  g.closePath();
}

// How visible the sun is at this scroll position: whole at the hero, gone a little into the climb.
export function sunVis(E) {
  const T = E.T;
  if (!T || T.hs.length < 2) return 1;
  const p0 = T.he[0], p1 = T.hs[1];
  const t = (E.ys - p0) / Math.max(1, p1 - p0);
  return 1 - sm(0.02, 0.55, t);
}

// E: the engine; sky, lens: the two 2D contexts (already cleared and scaled to CSS px); G: this frame's geometry;
// vis: 0..1; t: seconds (frozen with reduced motion); a0: the horizon's height at the hero.
export function drawSun(E, sky, lens, G, vis, t, a0) {
  const W = G.vw, H = G.vh, m = Math.min(W, H);
  const R = m * 0.018 * SUN.size, gn = SUN.gain * vis;
  const breathe = E.reduce ? 1 : 1 + Math.sin(t * 0.6) * 0.025 + Math.sin(t * 1.7) * 0.012;
  const cam = E.reduce ? 0 : E.cam || 0;
  const sx = W * SUN.x;
  // (held to the horizon: when the climb sinks it, the sun goes down with it)
  const sy = H * SUN.y + (G.apex - (a0 ?? G.apex));

  sky.globalCompositeOperation = 'lighter';
  // clarão do céu: o ar em volta do sol espalha luz para a frente (quente perto, frio longe)
  glow(sky, sx, sy, R * 26, [[0, `rgba(255,236,205,${al(0.2 * gn)})`], [0.25, `rgba(250,230,210,${al(0.1 * gn)})`], [0.6, `rgba(200,220,255,${al(0.035 * gn)})`], [1, 'rgba(200,220,255,0)']]);
  // coroa: o brilho curto e quente que "estoura" o disco numa foto
  glow(sky, sx, sy, R * 7 * breathe, [[0, `rgba(255,250,236,${al(0.75 * gn)})`], [0.18, `rgba(255,240,210,${al(0.38 * gn)})`], [0.5, `rgba(255,226,190,${al(0.1 * gn)})`], [1, 'rgba(255,226,190,0)']]);
  // disco: branco, borda firme com um fio quente
  glow(sky, sx, sy, R * 1.25, [[0, `rgba(255,255,255,${al(vis)})`], [0.78, `rgba(255,255,255,${al(vis)})`], [0.88, `rgba(255,246,228,${al(0.9 * vis)})`], [1, 'rgba(255,240,215,0)']]);
  // o brilho no mar de nuvens, logo abaixo do horizonte e do sol (faixa larga e achatada)
  sky.save();
  sky.translate(sx - (sx - W * 0.5) * 0.15, G.apex + H * 0.08);
  sky.scale(1, 0.22);
  glow(sky, 0, 0, Math.max(W, H) * 0.42 * Math.min(1.4, 0.6 + SUN.size * 0.3), [[0, `rgba(255,236,210,${al(0.26 * gn)})`], [0.35, `rgba(255,232,210,${al(0.12 * gn)})`], [1, 'rgba(255,232,210,0)']]);
  sky.restore();
  sky.globalCompositeOperation = 'source-over';

  // reflexos da lente, na frente do título; o ponteiro os desloca um pouco (a "câmera" mexe, o sol não)
  if (!lens) return;
  const cx = W * (0.5 - cam * 0.03), cy = H * 0.5;
  lens.globalCompositeOperation = 'lighter';
  for (const g of GHOSTS) {
    const x = sx + (cx - sx) * g.k, y = sy + (cy - sy) * g.k, r = R * g.r * 2.2;
    const a = g.a * gn * breathe;
    const [cr, cg, cb] = g.c;
    if (g.ring) {
      lens.strokeStyle = `rgba(${cr},${cg},${cb},${al(a)})`;
      lens.lineWidth = R * 0.35;
      lens.beginPath();
      lens.arc(x, y, r, 0, Math.PI * 2);
      lens.stroke();
      continue;
    }
    const gr = lens.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${cr},${cg},${cb},${al(a * 0.5)})`);
    gr.addColorStop(0.85, `rgba(${cr},${cg},${cb},${al(a)})`);
    gr.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
    lens.fillStyle = gr;
    if (g.hex) hexPath(lens, x, y, r, 0.3);
    else {
      lens.beginPath();
      lens.arc(x, y, r, 0, Math.PI * 2);
    }
    lens.fill();
  }
  lens.globalCompositeOperation = 'source-over';
}
