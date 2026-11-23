# novo-site

Site reestruturado da ARCSEC Tecnologia, versão 2026. A home é a jornada **"Camadas"**: a página rola por cinco estações, de cima das nuvens até o lado noturno do planeta.

| Estação | Onde | O que mostra |
|---|---|---|
| 0 · Entrada | Atmosfera, mar de nuvens | Abertura com o logo, H1 e atalhos para as três frentes |
| 1 · Site | Nuvem | Tipos de site com prévia montando no navegador |
| 2 · Cibersegurança | Atmosfera | Defesa em três camadas, com ataques simulados |
| 3 · Agente de IA | Órbita | Quatro capacidades e uma conversa de demonstração; o feixe do satélite mostra o agente agindo na operação |
| 4 · Começar | Noite | As quatro etapas e o painel "Seu projeto"; a borda do planeta é a barra de progresso |

O plano do que ainda falta está em [docs/ARCSEC-redesign-camadas-plano.md](docs/ARCSEC-redesign-camadas-plano.md).

## Como rodar

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

Requer Node 20 ou superior.

### Links diretos para as estações

`/#site`, `/#seguranca`, `/#agente` e `/#comecar` abrem direto na estação, sem a abertura. O menu também atualiza o endereço.

## Estrutura

```
src/app/layout.tsx                    fonte Poppins (next/font), metadados e decisão da abertura antes da hidratação
src/app/page.tsx                      home = <Journey />
src/components/journey/Journey.tsx    componente cliente: monta o motor e entrega os elementos a ele
src/components/journey/JourneyMarkup.tsx  marcação e textos de todas as estações
src/components/journey/engine.js      motor: linha do tempo da rolagem, encaixe, palco WebGL, cenas em canvas 2D,
                                      painéis ancorados, abertura e personalização
src/components/journey/shader.js      shader do palco (nuvens, atmosfera, órbita, noite)
src/components/journey/tables.js      atlas e posições dos tufos de nuvem
src/components/journey/journey.css    estilos da jornada (inclui os satélites 3D em CSS)
public/journey/                       texturas do palco e imagens de reserva (sb/*_d.jpg e *_n.jpg)
```

O motor é imperativo de propósito: cada quadro move câmera, painéis, linhas-guia e efeitos sem re-render do React. O React só cuida da marcação e de cinco valores: altura da trilha, altura da tela, imagens de reserva e opacidades do palco.

## Regras do projeto

- **Nada sobre o visitante aparece na tela** (aparelho, cidade, tempo de visita etc.). A página só reage ao que ele escolhe: tipo de site, camada de defesa, capacidade do agente, etapa. Essas escolhas ficam só no navegador (`sessionStorage`) e personalizam em silêncio o painel do agente e o fechamento.
- **Visual a serviço da função.** Uma ideia visual por cena, mostrando o que o serviço faz.
- **Cores neutras nos efeitos.** O verde `#00D67A` fica só em botões e status.
- **Demonstrações são rotuladas como "simulação"**, sem números de desempenho sem fonte.

## Acessibilidade e reserva

- **Reduzir movimento:** sem abertura nem WebGL. As cenas ficam paradas no estado final.
- **Sem WebGL:** o palco usa as imagens estáticas `public/journey/sb/` e troca de uma para outra entre as estações.
- **Abertura:** toca uma vez por sessão e não aparece sem JavaScript.

## Créditos

A foto das nuvens é de 4300streetcar / Wikimedia Commons, licença CC BY 4.0 (editada e animada). A licença exige o crédito visível, que fica no hero. Para usar sem crédito, é preciso trocar por uma foto licenciada (ver o plano, Fase B).

## Pendências conhecidas

Detalhes no plano (Fases A a C):
- os destinos reais dos botões ainda são `#`;
- os textos ainda são provisórios;
- falta revisar Site e Cibersegurança no novo padrão;
- faltam ajustes de tablet e celular;
- falta medição com GA4, com consentimento;
- falta testar em notebooks fracos.
