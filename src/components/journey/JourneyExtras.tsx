'use client';

// Peças das estações que preenchem os vazios da jornada:
// - Site: os tipos de site em lista na coluna do texto (como as listas do Agente e do Começar);
// - Segurança: o registro dos ataques que a cena simula, sobre o planeta;
// - em cada frente: um depoimento que acompanha o item em foco.
// Os componentes só escutam os eventos do motor (jr:sel, jr:stop); quem move a cena continua sendo o motor.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

type Kind = 'ty' | 'lay' | 'tk';
type Sel = { kind: Kind; i: number; user: boolean };
type Stop = { type: string; layer: number; user: boolean };

// rótulos espelhados da marcação e do motor (engine.js: TY, LAY, TK)
const TY_NAMES = ['Institucional', 'Loja virtual', 'Plataforma', 'Landing page'];
const LAY_NAMES = ['Prevenção', 'Detecção', 'Resposta'];
const TK_NAMES = ['Atende 24 horas', 'Qualifica contatos', 'Executa tarefas', 'Se antecipa'];

function useJourney<T>(name: string, fn: (d: T) => void) {
  const ref = useRef(fn);
  useEffect(() => {
    ref.current = fn;
  });
  useEffect(() => {
    const h = (e: Event) => ref.current((e as CustomEvent<T>).detail);
    document.addEventListener(name, h);
    return () => document.removeEventListener(name, h);
  }, [name]);
}

