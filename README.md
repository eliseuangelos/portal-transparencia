# Portal da Transparência Solidária

**Casa da Mãe do Eliseu** — prestação de contas aberta da reconstrução da casa da minha mãe.

- **Site:** https://eliseuangelos.github.io/portal-transparencia/
- **Código-fonte:** https://github.com/eliseuangelos/portal-transparencia
- **Versão:** 2.0.0, de 09/12/2026 (veja o [CHANGELOG](CHANGELOG.md))
- **Criador:** Eliseu Fernandes Laurindo
- **Marca:** EXECUTIVE DIGITAL — *Tecnologia prática. Experiências digitais com propósito.*
- **Contato:** WhatsApp (47) 98495-1813 — https://wa.me/5547984951813

## Sobre o projeto

O Portal da Transparência Solidária é um projeto criado para divulgar e acompanhar as doações recebidas e as despesas realizadas durante a campanha de arrecadação destinada à reconstrução da casa da minha mãe.

O objetivo é proporcionar transparência, responsabilidade e confiança, permitindo que familiares, amigos e colaboradores acompanhem a utilização dos recursos arrecadados.

## Objetivos

- Registrar e divulgar as doações recebidas.
- Identificar a forma de contribuição: PIX ou dinheiro.
- Exibir a data e a hora de cada doação.
- Calcular a participação percentual de cada contribuição no total arrecadado.
- Registrar as despesas da reconstrução.
- Comparar o total arrecadado com os gastos realizados.
- Apresentar o saldo financeiro disponível.

## Funcionalidades

- Resumo financeiro: total arrecadado, despesas pagas, saldo, valores a pagar e doação média.
- Gráficos de arrecadado × despesas e de formas de doação, com legenda em texto.
- Lista de doações com busca, filtro por forma de pagamento, ordenação e participação no total.
- Lista de despesas com busca, filtros por categoria e situação e link para o comprovante.
- Linha do tempo das etapas da obra, com busca.
- Exportação das doações e das despesas em CSV (abre no Excel, Google Planilhas e LibreOffice).
- Cartão **Contribua com Pix** com botão de copiar a chave e botão de **WhatsApp** para dúvidas.
- Perguntas frequentes, informações de privacidade, acessibilidade e ficha técnica.
- Tema claro e escuro, layout responsivo (celular, tablet e computador) e versão para impressão.

## Como contribuir

- **Pix (chave celular):** (47) 98495-1813
- **Favorecido:** Eliseu Fernandes Laurindo
- **Instituição:** Caixa Econômica Federal
- **Dúvidas:** WhatsApp (47) 98495-1813

O botão "Copiar chave" copia os dígitos `47984951813`. Antes de confirmar, confira no aplicativo do banco se aparecem o nome e a instituição acima.

## Como atualizar os dados

Os números do portal vêm de planilhas na pasta `dados/`. Edite-as (Excel, Google Planilhas ou editor de texto), salve como **CSV UTF-8 com ponto e vírgula** (padrão do Excel em português) e publique. O portal recalcula tudo sozinho.

### `dados/doacoes.csv`

Colunas: `valor;forma_pagamento;data_hora;observacao`

| Coluna | Como preencher |
| --- | --- |
| `valor` | Número com ponto ou vírgula (`500.00` ou `500,00`). Linhas sem valor ou com valor zero são ignoradas. |
| `forma_pagamento` | `PIX` ou `DINHEIRO`. Vazio vale `PIX`. Outro texto aparece exatamente como escrito. |
| `data_hora` | `AAAA-MM-DDTHH:MM`, por exemplo `2026-12-01T09:48`. Sem data, a doação vai para o fim da lista. |
| `observacao` | Opcional e **público**. Não escreva nomes, telefones ou documentos de doadores. Se o texto tiver `;`, coloque-o entre aspas duplas. |

### `dados/despesas.csv`

Colunas: `descricao;categoria;valor;status;data_hora;comprovante`

| Coluna | Como preencher |
| --- | --- |
| `descricao` | Obrigatória. Pode ter apóstrofo (`Caixa d'água`). |
| `categoria` | `Materiais`, `Mão de Obra`, `Equipamentos`, `Serviços` ou `Outros`. Outros nomes também funcionam e viram opção no filtro. |
| `valor` | Igual ao das doações. |
| `status` | `Pago` ou `Pendente`. Vazio vale `Pago` (regra da versão 1). Qualquer outro texto é tratado como pendente, para nunca contar como paga uma despesa não confirmada. |
| `data_hora` | Igual ao das doações. |
| `comprovante` | Nome de um arquivo da pasta `comprovantes/` (por exemplo `C-0001.pdf`) ou um endereço `https://`. |

### `dados/fases.csv`

Colunas: `data;atividade;observacao` — a data pode ser `DD/MM/AAAA` ou `AAAA-MM-DD`.

### `dados/atualizado.txt`

