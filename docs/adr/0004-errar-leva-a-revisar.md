# 0004 · Errar leva a revisar, não a esperar

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
Quem mais errava era quem menos podia estudar: perdia a lição, ficava sem revisar e esperava 20 minutos
por vida. A resposta certa sumia em 2,8 segundos, sem dizer o porquê.

## Decisão
- No erro, o app mostra a resposta e uma explicação curta, e **espera o toque**. No acerto, avança sozinho.
- Revisão, desafio do dia e lição refeita não custam vida e devolvem 2.
- A lição é salva a cada exercício. Sair não pede confirmação, porque nada se perde.
- A explicação vem do campo `why` do exercício. Sem ele, o app monta uma com as traduções do currículo.

## Alternativas descartadas
- **Remover as vidas:** elas dão peso à lição nova. O problema era a punição, não a vida.
- **Confirmar a saída:** mais uma pergunta na tela, desnecessária quando a lição fica salva.
