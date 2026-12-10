// Peças impressas e bordadas da estação Começar (protótipo da Cúpula), desenhadas em canvas e usadas como textura
// pelo cupola3d.js.
// - drawChecklist: a folha do "livro de voo" presa na prancheta. Impressa (tipografia de checklist, caixas, linhas) e
//   anotada a caneta conforme a etapa em foco: as etapas feitas ganham o tique, a da vez é circulada, os status dos
//   itens do projeto são escritos à mão. A última linha, "agendar diagnóstico", fica sempre em aberto.
// - drawPatch: o emblema bordado da missão, montado com o que o visitante escolheu na jornada (tipo de site, camada de
//   segurança, habilidade do agente) e nada mais; cada etapa borda mais uma parte.
// As duas devolvem true quando redesenharam (a textura só sobe para a GPU nesses quadros).

const cl = (v) => Math.max(0, Math.min(1, v));
const eo = (t) => 1 - Math.pow(1 - cl(t), 3);
const INK = '#1f3a8a';                  // caneta esferográfica azul
const PRINT = '#1b1d22';

const STEPS = [
  ['DIAGNÓSTICO', '30 MIN · SEM CUSTO'],
  ['MAPEAMENTO', 'PRIORIDADES CLARAS'],
  ['IMPLEMENTAÇÃO', 'ENTREGAS POR ETAPA'],
  ['OPERAÇÃO CONTÍNUA', 'MONITORAR E MELHORAR']
];
// what the pen writes next to each item, per step (the same words as the project panel)
const STATUS = [
  ['identificado', 'identificado', 'identificado'],
  ['prioridade 1', 'prioridade 2', 'prioridade 3'],
  ['entregue', 'em andamento', 'próximo'],
  ['no ar', 'no ar', 'no ar']
];

// ---------------------------------------------------------------- the checklist page (720 x 960)
// Layout of the page, in canvas px: where each step, item and the last line sit (the pen needs them too).
const L = { stepY: (i) => 290 + 58 * i, itemY: (i) => 594 + 54 * i, lastY: 816 };

// The pen's strokes after a change of step, in order: the ticks of the steps done, the circle round the step in focus,
// the status of each item, and (before the mission starts) the arrow to the open last line. Each stroke has a start,
// an end and a path; the page draws each one up to where the pen is, and the pen follows the one being drawn.
function strokes(sp, sw) {
  const out = [];
  // A hand's pace: the pen settles on the page first, each mark takes its time (a tick, a circle in ~1.3 s, words at
  // ~9 letters a second) and between marks the pen lifts and travels in the air (GAP).
  let t = 0.6;
  const GAP = 0.42;
  const add = (kind, i, dur) => {
    out.push({ kind: kind, i: i, t0: t, t1: t + dur });
    t += dur + GAP;
  };
  for (let i = 0; i < 4; i++) if (i < sp || sp === 3) add('tick', i, 0.7);
  add('circle', sp, 1.3);
  for (let i = 0; i < 3; i++) add('status', i, 0.22 + STATUS[sp][i].length * 0.11);
  if (sp === 0) {
    add('arrow', 0, 0.95);
    add('note', 0, 0.22 + NOTE.length * 0.11);
  }
  return out;
}
const NOTE = 'comece aqui';
// slow in, faster through the middle, slow out: how a hand draws a mark
const ease = (a) => (a < 0.5 ? 2 * a * a : 1 - Math.pow(-2 * a + 2, 2) / 2);
// a point of a stroke at progress a (0..1), in canvas px
function strokeAt(s, a, sw) {
  if (s.kind === 'tick') {
    // down to the corner, a beat there, then the long stroke up
    const y = L.stepY(s.i);
    if (a < 0.38) {
      const p = a / 0.38;
      return { x: 58 + 10 * p, y: y - 12 + 12 * p };
    }
    const p = Math.max(0, (a - 0.48) / 0.52);
    return { x: 68 + 26 * p, y: y - 34 * p };
  }
  if (s.kind === 'circle') {
    const ang = Math.PI * 0.95 + a * Math.PI * 2.1;
    return { x: 258 + Math.cos(ang) * 160, y: L.stepY(s.i) - 12 + Math.sin(ang) * 26 };
  }
  if (s.kind === 'status' || s.kind === 'note') {
    // along the word, one small loop per letter (the tip goes round as the letters are formed)
    const tw = s.kind === 'note' ? (sw && sw.note) || 120 : (sw && sw[s.i]) || 140;
    const n = s.kind === 'note' ? NOTE.length : 10;
    const x0 = s.kind === 'note' ? 246 : 668 - tw, y0 = s.kind === 'note' ? L.lastY + 92 : L.itemY(s.i) - 10;
    const ph = a * n * Math.PI * 2;
    return { x: x0 + tw * a + Math.sin(ph) * 3.5, y: y0 + Math.sin(ph + 1.2) * 7 };
  }
  // the arrow: from below the last line, curving up to its box
  const y = L.lastY, u = 1 - a;
  return { x: u * u * 230 + 2 * u * a * 150 + a * a * 96, y: u * u * (y + 78) + 2 * u * a * (y + 70) + a * a * (y + 8) };
}
function ink(c, fn, a) {
  c.save();
  c.globalAlpha = a;
  c.strokeStyle = INK;
  c.fillStyle = INK;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  fn();
  c.restore();
}

