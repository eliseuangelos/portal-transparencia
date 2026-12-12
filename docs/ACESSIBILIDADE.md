# Acessibilidade

O portal foi revisado tendo como referência as diretrizes **WCAG 2.2, nível AA**. Este documento registra o que foi implementado e o que foi verificado. **Não é uma declaração de conformidade**: apenas parte das verificações pôde ser automatizada.

## O que foi implementado

- HTML semântico: `header`, `nav`, `main`, `section`, `footer`, hierarquia de títulos (um `h1`, seções em `h2`) e idioma `pt-BR`.
- Link "Pular para o conteúdo" como primeiro item da navegação por teclado.
- Foco sempre visível (anel de 3 px; em ciano sobre fundos escuros) e ordem de foco coerente. O menu do celular abre com o foco no primeiro link e fecha com `Esc`.
- Campos de busca e filtros com `label`; tabelas com legenda e cabeçalhos de coluna.
- As tabelas que viram cartões no celular mantêm os papéis ARIA de tabela, linha e célula.
- Gráficos desenhados em canvas com descrição em texto (`aria-label` atualizado com os valores) e legendas em HTML.
- Região `aria-live` para avisar carregamento, atualização, cópia da chave e exportação; contadores das listas também são anunciados.
- Mensagens de erro em linguagem simples, com botão para tentar novamente.
- Links que abrem em nova aba informam isso em texto para leitores de tela.
- Alvos de toque com 44 px de altura nos botões, campos, menu e links do rodapé (exceção: o link do comprovante tem 36 px de altura na tabela do computador).
- Respeito a `prefers-reduced-motion` (animações e rolagem suave desativadas), a `forced-colors` (alto contraste) e à preferência de esquema de cores.
- Funciona com zoom de 200% e com a tela na horizontal, sem rolagem lateral.
- Cor nunca é o único indicador: situação das despesas e formas de pagamento têm texto e ícone; os gráficos têm valores em texto.

## O que foi verificado

| Verificação | Resultado |
| --- | --- |
| axe-core 4.14.1 (regras WCAG 2.0, 2.1 e 2.2 A e AA e boas práticas), Chromium, 1280 px e 390 px, tema claro e escuro | Nenhuma violação nas 4 configurações |
| Contraste nos temas claro e escuro | Todos os pares de texto calculados com 4,5:1 ou mais; o cartão Pix, que o axe não consegue avaliar por usar fundos translúcidos, foi conferido por cálculo: mínimo de 8,1:1 |
| Rolagem horizontal em 320, 360, 390, 640 (equivalente a zoom de 200% em 1280 px), 740×360 (celular deitado), 768, 1024 e 1440 px | Nenhuma |
| Primeiro `Tab` na página | Vai para "Pular para o conteúdo" |
| Menu do celular com teclado | Abre com o foco no primeiro link; `Esc` fecha e devolve o foco |

## O que ainda não foi verificado

- Leitores de tela reais (NVDA, JAWS, VoiceOver, TalkBack).
- Firefox, Safari e aparelhos físicos.
- Teste com pessoas com deficiência.

Recomenda-se repetir a verificação com esses recursos antes de divulgar amplamente.

## Limitações conhecidas

- Os gráficos são imagens de canvas; a informação completa está na descrição em texto e nas legendas ao lado.
- O contraste do texto desabilitado e de elementos decorativos não é exigido pelo WCAG e não foi otimizado.

## Encontrou uma barreira?

Avise pelo WhatsApp (47) 98495-1813 informando o aparelho, o navegador e o que não funcionou.
