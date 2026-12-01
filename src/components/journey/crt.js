// Monitor CRT monocromático preso ao satélite (estação Agente de IA): a saída do agente aparece como num terminal de
// fósforo verde, digitada linha a linha, com persistência do fósforo, brilho, cintilação e a faixa de varredura.
// O motor chama crtLine() a cada passo da conversa (buildEv) e drawCRT() a cada quadro da estação.

const MAXL = 40;
const PRE = { hdr: '', boot: '', in: 'RX  ', act: '..  ', ok: 'OK  ', out: 'TX  ', next: '>>  ' };

export function crtLine(E, kind, text) {
  const C = E.crt || (E.crt = { lines: [{ s: 'ARCSEC/AGENTE  ÓRBITA 400 KM  [SIMULAÇÃO]', n: 999 }, { s: '', n: 0 }], t: 0, acc: 0 });
  const s = kind === 'hdr' ? '== ' + text.toUpperCase() + ' ==' : PRE[kind] + (kind === 'next' ? 'PRÓXIMO PASSO: ' : '') + text;
  // the same channel header twice in a row (the task restarted) is not repeated
  if (kind === 'hdr' && C.lines.some((l) => l.s === s) && C.lines[C.lines.length - 1].s.indexOf('== ') === 0) return;
  // the line still being typed is finished at once when a new one arrives
  const last = C.lines[C.lines.length - 1];
  if (last) last.n = 999;
  if (kind === 'hdr') C.lines.push({ s: '', n: 999 });
  C.lines.push({ s: s, n: 0 });
  if (C.lines.length > MAXL) C.lines.splice(0, C.lines.length - MAXL);
}

function wrap(s, cols) {
  if (s.length <= cols) return [s];
  const out = [];
  let cur = '';
  s.split(' ').forEach((w) => {
    if ((cur + (cur ? ' ' : '') + w).length > cols) {
      if (cur) out.push(cur);
      cur = '    ' + w;
    } else cur += (cur ? ' ' : '') + w;
  });
  if (cur) out.push(cur);
  return out;
}

// Returns true when it drew (at most 30 times a second), so the 3D screen uploads its texture only then.
// With reduced motion the terminal is still: whole lines, no flicker, no rolling band.
export function drawCRT(E, dt, v) {
  const cv = E.crtCv;
  // a canvas in the page (2D satellite) or an offscreen one with a fixed size (_lw x _lh), the texture of the 3D screen
  if (!cv || (!cv.isConnected && !cv._lw)) return false;
  const C = E.crt || (crtLine(E, 'hdr', 'em espera'), E.crt);
  C.t += dt;
  C.acc += dt;
  if (C.acc < 1 / 30) return false;
  const step = C.acc;
  C.acc = 0;
  const W = cv._lw || cv.clientWidth, H = cv._lh || cv.clientHeight;
  if (!W || !H) return false;
  const still = !!E.reduce;
  const D = cv._lw ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) {
    cv.width = Math.round(W * D);
    cv.height = Math.round(H * D);
  }
  const c = cv.getContext('2d');
  c.setTransform(D, 0, 0, D, 0, 0);
  // phosphor persistence: the previous frame fades instead of being cleared
  c.globalCompositeOperation = 'source-over';
  c.shadowBlur = 0;
  c.fillStyle = 'rgba(3,12,6,0.86)';
  c.fillRect(0, 0, W, H);
  // typing: the newest line comes out at ~50 characters a second
  const last = C.lines[C.lines.length - 1];
  if (last && last.n < last.s.length) last.n = still ? last.s.length : Math.min(last.s.length, last.n + step * 50);
  // (large type: a few short lines that read at a glance, as on a real terminal seen from a step away)
  // (by the smaller side: the screen can also be a wide, low ground-station terminal)
  // (a canvas in the page is read up close: ordinary terminal type, about 40 columns)
  const fs = cv._lw ? Math.max(8, Math.round(Math.min(W / 15, H / 7.5))) : Math.max(12, Math.min(17, Math.round(W / 34))), lh = Math.round(fs * 1.3), pad = Math.round(fs * 0.8);
  const cols = Math.max(12, Math.floor((W - 2 * pad) / (fs * 0.6)));
  const rows = [];
  C.lines.forEach((l, i) => {
    const vis = l.s.slice(0, Math.floor(l.n));
    const w = wrap(vis, cols);
    w.forEach((r, j) => rows.push({ s: r, last: i === C.lines.length - 1 && j === w.length - 1 }));
  });
  const fit = Math.max(1, Math.floor((H - 2 * pad) / lh));
  const show = rows.slice(-fit);
  const flick = still ? 1 : 0.9 + 0.1 * Math.random();
  c.font = fs + 'px ui-monospace, "Cascadia Mono", Consolas, "Courier New", monospace';
  c.textBaseline = 'top';
  c.fillStyle = 'rgba(150,255,170,' + (0.92 * flick * v).toFixed(3) + ')';
  c.shadowColor = 'rgba(70,255,120,0.85)';
  c.shadowBlur = fs * 0.7;
  show.forEach((r, i) => {
    const y = pad + i * lh;
    c.fillText(r.s, pad, y);
    if (r.last && (still || Math.floor(C.t * 2.2) % 2 === 0)) c.fillRect(pad + c.measureText(r.s).width + 2, y + 1, fs * 0.55, fs * 0.95);
  });
  // the refresh band rolling down the tube
  c.shadowBlur = 0;
  if (still) return true;
  const by = ((C.t * 0.35) % 1.3 - 0.15) * H, g = c.createLinearGradient(0, by - H * 0.12, 0, by + H * 0.12);
  g.addColorStop(0, 'rgba(120,255,150,0)');
  g.addColorStop(0.5, 'rgba(120,255,150,0.05)');
  g.addColorStop(1, 'rgba(120,255,150,0)');
  c.fillStyle = g;
  c.fillRect(0, by - H * 0.12, W, H * 0.24);
  return true;
}