export function drawChecklist(E, cv, dt) {
  const st = cv._st || (cv._st = { sp: -1, t: 0, key: '', sw: [] });
  const sp = E.sp | 0, P = E.prj || { t: 'Site, IA e segurança', w: ['Site rápido e fácil de achar', 'Agente de IA no atendimento', 'Segurança em camadas'] };
  const hf = E.handFont || '';
  const key = sp + '|' + P.t + '|' + P.w.join('|') + '|' + hf + '|' + ((typeof document !== 'undefined' && document.fonts && document.fonts.status) || '');
  if (key !== st.key) {
    if (st.sp !== sp) st.t = E.reduce ? 99 : 0;
    st.key = key;
    st.sp = sp;
    st.drawn = false;
  } else st.t += dt;
  const t = st.t, S = strokes(sp, st.sw), end = S[S.length - 1].t1;
  // Where the pen is, and whether it touches the page: on a mark being drawn (down), or lifted, travelling in the air
  // from the end of one mark to the start of the next; off the page once it is done. busy: still writing, or just
  // finished (the station's tour waits for it, so a new step never cuts the writing).
  st.pen = null;
  st.busy = !E.reduce && t < end + 1.6;
  if (!E.reduce && t < end + 0.25) {
    let p = null, down = false;
    for (let k = 0; k < S.length; k++) {
      const s = S[k];
      if (t < s.t0) {
        const st0 = strokeAt(s, 0, st.sw);
        if (!k) p = st0;
        else {
          const e0 = strokeAt(S[k - 1], 1, st.sw), g = ease(Math.min(1, (t - S[k - 1].t1) / (s.t0 - S[k - 1].t1)));
          p = { x: e0.x + (st0.x - e0.x) * g, y: e0.y + (st0.y - e0.y) * g };
        }
        break;
      }
      if (t <= s.t1) {
        p = strokeAt(s, ease((t - s.t0) / (s.t1 - s.t0)), st.sw);
        down = true;
        break;
      }
      p = strokeAt(s, 1, st.sw);
    }
    st.pen = p ? { x: p.x, y: p.y, down: down } : null;
  }
  if (st.drawn && t > end + 0.3) return false;
  st.acc = (st.acc || 0) + dt;
  if (st.drawn && st.acc < 1 / Math.min(24, E.scrHz || 24)) return false;
  st.acc = 0;
  st.drawn = true;
  const c = cv.getContext('2d'), k = cv.width / 720, font = E.font || 'sans-serif';
  const hand = (px) => (hf ? '600 ' + Math.round(px * 1.3) + 'px ' + hf : 'italic 600 ' + px + 'px ' + font);
  // the ink follows the pen at the same eased pace
  const prog = (kind, i) => {
    const s = S.find((x) => x.kind === kind && x.i === i);
    return s ? ease(Math.max(0, Math.min(1, (t - s.t0) / (s.t1 - s.t0)))) : 0;
  };
  c.setTransform(k, 0, 0, k, 0, 0);
  // paper: warm off-white, a faint grain
  const g = c.createLinearGradient(0, 0, 0, 960);
  g.addColorStop(0, '#f4f0e6');
  g.addColorStop(1, '#ebe5d6');
  c.fillStyle = g;
  c.fillRect(0, 0, 720, 960);
  c.fillStyle = 'rgba(120,100,70,0.05)';
  for (let i = 0; i < 260; i++) c.fillRect((i * 97) % 720, (i * 211) % 960, 1 + (i % 3), 1);
  const F = (s, w) => (w || 400) + ' ' + s + 'px ' + font;
  c.textBaseline = 'alphabetic';
  // header (the clip covers the top ~70 px)
  c.fillStyle = PRINT;
  c.font = F(15, 600);
  if ('letterSpacing' in c) c.letterSpacing = '2.5px';
  c.fillText('ARCSEC · LIVRO DE VOO', 52, 116);
  c.textAlign = 'right';
  c.fillText('FOLHA 1/1', 668, 116);
  c.textAlign = 'left';
  if ('letterSpacing' in c) c.letterSpacing = '0.5px';
  c.font = F(40, 700);
  c.fillText('INÍCIO DA MISSÃO', 52, 176);
  c.font = F(19, 500);
  c.fillStyle = '#4a4e57';
  c.fillText(P.t.toUpperCase(), 52, 210);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  // a stamped "simulação"
  c.save();
  c.translate(560, 196);
  c.rotate(-0.08);
  c.strokeStyle = 'rgba(170,40,40,0.75)';
  c.lineWidth = 3;
  c.strokeRect(-70, -26, 140, 40);
  c.fillStyle = 'rgba(170,40,40,0.8)';
  c.font = F(17, 700);
  c.textAlign = 'center';
  c.fillText('SIMULAÇÃO', 0, 1);
  c.restore();
  c.fillStyle = PRINT;
  c.fillRect(52, 232, 616, 3);
  // the four steps: a printed box each; the ticks and the circle are the pen's
  STEPS.forEach((s, i) => {
    const y = L.stepY(i);
    c.strokeStyle = PRINT;
    c.lineWidth = 2.5;
    c.strokeRect(56, y - 26, 30, 30);
    c.fillStyle = PRINT;
    c.font = F(15, 600);
    c.fillText(String(i + 1), 100, y - 4);
    c.font = F(24, 700);
    c.fillText(s[0], 124, y - 2);
    c.font = F(14, 500);
    c.fillStyle = '#5a5e67';
    c.textAlign = 'right';
    c.fillText(s[1], 668, y - 4);
    c.textAlign = 'left';
    const a = prog('tick', i);
    if (a > 0) {
      ink(c, () => {
        c.lineWidth = 5;
        c.beginPath();
        for (let q = 0; q <= 12; q++) {
          const p = strokeAt({ kind: 'tick', i: i }, (a * q) / 12);
          if (q) c.lineTo(p.x, p.y);
          else c.moveTo(p.x, p.y);
        }
        c.stroke();
      }, 1);
    }
  });
  const ca = prog('circle', sp);
  if (ca > 0) {
    ink(c, () => {
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(258, L.stepY(sp) - 12, 160, 26, 0, Math.PI * 0.95, Math.PI * 0.95 + ca * Math.PI * 2.1);
      c.stroke();
    }, 0.9);
  }
  const y = L.stepY(4);
  c.fillStyle = PRINT;
  c.fillRect(52, y - 18, 616, 2);
  // the mission's items, with their status written by hand
  c.font = F(14, 600);
  if ('letterSpacing' in c) c.letterSpacing = '2px';
  c.fillText('ITENS DA MISSÃO', 52, y + 22);
  c.textAlign = 'right';
  c.fillText('STATUS', 668, y + 22);
  c.textAlign = 'left';
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  P.w.forEach((w, i) => {
    const iy = L.itemY(i);
    c.fillStyle = PRINT;
    c.font = F(21, 500);
    c.fillText('— ' + w, 52, iy);
    c.fillStyle = 'rgba(27,29,34,0.35)';
    const ww = c.measureText('— ' + w).width;
    for (let x = 52 + ww + 10; x < 500; x += 9) c.fillRect(x, iy - 4, 3, 2);
    const s = STATUS[sp][i];
    c.font = hand(24);
    st.sw[i] = c.measureText(s).width;
    const a = prog('status', i);
    if (a > 0) {
      ink(c, () => {
        c.font = hand(24);
        c.textAlign = 'right';
        // revealed left to right, as it is written
        const tw = st.sw[i];
        c.beginPath();
        c.rect(668 - tw - 2, iy - 34, (tw + 6) * a, 48);
        c.clip();
        c.fillText(s, 668, iy);
      }, 1);
    }
  });
  // the last line stays open: it is the visitor's
  const ly = L.lastY;
  c.fillStyle = PRINT;
  c.fillRect(52, ly - 64, 616, 2);
  c.lineWidth = 2.5;
  c.strokeStyle = PRINT;
  c.strokeRect(56, ly - 26, 30, 30);
  c.font = F(22, 700);
  c.fillText('AGENDAR DIAGNÓSTICO', 104, ly - 2);
  c.font = F(15, 500);
  c.fillStyle = '#5a5e67';
  c.fillText('30 minutos, sem custo · com a equipe ARCSEC', 104, ly + 26);
  // before the mission starts, the pen points at it (from the left: the patch sits on the right)
  const aa = prog('arrow', 0);
  if (sp === 0 && aa > 0) {
    ink(c, () => {
      c.lineWidth = 3;
      c.beginPath();
      for (let q = 0; q <= 16; q++) {
        const p = strokeAt({ kind: 'arrow', i: 0 }, (aa * q) / 16);
        if (q) c.lineTo(p.x, p.y);
        else c.moveTo(p.x, p.y);
      }
      c.stroke();
      if (aa > 0.95) {
        c.beginPath();
        c.moveTo(96, ly + 8);
        c.lineTo(114, ly + 4);
        c.moveTo(96, ly + 8);
        c.lineTo(104, ly + 24);
        c.stroke();
      }
    }, 1);
  }
  // and writes "comece aqui" under it, letter by letter
  c.font = hand(22);
  st.sw.note = c.measureText(NOTE).width;
  const na = prog('note', 0);
  if (sp === 0 && na > 0) {
    ink(c, () => {
      c.font = hand(22);
      c.beginPath();
      c.rect(240, ly + 66, (st.sw.note + 10) * na, 48);
      c.clip();
      c.fillText(NOTE, 246, ly + 100);
    }, 1);
  }
  return true;
}

