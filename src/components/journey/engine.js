/* eslint-disable */
// Motor da jornada "Camadas": linha do tempo da rolagem, palco WebGL (nuvens, atmosfera, órbita, noite),
// cenas em canvas 2D (camadas de defesa, feixe do agente, progresso do projeto), painéis ancorados e personalização
// silenciosa (só reage ao que o visitante escolhe; nada sobre o visitante é exibido).
// Portado do protótipo do canvas (board Main v2, versão 43).
import { STAGE_FS } from './shader';
import { STAGE_SPR, STAGE_INST } from './tables';

export class JourneyEngine {
  constructor(onRender) {
    this.onRender = onRender;
  }
  props = { intensidade: 1, vento: 1 };
  font = 'sans-serif';
  setState(o) {
    this.state = Object.assign({}, this.state, o);
    // the opening is driven by a class on <html> (set before hydration, see app/layout.tsx)
    if (o && o.intro === false && typeof document !== 'undefined') document.documentElement.classList.remove('intro-on');
    if (this.onRender && !this.dead) this.onRender(this.renderVals());
  }
  introOn = (() => {
    try {
      return document.documentElement.classList.contains('intro-on');
    } catch (e) {
      return false;
    }
  })();
  state = { vw: 1440, vh: 900, live: false, settled: false, intro: this.introOn };
  // One trip, five stations. Each station is a camera pose (L: tilt toward the cloud sea, aU: ascent, n: night),
  // the altitude shown in the HUD and how long the page holds on it (in viewport heights).
  ST = [
    { L: 0, aU: 0, n: 0, alt: 11, ph: 'Nuvem', rail: 0, pill: 'Site', hold: 0.55 },
    { L: 1, aU: 0, n: 0, alt: 11, ph: 'Nuvem', rail: 0, pill: 'Site', hold: 0.75 },
    { L: 1, aU: 0.55, n: 0, alt: 100, ph: 'Atmosfera', rail: 1, pill: 'Segurança', hold: 0.75 },
    { L: 1, aU: 1, n: 0, alt: 400, ph: 'Órbita', rail: 2, pill: 'IA', hold: 0.75 },
    { L: 1, aU: 1, n: 0.74, alt: 400, ph: 'Noite', rail: 3, pill: 'Começar', hold: 0.8 }
  ];
  TR = 1.0;
  raf = 0;
  mx = 0;
  cam = 0;
  tt = 0;
  off = [0, 0, 0];
  SP = [4.8, 7.8, 11.4];
  // Stage budget. The shader costs per pixel, so resolution is traded for a steady frame rate (the clouds are soft:
  // upscaling down to ~0.6 is hard to see), never above the old ceiling of min(devicePixelRatio, 1.25).
  // RS = render scale in device pixels per CSS pixel; rsI is picked from the GPU, then tuned by pace().
  RS = [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25];
  rsI = 3;
  rsMax = 5;
  bud = { vs: 1 / 60, low: 0, lm: 0, n: 0, nb: 0, slow: 0, t: 0, sum: 0, ok: 0, miss: 0, gs: 0, gn: 0, gms: -1, bad: {} };
  inT = 0;
  drawT = 0;
  legacy = (() => {
    try {
      return /[?&]legacy(=|&|$)/.test(window.location.search);
    } catch (e) {
      return false;
    }
  })();
  // ?shader=unrolled|loop overrides how the tufts are written into the shader (?legacy defaults to unrolled)
  shaderForm = (() => {
    try {
      const m = /[?&]shader=(unrolled|loop)(?:&|$)/.exec(window.location.search);
      return m ? m[1] : this.legacy ? 'unrolled' : 'loop';
    } catch (e) {
      return 'loop';
    }
  })();
  yt = 0;
  ys = 0;
  // Camera vs scroll: ys = yt + yo. The browser already smooths wheel/touch scrolling, so small per-frame steps are
  // followed 1:1 (no lag); only a jump larger than jumpPx in a single frame (unsmoothed wheel, End key, resize) is
  // eased out through yo.
  yo = 0;
  yPrev = null;
  jumpPx = 64;
  // Snap after the scroll really ended (momentum included) when the browser has `scrollend`; else a quiet timer.
  hasEnd = typeof window !== 'undefined' && 'onscrollend' in window;
  glide = false; // a smooth scroll started by the engine (snap, menu) is running
  // Warm-up: each station is drawn once, nearly transparent, while the visitor is idle, so the GPU compiles its
  // shaders and rasterizes it before the visitor scrolls there (first appearance used to stall frames 50-150 ms).
  warmQ = null;
  warmF = 0;
  scT = 0;
  dir = 1;
  heroL = 0;
  rootTop = 0;
  k = -1;
  dwell = [0, 0, 0, 0, 0];
  lay = 0;
  layPicked = -1;
  layT = 0;
  attacks = 0;
  fxT = 0.4;
  fxClock = 0;
  thr = [];
  fla = [];
  spk = [];
  tags = [];
  px = null;
  py = null;
  tk = 0;
  tkPicked = -1;
  tkT = 0;
  tkE = 0;
  tkEv = null;
  ag = null;
  bm = null;
  bmA = 0;
  bmL = '';
  bmLit = false;
  bmHold = 0;
  rp = [];
  sp = 0;
  spPicked = -1;
  spT = 0;
  spE = 0;
  spEv = null;
  spX = 0;
  prj = null;
  // how a project goes, and what happens to the visitor's own items at each step
  STP = [
    { n: 'Diagnóstico', note: '', c: [['Identificado', 'id'], ['Identificado', 'id'], ['Identificado', 'id']] },
    { n: 'Mapeamento', note: 'Você recebe um plano com prioridades claras e sabe o que vem primeiro.', c: [['Prioridade 1', 'pr'], ['Prioridade 2', 'pr'], ['Prioridade 3', 'pr']] },
    { n: 'Implementação', note: 'Entregamos por etapas, com acompanhamento em cada uma.', c: [['Entregue', 'ok'], ['Em andamento', 'run'], ['Próximo', 'nt']] },
    { n: 'Operação contínua', note: 'No ar, seguimos monitorando, dando suporte e melhorando. O ciclo recomeça.', c: [['No ar', 'live'], ['No ar', 'live'], ['No ar', 'live']] }
  ];
  // four things the agent does, each shown as one short conversation
  // beats: [kind, text, label at the foot of the beam, text while it runs]; kinds: in (customer), act (agent works), out (agent answers), next (next step)
  TK = [
    { chn: 'WhatsApp · 23h40', cta: 'atender os seus clientes 24 horas por dia', b: [
      ['in', 'Oi! Preciso da segunda via do boleto.', 'WHATSAPP'],
      ['act', 'Consultou o financeiro no ERP', 'ERP', 'Consultando o financeiro no ERP…'],
      ['out', 'Pronto! Enviei a segunda via aqui na conversa.', 'WHATSAPP'],
      ['next', 'Lembrete dois dias antes do vencimento.', 'LEMBRETE AGENDADO']] },
    { chn: 'Chat do site', cta: 'qualificar os contatos que chegam pelo seu site', b: [
      ['in', 'Vocês fazem sistema sob medida?', 'SITE'],
      ['act', 'Entendeu a necessidade e registrou no CRM', 'CRM', 'Registrando o contato no CRM…'],
      ['out', 'Fazemos! Posso marcar uma conversa com o nosso time?', 'SITE'],
      ['next', 'Reunião sugerida para amanhã, às 10h.', 'REUNIÃO SUGERIDA']] },
    { chn: 'E-mail · equipe', cta: 'executar as tarefas repetitivas da sua equipe', b: [
      ['in', 'Preciso do relatório de vendas da semana.', 'E-MAIL'],
      ['act', 'Gerou o relatório no ERP', 'ERP', 'Gerando o relatório no ERP…'],
      ['out', 'Pronto! Já está no seu e-mail.', 'E-MAIL'],
      ['next', 'Toda segunda, às 8h, ele chega sozinho.', 'ROTINA AGENDADA']] },
    { chn: 'WhatsApp · o agente começa', cta: 'avisar os seus clientes antes do problema', b: [
      ['act', 'Viu no ERP um boleto que vence amanhã', 'ERP', 'Conferindo vencimentos no ERP…'],
      ['out', 'Oi! Seu boleto vence amanhã. Quer que eu envie a segunda via?', 'WHATSAPP'],
      ['in', 'Quero, obrigado!', 'WHATSAPP'],
      ['next', 'Se não houver pagamento, avisa a sua equipe.', 'AVISO AGENDADO']] }
  ];
  // defence in layers (outer to inner) and what ARCSEC does in each; threats are illustrative
  LAY = [
    ['Prevenção', 'Em 30 minutos, mapeamos os riscos da sua operação e o que fazer primeiro.'],
    ['Detecção', 'Em 30 minutos, mostramos como monitorar a sua operação 24 horas por dia.'],
    ['Resposta', 'Em 30 minutos, desenhamos o seu plano de resposta a incidentes.']
  ];
  THR = ['phishing', 'malware', 'força bruta', 'ransomware', 'engenharia social', 'injeção de SQL'];
  ty = 0;
  tyPicked = -1;
  tyT = 0;
  // kinds of site the visitor can try on (the only "data" on that station is the visitor's own choice)
  TY = [
    ['o novo site da sua empresa', 'Carrega rápido em qualquer tela', 'Pronto para aparecer no Google', 'Contato direto pelo WhatsApp'],
    ['a sua loja virtual', 'Catálogo, carrinho e pagamento', 'Frete calculado na hora', 'Painel de pedidos e estoque'],
    ['a sua plataforma', 'Login e permissões por perfil', 'Dados na nuvem, com backup', 'Painel de indicadores'],
    ['a sua landing page', 'Uma mensagem, uma ação', 'Formulário ligado ao seu CRM', 'Testes para converter mais']
  ];
  T = { hs: [0], he: [0], maxS: 0 };
  VS = 'attribute vec2 a;\nvoid main() { gl_Position = vec4(a, 0.0, 1.0); }';
  FS = STAGE_FS;
  SPR = STAGE_SPR;
  INST = STAGE_INST;
  // Tuft instances in drawing order: four depth bands (each composited between two puff layers), sorted by y inside
  // a band. Values are rounded to 3 decimals, as they always were when written into the shader source.
  tufts() {
    const r = (v) => Math.round(v * 1000) / 1000;
    const G = [[], [], [], []];
    this.INST.forEach((t, i) => {
      const g = t[1] < 509 ? 0 : t[1] < 703 ? 1 : t[1] < 767 ? 2 : 3;
      G[g].push([t, i]);
    });
    return G.map((list) => {
      list.sort((a, b) => a[0][1] - b[0][1]);
      return list.map(([t, i]) => {
        const sp = this.SPR[t[2]], d = (t[1] - 90) / 806, sc = 1.6 / t[4];
        // hh: half height of the tuft on screen (plus a margin), only used to skip it on rows it cannot touch
        return { I: [t[0], t[1], 15 * d, d].map(r), R: sp.map(r), S: [t[3] * sc, sc, i * 1.37 + 0.5].map(r), hh: sp[3] / sc + 12 };
      });
    });
  }
  // Two ways to write the tufts into the shader, same math and same drawing order. Both group a band's tufts in
  // chunks of 6 behind a row test (a pixel only pays for the tufts that can reach its row).
  //  - loop (default): instances in uniform arrays, a short loop per chunk, and the tuft lookups with explicit
  //    gradients (TUFT_GRAD), which lets the compiler really branch around tufts inside the loop. Measured on an
  //    integrated Intel GPU (ANGLE/Direct3D 11): compiles in ~4 s instead of 25-40 s, same GPU time per frame,
  //    renders within 6/255 of the unrolled form on <0.01% of the pixels.
  //  - unrolled: one call per instance with the values written in. Fallback for GPUs without enough fragment
  //    uniforms or without EXT_shader_texture_lod / OES_standard_derivatives.
  fsFull(loop, defs) {
    const f = (v) => v.toFixed(3), NL = String.fromCharCode(10);
    const G = this.tufts();
    const n = G.reduce((s, l) => s + l.length, 0);
    let src = this.FS
      .replace('//@X', (loop ? '#extension GL_EXT_shader_texture_lod : enable' + NL + '#extension GL_OES_standard_derivatives : enable' + NL + '#define TUFT_GRAD' : '') + (defs || []).map((d) => NL + '#define ' + d).join(''))
      .replace('//@U', loop ? 'uniform vec4 uTI[' + n + '];' + NL + 'uniform vec4 uTR[' + n + '];' + NL + 'uniform vec4 uTS[' + n + '];' : '');
    let k = 0;
    G.forEach((list, g) => {
      const out = [];
      for (let c = 0; c < list.length; c += 6) {
        let y0 = 1e9, y1 = -1e9;
        const part = list.slice(c, c + 6);
        part.forEach((T) => {
          y0 = Math.min(y0, T.I[1] - T.hh);
          y1 = Math.max(y1, T.I[1] + T.hh);
        });
        const body = loop
          ? '    for (int k = ' + (k + c) + '; k < ' + (k + c + part.length) + '; k++) tuft(p, uTI[k], uTR[k], uTS[k].xy, uTS[k].z, light, deck, bg, dp);'
          : part.map((T) => '    tuft(p, vec4(' + T.I.map(f).join(', ') + '), vec4(' + T.R.map(f).join(', ') + '), vec2(' + f(T.S[0]) + ', ' + f(T.S[1]) + '), ' + f(T.S[2]) + ', light, deck, bg, dp);').join(NL);
        out.push('  if (p.y > ' + f(y0) + ' && p.y < ' + f(y1) + ') {' + NL + body + NL + '  }');
      }
      k += list.length;
      src = src.replace('//@G' + g, out.join(NL));
    });
    return src;
  }
  tuftUniforms(gl, pr) {
    const all = [].concat(...this.tufts());
    const pack = (fn) => new Float32Array([].concat(...all.map(fn)));
    gl.uniform4fv(gl.getUniformLocation(pr, 'uTI'), pack((T) => T.I));
    gl.uniform4fv(gl.getUniformLocation(pr, 'uTR'), pack((T) => T.R));
    gl.uniform4fv(gl.getUniformLocation(pr, 'uTS'), pack((T) => T.S.concat([T.hh])));
  }

