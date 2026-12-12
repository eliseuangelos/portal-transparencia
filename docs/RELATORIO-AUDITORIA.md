# Relatório de auditoria e implementação

**Produto:** Portal da Transparência Solidária — Casa da Mãe do Eliseu
**Marca:** EXECUTIVE DIGITAL · **Criador:** Eliseu Fernandes Laurindo
**Versão entregue:** 2.0.0 · **Data:** 09/12/2026

---

## 1. Diagnóstico inicial

O projeto original era uma página única (`index.html`, ~58 KB) com dados em CSV e hospedagem no GitHub Pages. A lógica de negócio estava correta nos casos comuns, mas a auditoria encontrou falhas que afetam a credibilidade de um portal de prestação de contas. Os itens marcados com ✔ foram **reproduzidos em teste**; os demais foram identificados pela leitura do código.

| Gravidade | Achado |
| --- | --- |
| Crítica ✔ | **Despesa com apóstrofo desaparecia.** O leitor de CSV tratava `'` como aspas; uma despesa como "Caixa d'água 1000 L" (R$ 450,00) sumia da lista e dos totais, sem aviso. |
| Crítica ✔ | **Status desconhecido contava como pago.** Tudo que não fosse "pendente" (por exemplo, "A pagar") entrava em "Despesas pagas", reduzindo o saldo. |
| Crítica ✔ | **HTML nas planilhas era executado na página (XSS).** Descrição, categoria, observação e comprovante eram inseridos sem escape. |
| Crítica | **Falha de carregamento aparecia como sucesso.** Os erros de `fetch` eram engolidos e a página exibia "Dados sincronizados com sucesso!". |
| Alta ✔ | **Três dependências externas em tempo de execução** (Tailwind Play CDN sem versão fixa, Font Awesome e Google Fonts). Com o CDN do Tailwind inacessível, a página perdia todo o visual e gerava `tailwind is not defined`. A documentação do Tailwind indica o Play CDN apenas para desenvolvimento. |
| Alta | Sem rótulos nos campos de busca e filtro (só *placeholder*), sem link de pular, sem alternativa em texto para os gráficos, sem aviso de mudanças para leitores de tela e sem tratamento de movimento reduzido. |
| Alta | 11 manipuladores de evento inline (`onclick` etc.), que impedem uma Política de Segurança de Conteúdo restritiva. |
| Alta | Texto afirmava "em conformidade com as diretrizes de privacidade e proteção de dados" e "código aberto", sem verificação e sem arquivo de licença no repositório. |
| Média | Sem descrição, Open Graph, favicon, `theme-color` ou canonical; sem tema escuro; gráfico de rosca com fundo branco fixo; `ctx.roundRect` sem alternativa. |
| Média | Exportação CSV com vírgula e sem BOM (o Excel em português abre em uma só coluna e com acentos corrompidos). |
| Média | Doação ou despesa sem data recebia a data e a hora atuais; formas de pagamento diferentes de DINHEIRO eram rotuladas como PIX. |
| Média | Texto técnico exposto ao doador ("Fonte de Dados Atual: GitHub CSV (`dados/`)"), média rotulada "Por apoiador" (é por doação) e aviso de sincronização permanente. |
| Média | Comprovantes apontavam para a página do GitHub (`/tree/main/…`) e não para o arquivo; subpastas geravam links quebrados. |
| Baixa | Meta de R$ 50.000 e três classes de estilo sem uso; percentuais com ponto decimal; nome do produto diferente no site e no README; README sem instruções de atualização, execução e publicação; sem histórico de versões. |

## 2. Identidade visual