const Ico = ({ children, size = 16 }: { children: ReactNode; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

// ---------------------------------------------------------------- Site: tipos em lista

const TYPES = [
  {
    d: 'rápido, fácil de achar e com WhatsApp',
    ic: (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2"></rect>
        <line x1="8" y1="20" x2="16" y2="20"></line>
        <line x1="12" y1="16" x2="12" y2="20"></line>
      </>
    ),
  },
  {
    d: 'catálogo, carrinho e pagamento',
    ic: (
      <>
        <path d="M3 4h2l2.4 10.2a1 1 0 0 0 1 .8h8.9a1 1 0 0 0 1-.8L20 8H6.2"></path>
        <circle cx="9" cy="19" r="1.3"></circle>
        <circle cx="17" cy="19" r="1.3"></circle>
      </>
    ),
  },
  {
    d: 'login, dados na nuvem e indicadores',
    ic: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1.5"></rect>
        <rect x="14" y="3" width="7" height="7" rx="1.5"></rect>
        <rect x="3" y="14" width="7" height="7" rx="1.5"></rect>
        <rect x="14" y="14" width="7" height="7" rx="1.5"></rect>
      </>
    ),
  },
  {
    d: 'uma mensagem, uma ação',
    ic: (
      <>
        <circle cx="12" cy="12" r="9"></circle>
        <circle cx="12" cy="12" r="5"></circle>
        <circle cx="12" cy="12" r="1.2"></circle>
      </>
    ),
  },
];

// Os tipos de site saem das abas do painel e ocupam a coluna do texto (no celular, as abas do painel voltam).
// O motor marca o item ativo (setType percorre a estação inteira); o React só desenha.
export function SiteTypeList() {
  return (
    <div className="caps tylist" role="tablist" aria-label="Tipos de site">
      {TYPES.map((t, i) => (
        <button key={i} type="button" role="tab" className={'tk tyr' + (i === 0 ? ' on' : '')} data-ty={i} aria-selected={i === 0}>
          <b>
            <Ico size={17}>{t.ic}</Ico>
          </b>
          <span className="ct">{TY_NAMES[i]}</span>
          <span className="cd">{t.d}</span>
        </button>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------- Segurança: registro dos ataques

type Ev = Stop & { id: number; t: number };

function ago(now: number, t: number) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 3) return 'agora';
  if (s < 60) return 'há ' + s + ' s';
  return 'há ' + Math.floor(s / 60) + ' min';
}

// O planeta da Segurança vira o registro do que a cena simula: cada ataque, até onde chegou e onde parou.
export function AttackLog() {
  const [ev, setEv] = useState<Ev[]>([]);
  const [tally, setTally] = useState([0, 0, 0]);
  const [now, setNow] = useState(0);
  const seq = useRef(0);
  useJourney<Stop>('jr:stop', (d) => {
    const t = Date.now();
    seq.current += 1;
    const id = seq.current;
    setEv((list) => [{ ...d, id, t }, ...list].slice(0, 4));
    setTally((c) => c.map((v, i) => (i === d.layer ? v + 1 : v)));
    setNow(t);
  });
  const live = ev.length > 0;
  useEffect(() => {
    if (!live) return;
    const h = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(h);
  }, [live]);
  const max = Math.max(1, ...tally);
  return (
    <div className="panel atk">
      <div className="ph">
        <span className="pt">Ataques parados</span>
        <span className="tag">
          <i></i>
          simulação
        </span>
      </div>
      <div className="atk-tally">
        {LAY_NAMES.map((n, i) => (
          <div key={n} className="atk-tl" style={{ '--w': tally[i] / max } as CSSProperties}>
            <span>
              {n} <b>{tally[i]}</b>
            </span>
            <i></i>
          </div>
        ))}
      </div>
      {live ? (
        <ol className="atk-ev">
          {ev.map((e) => (
            <li key={e.id}>
              <span className="atk-depth" data-l={e.layer} aria-hidden="true">
                <i></i>
                <i></i>
                <i></i>
              </span>
              <span className="atk-et">
                <b>{e.type}</b> parado na {LAY_NAMES[e.layer]}
                {e.user && <em>seu</em>}
              </span>
              <span className="atk-ew">{ago(now, e.t)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="atk-empty">Nenhum ataque ainda. Toque ou clique no céu para simular um.</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- depoimentos

// Conteúdo provisório, marcado como "a preencher": a frase e o cliente reais vêm do time comercial.
const PROOF: Record<Kind | 'end', { what: string[]; line: (w: string) => string; proj: string; names: string[] }> = {
  ty: {
    what: ['o novo site', 'a loja virtual', 'a plataforma', 'a landing page'],
    line: (w) => 'Aqui entra, nas palavras do cliente, o que ' + w + ' mudou no dia a dia da empresa.',
    proj: 'Site',
    names: TY_NAMES,
  },
  lay: {
    what: ['a prevenção', 'a detecção', 'a resposta'],
    line: (w) => 'Aqui entra, nas palavras do cliente, um problema real que ' + w + ' evitou ou resolveu.',
    proj: 'Cibersegurança',
    names: LAY_NAMES,
  },
  tk: {
    what: ['o agente que atende 24 horas', 'o agente que qualifica contatos', 'o agente que executa tarefas', 'o agente que se antecipa'],
    line: (w) => 'Aqui entra, nas palavras do cliente, o que ' + w + ' tirou da rotina da equipe.',
    proj: 'Agente de IA',
    names: TK_NAMES,
  },
  // fechamento: o cliente que contratou mais de uma frente
  end: {
    what: [''],
    line: () => 'Aqui entra, nas palavras do cliente, como é ter site, segurança e IA com a mesma equipe.',
    proj: 'Site, segurança e IA',
    names: [],
  },
};

// O depoimento acompanha o item em foco (escolhido ou no giro automático): quem olha a loja virtual lê um cliente de loja virtual.
export function ProofBlock({ kind }: { kind: Kind | 'end' }) {
  const [i, setI] = useState(0);
  useJourney<Sel>('jr:sel', (d) => {
    if (d.kind === kind) setI(d.i);
  });
  const P = PROOF[kind];
  return (
    <figure className={'proof proof-' + kind}>
      <blockquote key={i}>“{P.line(P.what[i])}”</blockquote>
      <figcaption>
        <span className="proof-av" aria-hidden="true">
          <Ico size={16}>
            <circle cx="12" cy="8" r="4"></circle>
            <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"></path>
          </Ico>
        </span>
        <span className="proof-who">
          <span>
            Nome do cliente <em>· Cargo, Empresa</em>
          </span>
          <small>
            {P.proj}
            {P.names[i] ? ', ' + P.names[i].toLowerCase() : ''}
            <span className="tag">
              <i></i>a preencher
            </span>
          </small>
        </span>
      </figcaption>
    </figure>
  );
}
