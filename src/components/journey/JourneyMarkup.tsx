// Marcação da jornada "Camadas", gerada a partir do protótipo (board Main v2, versão 43).
// Os textos ficam aqui; o motor (engine.js) troca conteúdo, classes e posições em tempo real.
import type { CSSProperties } from 'react';

export type JourneyVals = {
  trackH: string;
  vhPx: string;
  im: { s0: string; s1: string; s2: string; s3: string; s4: string };
  cvO: string;
  fbO: string;
};

type RefFor = (key: string) => (el: Element | null) => void;

export function JourneyMarkup({ r, v }: { r: RefFor; v: JourneyVals }) {
  return (
    <div ref={r("rootRef")} className="v2" style={{ height: v.trackH }}>
      <div className="vp" style={{ height: v.vhPx }}>
        <div className="stage" aria-hidden="true">
          <div ref={r("fbRef")} className="fb" style={{ opacity: v.fbO }}>
            <img data-st="0" src={v.im.s0} alt="" />
            <img data-st="1" src={v.im.s1} alt="" />
            <img data-st="2" src={v.im.s2} alt="" />
            <img data-st="3" src={v.im.s3} alt="" />
            <img data-st="4" src={v.im.s4} alt="" />
          </div>
          <canvas ref={r("cvRef")} className="cv" style={{ opacity: v.cvO }}></canvas>
          <canvas ref={r("fxRef")} className="fx"></canvas>
          <svg ref={r("ovRef")} className="ov" fill="none">
            <g data-g="1">
              <path data-p="u" stroke="rgba(4,7,18,0.5)" strokeWidth="4"></path>
              <path data-p="l" stroke="rgba(240,245,255,0.9)" strokeWidth="1.4"></path>
              <circle data-p="halo" r="11" fill="rgba(225,236,255,0.18)"></circle>
              <circle data-p="ring" r="6.5" fill="#0b0f21" stroke="#ffffff" strokeWidth="1.6"></circle>
              <circle data-p="dot" r="2.6" fill="#ffffff"></circle>
              <circle data-p="end" r="3" fill="#ffffff"></circle>
              <g data-p="lab">
                <rect x="0" y="-11" width="124" height="22" rx="11" fill="rgba(5,8,20,0.75)" stroke="rgba(255,255,255,0.2)"></rect>
                <text className="lt" x="9" y="4">SEU SITE, NO AR</text>
              </g>
            </g>
            <g data-g="2">
              <path data-p="u" stroke="rgba(4,7,18,0.5)" strokeWidth="4"></path>
              <path data-p="l" stroke="rgba(240,245,255,0.9)" strokeWidth="1.4"></path>
              <circle data-p="halo" r="11" fill="rgba(225,236,255,0.18)"></circle>
              <circle data-p="ring" r="6.5" fill="#0b0f21" stroke="#ffffff" strokeWidth="1.6"></circle>
              <circle data-p="dot" r="2.6" fill="#ffffff"></circle>
              <circle data-p="end" r="3" fill="#ffffff"></circle>
            </g>
            <g data-g="3">
              <path data-p="u" stroke="rgba(4,7,18,0.5)" strokeWidth="4"></path>
              <path data-p="l" stroke="rgba(240,245,255,0.9)" strokeWidth="1.4"></path>
              <circle data-p="end" r="3" fill="#ffffff"></circle>
            </g>
          </svg>
        </div>
        <header className="hdr">
          <a className="brand" href="#" data-go="0" aria-label="ARCSEC Tecnologia, início">
            <img src="/journey/arcsec-mark.png" alt="" />
          </a>
          <nav className="nav" aria-label="Navegação principal">
            <button type="button" className="nl" data-go="1">Site</button>
            <button type="button" className="nl" data-go="2">Cibersegurança</button>
            <button type="button" className="nl" data-go="3">Agente de IA</button>
            <a className="nl" href="#">Sobre</a>
            <button type="button" className="btn-p sm" data-go="4">Diagnóstico gratuito</button>
          </nav>
        </header>
        <main>
          <section ref={r("s0Ref")} className="sec s0" data-sec="0" aria-labelledby="t0">
            <div ref={r("heroColRef")} className="hcol">
              <svg ref={r("heroLogoRef")} className="hlogo" role="img" aria-label="ARCSEC Tecnologia" viewBox="0 0 801 184">
                <g className="lm" transform="scale(0.7125) translate(-322.02 -2470.4)">
                  <path className="lmf" d="m 323.13,2602.07 c 13.51,17.7 27.02,35.41 40.53,53.11 8.77,11.48 17.6,22.91 26.26,34.47 1.65,2.2 3.35,2.95 6.07,2.93 22.82,-0.12 45.65,-0.1 68.47,-0.02 2.6,0 4.52,-0.6 6.45,-2.5 20.7,-20.33 41.47,-40.6 62.34,-60.76 2.28,-2.2 2.91,-3.46 0.67,-6.27 -13.24,-16.57 -26.3,-33.27 -39.24,-50.07 -1.95,-2.53 -3.89,-3.05 -6.97,-3.36 -9.48,-0.95 -16.74,2.04 -23.5,8.85 -8.99,9.07 -19.05,17.08 -28.48,25.73 -2.42,2.22 -3.65,2.7 -6.09,-0.19 -6.8,-8.04 -13.97,-15.78 -21.15,-23.49 -1.78,-1.91 -1.42,-2.95 0.32,-4.49 16.18,-14.36 32.33,-28.77 48.44,-43.22 1.41,-1.27 2.94,-1.45 4.67,-1.48 15.27,-0.23 30.54,-0.43 45.81,-0.82 2.64,-0.07 4.14,1.02 5.61,2.91 24.09,30.96 48.2,61.91 72.37,92.82 1.84,2.35 2.43,3.79 -0.22,6.35 -32.07,31.08 -64.04,62.27 -95.86,93.61 -3.63,3.57 -7.16,5.09 -12.3,5.05 -33.2,-0.24 -66.4,-0.18 -99.59,-0.03 -3.61,0.02 -5.81,-1.08 -7.97,-3.93 -15.16,-20.05 -30.49,-39.98 -45.77,-59.94 -1.14,-1.49 -1.99,-2.95 -1.98,-5.04 0.09,-19.93 0.05,-39.86 0.05,-59.79 0.36,-0.16 0.72,-0.31 1.08,-0.47 z" fill="#ffffff"></path>
                  <path className="lmf" d="m 587.06,2598.8 c -9.51,-12.44 -18.92,-24.72 -28.29,-37.02 -12.39,-16.26 -24.82,-32.49 -37.07,-48.86 -2.13,-2.85 -4.32,-3.94 -7.92,-3.91 -22.26,0.19 -44.52,0.11 -66.78,0.07 -2.69,0 -4.9,0.32 -7.06,2.46 -20.51,20.27 -41.09,40.47 -61.85,60.47 -3.02,2.91 -2.84,4.54 -0.38,7.63 12.83,16.14 25.46,32.44 38.02,48.79 2.04,2.66 4.25,3.17 7.5,3.56 10.33,1.24 17.72,-2.97 24.76,-10.02 8.77,-8.77 18.47,-16.61 27.63,-25 2.1,-1.92 3.18,-2.23 5.25,0.18 6.85,7.99 13.97,15.76 21.08,23.52 1.96,2.14 1.79,3.43 -0.45,5.41 -15.95,14.07 -31.78,28.27 -47.57,42.51 -1.58,1.43 -3.26,1.63 -5.16,1.66 -14.89,0.25 -29.78,0.47 -44.67,0.82 -2.85,0.07 -4.74,-0.64 -6.64,-3.09 -24.02,-30.99 -48.14,-61.9 -72.42,-92.69 -2.15,-2.72 -2.08,-3.98 0.32,-6.32 32.85,-31.91 65.62,-63.9 98.34,-95.94 2.1,-2.05 4.32,-2.61 7.09,-2.6 34.14,0.06 68.29,0.08 102.43,-0.03 3.3,0 5.47,0.83 7.55,3.59 14.91,19.79 30,39.43 45.08,59.1 1.3,1.69 2.16,3.34 2.15,5.59 -0.08,19.6 -0.06,39.2 -0.09,58.8 0,0.27 -0.34,0.55 -0.84,1.32 z" fill="#ffffff"></path>
                  <path className="lms" d="m 323.13,2602.07 c 13.51,17.7 27.02,35.41 40.53,53.11 8.77,11.48 17.6,22.91 26.26,34.47 1.65,2.2 3.35,2.95 6.07,2.93 22.82,-0.12 45.65,-0.1 68.47,-0.02 2.6,0 4.52,-0.6 6.45,-2.5 20.7,-20.33 41.47,-40.6 62.34,-60.76 2.28,-2.2 2.91,-3.46 0.67,-6.27 -13.24,-16.57 -26.3,-33.27 -39.24,-50.07 -1.95,-2.53 -3.89,-3.05 -6.97,-3.36 -9.48,-0.95 -16.74,2.04 -23.5,8.85 -8.99,9.07 -19.05,17.08 -28.48,25.73 -2.42,2.22 -3.65,2.7 -6.09,-0.19 -6.8,-8.04 -13.97,-15.78 -21.15,-23.49 -1.78,-1.91 -1.42,-2.95 0.32,-4.49 16.18,-14.36 32.33,-28.77 48.44,-43.22 1.41,-1.27 2.94,-1.45 4.67,-1.48 15.27,-0.23 30.54,-0.43 45.81,-0.82 2.64,-0.07 4.14,1.02 5.61,2.91 24.09,30.96 48.2,61.91 72.37,92.82 1.84,2.35 2.43,3.79 -0.22,6.35 -32.07,31.08 -64.04,62.27 -95.86,93.61 -3.63,3.57 -7.16,5.09 -12.3,5.05 -33.2,-0.24 -66.4,-0.18 -99.59,-0.03 -3.61,0.02 -5.81,-1.08 -7.97,-3.93 -15.16,-20.05 -30.49,-39.98 -45.77,-59.94 -1.14,-1.49 -1.99,-2.95 -1.98,-5.04 0.09,-19.93 0.05,-39.86 0.05,-59.79 0.36,-0.16 0.72,-0.31 1.08,-0.47 z" fill="none" stroke="#ffffff" strokeWidth="1.2" pathLength="1" vectorEffect="non-scaling-stroke" opacity="0"></path>
                  <path className="lms" d="m 587.06,2598.8 c -9.51,-12.44 -18.92,-24.72 -28.29,-37.02 -12.39,-16.26 -24.82,-32.49 -37.07,-48.86 -2.13,-2.85 -4.32,-3.94 -7.92,-3.91 -22.26,0.19 -44.52,0.11 -66.78,0.07 -2.69,0 -4.9,0.32 -7.06,2.46 -20.51,20.27 -41.09,40.47 -61.85,60.47 -3.02,2.91 -2.84,4.54 -0.38,7.63 12.83,16.14 25.46,32.44 38.02,48.79 2.04,2.66 4.25,3.17 7.5,3.56 10.33,1.24 17.72,-2.97 24.76,-10.02 8.77,-8.77 18.47,-16.61 27.63,-25 2.1,-1.92 3.18,-2.23 5.25,0.18 6.85,7.99 13.97,15.76 21.08,23.52 1.96,2.14 1.79,3.43 -0.45,5.41 -15.95,14.07 -31.78,28.27 -47.57,42.51 -1.58,1.43 -3.26,1.63 -5.16,1.66 -14.89,0.25 -29.78,0.47 -44.67,0.82 -2.85,0.07 -4.74,-0.64 -6.64,-3.09 -24.02,-30.99 -48.14,-61.9 -72.42,-92.69 -2.15,-2.72 -2.08,-3.98 0.32,-6.32 32.85,-31.91 65.62,-63.9 98.34,-95.94 2.1,-2.05 4.32,-2.61 7.09,-2.6 34.14,0.06 68.29,0.08 102.43,-0.03 3.3,0 5.47,0.83 7.55,3.59 14.91,19.79 30,39.43 45.08,59.1 1.3,1.69 2.16,3.34 2.15,5.59 -0.08,19.6 -0.06,39.2 -0.09,58.8 0,0.27 -0.34,0.55 -0.84,1.32 z" fill="none" stroke="#ffffff" strokeWidth="1.2" pathLength="1" vectorEffect="non-scaling-stroke" opacity="0"></path>
                </g>
                <g transform="translate(233 0)">
                  <g transform="translate(-1500 -1778.3)" fill="none" stroke="#ffffff" strokeWidth="4" strokeMiterlimit="10">
                    <path className="wl" pathLength="1" d="m 1507,1893.88 50.64,-103.6 31.76,67.81 h -14.92 l -16.84,-33.81 -33.67,69.59 z"></path>
                    <path className="wl" pathLength="1" d="m 1605.55,1893.81 -7.1,-14.86 h -14.93 l 6.9,14.92 z"></path>
                    <path className="wl" pathLength="1" d="m 1585.18,1790.33 h 42.46 c 0,0 35.72,-0.08 35.72,34.4 0,24.96 -23.44,31.19 -23.44,31.19 l 21.43,37.96 h -17 l -29.27,-50.69 h 12.54 c 0,0 20.97,0.08 20.97,-19.09 0,-20.84 -20.97,-18.88 -20.97,-18.88 h -34.12 l -8.34,-14.89 z"></path>
                    <path className="wl" pathLength="1" d="m 1749.99,1891.94 -14.79,-12.93 c -19.54,0 -39.11,-11.79 -39.11,-35.83 0,-25.3 17.1,-37.96 39.08,-37.96 13.35,0 23.06,8.5 23.06,8.5 l 10.74,-10.65 c 0,0 -11.82,-12.79 -33.8,-12.79 -26.74,0 -55,16.7 -55,52.85 0,36.15 29.92,46.7 37.91,48.84 8.9,2.38 26.11,2.97 31.91,0 v -0.02 z"></path>
                    <path className="wl" pathLength="1" d="m 1815.47,1790.32 v 14.89 c 0,0 -12.65,-1.73 -12.65,14.66 0,14.81 12.65,14.99 12.65,14.99 h 31.7 c 0,0 27.41,-0.19 27.41,29.65 0,29.84 -27.41,29.37 -27.41,29.37 v -14.85 c 0,0 12.61,-0.08 12.61,-14.47 0,-14.39 -12.65,-14.99 -12.65,-14.99 h -31.66 c 0,0 -27.5,0.09 -27.5,-29.69 0,-29.78 27.5,-29.55 27.5,-29.55 z"></path>
                    <path className="wl" pathLength="1" d="m 1895.82,1790.28 14.33,14.92 h 51.04 v -14.92 z"></path>
                    <path className="wl" pathLength="1" d="m 1893.71,1834.78 v 14.66 h 67.48 v -14.66 z"></path>
                    <path className="wl" pathLength="1" d="m 1895.82,1893.95 14.33,-14.92 h 51.04 v 14.92 z"></path>
                    <path className="wl" pathLength="1" d="m 2050.02,1891.94 -14.79,-12.93 c 0,0 -39.11,0.77 -39.11,-35.83 0,-21.61 16.01,-37.96 39.08,-37.96 13.35,0 23.06,8.5 23.06,8.5 l 10.74,-10.65 c 0,0 -11.82,-12.79 -33.8,-12.79 -26.74,0 -55,16.7 -55,52.85 0,36.15 29.92,46.7 37.91,48.84 8.9,2.38 26.11,2.97 31.91,0 v -0.02 z"></path>
                  </g>
                  <text x="6.57" y="180" fill="#ffffff" style={{ fontFamily: "inherit", fontWeight: "300", fontSize: "46.04px" }}>
                    <tspan>T</tspan>
                    <tspan>E</tspan>
                    <tspan>C</tspan>
                    <tspan>N</tspan>
                    <tspan>O</tspan>
                    <tspan>L</tspan>
                    <tspan>O</tspan>
                    <tspan>G</tspan>
                    <tspan>I</tspan>
                    <tspan>A</tspan>
                  </text>
                </g>
              </svg>
              <h1 id="t0" className="h1">
                Do site à IA, com segurança
                <br />
                <span className="gr">em cada camada.</span>
              </h1>
              <p className="pp hp">A ARCSEC cria sites que performam, protege a sua operação e coloca agentes de IA para trabalhar pela sua empresa.</p>
              <div className="ctas">
                <button type="button" className="btn-p" data-go="4">
                  {"Diagnóstico gratuito de 30 min "}
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </button>
                <a className="btn-s" href="#">Conhecer a ARCSEC</a>
              </div>
            </div>
            <div ref={r("frontsRef")} className="fronts">
              <button type="button" className="front" data-go="1">
                <span className="ic">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                    <line x1="8" y1="21" x2="16" y2="21"></line>
                    <line x1="12" y1="17" x2="12" y2="21"></line>
                  </svg>
                </span>
                <span>
                  <span className="t1">Site</span>
                  <span className="t2">na nuvem · 11 km</span>
                </span>
              </button>
              <button type="button" className="front" data-go="2">
                <span className="ic">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                  </svg>
                </span>
                <span>
                  <span className="t1">Cibersegurança</span>
                  <span className="t2">na atmosfera · 100 km</span>
                </span>
              </button>
              <button type="button" className="front" data-go="3">
                <span className="ic">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="3" y="8" width="18" height="12" rx="3"></rect>
                    <path d="M12 8V4"></path>
                    <circle cx="12" cy="3" r="1"></circle>
                    <circle cx="9" cy="14" r="1"></circle>
                    <circle cx="15" cy="14" r="1"></circle>
                  </svg>
                </span>
                <span>
                  <span className="t1">Agente de IA</span>
                  <span className="t2">em órbita · 400 km</span>
                </span>
              </button>
            </div>
            <p className="credit">Foto: 4300streetcar / Wikimedia Commons, CC BY 4.0 (editada e animada)</p>
          </section>
          <section ref={r("s1Ref")} className="sec s1" data-sec="1" aria-labelledby="t1">
            <div className="tb">
              <span className="badge">
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="3" width="20" height="14" rx="2"></rect>
                  <line x1="8" y1="21" x2="16" y2="21"></line>
                  <line x1="12" y1="17" x2="12" y2="21"></line>
                </svg>
                Site
              </span>
              <h2 id="t1" className="h2">Seu site, sob medida e no ar.</h2>
              <p className="pp">Rápido em qualquer tela, fácil de achar no Google e pronto para virar contato. Escolha um tipo e veja o seu tomar forma.</p>
            </div>
            <div ref={r("p1Ref")} className="panel p1 brw">
              <div className="seg" role="tablist" aria-label="Tipos de site">
                <button type="button" role="tab" className="ty on" data-ty="0" aria-selected="true">Institucional</button>
                <button type="button" role="tab" className="ty" data-ty="1" aria-selected="false">Loja virtual</button>
                <button type="button" role="tab" className="ty" data-ty="2" aria-selected="false">Plataforma</button>
                <button type="button" role="tab" className="ty" data-ty="3" aria-selected="false">Landing page</button>
              </div>
              <div className="bwin" aria-hidden="true">
                <div className="bbar">
                  <i></i>
                  <i></i>
                  <i></i>
                  <span className="url">suaempresa.com.br</span>
                </div>
                <div className="bview">
                  <div className="mk on" data-ty="0">
                    <i className="b o" style={{ left: "4%", top: "5%", width: "92%", height: "11%", "--i": "0" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "7%", top: "9.5%", width: "9%", "--i": "1" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "58%", top: "9.5%", width: "7%", "--i": "2" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "68%", top: "9.5%", width: "7%", "--i": "3" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "78%", top: "9.5%", width: "7%", "--i": "4" } as CSSProperties}></i>
                    <i className="b l xl" style={{ left: "7%", top: "25%", width: "40%", "--i": "5" } as CSSProperties}></i>
                    <i className="b l xl" style={{ left: "7%", top: "34%", width: "30%", "--i": "6" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "7%", top: "45%", width: "36%", "--i": "7" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "7%", top: "51%", width: "28%", "--i": "8" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "7%", top: "59%", width: "15%", height: "8%", "--i": "9" } as CSSProperties}></i>
                    <i className="b " style={{ left: "56%", top: "23%", width: "37%", height: "42%", "--i": "10" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "4%", top: "72%", width: "28%", height: "22%", "--i": "11" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "36%", top: "72%", width: "28%", height: "22%", "--i": "12" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "68%", top: "72%", width: "28%", height: "22%", "--i": "13" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "7%", top: "79%", width: "16%", "--i": "14" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "39%", top: "79%", width: "16%", "--i": "15" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "71%", top: "79%", width: "16%", "--i": "16" } as CSSProperties}></i>
                  </div>
                  <div className="mk" data-ty="1">
                    <i className="b o" style={{ left: "4%", top: "5%", width: "92%", height: "11%", "--i": "0" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "7%", top: "9.5%", width: "9%", "--i": "1" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "34%", top: "7.5%", width: "30%", height: "6%", "--i": "2" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "88%", top: "7.5%", width: "5%", height: "6%", "--i": "3" } as CSSProperties}></i>
                    <i className="b " style={{ left: "4%", top: "21%", width: "28%", height: "22%", "--i": "4" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "4%", top: "46%", width: "18%", "--i": "5" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "4%", top: "52%", width: "8%", height: "4%", "--i": "6" } as CSSProperties}></i>
                    <i className="b " style={{ left: "36%", top: "21%", width: "28%", height: "22%", "--i": "7" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "36%", top: "46%", width: "18%", "--i": "8" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "36%", top: "52%", width: "8%", height: "4%", "--i": "9" } as CSSProperties}></i>
                    <i className="b " style={{ left: "68%", top: "21%", width: "28%", height: "22%", "--i": "10" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "68%", top: "46%", width: "18%", "--i": "11" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "68%", top: "52%", width: "8%", height: "4%", "--i": "12" } as CSSProperties}></i>
                    <i className="b " style={{ left: "4%", top: "59%", width: "28%", height: "22%", "--i": "13" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "4%", top: "84%", width: "18%", "--i": "14" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "4%", top: "90%", width: "8%", height: "4%", "--i": "15" } as CSSProperties}></i>
                    <i className="b " style={{ left: "36%", top: "59%", width: "28%", height: "22%", "--i": "16" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "36%", top: "84%", width: "18%", "--i": "17" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "36%", top: "90%", width: "8%", height: "4%", "--i": "18" } as CSSProperties}></i>
                    <i className="b " style={{ left: "68%", top: "59%", width: "28%", height: "22%", "--i": "19" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "68%", top: "84%", width: "18%", "--i": "20" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "68%", top: "90%", width: "8%", height: "4%", "--i": "21" } as CSSProperties}></i>
                  </div>
                  <div className="mk" data-ty="2">
                    <i className="b o" style={{ left: "3%", top: "5%", width: "17%", height: "90%", "--i": "0" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "6%", top: "12%", width: "10%", "--i": "1" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "6%", top: "22%", width: "10%", "--i": "2" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "6%", top: "32%", width: "10%", "--i": "3" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "6%", top: "42%", width: "10%", "--i": "4" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "23%", top: "5%", width: "23%", height: "20%", "--i": "5" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "48.5%", top: "5%", width: "23%", height: "20%", "--i": "6" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "74%", top: "5%", width: "23%", height: "20%", "--i": "7" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "26%", top: "10%", width: "10%", "--i": "8" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "51.5%", top: "10%", width: "10%", "--i": "9" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "77%", top: "10%", width: "10%", "--i": "10" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "26%", top: "17%", width: "7%", height: "3%", "--i": "11" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "51.5%", top: "17%", width: "11%", height: "3%", "--i": "12" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "77%", top: "17%", width: "5%", height: "3%", "--i": "13" } as CSSProperties}></i>
                    <i className="b o" style={{ left: "23%", top: "30%", width: "74%", height: "65%", "--i": "14" } as CSSProperties}>
                      <svg viewBox="0 0 100 60" preserveAspectRatio="none">
                        <polygon points="0,60 0,48 12,42 24,45 36,33 48,37 60,25 72,29 84,15 100,19 100,60" fill="rgba(255,255,255,0.06)"></polygon>
                        <polyline points="0,48 12,42 24,45 36,33 48,37 60,25 72,29 84,15 100,19" fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="1.4" vectorEffect="non-scaling-stroke"></polyline>
                      </svg>
                    </i>
                  </div>
                  <div className="mk" data-ty="3">
                    <i className="b o" style={{ left: "4%", top: "5%", width: "92%", height: "11%", "--i": "0" } as CSSProperties}></i>
                    <i className="b l" style={{ left: "7%", top: "9.5%", width: "9%", "--i": "1" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "84%", top: "7.5%", width: "9%", height: "6%", "--i": "2" } as CSSProperties}></i>
                    <i className="b l xl" style={{ left: "18%", top: "26%", width: "64%", "--i": "3" } as CSSProperties}></i>
                    <i className="b l xl" style={{ left: "28%", top: "36%", width: "44%", "--i": "4" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "30%", top: "47%", width: "40%", "--i": "5" } as CSSProperties}></i>
                    <i className="b g" style={{ left: "41%", top: "56%", width: "18%", height: "10%", "--i": "6" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "16%", top: "74%", width: "10%", "--i": "7" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "31%", top: "74%", width: "10%", "--i": "8" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "46%", top: "74%", width: "10%", "--i": "9" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "61%", top: "74%", width: "10%", "--i": "10" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "76%", top: "74%", width: "10%", "--i": "11" } as CSSProperties}></i>
                    <i className="b l s" style={{ left: "25%", top: "87%", width: "50%", "--i": "12" } as CSSProperties}></i>
                  </div>
                </div>
              </div>
              <ul className="feats" aria-live="polite">
                <li>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <span data-f="0">Carrega rápido em qualquer tela</span>
                </li>
                <li>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <span data-f="1">Pronto para aparecer no Google</span>
                </li>
                <li>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <span data-f="2">Contato direto pelo WhatsApp</span>
                </li>
              </ul>
            </div>
            <div className="also">
              <span className="al">Também na nuvem</span>
              <span className="c">Sistemas sob medida</span>
              <span className="c">Hospedagem e backup</span>
              <span className="c">Infraestrutura e suporte</span>
            </div>
          </section>
          <section ref={r("s2Ref")} className="sec s2" data-sec="2" aria-labelledby="t2">
            <div className="tb">
              <span className="badge">
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
                Cibersegurança
              </span>
              <h2 id="t2" className="h2">Três camadas entre a ameaça e a sua operação.</h2>
              <p className="pp">Prevenção, detecção e resposta trabalhando juntas, 24 horas por dia. Toque ou clique no céu para simular um ataque.</p>
            </div>
            <div ref={r("p2Ref")} className="panel p2 dfn">
              <div className="ph">
                <span className="pt">
                  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                  </svg>
                  Defesa em camadas
                </span>
                <span className="tag">
                  <i></i>
                  simulação
                </span>
              </div>
              <div className="lays" role="tablist" aria-label="Camadas de defesa">
                <button type="button" role="tab" className="lay on" data-lay="0" aria-selected="true">
                  <b>01</b>
                  <span className="ln">Prevenção</span>
                  <span className="ld">Diagnóstico de riscos, ajustes de configuração, filtros e treinamento da equipe.</span>
                </button>
                <button type="button" role="tab" className="lay" data-lay="1" aria-selected="false">
                  <b>02</b>
                  <span className="ln">Detecção</span>
                  <span className="ld">Monitoramento contínuo e alertas de comportamento suspeito.</span>
                </button>
                <button type="button" role="tab" className="lay" data-lay="2" aria-selected="false">
                  <b>03</b>
                  <span className="ln">Resposta</span>
                  <span className="ld">Contenção rápida, recuperação por backup e relatório do incidente.</span>
                </button>
              </div>
              <p className="last">
                <i></i>
                <span data-k="last">As ameaças desta cena são uma simulação.</span>
              </p>
            </div>
            <div className="also">
              <span className="al">Também nesta camada</span>
              <span className="c">Diagnóstico de segurança</span>
              <span className="c">Consultoria</span>
              <span className="c">Monitoramento contínuo</span>
            </div>
          </section>
          <section ref={r("s3Ref")} className="sec s3" data-sec="3" aria-labelledby="t3">
            <div className="tb">
              <span className="badge">
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="8" width="18" height="12" rx="3"></rect>
                  <path d="M12 8V4"></path>
                  <circle cx="12" cy="3" r="1"></circle>
                  <circle cx="9" cy="14" r="1"></circle>
                  <circle cx="15" cy="14" r="1"></circle>
                </svg>
                Agente de IA
              </span>
              <h2 id="t3" className="h2">Um agente que se antecipa ao próximo passo.</h2>
              <div className="caps" role="tablist" aria-label="O que o agente faz">
                <button type="button" role="tab" className="tk on" data-tk="0" aria-selected="true">
                  <b>01</b>
                  <span className="ct">Atende 24 horas</span>
                  <span className="cd">no WhatsApp, no site e por e-mail</span>
                </button>
                <button type="button" role="tab" className="tk" data-tk="1" aria-selected="false">
                  <b>02</b>
                  <span className="ct">Qualifica contatos</span>
                  <span className="cd">entende a necessidade e registra no CRM</span>
                </button>
                <button type="button" role="tab" className="tk" data-tk="2" aria-selected="false">
                  <b>03</b>
                  <span className="ct">Executa tarefas</span>
                  <span className="cd">consulta e atualiza os seus sistemas</span>
                </button>
                <button type="button" role="tab" className="tk" data-tk="3" aria-selected="false">
                  <b>04</b>
                  <span className="ct">Se antecipa</span>
                  <span className="cd">avisa antes do problema e chama a sua equipe</span>
                </button>
              </div>
            </div>
            <div ref={r("satRef")} className="satw a" aria-hidden="true">
              <div className="sc">
                <div className="sat3d">
                  <div className="rig" style={{ animationDelay: "-2.1s" }}>
                    <div className="dish"></div>
                    <div className="mast"></div>
                    <div className="f bk"></div>
                    <div className="f lf"></div>
                    <div className="f rt"></div>
                    <div className="f bt"></div>
                    <div className="f tp"></div>
                    <div className="f fr"></div>
                    <div className="arm al"></div>
                    <div className="arm ar"></div>
                    <div className="pn pl" style={{ animationDelay: "-1.3s" }}></div>
                    <div className="pn pr" style={{ animationDelay: "-1.3s" }}></div>
                    <div className="rod"></div>
                    <i className="led ls" style={{ animationDelay: "-0.4s" }}></i>
                    <i className="led lb" style={{ animationDelay: "-0.9s" }}></i>
                  </div>
                  <div className="sig" style={{ animationDelay: "-0.5s" }}></div>
                </div>
              </div>
            </div>
            <div ref={r("p3Ref")} className="panel p3 agt">
              <div className="ph">
                <span className="pt">
                  <span className="av">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="8" width="18" height="12" rx="3"></rect>
                      <path d="M12 8V4"></path>
                      <circle cx="12" cy="3" r="1"></circle>
                      <circle cx="9" cy="14" r="1"></circle>
                      <circle cx="15" cy="14" r="1"></circle>
                    </svg>
                  </span>
                  <span className="an">
                    Agente ARCSEC
                    <span className="as" data-k="chn">WhatsApp · 23h40</span>
                  </span>
                </span>
                <span className="tag">
                  <i></i>
                  simulação
                </span>
              </div>
              <div className="thr">
                <div className="m u on" data-q="0">
                  <i className="sp"></i>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <b className="nb">Próximo passo</b>
                  <span className="dots">
                    <i></i>
                    <i></i>
                    <i></i>
                  </span>
                  <span className="tx" data-k="m0">Oi! Preciso da segunda via do boleto.</span>
                </div>
                <div className="m t on ok" data-q="1">
                  <i className="sp"></i>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <b className="nb">Próximo passo</b>
                  <span className="dots">
                    <i></i>
                    <i></i>
                    <i></i>
                  </span>
                  <span className="tx" data-k="m1">Consultou o financeiro no ERP</span>
                </div>
                <div className="m a on" data-q="2">
                  <i className="sp"></i>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <b className="nb">Próximo passo</b>
                  <span className="dots">
                    <i></i>
                    <i></i>
                    <i></i>
                  </span>
                  <span className="tx" data-k="m2">Pronto! Enviei a segunda via aqui na conversa.</span>
                </div>
                <div className="m n on" data-q="3">
                  <i className="sp"></i>
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="5 12.5 10 17 19 7.5"></polyline>
                  </svg>
                  <b className="nb">Próximo passo</b>
                  <span className="dots">
                    <i></i>
                    <i></i>
                    <i></i>
                  </span>
                  <span className="tx" data-k="m3">Lembrete dois dias antes do vencimento.</span>
                </div>
              </div>
              <div className="nx">
                <p data-k="msg">Quer um agente assim na sua operação?</p>
                <div className="qrs">
                  <button type="button" className="qr p" data-go="4">Sim, quero</button>
                  <a className="qr" href="#">Falar com uma pessoa</a>
                </div>
              </div>
            </div>
            <div className="also">
              <span className="al">Também em órbita</span>
              <span className="c">Automação de processos</span>
              <span className="c">Integrações entre sistemas</span>
            </div>
          </section>
          <section ref={r("s4Ref")} className="sec s4" data-sec="4" aria-labelledby="t4">
            <div className="tb">
              <span className="badge">
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9"></circle>
                  <polyline points="10.5 8 14.5 12 10.5 16"></polyline>
                </svg>
                Começar
              </span>
              <h2 id="t4" className="h2" data-k="ch">Vamos começar pelo diagnóstico?</h2>
              <div className="caps" role="tablist" aria-label="Como funciona">
                <button type="button" role="tab" className="tk on" data-sp="0" aria-selected="true">
                  <b>01</b>
                  <span className="ct">Diagnóstico</span>
                  <span className="cd">30 minutos, sem custo</span>
                </button>
                <button type="button" role="tab" className="tk" data-sp="1" aria-selected="false">
                  <b>02</b>
                  <span className="ct">Mapeamento</span>
                  <span className="cd">plano com prioridades claras</span>
                </button>
                <button type="button" role="tab" className="tk" data-sp="2" aria-selected="false">
                  <b>03</b>
                  <span className="ct">Implementação</span>
                  <span className="cd">entregas por etapa, com acompanhamento</span>
                </button>
                <button type="button" role="tab" className="tk" data-sp="3" aria-selected="false">
                  <b>04</b>
                  <span className="ct">Operação contínua</span>
                  <span className="cd">monitoramento, suporte e melhorias</span>
                </button>
              </div>
            </div>
            <div ref={r("p4Ref")} className="panel p4 prj">
              <div className="ph">
                <span className="pt">
                  <span className="av sq">
                    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="5" y="4" width="14" height="17" rx="2"></rect>
                      <path d="M9 4V3h6v1"></path>
                      <polyline points="8.5 12.5 10.8 14.8 15.5 10"></polyline>
                    </svg>
                  </span>
                  <span className="an">
                    Seu projeto
                    <span className="as" data-k="pt">Site, segurança e IA</span>
                  </span>
                </span>
                <span className="tag">
                  <i></i>
                  simulação
                </span>
              </div>
              <p className="pst" data-k="ps">Etapa 1 de 4 · Diagnóstico</p>
              <ul className="wi">
                <li className="on" data-w="0">
                  <span className="wn" data-k="w0">Site rápido e fácil de achar</span>
                  <span className="wc id">Identificado</span>
                </li>
                <li className="on" data-w="1">
                  <span className="wn" data-k="w1">Segurança em camadas</span>
                  <span className="wc id">Identificado</span>
                </li>
                <li className="on" data-w="2">
                  <span className="wn" data-k="w2">Agente de IA no atendimento</span>
                  <span className="wc id">Identificado</span>
                </li>
              </ul>
              <p className="pnote" data-k="pn">Em 30 minutos, entendemos a sua operação e indicamos por onde começar: site, segurança ou IA.</p>
              <div className="pcta">
                <a className="btn-p" href="#">
                  {"Agendar diagnóstico gratuito "}
                  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="5" y1="12" x2="19" y2="12"></line>
                    <polyline points="12 5 19 12 12 19"></polyline>
                  </svg>
                </a>
                <button type="button" className="lnk" data-go="3">ou fale antes com o nosso agente</button>
              </div>
            </div>
            <div className="also">
              <span className="al">Também fazemos</span>
              <span className="c">Infraestrutura e suporte</span>
              <span className="c">Automação de processos</span>
              <span className="c">Plataformas SaaS</span>
              <span className="c">Hospedagem e backup</span>
            </div>
            <p className="copy">© 2026 ARCSEC Tecnologia</p>
          </section>
        </main>
        <div className="railw">
          <nav ref={r("railRef")} className="rail" aria-label="Camadas">
            <div className="rl-alt" data-k="alt">11 km</div>
            <div className="rl-ph" data-k="ph">Nuvem</div>
            <div className="rl-tr"></div>
            <button type="button" className="rl-m on" data-go="1" data-m="0" style={{ top: "62px" }}>
              <span>Site</span>
              <i></i>
            </button>
            <button type="button" className="rl-m" data-go="2" data-m="1" style={{ top: "128.7px" }}>
              <span>Segurança</span>
              <i></i>
            </button>
            <button type="button" className="rl-m" data-go="3" data-m="2" style={{ top: "195.3px" }}>
              <span>IA</span>
              <i></i>
            </button>
            <button type="button" className="rl-m" data-go="4" data-m="3" style={{ top: "262px" }}>
              <span>Começar</span>
              <i></i>
            </button>
          </nav>
          <div ref={r("pillRef")} className="pill" aria-hidden="true">
            <span className="ph1" data-k="pl">Site</span>
            <span className="al1" data-k="pa">11 km</span>
          </div>
        </div>
        <div ref={r("introRef")} className="intro">
          <div ref={r("introBgRef")} className="ibg" aria-hidden="true"></div>
          <svg ref={r("introMarkRef")} className="imark" aria-hidden="true" width="280" height="280" viewBox="-140 -140 280 280">
            <g transform="translate(-454.65 -2600.8)">
              <path d="m 323.13,2602.07 c 13.51,17.7 27.02,35.41 40.53,53.11 8.77,11.48 17.6,22.91 26.26,34.47 1.65,2.2 3.35,2.95 6.07,2.93 22.82,-0.12 45.65,-0.1 68.47,-0.02 2.6,0 4.52,-0.6 6.45,-2.5 20.7,-20.33 41.47,-40.6 62.34,-60.76 2.28,-2.2 2.91,-3.46 0.67,-6.27 -13.24,-16.57 -26.3,-33.27 -39.24,-50.07 -1.95,-2.53 -3.89,-3.05 -6.97,-3.36 -9.48,-0.95 -16.74,2.04 -23.5,8.85 -8.99,9.07 -19.05,17.08 -28.48,25.73 -2.42,2.22 -3.65,2.7 -6.09,-0.19 -6.8,-8.04 -13.97,-15.78 -21.15,-23.49 -1.78,-1.91 -1.42,-2.95 0.32,-4.49 16.18,-14.36 32.33,-28.77 48.44,-43.22 1.41,-1.27 2.94,-1.45 4.67,-1.48 15.27,-0.23 30.54,-0.43 45.81,-0.82 2.64,-0.07 4.14,1.02 5.61,2.91 24.09,30.96 48.2,61.91 72.37,92.82 1.84,2.35 2.43,3.79 -0.22,6.35 -32.07,31.08 -64.04,62.27 -95.86,93.61 -3.63,3.57 -7.16,5.09 -12.3,5.05 -33.2,-0.24 -66.4,-0.18 -99.59,-0.03 -3.61,0.02 -5.81,-1.08 -7.97,-3.93 -15.16,-20.05 -30.49,-39.98 -45.77,-59.94 -1.14,-1.49 -1.99,-2.95 -1.98,-5.04 0.09,-19.93 0.05,-39.86 0.05,-59.79 0.36,-0.16 0.72,-0.31 1.08,-0.47 z" fill="#cfe0ff" opacity="0.035"></path>
              <path d="m 587.06,2598.8 c -9.51,-12.44 -18.92,-24.72 -28.29,-37.02 -12.39,-16.26 -24.82,-32.49 -37.07,-48.86 -2.13,-2.85 -4.32,-3.94 -7.92,-3.91 -22.26,0.19 -44.52,0.11 -66.78,0.07 -2.69,0 -4.9,0.32 -7.06,2.46 -20.51,20.27 -41.09,40.47 -61.85,60.47 -3.02,2.91 -2.84,4.54 -0.38,7.63 12.83,16.14 25.46,32.44 38.02,48.79 2.04,2.66 4.25,3.17 7.5,3.56 10.33,1.24 17.72,-2.97 24.76,-10.02 8.77,-8.77 18.47,-16.61 27.63,-25 2.1,-1.92 3.18,-2.23 5.25,0.18 6.85,7.99 13.97,15.76 21.08,23.52 1.96,2.14 1.79,3.43 -0.45,5.41 -15.95,14.07 -31.78,28.27 -47.57,42.51 -1.58,1.43 -3.26,1.63 -5.16,1.66 -14.89,0.25 -29.78,0.47 -44.67,0.82 -2.85,0.07 -4.74,-0.64 -6.64,-3.09 -24.02,-30.99 -48.14,-61.9 -72.42,-92.69 -2.15,-2.72 -2.08,-3.98 0.32,-6.32 32.85,-31.91 65.62,-63.9 98.34,-95.94 2.1,-2.05 4.32,-2.61 7.09,-2.6 34.14,0.06 68.29,0.08 102.43,-0.03 3.3,0 5.47,0.83 7.55,3.59 14.91,19.79 30,39.43 45.08,59.1 1.3,1.69 2.16,3.34 2.15,5.59 -0.08,19.6 -0.06,39.2 -0.09,58.8 0,0.27 -0.34,0.55 -0.84,1.32 z" fill="#cfe0ff" opacity="0.035"></path>
              <path d="m 323.13,2602.07 c 13.51,17.7 27.02,35.41 40.53,53.11 8.77,11.48 17.6,22.91 26.26,34.47 1.65,2.2 3.35,2.95 6.07,2.93 22.82,-0.12 45.65,-0.1 68.47,-0.02 2.6,0 4.52,-0.6 6.45,-2.5 20.7,-20.33 41.47,-40.6 62.34,-60.76 2.28,-2.2 2.91,-3.46 0.67,-6.27 -13.24,-16.57 -26.3,-33.27 -39.24,-50.07 -1.95,-2.53 -3.89,-3.05 -6.97,-3.36 -9.48,-0.95 -16.74,2.04 -23.5,8.85 -8.99,9.07 -19.05,17.08 -28.48,25.73 -2.42,2.22 -3.65,2.7 -6.09,-0.19 -6.8,-8.04 -13.97,-15.78 -21.15,-23.49 -1.78,-1.91 -1.42,-2.95 0.32,-4.49 16.18,-14.36 32.33,-28.77 48.44,-43.22 1.41,-1.27 2.94,-1.45 4.67,-1.48 15.27,-0.23 30.54,-0.43 45.81,-0.82 2.64,-0.07 4.14,1.02 5.61,2.91 24.09,30.96 48.2,61.91 72.37,92.82 1.84,2.35 2.43,3.79 -0.22,6.35 -32.07,31.08 -64.04,62.27 -95.86,93.61 -3.63,3.57 -7.16,5.09 -12.3,5.05 -33.2,-0.24 -66.4,-0.18 -99.59,-0.03 -3.61,0.02 -5.81,-1.08 -7.97,-3.93 -15.16,-20.05 -30.49,-39.98 -45.77,-59.94 -1.14,-1.49 -1.99,-2.95 -1.98,-5.04 0.09,-19.93 0.05,-39.86 0.05,-59.79 0.36,-0.16 0.72,-0.31 1.08,-0.47 z" fill="none" stroke="#9fc2ff" strokeWidth="1" opacity="0.11" vectorEffect="non-scaling-stroke"></path>
              <path d="m 587.06,2598.8 c -9.51,-12.44 -18.92,-24.72 -28.29,-37.02 -12.39,-16.26 -24.82,-32.49 -37.07,-48.86 -2.13,-2.85 -4.32,-3.94 -7.92,-3.91 -22.26,0.19 -44.52,0.11 -66.78,0.07 -2.69,0 -4.9,0.32 -7.06,2.46 -20.51,20.27 -41.09,40.47 -61.85,60.47 -3.02,2.91 -2.84,4.54 -0.38,7.63 12.83,16.14 25.46,32.44 38.02,48.79 2.04,2.66 4.25,3.17 7.5,3.56 10.33,1.24 17.72,-2.97 24.76,-10.02 8.77,-8.77 18.47,-16.61 27.63,-25 2.1,-1.92 3.18,-2.23 5.25,0.18 6.85,7.99 13.97,15.76 21.08,23.52 1.96,2.14 1.79,3.43 -0.45,5.41 -15.95,14.07 -31.78,28.27 -47.57,42.51 -1.58,1.43 -3.26,1.63 -5.16,1.66 -14.89,0.25 -29.78,0.47 -44.67,0.82 -2.85,0.07 -4.74,-0.64 -6.64,-3.09 -24.02,-30.99 -48.14,-61.9 -72.42,-92.69 -2.15,-2.72 -2.08,-3.98 0.32,-6.32 32.85,-31.91 65.62,-63.9 98.34,-95.94 2.1,-2.05 4.32,-2.61 7.09,-2.6 34.14,0.06 68.29,0.08 102.43,-0.03 3.3,0 5.47,0.83 7.55,3.59 14.91,19.79 30,39.43 45.08,59.1 1.3,1.69 2.16,3.34 2.15,5.59 -0.08,19.6 -0.06,39.2 -0.09,58.8 0,0.27 -0.34,0.55 -0.84,1.32 z" fill="none" stroke="#9fc2ff" strokeWidth="1" opacity="0.11" vectorEffect="non-scaling-stroke"></path>
            </g>
          </svg>
          <canvas ref={r("introCvRef")} className="icv" aria-hidden="true"></canvas>
          <button className="skip" type="button" data-skip="1">Pular abertura</button>
        </div>
      </div>
    </div>
  );
}