- **Paleta oficial** centralizada em variáveis CSS: Executive Navy (base: cartão Pix, rodapé, marca), Digital Blue (ações, links, botão "Contribuir"), Executive Teal (receitas, destaques, botão de WhatsApp) e Electric Cyan (usado com moderação: anel de foco sobre fundo escuro, detalhes do cartão Pix, marca). Fundos, superfícies e bordas seguem os valores oficiais dos modos claro e escuro.
- **Tipografia:** Inter na interface; IBM Plex Mono em valores, datas, percentuais e na chave Pix. Fontes hospedadas no projeto, com alternativas de sistema.
- **Componentes padronizados:** cabeçalho, menu, botões, campos, selos, cartões, tabelas, linha do tempo, perguntas frequentes, alertas, estados vazios e rodapé.
- **Assinatura institucional** no rodapé e na ficha técnica: "EXECUTIVE DIGITAL — Tecnologia prática. Experiências digitais com propósito." O logotipo é uma assinatura tipográfica provisória (nome em caixa alta com um quadrado ciano); deve ser trocado pelo logotipo oficial quando houver o arquivo.
- **Personalidade preservada:** o título "Casa da Mãe do Eliseu", o texto de apresentação e o agradecimento do autor foram mantidos; o resumo financeiro virou uma faixa de "extrato" com números em fonte monoespaçada.
- **Ajustes de acessibilidade na paleta** (documentados): para texto pequeno sobre fundo teal claro, usa-se `#0B6B62` (o `#0D7C72` ficava em 4,44:1); no tema escuro, azul e teal clareados para texto. Os valores oficiais seguem em uso nos botões, ícones, bordas e gráficos.

## 3. Arquitetura

| Antes | Depois |
| --- | --- |
| 1 arquivo com HTML, estilos e script | `index.html` + `assets/css/portal.css` (design system) + `assets/js/portal.js` (lógica) + `assets/js/theme-init.js` |
| Tailwind, Font Awesome e Google Fonts por CDN | Nenhuma dependência de terceiros: fontes (`assets/fonts`), ícones (`assets/icons.svg`) e estilos locais |
| Manipuladores inline | Eventos registrados no script; CSP estrita (`default-src 'self'`) |
| Funções misturadas ao desenho da página | Funções puras (CSV, valores, datas, totais, exportação) separadas e testadas |
| Sem testes | `tests/portal.test.js` (Node, sem dependências) |

A tecnologia principal foi mantida (HTML, CSS e JavaScript puros, dados em CSV) e **a API pública do `PortalApp` foi preservada** (`init`, `loadCSVData`, `renderDonations`, `renderExpenses`, `renderPhases`, `exportDonationsCSV`, `exportExpensesCSV`, `hideAlert`). Nenhum framework ou biblioteca foi introduzido.

## 4. Experiência do usuário

- Primeira tela com título, data de atualização e o cartão **Contribua com Pix** (chave, favorecido, instituição, botão de copiar, aviso para conferir o nome no aplicativo do banco e botão de WhatsApp).
- Linguagem para o doador: sem jargão técnico; perguntas frequentes; seção "Sobre o portal" com privacidade, acessibilidade e ficha técnica.
- No celular, as linhas das tabelas viram cartões compactos; filtros lado a lado; menu recolhível.
- Listas de 10 em 10 com "Mostrar mais"; busca sem acento; contadores anunciados para leitores de tela; a impressão expande todas as linhas.
- Estados explícitos de carregamento, vazio, erro total e erro parcial, com "Tentar novamente".
- Tema claro e escuro (segue o sistema; a escolha manual fica salva no navegador).

## 5. Responsividade

Testada no Chromium em **320×640, 360×740, 390×844, 640×800 (equivalente a zoom de 200% em 1280 px), 740×360 (celular deitado), 768×1024, 1024×768 e 1440×900**, nos temas claro e escuro (16 combinações): **nenhuma rolagem horizontal, nenhuma sobreposição e nenhum erro de console**. A auditoria encontrou e corrigiu dois problemas: estouro de 5 px a 320 px (botão do WhatsApp que não quebrava linha) e corte da coluna "Observações" a 768 px. No celular, todos os 35 elementos interativos têm 44 px ou mais. A única exceção, a partir de 768 px, é o link do comprovante (36 px, acima do mínimo de 24 px do WCAG 2.2 AA).

