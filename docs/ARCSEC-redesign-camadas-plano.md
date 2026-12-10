# Redesign "Camadas": o que falta para aplicar o novo modelo

Atualizado em 01/12/2026. Protótipo de referência: board **Main v2**, Version 43, no canvas https://claude.ai/artifact/9C8ytNQJZXtVDfnaG2AE7z (privado; só abre para quem tiver acesso).

## 1. Onde estamos

O protótipo é uma viagem de rolagem só de ida, em cinco estações, sobre um palco WebGL com a foto real das nuvens. As três frentes principais (Site, Cibersegurança e Agente de IA) ficam em destaque; as demais aparecem como "Também…".

| Estação | Cena | Conteúdo | Estado |
|---|---|---|---|
| 0 · Entrada (atmosfera) | Mar de nuvens; abertura "eclipse" com o logo sendo escrito | H1 "Do site à IA, com segurança em cada camada." e 3 atalhos | Aprovado no storyboard |
| 1 · Site (nuvem) | Balão de sondagem levando um celular com o site vivo | Lista de tipos de site (no celular, em grade); sem WebGL, card com abas e o site vivo no navegador | Decidido em 01/12/2026, no novo padrão |
| 2 · Cibersegurança (atmosfera) | 3 camadas de defesa e ameaças simuladas | Painel com as camadas e a linha "ataque parado na…" | v38; ainda não revisado no novo padrão |
| 3 · Agente de IA (órbita) | Um satélite e um feixe até "SUA OPERAÇÃO" | 4 capacidades clicáveis e conversa de demonstração | v42, no novo padrão |
| 4 · Começar (noite) | Nascer do sol visto da órbita: as etapas são as fases do amanhecer | 4 etapas e painel "Seu projeto" com o botão de diagnóstico | Decidido em 01/12/2026, no novo padrão |

### Regras já decididas

- **Nenhum dado do visitante na tela.** Nada de aparelho, tela, idioma, cidade ou tempo de visita. A página só reage ao que o visitante escolhe; a personalização silenciosa é permitida.
- **Visual a serviço da função.** Cada cena tem uma ideia visual que mostra o que o serviço faz: nem básica, nem poluída.
- **Viagem só de ida** (nuvem → atmosfera → órbita → noite), sem voltar às nuvens.
- **Cores neutras nos efeitos.** O verde da marca fica só em botões e status.
- **Design system mantido.** Muda a forma de apresentar, não os tokens.
- **Demonstrações honestas.** Tudo o que é demonstração leva o rótulo "simulação".

## 2. Fase A: fechar o protótipo

### A1. Validar os textos
Todos os textos abaixo são provisórios e precisam passar pelo time comercial e de marketing.
- **Site:** os 4 tipos de site e as 3 entregas de cada um.
- **Cibersegurança:** as descrições das camadas e a lista de ameaças.
- **Agente:** as 4 capacidades e as 4 conversas, incluindo exemplos como "segunda via do boleto" e "relatório de vendas".
- **Começar:** os itens de "Seu projeto" por escolha, as notas de cada etapa e os status ("Prioridade", "No ar").
- **Títulos:** confirmar os H2 das cinco estações.