  // ---------------------------------------------------------------- refs
  rootRef = (el) => { this.rootEl = el; };
  cvRef = (el) => { this.cvEl = el; };
  fxRef = (el) => { this.fxEl = el; this.fxCtx = el && el.getContext ? el.getContext('2d') : null; };
  fbRef = (el) => { this.fbEl = el; this.fbImgs = el ? Array.from(el.querySelectorAll('img')) : []; };
  ovRef = (el) => {
    this.ovEl = el;
    if (!el) return;
    const P = {};
    Array.from(el.querySelectorAll('[data-g]')).forEach((g) => {
      const o = { g: g };
      Array.from(g.querySelectorAll('[data-p]')).forEach((c) => { o[c.getAttribute('data-p')] = c; });
      o.mk = Array.from(g.querySelectorAll('[data-mk]'));
      P[g.getAttribute('data-g')] = o;
    });
    this.ovP = P;
  };
  s0Ref = (el) => { this.s0 = el; };
  s1Ref = (el) => { this.s1 = el; };
  s2Ref = (el) => { this.s2 = el; };
  s3Ref = (el) => { this.s3 = el; };
  s4Ref = (el) => { this.s4 = el; };
  p1Ref = (el) => { this.p1 = el; };
  p2Ref = (el) => { this.p2 = el; };
  p3Ref = (el) => { this.p3 = el; };
  p4Ref = (el) => { this.p4 = el; };
  satRef = (el) => { this.sat1 = el; };
  sat2Ref = (el) => { this.sat2 = el; };
  sat3Ref = (el) => { this.sat3 = el; };
  railRef = (el) => { this.railEl = el; };
  pillRef = (el) => { this.pillEl = el; };
  heroLogoRef = (el) => { this.heroLogoEl = el; };
  heroColRef = (el) => { this.heroCol = el; };
  introRef = (el) => { this.introEl = el; };
  introBgRef = (el) => { this.introBgEl = el; };
  introCvRef = (el) => { this.introCv = el; };
  introMarkRef = (el) => { this.introMark = el; };

  // ---------------------------------------------------------------- timeline
  // Rhythm. The stations used to hold still for 0.55-0.8 of a screen (ST[].hold, kept for ?legacy): over half of the
  // scroll moved nothing. Now the holds are shorter (HOLD) and never dead: within a hold the camera keeps creeping
  // toward the next station (DRIFT of the way), and each passage starts and ends at that same speed (see pose).
  // To calibrate by feel: ?hold= (screens, every station), ?drift= (fraction of a passage), ?tr= (screens per passage).
  HOLD = [0.3, 0.4, 0.4, 0.4, 0.3];
  DRIFT = 0.06;
  PASS = 1.6; // screens of scroll per passage (TR, 1.0, stays for ?legacy)
  rhythm = (() => {
    const R = {};
    try {
      const q = new URLSearchParams(window.location.search);
      [['hold', 0.02, 2], ['drift', 0, 0.3], ['tr', 0.3, 3]].forEach(([k, lo, hi]) => {
        const v = parseFloat(q.get(k));
        if (isFinite(v)) R[k] = Math.max(lo, Math.min(hi, v));
      });
    } catch (e) {
      /* no location: defaults */
    }
    return R;
  })();
  track(vh) {
    const hs = [], he = [], R = this.legacy ? {} : this.rhythm;
    const tr = this.legacy ? this.TR : R.tr ?? this.PASS;
    let y = 0;
    this.ST.forEach((s, i) => {
      if (i > 0) y += tr * vh;
      hs.push(y);
      y += (this.legacy ? s.hold : R.hold ?? this.HOLD[i]) * vh;
      he.push(y);
    });
    return { hs: hs, he: he, maxS: y, d: this.legacy ? 0 : R.drift ?? this.DRIFT };
  }
  segAt(ys) {
    const T = this.T, n = this.ST.length;
    for (let i = 0; i < n; i++) {
      if (ys <= T.he[i]) {
        if (i === 0 || ys >= T.hs[i]) return { hold: true, i: i, j: i, t: 0 };
        const t = (ys - T.he[i - 1]) / Math.max(1, T.hs[i] - T.he[i - 1]);
        return { hold: false, i: i - 1, j: i, t: t };
      }
    }
    return { hold: true, i: n - 1, j: n - 1, t: 0 };
  }
  // Camera between stations. "e" blends station ia into ib. With drift d, a hold creeps from 0 to d toward the next
  // station, and a passage runs from d to 1 along a cubic Hermite whose end slopes match the creep speed of the hold
  // before and after it: the camera never stops while the scroll moves. (d = 0 is a plain ease in/out.)
  pose(ys) {
    const S = this.segAt(ys), T = this.T, n = this.ST.length, t = S.t;
    let ia = S.i, ib = S.j, e;
    if (this.legacy) e = t * t * t * (t * (t * 6 - 15) + 10);
    else {
      const d = T.d || 0, len = (k) => Math.max(1, T.he[k] - T.hs[k]);
      if (S.hold) {
        e = 0;
        if (d > 0 && S.i < n - 1) {
          ib = S.i + 1;
          e = d * Math.max(0, Math.min(1, (ys - T.hs[S.i]) / len(S.i)));
        }
      } else {
        const tr = Math.max(1, T.hs[S.j] - T.he[S.i]);
        const slope = (k) => (d > 0 ? Math.min(1.5, (d * tr) / (len(k) * (1 - d))) : 0);
        const m0 = slope(S.i), m1 = S.j < n - 1 ? slope(S.j) : 0, t2 = t * t, t3 = t2 * t;
        e = d + (1 - d) * (3 * t2 - 2 * t3 + m0 * (t3 - 2 * t2 + t) + m1 * (t3 - t2));
      }
    }
    const a = this.ST[ia], b = this.ST[ib];
    const La = ia === 0 ? this.heroL : a.L, Lb = ib === 0 ? this.heroL : b.L;
    const alt = Math.exp(Math.log(a.alt) + (Math.log(b.alt) - Math.log(a.alt)) * e);
    return { S: S, e: e, L: La + (Lb - La) * e, aU: a.aU + (b.aU - a.aU) * e, n: a.n + (b.n - a.n) * e, alt: alt };
  }
  geo(P, ys) {
    const vw = this.state.vw || 1440, vh = this.state.vh || 900;
    const cl = (v) => Math.max(0, Math.min(1, v)), sm = (t) => t * t * (3 - 2 * t);
    const s = Math.max(0.71875, Math.min(1, (vw + 300) / 2400));
    const p = this.T.maxS > 1 ? cl(ys / this.T.maxS) : 0;
    const a = P.aU, n = P.n;
    const apex0 = 575 + 27 * s;
    const apexE = Math.min(Math.max(0.64 * vh, apex0 + 24), 0.6 * vh + 80);
    // looking down at the cloud sea: the anchor tuft (the "site" node) sits at ~90% of the viewport
    const apexD = 0.9 * vh - 642.5 * s;
    const apexL = apex0 + (apexD - apex0) * P.L;
    return {
      vw: vw, vh: vh, s: s, p: p, a: a, n: n, L: P.L, apex0: apex0,
      apex: apexL + (apexE - apexL) * a,
      Rc: a > 0.001 ? 2.2 * vw / a : 0,
      // px per km of altitude at the limb (the planet's curve is the Earth's 6371 km radius); short screens get half,
      // so the atmosphere and the defence layers drawn on it stay clear of the panels
      km: a > 0.001 ? (2.2 * vw / a / 6371) * (vh < 700 ? 0.5 : 1) : 0,
      c: 1 + 1.6 * a,
      cs: 1 + 4 * a,
      drift: this.layers ? 240 * p : 0,
      tilt: 0.012 * this.cam * a,
      E: 1 - sm(cl((n - 0.55) / 0.45)),
      T: -0.5 * vw + 2.0 * vw * sm(cl(n / 0.8)),
      w: 0.45 * vw,
      stars: sm(cl((a - 0.15) / 0.55)) * (1 - sm(cl((n - 0.9) / 0.1))),
      moon: 0,
      end: 1,
      re: 0
    };
  }
  limbY(G, x) {
    const dx = x - G.vw / 2;
    const sag = G.Rc > 0 ? G.Rc - Math.sqrt(Math.max(G.Rc * G.Rc - dx * dx, 0)) : 0;
    return G.apex + sag + G.tilt * dx;
  }
  // Wide layout: panels hang from the scene. Phones, and any screen too short for that (landscape phones), stack the
  // text and the panel instead (journey.css, max-width 899 and the landscape max-height 500 block).
  isWide(W, H) {
    return W >= 900 && !(H <= 500 && W > H);
  }
  // Right gutter of the panels: clear of the altitude rail (≥1400) and, on very wide screens, close to the content
  // column (--mx) instead of drifting to the far edge.
  gutR(W) {
    return W >= 1400 ? Math.max(190, Math.max(32, W / 2 - 608) - 160) : 24;
  }
  hub(G) {
    const x = G.vw / 2 + 609.5 * G.s - G.drift * (0.3 + 0.7 * 0.838);
    return { x: x, y: this.limbY(G, x) + (575 + 669.5 * G.s - G.apex0) / G.c };
  }

