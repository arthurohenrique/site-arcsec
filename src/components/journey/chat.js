// Tela do celular do balão (estação Agente de IA): a conversa do agente num app de mensagens. O cliente escreve, o
// agente consulta os sistemas (um aviso com o andamento, que vira um visto quando termina), responde (depois de
// "digitando…") e deixa agendado o próximo passo. O motor chama chatReset() a cada conversa, chatLine() a cada passo
// dela (buildEv, no mesmo tempo do card e do terminal) e drawChat() a cada quadro em que a tela aparece; ela redesenha
// a no máximo 30 quadros por segundo. As conversas são exemplos: o cabeçalho leva o rótulo "simulação".
import { rr, ico, statusBar, homeBar } from './screen';

const LW = 390, LH = 844;
// the app's header under the status bar, the box to write in at the foot (above the home bar)
// (type larger than a real app's: the phone is seen at about half its size, hanging from the balloon)
const HT = 50, HH = 74, FT = 92;
const NAVY = '#0b0f21', BLUE = '#2f5bd3', INK = '#16181d', MUTE = '#6a7487';
const cl = (v) => Math.max(0, Math.min(1, v));
const eo = (t) => 1 - Math.pow(1 - cl(t), 3);

// a new conversation, on its channel ("WhatsApp · 23h40", "Chat do site"...)
export function chatReset(E, chn) {
  // (the clock goes on: the items' entrances are timed by it)
  E.chat = { chn: chn || '', items: [], t: E.chat ? E.chat.t : 0, acc: 1, sc: 0 };
}

// kind: in (the customer writes), act (the agent starts on a system), ok (it finished: the same notice, done), typ (the
// agent is typing), out (its answer), next (the next step it left scheduled)
export function chatLine(E, kind, text) {
  const C = E.chat || (chatReset(E, ''), E.chat);
  const at = C.t, its = C.items;
  if (kind === 'ok' || kind === 'out') {
    for (let i = its.length - 1; i >= 0; i--) {
      const it = its[i];
      if (kind === 'ok' && it.k === 't' && !it.ok) {
        it.s = text;
        it.ok = true;
        return;
      }
      if (kind === 'out' && it.k === 'a' && it.typ) {
        it.s = text;
        it.typ = false;
        it.at2 = at;
        return;
      }
    }
    if (kind === 'ok') return;
  }
  its.push({ k: { in: 'u', act: 't', typ: 'a', out: 'a', next: 'n' }[kind], s: text || '', typ: kind === 'typ', ok: false, at: at });
  if (its.length > 14) its.splice(0, its.length - 14);
}

function wrap(c, s, maxW) {
  const out = [];
  let cur = '';
  s.split(' ').forEach((w) => {
    const t = cur ? cur + ' ' + w : w;
    if (cur && c.measureText(t).width > maxW) {
      out.push(cur);
      cur = w;
    } else cur = t;
  });
  if (cur) out.push(cur);
  return out;
}

