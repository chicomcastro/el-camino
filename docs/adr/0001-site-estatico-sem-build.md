# 0001 · O app continua um site estático, sem build

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
O Camino é HTML, CSS e JavaScript puros, publicado no GitHub Pages. A nova versão adiciona várias
funcionalidades, e seria o momento natural de trocar para um framework.

## Decisão
Manter JavaScript puro, sem build e sem dependências em produção. Regras que não dependem da tela
ficam em arquivos separados, testáveis sem navegador. Ferramentas de teste são só `devDependencies`.

O progresso do aluno é a **posição** na trilha (`progress` = nº de lições concluídas). Por isso, não se
insere nem se reordena lição no meio da trilha: quem já usa o app mudaria de lugar.

## Consequências
- Carrega rápido e funciona em celular simples; qualquer pessoa roda com um servidor estático.
- `app.js` continua grande. Se passar a atrapalhar, dividir por tela é o próximo passo.
- Conteúdo novo entra no fim da trilha ou fora dela.