### A2. Revisar Site e Cibersegurança no novo padrão
Aplicar a mesma régua do Agente e do Começar: lista ou abas do que se entrega, um exemplo concreto e um único elemento animado.
- **Site:** decidido em 01/12/2026, entre dois protótipos (balão com celular e avião em cruzeiro): "seu site, no ar" ao pé da letra. Um balão de sondagem de látex sobe pelo mar de nuvens e leva, sob o paraquedas, um celular cuja tela é o site do tipo em foco, vivo (`screen.js`): a página carrega em etapas, rola até o botão principal, recebe um toque e mostra a resposta ("simulação" na barra de endereço). O celular pendura como pêndulo e gira na linha; a rolagem o faz balançar. Com o balão não há card nem linha-guia (desde 02/12/2026 também no celular); sem WebGL ou com movimento reduzido fica o card, com o mesmo site vivo no lugar dos blocos cinza (parado, com movimento reduzido). A proporção do balão é uma licença (um real teria ~40 vezes a altura do celular): o vento o leva para trás e para a direita, para caber inteiro abaixo do menu. Falta validar os textos e as empresas de exemplo das páginas (A1) e conferir os domínios, que podem existir de verdade.
- **Cibersegurança:** decidido em 30/11/2026, entre dois protótipos (bólido e tempestade com raios): um ataque por vez, como um bólido real em câmera lenta, parado na altitude da camada em foco (Prevenção: explode no alto e ilumina o mar de nuvens; Detecção: fragmenta e cada pedaço é seguido; Resposta: explode logo acima das nuvens). Sem linhas desenhadas para as camadas. Falta decidir se o "clique no céu" fica, por coerência com o Agente, onde o clique foi removido.
- **Começar:** decidido em 01/12/2026, entre dois protótipos (nascer do sol e lançamento de foguete visto da órbita). As quatro etapas são as fases de um nascer do sol orbital, calculado no shader do palco pela mesma física da atmosfera (luz rasante, avermelhada pelo caminho longo no ar baixo): 01 Diagnóstico, noite com a linha verde do airglow (~95 km); 02 Mapeamento, a primeira luz, um fio azul na borda; 03 Implementação, a faixa laranja e vermelha e as nuvens aquecendo; 04 Operação contínua, o sol sai da borda, achatado pela refração, e o dia avança. Ao voltar da 04 para a 01 o sol se põe ("o ciclo recomeça"). Saem a linha pontilhada, os marcadores e o rótulo da borda. O verde do airglow e o laranja do amanhecer são cores da natureza, como o laranja do bólido. Pendências: no celular o card cobre boa parte da borda e do sol; com movimento reduzido o palco WebGL fica desligado e a estação mostra a imagem estática (`sb/end_*.jpg`), sem o amanhecer.

### A3. Entrada
- **Atalhos do hero:** os 3 atalhos ainda dizem "na nuvem · 11 km" etc. Confirmar se continuam assim ou se passam a usar os verbos das frentes.
- **Abertura:** no protótipo toca a cada carga. Em produção deve tocar uma vez por sessão.

### A4. Passagens entre estações
- **Encaixe da rolagem:** só foi testado em teste automatizado local. Validar no Play real (mouse, trackpad, toque) e ajustar o tempo de 180 ms e a duração das passagens.
- **Estações curtas demais:** conferir se alguma permanência curta faz o visitante "pular" uma estação.

### A5. Telas intermediárias e celular
- **900–1180 px (tablet deitado):** coluna esquerda apertada, descrições da lista escondidas e o satélite do agente fica rente ao planeta.
- **Celular e tablet em pé (< 900 px) e celular deitado:** decidido em 02/12/2026 que os objetos 3D também rodam fora da tela larga. Com WebGL e movimento completo, o balão (Site), o satélite (Agente, centrado no monitor para o terminal ser lido) e a Cúpula (Começar) ocupam o lugar do card: em pé, o texto e as abas ficam em cima e o objeto embaixo; deitado, o texto à esquerda e o objeto à direita (`engine.js`: `box3D`, `sitePlace`, `satPlace3`, `cupPlace`). Sem WebGL ou com movimento reduzido os cards continuam. Os meteoros da Segurança nascem na largura toda da tela (antes caíam fora dela, à direita). Conferido só em emulação (375×812, 360×640, 768×1024, 812×375, 667×375); **falta testar em aparelhos reais**, principalmente memória e fluidez em celulares mais fracos (até quatro contextos WebGL vivos e o modelo do satélite de 4 MB).
- **Resoluções de referência para testar sempre:** 1440×900, 1366×768, 1280×720, 1316×560 (notebook com o canvas aberto), 1024×768 e 390×844.

### A6. Acessibilidade
- **Listas e abas:** navegação por setas (padrão de tablist), com foco visível em todas.
- **Leitores de tela:** as conversas e os status mudam sozinhos. Garantir que nada seja anunciado em excesso, e que o giro automático pause ao receber foco e quando o visitante interage.
- **Reduzir movimento:** já mostra o estado final estático. Revisar estação por estação.
- **Contraste:** checar textos sobre o planeta (etiquetas, lista perto da borda).