  // ---------------------------------------------------------------- scene (content follows the camera)
  setO(el, v) {
    if (!el) return;
    const o = v.toFixed(3);
    if (el.style.opacity !== o) el.style.opacity = o;
  }
  place(el, left, top, bottom) {
    if (!el) return;
    const key = Math.round(left) + '|' + (top == null ? '' : Math.round(top)) + '|' + (bottom == null ? '' : Math.round(bottom));
    if (el._pk === key) return;
    el._pk = key;
    el.style.left = Math.round(left) + 'px';
    el.style.top = top == null ? 'auto' : Math.round(top) + 'px';
    el.style.bottom = bottom == null ? 'auto' : Math.round(bottom) + 'px';
  }
  // Começar: the testimonial sits between the planet's rim and the "também fazemos" strip. The rim and the step labels
  // under it are drawn in the fx canvas (drawEnd), so only the engine knows where they are: when the quote would touch
  // them, it steps out (data-rim, which React leaves alone) instead of covering the route. The label of any step can be
  // in focus, so all four count, and the quote does not blink as the steps advance.
  fitEndProof(G, W) {
    const q = this.endQ;
    if (!q) return;
    let floor = Math.max(this.limbY(G, q.l), this.limbY(G, q.r)) + 10;
    [0.2, 0.4, 0.6, 0.8].forEach((f) => {
      const x = W * f;
      if (x + 100 > q.l && x - 100 < q.r) floor = Math.max(floor, this.limbY(G, x) + 33 + 8);
    });
    const off = floor > q.t ? '0' : '';
    if (q.el.dataset.rim !== off) {
      if (off) q.el.dataset.rim = off;
      else delete q.el.dataset.rim;
    }
  }
  unplace(el) {
    if (!el || el._pk === 'm') return;
    el._pk = 'm';
    el.style.left = '';
    el.style.top = '';
    el.style.bottom = '';
  }
  moveSat(el, x, y) {
    if (!el) return;
    const tr = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    if (el.style.transform !== tr) el.style.transform = tr;
  }
  leader(o, x0, y0, x1, y1) {
    if (!o) return;
    const f = (v) => v.toFixed(1), d = 'M' + f(x0) + ' ' + f(y0) + ' L' + f(x1) + ' ' + f(y1);
    // Any SVG attribute write, even with the same value, costs a layout: write only when the line moved.
    if (o._d === d) return;
    o._d = d;
    if (o.u) {
      o.u.setAttribute('d', d);
      o.l.setAttribute('d', d);
    }
    ['halo', 'ring', 'dot'].forEach((k) => {
      if (!o[k]) return;
      o[k].setAttribute('cx', f(x0));
      o[k].setAttribute('cy', f(y0));
    });
    if (o.end) {
      o.end.setAttribute('cx', f(x1));
      o.end.setAttribute('cy', f(y1));
    }
    if (o.lab) o.lab.setAttribute('transform', 'translate(' + f(x0 + 18) + ' ' + f(y0) + ')');
  }
  // Warm-up (see warmQ): once the stage is settled and the scroll has rested for a second, each station that is
  // not on screen is drawn for 6 frames, one after the other; it pauses while the visitor scrolls.
  warmStep(vis) {
    if (this.legacy) return -1;
    const now = performance.now();
    if (this.warmQ === null) {
      if (this.state.intro || !(this.state.settled || this.reduce) || now - this.scT < 1000) return -1;
      this.warmQ = [0, 1, 2, 3, 4].filter((i) => vis[i] === 0);
      this.warmF = 0;
    }
    while (this.warmQ.length && vis[this.warmQ[0]] > 0) {
      this.warmQ.shift();
      this.warmF = 0;
    }
    if (!this.warmQ.length || now - this.scT < 400) return -1;
    const i = this.warmQ[0];
    if (++this.warmF >= 6) {
      this.warmQ.shift();
      this.warmF = 0;
    }
    return i;
  }
  updateScene(P, G, dt) {
    const S = P.S, W = G.vw, H = G.vh;
    const cl = (v) => Math.max(0, Math.min(1, v)), sm = (t) => t * t * (3 - 2 * t);
    const vis = [0, 0, 0, 0, 0];
    if (S.hold) vis[S.i] = 1;
    else {
      vis[S.i] = 1 - sm(cl(S.t / 0.35));
      vis[S.j] = sm(cl((S.t - 0.65) / 0.35));
    }
    const secs = [this.s0, this.s1, this.s2, this.s3, this.s4];
    const wi = this.warmStep(vis);
    for (let i = 0; i < 5; i++) {
      const el = secs[i];
      if (!el) continue;
      // the station being warmed up shows at 0.4% (under one step of 8-bit colour): drawn, never seen
      const v = i === wi && vis[i] === 0 ? 0.004 : vis[i];
      const dy = this.reduce ? 0 : (i === S.i && !S.hold ? -1 : 1) * (1 - v) * 26;
      const key = v.toFixed(3) + '|' + dy.toFixed(1);
      if (el._vk === key) continue;
      el._vk = key;
      el.style.opacity = v.toFixed(3);
      el.style.transform = Math.abs(dy) > 0.05 ? 'translate3d(0,' + dy.toFixed(1) + 'px,0)' : 'none';
      el.style.pointerEvents = v > 0.5 ? 'auto' : 'none';
      // Fully faded out: pause its endless CSS animations and drop its compositor layer (see .sec.off).
      // Not `visibility:hidden` — keyboard focus must still reach a hidden station (onFocus brings it in).
      if (!this.legacy) el.classList.toggle('off', v === 0);
    }
    const wide = this.isWide(W, H), short = H < 700, ov = this.ovP || {}, gut = this.gutR(W);
    const tbR = this.tbR || [0, 0, 0, 0, 0];
    if (wide) {
      // 1 · Site: the panel grows out of the cloud node ("seu site, no ar")
      if (vis[1] > 0.001) {
        const hb = this.hub(G), nx = hb.x, ny = hb.y - 10;
        const pw = (this.p1 && this.p1.offsetWidth) || 420;
        const left = Math.max(tbR[1] + 24, Math.min(nx - 302, W - pw - gut));
        const pb = ny - (short ? 90 : 100);
        this.place(this.p1, left, null, H - pb);
        this.leader(ov['1'], nx, ny, Math.max(left + 16, Math.min(left + pw - 16, nx - 50)), pb);
      }
      // 2 · Cibersegurança: the sky belongs to the threats, so the panel sits on the planet, under the rim, and its
      // leader climbs to the defence layer in focus. Only when the screen is too short for that does it ride up over
      // the layers (never past the bottom edge).
      if (vis[2] > 0.001 && G.Rc > 0) {
        const Lg = this.layGeo(G);
        const nx = W * 0.83, ny = this.arcY(Lg, this.lay, nx);
        const pw = (this.p2 && this.p2.offsetWidth) || 400, ph = (this.p2 && this.p2.offsetHeight) || 260;
        const left = Math.max(tbR[2] + 16, Math.min(nx - 312, W - pw - gut));
        const lx = Math.max(left + 16, Math.min(left + pw - 16, nx - 40));
        const top = Math.max((this.hdrH || 64) + 10, Math.min(this.limbY(G, nx) + 34, H - ph - 24));
        this.place(this.p2, left, top, null);
        this.leader(ov['2'], nx, ny, lx, top);
      }
      // 3 · Agente de IA: the agent is a satellite between the text and the panel, its systems ride nearby orbits
      if (vis[3] > 0.001 && G.Rc > 0) this.placeAgent(G, W, H, short, tbR, ov);
      // 4 · Começar: the project panel on the right; the steps light up the planet's rim (drawn in the fx canvas)
      if (vis[4] > 0.001) {
        const p = this.p4, pw = (p && p.offsetWidth) || 384, ph = (p && p.offsetHeight) || 330;
        const pl = Math.max((tbR[4] || 0) + 24, W - pw - gut);
        this.place(p, pl, Math.max((this.hdrH || 64) + 10, Math.min(H * 0.22, this.limbY(G, pl) - 24 - ph)), null);
        this.fitEndProof(G, W);
      }
    } else {
      this.unplace(this.p1);
      this.unplace(this.p2);
      this.unplace(this.p3);
      this.unplace(this.p4);
      this.ag = null;
    }
    for (let i = 1; i <= 4; i++) this.setO(ov[String(i)] && ov[String(i)].g, wide ? vis[i] : 0);
    // HUD
    const k = S.hold ? S.i : S.t < 0.5 ? S.i : S.j;
    if (k !== this.k) {
      this.k = k;
      this.onStation(k);
    }
    const alt = Math.round(P.alt) + ' km';
    if (alt !== this.altTxt) {
      this.altTxt = alt;
      const a1 = this.railEl && this.railEl.querySelector('[data-k="alt"]');
      const a2 = this.pillEl && this.pillEl.querySelector('[data-k="pa"]');
      if (a1) a1.textContent = alt;
      if (a2) a2.textContent = alt;
    }
    this.vis = vis;
    // the security station tours its layers until the visitor picks one
    if (vis[2] > 0.95 && this.layPicked < 0 && !this.state.intro) {
      this.layT += dt;
      if (this.layT > 4.2) this.setLayer((this.lay + 1) % 3, false);
    }
    // the site station tours the kinds of site by itself until the visitor picks one
    if (vis[1] > 0.95 && this.tyPicked < 0 && !this.state.intro) {
      this.tyT += dt;
      if (this.tyT > 3.6) this.setType((this.ty + 1) % this.TY.length, false);
    }
    // the agent station plays one conversation at a time
    this.runTask(dt, vis[3]);
    this.runStep(dt, vis[4]);
    // where the visitor lingers is remembered, silently: it only picks the topic of the agent and of the closing invitation
    if (S.hold && !this.state.intro && S.i >= 1 && S.i <= 3) this.dwell[S.i] += dt;
  }
  // The three layers sit on the real boundaries of the atmosphere the stage paints (limbAt in shader.js):
  // Prevenção at the mesopause (85 km), Detecção at the stratopause (50 km), Resposta at the tropopause (15 km).
  layGeo(G) {
    return { cx: G.vw / 2, cy: G.apex + G.Rc, r: [85, 50, 15].map((h) => G.Rc + h * G.km) };
  }
  arcY(L, i, x) {
    const r = L.r[i], dx = x - L.cx;
    return L.cy - Math.sqrt(Math.max(r * r - dx * dx, 0));
  }
  setLayer(i, user) {
    this.lay = i;
    this.layT = 0;
    if (user) this.layPicked = i;
    this.emit('jr:sel', { kind: 'lay', i: i, user: !!user });
    if (!this.p2) return;
    Array.from(this.p2.querySelectorAll('[data-lay]')).forEach((el) => {
      const on = +el.getAttribute('data-lay') === i;
      el.classList.toggle('on', on);
      el.setAttribute('aria-selected', on ? 'true' : 'false');
    });
  }
  spawn(G, L, at) {
    if (!G || !L || this.thr.length > 8) return;
    const W = G.vw;
    let x0, y0, tx;
    if (at && at.y < this.arcY(L, 0, at.x) - 24) {
      x0 = at.x;
      y0 = at.y;
      tx = at.x - 40 - Math.random() * 60;
    } else if (at) {
      x0 = at.x + 160;
      y0 = (this.hdrH || 64) + 10;
      tx = at.x;
    } else {
      // threats appear in the open sky to the right of the text and come down at a slant
      const lo = Math.max(W * 0.5, ((this.tbR && this.tbR[2]) || 0) + 40);
      tx = lo + Math.random() * Math.max(40, W * 0.97 - lo);
      x0 = tx + W * (0.1 + Math.random() * 0.2);
      y0 = (this.hdrH || 64) + 16 + Math.random() * 90;
    }
    const ty = this.arcY(L, 2, tx) + 40;
    const dx = tx - x0, dy = ty - y0, len = Math.max(1, Math.hypot(dx, dy)), sp = at ? 720 : 380 + Math.random() * 260;
    const r = Math.random();
    const stop = at ? (r < 0.5 ? 0 : r < 0.85 ? 1 : 2) : (r < 0.62 ? 0 : r < 0.89 ? 1 : 2);
    this.thr.push({ x: x0, y: y0, age: 0, vx: dx / len * sp, vy: dy / len * sp, stop: stop, len: 0.3 + Math.random() * 0.14, user: !!at, type: this.THR[Math.floor(Math.random() * this.THR.length)] });
  }
  impact(m, layer, L) {
    const phi = Math.asin(Math.max(-1, Math.min(1, (m.x - L.cx) / L.r[layer])));
    const x = L.cx + L.r[layer] * Math.sin(phi), y = L.cy - L.r[layer] * Math.cos(phi);
    this.fla.push({ x: x, y: y, phi: phi, layer: layer, t: 0 });
    if (this.fla.length > 8) this.fla.shift();
    for (let i = 0; i < 7; i++) {
      const a = -Math.PI / 2 + phi + (Math.random() - 0.5) * 2.4, v = 40 + Math.random() * 100;
      this.spk.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0 });
    }
    if (this.spk.length > 70) this.spk.splice(0, this.spk.length - 70);
    if (m.user || Math.random() < 0.55) {
      this.tags.push({ x: x, y: y, t: 0, txt: m.type });
      if (this.tags.length > 4) this.tags.shift();
    }
    if (m.user) this.attacks += 1;
    this.emit('jr:stop', { type: m.type, layer: layer, user: !!m.user });
    const name = this.LAY[layer][0];
    this.setText(this.p2, 'last', m.user ? 'Seu ataque de ' + m.type + ' parou na ' + name + '.' : 'Ataque de ' + m.type + ' parado na ' + name + '.');
  }
  drawFx(G, dt) {
    const cv = this.fxEl, ctx = this.fxCtx;
    if (!cv || !ctx || !G) return;
    const vis = this.vis || [0, 0, 0, 0, 0];
    const v2 = G.Rc > 0 ? vis[2] : 0, v3 = G.Rc > 0 && this.ag ? vis[3] : 0, v4 = G.Rc > 0 && this.isWide(G.vw, G.vh) ? vis[4] : 0;
    if (v2 < 0.01 && this.secOn) {
      this.secOn = false;
      this.thr = [];
      this.fla = [];
      this.spk = [];
      this.tags = [];
    }
    if (v3 < 0.01 && this.agOn) {
      this.agOn = false;
      this.bm = null;
      this.rp = [];
    }
    if (v2 < 0.01 && v3 < 0.01 && v4 < 0.01) {
      if (this.fxOn) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        this.fxOn = false;
      }
      return;
    }
    this.fxOn = true;
    this.fxClock += dt;
    const W = G.vw, H = G.vh, D = Math.min(window.devicePixelRatio || 1, 1.5);
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) {
      cv.width = Math.round(W * D);
      cv.height = Math.round(H * D);
    }
    ctx.setTransform(D, 0, 0, D, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (v2 >= 0.01) {
      this.secOn = true;
      this.drawSec(ctx, G, v2, dt);
    }
    if (v3 >= 0.01) {
      this.agOn = true;
      this.drawAgent(ctx, G, v3, dt);
    }
    if (v4 >= 0.01) this.drawEnd(ctx, G, v4, dt);
    ctx.globalAlpha = 1;
  }
  drawSec(ctx, G, v, dt) {
    const W = G.vw, H = G.vh;
    ctx.globalAlpha = v;
    const L = this.layGeo(G);
    const half = Math.asin(Math.min(1, (W / 2 + 40) / L.r[0]));
    const A0 = -Math.PI / 2 - half, A1 = -Math.PI / 2 + half;
    // the three layers: a soft band and a thin edge each; the one in focus is brighter and a light runs along it
    for (let i = 0; i < 3; i++) {
      const sel = i === this.lay, base = [0.22, 0.3, 0.4][i] * (sel ? 1.9 : 1);
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(L.cx, L.cy, L.r[i], A0, A1);
      ctx.lineWidth = [18, 12, 8][i];
      ctx.strokeStyle = 'rgba(150,195,255,' + (base * 0.17).toFixed(3) + ')';
      ctx.stroke();
      ctx.setLineDash(i === 0 ? [3, 9] : i === 1 ? [16, 6] : []);
      ctx.lineWidth = sel ? 1.5 : 1;
      ctx.strokeStyle = 'rgba(222,235,255,' + Math.min(0.92, base).toFixed(3) + ')';
      ctx.stroke();
    }
    ctx.setLineDash([]);
    const sel = this.lay, rs = L.r[sel];
    const sx = ((this.fxClock * 220) % (W + 400)) - 200, sphi = Math.asin(Math.max(-1, Math.min(1, (sx - L.cx) / rs)));
    ctx.save();
    ctx.shadowColor = 'rgba(190,215,255,0.95)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(L.cx, L.cy, rs, -Math.PI / 2 + sphi - 70 / rs, -Math.PI / 2 + sphi + 70 / rs);
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(240,246,255,0.75)';
    ctx.stroke();
    ctx.restore();
    // (no layer names on the canvas: the panel names them, and the scene is left to the threats)
    if (this.reduce) {
      ctx.globalAlpha = 1;
      return;
    }
    // new threats keep coming while the station is on screen
    this.fxT -= dt;
    if (this.fxT <= 0) {
      this.spawn(G, L, null);
      this.fxT = 0.45 + Math.random() * 0.9;
    }
    // the visitor's pointer reinforces the outer layer right under it
    let near = null;
    if (this.px != null && this.py != null) {
      const oy = this.arcY(L, 0, this.px);
      if (this.py < oy + 30 && oy - this.py < 240) near = { x: this.px, y: oy };
    }
    if (near) {
      const g = ctx.createRadialGradient(near.x, near.y, 0, near.x, near.y, 150);
      g.addColorStop(0, 'rgba(210,230,255,0.32)');
      g.addColorStop(1, 'rgba(210,230,255,0)');
      ctx.save();
      ctx.translate(near.x, near.y);
      ctx.scale(1, 0.2);
      ctx.translate(-near.x, -near.y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(near.x, near.y, 150, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
    for (let k = this.thr.length - 1; k >= 0; k--) {
      const m = this.thr[k];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      const stop = near && Math.hypot(m.x - near.x, m.y - near.y) < 170 ? 0 : m.stop;
      if (Math.hypot(m.x - L.cx, m.y - L.cy) <= L.r[stop]) {
        this.impact(m, stop, L);
        this.thr.splice(k, 1);
        continue;
      }
      if (m.y > H + 80 || m.x < -200) {
        this.thr.splice(k, 1);
        continue;
      }
      // the threat is the star of this station: a long warm trail (a wide faint glow under a bright core),
      // a halo around the head and a white-hot point
      m.age += dt;
      const fa = Math.min(1, m.age / 0.25);
      const tl = m.len * fa, tx = m.x - m.vx * tl, ty = m.y - m.vy * tl;
      const w = m.user ? 1.35 : 1;
      ctx.lineCap = 'round';
      const gw = ctx.createLinearGradient(tx, ty, m.x, m.y);
      gw.addColorStop(0, 'rgba(255,120,60,0)');
      gw.addColorStop(1, 'rgba(255,150,90,' + (0.28 * fa).toFixed(3) + ')');
      ctx.strokeStyle = gw;
      ctx.lineWidth = 7 * w;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      const g = ctx.createLinearGradient(tx, ty, m.x, m.y);
      g.addColorStop(0, 'rgba(255,170,110,0)');
      g.addColorStop(0.65, 'rgba(255,196,150,' + (0.6 * fa).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,255,255,' + fa.toFixed(3) + ')');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2.4 * w;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(m.x, m.y);
      ctx.stroke();
      const hr = 13 * w, hg = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, hr);
      hg.addColorStop(0, 'rgba(255,214,170,' + (0.75 * fa).toFixed(3) + ')');
      hg.addColorStop(1, 'rgba(255,150,90,0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(m.x, m.y, hr, 0, 6.283);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(m.x, m.y, 2.6 * w, 0, 6.283);
      ctx.fill();
    }
    // impacts: a flash on the layer, a short glow along it, sparks
    for (let k = this.fla.length - 1; k >= 0; k--) {
      const f = this.fla[k];
      f.t += dt;
      const e = f.t / 0.9;
      if (e >= 1) {
        this.fla.splice(k, 1);
        continue;
      }
      const r = L.r[f.layer];
      ctx.beginPath();
      ctx.arc(L.cx, L.cy, r, -Math.PI / 2 + f.phi - (30 + 90 * e) / r, -Math.PI / 2 + f.phi + (30 + 90 * e) / r);
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = 'rgba(235,244,255,' + (0.85 * (1 - e)).toFixed(3) + ')';
      ctx.stroke();
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 26 + 30 * e);
      g.addColorStop(0, 'rgba(255,250,240,' + (0.9 * (1 - e)).toFixed(3) + ')');
      g.addColorStop(0.4, 'rgba(255,226,190,' + (0.35 * (1 - e)).toFixed(3) + ')');
      g.addColorStop(1, 'rgba(255,226,190,0)');
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.phi);
      ctx.scale(1, 0.32);
      ctx.translate(-f.x, -f.y);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, 26 + 30 * e, 0, 6.283);
      ctx.fill();
      ctx.restore();
    }
    for (let k = this.spk.length - 1; k >= 0; k--) {
      const p = this.spk[k];
      p.t += dt;
      if (p.t > 0.6) {
        this.spk.splice(k, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 60 * dt;
      ctx.fillStyle = 'rgba(255,240,220,' + (1 - p.t / 0.6).toFixed(3) + ')';
      ctx.fillRect(p.x - 0.8, p.y - 0.8, 1.6, 1.6);
    }
    // the name of what was stopped, for a moment
    ctx.font = '600 10px ' + this.font;
    ctx.textAlign = 'center';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
    for (let k = this.tags.length - 1; k >= 0; k--) {
      const tg = this.tags[k];
      tg.t += dt;
      if (tg.t > 1.9) {
        this.tags.splice(k, 1);
        continue;
      }
      const a = tg.t < 0.2 ? tg.t / 0.2 : tg.t > 1.4 ? Math.max(0, 1 - (tg.t - 1.4) / 0.5) : 1;
      ctx.fillStyle = 'rgba(255,255,255,' + (0.88 * a).toFixed(3) + ')';
      ctx.fillText(tg.txt.toUpperCase(), tg.x, tg.y - 16 - tg.t * 10);
    }
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }
  // ---------------------------------------------------------------- agent station: one agent, one beam to the operation, one conversation at a time
  placeAgent(G, W, H, short, tbR, ov) {
    const p = this.p3, pw = (p && p.offsetWidth) || 384, ph = (p && p.offsetHeight) || 380;
    const sc = short ? 1.2 : 1.5, hdr = this.hdrH || 64;
    const lr = this.capR || tbR[3] || 0, hb = this.h2B || 0;
    const pl = Math.max(lr + 140, W - pw - this.gutR(W));
    // the agent sits between the list and the panel, below the heading, high enough for its beam to read
    const ax = (lr + pl) / 2, ly = this.limbY(G, ax);
    const ay = Math.min(ly - (short ? 96 : 120), Math.max(hb + 40 * sc, ly - H * (short ? 0.27 : 0.3)));
    this.moveSat(this.sat1, ax, ay);
    const top = Math.max(hdr + 10, Math.min(ay - ph * 0.35, this.limbY(G, pl) - 24 - ph));
    this.place(p, pl, top, null);
    this.leader(ov['3'], ax + 46 * sc, ay, pl, Math.max(top + 28, Math.min(top + ph - 28, ay)));
    this.ag = { a: { x: ax, y: ay }, d: { x: ax, y: ay + 24 * sc }, sc: sc, fd: short ? 24 : 46, ld: short ? 19 : 23 };
  }
  qEl(i) {
    return this.p3 ? this.p3.querySelector('[data-q="' + i + '"]') : null;
  }
  setTask(i, user) {
    this.tk = i;
    this.tkT = user ? -0.2 : -0.5;
    this.tkE = 0;
    this.bm = null;
    if (user) this.tkPicked = i;
    this.emit('jr:sel', { kind: 'tk', i: i, user: !!user });
    if (this.s3) {
      Array.from(this.s3.querySelectorAll('[data-tk]')).forEach((el) => {
        const on = +el.getAttribute('data-tk') === i;
        el.classList.toggle('on', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    const T = this.TK[i], K = { in: 'u', out: 'a', act: 't', next: 'n' };
    this.tkEv = this.buildEv(T);
    if (this.p3) {
      this.setText(this.p3, 'chn', T.chn);
      T.b.forEach((b, n) => {
        const el = this.qEl(n);
        if (!el) return;
        el.className = 'm ' + K[b[0]] + (this.reduce ? ' on' + (b[0] === 'act' ? ' ok' : '') : '');
        this.setText(this.p3, 'm' + n, b[0] === 'act' && !this.reduce ? b[3] : b[1]);
      });
    }
    if (user) this.setText(this.s3, 'msg', this.agentMsg());
  }
  // the beats of one conversation become timed events; the beam to the planet carries each of them
  buildEv(T) {
    const ev = [];
    const show = (n, cls) => {
      const el = this.qEl(n);
      if (!el) return;
      if (cls) el.classList.add(cls);
      el.classList.add('on');
    };
    let t = 0;
    T.b.forEach((b, n) => {
      if (b[0] === 'in') {
        ev.push([t, () => this.beam('up', 0.8, b[2], false)]);
        ev.push([t + 0.8, () => show(n)]);
        t += 1.6;
      } else if (b[0] === 'act') {
        ev.push([t, () => {
          show(n);
          this.beam('down', 0.6, b[2], false);
        }]);
        ev.push([t + 0.6, () => this.beam('up', 0.6, b[2], false)]);
        ev.push([t + 1.2, () => {
          const el = this.qEl(n);
          if (el) el.classList.add('ok');
          this.setText(this.p3, 'm' + n, b[1]);
        }]);
        t += 1.8;
      } else if (b[0] === 'out') {
        ev.push([t, () => show(n, 'typ')]);
        ev.push([t + 0.7, () => {
          const el = this.qEl(n);
          if (el) el.classList.remove('typ');
          this.beam('down', 0.8, b[2], false);
        }]);
        t += 1.9;
      } else {
        ev.push([t, () => {
          show(n);
          this.beam('down', 0.9, b[2], true);
        }]);
        t += 1.8;
      }
    });
    ev.push([t + 3.4, () => {
      if (this.tkPicked < 0) this.setTask((this.tk + 1) % this.TK.length, false);
    }]);
    return ev;
  }
  beam(dir, d, label, lit) {
    this.bm = { dir: dir, d: d, t: 0, lit: lit };
    this.bmL = label;
    this.bmLit = lit;
    this.bmHold = d + 1.4;
  }
  runTask(dt, vis) {
    if (this.reduce || this.state.intro || vis < 0.95 || !this.tkEv) return;
    this.tkT += dt;
    while (this.tkEv && this.tkE < this.tkEv.length && this.tkT >= this.tkEv[this.tkE][0]) {
      const f = this.tkEv[this.tkE][1];
      this.tkE += 1;
      f();
    }
  }
  drawAgent(ctx, G, v, dt) {
    const A = this.ag, still = !!this.reduce, B = A.a, T0 = A.d;
    const F = { x: B.x, y: this.limbY(G, B.x) + A.fd };
    ctx.globalAlpha = v;
    const k = A.sc / 1.5, gg = ctx.createRadialGradient(B.x, B.y, 0, B.x, B.y, 86 * k);
    gg.addColorStop(0, 'rgba(200,222,255,0.12)');
    gg.addColorStop(1, 'rgba(200,222,255,0)');
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(B.x, B.y, 86 * k, 0, 6.283);
    ctx.fill();
    // the pulse on the beam; an answer that lands leaves a ripple on the ground
    if (!still && this.bm) {
      this.bm.t += dt;
      if (this.bm.t >= this.bm.d) {
        if (this.bm.dir === 'down') this.rp.push({ t: 0, lit: this.bm.lit });
        this.bm = null;
      }
    }
    this.bmHold = Math.max(0, this.bmHold - dt);
    const on = !still && (!!this.bm || this.bmHold > 0);
    this.bmA += ((on ? 1 : 0) - this.bmA) * Math.min(1, dt * (on ? 8 : 2.5));
    const a = still ? 0 : this.bmA;
    // the thread between the agent and the operation: dotted at rest, a cone of light while it works
    ctx.setLineDash([2, 5]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(225,236,255,' + (0.3 + 0.35 * a).toFixed(3) + ')';
    ctx.beginPath();
    ctx.moveTo(T0.x, T0.y);
    ctx.lineTo(F.x, F.y);
    ctx.stroke();
    ctx.setLineDash([]);
    if (a > 0.01) {
      const g = ctx.createLinearGradient(0, T0.y, 0, F.y);
      g.addColorStop(0, 'rgba(210,228,255,0)');
      g.addColorStop(1, 'rgba(210,228,255,' + (0.2 * a).toFixed(3) + ')');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(T0.x - 2, T0.y);
      ctx.lineTo(F.x - 26, F.y);
      ctx.ellipse(F.x, F.y, 26, 7.5, 0, Math.PI, 0, true);
      ctx.lineTo(T0.x + 2, T0.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(245,249,255,' + (0.5 + 0.4 * a).toFixed(3) + ')';
    ctx.beginPath();
    ctx.ellipse(F.x, F.y, 12, 3.8, 0, 0, 6.283);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(F.x, F.y, 2.3, 0, 6.283);
    ctx.fill();
    for (let n = this.rp.length - 1; n >= 0; n--) {
      const r = this.rp[n];
      r.t += dt;
      const e = r.t / 1.1;
      if (e >= 1 || still) {
        this.rp.splice(n, 1);
        continue;
      }
      const R = 10 + 46 * e;
      ctx.strokeStyle = 'rgba(240,246,255,' + (0.85 * (1 - e)).toFixed(3) + ')';
      ctx.lineWidth = r.lit ? 1.6 : 1.2;
      ctx.beginPath();
      ctx.ellipse(F.x, F.y, R, R * 0.3, 0, 0, 6.283);
      ctx.stroke();
    }
    if (!still && this.bm) {
      const m = this.bm, u = Math.min(1, m.t / m.d), e = u * u * (3 - 2 * u), eb = Math.max(0, e - 0.22);
      const p0 = m.dir === 'down' ? T0 : F, p1 = m.dir === 'down' ? F : T0;
      const x = p0.x, y = p0.y + (p1.y - p0.y) * e, ty = p0.y + (p1.y - p0.y) * eb;
      const g = ctx.createLinearGradient(x, ty, x, y + 0.01);
      g.addColorStop(0, 'rgba(225,236,255,0)');
      g.addColorStop(1, 'rgba(245,249,255,0.9)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, ty);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.save();
      ctx.shadowColor = 'rgba(220,234,255,0.95)';
      ctx.shadowBlur = 9;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, 6.283);
      ctx.fill();
      ctx.restore();
      if (m.lit) {
        // the next step, which nobody asked for yet: a ring around the pulse
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, 6.283);
        ctx.stroke();
      }
    }
    // one label at the foot of the beam: what the agent is touching now, or the operation itself at rest
    ctx.font = '600 10px ' + this.font;
    ctx.textAlign = 'center';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
    const pill = (txt, al, lit) => {
      const w = ctx.measureText(txt).width + 16, y = F.y + A.ld;
      ctx.globalAlpha = v * al;
      ctx.fillStyle = lit ? 'rgba(240,245,255,0.95)' : 'rgba(5,8,20,0.8)';
      ctx.strokeStyle = lit ? '#ffffff' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(F.x - w / 2, y - 10, w, 20, 10);
      else ctx.rect(F.x - w / 2, y - 10, w, 20);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = lit ? '#0b0f21' : '#ffffff';
      ctx.fillText(txt, F.x + 0.7, y + 3.5);
    };
    if (a < 0.99) pill('SUA OPERAÇÃO', 1 - a, false);
    if (a > 0.01 && this.bmL) pill(this.bmL, a, this.bmLit);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }
  // ---------------------------------------------------------------- closing station: the visitor's project, step by step
  // the visitor's project, from what they picked along the way (or one item from each front)
  project() {
    const f = this.topic();
    if (f === 1) {
      const i = this.tyPicked >= 0 ? this.tyPicked : 0;
      return { t: ['Site institucional', 'Loja virtual', 'Plataforma', 'Landing page'][i], w: this.TY[i].slice(1) };
    }
    if (f === 2) {
      const L = ['Corrigir os riscos mais urgentes', 'Monitoramento 24 horas por dia', 'Plano de resposta a incidentes'];
      const k = this.layPicked >= 0 ? this.layPicked : 0;
      return { t: 'Segurança em camadas', w: [L[k]].concat(L.filter((x, j) => j !== k)) };
    }
    if (f === 3) {
      const A = [
        ['Agente no WhatsApp', 'Integração com o ERP', 'Lembretes automáticos'],
        ['Agente no chat do site', 'Integração com o CRM', 'Agenda do comercial'],
        ['Rotinas da equipe mapeadas', 'Integração com o ERP', 'Relatórios automáticos'],
        ['Alertas de vencimento', 'Integração com o ERP', 'Avisos para a equipe']
      ];
      return { t: 'Agente de IA', w: this.tkPicked >= 0 ? A[this.tkPicked] : ['Atendimentos que se repetem', 'Integração com os seus sistemas', 'Agente treinado e no ar'] };
    }
    return { t: 'Site, segurança e IA', w: ['Site rápido e fácil de achar', 'Segurança em camadas', 'Agente de IA no atendimento'] };
  }
  fillProject() {
    const P = (this.prj = this.project());
    this.setText(this.p4, 'pt', P.t);
    for (let n = 0; n < 3; n++) this.setText(this.p4, 'w' + n, P.w[n]);
  }
  setStep(i, user) {
    this.sp = i;
    this.spT = user ? -0.1 : -0.3;
    this.spE = 0;
    if (user) this.spPicked = i;
    if (this.s4) {
      Array.from(this.s4.querySelectorAll('[data-sp]')).forEach((el) => {
        const on = +el.getAttribute('data-sp') === i;
        el.classList.toggle('on', on);
        el.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    }
    this.spEv = this.buildStepEv(i);
    if (this.reduce) {
      this.spEv.forEach((e) => {
        if (!e[2]) e[1]();
      });
      this.spE = this.spEv.length;
    }
  }
  buildStepEv(i) {
    const S = this.STP[i], ev = [];
    const rows = this.p4 ? Array.from(this.p4.querySelectorAll('[data-w]')) : [];
    ev.push([0, () => {
      this.setText(this.p4, 'ps', 'Etapa ' + (i + 1) + ' de 4 · ' + S.n);
      this.setText(this.p4, 'pn', i === 0 ? this.ctaP || 'Em 30 minutos, entendemos a sua operação e indicamos por onde começar.' : S.note);
      rows.forEach((r) => r.classList.toggle('on', i !== 0));
    }]);
    rows.forEach((r, n) => {
      ev.push([0.25 + n * 0.3, () => {
        r.classList.add('on');
        const c = r.querySelector('.wc');
        if (!c) return;
        c.className = 'wc ' + S.c[n][1];
        c.textContent = S.c[n][0];
      }]);
    });
    ev.push([5.4, () => {
      if (this.spPicked < 0) this.setStep((this.sp + 1) % this.STP.length, false);
    }, true]);
    return ev;
  }
  runStep(dt, vis) {
    if (this.reduce || this.state.intro || vis < 0.95 || !this.spEv) return;
    this.spT += dt;
    while (this.spEv && this.spE < this.spEv.length && this.spT >= this.spEv[this.spE][0]) {
      const f = this.spEv[this.spE][1];
      this.spE += 1;
      f();
    }
  }
  // the planet's rim is the progress bar: dawn light up to the step in focus, four marks, one label
  drawEnd(ctx, G, v, dt) {
    const W = G.vw, still = !!this.reduce, xs = [0.2, 0.4, 0.6, 0.8].map((f) => W * f);
    const x0 = W * 0.03, x1 = W * 0.97, tgt = this.sp === 3 ? x1 : xs[this.sp];
    this.spX = still || !this.spX ? tgt : this.spX + (tgt - this.spX) * Math.min(1, dt * 2.6);
    const Y = (x) => this.limbY(G, x) - 1;
    const path = (a, b) => {
      ctx.beginPath();
      for (let x = a; x <= b + 0.1; x += 8) {
        if (x === a) ctx.moveTo(x, Y(x));
        else ctx.lineTo(x, Y(x));
      }
    };
    ctx.globalAlpha = v;
    // the way ahead: a dotted rim
    ctx.setLineDash([2, 6]);
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = 'rgba(230,238,255,0.35)';
    path(Math.max(x0, this.spX), x1);
    ctx.stroke();
    ctx.setLineDash([]);
    // the way done: dawn light along the rim
    if (this.spX > x0 + 4) {
      const g = ctx.createLinearGradient(x0, 0, this.spX, 0);
      g.addColorStop(0, 'rgba(255,244,228,0)');
      g.addColorStop(Math.min(0.5, 80 / Math.max(1, this.spX - x0)), 'rgba(255,244,228,0.9)');
      g.addColorStop(1, 'rgba(255,250,240,1)');
      ctx.save();
      ctx.shadowColor = 'rgba(255,232,206,0.9)';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      path(x0, this.spX);
      ctx.stroke();
      ctx.restore();
    }
    // continuous operation: a light keeps going around
    if (this.sp === 3 && !still) {
      const sx = x0 + ((this.fxClock * 240) % (x1 - x0));
      ctx.save();
      ctx.shadowColor = 'rgba(255,255,255,0.95)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = 'rgba(255,255,255,0.95)';
      ctx.lineWidth = 2.6;
      path(Math.max(x0, sx - 34), Math.min(x1, sx + 34));
      ctx.stroke();
      ctx.restore();
    }
    // the four steps on the rim
    xs.forEach((x, i) => {
      const y = Y(x), done = i < this.sp || this.sp === 3;
      ctx.lineWidth = 1.5;
      if (i === this.sp) {
        const pu = still ? 0 : (this.fxClock % 1.6) / 1.6;
        ctx.strokeStyle = 'rgba(255,255,255,' + (0.6 * (1 - pu)).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(x, y, 7 + 10 * pu, 0, 6.283);
        ctx.stroke();
        ctx.fillStyle = '#0b0f21';
        ctx.strokeStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 6.5, 0, 6.283);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(x, y, 2.8, 0, 6.283);
        ctx.fill();
      } else {
        ctx.fillStyle = done ? '#ffffff' : '#0b0f21';
        ctx.strokeStyle = done ? '#ffffff' : 'rgba(255,255,255,0.5)';
        ctx.beginPath();
        ctx.arc(x, y, 4, 0, 6.283);
        ctx.fill();
        ctx.stroke();
      }
    });
    // one label, under the step in focus
    const lab = ['01 · DIAGNÓSTICO', '02 · MAPEAMENTO', '03 · IMPLEMENTAÇÃO', '04 · OPERAÇÃO CONTÍNUA ↻'][this.sp];
    ctx.font = '600 10px ' + this.font;
    ctx.textAlign = 'center';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.4px';
    const lx = xs[this.sp], ly = Y(lx) + 24, w = ctx.measureText(lab).width + 16;
    ctx.fillStyle = 'rgba(5,8,20,0.8)';
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(lx - w / 2, ly - 10, w, 20, 10);
    else ctx.rect(lx - w / 2, ly - 10, w, 20);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(lab, lx + 0.7, ly + 3.5);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.globalAlpha = 1;
  }
  updateStills(P) {
    const S = P.S, w = [0, 0, 0, 0, 0], t = S.t;
    w[S.i] = 1;
    if (!S.hold) w[S.j] = t * t * t * (t * (t * 6 - 15) + 10);
    (this.fbImgs || []).forEach((im, i) => this.setO(im, w[i]));
  }
  onStation(k) {
    const st = this.ST[k];
    if (this.railEl) {
      Array.from(this.railEl.querySelectorAll('[data-m]')).forEach((b, i) => {
        const on = i === st.rail;
        b.classList.toggle('on', on);
        if (on) b.setAttribute('aria-current', 'step');
        else b.removeAttribute('aria-current');
      });
      this.setText(this.railEl, 'ph', st.ph);
    }
    this.setText(this.pillEl, 'pl', st.pill);
    if (k === 3) {
      this.setAgent();
      this.setTask(this.tk, false);
    }
    if (k === 4) {
      this.setCta();
      this.fillProject();
      this.spX = 1;
      this.setStep(this.spPicked >= 0 ? this.spPicked : 0, false);
    }
    this.saveDwell();
    this.emit('jr:station', { k: k });
  }
  setType(i, user) {
    const p = this.p1;
    if (!p) return;
    this.ty = i;
    this.tyT = 0;
    if (user) this.tyPicked = i;
    // the whole station, not only the panel: a variant may list the kinds of site in the text column too
    Array.from((this.s1 || p).querySelectorAll('[data-ty]')).forEach((el) => {
      const on = +el.getAttribute('data-ty') === i;
      if (el.getAttribute('role') === 'tab') el.setAttribute('aria-selected', on ? 'true' : 'false');
      if (on && el.classList.contains('mk')) {
        el.classList.remove('on');
        void el.offsetWidth;
      }
      el.classList.toggle('on', on);
    });
    for (let f = 0; f < 3; f++) this.setTextAttr(p, 'data-f', f, this.TY[i][f + 1]);
    this.emit('jr:sel', { kind: 'ty', i: i, user: !!user });
  }
  // DOM events on the root (bubbling), for optional layers that react to the journey; nothing listens on the home
  emit(name, detail) {
    if (this.rootEl && typeof CustomEvent === 'function') this.rootEl.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail }));
  }
  setTextAttr(root, attr, v, txt) {
    const el = root && root.querySelector('[' + attr + '="' + v + '"]');
    if (el && el.textContent !== txt) el.textContent = txt;
  }
  setText(root, key, txt) {
    const el = root && root.querySelector('[data-k="' + key + '"]');
    if (el && el.textContent !== txt) el.textContent = txt;
  }

  // ---------------------------------------------------------------- the visit itself (real data, memory)
  clockLine() {
    const d = new Date();
    return '● ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ' · sua operação segue no ar';
  }
  topic() {
    // explicit choice first (a site kind picked), then where the visitor lingered; nothing is said about why
    const d = this.dwell.slice();
    if (this.tyPicked >= 0) d[1] += 5;
    if (this.layPicked >= 0) d[2] += 5;
    d[2] += Math.min(6, this.attacks * 2);
    if (this.tkPicked >= 0) d[3] += 5;
    let best = 1;
    for (let i = 2; i <= 3; i++) if (d[i] > d[best]) best = i;
    return d[best] >= 2.5 ? best : 0;
  }
  agentMsg() {
    // the agent's own next step for the visitor: only from what the visitor picked (or, silently, where they lingered)
    if (this.tkPicked >= 0) return 'Quer um agente para ' + this.TK[this.tkPicked].cta + '? A gente mostra como.';
    const f = this.topic();
    if (f === 1 && this.tyPicked >= 0) return 'Quer tirar do papel ' + this.TY[this.tyPicked][0] + '? Posso montar o primeiro escopo com você.';
    if (f === 1) return 'Quer começar pelo seu site? Posso preparar um diagnóstico de desempenho.';
    if (f === 2 && this.layPicked >= 0) return 'Quer reforçar a camada de ' + this.LAY[this.layPicked][0].toLowerCase() + ' da sua operação? Posso preparar um diagnóstico.';
    if (f === 2) return 'Quer começar pela segurança da sua operação? Posso preparar um diagnóstico.';
    return 'Quer um agente assim na sua operação?';
  }
  setAgent() {
    const el = this.s3 && this.s3.querySelector('[data-k="msg"]');
    const txt = this.agentMsg();
    if (el && el.textContent !== txt) el.textContent = txt;
  }
  setCta() {
    const f = this.topic();
    const site = this.tyPicked >= 0 ? 'Em 30 minutos, desenhamos com você o primeiro escopo d' + this.TY[this.tyPicked][0].replace(/^(o|a) /, (m, g) => g + ' ') + '.' : 'Em 30 minutos, mostramos o que deixa o seu site mais rápido, mais fácil de achar e mais vendedor.';
    const C = [
      ['Vamos começar pelo diagnóstico?', 'Em 30 minutos, entendemos a sua operação e indicamos por onde começar: site, segurança ou IA.'],
      ['Vamos começar pelo seu site?', site],
      ['Vamos começar pela segurança da sua operação?', this.layPicked >= 0 ? this.LAY[this.layPicked][1] : 'Em 30 minutos, mostramos onde estão os riscos e o que fazer primeiro.'],
      ['Vamos começar pelo seu agente de IA?', this.tkPicked >= 0 ? 'Em 30 minutos, mostramos como um agente pode ' + this.TK[this.tkPicked].cta + '.' : 'Em 30 minutos, mostramos quais tarefas um agente pode assumir na sua operação.']
    ];
    this.setText(this.s4, 'ch', C[f][0]);
    this.ctaP = C[f][1];
  }
  saveDwell() {
    try {
      window.sessionStorage.setItem('arcsec-v2-dwell', JSON.stringify(this.dwell.map((v) => Math.round(v * 10) / 10)));
    } catch (e) {
      /* storage blocked: memory lasts for this page view */
    }
  }
  restoreDwell() {
    try {
      const v = JSON.parse(window.sessionStorage.getItem('arcsec-v2-dwell') || 'null');
      if (Array.isArray(v) && v.length === 5) this.dwell = v.map((x) => +x || 0);
    } catch (e) {
      /* ignore */
    }
  }

  // ---------------------------------------------------------------- navigation: scroll, snap, keyboard
  findScroller() {
    let el = this.rootEl ? this.rootEl.parentElement : null;
    while (el && el !== document.body && el !== document.documentElement) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) return el;
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }
  measure() {
    const sc = this.scroller || (this.scroller = this.findScroller());
    const win = sc === document.scrollingElement || sc === document.documentElement || sc === document.body;
    const vh = Math.max(320, Math.round(win ? window.innerHeight : sc.clientHeight));
    const vw = Math.max(320, Math.round((this.rootEl && this.rootEl.clientWidth) || window.innerWidth || 1440));
    this.T = this.track(vh);
    const s = Math.max(0.71875, Math.min(1, (vw + 300) / 2400));
    const apex0 = 575 + 27 * s, apexD = 0.9 * vh - 642.5 * s;
    // short screens: tip the camera just enough for the horizon to sit at ~66% (otherwise only sky is visible)
    this.heroL = Math.max(0, Math.min(1, (apex0 - 0.66 * vh) / Math.max(1, apex0 - apexD)));
    const st = sc.scrollTop || 0;
    if (this.rootEl) this.rootTop = this.rootEl.getBoundingClientRect().top + st - (win ? 0 : sc.getBoundingClientRect().top);
    this.yt = Math.max(0, st - this.rootTop);
    return { vw: vw, vh: vh };
  }
  afterLayout() {
    if (this.dead) return;
    const secs = [this.s0, this.s1, this.s2, this.s3, this.s4];
    this.tbR = secs.map((s) => {
      const tb = s && s.querySelector('.tb');
      return tb ? tb.offsetLeft + tb.offsetWidth : 0;
    });
    this.tbB = secs.map((s) => {
      const tb = s && s.querySelector('.tb');
      return tb ? tb.offsetTop + tb.offsetHeight : 0;
    });
    // the agent station places its satellite between the list of abilities and the panel, under the heading
    const tb3 = this.s3 && this.s3.querySelector('.tb'), caps = tb3 && tb3.querySelector('.caps'), h2 = tb3 && tb3.querySelector('.h2');
    this.capR = caps && caps.offsetWidth ? tb3.offsetLeft + caps.offsetLeft + caps.offsetWidth : 0;
    this.h2B = h2 ? tb3.offsetTop + h2.offsetTop + h2.offsetHeight : 0;
    const h = this.rootEl && this.rootEl.querySelector('.hdr');
    this.hdrH = h ? h.offsetHeight : 64;
    // Começar's testimonial: measured here (on resize), not per frame, so fitEndProof never forces a layout
    const eq = this.s4 && this.s4.querySelector('.proof-end');
    this.endQ = eq && eq.offsetParent ? { el: eq, l: eq.offsetLeft, r: eq.offsetLeft + eq.offsetWidth, t: eq.offsetTop } : null;
    [this.p1, this.p2, this.p3, this.p4].forEach((p) => { if (p) p._pk = null; });
    if (this.ovP && this.ovP['4'] && this.ovP['4'].rb) this.ovP['4'].rb.setAttribute('d', '');
    if (!this.ro && window.ResizeObserver && this.rootEl) {
      this.ro = new ResizeObserver(() => this.afterLayout());
      Array.from(this.rootEl.querySelectorAll('.tb,.hdr')).forEach((el) => this.ro.observe(el));
    }
  }
  onScroll = (e) => {
    const t = e && e.target;
    if (t && t !== document && t.nodeType === 1 && typeof t.scrollTop === 'number' && t.contains(this.rootEl || null)) this.scroller = t;
    const sc = this.scroller || (this.scroller = this.findScroller());
    const y = Math.max(0, (sc.scrollTop || 0) - this.rootTop);
    if (y !== this.yt) this.dir = y > this.yt ? 1 : -1;
    this.yt = y;
    this.inT = this.scT = performance.now();
    if (this.snapT) clearTimeout(this.snapT);
    this.snapT = this.hasEnd && !this.legacy ? 0 : setTimeout(this.snapIdle, 180);
  };
  onScrollEnd = () => {
    this.glide = false;
    if (this.snapT) clearTimeout(this.snapT);
    // a short grace: someone turning the wheel notch by notch gets a scrollend between notches
    this.snapT = setTimeout(this.snapIdle, 240);
  };
  // any new input cancels a snap that is about to start
  onWheel = () => {
    this.inT = performance.now();
    this.stopGlide();
    if (this.snapT) {
      clearTimeout(this.snapT);
      this.snapT = 0;
    }
  };
  // when the scroll rests in the middle of a passage, finish it toward the station the visitor was heading to
  snapIdle = () => {
    this.snapT = 0;
    if (this.down || this.dead || !this.T || this.state.intro) return;
    const S = this.segAt(this.yt);
    if (S.hold) return;
    const fwd = this.dir >= 0 ? S.t > 0.2 : S.t > 0.8;
    const y = fwd ? this.T.hs[S.j] + 2 : this.T.he[S.i] - 2;
    this.scrollToY(y);
  };
  scrollToY(y) {
    const sc = this.scroller || (this.scroller = this.findScroller());
    if (!sc || !sc.scrollTo) return;
    sc.scrollTo({ top: Math.max(0, y + this.rootTop), behavior: this.reduce ? 'auto' : 'smooth' });
    this.glide = !this.reduce;
  }
  // The browser ignores wheel turns while its own smooth scroll runs: a visitor turning the wheel (or touching the
  // screen) during a snap or a menu glide stops it right there, and their input takes over.
  stopGlide() {
    if (!this.glide) return;
    this.glide = false;
    const sc = this.scroller || (this.scroller = this.findScroller());
    if (sc && sc.scrollTo) sc.scrollTo({ top: sc.scrollTop, behavior: 'instant' });
  }
  go(k) {
    if (this.state.intro) this.skipIntro();
    if (!this.T || !this.T.hs.length) return;
    const i = Math.max(0, Math.min(this.ST.length - 1, k));
    this.dir = 1;
    this.scrollToY(i === 0 ? 0 : this.T.hs[i] + 2);
    this.setHash(i);
  }
  HASH = ['', '#site', '#seguranca', '#agente', '#comecar'];
  setHash(i) {
    try {
      window.history.replaceState(null, '', i > 0 ? this.HASH[i] : window.location.pathname + window.location.search);
    } catch (e) {
      /* ignore */
    }
  }
  // a link straight to a station lands there without the opening and without the smooth scroll
  jumpToHash() {
    const i = this.HASH.indexOf(window.location.hash);
    if (i < 1 || !this.T || !this.T.hs.length) return false;
    if (this.state.intro) this.setState({ intro: false });
    const sc = this.scroller || (this.scroller = this.findScroller());
    const y = this.T.hs[i] + 2;
    if (sc && sc.scrollTo) sc.scrollTo({ top: y + this.rootTop, behavior: 'auto' });
    this.yt = y;
    this.ys = y;
    this.yPrev = y;
    this.yo = 0;
    return true;
  }
  onClick = (e) => {
    const t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-skip]')) {
      this.skipIntro();
      return;
    }
    const ly = t.closest('.lay[data-lay]');
    if (ly) {
      this.setLayer(+ly.getAttribute('data-lay'), true);
      return;
    }
    if (this.k === 2 && this.lastG && this.lastG.Rc > 0 && !t.closest('a,button,input,label,.panel,.tb,.also,.hdr,.railw,.proof')) {
      this.spawn(this.lastG, this.layGeo(this.lastG), { x: e.clientX, y: e.clientY });
      return;
    }
    const sb = t.closest('.tk[data-sp]');
    if (sb) {
      this.setStep(+sb.getAttribute('data-sp'), true);
      return;
    }
    const tk = t.closest('.tk[data-tk]');
    if (tk) {
      this.setTask(+tk.getAttribute('data-tk'), true);
      return;
    }
    const ty = t.closest('.ty[data-ty],.tyr[data-ty]');
    if (ty) {
      this.setType(+ty.getAttribute('data-ty'), true);
      return;
    }
    const g = t.closest('[data-go]');
    if (g && this.rootEl && this.rootEl.contains(g)) {
      e.preventDefault();
      this.go(+g.getAttribute('data-go'));
    }
  };
  // keyboard users land on content that is not on screen: bring its station in
  onFocus = (e) => {
    const sec = e.target && e.target.closest ? e.target.closest('[data-sec]') : null;
    if (!sec || this.state.intro) return;
    const k = +sec.getAttribute('data-sec');
    if (k !== this.k) this.go(k);
  };
  onDown = () => {
    this.down = true;
    if (this.hasEnd && !this.legacy) this.stopGlide();
    if (this.snapT && this.hasEnd && !this.legacy) {
      clearTimeout(this.snapT);
      this.snapT = 0;
    }
  };
  onUp = () => {
    this.down = false;
    // with scrollend, the snap waits for it: a touch scroll cancels the pointer right away (pointercancel) while the
    // finger may still be resting on the screen
    if (this.hasEnd && !this.legacy) return;
    if (this.snapT) clearTimeout(this.snapT);
    this.snapT = setTimeout(this.snapIdle, 180);
  };
  onPointer = (e) => {
    const w = window.innerWidth || 1440;
    this.inT = performance.now();
    this.mx =Math.max(-1, Math.min(1, (e.clientX / w) * 2 - 1));
    if (e.pointerType !== 'touch') {
      this.px = e.clientX;
      this.py = e.clientY;
    }
  };
  onLeave = () => {
    this.px = null;
    this.py = null;
  };
  onResize = () => {
    if (this.rz) return;
    this.rz = requestAnimationFrame(() => {
      this.rz = 0;
      this.scroller = this.findScroller();
      this.setState(this.measure());
      setTimeout(() => this.afterLayout(), 60);
    });
  };

  // ---------------------------------------------------------------- opening (eclipse): the hero logo itself is written and rises
  startIntro(last) {
    if (!this.state.intro || this.introRaf) return;
    const L = this.heroLogoEl, sc = this.scroller;
    const can = !!sc && sc.scrollHeight - (this.state.vh || 900) > 1;
    if (!can || !this.introEl || !L) {
      if (last) this.setState({ intro: false });
      return;
    }
    L.style.transform = 'none';
    const r = L.getBoundingClientRect(), o = this.introEl.getBoundingClientRect();
    this.logoBox = { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height };
    this.iLetters = Array.from(L.querySelectorAll('.wl'));
    this.iChars = Array.from(L.querySelectorAll('tspan'));
    this.iMarkFill = Array.from(L.querySelectorAll('.lmf'));
    this.iMarkLine = Array.from(L.querySelectorAll('.lms'));
    this.iLetters.forEach((el) => { el.style.strokeDasharray = '1'; el.style.strokeDashoffset = '1'; });
    this.iMarkLine.forEach((el) => { el.style.strokeDasharray = '1'; el.style.strokeDashoffset = '1'; });
    this.iRest = this.heroCol ? Array.from(this.heroCol.children).filter((el) => el !== L) : [];
    this.iRest.forEach((el) => { el.style.opacity = '0'; el.style.transform = 'translateY(14px)'; });
    this.renderIntro(0);
    L.style.opacity = '1';
    window.addEventListener('wheel', this.skipIntro, { passive: true });
    window.addEventListener('touchstart', this.skipIntro, { passive: true });
    window.addEventListener('keydown', this.skipIntro);
    this.it0 = performance.now();
    this.introRaf = requestAnimationFrame(this.introFrame);
  }
  introFrame = (now) => {
    if (this.dead || !this.state.intro) return;
    const t = (now - this.it0) / 1000;
    if (t >= 4.6) {
      this.endIntro();
      return;
    }
    this.renderIntro(t);
    this.introRaf = requestAnimationFrame(this.introFrame);
  };
  skipIntro = () => {
    if (!this.state.intro || this.skipping || !this.introEl) return;
    this.skipping = true;
    this.restoreHero(true);
    this.introEl.style.transition = 'opacity .45s ease';
    this.introEl.style.opacity = '0';
    this.introEndT = setTimeout(() => this.endIntro(), 470);
  };
  restoreHero(animate) {
    const L = this.heroLogoEl;
    if (L) {
      L.style.transition = animate ? 'transform .45s ease' : '';
      L.style.transform = 'none';
      L.style.opacity = '1';
    }
    (this.iLetters || []).forEach((el) => { el.style.strokeDashoffset = '0'; });
    (this.iChars || []).forEach((el) => { el.setAttribute('opacity', '1'); });
    (this.iMarkFill || []).forEach((el) => { el.setAttribute('opacity', '1'); });
    (this.iMarkLine || []).forEach((el) => { el.setAttribute('opacity', '0'); });
    (this.iRest || []).forEach((el) => {
      el.style.transition = 'opacity .7s ease, transform .7s ease';
      el.style.opacity = '1';
      el.style.transform = 'none';
    });
  }
  endIntro() {
    if (this.introRaf) cancelAnimationFrame(this.introRaf);
    window.removeEventListener('wheel', this.skipIntro);
    window.removeEventListener('touchstart', this.skipIntro);
    window.removeEventListener('keydown', this.skipIntro);
    this.restoreHero(false);
    if (!this.dead) this.setState({ intro: false });
  }
  renderIntro(t) {
    const cl = (v) => Math.max(0, Math.min(1, v));
    const seg = (a, b) => cl((t - a) / (b - a));
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);
    const lerp = (a, b, x) => a + (b - a) * x;
    const ov = this.introEl, cv = this.introCv;
    if (!ov || !cv) return;
    const W = ov.clientWidth || this.state.vw, H = ov.clientHeight || this.state.vh;
    const D = Math.min(window.devicePixelRatio || 1, 2);
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) {
      cv.width = Math.round(W * D);
      cv.height = Math.round(H * D);
    }
    const sk = ov.querySelector('.skip');
    if (sk) sk.style.opacity = (1 - ease(seg(3.3, 4.0))).toFixed(3);
    const out = ease(seg(2.35, 3.75));
    const dawn = seg(2.4, 4.45);
    const vis = ease(seg(2.4, 4.2)) * (0.32 + 0.68 * dawn * dawn * (3 - 2 * dawn));
    const blur = 6 * (1 - easeOut(seg(2.4, 3.9)));
    if (this.introBgEl) {
      this.introBgEl.style.background = 'rgba(2,3,10,' + (1 - vis).toFixed(3) + ')';
      const bf = blur > 0.05 ? 'blur(' + blur.toFixed(2) + 'px)' : 'none';
      this.introBgEl.style.backdropFilter = bf;
      this.introBgEl.style.webkitBackdropFilter = bf;
    }
    const ctx = cv.getContext('2d');
    if (ctx) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.scale(D, D);
      const R = Math.max(W, H) * 1.6, apexY = H * 0.72, pcx = W / 2, pcy = apexY + R;
      ctx.globalAlpha = 1 - out;
      ctx.fillStyle = '#02030a';
      ctx.beginPath();
      ctx.arc(pcx, pcy, R, 0, 6.283);
      ctx.fill();
      const span = lerp(0, 0.48, easeOut(seg(0.2, 2.0)));
      const rim = ease(seg(0.15, 0.9)) * (1 - out);
      if (rim > 0.002 && span > 0.001) {
        ctx.globalAlpha = rim * 0.8;
        ctx.strokeStyle = 'rgb(214,228,255)';
        ctx.lineWidth = 1.2;
        ctx.lineCap = 'round';
        ctx.shadowColor = 'rgba(150,195,255,0.8)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.arc(pcx, pcy, R, -Math.PI / 2 - span, -Math.PI / 2 + span);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.introMark) {
      const size = Math.min(W * 0.78, H * 1.05);
      const k = size / 265.3;
      const cx = W * 0.74, cy = H * 0.44 + lerp(H * 0.035, 0, easeOut(seg(0, 4.6)));
      const rot = lerp(-5, 0, easeOut(seg(0, 4.6)));
      this.introMark.style.transform = 'translate(' + (cx - 140).toFixed(1) + 'px,' + (cy - 140).toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg) scale(' + k.toFixed(4) + ')';
      this.introMark.style.opacity = (1 - ease(seg(2.35, 3.6))).toFixed(3);
    }
    const L = this.heroLogoEl, B = this.logoBox;
    if (L && B) {
      const g = B.w / 801;
      const sx = W / 2 - 517 * g, sy = H * 0.58 - 97 * g;
      const rise = ease(seg(2.55, 4.1));
      const dx = lerp(sx - B.x, 0, rise), dy = lerp(sy - B.y, 0, rise);
      L.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px)';
      const n = this.iLetters.length;
      this.iLetters.forEach((el, i) => {
        const a = 0.6 + i * 0.09;
        el.style.strokeDashoffset = (1 - ease(seg(a, a + 0.34))).toFixed(4);
      });
      this.iChars.forEach((el, i) => {
        const a = 0.6 + n * 0.09 + 0.15 + i * 0.05;
        el.setAttribute('opacity', ease(seg(a, a + 0.14)).toFixed(3));
      });
      const draw = ease(seg(2.75, 3.75));
      this.iMarkLine.forEach((el) => {
        el.setAttribute('opacity', (draw > 0 ? 1 - ease(seg(3.6, 4.1)) : 0).toFixed(3));
        el.style.strokeDashoffset = (1 - draw).toFixed(4);
      });
      const fill = ease(seg(3.45, 4.1)).toFixed(3);
      this.iMarkFill.forEach((el) => { el.setAttribute('opacity', fill); });
    }
    if (t > 3.95 && this.iRest && !this.restShown) {
      this.restShown = true;
      this.iRest.forEach((el, i) => {
        el.style.transition = 'opacity .8s ease ' + (i * 0.1).toFixed(2) + 's, transform .8s ease ' + (i * 0.1).toFixed(2) + 's';
        el.style.opacity = '1';
        el.style.transform = 'none';
      });
    }
  }

  // ---------------------------------------------------------------- stage (WebGL, same renderer as v31)
  async startLive() {
    try {
      const urls = ['/journey/deck.webp', '/journey/puff.webp', '/journey/m1.png', '/journey/m2.png', '/journey/tufts.webp', '/journey/sky.jpg'];
      const imgs = await Promise.all(urls.map((u) => new Promise((res, rej) => {
        const im = new Image();
        im.src = u;
        // decode off the main thread now, so the texture upload does not decode synchronously
        im.decode().then(() => res(im), rej);
      })));
      if (this.dead || !this.cvEl) return;
      const t0 = performance.now();
      const noise = this.makeNoise();
      this.noiseMs = performance.now() - t0;
      const L = await this.makeStage(this.cvEl, imgs, noise);
      if (!L || this.dead) return;
      this.pickTier(L.gl);
      this.layers = [L];
      this.cvEl.addEventListener('webglcontextlost', this.onLost);
      this.lateTex(L);
    } catch (err) {
      this.layers = null;
    }
  }
  makeNoise() {
    const N = 256, out = new Uint8Array(N * N * 4);
    let seed = 1337;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const oct = [[4, 0.55], [8, 0.3], [16, 0.15]];
    const acc = new Float32Array(N * N);
    for (let c = 0; c < 4; c++) {
      acc.fill(0);
      for (let o = 0; o < oct.length; o++) {
        const g = oct[o][0], w = oct[o][1], cell = N / g, lat = new Float32Array(g * g);
        for (let i = 0; i < g * g; i++) lat[i] = rnd();
        for (let y = 0; y < N; y++) {
          const fy = y / cell, iy = Math.floor(fy), ty = fy - iy, sy = ty * ty * ty * (ty * (ty * 6 - 15) + 10);
          const r0 = (iy % g) * g, r1 = ((iy + 1) % g) * g;
          for (let x = 0; x < N; x++) {
            const fx = x / cell, ix = Math.floor(fx), tx = fx - ix, sx = tx * tx * tx * (tx * (tx * 6 - 15) + 10);
            const c0 = ix % g, c1 = (ix + 1) % g;
            const top = lat[r0 + c0] + (lat[r0 + c1] - lat[r0 + c0]) * sx;
            const bot = lat[r1 + c0] + (lat[r1 + c1] - lat[r1 + c0]) * sx;
            acc[y * N + x] += w * (top + (bot - top) * sy);
          }
        }
      }
      let mn = 1e9, mx = -1e9;
      for (let i = 0; i < N * N; i++) { if (acc[i] < mn) mn = acc[i]; if (acc[i] > mx) mx = acc[i]; }
      for (let i = 0; i < N * N; i++) out[i * 4 + c] = Math.round(255 * (acc[i] - mn) / (mx - mn));
    }
    return out;
  }
  async makeStage(cv, imgs, noise) {
    // preserveDrawingBuffer stays off (nothing reads the stage back): with it on, some drivers copy the buffer every frame
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: this.legacy });
    if (!gl) return null;
    const t0 = performance.now();
    // loop form: 3 vec4 per tuft in fragment uniforms on top of the stage's own, plus two extensions (see fsFull)
    const loop = this.shaderForm === 'loop' && gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) >= this.INST.length * 3 + 25 &&
      !!gl.getExtension('EXT_shader_texture_lod') && !!gl.getExtension('OES_standard_derivatives');
    // with KHR_parallel_shader_compile the driver compiles off the main thread; nothing below may ask for a compile
    // or link status before it reports completion, or the page blocks until the compile ends
    const pc = gl.getExtension('KHR_parallel_shader_compile');
    const sh = (type, src) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    // plates past the 8th texture unit (WebGL 1 promises only 8; almost every GPU has 16) only exist where they fit
    const units = gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
    const has = this.LATE.map((P) => P.unit < units);
    const defs = this.LATE.filter((P, i) => P.def && has[i]).map((P) => P.def);
    const vs = sh(gl.VERTEX_SHADER, this.VS), fs = sh(gl.FRAGMENT_SHADER, this.fsFull(loop, defs));
    const pr = gl.createProgram();
    gl.attachShader(pr, vs);
    gl.attachShader(pr, fs);
    gl.linkProgram(pr);
    // textures upload while the program compiles
    const t1 = performance.now();
    const tex = (unit, img, mip) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
      if (mip) gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    tex(0, imgs[0], false);
    tex(1, imgs[1], false);
    tex(2, imgs[2], false);
    tex(3, imgs[3], false);
    tex(5, imgs[4], true);
    tex(6, imgs[5], false);
    // late plates (photos of the later stations) start as a 1x1 pixel; lateTex() swaps the photo in
    this.LATE.forEach((P, i) => {
      if (!has[i]) return;
      gl.activeTexture(gl.TEXTURE0 + P.unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(P.fill));
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    });
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, noise);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    const t2 = performance.now();
    if (pc) {
      while (!gl.getProgramParameter(pr, pc.COMPLETION_STATUS_KHR)) {
        await new Promise((r) => setTimeout(r, 32));
        if (this.dead || gl.isContextLost()) return null;
      }
    }
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr) || 'link');
    this.loadMs = { tex: t2 - t1, shader: performance.now() - t0 - (t2 - t1), form: loop ? 'laço' : 'desenrolado', par: !!pc };
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    [['uDeck', 0], ['uPuff', 1], ['uM1', 2], ['uM2', 3], ['uNoise', 4], ['uAtl', 5], ['uSky', 6], ['uGround', 7], ['uMW', 8], ['uNL', 9]].forEach(([n, u]) => gl.uniform1i(gl.getUniformLocation(pr, n), u));
    if (loop) this.tuftUniforms(gl, pr);
    const U = {};
    ['uRes', 'uLay', 'uTime', 'uOff', 'uCam', 'uFx', 'uAsc', 'uLook', 'uNight', 'uMoon', 'uLate'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
    gl.uniform1f(U.uFx, 1);
    gl.uniform3f(U.uLate, 0, 0, 0);
    // GPU timer (Chromium): measures what the stage really costs, so the budget sees a GPU at its limit even at 60 fps
    let tq = null;
    try {
      tq = gl.getExtension('EXT_disjoint_timer_query');
    } catch (e) {
      tq = null;
    }
    return { gl: gl, cv: cv, U: U, tq: tq, qs: [], has: has, late: [0, 0, 0], lateOn: [false, false, false] };
  }
  // Photos of the later stations. They load after the stage is up, so they never delay the opening, and each fades
  // in over ~1.2 s (uLate.x/y/z). WebGL 1 only promises 8 texture units: the ground takes the 8th; the Milky Way and
  // the city lights use a 9th and 10th only where the GPU has them (#define MW / NL), and are simply left out
  // elsewhere (the sky keeps the drawn stars, the night side stays dark).
  LATE = [
    { url: '/journey/ground.jpg', unit: 7, fill: [15, 20, 41], wrapS: 'MIRRORED_REPEAT', wrapT: 'MIRRORED_REPEAT' },
    // NASA/Goddard SVS Deep Star Maps 2020 (Gaia DR2: ESA/Gaia/DPAC), the galactic band, 360 degrees wide
    { url: '/journey/milkyway.jpg', unit: 8, def: 'MW', fill: [0, 0, 0], wrapS: 'REPEAT', wrapT: 'CLAMP_TO_EDGE' },
    // NASA VIIRS Black Marble 2016 (public domain): the same crop as the ground, so the cities sit on it
    { url: '/journey/lights.jpg', unit: 9, def: 'NL', fill: [0, 0, 0], wrapS: 'MIRRORED_REPEAT', wrapT: 'MIRRORED_REPEAT' }
  ];
  lateTex(L) {
    this.LATE.forEach(async (P, i) => {
      if (!L.has[i]) return;
      try {
        const im = new Image();
        im.src = P.url;
        await im.decode();
        if (this.dead || !this.layers || this.layers[0] !== L || L.gl.isContextLost()) return;
        const gl = L.gl;
        gl.activeTexture(gl.TEXTURE0 + P.unit);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl[P.wrapS]);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl[P.wrapT]);
        L.lateOn[i] = true;
      } catch (err) {
        // no photo: the stage keeps the 1x1 fill (navy gaps, or just the drawn stars)
      }
    });
  }
  drawStage(L, q, G) {
    const gl = L.gl, cv = L.cv;
    const W = cv.clientWidth || G.vw, Hh = cv.clientHeight || G.vh;
    const cw = Math.max(1, Math.round(W * q)), ch = Math.max(1, Math.round(Hh * q));
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.uniform2f(L.U.uRes, cw, ch);
    gl.uniform4f(L.U.uLay, W, Hh, G.s, W / 2 - 1200 * G.s);
    gl.uniform1f(L.U.uTime, this.tt);
    gl.uniform3f(L.U.uOff, this.off[0], this.off[1], this.off[2]);
    gl.uniform1f(L.U.uCam, this.cam * 24 / G.s);
    gl.uniform4f(L.U.uAsc, G.apex, G.Rc, G.c, G.cs);
    gl.uniform4f(L.U.uLook, G.a, G.drift, G.tilt, G.stars);
    gl.uniform4f(L.U.uNight, G.E, G.T, G.w, this.cam);
    gl.uniform4f(L.U.uMoon, G.moon, G.end, G.re, G.km);
    gl.uniform3f(L.U.uLate, L.late[0], L.late[1], L.late[2]);
    const X = L.tq;
    let qo = null;
    if (X && L.qs.length < 6) {
      qo = X.createQueryEXT();
      X.beginQueryEXT(X.TIME_ELAPSED_EXT, qo);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (qo) {
      X.endQueryEXT(X.TIME_ELAPSED_EXT);
      L.qs.push(qo);
    }
  }
  // collect finished GPU timings (they arrive a frame or two later); a disjoint event (power state, context switch)
  // makes them meaningless, so those are dropped
  pollGpu(L) {
    const X = L.tq;
    if (!X || !L.qs.length) return;
    const dis = L.gl.getParameter(X.GPU_DISJOINT_EXT);
    while (L.qs.length) {
      const qo = L.qs[0];
      if (!X.getQueryObjectEXT(qo, X.QUERY_RESULT_AVAILABLE_EXT)) break;
      L.qs.shift();
      if (!dis) {
        this.bud.gs += X.getQueryObjectEXT(qo, X.QUERY_RESULT_EXT) / 1e6;
        this.bud.gn++;
      }
      X.deleteQueryEXT(qo);
    }
  }
  onLost = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    this.layers = null;
    if (!this.dead) this.setState({ live: false, settled: false });
  };
  tick = (now) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.tick);
    const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
    this.last = now;
    if (document.hidden) return;
    const live = !!this.layers;
    if (this.legacy) {
      this.ys += (this.yt - this.ys) * Math.min(1, dt * 9);
      if (Math.abs(this.yt - this.ys) < 0.3) this.ys = this.yt;
    } else {
      const dy = this.yPrev == null ? 0 : this.yt - this.yPrev;
      this.yPrev = this.yt;
      if (Math.abs(dy) > this.jumpPx) this.yo -= dy;
      this.yo *= Math.exp(-dt / 0.07);
      if (Math.abs(this.yo) < 0.3) this.yo = 0;
      this.ys = this.yt + this.yo;
    }
    if (live) {
      const wind = Math.max(0, this.props.vento ?? 1);
      const k = this.props.intensidade ?? 1;
      this.tt += dt * wind;
      for (let i = 0; i < 3; i++) this.off[i] = (this.off[i] + this.SP[i] * wind * dt) % 2400;
      const sway = Math.sin(this.tt * 0.23) * 0.3 + Math.sin(this.tt * 0.091 + 1.7) * 0.2;
      this.cam += ((this.mx * 0.8 + sway) * k - this.cam) * Math.min(1, dt * 2.2);
    }
    const P = this.pose(this.ys);
    const G = this.geo(P, this.ys);
    const hud = this.hud;
    if (hud) {
      hud.f++;
      hud.max = Math.max(hud.max, dt);
    }
    if (live) {
      // Full rate while something on screen moves (scroll, pointer, opening, fade-in); the clouds alone drift
      // a few px per second, so 30 fps is enough for them and halves the GPU work while the visitor reads.
      const L0 = this.layers[0];
      // late photos fade in over ~1.2 s once uploaded
      let fading = false;
      for (let i = 0; i < L0.late.length; i++) {
        if (L0.lateOn[i] && L0.late[i] < 1) {
          L0.late[i] = Math.min(1, L0.late[i] + dt / 1.2);
          fading = true;
        }
      }
      const busy = this.legacy || this.ys !== this.yt || now - this.inT < 1500 || this.state.intro || !this.state.settled || fading;
      if (busy || now - this.drawT >= 29) {
        this.drawStage(this.layers[0], this.legacy ? Math.min(window.devicePixelRatio || 1, 1.25) : this.RS[this.rsI], G);
        this.drawT = now;
        if (hud) hud.d++;
      }
      this.pollGpu(this.layers[0]);
      if (!this.legacy) this.pace(dt, busy);
      else this.gpuOnly(dt);
      if (hud) hud.busy = busy;
      if (!this.state.live) {
        this.setState({ live: true });
        this.settleT = setTimeout(() => { if (!this.dead && this.layers) this.setState({ settled: true }); }, 1000);
      }
    } else this.updateStills(P);
    this.updateScene(P, G, dt);
    this.lastG = G;
    this.drawFx(G, dt);
    if (hud && now - hud.t0 >= 500) this.hudShow(now);
  };

  // ---------------------------------------------------------------- stage budget
  // Starting level from the GPU: software renderers start at the floor, integrated GPUs and small machines low,
  // the rest in the middle; pace() climbs from there while frames keep up.
  pickTier(gl) {
    const top = Math.min(window.devicePixelRatio || 1, 1.25);
    let m = 0;
    while (m + 1 < this.RS.length && this.RS[m + 1] <= top + 0.001) m++;
    this.rsMax = m;
    let r = '';
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      r = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
    } catch (e) {
      /* renderer hidden: treat as a mid-range GPU */
    }
    const soft = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r);
    const weak = /intel|uhd|iris|mali|adreno|powervr|videocore/i.test(r) || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
    this.gpu = r;
    this.rsI = Math.min(soft ? 0 : weak ? 2 : 4, this.rsMax);
  }
  // Every 1.5 s, one step at most. With the GPU timer: keep the stage under half a vsync interval of GPU time
  // (room left for compositing and the rest of the machine) and climb only when the next level is predicted to fit
  // in 40%. Without it: step down on missed frames, climb after clean windows of motion (idle 30 fps frames hide
  // the real cost). Two clean windows are needed to climb, and a level that failed is not retried for 30 s.
  pace(dt, busy) {
    if (!(dt > 0)) return;
    const B = this.bud;
    // vsync interval: 3 frames in a row at (or under) the current estimate confirm it, and the slowest of them is
    // taken, so a lone short frame after a hitch does not count. It drifts up slowly (a slower display), capped at
    // 55 Hz so a GPU-bound page cannot pass its own slowness off as the display rate.
    if (dt <= B.vs * 1.03 && dt > 0.0035) {
      B.lm = Math.max(B.lm, dt);
      if (++B.low >= 3) {
        B.vs = B.lm;
        B.low = 0;
        B.lm = 0;
      }
    } else {
      B.low = 0;
      B.lm = 0;
    }
    B.vs = Math.min(1 / 55, B.vs * 1.0005);
    B.n++;
    B.sum += dt;
    if (busy) B.nb++;
    if (dt > B.vs * 1.6) B.slow++;
    B.t += dt;
    if (B.t < 1.5) return;
    const miss = B.slow / B.n, avg = B.sum / B.n, now = performance.now();
    const gms = B.gn >= 4 ? B.gs / B.gn : -1, vms = B.vs * 1000;
    const cur = this.RS[this.rsI], nxt = this.RS[this.rsI + 1];
    B.miss = miss;
    B.gms = gms;
    let down = miss > 0.1 || avg > B.vs * 1.3, up;
    if (gms >= 0) {
      down = down || gms > vms * 0.5;
      up = !down && miss < 0.02 && !!nxt && gms * (nxt / cur) * (nxt / cur) < vms * 0.4;
    } else up = !down && miss < 0.02 && B.nb > B.n * 0.5;
    if (down && this.rsI > 0) {
      B.bad[this.rsI] = now;
      this.rsI--;
      B.ok = 0;
    } else if (up) {
      if (++B.ok >= 2 && this.rsI < this.rsMax && !(now - (B.bad[this.rsI + 1] || -1e9) < 30000)) {
        this.rsI++;
        B.ok = 0;
      }
    } else if (down || miss >= 0.02) B.ok = 0;
    B.t = 0;
    B.n = 0;
    B.nb = 0;
    B.slow = 0;
    B.sum = 0;
    B.gs = 0;
    B.gn = 0;
  }
  // ?legacy: no tuning, only the GPU reading for the overlay
  gpuOnly(dt) {
    const B = this.bud;
    B.t += dt;
    if (B.t < 1.5) return;
    B.gms = B.gn >= 4 ? B.gs / B.gn : -1;
    B.t = 0;
    B.gs = 0;
    B.gn = 0;
  }
  // Performance overlay: off by default (development included), only with ?perf in the URL. ?legacy reproduces the old
  // budget (fixed resolution, stage at full rate, preserved buffer, blurred panel) for side-by-side comparison.
  hudInit() {
    let on = false;
    try {
      const q = window.location.search;
      if (/[?&]perf=0(&|$)/.test(q)) on = false;
      else if (/[?&]perf(=|&|$)/.test(q)) on = true;
    } catch (e) {
      /* no location: keep the default */
    }
    if (this.legacy) document.documentElement.classList.add('jr-legacy');
    // development only: the engine on window, for measuring and comparing renders from DevTools
    if (process.env.NODE_ENV !== 'production') window.__journey = this;
    if (!on) return;
    const el = document.createElement('div');
    el.setAttribute('aria-hidden', 'true');
    el.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;pointer-events:none;padding:8px 10px;border-radius:6px;background:rgba(0,0,0,.78);color:#d7ffe9;font:11px/1.45 ui-monospace,Consolas,monospace;white-space:pre';
    document.body.appendChild(el);
    this.hud = { el: el, f: 0, d: 0, max: 0, t0: performance.now(), busy: false };
  }
  hudShow(now) {
    const h = this.hud, s = (now - h.t0) / 1000;
    const fps = Math.round(h.f / s), sfps = Math.round(h.d / s);
    const cv = this.cvEl, live = !!this.layers;
    const sc = this.legacy ? Math.min(window.devicePixelRatio || 1, 1.25) : this.RS[this.rsI];
    h.el.textContent =
      (this.legacy ? 'LEGACY · ' : '') + 'FPS ' + fps + ' · pior ' + Math.round(h.max * 1000) + 'ms' +
      '\npalco ' + (live ? sfps + 'fps · ' + (h.busy ? 'ativo' : 'ocioso') : 'sem WebGL') +
      '\nescala ' + sc.toFixed(2) + (cv ? ' (' + cv.width + '×' + cv.height + ')' : '') + (this.legacy ? '' : ' · nível ' + this.rsI + '/' + this.rsMax) +
      (this.bud.gms >= 0 ? '\nGPU palco ' + this.bud.gms.toFixed(1) + 'ms/quadro · ' + Math.round(this.bud.gms * sfps / 10) + '% ocupada' : '\nGPU palco: sem medição') +
      (this.legacy ? '' : '\nperdidos ' + Math.round(this.bud.miss * 100) + '% · vsync ' + Math.round(1 / this.bud.vs) + 'Hz') +
      (this.loadMs ? '\ncarga: ruído ' + Math.round(this.noiseMs) + 'ms · texturas ' + Math.round(this.loadMs.tex) + 'ms · shader ' + Math.round(this.loadMs.shader) + 'ms (' + this.loadMs.form + (this.loadMs.par ? ', paralelo' : '') + ')' : '') +
      (this.gpu ? '\n' + this.gpu.replace(/^ANGLE \(|\)$/g, '').slice(0, 60) : '');
    h.f = 0;
    h.d = 0;
    h.max = 0;
    h.t0 = now;
  }

  // ---------------------------------------------------------------- lifecycle
  mount() {
    this.dead = false;
    this.reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.hudInit();
    window.addEventListener('scroll', this.onScroll, { passive: true, capture: true });
    if (this.hasEnd && !this.legacy) {
      window.addEventListener('scrollend', this.onScrollEnd, { passive: true, capture: true });
      window.addEventListener('wheel', this.onWheel, { passive: true });
    }
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    document.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('blur', this.onLeave);
    window.addEventListener('pointerdown', this.onDown, { passive: true });
    window.addEventListener('pointerup', this.onUp, { passive: true });
    window.addEventListener('pointercancel', this.onUp, { passive: true });
    if (this.rootEl) {
      this.rootEl.addEventListener('click', this.onClick);
      this.rootEl.addEventListener('focusin', this.onFocus);
    }
    this.font = (this.rootEl && window.getComputedStyle(this.rootEl).fontFamily) || 'sans-serif';
    this.restoreDwell();
    this.setTask(0, false);
    this.scroller = this.findScroller();
    const m = this.measure();
    this.ys = this.yt;
    this.setState(m);
    const deep = this.jumpToHash();
    setTimeout(() => this.afterLayout(), 60);
    this.mt = setTimeout(() => {
      if (this.dead) return;
      this.scroller = this.findScroller();
      this.setState(this.measure());
      this.afterLayout();
      if (deep) this.jumpToHash();
      else this.startIntro(true);
    }, 400);
    if (!this.reduce) this.startLive();
    this.raf = requestAnimationFrame(this.tick);
    if (!deep) this.startIntro();
  }
  unmount() {
    this.dead = true;
    window.removeEventListener('scroll', this.onScroll, { capture: true });
    window.removeEventListener('scrollend', this.onScrollEnd, { capture: true });
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('pointermove', this.onPointer);
    document.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('blur', this.onLeave);
    window.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('wheel', this.skipIntro);
    window.removeEventListener('touchstart', this.skipIntro);
    window.removeEventListener('keydown', this.skipIntro);
    if (this.rootEl) {
      this.rootEl.removeEventListener('click', this.onClick);
      this.rootEl.removeEventListener('focusin', this.onFocus);
    }
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.rz) cancelAnimationFrame(this.rz);
    if (this.ro) this.ro.disconnect();
    if (this.introRaf) cancelAnimationFrame(this.introRaf);
    [this.settleT, this.mt, this.snapT, this.introEndT].forEach((t) => { if (t) clearTimeout(t); });
    if (this.hud) {
      this.hud.el.remove();
      this.hud = null;
    }
    document.documentElement.classList.remove('jr-legacy');
    if (window.__journey === this) delete window.__journey;
    if (this.layers) this.layers.forEach((L) => { const x = L.gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); });
    this.layers = null;
  }
  // values the React markup binds to (everything else is driven imperatively, frame by frame)
  renderVals() {
    const vw = (this.state && this.state.vw) || 1440, vh = (this.state && this.state.vh) || 900;
    const T = this.track(vh);
    const v = vh / vw < 0.53 ? 'n' : 'd';
    const live = !!(this.state && this.state.live), settled = !!(this.state && this.state.settled);
    const im = (k) => '/journey/sb/' + k + '_' + v + '.jpg';
    return {
      trackH: Math.round(T.maxS + vh) + 'px',
      vhPx: vh + 'px',
      im: { s0: im('hero'), s1: im('site'), s2: im('sec'), s3: im('ia'), s4: im('end') },
      cvO: live ? '1' : '0',
      fbO: settled ? '0' : '1'
    };
  }
}
