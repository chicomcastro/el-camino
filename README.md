# Camino · Espanhol e inglês para missionários 🕊️

App web **mobile-first**, no estilo Duolingo, focado em **viagem, conversa com estranhos e
vocabulário cristão para evangelização**.

Público-alvo: jovens missionários brasileiros (≈20 anos), iniciantes, viajando pela primeira vez para o
exterior. A interface é em **português**, e o aluno escolhe **espanhol** ou **inglês** e troca quando quiser.

## Funcionalidades

**Início e trilha**
- O início mostra a próxima lição, com um botão, e no máximo uma sugestão.
- A trilha tem 7 níveis, 34 módulos e 76 lições, do zero à fluência, nos temas viagem, conversa e evangelização.
- A lição é salva a cada exercício. Sair ou fechar o app não perde nada.

**Situações**
- 20 treinos abertos desde o primeiro dia: viagem, imprevistos, falar da fé e acolher quem sofre.
- Com a data da viagem, o início sugere o que treinar primeiro.

**Exercícios**
- Múltipla escolha, lacuna, montar frase, ditado, pareamento, imagem, gramática, fala e diálogo.
- O erro vem com explicação e espera o aluno ler. Os diálogos têm mais de um bom caminho.
- O aluno pode responder aos diálogos **falando**, a partir da ideia em português.

**Bolso**
- Frases do dia a dia, versículos e **Meu testemunho**, montado em português e entregue em espanhol.
- Palavras do país de destino, com opção para quem vai a um país fora da lista. O destino também muda a voz e a moeda dos diálogos.

**Motivação**
- Meta diária, ofensiva, XP, gemas, conquistas e revisão espaçada.
- As vidas valem só para lição nova. Revisar não custa vida e devolve duas.

**No aparelho**
- Funciona sem internet depois da primeira visita e pode ser instalado (PWA).
- O progresso fica no aparelho, com cópia em arquivo. A turma funciona por mensagem, sem conta nem servidor.

## Como rodar

Não há build. É só servir os arquivos estáticos:

```bash
# qualquer servidor estático serve, por exemplo:
python3 -m http.server 8000
# depois abra http://localhost:8000 no navegador (de preferência no modo celular)
```

Ou abra o `index.html` direto no navegador.

## Estrutura

```
index.html              entrada do app
assets/data.js          currículo da trilha, versículos, frases e conquistas
assets/situations.js    situações e treinos extras
assets/testimony.js     frases do testemunho
assets/places.js        países de destino
assets/why.js           explicação dos erros
assets/en/              os mesmos arquivos, para o curso de inglês
assets/courses.js       cursos: conteúdo, voz e chave do progresso
assets/core.js          regras sem tela: datas, vidas, cópia e turma
assets/app.js           telas, navegação e voz
assets/styles.css       visual
sw.js                   uso sem internet (gerado por `npm run sw`)
scripts/                validação do conteúdo e geração do sw.js
tests/                  regras (unit) e app no navegador (e2e)
```

**Mexeu em qualquer arquivo do app? Rode `npm run sw` antes do commit.**

Para adicionar conteúdo, edite `assets/data.js` (espanhol) ou `assets/en/data.js` (inglês): a estrutura é
`levels → modules → lessons → exercises`. Cada lição traz uma lista de
exercícios (`mcq`, `cloze`, `bank`, `listen`, `match`, `speak`, `grammar`, `pic`,
`emoji`, `dialog`), pode ter um
`teach` opcional (intro de vocabulário) e cada módulo carrega um tema/cor. As
conquistas (`achievements`) podem ser por nível concluído (`kind: 'level'`),
nº de lições (`kind: 'lessons'`) ou ofensiva (`kind: 'streak'`).

## Documentação

- [docs/TASKS.md](docs/TASKS.md): o que foi feito e o que falta.
- [docs/adr](docs/adr/README.md): decisões e seus motivos.

## Qualidade & deploy

- **CI** (`.github/workflows/ci.yml`) — a cada push/PR, checa a sintaxe dos JS
  (`npm run check`) e valida a integridade do currículo (`npm run validate`):
  todo MCQ tem `correct` válido, toda solução de banco existe no pool, ícones e
  ids conferem. Também usa o app num navegador (`npm run test:e2e`). Rode tudo com
  `npm install && npx playwright install chromium && npm test`.
- **GitHub Pages** (`.github/workflows/deploy.yml`) — publica o site estático a
  cada push na `main`.

> Para o deploy funcionar, habilite o Pages uma vez em
> **Settings → Pages → Build and deployment → Source: GitHub Actions**.