### A7. Desempenho
- **Níveis de qualidade (feito em 10/12/2026, `quality.js`):** um nível único governa o palco, os objetos 3D, o parallax e os efeitos 2D. **Os objetos 3D nunca são trocados por cards**: eles só perdem qualidade (os cards ficam apenas para quando o 3D não pode ser montado, por erro ou sem WebGL, e para "reduzir movimento"). O nível é escolhido pelo nome da GPU e pela máquina (núcleos, memória). `high`: GPU dedicada ou Apple. `mid`: GPU integrada; 3D em 1×, até 60 FPS, sem sombras no satélite, telas vivas a 20/s. `low`: integrada fraca; 3D em 0,75× sem antialiasing, 30 FPS, telas a 60% da resolução e 12/s. `min` (extremo, ou GPU emulada na CPU): 3D em 0,5× a 24 FPS, telas na metade da resolução e 8/s, palco a 15 FPS parado, sem parallax. Com o visitante rolando ou mexendo o ponteiro, o motor mede o FPS e desce sozinho: primeiro a densidade do 3D (até 0,5×), depois a resolução do palco, depois o nível. O nível mais baixo é lembrado por 14 dias. Para testar: `?q=high|mid|low|min` e `?perf` (mostra o nível, a densidade e o FPS); em desenvolvimento, `window.__journey.applyQ('low')`.
- **Falta:** validar os limites (28 ms de média, 20% de quadros acima de 40 ms) em notebooks reais sem placa de vídeo; reduzir a malha do satélite (189 mil triângulos, 4 MB), que ainda é o objeto mais caro no `mid`.
- **Medir em notebook fraco:** WebGL em qualidade adaptativa mais o canvas 2D das cenas; consumo de bateria.
- **Fora da tela:** pausar o canvas 2D quando a estação não estiver visível (o WebGL já pausa com a aba oculta).
- **Imagem de reserva:** sem WebGL usa as imagens estáticas `sb/*.jpg`. Elas mostram só o fundo; confirmar se basta.

### A8. Limpeza do canvas
- **Storyboard desatualizado:** os boards SB2 a SB5 mostram versões antigas. Atualizar ou arquivar.
- **Boards antigos:** arquivar Main v31, Portal e Céu aberto, ou marcar como histórico.

## 3. Fase B: decisões de produto e conteúdo

1. **Home e páginas internas.** A viagem substitui a home atual. Falta decidir como ficam as rotas existentes (`/ia`, `/cybersecurity`, `/desenvolvimento`, `/infraestrutura`, produtos, `/pacotes`, `/revendas`, `/blog`, `/sobre-nos`, `/contato`): o mesmo céu como fundo fixo, uma versão estática do estilo ou o layout atual.
2. **Frentes "menores".** Infraestrutura, revendas e pacotes hoje aparecem só nos chips "Também…". Decidir se ganham um destino claro (links para as páginas) e onde.
3. **Destinos reais dos botões.** "Agendar diagnóstico gratuito" (agenda ou formulário?), "Falar com uma pessoa" (WhatsApp ou contato?), "Sobre". Hoje estão com `href="#"`.
4. **Agente de verdade?** A demonstração segue um roteiro. Decidir se em produção o botão leva a um agente real (WhatsApp ou chat) ou continua só demonstração.
5. **Prova social.** O roadmap (`ARCSEC-evolucao-site.md`) aponta essa falta. Decidir onde entram clientes ou depoimentos sem poluir as estações; talvez entre o Agente e o Começar, ou no rodapé.
6. **Foto do hero.** É CC BY 4.0 (4300streetcar) e exige crédito visível. Manter o crédito ou trocar por foto licenciada antes de publicar.
   As fotos da NASA usadas nas estações entram na mesma linha de créditos (a NASA pede o crédito e proíbe sugerir endosso):
   - **Balão, paraquedas e celular da estação Site** (`site3d.js`) e as "fotos" das páginas simuladas (`screen.js`): feitos em código, sem imagem nem modelo de terceiros; não pedem crédito.
   - **Satélite 3D** (`public/journey/ssl1300-q.glb`): modelo "Space Systems Loral (SSL-1300)" do acervo NASA 3D Resources (github.com/nasa/NASA-3D-Resources), convertido aqui sem a compressão Draco e com a geometria quantizada (KHR_mesh_quantization), para o three.js ler sem decodificador. Pesa 4,0 MB e só carrega em tela larga, quando o satélite aparece; dá para reduzir com uma simplificação de malha.
   - **Satélite 2D, reserva** (`public/journey/sentinel6.webp`): Sentinel-6 Michael Freilich, ilustração NASA/JPL-Caltech, imagem PIA24107, usada sem WebGL ou com movimento reduzido. Crédito "NASA/JPL-Caltech"; a política de imagens do JPL permite o uso com crédito, sem sugerir endosso.
   - **Painel do agente no satélite** (`sat3d.js`, e em CSS na reserva 2D): feito em código (manta térmica, carcaça, moldura, display, LEDs e plaqueta), sem imagem de terceiros; não pede crédito. Substituiu o terminal DEC VT100 (foto de Jason Scott, CC BY 2.0), removido em 01/12/2026 por destoar do satélite de perto; o crédito dessa foto deixa de ser necessário.
   - **Rastro dos ataques** (`public/journey/perseid.webp`): Perseida de 11/08/2021 em Spruce Knob, NASA/Bill Ingalls, imagem NHQ202108110001.
