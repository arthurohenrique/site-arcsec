/* eslint-disable */
// Motor da jornada "Camadas": linha do tempo da rolagem, palco WebGL (nuvens, atmosfera, órbita, noite),
// cenas em canvas 2D (camadas de defesa, feixe do agente, progresso do projeto), painéis ancorados e personalização
// silenciosa (só reage ao que o visitante escolhe; nada sobre o visitante é exibido).
// Portado do protótipo do canvas (board Main v2, versão 43).
import { STAGE_FS } from './shader';
import { STAGE_SPR, STAGE_INST } from './tables';
import { drawBolide, drawLayers } from './bolide';
import { crtLine, drawCRT } from './crt';
import { drawScreen, TOUR } from './screen';
import { chatLine, chatReset, drawChat } from './chat';
import { drawChecklist, drawPatch } from './checklist';
import { buildWisps, drawAscent, seedCrystals, seedWisps } from './ascent';
import { drawSun, sunVis } from './sun';
import { D3_FLOOR, detectLevel, forcedLevel, LEVELS, lower, ORDER, probeGpu, saveLevel, savedLevel } from './quality';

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
  // One trip, five stations. Each station keeps its identity (0 hero, 1 Site, 2 Segurança, 3 Agente de IA,
  // 4 Começar: the sections s0..s4, vis[], data-go, data-sec, the address's hash and the panels all use it), and the
  // trip visits them in ORD: position p shows station ORD[p]; POS is the inverse. The timeline, the camera poses (ST)
  // and the rail are by position. The trip only goes up: every scroll down takes the camera higher and the planet
  // further away (the horizon sinks and curves, the cloud sea shrinks, the sky goes dark), never back down into the
  // clouds. The agent's balloon climbs through the stratosphere, the site's satellite is in orbit, the fireballs are
  // seen from above, burning in the thin band of air over the limb, and Começar watches the sunrise from higher still.
  ORD = [0, 3, 1, 2, 4];
  POS = [0, 2, 3, 1, 4];
  // By position: a camera pose (L: tilt toward the cloud sea, null keeps the hero's; aU: ascent, past 1 the planet
  // curves on as it gets further; n: night; y: how far the horizon has sunk, in viewport heights), the altitude shown
  // in the HUD and how long the page holds on it (in viewport heights).
  ST = [
    { L: 0, aU: 0, n: 0, y: 0, alt: 11, ph: 'Nuvem', rail: 0, pill: 'IA', hold: 0.55 },
    { L: null, aU: 0.28, n: 0, y: 0.035, alt: 35, ph: 'Estratosfera', rail: 0, pill: 'IA', hold: 0.75 },
    { L: 0, aU: 1, n: 0, y: 0.045, alt: 400, ph: 'Órbita', rail: 1, pill: 'Site', hold: 0.75 },
    { L: 0, aU: 1.08, n: 0, y: 0.06, alt: 550, ph: 'Órbita alta', rail: 2, pill: 'Segurança', hold: 0.75 },
    { L: 0, aU: 1.15, n: 0.74, y: 0.065, alt: 800, ph: 'Noite', rail: 3, pill: 'Começar', hold: 0.8 }
  ];
  // where the "you are here" mark of the altitude rail sits at each position (px from the rail's top): below the
  // lowest station at the hero, then climbing past each station's mark (JourneyMarkup: the marks go up the rail)
  RAIL_Y = [296, 262, 195.3, 128.7, 62];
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
  // the camera's smoothing behind the scroll (s); see tick
  CAM_TAU = 0.09;
  anim = false;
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
  fxClock = 0;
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
  // quality level (quality.js) and the 3D objects' pixel density, which the frame-rate watch (govern) lowers
  Q = LEVELS.high;
  d3 = 1.5;
  scrHz = 30;
  qFixed = false;
  b3 = 0;
  bmL = '';
  bmLit = false;
  bmHold = 0;
  rp = [];
  sp = 0;
  spPicked = -1;
  spT = 0;
  spE = 0;
  spEv = null;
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
  // hw: what the agent is doing at each beat, beside the balloon's phone (howAt): [step, system it uses, how]
  TK = [
    { chn: 'WhatsApp · 23h40', cta: 'atender os seus clientes 24 horas por dia', b: [
      ['in', 'Oi! Preciso da segunda via do boleto.', 'WHATSAPP'],
      ['act', 'Consultou o financeiro no ERP', 'ERP', 'Consultando o financeiro no ERP…'],
      ['out', 'Pronto! Enviei a segunda via aqui na conversa.', 'WHATSAPP'],
      ['next', 'Lembrete dois dias antes do vencimento.', 'LEMBRETE AGENDADO']], hw: [
      ['Entende o pedido', 'WhatsApp', 'Reconhece o cliente e o que ele quer: a 2ª via.'],
      ['Consulta o ERP', 'ERP', 'Busca os boletos em aberto desse cliente.'],
      ['Resolve na conversa', 'WhatsApp', 'Envia a 2ª via ali mesmo, às 23h40, sem fila.'],
      ['Agenda o próximo passo', 'Agenda', 'Programa um lembrete para não haver atraso.']] },
    { chn: 'Chat do site', cta: 'qualificar os contatos que chegam pelo seu site', b: [
      ['in', 'Vocês fazem sistema sob medida?', 'SITE'],
      ['act', 'Entendeu a necessidade e registrou no CRM', 'CRM', 'Registrando o contato no CRM…'],
      ['out', 'Fazemos! Posso marcar uma conversa com o nosso time?', 'SITE'],
      ['next', 'Reunião sugerida para amanhã, às 10h.', 'REUNIÃO SUGERIDA']], hw: [
      ['Entende a intenção', 'Site', 'Percebe um possível cliente: sistema sob medida.'],
      ['Registra no CRM', 'CRM', 'Cria o contato com a necessidade e a origem.'],
      ['Qualifica e convida', 'Site', 'Confirma o serviço e propõe falar com o time.'],
      ['Marca a reunião', 'Agenda', 'Vê a agenda do time e sugere um horário livre.']] },
    { chn: 'E-mail · equipe', cta: 'executar as tarefas repetitivas da sua equipe', b: [
      ['in', 'Preciso do relatório de vendas da semana.', 'E-MAIL'],
      ['act', 'Gerou o relatório no ERP', 'ERP', 'Gerando o relatório no ERP…'],
      ['out', 'Pronto! Já está no seu e-mail.', 'E-MAIL'],
      ['next', 'Toda segunda, às 8h, ele chega sozinho.', 'ROTINA AGENDADA']], hw: [
      ['Recebe o pedido', 'E-mail', 'Alguém da equipe pede as vendas da semana.'],
      ['Executa no ERP', 'ERP', 'Puxa as vendas de 7 dias e monta o relatório.'],
      ['Entrega', 'E-mail', 'Envia o relatório para quem pediu, em minutos.'],
      ['Vira rotina', 'Agenda', 'Passa a enviar sozinho, toda segunda às 8h.']] },
    { chn: 'WhatsApp · o agente começa', cta: 'avisar os seus clientes antes do problema', b: [
      ['act', 'Viu no ERP um boleto que vence amanhã', 'ERP', 'Conferindo vencimentos no ERP…'],
      ['out', 'Oi! Seu boleto vence amanhã. Quer que eu envie a segunda via?', 'WHATSAPP'],
      ['in', 'Quero, obrigado!', 'WHATSAPP'],
      ['next', 'Se não houver pagamento, avisa a sua equipe.', 'AVISO AGENDADO']], hw: [
      ['Monitora o ERP', 'ERP', 'Confere os vencimentos e acha um para amanhã.'],
      ['Avisa antes', 'WhatsApp', 'Puxa a conversa com o cliente, antes do atraso.'],
      ['Resolve na hora', 'WhatsApp', 'O cliente aceita e recebe a 2ª via na hora.'],
      ['Acompanha', 'Equipe', 'Sem pagamento, avisa a sua equipe sozinho.']] }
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
  fsFull(loop) {
    const f = (v) => v.toFixed(3), NL = String.fromCharCode(10);
    const G = this.tufts();
    const n = G.reduce((s, l) => s + l.length, 0);
    let src = this.FS
      .replace('//@X', loop ? '#extension GL_EXT_shader_texture_lod : enable' + NL + '#extension GL_OES_standard_derivatives : enable' + NL + '#define TUFT_GRAD' : '')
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
  ascRef = (el) => { this.ascEl = el; this.ascCtx = el && el.getContext ? el.getContext('2d') : null; };
  sunRef = (el) => { this.sunEl = el; this.sunCtx = el && el.getContext ? el.getContext('2d') : null; };
  sunLensRef = (el) => { this.sunLensEl = el; this.sunLensCtx = el && el.getContext ? el.getContext('2d') : null; };
  fbRef = (el) => { this.fbEl = el; this.fbImgs = el ? Array.from(el.querySelectorAll('img')) : []; };
  ovRef = (el) => {
    this.ovEl = el;
    if (!el) return;
    const P = {};
    Array.from(el.querySelectorAll('[data-g]')).forEach((g) => {
      const o = { g: g };
      Array.from(g.querySelectorAll('[data-p]')).forEach((c) => { o[c.getAttribute('data-p')] = c; });
      P[g.getAttribute('data-g')] = o;
    });
    this.ovP = P;
  };
  s0Ref = (el) => { this.s0 = el; };
  s1Ref = (el) => { this.s1 = el; };
  s2Ref = (el) => { this.s2 = el; };
  s3Ref = (el) => { this.s3 = el; };
  s4Ref = (el) => { this.s4 = el; };
  p2Ref = (el) => { this.p2 = el; };
  p3Ref = (el) => { this.p3 = el; };
  p4Ref = (el) => { this.p4 = el; };
  satRef = (el) => { this.sat1 = el; };
  crtRef = (el) => { this.crtCv = el; };
  satGlRef = (el) => { this.satGl = el; };
  // Começar: the four steps are the phases of an orbital sunrise, computed in the stage's shader (night with the
  // airglow, first light, the orange band, the sun up). `dawn` is its phase (0 night .. 1 the sun is up), eased
  // toward the step in focus; going from the last step back to the first, the sun sets again.
  dawn = 0;
  DAWN = [0, 0.42, 0.74, 1];
  siteWRef = (el) => { this.siteW = el; };
  // Começar prototype: inside the ISS Cupola (cupola3d.js) with the flight checklist and the mission patch
  // (checklist.js); `?comecar=atual` keeps the project card over the sunrise
  comecarV = (() => {
    try {
      return /[?&]comecar=atual(?:&|$)/.test(window.location.search) ? 'atual' : 'cupula';
    } catch (e) {
      return 'cupula';
    }
  })();
  cupWRef = (el) => { this.cupW = el; };
  cupGlRef = (el) => { this.cupGl = el; };
  siteGlRef = (el) => { this.siteGl = el; };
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
  HOLD = [0.3, 0.45, 0.45, 0.45, 0.35];
  DRIFT = 0.06;
  PASS = 1.7; // screens of scroll per passage (TR, 1.0, stays for ?legacy)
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
    const La = ia === 0 || a.L == null ? this.heroL : a.L, Lb = ib === 0 || b.L == null ? this.heroL : b.L;
    const alt = Math.exp(Math.log(a.alt) + (Math.log(b.alt) - Math.log(a.alt)) * e);
    // (the position as a continuous number: 1.5 is halfway between the first station and the second)
    const pc = ia + (ib - ia) * e;
    return { S: S, e: e, L: La + (Lb - La) * e, aU: a.aU + (b.aU - a.aU) * e, n: a.n + (b.n - a.n) * e, y: (a.y || 0) + ((b.y || 0) - (a.y || 0)) * e, alt: alt, pc: pc };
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
      // (the climb sinks the horizon a little more at each station: the planet falls away under the camera)
      apex: apexL + (apexE - apexL) * a + (P.y || 0) * vh,
      Rc: a > 0.001 ? 2.2 * vw / a : 0,
      c: 1 + 1.6 * a,
      cs: 1 + 4 * a,
      drift: this.layers ? 240 * p : 0,
      tilt: 0.012 * this.cam * a,
      E: 1 - sm(cl((n - 0.55) / 0.45)),
      // (Começar's sunrise brings the terminator back in from the right as the dawn comes)
      T: -0.5 * vw + 2.0 * vw * sm(cl(n / 0.8)) - this.dawn * 0.8 * vw * sm(cl((n - 0.55) / 0.19)),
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
  // A phone on its side (or any short, wide window): text on the left, the panel or the 3D object on the right.
  isLand(W, H) {
    return H <= 500 && W > H;
  }
  // The 3D objects (the satellite at Site, the balloon at Agente de IA, the Cupola) need WebGL and full motion, on any
  // screen size.
  can3D() {
    return !this.reduce && !this.legacy;
  }
  // A station whose 3D object is coming takes its 3D layout from the start (the cards and the 2D photo it replaces
  // stay out), while the object is still being built: the old elements never show for a moment and flick over to it.
  // They come back only if it fails to build.
  want3D(obj, failed) {
    return !!obj || (this.can3D() && !failed);
  }
  // An object that comes in while its station is on screen (the visitor got there before it was ready) fades in,
  // instead of popping up; one that was ready before (the usual case) arrives with the page, as always.
  in3D(cv, st) {
    if (!cv || !this.vis || !(this.vis[st] > 0)) return;
    cv.classList.remove('in3d');
    void cv.offsetWidth;
    cv.classList.add('in3d');
    cv.addEventListener('animationend', () => cv.classList.remove('in3d'), { once: true });
  }
  // phones and tablets (a screen off the wide layout, or a touch screen): lighter 3D where it is cheap to be
  small() {
    try {
      return !this.isWide(this.state.vw, this.state.vh) || window.matchMedia('(pointer: coarse)').matches;
    } catch (e) {
      return false;
    }
  }
  // A 3D scene at trip position q (see ORD) is near when the visitor is one station away from it or at it: it loads
  // then, so it is ready before it comes into view (also after landing on a station from a link). Not during the
  // opening nor in the first moments of the page, which belong to the opening and to the stage.
  near3D(q) {
    if (this.k < 0 || this.state.intro || performance.now() - (this.mountT || 0) < 1500) return false;
    return Math.abs(this.POS[this.k] - q) <= 1;
  }
  // Where a station's 3D object goes off the wide layout, in viewport px: on an upright screen, under the text block
  // (and its tabs) down to the altitude pill; on a phone on its side, right of the text column. (Wide screens place
  // each object on their own: satPlace, balloonPlace, cupPlace.)
  box3D(i, W, H) {
    if (this.isLand(W, H)) {
      const x0 = Math.max(W * 0.46, (this.tbR && this.tbR[i]) || 0) + 12;
      return { x0: x0, x1: W - 12, y0: (this.hdrH || 48) + 6, y1: H - 10 };
    }
    const y0 = ((this.tbB && this.tbB[i]) || H * 0.45) + 12;
    const y1 = (this.pillT || H) - 10;
    return { x0: 12, x1: W - 12, y0: y0, y1: Math.max(y0 + 140, y1) };
  }
  // Right gutter of the panels: clear of the altitude rail (≥1400) and, on very wide screens, close to the content
  // column (--mx) instead of drifting to the far edge.
  gutR(W) {
    return W >= 1400 ? Math.max(190, Math.max(32, W / 2 - 608) - 160) : 24;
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
  unplace(el) {
    if (!el || el._pk === 'm') return;
    el._pk = 'm';
    el.style.left = '';
    el.style.top = '';
    el.style.bottom = '';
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
    // (S is by position; vis is by station)
    const vis = [0, 0, 0, 0, 0], O = this.ORD;
    if (S.hold) vis[O[S.i]] = 1;
    else {
      vis[O[S.i]] = 1 - sm(cl(S.t / 0.35));
      vis[O[S.j]] = sm(cl((S.t - 0.65) / 0.35));
    }
    const secs = [this.s0, this.s1, this.s2, this.s3, this.s4];
    const wi = this.warmStep(vis);
    for (let i = 0; i < 5; i++) {
      const el = secs[i];
      if (!el) continue;
      // the station being warmed up shows at 0.4% (under one step of 8-bit colour): drawn, never seen
      const v = i === wi && vis[i] === 0 ? 0.004 : vis[i];
      const dy = this.reduce ? 0 : (this.POS[i] === S.i && !S.hold ? -1 : 1) * (1 - v) * 26;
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
      // (1 · Site has no panel: the satellite's monitor shows the site, satFrame)
      // 2 · Cibersegurança: the sky, the rim and the threats stay clear, so the panel sits in the text column, under
      // the paragraph and above the "também nesta camada" strip; its leader runs from its right edge to the defence
      // layer in focus. Only a screen too short for that puts it back on the planet, under the rim (never past the
      // bottom edge).
      if (vis[2] > 0.001 && G.Rc > 0) {
        const Lg = this.layGeo(G);
        const nx = W * 0.83, ny = this.arcY(Lg, this.lay, nx);
        const pw = (this.p2 && this.p2.offsetWidth) || 400;
        let ph = (this.p2 && this.p2.offsetHeight) || 260;
        const al = this.alsoR && this.alsoR[2];
        const colL = (this.tbL && this.tbL[2]) || 0, colT = ((this.tbB && this.tbB[2]) || 0) + 28;
        const colF = al ? al.t - 16 : H - 24;
        // short of room in the column, the card goes compact (the three layers in a row, without their lines); it
        // grows back once the full card fits again
        if (this.p2 && colL > 0) {
          const cmp = this.p2.classList.contains('cmp');
          if (!cmp && colT + ph > colF) {
            this.p2Full = ph;
            this.p2.classList.add('cmp');
            ph = this.p2.offsetHeight;
          } else if (cmp && this.p2Full && colT + this.p2Full <= colF) {
            this.p2.classList.remove('cmp');
            ph = this.p2.offsetHeight;
          }
        }
        if (colL > 0 && colT + ph <= colF) {
          this.place(this.p2, colL, colT, null);
          const ax = colL + pw, ay = colT + 30;
          this.p2A = [ax - 40, colT, -1];
          this.leader(ov['2'], nx, ny, ax, ay);
        } else {
          const left = Math.max(tbR[2] + 16, Math.min(nx - 312, W - pw - gut));
          const lx = Math.max(left + 16, Math.min(left + pw - 16, nx - 40));
          // never over the "também nesta camada" strip when they share columns (1024 px: it runs under the panel)
          const floor = al && al.r > left && al.l < left + pw ? al.t - 12 : H - 24;
          const top = Math.max((this.hdrH || 64) + 10, Math.min(this.limbY(G, nx) + 34, floor - ph));
          this.place(this.p2, left, top, null);
          this.p2A = [left + 34, top, 1];
          this.leader(ov['2'], nx, ny, lx, top);
        }
      }
      // 3 · Agente de IA: the balloon's phone shows the agent's chat (balloonFrame); without the 3D, the 2D satellite
      if (vis[3] > 0.001 && G.Rc > 0) this.placeAgent(G, W, H, short, tbR, ov);
      // 4 · Começar: the project panel on the right, above the planet's rim (inside the Cupola it steps aside)
      if (vis[4] > 0.001) {
        const p = this.p4, pw = (p && p.offsetWidth) || 384, ph = (p && p.offsetHeight) || 330;
        const pl = Math.max((tbR[4] || 0) + 24, W - pw - gut);
        this.place(p, pl, Math.max((this.hdrH || 64) + 10, Math.min(H * 0.22, this.limbY(G, pl) - 24 - ph)), null);
      }
    } else {
      this.unplace(this.p2);
      if (this.p2) this.p2.classList.remove('cmp');
      this.unplace(this.p3);
      this.unplace(this.p4);
      this.ag = null;
    }
    // the Segurança leader gives way to the card's tracking lines while a threat is followed (bolide.js)
    // (the site's screen sits on the satellite itself and the agent's on the balloon's phone: no leader for them)
    for (let i = 2; i <= 4; i++) this.setO(ov[String(i)] && ov[String(i)].g, wide && i !== 3 ? vis[i] * (i === 2 ? 1 - (this.trkA || 0) : 1) : 0);
    // HUD
    const k = O[S.hold ? S.i : S.t < 0.5 ? S.i : S.j];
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
    // the rail's "you are here" mark climbs with the camera, continuously, between the stations' marks
    const rk = Math.max(0, Math.min(this.RAIL_Y.length - 1, P.pc || 0)), r0 = Math.floor(rk), r1 = Math.min(this.RAIL_Y.length - 1, r0 + 1);
    const ry = (this.RAIL_Y[r0] + (this.RAIL_Y[r1] - this.RAIL_Y[r0]) * (rk - r0)).toFixed(1) + 'px';
    if (ry !== this.railY && this.railEl) {
      this.railY = ry;
      this.railEl.style.setProperty('--me', ry);
    }
    this.vis = vis;
    // the security station tours its layers until the visitor picks one (not with reduced motion: nothing changes
    // by itself then)
    if (vis[2] > 0.95 && this.layPicked < 0 && !this.state.intro && !this.reduce) {
      this.layT += dt;
      if (this.layT > 4.2) this.setLayer((this.lay + 1) % 3, false);
    }
    // the site station tours the kinds of site by itself until the visitor picks one, on the satellite's monitor's clock:
    // the next kind comes when a whole loop (load, scroll, tap, answer) has played (screen.js sets scrDone); the
    // timer is only a safety net for when no screen is drawn
    if (vis[1] > 0.95 && this.tyPicked < 0 && !this.state.intro && !this.reduce) {
      this.tyT += dt;
      if (this.scrDone || this.tyT > TOUR * 2) this.setType((this.ty + 1) % this.TY.length, false);
    }
    // the agent station plays one conversation at a time
    this.runTask(dt, vis[3]);
    this.runStep(dt, vis[4]);
    // the sunrise follows the step in focus (and sets again when the cycle starts over)
    if (vis[4] > 0) {
      const tg = this.DAWN[this.sp || 0];
      this.dawn = this.reduce ? tg : this.dawn + (tg - this.dawn) * Math.min(1, dt * 0.85);
    }
    // where the visitor lingers is remembered, silently: it only picks the topic of the agent and of the closing invitation
    if (S.hold && !this.state.intro && S.i >= 1 && S.i <= 3) this.dwell[O[S.i]] += dt;
  }
  layGeo(G) {
    const d = G.vh < 700 ? [40, 24, 11] : [80, 48, 22];
    return { cx: G.vw / 2, cy: G.apex + G.Rc, r: d.map((v) => G.Rc + v) };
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
  // a click in the open sky sends the visitor's own threat: the next fireball comes in over that point
  spawn(G, L, at) {
    if (at) this.protoAt = at;
  }
  // the panel side of a stopped threat
  reportStop(type, layer, user) {
    if (user) this.attacks += 1;
    this.emit('jr:stop', { type: type, layer: layer, user: !!user });
    const name = this.LAY[layer][0];
    this.setText(this.p2, 'last', user ? 'Seu ataque de ' + type + ' parou na ' + name + '.' : 'Ataque de ' + type + ' parado na ' + name + '.');
  }
  drawFx(G, dt) {
    const cv = this.fxEl, ctx = this.fxCtx;
    if (!cv || !ctx || !G) return;
    this.balloonFrame(G, dt);
    this.cupFrame(G, dt);
    // the satellite's 3D loads with the first look at the Site station (or right away, landing on it from a link)
    // (loaded early, while the hero rests, so it is ready to rise into view the first time)
    const vp = this.vis || [0, 0, 0, 0, 0];
    if (this.can3D() && (vp[1] > 0 || this.near3D(this.POS[1]) || (vp[0] > 0 && !this.state.intro && performance.now() - (this.mountT || 0) > 1500))) this.sat3DLoad(vp[1] > 0);
    this.satFrame(G, dt);
    const vis = this.vis || [0, 0, 0, 0, 0];
    // (Começar draws nothing here: its sunrise is in the stage's shader)
    const v2 = G.Rc > 0 ? vis[2] : 0, v3 = G.Rc > 0 && this.ag ? vis[3] : 0;
    if (v2 < 0.01 && this.secOn) {
      this.secOn = false;
      this.bo = null;
    }
    if (v3 < 0.01 && this.agOn) {
      this.agOn = false;
      this.bm = null;
      this.rp = [];
    }
    if (v2 < 0.01 && v3 < 0.01) {
      if (this.fxOn) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, cv.width, cv.height);
        this.fxOn = false;
      }
      return;
    }
    this.fxOn = true;
    this.fxClock += dt;
    const W = G.vw, H = G.vh, D = Math.min(window.devicePixelRatio || 1, this.Q.fxD);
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
      // (the balloon and its phone, or the 2D satellite and its CRT, are drawn by balloonFrame and satFrame, also while
      // the camera arrives at them and passes them)
    }
    ctx.globalAlpha = 1;
  }
  // The climb in parallax (ascent.js): cloud wisps falling past the camera on the way up from the hero, and ice
  // crystals streaking down while the page moves, up to orbit. Not with reduced motion nor in ?legacy. The wisps are
  // cut from the stage's own cloud atlas once the opening is over (the image is in the browser's cache by then).
  drawAsc(P, G, dt) {
    const cv = this.ascEl, ctx = this.ascCtx;
    if (!cv || !ctx || this.reduce || this.legacy) return;
    if (!this.wispT && !this.state.intro) {
      this.wispT = true;
      if (this.Q.wisps > 0) this.loadImg('/journey/tufts.webp')
        .then((im) => {
          if (this.dead) return;
          const S = buildWisps(im, this.SPR);
          if (im && typeof im.close === 'function') im.close();
          if (!S.length) return;
          this.wisps = S;
          this.wispL = seedWisps(this.Q.wisps, S.length);
        })
        .catch(() => { /* no wisps: the climb keeps its stage and crystals */ });
      this.crys = seedCrystals(this.Q.crys);
    }
    // scroll speed (px/s, smoothed), from the camera's own position: it follows the scroll
    const v = this.ascPrev == null || !(dt > 0) ? 0 : (this.ys - this.ascPrev) / dt;
    this.ascPrev = this.ys;
    this.ascV = (this.ascV || 0) + (v - (this.ascV || 0)) * Math.min(1, dt * 10);
    const W = G.vw, H = G.vh, D = Math.min(window.devicePixelRatio || 1, 1.25, this.Q.fxD);
    if (cv.width !== Math.round(W * D) || cv.height !== Math.round(H * D)) {
      cv.width = Math.round(W * D);
      cv.height = Math.round(H * D);
    }
    ctx.setTransform(D, 0, 0, D, 0, 0);
    const on = drawAscent(this, ctx, G, P, this.ascV);
    if (on) this.ascOn = true;
    else if (this.ascOn) {
      this.ascOn = false;
      ctx.clearRect(0, 0, W, H);
    }
  }
  // The hero's sun (sun.js): its glow and disc behind the title, the lens reflections over it. Whole at the hero, gone a
  // little into the climb; each canvas is cleared once when it goes. With reduced motion it stays still.
  drawSunL(G, dt) {
    const cv = this.sunEl, ctx = this.sunCtx, lv = this.sunLensEl, lc = this.sunLensCtx;
    if (!cv || !ctx) return;
    const vis = sunVis(this);
    const W = G.vw, H = G.vh;
    if (vis < 0.003) {
      if (this.sunOn) {
        this.sunOn = false;
        ctx.clearRect(0, 0, cv.width, cv.height);
        if (lc) lc.clearRect(0, 0, lv.width, lv.height);
      }
      return;
    }
    this.sunOn = true;
    if (!this.reduce) this.sunT = (this.sunT || 0) + dt;
    const D = Math.min(window.devicePixelRatio || 1, 1.25, this.Q ? this.Q.fxD : 1);
    for (const [c, g] of [[cv, ctx], [lv, lc]]) {
      if (!c || !g) continue;
      if (c.width !== Math.round(W * D) || c.height !== Math.round(H * D)) {
        c.width = Math.round(W * D);
        c.height = Math.round(H * D);
      }
      g.setTransform(D, 0, 0, D, 0, 0);
      g.clearRect(0, 0, W, H);
    }
    // the hero's own horizon (its pose may tip the camera on short screens), to hold the sun to it as the climb sinks it
    const key = W + 'x' + H + 'x' + this.heroL;
    if (this.sunKey !== key) { this.sunKey = key; this.sunA0 = this.geo(this.pose(0), 0).apex; }
    drawSun(this, ctx, lc, G, vis, this.sunT || 0, this.sunA0);
  }
  // Segurança: threats as real fireballs (one at a time, or a volley per click), stopped at the altitude of a layer (bolide.js).
  // The three layers are lines on those arcs, with their names (drawLayers); with reduced motion only the lines stay.
  drawSec(ctx, G, v, dt) {
    ctx.globalAlpha = v;
    const Lg = this.layGeo(G);
    drawLayers(this, ctx, G, v, dt, Lg);
    if (!this.reduce) drawBolide(this, ctx, G, v, dt, Lg);
    ctx.globalAlpha = 1;
  }
  // ---------------------------------------------------------------- the satellite: the site on its monitor (Site, in 3D), or the agent's CRT (Agente de IA, the 2D photo)
  // size of the satellite photo (Sentinel-6, 1600x999): nearly the whole screen height, never wider than the screen
  satSize(W, H) {
    const w = Math.min(W * 0.95, (H * 1.05) / 0.624);
    return { w: w, h: w * 0.624 };
  }
  // Where the satellite sits and how big. glY is the 3D anchor, px its size in px: the monitor's width (aim) or the
  // satellite's span.
  // The 3D one, at the Site station, is placed by its monitor (sat3d.js: aim): the site on it is what the visitor
  // reads, so the monitor is about as large as a page can be and still leave the text column alone, right of it; the
  // satellite around it is seen close, its wings running off the screen's sides.
  // The 2D photo (Agente de IA, without the 3D) sits low on the right, turned three-quarters, its panel (the agent's
  // output) under the heading's line.
  satPlace(W, H, a3) {
    if (a3) {
      if (!this.isWide(W, H)) return this.satPlace3(W, H);
      const left = ((this.tbR && this.tbR[1]) || W * 0.44) + 40;
      const mon = Math.max(280, Math.min(560, (W - left - this.gutR(W)) * 0.72, H * 0.4 * 1.5));
      // (the housing round the screen is wider than it: it stays clear of the text column)
      const ax = Math.max(left + mon * 0.62, W * 0.68), ay = H * 0.5 + (this.hdrH || 64) * 0.4;
      // (satH sets how far it travels coming and going: seen this close, its wings reach well past the screen)
      return { satW: mon * 4, satH: H * 1.6, ax: ax, ay: ay, glY: ay, px: mon, aim: true };
    }
    const b = this.satSize(W, H), ay = Math.max(H * 0.7, (this.h2B || 0) + b.h * 0.3);
    return { satW: b.w, satH: b.h, ax: W * 0.68, ay: ay, glY: ay - H * 0.14, px: b.w * 1.45 };
  }
  // Off the wide layout the satellite is only in 3D (the 2D photo would be too small to read; the Agent station keeps
  // its card instead). It is seen close, centred on its monitor in what the text and the kinds of site leave free
  // (box3D): the monitor's housing (wider than its screen) about fills that room's width, so the body round it fills
  // the width and the wings run off its sides; a little low in it, so the bus above it stays clear of the tabs.
  satPlace3(W, H) {
    const b = this.box3D(1, W, H), bw = b.x1 - b.x0, bh = b.y1 - b.y0, land = this.isLand(W, H);
    const mon = Math.max(150, Math.min(460, bw * (land ? 0.6 : 0.64), bh * 0.6 * 1.5));
    const ax = (b.x0 + b.x1) / 2, ay = b.y0 + bh * (land ? 0.5 : 0.56);
    return { satW: mon * 4, satH: H * 1.6, ax: ax, ay: ay, glY: ay, px: mon, aim: true };
  }
  // Agent station on wide screens: no card; the balloon (balloonFrame), or without it the 2D satellite (satFrame).
  placeAgent(G, W, H, short, tbR, ov) {
    const { satH: satH, ax: ax, ay: ay } = this.satPlace(W, H, false);
    this.ag = { a: { x: ax, y: ay }, d: { x: ax, y: ay + satH * 0.45 }, sc: 1.5, fd: short ? 24 : 46, ld: short ? 19 : 23 };
  }
  // The satellite is not part of a section, so it does not fade with them: it is always at its final size and place,
  // and the scroll brings it into view like page content. Scroll position s: -1 at the end of the hold before its
  // station, 0 through the whole hold, +1 at the start of the next one. It rises in from below the frame the moment the
  // page starts moving towards it, and as the visitor goes on it carries on upward and leaves through the top (and
  // the reverse when scrolling up). Inside the hold it floats.
  // In 3D it is the Site station's, and its monitor shows the live site (screen.js, the desktop layout in a browser
  // window). Without the 3D (no WebGL, reduced motion, or it failed to build) the Site station is its text column and
  // the Agent station keeps the 2D photo (Sentinel-6, a NASA/JPL render; see .sat3d) on wide screens, its CRT typing
  // the agent's results (crt.js).
  satFrame(G, dt) {
    const el = this.sat1;
    if (!el) return;
    const W = G.vw, H = G.vh, T = this.T;
    // the 3D satellite's layout from the start, while it is still on its way (want3D): the 2D photo stays out, so it
    // never shows for a moment before it and flicks over to it
    const a3 = this.want3D(this.s3d, this.s3dFail) && !!this.satGl;
    if (a3 !== this.satGone) {
      this.satGone = a3;
      if (this.rootEl) this.rootEl.classList.toggle('site3d', a3);
      el.classList.toggle('w3', a3);
    }
    const q = this.POS[a3 ? 1 : 3];
    // (the 2D photo only on the wide layout, in orbit; the 3D one once it is built)
    let on = (a3 ? !!this.s3d : this.isWide(W, H) && G.Rc > 0) && T.hs.length > 4;
    let s = 0;
    if (on) {
      const ys = this.ys, a0 = T.he[q - 1], a1 = T.hs[q], b0 = T.he[q], b1 = T.hs[q + 1];
      if (ys < a1) s = -Math.min(1, (a1 - ys) / Math.max(1, a1 - a0));
      else if (ys > b0) s = Math.min(1, (ys - b0) / Math.max(1, b1 - b0));
      if (s <= -1 || s >= 1) on = false;
    }
    if (on && this.reduce) on = s === 0;
    if (!on) {
      if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
      this.satOn = false;
      // (no stale position: coming back later must not read as a violent push)
      this.satPrevY = null;
      // (shown again, its first 3D frame is always drawn)
      this.s3dK = null;
      return;
    }
    if (el.style.visibility !== 'visible') el.style.visibility = 'visible';
    this.satOn = true;
    const SP = this.satPlace(W, H, a3), satW = SP.satW, satH = SP.satH, ax = SP.ax, ay = SP.ay;
    // how far it travels: from just below the frame (s = -1) to just above it (s = +1), straight with the scroll,
    // so it shows up as soon as the page starts moving
    const e = s;
    // (with room to spare: the 3D satellite's wings and antennas reach past the photo's frame)
    const below = H - (ay - satH * 0.5) + 12 + H * 0.3, above = ay + satH * 0.5 + 12 + H * 0.3;
    const y = ay - e * (s < 0 ? below : above);
    const sv = Math.round(satW) + 'px';
    if (el._sw !== sv) {
      el._sw = sv;
      el.style.setProperty('--sw', sv);
    }
    const tr = 'translate(' + ax.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
    if (el.style.transform !== tr) el.style.transform = tr;
    this.setO(el, 1);
    // scroll speed in screens per second (smoothed): it gives the 3D satellite a push that it rides out
    const v = this.satPrevY == null ? 0 : (this.ys - this.satPrevY) / Math.max(dt, 1e-3) / H;
    this.satPrevY = this.ys;
    this.satKick = (this.satKick || 0) + (Math.max(-4, Math.min(4, v)) - (this.satKick || 0)) * Math.min(1, dt * 8);
    const S3 = this.s3d, gl = this.satGl;
    if (a3 && S3) {
      // the GL canvas is the size of the screen and stays over it while the satellite travels (the satellite moves
      // inside the scene): it is never cut by the canvas's own edge, only by the screen's
      const pos = -ax + 'px', top = (-y).toFixed(1) + 'px';
      if (gl.style.left !== pos) gl.style.left = pos;
      if (gl.style.top !== top) gl.style.top = top;
      if (gl._w !== W || gl._h !== H) {
        gl._w = W;
        gl._h = H;
        gl.style.width = W + 'px';
        gl.style.height = H + 'px';
      }
      const scr = drawScreen(this, this.monCv, 'd', dt);
      // (at rest on a fast screen it may skip a frame: the time and a pending screen upload wait for the next one; see
      // tick)
      this.s3dDt = (this.s3dDt || 0) + dt;
      this.s3dScr = this.s3dScr || scr;
      const key = W + '|' + H;
      if (!this.go3 && this.s3dK === key) return;
      this.s3dK = key;
      S3.setSize(W, H, this.dpr3(), ax, SP.glY + (y - ay), SP.px, SP.aim);
      S3.frame(this.s3dDt, { mx: this.mx || 0, my: this.my || 0, kick: this.satKick, scr: this.s3dScr });
      this.s3dDt = 0;
      this.s3dScr = false;
      return;
    }
    if (a3) return;
    this.satTurn = { rz: s * 2, ry: 0 };
    this.floatSat(G, dt);
    drawCRT(this, dt, 1);
  }
  // The 3D satellite (three.js, ~150 KB, and its model, prefetch3D) loads with WebGL and full motion (ahead3D, or with
  // the first look at the Site station); until it is ready the station is its text column. If it fails, the Agent
  // station gets its 2D photo back on wide screens.
  sat3DLoad(now) {
    if (this.s3dTried || !this.can3D() || !this.satGl || !(now || this.calm3D())) return this.s3dP;
    this.s3dTried = true;
    this.b3++;
    // The monitor's screen: the desktop layout (screen.js draws it 1100 wide) on a 3:2 screen, painted white like an
    // empty page. It is made at its final size: three.js sizes the texture's GPU storage on its first upload, so a
    // canvas that grew afterwards would leave the screen blank for good.
    const mon = document.createElement('canvas');
    // (at the level's resolution: screen.js draws to the canvas's size)
    mon.width = Math.round(1100 * this.Q.tex);
    mon.height = Math.round(734 * this.Q.tex);
    const mc = mon.getContext('2d');
    mc.fillStyle = '#ffffff';
    mc.fillRect(0, 0, mon.width, mon.height);
    this.monCv = mon;
    // phones and tablets: a lighter shadow map (the sun's shadows are redrawn every frame)
    const lite = this.small();
    // (the model downloaded during the opening, if it was: prefetch3D; its bytes are let go once it is built)
    const glb = this.glbP || null;
    this.glbP = null;
    return (this.s3dP = import('./sat3d')
      .then((m) => m.createSat3D(this.satGl, mon, { shadow: this.Q.shadow ? (lite ? 1024 : this.Q.shadow) : 0, aa: this.Q.aa, aniso: this.Q.aniso, glb: glb, mon: 1.25, step: () => this.pause3D(1) }))
      .then((o) => {
        // (given up while it was being built: it came too late, or the machine stepped down to no 3D)
        if (this.dead || this.s3dFail) return o.dispose();
        this.s3d = o;
        if (this.sat1) this.sat1.classList.add('gl');
        this.in3D(this.satGl, 1);
      })
      .catch((err) => {
        // the Site station stays its text column; the Agent station gets the 2D photo back
        this.s3dFail = true;
        if (typeof console !== 'undefined') console.warn('[sat3d]', err && err.message ? err.message : err);
      })
      .finally(() => { this.b3--; }));
  }
  // ---------------------------------------------------------------- agent station: the balloon (site3d.js, chat.js)
  // With WebGL and full motion, a weather balloon carries a phone whose screen is the agent's live chat; like the
  // satellite it is outside the sections: at its place through the hold, coming up from below as the page arrives and
  // leaving through the top as it goes on to Segurança (it rises on). Without them (no WebGL, reduced motion) the
  // station keeps the card with the conversation (and, on wide screens, the 2D satellite: satFrame).
  // Where the phone hangs (its centre at rest, px) and how tall it is. Wide: right of the text column, large enough to
  // read its screen (about half the screen's height). Elsewhere: low in what the text and the abilities leave free
  // (box3D), so the parachute and the balloon rise above it, the balloon behind the text, under its veil.
  balloonPlace(W, H) {
    if (this.isWide(W, H)) return { ax: W * 0.68, ay: H * 0.62, ph: Math.max(300, Math.min(480, H * 0.47)) };
    const b = this.box3D(3, W, H), bw = b.x1 - b.x0, bh = b.y1 - b.y0, land = this.isLand(W, H);
    const ph = Math.max(150, Math.min(480, bh * (land ? 0.94 : 0.9), bw * 1.2));
    return { ax: b.x0 + bw * (land ? 0.36 : 0.4), ay: b.y1 - ph * 0.5, ph: ph };
  }
  balloonFrame(G, dt) {
    const vis = this.vis || [0, 0, 0, 0, 0];
    const W = G.vw, H = G.vh, T = this.T, ok = this.can3D(), q = this.POS[3];
    let on = !!this.siteW && ok && T.hs.length > 4;
    let s = 0;
    if (on) {
      const ys = this.ys, a0 = T.he[q - 1], a1 = T.hs[q], b0 = T.he[q], b1 = T.hs[q + 1];
      if (ys < a1) s = -Math.min(1, (a1 - ys) / Math.max(1, a1 - a0));
      else if (ys > b0) s = Math.min(1, (ys - b0) / Math.max(1, b1 - b0));
      if (s <= -1 || s >= 1) on = false;
    }
    // the 3D loads while the visitor is at the station before it, so it does not swap in on screen (or right away,
    // landing on the station from a link)
    if (ok && (vis[this.ORD[q - 1]] > 0.3 || vis[3] > 0 || this.near3D(q))) this.balloon3DLoad(vis[3] > 0);
    const S3 = on ? this.s3s : null;
    const show = !!S3;
    if (show !== this.balloonOn) {
      this.balloonOn = show;
      if (this.siteW) this.siteW.style.visibility = show ? 'visible' : 'hidden';
    }
    // The card with the conversation steps aside for the balloon (journey.css: off the wide layout, where the card is
    // in the station's flow; on wide screens it is never shown), from the start, while the balloon is still on its
    // way (want3D). On an upright phone a veil behind the title keeps it legible over the latex.
    const gone = ok && this.want3D(this.s3s, this.s3sFail);
    if (gone !== this.balloonGone) {
      this.balloonGone = gone;
      if (this.rootEl) this.rootEl.classList.toggle('agent3d', gone);
    }
    if (!show) {
      this.balloonPrevY = null;
      // (shown again, its first frame is always drawn)
      this.s3sK = null;
      return;
    }
    const gl = this.siteGl;
    if (gl._w !== W || gl._h !== H) {
      gl._w = W;
      gl._h = H;
      gl.style.width = W + 'px';
      gl.style.height = H + 'px';
    }
    // Coming and going, the rig moves inside the scene, not the canvas: the canvas stays over the whole screen, so the
    // balloon, high above the phone, is never cut by the canvas's own edge while it travels (only by the screen's).
    // It travels far enough that at either end nothing of it is left on screen.
    if (gl.style.transform) gl.style.transform = '';
    const travel = -s * H * 1.32;
    // scroll speed in screens per second (smoothed): a push the phone swings out
    const v = this.balloonPrevY == null ? 0 : (this.ys - this.balloonPrevY) / Math.max(dt, 1e-3) / H;
    this.balloonPrevY = this.ys;
    this.balloonKick = (this.balloonKick || 0) + (Math.max(-4, Math.min(4, v)) - (this.balloonKick || 0)) * Math.min(1, dt * 8);
    const scr = drawChat(this, this.phoneCv, dt);
    // (at rest on a fast screen it may skip a frame: the time and a pending screen upload wait for the next one; see tick)
    this.s3sDt = (this.s3sDt || 0) + dt;
    this.s3sScr = this.s3sScr || scr;
    const key = W + '|' + H;
    if (!this.go3 && this.s3sK === key) return;
    this.s3sK = key;
    const P = this.balloonPlace(W, H);
    S3.setSize(W, H, this.dpr3(), P.ax, P.ay + travel, P.ph);
    S3.frame(this.s3sDt, { mx: this.mx || 0, my: this.my || 0, kick: this.balloonKick, scr: this.s3sScr });
    this.s3sDt = 0;
    this.s3sScr = false;
  }
  // ---------------------------------------------------------------- Começar: inside the Cupola (prototype)
  // With WebGL and full motion the camera goes in: the Cupola's frame comes in from beyond the edges of the screen as
  // the station arrives, the sunrise is seen through its windows, and the project is a flight checklist floating on a
  // clipboard, with the mission patch on it. The card leaves; its button moves to the text column.
  // Where the central window (centre, radius) and the clipboard (centre, height) go, in px.
  cupPlace(G, W, H) {
    if (this.isWide(W, H)) {
      // the central window is centred near where the sun comes up over the limb (0.9 of the width), so the sunrise is
      // framed by it; the clipboard floats between the text column and the window, overlapping only its left edge
      // (the limb a little over half the radius under the window's centre: the sun comes up in its lower half; the
      // climb has sunk the horizon, so the window follows it down, within reason)
      const R = Math.min(H * 0.2, W * 0.13), wx = W * 0.82, wy = Math.min(H * 0.72, this.limbY(G, W * 0.9) - R * 0.55);
      // (narrower screens: a smaller clipboard, so the window and its sunrise stay in view)
      const ch = Math.min(H * 0.54, 560, W * 0.36), cw = ch * 0.735;
      const cx = Math.min(Math.max((this.tbR && this.tbR[4]) || 0, W * 0.4) + 40 + cw / 2, wx - R - cw * 0.3);
      return { win: { x: wx, y: wy, r: R }, clip: { x: cx, y: H * 0.5, h: ch } };
    }
    // Elsewhere, in what the text, the steps and the button leave free (box3D): the window on the right, over the
    // sunrise, the clipboard on the left overlapping its edge. The limb is taken at the station's own pose (not the
    // camera's of this frame), so the window does not slide, and the frame is not rebuilt, while the camera arrives.
    const b = this.box3D(4, W, H), bw = b.x1 - b.x0, bh = b.y1 - b.y0;
    const R = Math.max(36, Math.min(bw * 0.21, bh * 0.27, 120));
    const T = this.T, q = this.POS[4], key = W + '|' + H + '|' + (T.hs[q] | 0);
    if (this.cupLimbK !== key) {
      this.cupLimbK = key;
      const y = T.hs[q] + 1, G4 = this.geo(this.pose(y), y), dx = W * 0.4;
      this.cupLimb = G4.apex + (G4.Rc > 0 ? G4.Rc - Math.sqrt(Math.max(G4.Rc * G4.Rc - dx * dx, 0)) : 0);
    }
    const wx = b.x1 - Math.max(R * 1.05, bw * 0.17);
    const wy = Math.max(b.y0 + R * 1.1, Math.min(b.y1 - R * 1.1, this.cupLimb - R * 0.05));
    // (a little short of the box: it floats, tilted, and drifts up as it arrives)
    const ch = Math.max(150, Math.min(bh * 0.9, 560, (bw * 0.66) / 0.735)), cw = ch * 0.735;
    return { win: { x: wx, y: wy, r: R }, clip: { x: b.x0 + cw / 2 + bw * 0.02, y: (b.y0 + b.y1) / 2, h: ch } };
  }
  cupFrame(G, dt) {
    if (this.comecarV !== 'cupula') return;
    const vis = this.vis || [0, 0, 0, 0, 0];
    const W = G.vw, H = G.vh, T = this.T;
    const ok = !!this.cupW && this.can3D() && T.hs.length > 4;
    // loaded while the visitor is still at the satellite, so it is ready when they arrive
    const q = this.POS[4];
    if (ok && (vis[this.ORD[q - 1]] > 0.3 || vis[4] > 0 || this.near3D(q))) this.cup3DLoad(vis[4] > 0);
    const ys = this.ys, a0 = T.he[q - 1], a1 = T.hs[q];
    const enter = ok ? (ys >= a1 ? 1 : Math.max(0, (ys - a0) / Math.max(1, a1 - a0))) : 0;
    const C3 = enter > 0 ? this.c3d : null, show = !!C3;
    if (show !== this.cupOn) {
      this.cupOn = show;
      this.cupW.style.visibility = show ? 'visible' : 'hidden';
    }
    const gone = ok && this.want3D(this.c3d, this.c3dFail);
    if (gone !== this.cupGone) {
      this.cupGone = gone;
      if (this.rootEl) this.rootEl.classList.toggle('cupola', gone);
    }
    if (!show) {
      this.cupPrevY = null;
      // (shown again, its first frame is always drawn)
      this.c3dK = null;
      return;
    }
    const gl = this.cupGl;
    if (gl._w !== W || gl._h !== H) {
      gl._w = W;
      gl._h = H;
      gl.style.width = W + 'px';
      gl.style.height = H + 'px';
    }
    const v = this.cupPrevY == null ? 0 : (this.ys - this.cupPrevY) / Math.max(dt, 1e-3) / H;
    this.cupPrevY = this.ys;
    this.cupKick = (this.cupKick || 0) + (Math.max(-4, Math.min(4, v)) - (this.cupKick || 0)) * Math.min(1, dt * 8);
    const page = drawChecklist(this, this.pageCv, dt), patch = drawPatch(this, this.patchCv);
    // (at rest on a fast screen it may skip a frame: see balloonFrame and tick)
    this.c3dDt = (this.c3dDt || 0) + dt;
    this.c3dPg = this.c3dPg || page;
    this.c3dPt = this.c3dPt || patch;
    const key = W + '|' + H;
    if (!this.go3 && this.c3dK === key) return;
    this.c3dK = key;
    const P = this.cupPlace(G, W, H);
    this.c3d.setSize(W, H, this.dpr3(), P.win, P.clip, enter);
    const pen = this.pageCv._st && this.pageCv._st.pen;
    this.c3d.frame(this.c3dDt, { mx: this.mx || 0, my: this.my || 0, kick: this.cupKick, dawn: this.dawn, page: this.c3dPg, patch: this.c3dPt, pen: pen });
    this.c3dDt = 0;
    this.c3dPg = false;
    this.c3dPt = false;
  }
  cup3DLoad(now) {
    if (this.c3dTried || !this.cupGl || !(now || this.calm3D())) return this.c3dP;
    this.c3dTried = true;
    this.b3++;
    // the pen's handwriting face (layout.tsx, --font-hand): asked for now, the page redraws once it is in
    try {
      const hf = window.getComputedStyle(document.documentElement).getPropertyValue('--font-hand').trim();
      if (hf && document.fonts) document.fonts.load('600 30px ' + hf).then(() => { this.handFont = hf; }).catch(() => {});
    } catch (e) {
      /* keep the italic fallback */
    }
    const pg = document.createElement('canvas');
    pg.width = Math.round(720 * this.Q.tex);
    pg.height = Math.round(960 * this.Q.tex);
    const pt = document.createElement('canvas');
    pt.width = pt.height = Math.round(512 * this.Q.tex);
    this.pageCv = pg;
    this.patchCv = pt;
    return (this.c3dP = import('./cupola3d')
      .then((m) => m.createCupola(this.cupGl, pg, pt, { aa: this.Q.aa, aniso: this.Q.aniso, step: () => this.pause3D(4) }))
      .then((o) => {
        if (this.dead || this.c3dFail) return o.dispose();
        this.c3d = o;
        this.in3D(this.cupGl, 4);
      })
      .catch((err) => {
        // back to the card
        this.c3dFail = true;
        if (typeof console !== 'undefined') console.warn('[cupola3d]', err && err.message ? err.message : err);
      })
      .finally(() => { this.b3--; }));
  }
  // A 3D object is built (three.js's chunk, its WebGL context, its environment map, its model) while the page rests:
  // building it is a long task and a pause of the GPU, which in the middle of a scroll reads as a hitch. It still loads
  // a station ahead, as soon as the visitor stops; `now` (its own station is on screen) builds it right away.
  calm3D() {
    return !this.anim && !this.down && performance.now() - (this.scT || 0) > 300;
  }
  // All three 3D objects are ready before the visitor reaches them, not only the one a station ahead. During the
  // opening, only what costs the page nothing: the satellite's model (4 MB) downloads once the stage's own textures are
  // in (never competing with them), with low priority, unless the visitor asked to save data.
  prefetch3D() {
    if (this.glbP !== undefined) return;
    this.glbP = null;
    if (!this.can3D() || typeof fetch !== 'function') return;
    try {
      if (navigator.connection && navigator.connection.saveData) return;
    } catch (e) {
      /* no hint: download it */
    }
    this.glbP = fetch('/journey/ssl1300-q.glb', { priority: 'low' })
      .then((r) => (r.ok ? r.arrayBuffer() : null))
      .catch(() => null);
  }
  // Building them is main-thread work (~140 ms for the balloon, ~110 ms for the satellite, ~75 ms for the Cupola on a
  // fast PC; several times that on a weak phone), and the opening is drawn frame by frame by that same thread: built
  // while the logo was being written, they froze it for up to ~0.6 s and held the stage back by two seconds
  // (measured). So they start once the logo is in place (4.15 s into the opening, when only the dark veil's last fade
  // is left; once it is gone, if it was skipped) and go on at rest: one after the other, nearest station first, each
  // in short steps with a frame between them (pause3D). The stations' own triggers stay (a station on screen builds
  // its object at once).
  ahead3D() {
    if (this.a3 || this.dead || !this.can3D()) return;
    if (this.state.intro && !(this.it0 && !this.skipping && performance.now() - this.it0 >= 4150)) return;
    this.a3 = true;
    const at = this.k >= 0 ? this.POS[this.k] : 0;
    const objs = [[1, () => this.sat3DLoad(true)], [3, () => this.balloon3DLoad(true)]];
    if (this.comecarV === 'cupula') objs.push([4, () => this.cup3DLoad(true)]);
    objs.sort((a, b) => Math.abs(this.POS[a[0]] - at) - Math.abs(this.POS[b[0]] - at));
    (async () => {
      for (const [st, load] of objs) {
        await this.pause3D(st);
        if (this.dead) return;
        await load();
      }
    })();
  }
  // Before each object and between the parts of its build (stepper, gl3d.js): after the next frame, so each part is a
  // task of its own with a frame drawn between them; while the visitor scrolls, only the object whose station is on
  // screen goes on (it is needed now), the others wait for the page to rest.
  pause3D(st) {
    return new Promise((res) => {
      const f = () => {
        if (this.dead || (this.vis && this.vis[st] > 0) || this.calm3D()) setTimeout(res, 0);
        else requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
  }
  // three.js (shared with the satellite's chunk) and the balloon load only with WebGL and full motion; until it is
  // ready (or if it fails) the Agent station keeps its card (and its 2D satellite on wide screens)
  // (each load returns its promise, settled when the object is in or has failed: ahead3D waits for it)
  balloon3DLoad(now) {
    if (this.s3sTried || !this.siteGl || !(now || this.calm3D())) return this.s3sP;
    this.s3sTried = true;
    this.b3++;
    // the phone's screen: the chat at 390 x 844 (chat.js), drawn at 1.6x
    const ph = document.createElement('canvas');
    ph.width = Math.round(624 * this.Q.tex);
    ph.height = Math.round(1350 * this.Q.tex);
    this.phoneCv = ph;
    return (this.s3sP = import('./site3d')
      .then((m) => m.createBalloon(this.siteGl, ph, { aa: this.Q.aa, aniso: this.Q.aniso, step: () => this.pause3D(3) }))
      .then((o) => {
        if (this.dead || this.s3sFail) return o.dispose();
        this.s3s = o;
        this.in3D(this.siteGl, 3);
      })
      .catch((err) => {
        this.s3sFail = true;
        if (typeof console !== 'undefined') console.warn('[site3d]', err && err.message ? err.message : err);
      })
      .finally(() => { this.b3--; }));
  }
  // The satellite floats in orbit, the way things do up there: a very slow, steady drift and tumble (long, gentle
  // sines that never visibly loop) and a light lean toward the pointer that eases in with a lag of 1.4 s, like
  // something with mass; satFrame adds the turn of arriving at it and passing it. One transform on the rig per
  // frame, written only when it changed.
  floatSat(G, dt) {
    const el = this.sat1 && (this.satRig || (this.satRig = this.sat1.querySelector('.rig')));
    if (!el || this.reduce) return;
    const t = (this.satT = (this.satT || 0) + dt);
    const ease = (cur, target, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
    this.smx = ease(this.smx || 0, this.mx || 0, 1.4);
    this.smy = ease(this.smy || 0, this.my || 0, 1.4);
    const u = this.satSize(G.vw, G.vh).w / 1000, tn = this.satTurn || { rz: 0, ry: 0 };
    // (small: the monitor is read, so the photo barely drifts)
    const bx = (Math.sin(t * 0.12) * 4 + Math.sin(t * 0.047 + 1.3) * 2.5) * u - this.smx * 3 * u;
    const by = (Math.sin(t * 0.1 + 0.6) * 3 + Math.sin(t * 0.038 + 2.1) * 2) * u - this.smy * 2 * u;
    const rz = Math.sin(t * 0.08) * 0.6 + Math.sin(t * 0.031 + 0.8) * 0.3 + tn.rz * 0.4;
    const ry = Math.sin(t * 0.06 + 2) * 1.2 + this.smx * 1.5 + tn.ry;
    const rx = Math.sin(t * 0.1 + 1.1) * 0.6 - this.smy * 1.2;
    const tr = 'translate3d(' + bx.toFixed(1) + 'px,' + by.toFixed(1) + 'px,0) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg) rotateZ(' + rz.toFixed(2) + 'deg)';
    if (el.style.transform !== tr) el.style.transform = tr;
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
    crtLine(this, 'hdr', T.chn);
    chatReset(this, T.chn);
    if (this.s3) {
      const cap = this.s3.querySelector('.caps [data-tk="' + i + '"] .ct');
      this.setText(this.s3, 'hk', '0' + (i + 1) + (cap ? ' · ' + cap.textContent : ''));
      T.hw.forEach((h, n) => {
        this.setText(this.s3, 'hw' + n + 't', h[0]);
        this.setText(this.s3, 'hw' + n + 's', h[1]);
        this.setText(this.s3, 'hw' + n + 'd', h[2]);
      });
    }
    // a new conversation: its clock from zero, no step timed yet
    this.hwT = [];
    this.hwEnd = null;
    if (this.s3) T.hw.forEach((h, n) => this.setText(this.s3, 'hw' + n + 'c', ''));
    this.howClock();
    // (no motion: no conversation plays, every step shows done)
    if (this.reduce) this.howAt(T.hw.length - 1, 'ok');
    else this.howAt(0, '');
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
      // (beside the phone, each step lights up as its beat comes on the screen and takes its tick when it is done; a
      // customer's message is done when the next beat begins)
      if (b[0] === 'in') {
        ev.push([t, () => this.beam('up', 0.8, b[2], false)]);
        ev.push([t + 0.8, () => {
          show(n);
          this.say('in', b[1]);
          this.howAt(n, 'on');
        }]);
        t += 1.6;
      } else if (b[0] === 'act') {
        ev.push([t, () => {
          show(n);
          this.say('act', b[3]);
          this.howAt(n, 'on');
          this.beam('down', 0.6, b[2], false);
        }]);
        ev.push([t + 0.6, () => this.beam('up', 0.6, b[2], false)]);
        ev.push([t + 1.2, () => {
          const el = this.qEl(n);
          if (el) el.classList.add('ok');
          this.setText(this.p3, 'm' + n, b[1]);
          this.say('ok', b[1]);
          this.howAt(n, 'ok');
        }]);
        t += 1.8;
      } else if (b[0] === 'out') {
        ev.push([t, () => {
          show(n, 'typ');
          chatLine(this, 'typ');
          this.howAt(n, 'on');
        }]);
        ev.push([t + 0.7, () => {
          const el = this.qEl(n);
          if (el) el.classList.remove('typ');
          this.say('out', b[1]);
          this.howAt(n, 'ok');
          this.beam('down', 0.8, b[2], false);
        }]);
        t += 1.9;
      } else {
        ev.push([t, () => {
          show(n);
          this.say('next', b[1]);
          this.howAt(n, 'on');
          this.beam('down', 0.9, b[2], true);
        }]);
        ev.push([t + 1.1, () => this.howAt(n, 'ok')]);
        t += 1.8;
      }
    });
    ev.push([t + 3.4, () => {
      if (this.tkPicked < 0) this.setTask((this.tk + 1) % this.TK.length, false);
    }]);
    return ev;
  }
  // one beat of the conversation, on the screens that show it: the balloon's phone (chat.js) and the 2D satellite's CRT
  say(kind, text) {
    chatLine(this, kind, text);
    crtLine(this, kind, text);
  }
  // The agent's telemetry beside the balloon's phone (.hw): the steps before n done, step n running ('on'), done ('ok')
  // or still to come (''), the rest to come. Step n is the current one ('cur': the only one shown off the wide layout).
  // A step that starts gets its mission time (T+, from the start of the conversation); the last one done stops the
  // clock.
  howAt(n, st) {
    if (!this.hwL || (this.hwL[0] && !this.hwL[0].isConnected)) this.hwL = this.s3 ? Array.from(this.s3.querySelectorAll('.hw li')) : [];
    this.hwL.forEach((li, j) => {
      const c = j < n ? 'ok' : j === n ? (st ? st + ' cur' : 'cur') : '';
      if (li.className !== c) li.className = c;
    });
    if (st && this.s3 && !(this.hwT && this.hwT[n])) {
      (this.hwT = this.hwT || [])[n] = true;
      this.setText(this.s3, 'hw' + n + 'c', this.howTime(this.tkT));
    }
    if (st === 'ok' && n === this.hwL.length - 1) this.hwEnd = Math.max(0, this.tkT);
  }
  howTime(s) {
    return 'T+ ' + Math.max(0, s).toFixed(1).replace('.', ',') + ' s';
  }
  // the mission clock of the conversation, while it plays (runTask)
  howClock() {
    if (this.s3) this.setText(this.s3, 'hc', this.howTime(this.hwEnd != null ? this.hwEnd : this.tkT));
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
    if (this.balloonOn) this.howClock();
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
    return { t: 'Site, IA e segurança', w: ['Site rápido e fácil de achar', 'Agente de IA no atendimento', 'Segurança em camadas'] };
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
      // the tour's own move to the next step waits while the Cupola's pen is still writing this one (and a moment
      // after, to be read): a new step never cuts the writing
      if (this.spEv[this.spE][2] && this.cupOn && this.pageCv && this.pageCv._st && this.pageCv._st.busy) break;
      const f = this.spEv[this.spE][1];
      this.spE += 1;
      f();
    }
  }
  updateStills(P) {
    const S = P.S, w = [0, 0, 0, 0, 0], t = S.t;
    w[S.i] = 1;
    if (!S.hold) w[S.j] = t * t * t * (t * (t * 6 - 15) + 10);
    (this.fbImgs || []).forEach((im, i) => this.setO(im, w[this.POS[i]]));
  }
  // k: the station (not its position)
  onStation(k) {
    const st = this.ST[this.POS[k]];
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
    // the address follows the station also when the visitor scrolls (a reload or a shared link opens where they are);
    // not while the page is still landing (a deep link can read as the hero for a moment before its jump applies)
    if (!this.state.intro && this.T && this.T.hs.length > 4 && performance.now() - (this.mountT || 0) > 1000) this.setHash(k);
    if (k === 3) {
      this.setAgent();
      this.setTask(this.tk, false);
    }
    if (k === 4) {
      this.setCta();
      this.fillProject();
      this.setStep(this.spPicked >= 0 ? this.spPicked : 0, false);
      // arriving, the sky is already at the step in focus (it must not play a sunset left over from the last visit)
      this.dawn = this.DAWN[this.sp || 0];
    }
    this.saveDwell();
    this.emit('jr:station', { k: k });
  }
  setType(i, user) {
    const s = this.s1;
    if (!s) return;
    this.ty = i;
    this.tyT = 0;
    this.scrDone = false;
    if (user) this.tyPicked = i;
    // the kinds of site in the text column (the live site on the satellite's monitor follows this.ty: screen.js)
    Array.from(s.querySelectorAll('[data-ty]')).forEach((el) => {
      const on = +el.getAttribute('data-ty') === i;
      if (el.getAttribute('role') === 'tab') el.setAttribute('aria-selected', on ? 'true' : 'false');
      el.classList.toggle('on', on);
    });
    this.emit('jr:sel', { kind: 'ty', i: i, user: !!user });
  }
  // DOM events on the root (bubbling), for optional layers that react to the journey; nothing listens on the home
  emit(name, detail) {
    if (this.rootEl && typeof CustomEvent === 'function') this.rootEl.dispatchEvent(new CustomEvent(name, { bubbles: true, detail: detail }));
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
    this.tbL = secs.map((s) => {
      const tb = s && s.querySelector('.tb');
      return tb ? tb.offsetLeft : 0;
    });
    // the agent station places its satellite between the list of abilities and the panel, under the heading
    const tb3 = this.s3 && this.s3.querySelector('.tb'), caps = tb3 && tb3.querySelector('.caps'), h2 = tb3 && tb3.querySelector('.h2');
    this.capR = caps && caps.offsetWidth ? tb3.offsetLeft + caps.offsetLeft + caps.offsetWidth : 0;
    this.h2B = h2 ? tb3.offsetTop + h2.offsetTop + h2.offsetHeight : 0;
    const h = this.rootEl && this.rootEl.querySelector('.hdr');
    this.hdrH = h ? h.offsetHeight : 64;
    // the altitude pill at the foot (phones): the 3D objects stay above it (box3D); hidden, it leaves the foot free
    const pl = this.pillEl;
    this.pillT = pl && pl.offsetParent ? pl.offsetTop : 0;
    // each station's "também…" strip at the foot: panels placed by the engine stop above it
    this.alsoR = secs.map((s) => {
      const a = s && s.querySelector('.also');
      return a && a.offsetParent ? { l: a.offsetLeft, r: a.offsetLeft + a.offsetWidth, t: a.offsetTop } : null;
    });
    [this.p2, this.p3, this.p4].forEach((p) => { if (p) p._pk = null; });
    if (!this.ro && window.ResizeObserver && this.rootEl) {
      this.ro = new ResizeObserver(() => this.afterLayout());
      Array.from(this.rootEl.querySelectorAll('.tb,.hdr,.pill')).forEach((el) => this.ro.observe(el));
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
    // (each frame of the engine's own glide ends a programmatic scroll: that is not the visitor stopping)
    if (this.anim) return;
    this.glide = false;
    if (this.snapT) clearTimeout(this.snapT);
    // a short grace: someone turning the wheel notch by notch gets a scrollend between notches
    this.snapT = setTimeout(this.snapIdle, 240);
  };
  // any new input cancels a snap that is about to start
  onWheel = () => {
    this.inT = this.handT = performance.now();
    this.stopGlide();
    if (this.snapT) {
      clearTimeout(this.snapT);
      this.snapT = 0;
    }
  };
  // the keys that scroll the page also stop a glide
  onScrollKey = (e) => {
    if (!this.anim) return;
    const k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp' || k === 'PageDown' || k === 'PageUp' || k === 'Home' || k === 'End' || k === ' ') this.stopGlide();
  };
  // when the scroll rests in the middle of a passage, finish it toward the station the visitor was heading to
  // (?nosnap turns it off, to look at the middle of a passage while calibrating the climb)
  noSnap = (() => {
    try {
      return /[?&]nosnap(=|&|$)/.test(window.location.search);
    } catch (e) {
      return false;
    }
  })();
  snapIdle = () => {
    this.snapT = 0;
    if (this.anim || this.down || this.dead || !this.T || this.state.intro || this.noSnap) return;
    const S = this.segAt(this.yt);
    if (S.hold) return;
    const fwd = this.dir >= 0 ? S.t > 0.2 : S.t > 0.8;
    const y = fwd ? this.T.hs[S.j] + 2 : this.T.he[S.i] - 2;
    this.scrollToY(y);
  };
  // The engine's own glide (a snap that finishes a passage, a jump from the menu): eased in and out, unhurried, its
  // length growing with the distance (about 0.9 s to finish a passage, at most 1.8 s across the whole trip), instead
  // of the browser's smooth scroll, which is quick and abrupt at the end. It moves the page itself, frame by frame:
  // the visitor's wheel, touch or keys stop it on the spot and take over.
  scrollToY(y) {
    const sc = this.scroller || (this.scroller = this.findScroller());
    if (!sc || !sc.scrollTo) return;
    const from = sc.scrollTop || 0, to = Math.max(0, y + this.rootTop), d = to - from;
    if (this.reduce || Math.abs(d) < 2) {
      sc.scrollTo({ top: to, behavior: 'auto' });
      return;
    }
    const vh = (this.state && this.state.vh) || 900;
    const dur = Math.min(1800, Math.max(650, 520 + 520 * Math.sqrt(Math.abs(d) / vh)));
    const id = (this.animId = (this.animId || 0) + 1), t0 = performance.now();
    this.anim = true;
    this.glide = true;
    const step = (now) => {
      if (this.dead || !this.anim || id !== this.animId) return;
      const k = Math.min(1, (now - t0) / dur);
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      sc.scrollTo({ top: from + d * e, behavior: 'instant' });
      if (k < 1) requestAnimationFrame(step);
      else {
        this.anim = false;
        this.glide = false;
      }
    };
    requestAnimationFrame(step);
  }
  // a visitor turning the wheel (or touching the screen, or pressing a key) during a snap or a menu glide stops it
  // right there, and their input takes over
  stopGlide() {
    if (!this.glide && !this.anim) return;
    this.anim = false;
    this.glide = false;
    const sc = this.scroller || (this.scroller = this.findScroller());
    if (sc && sc.scrollTo) sc.scrollTo({ top: sc.scrollTop, behavior: 'instant' });
  }
  go(k) {
    if (this.state.intro) this.skipIntro();
    if (!this.T || !this.T.hs.length) return;
    const i = Math.max(0, Math.min(this.ST.length - 1, k)), p = this.POS[i];
    this.dir = 1;
    this.scrollToY(p === 0 ? 0 : this.T.hs[p] + 2);
    this.setHash(i);
  }
  // by station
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
    const y = this.T.hs[this.POS[i]] + 2;
    if (sc && sc.scrollTo) sc.scrollTo({ top: y + this.rootTop, behavior: 'auto' });
    this.jumpY = y;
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
    if (this.k === 2 && this.lastG && this.lastG.Rc > 0 && !t.closest('a,button,input,label,.panel,.tb,.also,.hdr,.railw,.voz')) {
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
    const ty = t.closest('.tyr[data-ty]');
    if (ty) {
      this.setType(+ty.getAttribute('data-ty'), true);
      return;
    }
    const g = t.closest('[data-go]');
    if (g && this.rootEl && this.rootEl.contains(g)) {
      e.preventDefault();
      this.go(+g.getAttribute('data-go'));
      return;
    }
    // links still without a destination (href="#": see the plan, fase B item 3) must not throw the visitor back to
    // the top of the ~8000 px track
    if (t.closest('a[href="#"]')) e.preventDefault();
  };
  // the address changed only its hash (a link to #site, the visitor editing it, back/forward): go to that station
  onHash = () => {
    const i = this.HASH.indexOf(window.location.hash);
    if (i >= 1) this.go(i);
  };
  // the lists of tabs (kinds of site, layers, abilities, steps) answer the arrow keys, Home and End, as tablists do:
  // focus moves to the neighbour and selects it
  onKey = (e) => {
    const t = e.target;
    if (!t || !t.closest || t.getAttribute('role') !== 'tab') return;
    const list = t.closest('[role="tablist"]');
    if (!list) return;
    const tabs = Array.from(list.querySelectorAll('[role="tab"]')), i = tabs.indexOf(t);
    const k = e.key, n = tabs.length;
    const j = k === 'ArrowRight' || k === 'ArrowDown' ? (i + 1) % n : k === 'ArrowLeft' || k === 'ArrowUp' ? (i + n - 1) % n : k === 'Home' ? 0 : k === 'End' ? n - 1 : -1;
    if (j < 0 || i < 0) return;
    e.preventDefault();
    tabs[j].focus();
    tabs[j].click();
  };
  // keyboard users land on content that is not on screen: bring its station in
  onFocus = (e) => {
    const sec = e.target && e.target.closest ? e.target.closest('[data-sec]') : null;
    if (!sec || this.state.intro) return;
    const k = +sec.getAttribute('data-sec');
    if (k !== this.k) this.go(k);
  };
  onDown = (e) => {
    this.down = true;
    this.handT = performance.now();
    if (this.hasEnd && !this.legacy) this.stopGlide();
    if (this.snapT && this.hasEnd && !this.legacy) {
      clearTimeout(this.snapT);
      this.snapT = 0;
    }
    this.cupPointer('down', e);
  };
  onUp = (e) => {
    this.cupPointer('up', e);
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
    this.my = Math.max(-1, Math.min(1, (e.clientY / (window.innerHeight || 900)) * 2 - 1));
    if (e.pointerType !== 'touch') {
      this.px = e.clientX;
      this.py = e.clientY;
    }
    this.cupPointer(this.cupDrag ? 'move' : 'hover', e);
  };
  // The Cupola's clipboard and pen answer the visitor's hands (cupola3d.js pointer()): hovered, the cursor says they
  // can be grabbed; clicked or tapped, they get a push; dragged with a mouse or a pen, they follow and are thrown.
  // Text, buttons and panels keep their own clicks; a touch only taps (a finger dragging is scrolling the page).
  cupPointer(type, e) {
    const C = this.c3d;
    if (!C || !this.cupOn || !e) {
      if (type === 'up') this.cupDrag = false;
      return;
    }
    const sec = this.s4;
    if (type === 'up') {
      if (this.cupDrag) C.pointer('up', 0, 0);
      this.cupDrag = false;
      if (this.rootEl) this.rootEl.classList.remove('cupdrag');
      return;
    }
    const t = e.target, ui = t && t.closest && t.closest('a,button,input,label,.tb,.panel,.voz,.also,.hdr,.railw,.pill,.copy');
    const r = this.cupGl.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (type === 'move') {
      C.pointer('move', x, y);
      return;
    }
    if (ui) {
      if (sec && sec.style.cursor) sec.style.cursor = '';
      return;
    }
    if (type === 'hover') {
      // pointer speed, for the brush of a quick pass
      const now = performance.now(), dtp = Math.max(0.008, (now - (this.cupPT || 0)) / 1000);
      const vx = this.cupPX == null ? 0 : (e.clientX - this.cupPX) / dtp, vy = this.cupPY == null ? 0 : (e.clientY - this.cupPY) / dtp;
      this.cupPX = e.clientX;
      this.cupPY = e.clientY;
      this.cupPT = now;
      if (e.pointerType === 'touch') return;
      const h = C.pointer('hover', x, y, false, vx, vy);
      const cur = h ? 'grab' : '';
      if (sec && sec.style.cursor !== cur) sec.style.cursor = cur;
      return;
    }
    const touch = e.pointerType === 'touch';
    const h = C.pointer('down', x, y, touch);
    if (!h) return;
    if (h.dragging) {
      this.cupDrag = true;
      if (sec) sec.style.cursor = 'grabbing';
      if (this.rootEl) this.rootEl.classList.add('cupdrag');
    }
    // the open last line of the checklist, "agendar diagnóstico": the real button answers
    if (h.what === 'board' && h.uv && h.uv.y > 760 && h.uv.y < 870 && h.uv.x < 560) this.pulseCta();
  }
  pulseCta() {
    const b = this.s4 && this.s4.querySelector('.s4cta .btn-p');
    if (!b) return;
    b.classList.remove('pulse');
    void b.offsetWidth;
    b.classList.add('pulse');
    clearTimeout(this.pulseT);
    this.pulseT = setTimeout(() => b.classList.remove('pulse'), 1600);
  }
  onLeave = () => {
    this.px = null;
    this.py = null;
  };
  onResize = () => {
    if (this.rz) return;
    this.rz = requestAnimationFrame(() => {
      this.rz = 0;
      // The track is measured in viewport heights: a new height moves every station. Keep the visitor where they were
      // (same station, same point of the hold or passage) instead of leaving them mid-passage, unless they are
      // scrolling right now (a phone's address bar showing or hiding while the finger moves).
      const was = this.T && this.T.hs.length > 4 && !this.state.intro ? this.segAt(this.yt) : null;
      const fr = was && was.hold ? (this.yt - this.T.hs[was.i]) / Math.max(1, this.T.he[was.i] - this.T.hs[was.i]) : 0;
      this.scroller = this.findScroller();
      this.setState(this.measure());
      // (a gesture, not any scroll: the engine's own jumps scroll too, and a deep link landing while the window still
      // settles its size must be kept)
      if (was && !this.down && performance.now() - (this.handT || 0) > 300) {
        const T = this.T;
        const y = was.hold ? T.hs[was.i] + Math.max(0, Math.min(1, fr)) * (T.he[was.i] - T.hs[was.i]) : T.he[was.i] + was.t * (T.hs[was.j] - T.he[was.i]);
        if (Math.abs(y - this.yt) > 1) {
          const sc = this.scroller;
          if (sc && sc.scrollTo) sc.scrollTo({ top: Math.max(0, y + this.rootTop), behavior: 'auto' });
          this.yt = this.ys = this.yPrev = y;
          this.yo = 0;
        }
      }
      setTimeout(() => this.afterLayout(), 60);
    });
  };

  // ---------------------------------------------------------------- opening (eclipse): the header logo itself is written big in the
  // middle of the screen, then flies up and shrinks into its place in the header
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
    this.iChars = Array.from(L.querySelectorAll('.lt'));
    this.iMarkFill = Array.from(L.querySelectorAll('.lmf'));
    this.iMarkLine = Array.from(L.querySelectorAll('.lms'));
    // letters are written as outlines and fill in on the way up (outlines alone turn to mush at header size); the outline
    // then fades, so the logo that lands is exactly the brand file's shape
    this.iLetters.forEach((el) => { el.style.strokeDasharray = '1'; el.style.strokeDashoffset = '1'; el.style.fillOpacity = '0'; el.style.strokeOpacity = '1'; });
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
    (this.iLetters || []).forEach((el) => { el.style.strokeDashoffset = '0'; el.style.fillOpacity = '1'; el.style.strokeOpacity = '0'; });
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
      // written at the size the hero logo used to have, the wordmark centred, then into the header box
      // (viewBox 804.78 × 188 of public/brand/arcsec-lockup-branco.svg; the wordmark spans x 235 to 803)
      const wi = Math.min(Math.max(170, H * 0.25), 280, W * 0.6), g = wi / 804.78;
      const sx = W / 2 - 519 * g, sy = H * 0.58 - 94 * g;
      const rise = ease(seg(2.55, 4.1));
      const dx = lerp(sx - B.x, 0, rise), dy = lerp(sy - B.y, 0, rise), k = lerp(wi / B.w, 1, rise);
      L.style.transform = 'translate(' + dx.toFixed(2) + 'px,' + dy.toFixed(2) + 'px) scale(' + k.toFixed(4) + ')';
      const n = this.iLetters.length;
      this.iLetters.forEach((el, i) => {
        const a = 0.6 + i * 0.09;
        el.style.strokeDashoffset = (1 - ease(seg(a, a + 0.34))).toFixed(4);
        el.style.fillOpacity = ease(seg(3.2, 4.1)).toFixed(3);
        el.style.strokeOpacity = (1 - ease(seg(3.4, 4.1))).toFixed(3);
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
      const imgs = await Promise.all(urls.map((u) => this.loadImg(u)));
      if (this.dead || !this.cvEl) return;
      const noise = await this.makeNoise();
      const L = await this.makeStage(this.cvEl, imgs, noise);
      // (the GPU has its copies now)
      imgs.forEach((im) => { if (im && typeof im.close === 'function') im.close(); });
      if (!L || this.dead) return;
      this.pickTier(L.gl);
      this.layers = [L];
      this.cvEl.addEventListener('webglcontextlost', this.onLost);
      this.cvEl.addEventListener('webglcontextrestored', this.onRestored);
    } catch (err) {
      // the stills stay; say why, so a shader that does not compile on some GPU is not a silent failure
      if (typeof console !== 'undefined') console.warn('[stage] WebGL indisponível, ficam as imagens estáticas:', err && err.message ? err.message : err);
      this.layers = null;
    }
  }
  // The stage's textures are decoded off the main thread into ImageBitmaps, which WebGL uploads as they are. (An <img>,
  // even after decode(), was decoded again, synchronously, inside texImage2D for WebGL's unpack settings: ~90 ms of main
  // thread on load against ~35 ms, measured; the texels are the same, checked byte for byte.) Without createImageBitmap,
  // or if it fails, the <img> path stays.
  loadImg(u) {
    const viaImg = () => new Promise((res, rej) => {
      const im = new Image();
      im.src = u;
      im.decode().then(() => res(im), rej);
    });
    if (typeof createImageBitmap !== 'function' || typeof fetch !== 'function') return viaImg();
    return fetch(u)
      .then((r) => {
        if (!r.ok) throw new Error(u + ' ' + r.status);
        return r.blob();
      })
      .then((b) => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'default' }))
      .catch(() => viaImg());
  }
  // a pause in a long piece of loading work, so the opening keeps its frames
  breath() {
    return new Promise((r) => setTimeout(r, 0));
  }
  // (one channel at a time, with a pause between them: ~7 ms each instead of one ~30 ms block; same values)
  async makeNoise() {
    const N = 256, out = new Uint8Array(N * N * 4);
    let seed = 1337;
    const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    const oct = [[4, 0.55], [8, 0.3], [16, 0.15]];
    const acc = new Float32Array(N * N);
    this.noiseMs = 0;
    for (let c = 0; c < 4; c++) {
      if (c > 0) await this.breath();
      const t0 = performance.now();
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
      this.noiseMs += performance.now() - t0;
    }
    return out;
  }
  async makeStage(cv, imgs, noise) {
    // preserveDrawingBuffer stays off (nothing reads the stage back): with it on, some drivers copy the buffer every frame
    const gl = cv.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: this.legacy });
    if (!gl) return null;
    // The same canvas comes back after a remount (React Fast Refresh, a client navigation that keeps the DOM) with the
    // context the previous engine let go of in unmount(): bring it back before building on it.
    if (gl.isContextLost()) {
      const x = cv._lose;
      if (!x) return null;
      await new Promise((res) => {
        const done = () => { cv.removeEventListener('webglcontextrestored', done); res(); };
        cv.addEventListener('webglcontextrestored', done);
        setTimeout(done, 1500);
        x.restoreContext();
      });
      if (this.dead) return null;
      if (gl.isContextLost()) throw new Error('o contexto WebGL não voltou');
    }
    // without highp in fragment shaders the limb's curvature (Rc squared, ~1e7) overflows: keep the stills
    const hp = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    if (!hp || !hp.precision) throw new Error('GPU sem precisão highp no fragment shader');
    const t0 = performance.now();
    // loop form: 3 vec4 per tuft in fragment uniforms on top of the stage's own, plus two extensions (see fsFull)
    const loop = this.shaderForm === 'loop' && gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) >= this.INST.length * 3 + 24 &&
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
    const vs = sh(gl.VERTEX_SHADER, this.VS), fs = sh(gl.FRAGMENT_SHADER, this.fsFull(loop));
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
    // one texture per task, with a pause between them (each upload is ~5-10 ms here, several times that on a phone):
    // the opening, playing meanwhile, keeps its frames
    const up = [[0, 0, false], [1, 1, false], [2, 2, false], [3, 3, false], [5, 4, true], [6, 5, false]];
    for (let i = 0; i < up.length; i++) {
      if (i > 0) {
        await this.breath();
        if (this.dead || gl.isContextLost()) return null;
      }
      tex(up[i][0], imgs[up[i][1]], up[i][2]);
    }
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
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      const why = gl.isContextLost() ? 'contexto WebGL perdido' : 'fs ' + gl.getShaderParameter(fs, gl.COMPILE_STATUS) + ', vs ' + gl.getShaderParameter(vs, gl.COMPILE_STATUS);
      throw new Error('link (' + why + ', forma ' + (loop ? 'laço' : 'desenrolada') + '): ' + (gl.getShaderInfoLog(fs) || gl.getProgramInfoLog(pr) || ''));
    }
    this.loadMs = { tex: t2 - t1, shader: performance.now() - t0 - (t2 - t1), form: loop ? 'laço' : 'desenrolado', par: !!pc };
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    [['uDeck', 0], ['uPuff', 1], ['uM1', 2], ['uM2', 3], ['uNoise', 4], ['uAtl', 5], ['uSky', 6]].forEach(([n, u]) => gl.uniform1i(gl.getUniformLocation(pr, n), u));
    if (loop) this.tuftUniforms(gl, pr);
    const U = {};
    ['uRes', 'uLay', 'uTime', 'uOff', 'uCam', 'uFx', 'uAsc', 'uLook', 'uNight', 'uMoon', 'uAtm'].forEach((n) => { U[n] = gl.getUniformLocation(pr, n); });
    gl.uniform1f(U.uFx, 1);
    // GPU timer (Chromium): measures what the stage really costs, so the budget sees a GPU at its limit even at 60 fps
    let tq = null;
    try {
      tq = gl.getExtension('EXT_disjoint_timer_query');
    } catch (e) {
      tq = null;
    }
    return { gl: gl, cv: cv, U: U, tq: tq, qs: [] };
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
    // the sunrise only while the Começar station is on screen (the other stations never run that block)
    gl.uniform4f(L.U.uMoon, G.moon, G.end, G.re, this.vis && this.vis[4] > 0 ? 1 + this.dawn : 0);
    // same scale as layGeo, so the painted atmosphere bands meet the defense layers
    gl.uniform1f(L.U.uAtm, G.vh < 700 ? 0.5 : 1);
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
  // the GPU came back (driver reset, the system woke up): rebuild the stage instead of keeping the stills for good
  onRestored = () => {
    if (this.dead || this.layers || this.reduce) return;
    if (this.cvEl) {
      this.cvEl.removeEventListener('webglcontextlost', this.onLost);
      this.cvEl.removeEventListener('webglcontextrestored', this.onRestored);
    }
    this.startLive();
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
    } else if (this.reduce) {
      this.ys = this.yt;
    } else {
      // The camera follows the visitor's scroll closely (they set the pace), through a short smoothing: the steps of a
      // wheel notch by notch become one continuous move, with no lag to feel. (No top speed: a fast flick is theirs.)
      this.ys += (this.yt - this.ys) * (1 - Math.exp(-dt / this.CAM_TAU));
      if (Math.abs(this.yt - this.ys) < 0.4) this.ys = this.yt;
      this.yPrev = this.yt;
      this.yo = 0;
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
    // Full rate while something on screen moves (scroll, pointer, opening, fade-in).
    const busy = this.legacy || this.ys !== this.yt || now - this.inT < 1500 || this.state.intro || !this.state.settled;
    // The 3D objects (balloon, satellite, Cupola) follow the display while anything moves; at rest, with only their own
    // slow float to show, they are drawn at most ~95 times a second: a 120/144 Hz screen draws them at 60/72 instead of
    // twice as often for nothing (60 and 90 Hz: every frame, as before). See satFrame, balloonFrame, cupFrame.
    this.f3 = (this.f3 || 0) + dt;
    // (and never above the level's own cap: 30 or 24 fps on the weakest machines, also while the page moves)
    const per3 = Math.max(0.0105, 1 / this.Q.f3);
    this.go3 = (busy && per3 <= 1 / 59) || this.f3 >= per3;
    if (this.go3) this.f3 = 0;
    if (live) {
      // The clouds alone drift a few px per second, so 30 fps is enough for them and halves the GPU work while the
      // visitor reads.
      if (busy || now - this.drawT >= (this.legacy ? 29 : this.Q.idle)) {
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
    this.drawAsc(P, G, dt);
    this.drawSunL(G, dt);
    this.drawFx(G, dt);
    // weaker machines: the frame rate steers the quality
    if (!this.legacy) this.govern(dt);
    // the 3D objects, prepared ahead (prefetch3D, ahead3D)
    if (live) {
      this.prefetch3D();
      this.ahead3D();
    }
    if (hud && now - hud.t0 >= 500) this.hudShow(now);
  };

  // ---------------------------------------------------------------- quality (quality.js)
  // The level is set before anything is built: forced by ?q=, or the GPU's and the machine's guess, lowered by what
  // this machine could do on an earlier visit. ?legacy keeps the old budget (high, not watched).
  initQ() {
    if (this.legacy) {
      this.qFixed = true;
      this.applyQ('high', false);
      return;
    }
    const forced = forcedLevel();
    this.gpuProbe = probeGpu();
    this.qGuess = detectLevel(this.gpuProbe);
    this.qFixed = !!forced;
    this.applyQ(forced || lower(this.qGuess, savedLevel()), false);
  }
  applyQ(name, save) {
    const Q = LEVELS[name] || LEVELS.high;
    this.Q = Q;
    this.d3 = Math.min(this.d3, Q.d3);
    this.scrHz = Q.scr;
    if (this.layers) {
      this.rsMax = Math.min(this.rsMax, Q.rsTop);
      this.rsI = Math.min(this.rsI, this.rsMax);
    }
    // (the parallax keeps its far wisps, the small ones, and fewer crystals)
    if (this.wispL && this.wispL.length > Q.wisps) this.wispL = this.wispL.slice(0, Q.wisps);
    if (this.crys && this.crys.length > Q.crys) this.crys = this.crys.slice(0, Q.crys);
    // (the objects already built keep their antialiasing and their screens' resolution; everything else follows now)
    if (save) saveLevel(name);
    if (this.rootEl) this.rootEl.setAttribute('data-q', name);
  }
  // the 3D objects' pixel density: the screen's, never above the level's (and the watch's) cap
  dpr3() {
    return Math.min(window.devicePixelRatio || 1, this.d3);
  }
  // The frame-rate watch. Every 2 s of frames (not during the opening, a 3D build, or right after the page loads;
  // a single long frame such as a tab switch is left out): slow when the average frame takes over 28 ms (under ~36
  // fps) or a fifth of the frames take over 40 ms. While a 3D object is on screen, its density steps down first
  // (1.5, 1.25, 1, 0.75, 0.5 of the CSS pixel); the stage steps its own scale down (pace). When both are at their
  // floor and it is still slow twice more, the level steps down (high, mid, low, min: the 3D objects stay, only cheaper)
  // and is remembered for this machine.
  govern(dt) {
    if (this.qFixed || this.dead) return;
    const now = performance.now();
    // (only a page the visitor is looking at counts: a hidden or unfocused one, or one behind other windows, is
    // throttled by the browser and would pass for a slow machine, and the lower level would stick)
    if (this.state.intro || now - (this.mountT || 0) < 4000 || this.b3 > 0 || !(dt > 0) || dt > 0.25 || document.hidden) return;
    let seen = true;
    try {
      seen = document.hasFocus() && document.visibilityState === 'visible';
    } catch (e) {
      /* assume it is seen */
    }
    if (!seen) {
      if (this.gov) this.gov.t = this.gov.n = this.gov.sum = this.gov.slow = 0;
      return;
    }
    // (and only while the visitor is using it, scrolling or moving the pointer: that is when a slow frame is felt,
    // and a page the browser slows down on its own, unseen behind something else, gets no input)
    if (now - (this.inT || 0) > 2500) return;
    const g = this.gov || (this.gov = { t: 0, n: 0, sum: 0, slow: 0, bad: 0 });
    g.t += dt;
    g.n++;
    g.sum += dt;
    if (dt > 0.04) g.slow++;
    if (g.t < 2) return;
    const avg = g.sum / g.n, bad = avg > 0.028 || g.slow / g.n > 0.2;
    g.lastFps = Math.round(1 / avg);
    g.t = g.n = g.sum = g.slow = 0;
    if (!bad) {
      g.bad = 0;
      return;
    }
    const on3 = this.satOn || this.balloonOn || this.cupOn;
    if (on3 && this.d3 > D3_FLOOR + 1e-3) {
      this.d3 = Math.max(D3_FLOOR, Math.round((this.d3 - 0.25) * 100) / 100);
      g.bad = 0;
      return;
    }
    // (the stage is still stepping its own resolution down: give it the time)
    if (this.layers && this.rsI > 0) return;
    if (++g.bad < 2) return;
    g.bad = 0;
    const i = ORDER.indexOf(this.Q.name);
    if (i < 0 || i >= ORDER.length - 1) return;
    const next = ORDER[i + 1];
    if (typeof console !== 'undefined') console.info('[qualidade] ' + this.Q.name + ' → ' + next + ' (' + g.lastFps + ' fps)');
    this.applyQ(next, true);
  }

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
    // (and within the quality level: quality.js)
    if (!this.legacy) {
      this.rsMax = Math.min(this.rsMax, this.Q.rsTop);
      this.rsI = Math.min(this.rsI, this.Q.rs, this.rsMax);
    }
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
      '\nqualidade ' + this.Q.name + (this.qFixed ? ' (fixa)' : '') + ' · 3D ' + this.dpr3().toFixed(2) + 'x até ' + this.Q.f3 + 'fps' + (this.gov && this.gov.lastFps ? ' · ' + this.gov.lastFps + 'fps' : '') +
      (this.gpu ? '\n' + this.gpu.replace(/^ANGLE \(|\)$/g, '').slice(0, 60) : '');
    h.f = 0;
    h.d = 0;
    h.max = 0;
    h.t0 = now;
  }

  // ---------------------------------------------------------------- lifecycle
  mount() {
    this.dead = false;
    this.mountT = performance.now();
    this.handT = 0;
    this.reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    this.hudInit();
    window.addEventListener('scroll', this.onScroll, { passive: true, capture: true });
    if (this.hasEnd && !this.legacy) {
      window.addEventListener('scrollend', this.onScrollEnd, { passive: true, capture: true });
      window.addEventListener('wheel', this.onWheel, { passive: true });
      window.addEventListener('keydown', this.onScrollKey);
    }
    window.addEventListener('resize', this.onResize, { passive: true });
    window.addEventListener('hashchange', this.onHash);
    window.addEventListener('pointermove', this.onPointer, { passive: true });
    document.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('blur', this.onLeave);
    window.addEventListener('pointerdown', this.onDown, { passive: true });
    window.addEventListener('pointerup', this.onUp, { passive: true });
    window.addEventListener('pointercancel', this.onUp, { passive: true });
    if (this.rootEl) {
      this.rootEl.addEventListener('click', this.onClick);
      this.rootEl.addEventListener('focusin', this.onFocus);
      this.rootEl.addEventListener('keydown', this.onKey);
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
      // the layout settled: land the deep link again (the first jump can be clamped while the track is not laid out
      // yet), unless the visitor already moved by hand (wheel, touch, keys)
      if (deep && !this.handT) this.jumpToHash();
      else if (!deep) this.startIntro(true);
    }, 400);
    this.initQ();
    if (!this.reduce) this.startLive();
    this.raf = requestAnimationFrame(this.tick);
    if (!deep) this.startIntro();
  }
  unmount() {
    this.dead = true;
    if (this.s3d) {
      this.s3d.dispose();
      this.s3d = null;
    }
    if (this.s3s) {
      this.s3s.dispose();
      this.s3s = null;
    }
    if (this.c3d) {
      this.c3d.dispose();
      this.c3d = null;
    }
    window.removeEventListener('scroll', this.onScroll, { capture: true });
    window.removeEventListener('scrollend', this.onScrollEnd, { capture: true });
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('keydown', this.onScrollKey);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('hashchange', this.onHash);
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
      this.rootEl.removeEventListener('keydown', this.onKey);
    }
    if (this.raf) cancelAnimationFrame(this.raf);
    if (this.rz) cancelAnimationFrame(this.rz);
    if (this.ro) this.ro.disconnect();
    if (this.introRaf) cancelAnimationFrame(this.introRaf);
    [this.settleT, this.mt, this.snapT, this.introEndT, this.pulseT].forEach((t) => { if (t) clearTimeout(t); });
    if (this.hud) {
      this.hud.el.remove();
      this.hud = null;
    }
    document.documentElement.classList.remove('jr-legacy');
    if (window.__journey === this) delete window.__journey;
    // let the GPU go now; the extension is kept on the canvas so a remount on the same canvas can restore it
    if (this.cvEl) {
      this.cvEl.removeEventListener('webglcontextlost', this.onLost);
      this.cvEl.removeEventListener('webglcontextrestored', this.onRestored);
    }
    if (this.layers) this.layers.forEach((L) => {
      const x = L.gl.getExtension('WEBGL_lose_context');
      if (x) {
        // a lost context can only be restored if its "lost" event was prevented
        L.gl.canvas.addEventListener('webglcontextlost', (ev) => ev.preventDefault(), { once: true });
        L.gl.canvas._lose = x;
        x.loseContext();
      }
    });
    this.layers = null;
    if (this.sat1) this.sat1.classList.remove('gl', 'w3');
    if (this.rootEl) this.rootEl.classList.remove('site3d', 'agent3d', 'cupola');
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
      // (the stills follow the altitudes: the Site, now in orbit, takes the orbit still; the agent, over the clouds,
      // the cloud sea's)
      im: { s0: im('hero'), s1: im('ia'), s2: im('sec'), s3: im('site'), s4: im('end') },
      cvO: live ? '1' : '0',
      fbO: settled ? '0' : '1'
    };
  }
}
