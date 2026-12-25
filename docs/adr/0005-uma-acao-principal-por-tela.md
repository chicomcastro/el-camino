# 0005 · Uma ação principal por tela, usável por todos

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
O início mostrava quatro contadores, saudação, anel de meta, desafio, revisão e nível antes da lição. A
lição atual podia ficar fora da tela, sem nome. O zoom estava bloqueado, e o texto dos botões tinha
contraste de 2,4:1.

## Decisão
- No topo do início fica **a próxima lição, com um botão**. Abaixo, no máximo uma sugestão.
- Só a ofensiva e as vidas ficam sempre à vista. XP e gemas vão para o Perfil.
- Toda lição mostra o nome na trilha.
- A meta é WCAG 2.1 AA. A CI roda o axe nas telas e em cada tipo de exercício, e falha se houver barreira.
- As cores da marca ficaram um pouco mais escuras para passar no contraste.
- As janelas são do próprio app, no lugar de `prompt` e `confirm`.

## Limites
O axe não encontra tudo. Falta testar com leitor de tela (TalkBack e VoiceOver) em celular real.