7. **Telefone divergente.** O README diz (62) 99540-9803 e o rodapé diz (62) 99126-3197. Definir o correto.

## 4. Fase C: levar para produção (Next 16 + React 19)

### C1. Arquitetura
- **Componentes:** um componente cliente `CamadasJourney` com as estações como componentes filhos.
- **Motor:** linha do tempo, geometria, shader e encaixe em módulos separados (`lib/journey/*`).
- **Conteúdo:** seguir o padrão data-driven do projeto, com os conteúdos das estações (tipos de site, camadas, habilidades do agente, etapas) em `src/data/`.
- **Reaproveitar do protótipo:** o shader (`stage.glsl`), as texturas, a tabela de tufos e as regras de posicionamento dos painéis.

### C2. Conteúdo no HTML e SEO
- **Conteúdo legível sem JavaScript:** H1, H2, listas e textos dos painéis no HTML inicial (SSR). A animação é camada extra.
- **Arquivos de busca e IA:** atualizar `sitemap.ts`, `public/llms.txt` e `ai-site-map.json`.
- **Metadados:** revisar title, description e Open Graph com o novo posicionamento ("Do site à IA, com segurança em cada camada").

### C3. Assets e carregamento
- **Pasta:** texturas (deck, puff, m1, m2, tufts, sky) e imagens de reserva em `public/journey/`, em webp ou avif.
- **Carregamento do WebGL:** só depois da primeira pintura, com a imagem de reserva no lugar enquanto carrega. Medir LCP, com e sem a abertura.
- **Fonte:** Poppins via `next/font`, não pelo link do Google Fonts.

### C4. Segurança (CSP)
O protótipo carrega texturas via `fetch` e `URL.createObjectURL`. Ajustar `middleware.ts` e `next.config.ts` (`img-src` com `blob:`) ou carregar as texturas direto por URL. Registrar no `SECURITY_HARDENING.md`.

### C5. Medição e privacidade
- **Eventos GA4 (com consentimento):** estação vista, aba ou etapa escolhida, ataque simulado, clique nos botões de diagnóstico.
- **Escolhas do visitante:** ficam só no navegador (`sessionStorage`) e servem só para personalizar. Avaliar se a política de privacidade deve citar isso.
- **Indicador principal:** taxa de cliques em "Agendar diagnóstico", comparada com a home atual.

### C6. Testes e lançamento
- **Testes visuais:** Playwright nas resoluções de referência (A5), com modo de teste que congela a animação.
- **Desempenho:** Lighthouse com foco em LCP, CLS e TBT.
- **Lançamento:** rota de preview (ex.: `/novo`) ou feature flag; publicar para todos depois de validar números e feedback.

## 5. Riscos e pontos de atenção

- **Fontes do protótipo em pasta temporária.** Os arquivos estão no scratchpad desta sessão (`tools/v2_tpl.html`, `v2.css`, `v2_script.js`, `stage.glsl`, `build_v2.py`), que pode ser apagado. **Copiar para o repositório** (ex.: `prototipo/camadas/`) antes de qualquer outra etapa.
- **Navegadores sem WebGL ou com GPU fraca:** o site precisa ficar bom só com a imagem de reserva.
- **Conteúdo animado demais:** a régua do "visual a serviço da função" vale também para as próximas páginas.
- **Demonstrações confundidas com dados reais:** manter o rótulo "simulação" e não usar números de desempenho sem fonte.

## 6. Ordem sugerida

1. Copiar as fontes do protótipo para o repositório (risco de perda).
2. Fase A1 a A3: textos, revisão de Site e Cibersegurança, e entrada. Publicar e validar.
3. Fase B: decisões de produto e conteúdo (pode correr em paralelo com o passo 2).
4. Fase A4 a A8: passagens, telas, acessibilidade, desempenho e limpeza.
5. Fase C: implementação no Next, preview, medição e lançamento.
