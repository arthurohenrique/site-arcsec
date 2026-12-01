import type { Metadata, Viewport } from 'next';
import { Caveat, Poppins } from 'next/font/google';
import './globals.css';

const poppins = Poppins({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700', '800'],
  display: 'swap',
  variable: '--font-poppins',
});

// a handwriting face for the pen notes on the Começar checklist (canvas): not preloaded, the engine asks for it only
// when the Cupola comes in, so it costs nothing on the first paint
const caveat = Caveat({
  subsets: ['latin'],
  weight: ['600'],
  display: 'swap',
  preload: false,
  variable: '--font-hand',
});

export const metadata: Metadata = {
  title: 'ARCSEC Tecnologia — Sites, IA e segurança',
  description:
    'A ARCSEC cria sites que performam, coloca agentes de IA para trabalhar pela sua empresa e protege a sua operação. Diagnóstico gratuito de 30 minutos.',
  openGraph: {
    title: 'ARCSEC Tecnologia',
    description: 'Sites, IA e segurança com uma só equipe.',
    locale: 'pt_BR',
    type: 'website',
  },
};

export const viewport: Viewport = {
  themeColor: '#02030a',
};

// Decide a abertura antes da hidratação (sem piscar): toca a cada carregamento, nunca com "reduzir movimento"
// nem quando o link já aponta para uma estação. Sem JavaScript, a abertura simplesmente não aparece.
// Em desenvolvimento, `?intro` na URL força a abertura mesmo com "reduzir movimento" ativo.
const forceIntro =
  process.env.NODE_ENV === 'development' ? `/[?&]intro(=|&|$)/.test(location.search)` : 'false';
const introScript = `try{var h=location.hash,s=['#site','#seguranca','#agente','#comecar'].indexOf(h)>-1,f=${forceIntro},m=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;if(!s&&(f||!m))document.documentElement.classList.add('intro-on')}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={poppins.variable + ' ' + caveat.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: introScript }} />
      </head>
      {/* Extensões (ex.: ColorZilla) injetam atributos no <body> antes da hidratação. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