## 6. Funcionalidades

**Preservadas** (mesmos cálculos; os totais das planilhas publicadas são idênticos aos da versão 1): resumo financeiro, gráficos, busca, filtros e ordenação de doações, busca e filtros de despesas, busca de etapas, comprovantes, exportação CSV, botão "Atualizar dados", data de atualização e agradecimento.

**Corrigidas:** apóstrofo no CSV; status desconhecido; HTML injetado; falha de carregamento exibida como sucesso; forma de pagamento rotulada como PIX; doação ou despesa sem data; "Por apoiador"; `roundRect`; fundo do gráfico de rosca; links de comprovante; exportação para Excel em português.

**Aprimoradas:** leitura de CSV por nome de coluna e com aspas, filtros que incluem categorias novas automaticamente, "Mostrar mais", tema escuro, cópia da chave Pix, estados de erro, impressão.

## 7. Informações institucionais

Adicionadas ou atualizadas: nome oficial; categoria; versão (2.0.0, estabelecida e documentada) e data; criador; assinatura da marca; descrição e objetivo; instruções de uso; compatibilidade e limitações; tecnologias; funcionamento (on-line, sem modo offline); armazenamento e privacidade; créditos de terceiros e licenças (Inter e IBM Plex Mono: SIL OFL 1.1; Font Awesome Free: CC BY 4.0); link do repositório; contato por WhatsApp; README, CHANGELOG e documentos de privacidade e acessibilidade.

**Não inventado:** não há e-mail, telefone adicional, site institucional da Executive Digital nem licença do código (consta "ainda não definida"). As afirmações de "conformidade" e de "código aberto" foram removidas por não terem sido verificadas.

## 8. Segurança e acessibilidade

**Segurança:** todo texto das planilhas é escapado; links de comprovante validados (só caminhos da pasta ou `https://`) com `rel="noopener noreferrer"`; exportação CSV protegida contra injeção de fórmulas; CSP restringindo scripts, estilos, imagens, fontes e conexões ao próprio site; zero dependências de terceiros; nenhum dado sensível guardado no navegador (apenas a escolha de tema).
*Ponto de atenção:* o GitHub Pages não permite cabeçalhos HTTP próprios; por isso a CSP vai em `<meta>`, que não suporta `frame-ancestors` (o site poderia ser incorporado em outra página).

**Acessibilidade** (referência WCAG 2.2 AA; **não é declaração de conformidade**): HTML semântico, link de pular, foco visível, rótulos em todos os campos, tabelas com papéis ARIA preservados no celular, gráficos com descrição em texto e legendas, região `aria-live`, `prefers-reduced-motion`, `forced-colors`, contrastes calculados nos dois temas. Detalhes em [ACESSIBILIDADE.md](ACESSIBILIDADE.md).

## 9. Testes

**Executados** (ambiente de teste com Chromium e Node 22; os scripts de navegador não fazem parte do repositório):

| Teste | Resultado |
| --- | --- |
| Testes unitários (`node --test tests/portal.test.js`) | 12 de 12 aprovados, incluindo regressão dos totais da versão 1 e os bugs da auditoria |
| Navegação e funcionalidades no navegador: busca (inclusive sem acento), filtros, ordenações, "Mostrar mais", expansão na impressão, exportação CSV (conteúdo conferido), cópia da chave Pix (conteúdo da área de transferência conferido), tema com persistência após recarregar, "Atualizar dados", menu do celular (abrir, `Esc`, clicar em link), primeiro `Tab`, links de WhatsApp e do comprovante | Todos aprovados |
| Estados de erro (todas as planilhas bloqueadas; só `fases.csv` bloqueada) | Alerta correto; dados parciais continuam visíveis |
| Sonda com dados hostis (apóstrofo, "A pagar", HTML injetado) | 3 linhas exibidas, pagas R$ 451,00, pendentes R$ 100,00, **nenhum script executado** |
| 8 larguras × 2 temas: rolagem horizontal, erros de console, violações da CSP, tema inicial | Sem ocorrências |
| axe-core 4.14.1 (WCAG 2.0/2.1/2.2 A e AA e boas práticas), 1280 e 390 px, claro e escuro | 0 violações, 55 regras aprovadas em cada configuração. Itens de contraste que o axe não calcula (fundos translúcidos do cartão Pix) conferidos por cálculo: mínimo de 8,1:1 |
| Rede: carga da página | 12 requisições, todas ao próprio domínio, nenhuma falha; 207 KB sem compressão |
| Integridade: `dados/` e `comprovantes/` | Idênticos ao original (mesmo hash do PDF) |

