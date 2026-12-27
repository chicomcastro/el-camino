# 0015 · O progresso não se perde entre abas nem ao fechar

**Data:** 27/12/2026 · **Situação:** aceita

## Contexto
Uma usuária do inglês avançou, fechou o app e, ao voltar, tinha perdido o progresso. Reproduzimos duas causas:
1. Cada gravação reescrevia o estado inteiro com o que aquela aba tinha na memória. Uma aba antiga, ao receber
   um toque, zerava o que a nova tinha gravado.
2. A lição só era creditada ao tocar em CONTINUAR na comemoração. Fechar ali perdia a lição.

## Decisão
- A lição é creditada quando termina. O botão da comemoração só muda de tela.
- Ao voltar a uma aba, ela lê o que está guardado. Se o idioma mudou em outra aba, ela recarrega.
- Ao gravar, se o guardado mudou desde a última leitura, os dois são **juntados**: vale o maior avanço e a união
  do que foi treinado. Isso protege também a aba congelada pelo celular, que não recebe aviso.
- Se a escolha do idioma se perder, o app abre onde há progresso.
- Se o navegador não deixar gravar, o app avisa. Ele também pede ao navegador que não apague os dados.

## Limites
- O progresso fica no aparelho. Navegador, app instalado no iPhone e aba anônima não o compartilham. Para levar de
  um para outro, há "Guardar uma cópia", no Perfil. Resolver de vez pede conta e servidor.
