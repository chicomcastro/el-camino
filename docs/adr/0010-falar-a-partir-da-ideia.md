# 0010 · No diálogo falado, o aluno parte da ideia em português

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
Escolher uma frase pronta treina leitura. Em campo, ninguém mostra três opções: é preciso lembrar e falar.

## Decisão
- Em qualquer diálogo, o aluno escolhe **Tocar** ou **Falar**, e o app lembra a escolha.
- No modo Falar, aparece só a ideia em português. Ele fala, e o app aceita qualquer boa resposta do turno,
  com pelo menos 60% das palavras.
- Fala que não bate **não custa vida**: o app mostra o que ouviu e pede de novo. Na segunda tentativa, mostra
  como se diz.
- Sem reconhecimento de voz, sem internet ou sem permissão, volta para Tocar.
- A pessoa do diálogo passa a falar sozinha a cada turno, nos dois modos.

## Consequências
- O reconhecimento é do navegador, que pode enviar o áudio ao serviço de voz dele (no Chrome, o do Google).
- Mede palavras, não sotaque. Uma pronúncia ruim pode passar, e uma boa pode falhar.
