'use client';

// Peças das estações que preenchem os vazios da jornada:
// - Site: os tipos de site em lista na coluna do texto (como as listas do Agente e do Começar);
// - Segurança: quantos ataques cada camada parou, dentro do próprio painel (o céu fica livre para os meteoros);
// - em cada frente: um depoimento que acompanha o item em foco.
// Os componentes só escutam os eventos do motor (jr:sel, jr:stop); quem move a cena continua sendo o motor.
import { useEffect, useRef, useState, type ReactNode } from 'react';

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

// ---------------------------------------------------------------- Segurança: contagem por camada

// A cena da Segurança é dos meteoros: em vez de um cartão de registro na frente do planeta, cada camada do painel
// mostra quantos ataques parou. O nome de cada ataque já aparece no ponto do impacto (motor, drawSec).
export function LayCount({ i }: { i: number }) {
  const [n, setN] = useState(0);
  useJourney<Stop>('jr:stop', (d) => {
    if (d.layer === i) setN((v) => v + 1);
  });
  if (!n) return null;
  return (
    <span className="lc" aria-live="off">
      <b>{n}</b> {n === 1 ? 'parado' : 'parados'}
    </span>
  );
}

// ---------------------------------------------------------------- depoimentos

// Conteúdo de EXEMPLO, fictício: pessoas, empresas, frases e retratos (ilustrados, em /journey/clientes) foram inventados
// para mostrar o layout. Os depoimentos reais vêm do time comercial; ao trocar, basta substituir q, name, role e img.
type Quote = { q: string; name: string; role: string; img: string };

const av = (slug: string) => '/journey/clientes/' + slug + '.svg';

const PROOF: Record<Kind | 'end', { proj: string; names: string[]; items: Quote[] }> = {
  ty: {
    proj: 'Site',
    names: TY_NAMES,
    items: [
      {
        q: 'Em três meses o site virou nosso melhor vendedor: metade dos orçamentos agora chega pelo botão do WhatsApp.',
        name: 'Camila Duarte',
        role: 'Sócia, Duarte & Lins Arquitetura',
        img: av('camila-duarte'),
      },
      {
        q: 'Saímos do marketplace e passamos a vender direto. O carrinho é simples e o pagamento não travou nem na Black Friday.',
        name: 'Rafael Moreira',
        role: 'Fundador, Casa Brava Cafés',
        img: av('rafael-moreira'),
      },
      {
        q: 'Os pedidos dos revendedores saíram da planilha. Cada um entra, faz o seu pedido, e eu acompanho tudo num painel só.',
        name: 'Juliana Castro',
        role: 'Diretora de operações, Nortex Distribuidora',
        img: av('juliana-castro'),
      },
      {
        q: 'Uma página, uma mensagem. A campanha de matrículas fechou com o dobro de inscritos do ano anterior.',
        name: 'Marcos Tavares',
        role: 'Coordenador de marketing, Colégio Horizonte',
        img: av('marcos-tavares'),
      },
    ],
  },
  lay: {
    proj: 'Cibersegurança',
    names: LAY_NAMES,
    items: [
      {
        q: 'Fecharam portas que nem sabíamos que estavam abertas. Na auditoria seguinte do nosso maior cliente, nenhum apontamento.',
        name: 'Patrícia Nunes',
        role: 'Gerente de TI, Valora Contabilidade',
        img: av('patricia-nunes'),
      },
      {
        q: 'Um acesso estranho às duas da manhã virou alerta em minutos, não em semanas. Ninguém chegou aos dados dos pacientes.',
        name: 'Eduardo Ramos',
        role: 'Diretor clínico, Clínica Vitalle',
        img: av('eduardo-ramos'),
      },
      {
        q: 'Quando o ransomware bateu, o time isolou a máquina, restaurou o backup e voltamos a faturar no mesmo dia.',
        name: 'Fernando Albuquerque',
        role: 'CEO, Transportes Rota Sul',
        img: av('fernando-albuquerque'),
      },
    ],
  },
  tk: {
    proj: 'Agente de IA',
    names: TK_NAMES,
    items: [
      {
        q: 'Quase metade das conversas chega depois das 18h. Agora todas têm resposta na hora, e as reservas entram sozinhas na agenda.',
        name: 'Beatriz Oliveira',
        role: 'Gerente, Pousada Maré Alta',
        img: av('beatriz-oliveira'),
      },
      {
        q: 'O agente faz as perguntas certas antes de passar o contato. Meus corretores só falam com quem já quer visitar.',
        name: 'Lucas Ferreira',
        role: 'Diretor comercial, Alto Padrão Imóveis',
        img: av('lucas-ferreira'),
      },
      {
        q: 'Segunda via de boleto, status do pedido, troca de endereço: tudo isso saiu da fila da equipe.',
        name: 'Aline Prado',
        role: 'Supervisora de atendimento, Fibra Mais Internet',
        img: av('aline-prado'),
      },
      {
        q: 'Ele avisa do atraso antes de o cliente perguntar. As reclamações no atendimento caíram pela metade.',
        name: 'Gustavo Lima',
        role: 'Gerente de logística, Entrega Já Express',
        img: av('gustavo-lima'),
      },
    ],
  },
  // fechamento: o cliente que contratou mais de uma frente
  end: {
    proj: 'Site, segurança e IA',
    names: [],
    items: [
      {
        q: 'Uma equipe só cuida do site, da segurança e do atendimento com IA. Quando algo muda, ninguém empurra o problema para outro fornecedor.',
        name: 'Renata Vieira',
        role: 'Diretora executiva, Grupo Solaris Saúde',
        img: av('renata-vieira'),
      },
    ],
  },
};

