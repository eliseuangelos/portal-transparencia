# Histórico de alterações

Este projeto segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/) e o formato do [Keep a Changelog](https://keepachangelog.com/pt-BR/).

## [2.0.0] — 2026-12-09

Revisão completa de identidade, arquitetura, segurança, acessibilidade e documentação, integrando o portal à marca Executive Digital. Os cálculos e as funcionalidades da versão 1 foram preservados: os totais das planilhas publicadas continuam idênticos (R$ 3.055,00 arrecadados, R$ 0,01 em despesas pagas, saldo de R$ 3.054,99).

### Adicionado
- Identidade Executive Digital: paleta oficial, tipografia (Inter e IBM Plex Mono), design system com tokens em CSS e temas claro e escuro, com preferência salva no navegador.
- Cartão **Contribua com Pix** (chave celular, favorecido, instituição, botão de copiar e aviso para conferir o nome no aplicativo do banco).
- Botões de **WhatsApp** (47) 98495-1813, com mensagem inicial pronta, no cartão Pix, nas perguntas frequentes e no rodapé.
- Seções de perguntas frequentes, agradecimento, "Sobre o portal" (projeto, como usar, privacidade, acessibilidade e ficha técnica) e rodapé institucional.
- Botão "Mostrar mais" nas listas de doações e despesas (10 por vez); a impressão mostra todas as linhas.
- Estados de carregamento, vazio, erro total e erro parcial, com botão "Tentar novamente".
- Metadados de SEO e compartilhamento (título, descrição, canonical, Open Graph, imagem de compartilhamento), favicon, ícones para celular, manifest e sitemap.
- Política de Segurança de Conteúdo (CSP) que só permite arquivos do próprio site.
- Testes automatizados sem dependências (`node --test tests/portal.test.js`).
- Documentação: README, CHANGELOG, `docs/PRIVACIDADE.md`, `docs/ACESSIBILIDADE.md` e `docs/RELATORIO-AUDITORIA.md`.

### Alterado
- Tailwind (CDN de desenvolvimento), Font Awesome (CDN) e Google Fonts substituídos por CSS próprio e arquivos locais: o site passa a falar apenas com o GitHub Pages.
- Tabelas viram cartões no celular; no tablet e no computador seguem como tabelas.
- Resumo financeiro reorganizado em uma faixa única; gráficos com cores do tema, descrição em texto e legendas em HTML.
- Comprovantes abrem direto do site (`comprovantes/…`) em vez da página do GitHub.
- Exportação CSV no mesmo formato das planilhas de origem (`;`, UTF-8 com BOM) e com proteção contra execução de fórmulas.
- Mensagem de sincronização permanente trocada por uma linha discreta com a data de atualização.
- Nome unificado entre site e documentação: Portal da Transparência Solidária — Casa da Mãe do Eliseu.
- Percentuais no padrão brasileiro (8,18%). Buscas ignoram acentos.
- Leitura dos CSV por nome de coluna (e não só pela posição) e filtros que incluem automaticamente categorias e formas de pagamento novas.

### Corrigido
- Despesas com apóstrofo na descrição (por exemplo, "Caixa d'água") sumiam da lista e dos totais.
- Status diferente de "pendente" (por exemplo, "A pagar") era contado como pago.
- Texto com HTML nas planilhas era executado na página (XSS).
- Falha ao carregar as planilhas aparecia como "sincronizado com sucesso".
- Formas de pagamento diferentes de DINHEIRO eram rotuladas como PIX.
- Doação ou despesa sem data recebia a data e a hora atuais.
- Indicador "Por apoiador" corrigido para "Valor médio por doação".
- Gráficos quebravam em navegadores sem `ctx.roundRect`; gráfico de rosca tinha fundo branco fixo.
- A página perdia todo o visual quando o CDN do Tailwind não carregava.
- Comprovantes em subpastas geravam links quebrados.

### Removido
- Dependências de CDN e classes de estilo sem uso.
- Configuração de meta de arrecadação (R$ 50.000) que existia no código mas nunca era exibida.

## [1.0.0] — Versão original

Primeira versão publicada, sem registro formal de versão ou data: página única com Tailwind via CDN, Font Awesome via CDN, Google Fonts, resumo financeiro, gráficos em canvas, tabelas de doações, despesas e etapas, exportação em CSV e dados em planilhas CSV.
