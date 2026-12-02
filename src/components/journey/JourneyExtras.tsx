'use client';

// Peças das estações que preenchem os vazios da jornada:
// - Site: os tipos de site em lista na coluna do texto (como as listas do Agente e do Começar);
// - no Começar: os depoimentos de exemplo, todos num lugar só, numa nota discreta.
// Os componentes só escutam os eventos do motor (jr:station); quem move a cena continua sendo o motor.
import { useEffect, useRef, useState, type ReactNode } from 'react';


// rótulos espelhados da marcação e do motor (engine.js: TY)
const TY_NAMES = ['Institucional', 'Loja virtual', 'Plataforma', 'Landing page'];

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

// Os tipos de site, na coluna do texto; o site do tipo em foco aparece na tela do celular do balão (screen.js).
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

// ---------------------------------------------------------------- depoimentos

// Conteúdo de EXEMPLO, fictício: pessoas, empresas, frases e retratos (ilustrados, em /journey/clientes) foram inventados
// para mostrar o layout. Os depoimentos reais vêm do time comercial; ao trocar, basta substituir q, name, role e img.
type Quote = { q: string; name: string; role: string; img: string };

const av = (slug: string) => '/journey/clientes/' + slug + '.svg';

const PROOF: Record<'ty' | 'tk' | 'lay' | 'end', { items: Quote[] }> = {
  ty: {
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
  // o cliente que contratou as três frentes (abre a sequência)
  end: {
    items: [
      {
        q: 'Uma equipe só cuida do site, do atendimento com IA e da segurança. Quando algo muda, ninguém empurra o problema para outro fornecedor.',
        name: 'Renata Vieira',
        role: 'Diretora executiva, Grupo Solaris Saúde',
        img: av('renata-vieira'),
      },
    ],
  },
};

// Todos os depoimentos num lugar só, discreto: uma linha no rodapé do Começar, na altura do copyright, que passa de um
// cliente para o outro enquanto a estação está à vista. As frentes se alternam (o de três frentes abre) para a nota não
// ficar presa num assunto. Para sob o mouse ou o foco; com movimento reduzido, só avança pela seta.
const NOTES = (() => {
  const fronts = (['ty', 'tk', 'lay'] as const).map((k) => PROOF[k].items);
  const out = [...PROOF.end.items];
  const n = Math.max(...fronts.map((f) => f.length));
  for (let i = 0; i < n; i++) fronts.forEach((f) => f[i] && out.push(f[i]));
  return out;
})();

const START_K = 4; // a estação Começar (engine.js emite jr:station com o índice)
const STEP_MS = 8000;

export function ProofNote() {
  const [i, setI] = useState(0);
  const [here, setHere] = useState(false);
  const [held, setHeld] = useState(false);
  const [calm, setCalm] = useState(false);
  useJourney<{ k: number }>('jr:station', (d) => setHere(d.k === START_K));
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const on = () => setCalm(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  useEffect(() => {
    if (!here || held || calm) return;
    const t = window.setTimeout(() => setI((n) => (n + 1) % NOTES.length), STEP_MS);
    return () => window.clearTimeout(t);
  }, [here, held, calm, i]);
  const Q = NOTES[i];
  return (
    <figure
      className="voz"
      aria-label="Depoimentos de exemplo"
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <img key={'a' + i} className="voz-av" src={Q.img} alt="" width={22} height={22} />
      {/* uma linha só: se faltar largura, a frase encolhe em reticências (inteira no title e para leitores de tela) e a
          assinatura fica */}
      <div key={'t' + i} className="voz-t">
        <blockquote title={Q.q}>“{Q.q}”</blockquote>
        <figcaption>
          {Q.name} <em>· {Q.role}</em>
          <span className="tag">
            <i></i>exemplo
          </span>
        </figcaption>
      </div>
      <button type="button" className="voz-nx" aria-label="Próximo depoimento" onClick={() => setI((n) => (n + 1) % NOTES.length)}>
        <Ico size={14}>
          <polyline points="9 6 15 12 9 18"></polyline>
        </Ico>
      </button>
    </figure>
  );
}