// O depoimento acompanha o item em foco (escolhido ou no giro automático): quem olha a loja virtual lê um cliente de loja virtual.
export function ProofBlock({ kind }: { kind: Kind | 'end' }) {
  const [i, setI] = useState(0);
  useJourney<Sel>('jr:sel', (d) => {
    if (d.kind === kind) setI(d.i);
  });
  // Site e Agente: o depoimento vem no fluxo da coluna de texto, logo abaixo da lista. Se não couber antes da faixa
  // "também…" no rodapé, some (visibility, para a medida não oscilar) em vez de cobrir o que está embaixo.
  const ref = useRef<HTMLElement>(null);
  const [fit, setFit] = useState(true);
  const inCol = kind === 'ty' || kind === 'tk';
  useEffect(() => {
    const el = ref.current;
    const tb = el && (el.offsetParent as HTMLElement | null);
    const sec = el && (el.closest('.sec') as HTMLElement | null);
    if (!inCol || !el || !tb || !sec) return;
    const also = sec.querySelector<HTMLElement>('.also');
    const check = () => {
      const bottom = tb.offsetTop + el.offsetTop + el.offsetHeight;
      const limit = also && also.offsetParent ? also.offsetTop - 24 : sec.clientHeight - 24;
      setFit(bottom <= limit);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(tb);
    ro.observe(sec);
    return () => ro.disconnect();
  }, [inCol, i]);
  const P = PROOF[kind];
  const Q = P.items[i] ?? P.items[0];
  return (
    <figure ref={ref} className={'proof proof-' + kind} data-fit={fit ? undefined : '0'}>
      <blockquote key={i}>“{Q.q}”</blockquote>
      <figcaption key={'c' + i}>
        <img className="proof-av" src={Q.img} alt="" width={40} height={40} />
        <span className="proof-who">
          <span>
            {Q.name} <em>· {Q.role}</em>
          </span>
          <small>
            {P.proj}
            {P.names[i] ? ', ' + P.names[i].toLowerCase() : ''}
            <span className="tag">
              <i></i>exemplo
            </span>
          </small>
        </span>
      </figcaption>
    </figure>
  );
}
