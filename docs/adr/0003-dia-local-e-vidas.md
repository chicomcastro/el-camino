# 0003 · O dia segue o aparelho, e as vidas não travam o aluno

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
O app usava o dia em UTC, que no Brasil vira às 21h, justamente quando muita gente estuda. As vidas só
voltavam ao recarregar a página, e recuperá-las antes de começar abria uma tela vazia.

## Decisão
- O dia é o do aparelho do aluno, inclusive em viagem.
- A ofensiva vale até o fim do dia seguinte. Depois disso, a tela mostra 0. A maior ofensiva fica
  guardada, para que uma conquista nunca se perca.
- Pular a fala não é acerto nem erro: sai da conta da precisão.
- Um diálogo gera **uma** revisão, no fim, e não uma por turno.

## Consequências
- Quem mudar o relógio do celular consegue "ganhar" um dia. Para um app de estudo sem ranking, tudo bem.
- Diálogos feitos na versão antiga podem continuar com a próxima revisão distante. Não dá para distinguir
  esses casos com segurança, então ficaram como estão.
