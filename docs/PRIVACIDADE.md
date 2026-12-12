# Privacidade

Este documento descreve, com base no funcionamento real do código da versão 2.0.0, quais informações o Portal da Transparência Solidária exibe, processa e guarda. Não é parecer jurídico e não afirma conformidade com nenhuma legislação específica.

## O que o portal exibe

- **Doações:** valor, forma de pagamento, data e hora e observação, **sem o nome de quem doou**.
- **Despesas:** descrição, categoria, situação, valor, data e comprovante.
- **Etapas da obra:** data, atividade e observação.
- **Dados do responsável**, publicados por ele para receber contribuições e responder dúvidas: nome (Eliseu Fernandes Laurindo), WhatsApp e chave Pix (telefone), com a instituição (Caixa Econômica Federal).

> As observações das planilhas são públicas. Quem edita os dados deve evitar nomes, telefones, CPF e outros dados pessoais de doadores.

## O que o portal processa

O navegador baixa as planilhas da pasta `dados/` e calcula os totais, os gráficos e as tabelas **na própria página**. Nada digitado nos campos de busca ou nos filtros é enviado a algum servidor. O botão de copiar apenas escreve a chave Pix na área de transferência; o portal nunca lê a área de transferência.

## O que fica guardado no navegador

| Item | Onde | Quando | Como apagar |
| --- | --- | --- | --- |
| Tema claro ou escuro (`portal-transparencia:tema`) | `localStorage` | Só se você usar o botão de tema | Limpe os dados do site nas configurações do navegador |

Não há cookies definidos pelo portal, cadastro, login nem formulários.

## Comunicação com servidores

Ao abrir a página, o navegador se comunica **apenas com o GitHub Pages**, que hospeda o site, as planilhas e os comprovantes. Fontes, ícones, estilos e scripts são arquivos do próprio site, e a Política de Segurança de Conteúdo (CSP) do `index.html` bloqueia requisições a outros domínios. Para evitar cache desatualizado, o portal acrescenta a hora atual (em milissegundos) ao endereço das planilhas; isso não identifica ninguém.

Não há ferramentas de análise de audiência (analytics), APIs externas, publicidade nem outros serviços de terceiros incorporados.

## Serviços acionados por você

- **WhatsApp:** ao tocar em um botão de WhatsApp, você sai do portal e abre o serviço da Meta, sob a política de privacidade dela.
- **Código-fonte:** o link leva ao GitHub.
- **Pix:** a transferência ocorre no aplicativo do seu banco, fora do portal.

## Hospedagem

O GitHub, como hospedeiro, pode registrar dados técnicos de acesso, como o endereço IP, conforme a política de privacidade do próprio GitHub. O portal não tem controle sobre esses registros.

## Exportação de planilhas

Os arquivos CSV são gerados no seu navegador e salvos pelo navegador. Nenhum dado é enviado.

## Dúvidas

Fale com Eliseu Fernandes Laurindo pelo WhatsApp (47) 98495-1813.
