# 0002 · Os testes usam o app no navegador, como o aluno

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
Até aqui, a CI só checava a sintaxe e a integridade do currículo. Bugs como a perda da meta às 21h
passavam, porque nenhum teste usava o app.

## Decisão
- Playwright em tela de celular (390×844), português e fuso de São Paulo.
- Um teste conclui **todas** as lições da trilha, com cliques reais.
- Todo teste falha se a página lançar erro de JavaScript.
- Cada correção ou funcionalidade entra com o teste que a prova.
- As imagens dos PRs saem dos próprios testes: `EVIDENCIA=docs/evidencias/pr npm run test:e2e`.

## Limites
Voz e microfone são simulados. A pronúncia real, o iPhone e o uso por missionários de verdade ainda
precisam de teste manual.
