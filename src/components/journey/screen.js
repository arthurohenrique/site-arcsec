// Tela viva da estação Site: o site do tipo em foco desenhado num canvas como uma página de verdade. Ela carrega em
// etapas (o layout primeiro, depois textos e fotos), rola até o botão principal, recebe um clique (ou um toque) e mostra
// a resposta. Serve ao monitor do satélite (modo 'd': o layout de computador numa janela de navegador, com a barra de
// endereço). O modo 'm' (retrato, com barra de status e de endereço) era do celular do balão, que hoje mostra o agente
// de IA (chat.js), e o 'c' do antigo card da estação: ficam prontos, mas hoje ninguém os chama. As empresas são as
// mesmas dos depoimentos de exemplo; textos, preços e números são fictícios, e a barra de endereço leva o rótulo
// "simulação". As "fotos" são ilustrações desenhadas aqui (sem asset).
// O motor chama drawScreen() a cada quadro em que a tela aparece; ela redesenha a no máximo 30 quadros por segundo.

const cl = (v) => Math.max(0, Math.min(1, v));
const sm = (t) => { t = cl(t); return t * t * (3 - 2 * t); };
const eo = (t) => 1 - Math.pow(1 - cl(t), 3);

// endereço e resposta ao toque de cada tipo (mesma ordem de engine.js: TY)
export const SITES = [
  { dom: 'duartelins.com.br', res: 'Abrindo o WhatsApp…' },
  { dom: 'casabravacafes.com.br', res: 'Adicionado ao carrinho' },
  { dom: 'portal.nortex.com.br', res: 'Pedido #4822 criado' },
  { dom: 'colegiohorizonte.com.br', res: 'Visita solicitada' }
];