// the agent's avatar: a small robot, as on the station's badge
function robot(c, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = col;
  c.fillStyle = col;
  c.lineWidth = s * 0.09;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  rr(c, -s * 0.38, -s * 0.12, s * 0.76, s * 0.5, s * 0.13);
  c.stroke();
  c.beginPath();
  c.moveTo(0, -s * 0.12);
  c.lineTo(0, -s * 0.3);
  c.stroke();
  c.beginPath();
  c.arc(0, -s * 0.36, s * 0.05, 0, Math.PI * 2);
  c.arc(-s * 0.13, s * 0.13, s * 0.05, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.arc(s * 0.13, s * 0.13, s * 0.05, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

// Each item's box in the thread (x, width, height, its lines), measured once per text and font
function measure(c, it, font) {
  const key = it.k + '|' + (it.typ ? '…' : it.s) + '|' + (it.ok ? 1 : 0) + '|' + font;
  if (it.box && it.box.key === key) return it.box;
  let b;
  if (it.k === 'u' || it.k === 'a') {
    if (it.typ) b = { w: 78, h: 50, lines: [] };
    else {
      c.font = (it.k === 'a' ? 500 : 400) + ' 20px ' + font;
      const lines = wrap(c, it.s, 272);
      const w = Math.max.apply(null, lines.map((l) => c.measureText(l).width));
      b = { w: Math.ceil(w) + 34, h: lines.length * 27 + 24, lines: lines };
    }
    b.x = it.k === 'u' ? 12 : LW - 12 - b.w;
  } else if (it.k === 't') {
    c.font = '500 16px ' + font;
    const lines = wrap(c, it.s, 296);
    const w = Math.max.apply(null, lines.map((l) => c.measureText(l).width));
    b = { w: Math.ceil(w) + 56, h: lines.length * 22 + 18, lines: lines };
    b.x = (LW - b.w) / 2;
  } else {
    c.font = '600 18px ' + font;
    const lines = wrap(c, it.s, 330);
    b = { w: LW - 24, h: lines.length * 25 + 50, lines: lines, x: 12 };
  }
  b.key = key;
  it.box = b;
  return b;
}

// Returns true when it drew (at most 30 times a second), so the phone uploads its texture only then.
export function drawChat(E, cv, dt) {
  const C = E.chat || (chatReset(E, ''), E.chat);
  C.t += dt;
  C.acc += dt;
  // (at most E.scrHz a second: 30, fewer on weaker machines; quality.js)
  if (C.acc < 1 / (E.scrHz || 30)) return false;
  const step = C.acc;
  C.acc = 0;
  const still = !!E.reduce, font = E.font || 'sans-serif', t = C.t;
  const c = cv.getContext('2d'), k = cv.width / LW;
  c.setTransform(k, 0, 0, k, 0, 0);
  c.textAlign = 'left';
  c.textBaseline = 'alphabetic';
  c.fillStyle = '#eef1f6';
  c.fillRect(0, 0, LW, LH);

  // the thread: the newest at the bottom; when it no longer fits it scrolls up, smoothly
  const y0 = HT + HH + 14, y1 = LH - FT - 10, gap = 12;
  const its = C.items;
  const boxes = its.map((it) => measure(c, it, font));
  let total = 38;
  boxes.forEach((b) => { total += b.h + gap; });
  const tgt = Math.max(0, total - (y1 - y0));
  C.sc = still ? tgt : C.sc + (tgt - C.sc) * Math.min(1, step * 7);
  c.save();
  c.beginPath();
  c.rect(0, HT + HH, LW, y1 - (HT + HH) + 10);
  c.clip();
  let y = y0 - C.sc;
  // the day, at the top of the thread
  c.font = '600 13px ' + font;
  const dw = c.measureText('HOJE').width + 26;
  c.fillStyle = 'rgba(19,41,75,0.08)';
  rr(c, (LW - dw) / 2, y, dw, 26, 13);
  c.fill();
  c.fillStyle = MUTE;
  c.textAlign = 'center';
  c.fillText('HOJE', LW / 2, y + 18);
  c.textAlign = 'left';
  y += 38;
  its.forEach((it, i) => {
    const b = boxes[i];
    const a = still ? 1 : eo((t - it.at) / 0.35);
    const yy = y + (1 - a) * 12;
    y += b.h + gap;
    if (yy > LH || yy + b.h < 0) return;
    c.globalAlpha = a;
    if (it.k === 'u' || it.k === 'a') {
      const me = it.k === 'a';
      c.fillStyle = me ? BLUE : '#ffffff';
      if (!me) {
        c.shadowColor = 'rgba(15,26,46,0.08)';
        c.shadowBlur = 4;
        c.shadowOffsetY = 1;
      }
      rr(c, b.x, yy, b.w, b.h, 22);
      c.fill();
      c.shadowColor = 'transparent';
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      // the corner the bubble comes from
      c.fillRect(me ? b.x + b.w - 16 : b.x, yy + b.h - 16, 16, 16);
      if (it.typ) {
        [0, 1, 2].forEach((d) => {
          const p = still ? 0.6 : 0.35 + 0.65 * Math.max(0, Math.sin(t * 7 - d * 0.9));
          c.fillStyle = 'rgba(255,255,255,' + p.toFixed(3) + ')';
          c.beginPath();
          c.arc(b.x + 23 + d * 16, yy + 25 - (still ? 0 : Math.max(0, Math.sin(t * 7 - d * 0.9)) * 3.5), 5, 0, Math.PI * 2);
          c.fill();
        });
      } else {
        // (the answer that follows the typing dots comes in with a short fade of its own)
        if (me && it.at2 != null && !still) c.globalAlpha = a * eo((t - it.at2) / 0.3);
        c.fillStyle = me ? '#ffffff' : INK;
        c.font = (me ? 500 : 400) + ' 20px ' + font;
        b.lines.forEach((l, j) => c.fillText(l, b.x + 17, yy + 32 + j * 27));
      }
    } else if (it.k === 't') {
      c.fillStyle = it.ok ? 'rgba(26,157,92,0.1)' : 'rgba(19,41,75,0.07)';
      rr(c, b.x, yy, b.w, b.h, b.h / 2 > 20 ? 18 : b.h / 2);
      c.fill();
      const ix = b.x + 24, iy = yy + b.h / 2;
      if (it.ok) {
        c.fillStyle = '#1a9d5c';
        c.beginPath();
        c.arc(ix, iy, 10, 0, Math.PI * 2);
        c.fill();
        ico(c, 'check', ix, iy, 14, '#ffffff');
      } else {
        // the agent at work: a ring turning
        c.strokeStyle = 'rgba(19,41,75,0.18)';
        c.lineWidth = 2.5;
        c.beginPath();
        c.arc(ix, iy, 8, 0, Math.PI * 2);
        c.stroke();
        c.strokeStyle = BLUE;
        c.beginPath();
        const r0 = still ? 0 : t * 6;
        c.arc(ix, iy, 8, r0, r0 + Math.PI * 0.6);
        c.stroke();
      }
      c.fillStyle = it.ok ? '#17663f' : '#3d4657';
      c.font = '500 16px ' + font;
      b.lines.forEach((l, j) => c.fillText(l, b.x + 42, yy + 25 + j * 22));
    } else {
      c.fillStyle = '#ffffff';
      rr(c, b.x, yy, b.w, b.h, 14);
      c.fill();
      c.strokeStyle = 'rgba(47,91,211,0.45)';
      c.lineWidth = 1.6;
      c.setLineDash([6, 5]);
      rr(c, b.x + 0.8, yy + 0.8, b.w - 1.6, b.h - 1.6, 14);
      c.stroke();
      c.setLineDash([]);
      c.font = '700 12px ' + font;
      if ('letterSpacing' in c) c.letterSpacing = '1.6px';
      c.fillStyle = BLUE;
      c.fillText('PRÓXIMO PASSO', b.x + 16, yy + 24);
      if ('letterSpacing' in c) c.letterSpacing = '0px';
      c.fillStyle = INK;
      c.font = '600 18px ' + font;
      b.lines.forEach((l, j) => c.fillText(l, b.x + 16, yy + 50 + j * 25));
    }
    c.globalAlpha = 1;
  });
  c.restore();

  // the app's header: the agent, online, on this conversation's channel, and the "simulação" label
  statusBar(c, font, NAVY, '#ffffff');
  c.textAlign = 'left';
  c.fillStyle = NAVY;
  c.fillRect(0, HT, LW, HH);
  c.strokeStyle = 'rgba(255,255,255,0.8)';
  c.lineWidth = 2.4;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(24, HT + 28);
  c.lineTo(16, HT + 37);
  c.lineTo(24, HT + 46);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.1)';
  c.beginPath();
  c.arc(56, HT + 37, 22, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,0.22)';
  c.lineWidth = 1;
  c.stroke();
  robot(c, 56, HT + 36, 27, '#ffffff');
  c.fillStyle = '#3ad07a';
  c.beginPath();
  c.arc(72, HT + 53, 6, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = NAVY;
  c.lineWidth = 2;
  c.stroke();
  // the "simulação" label first: the name and the status take what it leaves
  c.font = '700 10px ' + font;
  if ('letterSpacing' in c) c.letterSpacing = '1px';
  const tw = c.measureText('SIMULAÇÃO').width + 18;
  c.strokeStyle = 'rgba(255,255,255,0.3)';
  c.lineWidth = 1;
  rr(c, LW - 12 - tw, HT + 26, tw, 22, 11);
  c.stroke();
  c.fillStyle = 'rgba(255,255,255,0.78)';
  c.fillText('SIMULAÇÃO', LW - 12 - tw + 9.5, HT + 41);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  const nx = 88, nw = LW - 12 - tw - 10 - nx;
  c.fillStyle = '#ffffff';
  c.font = '600 20px ' + font;
  c.fillText('Agente ARCSEC', nx, HT + 33);
  c.fillStyle = 'rgba(255,255,255,0.66)';
  c.font = '400 15px ' + font;
  const busy = its.some((it) => (it.k === 't' && !it.ok) || (it.k === 'a' && it.typ));
  // the conversation's channel (the green dot says it is online), "digitando…" in its place while the agent works; cut
  // with an ellipsis if it does not fit
  let sub = busy ? 'digitando…' : C.chn || 'online';
  if (c.measureText(sub).width > nw) {
    while (sub.length > 1 && c.measureText(sub + '…').width > nw) sub = sub.slice(0, -1);
    sub = sub.replace(/[\s·]+$/, '') + '…';
  }
  c.fillText(sub, nx, HT + 56);

  // the foot: the box to write in and the send button
  c.fillStyle = '#ffffff';
  c.fillRect(0, LH - FT, LW, FT);
  c.fillStyle = 'rgba(15,26,46,0.08)';
  c.fillRect(0, LH - FT, LW, 1);
  c.fillStyle = '#eef1f6';
  rr(c, 12, LH - FT + 10, 306, 48, 24);
  c.fill();
  c.fillStyle = '#9aa3b2';
  c.font = '400 18px ' + font;
  c.fillText('Mensagem', 32, LH - FT + 40);
  c.fillStyle = BLUE;
  c.beginPath();
  c.arc(LW - 36, LH - FT + 34, 24, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.moveTo(LW - 47, LH - FT + 24);
  c.lineTo(LW - 23, LH - FT + 34);
  c.lineTo(LW - 47, LH - FT + 44);
  c.lineTo(LW - 42, LH - FT + 34);
  c.closePath();
  c.fill();
  homeBar(c, 'rgba(17,17,17,0.85)');
  return true;
}
