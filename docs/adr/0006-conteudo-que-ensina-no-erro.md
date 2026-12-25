# 0006 · O conteúdo ensina no erro e não entrega a resposta

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
Em 81 dos 100 turnos de diálogo, a resposta certa era a mais longa (ou empatava). Três perguntas traziam a
resposta no áudio. O aluno acertava sem ler o espanhol.

## Decisão
- As alternativas erradas dos diálogos foram reescritas: são frases que alguém diria em outra situação,
  ou respostas que soam mal com aquela pessoa. Todas têm tradução (`optionsPt`).
- `assets/why.js` guarda a explicação do erro, com até 120 caracteres.
- `npm run validate` falha se a certa for a mais longa em mais de 40% dos casos, se o áudio entregar a
  resposta ou se faltar tradução.

## Falta
Revisão por um falante nativo de espanhol, de preferência com experiência em missões. As frases novas foram
escritas com IA.