export function rr(c, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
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

// A page is drawn once per (type, layout, resolution) into a tall canvas; `blocks` are the boxes the loading skeleton
// covers (one per line of text, image and button), `cta` the main button.
function painter(c, font, blocks) {
  const F = (s, w) => (w || 400) + ' ' + s + 'px ' + font;
  const ls = (v) => { if ('letterSpacing' in c) c.letterSpacing = (v || 0) + 'px'; };
  const P = {
    c: c,
    rect(x, y, w, h, r, fill, sk) {
      c.fillStyle = fill;
      rr(c, x, y, w, h, r);
      c.fill();
      if (sk) blocks.push({ x: x, y: y, w: w, h: h, r: Math.min(r, 10) });
    },
    line(x, y, w, h, r, col) {
      c.strokeStyle = col;
      c.lineWidth = 1;
      rr(c, x + 0.5, y + 0.5, w - 1, h - 1, r);
      c.stroke();
    },
    // text from its top edge y; returns the bottom
    text(s, x, y, size, wt, col, maxW, o) {
      o = o || {};
      c.font = F(size, wt);
      ls(o.ls);
      c.fillStyle = col;
      c.textAlign = o.align || 'left';
      c.textBaseline = 'alphabetic';
      const lines = maxW ? wrap(c, s, maxW) : [s];
      const lh = o.lh || Math.round(size * 1.3);
      lines.forEach((l, i) => {
        c.fillText(l, x, y + size * 0.93 + i * lh);
        if (o.sk === false) return;
        const w = c.measureText(l).width;
        const bx = o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x;
        blocks.push({ x: bx, y: y + i * lh + size * 0.12, w: w, h: size * 0.9, r: 3 });
      });
      ls(0);
      return y + (lines.length - 1) * lh + size * 1.2;
    },
    width(s, size, wt) {
      c.font = F(size, wt);
      return c.measureText(s).width;
    },
    btn(x, y, w, h, label, bg, fg, size, r, stroke) {
      c.fillStyle = bg;
      rr(c, x, y, w, h, r);
      c.fill();
      if (stroke) P.line(x, y, w, h, r, stroke);
      P.text(label, x + w / 2, y + (h - size * 1.2) / 2 + size * 0.06, size, 600, fg, 0, { align: 'center', sk: false });
      blocks.push({ x: x, y: y, w: w, h: h, r: Math.min(r, 10) });
      return { x: x, y: y, w: w, h: h, r: r };
    },
    photo(x, y, w, h, r, kind, v) {
      c.save();
      rr(c, x, y, w, h, r);
      c.clip();
      c.translate(x, y);
      PHOTO[kind](c, w, h, v);
      c.restore();
      blocks.push({ x: x, y: y, w: w, h: h, r: r, img: true });
    }
  };
  return P;
}

// ---------------------------------------------------------------- illustrations standing in for photos
const lin = (c, x0, y0, x1, y1, stops) => {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s) => g.addColorStop(s[0], s[1]));
  return g;
};
const PHOTO = {
  // a modernist house: a cantilevered upper volume over a glazed ground floor, dusk (v=0) or day (v=1, 2)
  arch(c, w, h, v) {
    const dusk = v === 0;
    c.fillStyle = lin(c, 0, 0, 0, h, dusk ? [[0, '#5f7fa6'], [0.5, '#d9b994'], [0.72, '#f1d6b3']] : [[0, '#6fa4d6'], [0.75, '#d6e7f3']]);
    c.fillRect(0, 0, w, h);
    if (dusk) {
      const g = c.createRadialGradient(w * 0.82, h * 0.6, 0, w * 0.82, h * 0.6, w * 0.5);
      g.addColorStop(0, 'rgba(255,214,160,0.75)');
      g.addColorStop(1, 'rgba(255,214,160,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
    }
    c.fillStyle = dusk ? '#6d7288' : '#8ea39f';
    c.beginPath();
    c.moveTo(0, h * 0.68);
    c.quadraticCurveTo(w * 0.25, h * 0.58, w * 0.5, h * 0.65);
    c.quadraticCurveTo(w * 0.75, h * 0.7, w, h * 0.6);
    c.lineTo(w, h);
    c.lineTo(0, h);
    c.fill();
    const gy = h * 0.8;
    c.fillStyle = lin(c, 0, gy, 0, h, [[0, dusk ? '#47533a' : '#5d7446'], [1, '#2b3424']]);
    c.fillRect(0, gy, w, h - gy);
    const o = v === 2 ? -w * 0.08 : 0;
    // ground floor
    const lx = w * 0.14 + o, lw = w * 0.58, ly = h * 0.53;
    c.fillStyle = '#ebe7df';
    c.fillRect(lx, ly, lw, gy - ly);
    c.fillStyle = 'rgba(0,0,0,0.13)';
    c.fillRect(lx + lw * 0.84, ly, lw * 0.16, gy - ly);
    const gx = lx + lw * 0.08, gw = lw * 0.62, gyy = ly + (gy - ly) * 0.2, gh = (gy - ly) * 0.72;
    c.fillStyle = dusk ? lin(c, 0, gyy, 0, gyy + gh, [[0, '#f7d397'], [1, '#b16f37']]) : lin(c, 0, gyy, 0, gyy + gh, [[0, '#2c3a47'], [0.5, '#4f677b'], [1, '#23303b']]);
    c.fillRect(gx, gyy, gw, gh);
    c.fillStyle = 'rgba(30,28,26,0.85)';
    for (let i = 1; i < 4; i++) c.fillRect(gx + (gw * i) / 4, gyy, Math.max(1, w * 0.004), gh);
    // upper volume, cantilevered to the right
    const ux = w * 0.32 + o, uw = w * 0.6, uy = h * 0.34, uh = h * 0.17;
    c.fillStyle = 'rgba(0,0,0,0.32)';
    c.fillRect(ux, uy + uh, uw, h * 0.025);
    c.fillStyle = '#f4f1ec';
    c.fillRect(ux, uy, uw, uh);
    c.fillStyle = 'rgba(0,0,0,0.1)';
    c.fillRect(ux + uw * 0.9, uy, uw * 0.1, uh);
    c.fillStyle = lin(c, ux, uy, ux + uw, uy + uh, dusk ? [[0, '#2a3340'], [0.6, '#4a5563'], [1, '#e9b77a']] : [[0, '#25313c'], [0.5, '#6f8ba1'], [1, '#2a3642']]);
    c.fillRect(ux + uw * 0.06, uy + uh * 0.26, uw * 0.8, uh * 0.48);
    // trees
    [[0.07, 0.62, 0.11], [0.13, 0.67, 0.08], [0.95, 0.66, 0.09]].forEach((t, i) => {
      c.fillStyle = '#3b2d22';
      c.fillRect(w * t[0] - w * 0.004, h * t[1], w * 0.008, gy - h * t[1]);
      c.fillStyle = i % 2 ? '#3f5f39' : '#2f4b2c';
      c.beginPath();
      c.arc(w * t[0], h * t[1], h * t[2], 0, Math.PI * 2);
      c.fill();
    });
    c.fillStyle = dusk ? '#9fc6d3' : '#86c9dc';
    c.fillRect(w * 0.5 + o, gy + h * 0.045, w * 0.36, h * 0.045);
  },
  // a cup of coffee seen from above on a dark table, beans around it
  cup(c, w, h) {
    c.fillStyle = lin(c, 0, 0, w, h, [[0, '#4a3628'], [1, '#1d1510']]);
    c.fillRect(0, 0, w, h);
    const cx = w * 0.6, cy = h * 0.52, R = Math.min(w, h) * 0.34;
    c.fillStyle = 'rgba(0,0,0,0.35)';
    c.beginPath();
    c.ellipse(cx + R * 0.12, cy + R * 0.14, R * 1.32, R * 1.3, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = lin(c, cx - R, cy - R, cx + R, cy + R, [[0, '#ffffff'], [1, '#d9d4cc']]);
    c.beginPath();
    c.arc(cx, cy, R * 1.25, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f4f1ec';
    c.beginPath();
    c.arc(cx, cy, R * 0.86, 0, Math.PI * 2);
    c.fill();
    const g = c.createRadialGradient(cx - R * 0.15, cy - R * 0.15, 0, cx, cy, R * 0.72);
    g.addColorStop(0, '#c58a52');
    g.addColorStop(0.55, '#8a5530');
    g.addColorStop(1, '#4a2a15');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, R * 0.72, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = '#f4f1ec';
    c.fillRect(cx + R * 0.82, cy - R * 0.12, R * 0.55, R * 0.24);
    const bean = (x, y, a, s) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.fillStyle = '#3a2213';
      c.beginPath();
      c.ellipse(0, 0, s, s * 0.68, 0, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = '#1a0e07';
      c.lineWidth = Math.max(1, s * 0.14);
      c.beginPath();
      c.moveTo(-s * 0.8, 0);
      c.quadraticCurveTo(0, s * 0.25, s * 0.8, 0);
      c.stroke();
      c.restore();
    };
    const s = R * 0.11;
    [[0.12, 0.2, 0.4], [0.2, 0.3, 1.7], [0.08, 0.72, 2.6], [0.22, 0.82, 0.9], [0.3, 0.12, 2.2], [0.93, 0.15, 1.1], [0.16, 0.5, 0.2]].forEach((b) => bean(w * b[0], h * b[1], b[2], s));
  },
  // a kraft coffee bag with a coloured label
  bag(c, w, h, col) {
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#f1e9de'], [1, '#e0d2bf']]);
    c.fillRect(0, 0, w, h);
    const bw = w * 0.5, bh = h * 0.68, bx = (w - bw) / 2, by = h * 0.14;
    c.fillStyle = 'rgba(60,40,20,0.18)';
    c.beginPath();
    c.ellipse(w / 2, by + bh, bw * 0.62, h * 0.04, 0, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = lin(c, bx, 0, bx + bw, 0, [[0, '#a98257'], [0.35, '#c7a072'], [1, '#97704a']]);
    rr(c, bx, by, bw, bh, w * 0.03);
    c.fill();
    c.fillStyle = 'rgba(70,45,25,0.35)';
    c.fillRect(bx, by, bw, bh * 0.1);
    c.fillStyle = '#f8f3ea';
    c.fillRect(bx + bw * 0.12, by + bh * 0.34, bw * 0.76, bh * 0.4);
    c.fillStyle = col;
    c.fillRect(bx + bw * 0.12, by + bh * 0.34, bw * 0.76, bh * 0.09);
    c.fillStyle = '#2a1d14';
    c.fillRect(bx + bw * 0.24, by + bh * 0.52, bw * 0.52, Math.max(1.5, bh * 0.035));
    c.fillRect(bx + bw * 0.32, by + bh * 0.6, bw * 0.36, Math.max(1, bh * 0.022));
  },
  // a low school building on a clear morning
  school(c, w, h) {
    c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#7fb8e6'], [0.7, '#dcedf8']]);
    c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(w * 0.15, h * 0.15, 0, w * 0.15, h * 0.15, w * 0.35);
    g.addColorStop(0, 'rgba(255,246,214,0.95)');
    g.addColorStop(1, 'rgba(255,246,214,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    const gy = h * 0.8;
    c.fillStyle = '#7da35f';
    c.fillRect(0, gy, w, h - gy);
    c.fillStyle = '#d9cdb7';
    c.fillRect(0, gy + h * 0.06, w, h * 0.05);
    const bx = w * 0.08, bw = w * 0.84, by = h * 0.36;
    c.fillStyle = '#f3efe6';
    c.fillRect(bx, by, bw, gy - by);
    c.fillStyle = '#13294b';
    c.fillRect(bx, by, bw, (gy - by) * 0.1);
    c.fillStyle = 'rgba(0,0,0,0.08)';
    c.fillRect(bx, by + (gy - by) * 0.1, bw, (gy - by) * 0.06);
    const cols = 9, rows = 2;
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        if (r === 1 && (k === 4)) continue;
        const wx = bx + bw * (0.04 + (k * 0.92) / cols), wy = by + (gy - by) * (0.24 + r * 0.36);
        c.fillStyle = lin(c, 0, wy, 0, wy + (gy - by) * 0.22, [[0, '#4d6a85'], [1, '#8fb2cc']]);
        c.fillRect(wx, wy, (bw * 0.92) / cols - bw * 0.025, (gy - by) * 0.22);
      }
    }
    const ex = bx + bw * (0.04 + (4 * 0.92) / cols);
    c.fillStyle = '#f2a541';
    c.fillRect(ex - bw * 0.01, by + (gy - by) * 0.52, (bw * 0.92) / cols + bw * 0.005, (gy - by) * 0.06);
    c.fillStyle = '#2b3b4d';
    c.fillRect(ex, by + (gy - by) * 0.58, (bw * 0.92) / cols - bw * 0.025, (gy - by) * 0.42);
    [[0.04, 0.6, 0.1], [0.96, 0.58, 0.12], [0.88, 0.66, 0.08]].forEach((t) => {
      c.fillStyle = '#4a3a2a';
      c.fillRect(w * t[0] - 1.5, h * t[1], 3, gy - h * t[1]);
      c.fillStyle = '#4e7a3c';
      c.beginPath();
      c.arc(w * t[0], h * t[1], h * t[2], 0, Math.PI * 2);
      c.fill();
    });
  }
};

// ---------------------------------------------------------------- small icons
export function ico(c, kind, x, y, s, col) {
  c.save();
  c.translate(x, y);
  c.strokeStyle = col;
  c.fillStyle = col;
  c.lineWidth = s * 0.09;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.beginPath();
  if (kind === 'menu') {
    [-0.28, 0, 0.28].forEach((d) => { c.moveTo(-s * 0.4, s * d); c.lineTo(s * 0.4, s * d); });
    c.stroke();
  } else if (kind === 'search') {
    c.arc(-s * 0.08, -s * 0.08, s * 0.28, 0, Math.PI * 2);
    c.moveTo(s * 0.13, s * 0.13);
    c.lineTo(s * 0.38, s * 0.38);
    c.stroke();
  } else if (kind === 'cart') {
    c.moveTo(-s * 0.45, -s * 0.35);
    c.lineTo(-s * 0.3, -s * 0.35);
    c.lineTo(-s * 0.15, s * 0.18);
    c.lineTo(s * 0.32, s * 0.18);
    c.lineTo(s * 0.42, -s * 0.18);
    c.lineTo(-s * 0.24, -s * 0.18);
    c.stroke();
    c.beginPath();
    c.arc(-s * 0.1, s * 0.36, s * 0.06, 0, Math.PI * 2);
    c.arc(s * 0.26, s * 0.36, s * 0.06, 0, Math.PI * 2);
    c.fill();
  } else if (kind === 'lock') {
    c.lineWidth = s * 0.12;
    c.arc(0, -s * 0.12, s * 0.2, Math.PI, 0);
    c.stroke();
    rr(c, -s * 0.3, -s * 0.12, s * 0.6, s * 0.46, s * 0.08);
    c.fill();
  } else if (kind === 'check') {
    c.lineWidth = s * 0.14;
    c.moveTo(-s * 0.3, 0);
    c.lineTo(-s * 0.08, s * 0.22);
    c.lineTo(s * 0.32, -s * 0.22);
    c.stroke();
  } else if (kind === 'chev') {
    c.moveTo(-s * 0.22, -s * 0.1);
    c.lineTo(0, s * 0.12);
    c.lineTo(s * 0.22, -s * 0.1);
    c.stroke();
  } else if (kind === 'wa') {
    // a speech bubble with a handset, as on the WhatsApp button
    c.lineWidth = s * 0.08;
    c.arc(0, 0, s * 0.36, Math.PI * 0.78, Math.PI * 2.62);
    c.lineTo(-s * 0.38, s * 0.38);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.lineWidth = s * 0.11;
    c.arc(0, 0, s * 0.16, Math.PI * 0.6, Math.PI * 1.45);
    c.stroke();
  }
  c.restore();
}

// ---------------------------------------------------------------- the four pages
// Logical widths: 390 (phone) and 1100 (desktop). Each returns { h, bg, cta, fixed? } and paints through P.
const PAGES = [
  // 0 · Institucional: Duarte & Lins Arquitetura
  (P, m, VH) => {
    const W = m ? 390 : 1100, ink = '#16181d', mute = '#6b717c', acc = '#b4532a';
    P.rect(0, 0, W, 4000, 0, '#ffffff');
    const px = m ? 20 : 64;
    P.text('DUARTE & LINS', px, m ? 18 : 22, m ? 15 : 17, 600, ink, 0, { ls: 2.2 });
    P.text('ARQUITETURA', px, m ? 38 : 45, m ? 8.5 : 9.5, 500, '#8a8f99', 0, { ls: 2.6 });
    let cta = null;
    if (m) {
      P.c.save();
      ico(P.c, 'menu', 352, 32, 22, ink);
      P.c.restore();
    } else {
      ['Projetos', 'Escritório', 'Processo', 'Contato'].forEach((s, i) => P.text(s, 520 + i * 100, 30, 14, 500, '#3a3f48'));
      P.btn(910, 20, 126, 40, 'Fale conosco', ink, '#fff', 13, 8);
    }
    const hy = m ? 64 : 76, hh = m ? 380 : 470;
    P.photo(0, hy, W, hh, 0, 'arch', 0);
    const g = m ? P.c.createLinearGradient(0, hy + hh * 0.3, 0, hy + hh) : P.c.createLinearGradient(0, 0, W * 0.65, 0);
    g.addColorStop(0, m ? 'rgba(10,12,16,0)' : 'rgba(10,12,16,0.66)');
    g.addColorStop(1, m ? 'rgba(10,12,16,0.66)' : 'rgba(10,12,16,0)');
    P.c.fillStyle = g;
    P.c.fillRect(0, hy, W, hh);
    let y = m ? hy + hh - 168 : hy + 120;
    y = P.text('Casas que abrem para a luz.', px, y, m ? 31 : 54, 600, '#fff', m ? 330 : 520, { lh: m ? 36 : 60 });
    y = P.text('Arquitetura residencial em Goiânia e região, do primeiro traço à entrega das chaves.', px, y + (m ? 10 : 16), m ? 13.5 : 16, 400, 'rgba(255,255,255,0.88)', m ? 340 : 440);
    if (!m) {
      P.btn(px, y + 28, 180, 50, 'Pedir orçamento', acc, '#fff', 15, 10);
      P.btn(px + 196, y + 28, 160, 50, 'Ver projetos', 'rgba(255,255,255,0.12)', '#fff', 15, 10, 'rgba(255,255,255,0.5)');
    }
    y = hy + hh + (m ? 20 : 56);
    if (m) {
      P.btn(px, y, 170, 46, 'Pedir orçamento', acc, '#fff', 14, 10);
      P.btn(px + 180, y, 170, 46, 'Ver projetos', '#fff', ink, 14, 10, '#d5d8de');
      y += 46 + 36;
    }
    P.text('Projetos recentes', px, y, m ? 20 : 28, 600, ink);
    P.text('ver todos', W - px, y + (m ? 5 : 10), 13, 500, acc, 0, { align: 'right' });
    y += m ? 42 : 60;
    const PR = [['Casa Serra Dourada', 'Goiânia · 420 m²', 1], ['Residência Lago Sul', 'Brasília · 610 m²', 2], ['Casa do Cerrado', 'Pirenópolis · 280 m²', 0]];
    if (m) {
      PR.slice(0, 2).forEach((p) => {
        P.photo(px, y, 350, 210, 12, 'arch', p[2]);
        y = P.text(p[0], px, y + 222, 15, 600, ink);
        y = P.text(p[1], px, y + 2, 12.5, 400, mute) + 24;
      });
    } else {
      const cw = (W - 2 * px - 2 * 24) / 3;
      PR.forEach((p, i) => {
        const x = px + i * (cw + 24);
        P.photo(x, y, cw, 220, 12, 'arch', p[2]);
        const b = P.text(p[0], x, y + 236, 16, 600, ink);
        P.text(p[1], x, b + 2, 13, 400, mute);
      });
      y += 320;
    }
    y = P.text('Como trabalhamos', px, y + 10, m ? 20 : 28, 600, ink) + (m ? 18 : 28);
    const ST = [['Conversa e briefing', 'Entendemos a rotina da família e o terreno.'], ['Projeto e 3D', 'Você vê a casa pronta antes da obra.'], ['Obra acompanhada', 'Visitas semanais até a entrega das chaves.']];
    ST.forEach((s, i) => {
      const x = m ? px : px + i * ((W - 2 * px) / 3), yy = m ? y : y;
      P.rect(x, yy, 34, 34, 17, '#f4ece6');
      P.text('0' + (i + 1), x + 17, yy + 10, 12, 600, acc, 0, { align: 'center', sk: false });
      const b = P.text(s[0], x + 48, yy + 1, 14.5, 600, ink);
      const e = P.text(s[1], x + 48, b + 3, 12.5, 400, mute, m ? 290 : 250);
      if (m) y = e + 22;
      else if (i === 2) y = e + 50;
    });
    P.rect(0, y, W, 170, 0, ink);
    P.text('Duarte & Lins Arquitetura', px, y + 34, 15, 600, '#fff');
    P.text('Rua 10, 250 · Setor Oeste · Goiânia', px, y + 60, 12.5, 400, 'rgba(255,255,255,0.6)');
    y += 170;
    // the WhatsApp button stays on screen
    const s = m ? 58 : 62;
    cta = { fixed: true, x: W - (m ? 20 : 40) - s, y: VH - (m ? 30 : 36) - s, w: s, h: s, r: s / 2, draw: (c, a) => {
      c.globalAlpha = a;
      c.fillStyle = 'rgba(0,0,0,0.25)';
      c.beginPath();
      c.arc(cta.x + s / 2, cta.y + s / 2 + 3, s / 2, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#25D366';
      c.beginPath();
      c.arc(cta.x + s / 2, cta.y + s / 2, s / 2, 0, Math.PI * 2);
      c.fill();
      ico(c, 'wa', cta.x + s / 2, cta.y + s / 2, s * 0.62, '#fff');
      c.globalAlpha = 1;
    } };
    return { h: y, bg: '#ffffff', cta: cta };
  },
  // 1 · Loja virtual: Casa Brava Cafés
  (P, m, VH) => {
    const W = m ? 390 : 1100, ink = '#2a1d14', mute = '#7a6d62', px = m ? 16 : 64;
    P.rect(0, 0, W, 4000, 0, '#fbf8f4');
    P.rect(0, 0, W, m ? 30 : 34, 0, ink);
    P.text('Frete grátis acima de R$ 150', W / 2, m ? 8 : 10, m ? 11.5 : 12.5, 500, '#f3e7d6', 0, { align: 'center' });
    const hy = m ? 30 : 34;
    P.text('CASA BRAVA', m ? 20 : px, hy + 14, m ? 17 : 19, 700, ink, 0, { ls: 1.5 });
    P.text('CAFÉS ESPECIAIS', m ? 20 : px, hy + 36, 8, 500, mute, 0, { ls: 2.4 });
    if (!m) {
      ['Cafés', 'Métodos', 'Assinatura', 'Sobre'].forEach((s, i) => P.text(s, 330 + i * 96, hy + 22, 14, 500, '#4a3d33'));
      P.rect(744, hy + 14, 220, 38, 19, '#f1eae1');
      P.text('Buscar cafés', 772, hy + 25, 13, 400, '#9a8d82');
    }
    ico(P.c, 'search', m ? 318 : 752, hy + 33, 22, ink);
    ico(P.c, 'cart', m ? 356 : 1010, hy + 33, 24, ink);
    let y = hy + (m ? 66 : 84);
    if (m) {
      P.photo(px, y, W - 2 * px, 210, 14, 'cup');
      y = P.text('Cafés especiais, torrados toda semana.', 20, y + 226, 24, 600, ink, 340, { lh: 30 });
      y = P.text('Do produtor para a sua xícara, com entrega para todo o Brasil.', 20, y + 6, 13, 400, mute, 340) + 22;
    } else {
      P.photo(600, y, 436, 330, 18, 'cup');
      let t = P.text('Cafés especiais, torrados toda semana.', px, y + 54, 46, 600, ink, 470, { lh: 54 });
      t = P.text('Do produtor para a sua xícara, com entrega para todo o Brasil.', px, t + 12, 16, 400, mute, 420);
      P.btn(px, t + 28, 160, 50, 'Ver cafés', ink, '#fff', 15, 10);
      y += 330 + 48;
    }
    let cx = m ? 20 : px;
    ['Todos', 'Grãos', 'Moídos', 'Cápsulas', 'Kits'].forEach((s, i) => {
      const w = P.width(s, 12.5, 500) + 28;
      if (i === 0) P.rect(cx, y, w, 32, 16, ink, true);
      else {
        P.rect(cx, y, w, 32, 16, '#fff');
        P.line(cx, y, w, 32, 16, '#e3d9cd');
      }
      P.text(s, cx + w / 2, y + 9, 12.5, 500, i === 0 ? '#fff' : '#4a3d33', 0, { align: 'center', sk: false });
      cx += w + 8;
    });
    y += m ? 52 : 60;
    const PR = [['Bourbon Amarelo', '250 g · mel e caramelo', 'R$ 42,90', '#d9a441'], ['Catuaí Vermelho', '250 g · frutas vermelhas', 'R$ 39,90', '#b5533c'], ['Geisha Lote 7', '250 g · floral, jasmim', 'R$ 89,00', '#6f8f6a'], ['Blend da Casa', '500 g · chocolate', 'R$ 54,90', '#5a4636']];
    const cols = m ? 2 : 4, gap = m ? 12 : 20, cw = (W - 2 * px - (cols - 1) * gap) / cols, ih = m ? 168 : 210;
    let cta = null;
    PR.forEach((p, i) => {
      const x = px + (i % cols) * (cw + gap), yy = y + Math.floor(i / cols) * (ih + 140);
      P.rect(x, yy, cw, ih + 122, 12, '#ffffff');
      P.line(x, yy, cw, ih + 122, 12, '#efe6da');
      P.photo(x, yy, cw, ih, 12, 'bag', p[3]);
      let b = P.text(p[0], x + 12, yy + ih + 12, 13.5, 600, ink);
      b = P.text(p[1], x + 12, b + 1, 11.5, 400, mute);
      P.text(p[2], x + 12, b + 4, 15, 700, ink);
      const bt = P.btn(x + 10, yy + ih + 80, cw - 20, 34, 'Adicionar', ink, '#fff', 12.5, 8);
      if (i === (m ? 2 : 0)) cta = bt;
    });
    y += Math.ceil(PR.length / cols) * (ih + 140) + 20;
    P.rect(0, y, W, 150, 0, ink);
    P.text('Casa Brava Cafés', px + 4, y + 34, 15, 600, '#f3e7d6');
    P.text('Torrefação própria · Goiânia', px + 4, y + 60, 12.5, 400, 'rgba(243,231,214,0.6)');
    return { h: y + 150, bg: '#fbf8f4', cta: cta };
  },
  // 2 · Plataforma: portal do revendedor da Nortex Distribuidora
  (P, m, VH) => {
    const W = m ? 390 : 1100, ink = '#0f1a2e', mute = '#6a7487', blue = '#2f5bd3';
    P.rect(0, 0, W, 4000, 0, '#f3f5f9');
    const kpi = [['Pedidos no mês', '128', '+12%'], ['Em separação', '9', ''], ['Entregues', '112', '+8%'], ['Ticket médio', 'R$ 6.180', '+3%']];
    const card = (x, y, w, h) => {
      P.rect(x, y, w, h, 14, '#ffffff');
      P.line(x, y, w, h, 14, '#e6eaf1');
    };
    const chart = (x, y, w, h) => {
      const pts = [22, 28, 25, 34, 31, 40, 38, 47], lo = 15, hi = 52;
      const X = (i) => x + (i / (pts.length - 1)) * w, Y = (v) => y + h - ((v - lo) / (hi - lo)) * h;
      const c = P.c;
      c.strokeStyle = '#eef1f6';
      c.lineWidth = 1;
      for (let i = 0; i <= 3; i++) {
        c.beginPath();
        c.moveTo(x, y + (h * i) / 3);
        c.lineTo(x + w, y + (h * i) / 3);
        c.stroke();
      }
      c.beginPath();
      pts.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
      c.lineTo(x + w, y + h);
      c.lineTo(x, y + h);
      c.closePath();
      c.fillStyle = lin(c, 0, y, 0, y + h, [[0, 'rgba(47,91,211,0.26)'], [1, 'rgba(47,91,211,0)']]);
      c.fill();
      c.beginPath();
      pts.forEach((v, i) => (i ? c.lineTo(X(i), Y(v)) : c.moveTo(X(i), Y(v))));
      c.strokeStyle = blue;
      c.lineWidth = 2.2;
      c.stroke();
      c.fillStyle = blue;
      c.beginPath();
      c.arc(X(7), Y(47), 4, 0, Math.PI * 2);
      c.fill();
      pts.forEach((v, i) => P.text('S' + (i + 1), X(i), y + h + 8, 9.5, 500, '#9aa3b2', 0, { align: 'center', sk: false }));
    };
    const rows = [['#4821', '36 itens · R$ 8.420,00', 'Em separação', '#fff3d6', '#9a6a00'], ['#4820', '12 itens · R$ 2.115,90', 'Faturado', '#e6edff', blue], ['#4819', '58 itens · R$ 13.090,00', 'Entregue', '#e3f6ec', '#1a7d4b'], ['#4818', '20 itens · R$ 4.380,50', 'Entregue', '#e3f6ec', '#1a7d4b']];
    const badge = (s, x, y, bg, fg) => {
      const w = P.width(s, 11, 600) + 18;
      P.rect(x - w, y, w, 24, 12, bg);
      P.text(s, x - w / 2, y + 6, 11, 600, fg, 0, { align: 'center' });
    };
    let cta = null, y;
    if (m) {
      P.rect(0, 0, W, 60, 0, ink);
      P.text('nortex', 20, 10, 19, 700, '#ffffff', 0, { ls: 0.5 });
      P.text('Portal do revendedor', 20, 36, 10.5, 400, '#9fb0c8');
      P.rect(334, 14, 32, 32, 16, blue);
      P.text('LC', 350, 24, 11, 600, '#fff', 0, { align: 'center', sk: false });
      y = P.text('Olá, Loja Central', 20, 80, 20, 600, ink);
      y = P.text('Resumo do mês', 20, y + 2, 12.5, 400, mute) + 16;
      const kw = (W - 32 - 16) / 3;
      kpi.slice(0, 3).forEach((k, i) => {
        const x = 16 + i * (kw + 8);
        card(x, y, kw, 86);
        P.text(k[0], x + 12, y + 12, 10.5, 500, mute);
        P.text(k[1], x + 12, y + 32, 22, 700, ink);
        if (k[2]) P.text(k[2], x + 12, y + 62, 10.5, 600, '#1a9d5c');
      });
      y += 86 + 14;
      card(16, y, W - 32, 214);
      P.text('Pedidos por semana', 32, y + 16, 13.5, 600, ink);
      chart(32, y + 52, W - 64, 120);
      y += 214 + 24;
      P.text('Últimos pedidos', 20, y, 16, 600, ink);
      P.text('ver todos', W - 20, y + 3, 12.5, 500, blue, 0, { align: 'right' });
      y += 32;
      rows.forEach((r) => {
        card(16, y, W - 32, 64);
        P.text(r[0], 32, y + 13, 14, 600, ink);
        P.text(r[1], 32, y + 35, 11.5, 400, mute);
        badge(r[2], W - 32, y + 20, r[3], r[4]);
        y += 72;
      });
      y += 90;
      const bw = 158, bh = 50;
      cta = { fixed: true, x: W - 20 - bw, y: VH - 30 - bh, w: bw, h: bh, r: 25, draw: (c, a) => {
        c.globalAlpha = a;
        c.fillStyle = 'rgba(15,26,46,0.25)';
        rr(c, cta.x, cta.y + 4, bw, bh, 25);
        c.fill();
        c.fillStyle = blue;
        rr(c, cta.x, cta.y, bw, bh, 25);
        c.fill();
        c.fillStyle = '#fff';
        c.font = '600 14px ' + P.font;
        c.textAlign = 'center';
        c.fillText('+  Novo pedido', cta.x + bw / 2, cta.y + bh / 2 + 5);
        c.globalAlpha = 1;
      } };
    } else {
      P.rect(0, 0, 220, 4000, 0, ink);
      P.text('nortex', 28, 26, 21, 700, '#fff', 0, { ls: 0.5 });
      P.text('Portal do revendedor', 28, 54, 11, 400, '#9fb0c8');
      ['Início', 'Pedidos', 'Catálogo', 'Financeiro', 'Relatórios'].forEach((s, i) => {
        if (!i) P.rect(16, 100, 188, 40, 10, 'rgba(255,255,255,0.08)');
        P.text(s, 32, 111 + i * 48, 14, 500, i ? '#b7c3d6' : '#fff');
      });
      const x0 = 256;
      P.text('Olá, Loja Central', x0, 30, 24, 600, ink);
      P.text('Resumo do mês', x0, 64, 13, 400, mute);
      cta = P.btn(W - 36 - 156, 30, 156, 44, '+  Novo pedido', blue, '#fff', 14, 10);
      y = 110;
      const kw = (W - x0 - 36 - 3 * 16) / 4;
      kpi.forEach((k, i) => {
        const x = x0 + i * (kw + 16);
        card(x, y, kw, 100);
        P.text(k[0], x + 16, y + 16, 12, 500, mute);
        P.text(k[1], x + 16, y + 38, 26, 700, ink);
        if (k[2]) P.text(k[2], x + 16, y + 74, 11.5, 600, '#1a9d5c');
      });
      y += 124;
      const cw = 470;
      card(x0, y, cw, 300);
      P.text('Pedidos por semana', x0 + 20, y + 20, 15, 600, ink);
      chart(x0 + 20, y + 64, cw - 40, 190);
      const tx = x0 + cw + 16, tw = W - 36 - tx;
      card(tx, y, tw, 300);
      P.text('Últimos pedidos', tx + 20, y + 20, 15, 600, ink);
      rows.forEach((r, i) => {
        const yy = y + 60 + i * 58;
        P.text(r[0], tx + 20, yy + 6, 13.5, 600, ink);
        P.text(r[1], tx + 20, yy + 27, 11, 400, mute);
        badge(r[2], tx + tw - 20, yy + 10, r[3], r[4]);
      });
      y += 340;
    }
    return { h: Math.max(y, VH), bg: '#f3f5f9', cta: cta };
  },
  // 3 · Landing page: matrículas do Colégio Horizonte
  (P, m, VH) => {
    const W = m ? 390 : 1100, ink = '#13294b', mute = '#5b6577', amber = '#f2a541', px = m ? 20 : 64;
    P.rect(0, 0, W, 4000, 0, '#ffffff');
    const logo = (x, y) => {
      P.c.fillStyle = amber;
      P.c.beginPath();
      P.c.arc(x + 11, y + 13, 8, Math.PI, 0);
      P.c.fill();
      P.c.fillStyle = ink;
      P.c.fillRect(x, y + 14, 22, 3);
      P.text('Colégio Horizonte', x + 32, y + 3, m ? 15 : 17, 600, ink);
    };
    logo(px, m ? 18 : 24);
    const chip = (x, y) => {
      const w = P.width('Matrículas 2027 abertas', 11.5, 600) + 26;
      P.rect(x, y, w, 28, 14, '#fff1d9');
      P.text('Matrículas 2027 abertas', x + w / 2, y + 7, 11.5, 600, '#8a5200', 0, { align: 'center' });
    };
    const fields = (x, y, w) => {
      [['Nome do responsável', 'Seu nome'], ['WhatsApp', '(00) 00000-0000'], ['Série de interesse', 'Ensino fundamental I']].forEach((f, i) => {
        P.text(f[0], x, y, 11.5, 600, ink);
        P.rect(x, y + 20, w, 44, 10, '#ffffff');
        P.line(x, y + 20, w, 44, 10, '#d9dee8');
        P.text(f[1], x + 14, y + 33, 13, 400, '#9aa3b2');
        if (i === 2) ico(P.c, 'chev', x + w - 22, y + 42, 18, '#6a7487');
        y += 80;
      });
      return y;
    };
    let y, cta;
    const BEN = ['Período integral com almoço', 'Inglês todos os dias', 'Turmas de até 22 alunos'];
    const bens = (x, y, sz) => {
      BEN.forEach((b) => {
        P.rect(x, y, 24, 24, 12, '#fff1d9');
        ico(P.c, 'check', x + 12, y + 12, 16, '#b36b00');
        P.text(b, x + 36, y + 3, sz, 500, ink);
        y += 38;
      });
      return y;
    };
    if (m) {
      chip(px, 66);
      y = P.text('Uma escola inteira para o seu filho crescer.', px, 108, 30, 700, ink, 350, { lh: 35 });
      y = P.text('Do infantil ao ensino médio, em período integral e com inglês todos os dias.', px, y + 8, 14, 400, mute, 345) + 22;
      P.photo(px, y, 350, 180, 14, 'school');
      y += 200;
      P.rect(px, y, 350, 360, 16, '#f5f7fb');
      P.text('Agende uma visita', px + 16, y + 18, 16, 600, ink);
      const e = fields(px + 16, y + 54, 318);
      cta = P.btn(px + 16, e + 4, 318, 50, 'Quero agendar uma visita', ink, '#fff', 14, 12);
      y += 380;
      y = bens(px, y + 6, 14) + 30;
      P.rect(0, y, W, 120, 0, ink);
      P.text('Colégio Horizonte · Goiânia', px, y + 34, 13.5, 600, '#fff');
      y += 120;
    } else {
      chip(px, 108);
      y = P.text('Uma escola inteira para o seu filho crescer.', px, 152, 48, 700, ink, 500, { lh: 54 });
      y = P.text('Do infantil ao ensino médio, em período integral e com inglês todos os dias.', px, y + 14, 16, 400, mute, 470);
      bens(px, y + 30, 15);
      const fx = 640, fw = 396;
      P.rect(fx, 96, fw, 410, 18, '#f5f7fb');
      P.text('Agende uma visita', fx + 24, 122, 18, 600, ink);
      const e = fields(fx + 24, 166, fw - 48);
      cta = P.btn(fx + 24, e + 6, fw - 48, 52, 'Quero agendar uma visita', ink, '#fff', 15, 12);
      P.photo(px, 560, W - 2 * px, 300, 18, 'school');
      y = 900;
    }
    return { h: y, bg: '#ffffff', cta: cta };
  }
];

function build(ty, m, font, k, VH) {
  const LW = m ? 390 : 1100, H = m ? 2300 : 1500;
  const cv = document.createElement('canvas');
  cv.width = Math.round(LW * k);
  cv.height = Math.round(H * k);
  const c = cv.getContext('2d');
  c.scale(k, k);
  const blocks = [];
  const P = painter(c, font, blocks);
  P.font = font;
  const pg = PAGES[ty](P, m, VH);
  pg.h = Math.min(pg.h, H);
  // keep only the page's real height (the tall scratch canvas is ~9 MB on a phone screen)
  const ph = Math.ceil(pg.h * k);
  if (ph < cv.height) {
    const out = document.createElement('canvas');
    out.width = cv.width;
    out.height = ph;
    out.getContext('2d').drawImage(cv, 0, 0);
    cv.width = cv.height = 0;
    pg.cv = out;
  } else pg.cv = cv;
  pg.blocks = blocks.filter((b) => b.w > 1 && b.h > 1);
  return pg;
}

// ---------------------------------------------------------------- the frame
// one loop: load, scroll to the button, tap, answer, back to the top. The station's tour moves on to the next kind of
// site when a loop ends (E.scrDone), so a switch never cuts the scroll, the tap or the answer.
export const TOUR = 9.2;
// mode: 'd' the satellite's monitor (the desktop layout in a browser window, with its address bar), 'm' a phone (with
// its status and address bars), 'c' a narrow card (the phone layout, no chrome: the card has its own address bar)
export function drawScreen(E, cv, mode, dt) {
  const m = mode !== 'd', chromeOn = mode !== 'c';
  const st = cv._st || (cv._st = { ty: -1, t: 0, acc: 1, pages: {}, fk: '' });
  const ty = E.ty | 0;
  if (st.ty !== ty) {
    st.ty = ty;
    st.t = 0;
    st.acc = 1;
  } else st.t += dt;
  if (st.t > TOUR) {
    st.t = 1.9;
    E.scrDone = true;
  }
  // reduced motion: the page as loaded, at the top, still
  if (E.reduce) st.t = 1.9;
  st.acc += dt;
  // (at most E.scrHz a second: 30, fewer on weaker machines; quality.js)
  if (st.acc < 1 / (E.scrHz || 30)) return false;
  st.acc = 0;
  const c = cv.getContext('2d');
  const LW = m ? 390 : 1100, k = cv.width / LW, LH = cv.height / k;
  const top = chromeOn ? (m ? 96 : CHD) : 0, VH = LH - top;
  // the page cache follows the font: pages drawn before the web font loaded are redrawn once it is in
  const fk = (typeof document !== 'undefined' && document.fonts && document.fonts.status) || '';
  if (fk !== st.fk) {
    st.fk = fk;
    st.pages = {};
  }
  const key = ty + '|' + Math.round(k * 100) + '|' + Math.round(VH);
  const pg = st.pages[key] || (st.pages[key] = build(ty, m, E.font || 'sans-serif', k, VH));
  const t = st.t;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.fillStyle = pg.bg;
  c.fillRect(0, 0, cv.width, cv.height);
  c.setTransform(k, 0, 0, k, 0, 0);
  // scroll: down to the main button, back up after the answer
  const maxS = Math.max(0, pg.h - VH), cta = pg.cta;
  const tgt = cta && !cta.fixed ? Math.min(maxS, Math.max(0, cta.y + cta.h / 2 - VH * 0.62)) : Math.min(maxS, VH * 0.72);
  let sc = 0;
  if (t > 2.0) sc = tgt * sm((t - 2.0) / 1.7);
  if (t > 6.1) sc = tgt * (1 - sm((t - 6.1) / 1.5));
  if (t > 0.22) {
    const sy = sc * k, sh = Math.min(VH, pg.h - sc) * k;
    c.setTransform(1, 0, 0, 1, 0, 0);
    if (sh > 1) c.drawImage(pg.cv, 0, sy, pg.cv.width, sh, 0, top * k, pg.cv.width, sh);
    c.setTransform(k, 0, 0, k, 0, 0);
    // the loading skeleton: layout first, then each line of text and each image, top to bottom
    const sk = pg.bg === '#f3f5f9' ? '#e4e8ef' : '#eceef2';
    pg.blocks.forEach((b) => {
      const y = b.y - sc + top;
      if (y > LH || y + b.h < top) return;
      const d = 0.3 + cl(b.y / (VH * 1.15)) * 0.75 + (b.img ? 0.22 : 0);
      const a = 1 - eo((t - d) / 0.3);
      if (a <= 0.01) return;
      c.globalAlpha = a;
      c.fillStyle = sk;
      rr(c, b.x, y, b.w, b.h, b.r);
      c.fill();
      if (b.img) {
        // a soft sheen sweeping across images still loading
        const p = ((t * 0.9 + b.y * 0.001) % 1) * (b.w + 200) - 100;
        const g = c.createLinearGradient(b.x + p - 60, 0, b.x + p + 60, 0);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.55)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        c.fillStyle = g;
        rr(c, b.x, y, b.w, b.h, b.r);
        c.fill();
      }
    });
    c.globalAlpha = 1;
  }
  // the main button on screen (fixed ones are drawn over the page), the tap and the answer
  let cr = null;
  if (cta) {
    cr = cta.fixed ? { x: cta.x, y: cta.y + top, w: cta.w, h: cta.h, r: cta.r } : { x: cta.x, y: cta.y - sc + top, w: cta.w, h: cta.h, r: cta.r };
    // fixed buttons are laid out in the page's viewport, under the phone's chrome
    if (cta.fixed && t > 1.1) {
      c.save();
      c.translate(0, top);
      cta.draw(c, eo((t - 1.1) / 0.4));
      c.restore();
    }
  }
  const tap = 3.9;
  if (cr && t > tap && t < tap + 0.3) {
    c.fillStyle = 'rgba(0,0,0,0.16)';
    rr(c, cr.x, cr.y, cr.w, cr.h, cr.r);
    c.fill();
  }
  if (cr && t > tap - 1.0 && t < tap + 0.9) {
    const cx = cr.x + cr.w / 2, cy = cr.y + cr.h / 2;
    if (m) {
      // a fingertip: a soft disc that lands and a ring that spreads
      const a = sm((t - (tap - 0.25)) / 0.2) * (1 - sm((t - tap - 0.35) / 0.4));
      c.fillStyle = 'rgba(40,44,52,' + (0.22 * a).toFixed(3) + ')';
      c.beginPath();
      c.arc(cx, cy, 22, 0, Math.PI * 2);
      c.fill();
      if (t > tap) {
        const r = 18 + eo((t - tap) / 0.55) * 36;
        c.strokeStyle = 'rgba(40,44,52,' + (0.3 * (1 - cl((t - tap) / 0.55))).toFixed(3) + ')';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(cx, cy, r, 0, Math.PI * 2);
        c.stroke();
      }
    } else {
      // a mouse pointer gliding in and clicking
      const p = eo((t - (tap - 1.0)) / 0.85);
      const x = cx + (1 - p) * 260, y = cy + (1 - p) * 170 + 6;
      c.save();
      c.translate(x, y);
      c.scale(1.7, 1.7);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(0, 17);
      c.lineTo(4.2, 13);
      c.lineTo(7.2, 19.5);
      c.lineTo(9.6, 18.4);
      c.lineTo(6.7, 12.2);
      c.lineTo(12, 12);
      c.closePath();
      c.fillStyle = '#111';
      c.strokeStyle = '#fff';
      c.lineWidth = 1.2;
      c.fill();
      c.stroke();
      c.restore();
    }
  }
  if (t > tap + 0.2 && t < 6.0) {
    const a = eo((t - tap - 0.2) / 0.3) * (1 - sm((t - 5.6) / 0.4));
    const s = SITES[ty].res, fs = m ? 13 : 15;
    c.font = '600 ' + fs + 'px ' + (E.font || 'sans-serif');
    const tw = c.measureText(s).width + (m ? 58 : 66), th = m ? 44 : 50;
    const x = (LW - tw) / 2, y = LH - (!m ? 40 : chromeOn ? 108 : 14) - th + (1 - a) * 16;
    c.globalAlpha = a;
    c.fillStyle = 'rgba(22,24,30,0.94)';
    rr(c, x, y, tw, th, th / 2);
    c.fill();
    c.fillStyle = '#3ad07a';
    c.beginPath();
    c.arc(x + 24, y + th / 2, 9, 0, Math.PI * 2);
    c.fill();
    ico(c, 'check', x + 24, y + th / 2, 12, '#0b2414');
    c.fillStyle = '#fff';
    c.textAlign = 'left';
    c.fillText(s, x + 42, y + th / 2 + fs * 0.36);
    c.globalAlpha = 1;
  }
  if (chromeOn) (m ? chrome : chromeD)(c, E, ty, t);
  return true;
}

// A phone's status bar (the time, the island, signal, Wi-Fi and battery) on bg, in fg: 390 wide, 50 tall. Shared with
// the agent's chat on the balloon's phone (chat.js).
export function statusBar(c, font, bg, fg) {
  c.fillStyle = bg;
  c.fillRect(0, 0, 390, 50);
  c.fillStyle = '#0b0b0c';
  rr(c, 136, 11, 118, 34, 17);
  c.fill();
  c.fillStyle = fg;
  c.font = '600 15px ' + font;
  c.textAlign = 'center';
  c.fillText('9:41', 64, 34);
  [0, 1, 2, 3].forEach((i) => c.fillRect(290 + i * 5.5, 32 - (i + 1) * 2.6, 3.6, (i + 1) * 2.6));
  c.strokeStyle = fg;
  c.lineWidth = 2;
  [0, 1].forEach((i) => {
    c.beginPath();
    c.arc(322, 33, 4 + i * 4.5, -Math.PI * 0.78, -Math.PI * 0.22);
    c.stroke();
  });
  c.lineWidth = 1.2;
  rr(c, 336, 23.5, 24, 11.5, 3.5);
  c.stroke();
  c.fillRect(338, 25.5, 17, 7.5);
  c.fillRect(361.5, 27, 1.8, 4.5);
}
// the home bar at a phone's foot
export function homeBar(c, col) {
  c.fillStyle = col;
  rr(c, 128, 830, 134, 5, 2.5);
  c.fill();
}
// the address bar's loading line: quickly to a third, then on to the end; it fades once the page is in
function loadLine(c, t, y, w) {
  if (t >= 1.9) return;
  const p = t < 0.22 ? eo(t / 0.22) * 0.35 : 0.35 + eo((t - 0.22) / 1.2) * 0.65;
  c.globalAlpha = 1 - sm((t - 1.45) / 0.4);
  c.fillStyle = '#2f6fed';
  c.fillRect(0, y, w * p, 3);
  c.globalAlpha = 1;
}

// The monitor's browser window (desktop layout, 1100 wide): the window's three buttons, back and forward, the address
// bar (the lock, the domain, the "simulação" label) and its loading line. A little larger than a real one: the
// monitor shows the page at about a third of its size.
const CHD = 64;
function chromeD(c, E, ty, t) {
  const font = E.font || 'sans-serif', W = 1100, H = CHD, my = H / 2;
  c.fillStyle = '#eceef2';
  c.fillRect(0, 0, W, H);
  c.fillStyle = '#d3d7de';
  c.fillRect(0, H - 1, W, 1);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((col, i) => {
    c.fillStyle = col;
    c.beginPath();
    c.arc(30 + i * 26, my, 8, 0, Math.PI * 2);
    c.fill();
  });
  c.strokeStyle = '#5d636e';
  c.lineWidth = 2.6;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  [[132, -1], [166, 1]].forEach((a) => {
    c.beginPath();
    c.moveTo(a[0] - a[1] * 5, my - 9);
    c.lineTo(a[0] + a[1] * 5, my);
    c.lineTo(a[0] - a[1] * 5, my + 9);
    c.stroke();
  });
  const ax = 210, aw = 720, ah = 42, cx = ax + aw / 2;
  c.fillStyle = '#ffffff';
  rr(c, ax, my - ah / 2, aw, ah, ah / 2);
  c.fill();
  const dom = SITES[ty].dom;
  c.font = '500 19px ' + font;
  const dw = c.measureText(dom).width;
  ico(c, 'lock', cx - dw / 2 - 12, my - 1, 18, '#4a4f58');
  c.fillStyle = '#1d1f24';
  c.textAlign = 'center';
  c.fillText(dom, cx + 6, my + 6.5);
  c.font = '700 12px ' + font;
  if ('letterSpacing' in c) c.letterSpacing = '1.2px';
  c.fillStyle = '#8d929c';
  c.textAlign = 'right';
  c.fillText('SIMULAÇÃO', ax + aw - 22, my + 4.5);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  c.textAlign = 'left';
  loadLine(c, t, H - 3, W);
}

// the phone's own top: status bar, the island, the address bar with its loading line; the home bar at the bottom
function chrome(c, E, ty, t) {
  const font = E.font || 'sans-serif';
  c.fillStyle = '#ffffff';
  c.fillRect(0, 0, 390, 96);
  statusBar(c, font, '#ffffff', '#111');
  c.fillStyle = '#eff0f3';
  rr(c, 12, 50, 366, 38, 12);
  c.fill();
  const dom = SITES[ty].dom;
  c.font = '500 14px ' + font;
  const dw = c.measureText(dom).width;
  ico(c, 'lock', 195 - dw / 2 - 10, 70, 13, '#4a4f58');
  c.fillStyle = '#1d1f24';
  c.textAlign = 'center';
  c.fillText(dom, 195 + 4, 74);
  c.font = '600 7.5px ' + font;
  if ('letterSpacing' in c) c.letterSpacing = '0.8px';
  c.fillStyle = '#8d929c';
  c.textAlign = 'right';
  c.fillText('SIMULAÇÃO', 366, 72);
  if ('letterSpacing' in c) c.letterSpacing = '0px';
  loadLine(c, t, 93, 390);
  homeBar(c, 'rgba(17,17,17,0.85)');
}
