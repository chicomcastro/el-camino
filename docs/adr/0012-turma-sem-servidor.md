# 0012 · Cópia e turma funcionam sem servidor

**Data:** 25/12/2026 · **Situação:** aceita

## Contexto
O progresso fica só no aparelho: trocar de celular perdia tudo, e o líder não sabia quem estava parado.
Contas e servidor trariam custo, senha e guarda de dados pessoais, talvez de menores de idade.

## Decisão
- **Cópia:** um arquivo `.txt` que o aluno guarda e traz de volta. O app confere o arquivo e só aceita
  campos conhecidos.
- **Turma:** cada pessoa envia um link pelo WhatsApp. O líder toca, ou cola várias mensagens, e a lista fica
  no aparelho dele. Quem está há mais tempo sem praticar aparece primeiro.
- O link leva só nome, lições, situações e último dia de prática. Os dados vão depois do `#`, parte que o
  navegador não envia ao servidor.

## Consequências
- Não é ao vivo: vale o dia do envio, e atualizar exige um novo envio.
- Quem recebe o link consegue ler esses dados.
- O progresso pode ser forjado por quem souber mexer. Serve para cuidar, não para dar nota.
- No iPhone, o link abre no Safari, que não divide dados com o app instalado. Nesse caso, o líder cola a mensagem.
- Se o acompanhamento ao vivo fizer falta, aí sim vale discutir contas e servidor.