**Não executados (pendentes de verificação):** Firefox e Safari; aparelhos físicos; leitores de tela (NVDA, VoiceOver, TalkBack); Lighthouse; publicação real no GitHub Pages; Pix real de teste; pré-visualização do link no WhatsApp.

## 10. Arquivos modificados

**Criados:** `assets/css/portal.css`, `assets/js/portal.js`, `assets/js/theme-init.js`, `assets/icons.svg`, `assets/fonts/*` (4 fontes e 2 licenças), `assets/LICENSE-FontAwesome.txt`, `assets/img/*` (favicon SVG e PNG, ícones 180/192/512, imagem de compartilhamento), `site.webmanifest`, `sitemap.xml`, `CHANGELOG.md`, `docs/PRIVACIDADE.md`, `docs/ACESSIBILIDADE.md`, `docs/RELATORIO-AUDITORIA.md`, `tests/portal.test.js`.

**Reescritos:** `index.html` (substituído pela nova estrutura; a versão 1 permanece no histórico do Git) e `README.md` (conteúdo original de objetivos e agradecimento preservado).

**Sem alteração:** `dados/*` e `comprovantes/C-0001.pdf`.

**Removidos:** nenhum arquivo do repositório. Saíram as três dependências de CDN, as classes de estilo sem uso e a configuração de meta de R$ 50.000, que existia no código mas nunca era exibida.

## 11. Pendências e recomendações

1. **Despesa de exemplo:** `despesas.csv` contém "Exemplo" (R$ 0,01) e o comprovante `C-0001.pdf` está identificado como exemplo. Foram mantidos para não alterar seus dados; remova quando lançar a primeira despesa real.
2. **Teste do Pix:** faça uma transferência de teste de outra conta para confirmar que aparecem "Eliseu Fernandes Laurindo" e "Caixa Econômica Federal". O botão copia só os dígitos `47984951813`; se algum aplicativo exigir o formato internacional, a alternativa é `+5547984951813`.
3. **QR Code e Pix "copia e cola":** não foram incluídos porque o padrão exige a cidade do recebedor, informação que não consta no projeto. Posso adicioná-los quando você informar a cidade.
4. **Licença do código:** escolha uma (por exemplo, MIT) ou mantenha "todos os direitos reservados" e remova qualquer menção a "código aberto".
5. **Logotipo oficial e site da Executive Digital:** substituir a assinatura tipográfica provisória e, se desejado, incluir o link institucional.
6. **Meta de arrecadação:** se existir uma meta oficial, é possível exibi-la com barra de progresso.
7. **Verificações em Firefox, Safari, aparelhos reais e leitores de tela** (ver seção 9).
8. **Observações das doações são públicas:** não inclua dados pessoais de doadores.
9. **SEO:** `robots.txt` não se aplica a um site de projeto do GitHub Pages (precisa estar na raiz do domínio `eliseuangelos.github.io`). O `sitemap.xml` está incluído e pode ser enviado ao Google Search Console.
10. **Créditos de IA:** a ficha técnica menciona o Gemini (versão 1, como no original) e o Claude (versão 2); ajuste se preferir outra redação.