Uma linha com a data da última atualização, por exemplo `01/12/2026`. É a data exibida no topo da página.

> Registros inválidos são ignorados e listados no console do navegador (F12) para facilitar a correção.

## Executar no computador

O portal lê as planilhas por HTTP, então **não funciona abrindo o `index.html` com duplo clique**. Use um servidor local:

```bash
python3 -m http.server 8000
# abra http://localhost:8000
```

## Publicar (GitHub Pages)

1. No repositório, abra **Settings → Pages**.
2. Em **Build and deployment**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Cada alteração enviada ao repositório atualiza o site em alguns minutos.

A página usa uma Política de Segurança de Conteúdo (`<meta http-equiv="Content-Security-Policy">` no `index.html`) que só permite arquivos do próprio site. Se um dia você adicionar um serviço externo (estatísticas, mapas, fontes), será preciso autorizá-lo ali.

## Testes

Exigem apenas o Node.js 18 ou superior (sem instalar nada):

```bash
node --test tests/portal.test.js
```

Os testes cobrem a leitura dos CSV, a conversão de valores, as datas, o status das despesas, a proteção contra HTML injetado, a exportação e a conferência dos totais das planilhas publicadas.

## Estrutura do projeto

```text
index.html               página única (HTML semântico, metadados e CSP)
site.webmanifest         nome e ícones para celulares
sitemap.xml              mapa do site
assets/
  css/portal.css         design system: tokens, componentes e responsividade
  js/portal.js           lógica: leitura dos CSV, cálculos, tabelas, gráficos, exportação
  js/theme-init.js       aplica o tema salvo antes da primeira pintura
  icons.svg              ícones (Font Awesome Free 6.5.1)
  fonts/                 Inter e IBM Plex Mono, com as licenças
  img/                   favicon, ícones e imagem de compartilhamento
dados/                   planilhas CSV e data de atualização
comprovantes/            PDFs das despesas
docs/                    privacidade, acessibilidade e relatório de auditoria
tests/                   testes automatizados
```

## Arquitetura e tecnologias

HTML, CSS e JavaScript puros, sem framework, sem etapa de build e **sem nenhuma dependência carregada de terceiros**: fontes, ícones, estilos e scripts são arquivos do próprio site.

- `portal.css` centraliza a identidade Executive Digital em variáveis CSS (cores, tipografia, espaçamento de 4 em 4 px, raios, sombras, camadas e movimento) e define os temas claro e escuro.
- `portal.js` separa as funções puras (leitura de CSV, valores, datas, totais, exportação), que são testadas, da parte que desenha a página.
- Todo texto vindo das planilhas é escapado antes de ir para a página.

| Papel | Cor |
| --- | --- |
| Executive Navy (base institucional) | `#101725` |
| Digital Blue (ações e links) | `#344FD1` |
| Executive Teal (destaques) | `#0D7C72` |
| Electric Cyan (detalhes tecnológicos) | `#00E5FF` |

Tipografia: **Inter** (interface) e **IBM Plex Mono** (valores, datas e dados).

## Compatibilidade e limitações

- Feito para as versões atuais de Chrome, Edge, Firefox e Safari, no computador e no celular. Os testes automatizados foram executados no Chromium; veja o [relatório](docs/RELATORIO-AUDITORIA.md) para o que ainda não foi verificado.
- Precisa de JavaScript e de conexão com a internet. Não há modo offline.
- Linhas de CSV com quebra de linha dentro de aspas são aceitas, mas o ideal é manter cada registro em uma linha.

## Privacidade e acessibilidade

- [Privacidade](docs/PRIVACIDADE.md): sem cookies, sem estatísticas de acesso e sem serviços de terceiros; a única informação guardada no navegador é a escolha do tema.
- [Acessibilidade](docs/ACESSIBILIDADE.md): referência WCAG 2.2 nível AA, com o que foi e o que não foi verificado.

## Créditos e licenças

- Criado por **Eliseu Fernandes Laurindo** — Executive Digital.
- Fontes **Inter** e **IBM Plex Mono**: SIL Open Font License 1.1 (`assets/fonts/LICENSE-*.txt`).
- Ícones **Font Awesome Free 6.5.1**: CC BY 4.0 (`assets/LICENSE-FontAwesome.txt`).
- Ferramentas de IA usadas no desenvolvimento: Gemini (versão 1) e Claude (versão 2).
- **Licença do código:** ainda não definida. Sem uma licença, o padrão legal é "todos os direitos reservados". Se quiser permitir o reaproveitamento, adicione um arquivo `LICENSE` (por exemplo, MIT).

## Agradecimento

A cada pessoa que contribui, nossa gratidão. Cada gesto de generosidade representa esperança e nos aproxima da reconstrução deste lar. Que Deus abençoe cada coração solidário e retribua todo ato de amor.

---

*Projeto solidário de prestação de contas para a reconstrução de um lar.*
