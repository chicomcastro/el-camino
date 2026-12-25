# 0013 · Dois cursos no mesmo app

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
Os missionários que usam o espanhol pediram para aprender inglês também. Já há gente com progresso salvo.

## Decisão
- `assets/courses.js` descreve cada curso: conteúdo, voz, frases da interface e chave do progresso.
- O espanhol continua em `camino.v1`, **sem migração**. O inglês usa `camino.en.v1`, e a escolha fica em
  `camino.course`.
- Lições, situações, revisão, destino e testemunho são de cada curso. Nome, meta, ofensiva, XP, vidas, gemas e
  turma são do aluno e acompanham a troca.
- Trocar de idioma recarrega o app. É mais simples e mais seguro do que refazer tudo em memória.
- O conteúdo em inglês fica em `assets/en/`, no mesmo formato. Os campos `es` e `audioEs` guardam o texto no
  idioma do curso. O nome é herança do espanhol, e renomear mexeria em todo o conteúdo sem ganho para o aluno.
- `npm run validate` roda nos dois cursos.

## Escolhas do inglês
- Os 7 níveis e as 76 lições têm os mesmos temas do espanhol, com a gramática que mais confunde brasileiros:
  to be, do e does, in/on/at, used to, present perfect, phrasal verbs e falsos amigos.
- Os diálogos estão em inglês americano. Reino Unido e Irlanda mudam voz, moeda e palavras do Bolso.
- Os versículos são da World English Bible, edição britânica, de domínio público.
- Na fala, "I'm" vale "I am" e "$10" vale "ten dollars", porque é assim que o reconhecimento devolve.

## Consequências
- Um terceiro idioma é um conjunto novo de arquivos e uma entrada em `courses.js`.
- Os dois cursos são baixados na primeira visita, para funcionar sem internet.
- O inglês foi escrito com IA e publicado antes da revisão de um nativo, por decisão do Chico.
