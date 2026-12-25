# 0008 · Sem internet, com o app inteiro no aparelho

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
O missionário usa o app em viagem, muitas vezes sem dados. O app era instalável, mas não abria sem internet,
e a fonte vinha do Google.

## Decisão
- Um service worker guarda **tudo** na primeira visita e passa a abrir sempre do aparelho.
- A versão é um hash dos arquivos, gerado por `npm run sw`. A CI falha se estiver desatualizado.
- A versão nova é baixada em segundo plano e aparece na **próxima** abertura, sem interromper a lição.
- A fonte Montserrat fica no próprio app. Nada mais vem de fora do site.

## Consequências
- Todo PR que mexe em arquivo do app precisa rodar `npm run sw`.
- Arquivo novo na raiz precisa entrar em `scripts/sw.mjs` e no deploy.
- Correção de fala depende de internet. Sem ela, o exercício vira "ouça e repita".
- O áudio usa a voz do aparelho. Se ela não estiver instalada, pode não tocar sem internet.