// ---------------------------------------------------------------- the mission patch (512 x 512)
// satin stitches: parallel short strokes clipped to a region, alternating a lighter and a darker thread
function satin(c, path, col, angle, spacing) {
  c.save();
  path();
  c.clip();
  c.fillStyle = col;
  c.fillRect(0, 0, 512, 512);
  c.translate(256, 256);
  c.rotate(angle);
  for (let i = -380, n = 0; i < 380; i += spacing, n++) {
    c.fillStyle = n % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.16)';
    c.fillRect(i, -380, spacing * 0.45, 760);
  }
  c.restore();
}
function arcText(c, s, r, mid, size, font, dir) {
  c.save();
  c.translate(256, 256);
  c.font = '700 ' + size + 'px ' + font;
  const w = Array.from(s).map((ch) => c.measureText(ch).width + size * 0.18);
  const total = w.reduce((a, b) => a + b, 0);
  let a = mid - (dir * total) / r / 2;
  Array.from(s).forEach((ch, i) => {
    const step = w[i] / r;
    a += (dir * step) / 2;
    c.save();
    c.rotate(a);
    c.translate(0, -dir * r);
    if (dir < 0) c.rotate(Math.PI);
    c.textAlign = 'center';
    c.fillText(ch, 0, size * 0.35);
    c.restore();
    a += (dir * step) / 2;
  });
  c.restore();
}
// the three fronts as embroidered symbols: a screen, a shield, the agent's antenna
function symbol(c, kind, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = col;
  c.fillStyle = col;
  c.lineWidth = s * 0.13;
  c.lineJoin = 'round';
  c.lineCap = 'round';
  c.beginPath();
  if (kind === 'site') {
    c.rect(-s * 0.55, -s * 0.42, s * 1.1, s * 0.7);
    c.moveTo(-s * 0.25, s * 0.5);
    c.lineTo(s * 0.25, s * 0.5);
    c.moveTo(0, s * 0.28);
    c.lineTo(0, s * 0.5);
  } else if (kind === 'seg') {
    c.moveTo(0, -s * 0.55);
    c.lineTo(s * 0.48, -s * 0.36);
    c.lineTo(s * 0.44, s * 0.08);
    c.quadraticCurveTo(s * 0.3, s * 0.42, 0, s * 0.58);
    c.quadraticCurveTo(-s * 0.3, s * 0.42, -s * 0.44, s * 0.08);
    c.lineTo(-s * 0.48, -s * 0.36);
    c.closePath();
  } else {
    c.rect(-s * 0.48, -s * 0.18, s * 0.96, s * 0.66);
    c.moveTo(0, -s * 0.18);
    c.lineTo(0, -s * 0.48);
    c.moveTo(s * 0.08, -s * 0.56);
    c.arc(0, -s * 0.56, s * 0.08, 0, Math.PI * 2);
    c.moveTo(-s * 0.16 + s * 0.06, s * 0.12);
    c.arc(-s * 0.16, s * 0.12, s * 0.06, 0, Math.PI * 2);
    c.moveTo(s * 0.16 + s * 0.06, s * 0.12);
    c.arc(s * 0.16, s * 0.12, s * 0.06, 0, Math.PI * 2);
  }
  c.stroke();
  c.restore();
}
export function drawPatch(E, cv) {
  const st = cv._st || (cv._st = { key: '' });
  const sp = E.sp | 0;
  // only what the visitor chose (or lingered on): nothing about the visitor
  const picks = [];
  if (E.tyPicked >= 0) picks.push('site');
  if (E.layPicked >= 0) picks.push('seg');
  if (E.tkPicked >= 0) picks.push('ia');
  const topic = typeof E.topic === 'function' ? E.topic() : 0;
  const sym = picks.length ? picks : topic ? [['site', 'seg', 'ia'][topic - 1]] : ['site', 'seg', 'ia'];
  const font = E.font || 'sans-serif';
  const key = sp + '|' + sym.join(',') + '|' + ((typeof document !== 'undefined' && document.fonts && document.fonts.status) || '');
  if (key === st.key) return false;
  st.key = key;
  const c = cv.getContext('2d');
  c.setTransform(cv.width / 512, 0, 0, cv.width / 512, 0, 0);
  c.clearRect(0, 0, 512, 512);
  const circ = (r) => () => {
    c.beginPath();
    c.arc(256, 256, r, 0, Math.PI * 2);
  };
  // the field: a night sky; the limb and the sunrise are stitched as the mission goes on
  satin(c, circ(214), '#13203f', 0.6, 5);
  if (sp >= 1) {
    satin(c, () => {
      c.beginPath();
      c.arc(256, 640, 330, 0, Math.PI * 2);
    }, '#2b5fae', -0.2, 5);
  }
  if (sp >= 3) {
    satin(c, () => {
      c.beginPath();
      c.ellipse(372, 318, 34, 14, 0, 0, Math.PI * 2);
    }, '#f2b84b', 1.2, 4);
    c.strokeStyle = '#f7d27e';
    c.lineWidth = 5;
    [[-0.9, 60], [-0.45, 74], [0, 84], [0.45, 74], [0.9, 60]].forEach((r) => {
      c.beginPath();
      c.moveTo(372 + Math.sin(r[0]) * 40, 318 - Math.cos(r[0]) * 22);
      c.lineTo(372 + Math.sin(r[0]) * r[1], 318 - Math.cos(r[0]) * r[1] * 0.75);
      c.stroke();
    });
  }
  // the fronts the visitor picked, in white thread
  if (sp >= 2 || sym.length) {
    const n = sym.length, s = n === 1 ? 92 : n === 2 ? 72 : 60, gap = s * 1.35;
    sym.forEach((k, i) => symbol(c, k === 'ia' ? 'ia' : k, 256 + (i - (n - 1) / 2) * gap, 236, s, sp >= 2 ? '#f4f2ec' : 'rgba(244,242,236,0.55)'));
  }
  // the ring: thread band with the mission's name, and the overlocked edge
  c.save();
  c.beginPath();
  c.arc(256, 256, 252, 0, Math.PI * 2);
  c.arc(256, 256, 214, 0, Math.PI * 2, true);
  c.clip('evenodd');
  satin(c, () => {
    c.beginPath();
    c.rect(0, 0, 512, 512);
  }, '#d9d4c7', 0, 4);
  c.restore();
  c.fillStyle = '#13203f';
  arcText(c, 'MISSÃO ARCSEC', 232, 0, 30, font, 1);
  arcText(c, ['SITE', 'SEGURANÇA', 'AGENTE DE IA'][['site', 'seg', 'ia'].indexOf(sym[0])] + (sym.length > 1 ? ' +' + (sym.length - 1) : ''), 232, Math.PI, 24, font, -1);
  c.strokeStyle = '#0d1630';
  c.lineWidth = 10;
  c.beginPath();
  c.arc(256, 256, 251, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = 'rgba(255,255,255,0.25)';
  c.lineWidth = 2;
  for (let a = 0; a < Math.PI * 2; a += 0.045) {
    c.beginPath();
    c.moveTo(256 + Math.cos(a) * 246, 256 + Math.sin(a) * 246);
    c.lineTo(256 + Math.cos(a + 0.02) * 255, 256 + Math.sin(a + 0.02) * 255);
    c.stroke();
  }
  c.strokeStyle = '#0d1630';
  c.lineWidth = 3;
  c.beginPath();
  c.arc(256, 256, 214, 0, Math.PI * 2);
  c.stroke();
  return true;
}
