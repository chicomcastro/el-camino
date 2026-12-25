/* ============================================================
   Camino — inglês · destinos
   ============================================================ */
(function () {
  var p = function (id, flag, name, on, langs, coin, cafe, taxi, words) {
    return { id: id, flag: flag, name: name, on: on, langs: langs, coin: coin, cafe: cafe, taxi: taxi, words: words };
  };
  window.CAMINO_EN.places = {
    fallback: ['en-US', 'en-GB'],
    home: 'US', // país em que os diálogos foram escritos
    list: [
      p('US', '🇺🇸', 'Estados Unidos', 'Nos Estados Unidos', ['en-US'], ['dollars', 'dólares'], ['three dollars', 'três dólares'], ['ten dollars', 'dez dólares'], [{ es: 'the restroom', pt: 'o banheiro (em lugar público)' }, { es: 'the check', pt: 'a conta' }, { es: 'the subway', pt: 'o metrô' }, { es: 'to go', pt: 'para viagem (comida)' }, { es: 'Awesome!', pt: 'Que incrível!' }]),
      p('IE', '🇮🇪', 'Irlanda', 'Na Irlanda', ['en-IE', 'en-GB'], ['euros', 'euros'], ['four euros', 'quatro euros'], ['fifteen euros', 'quinze euros'], [{ es: 'Grand', pt: 'Tudo certo, ótimo' }, { es: 'What\'s the craic?', pt: 'E aí, quais as novidades?' }, { es: 'the Garda', pt: 'a polícia' }, { es: 'the bill', pt: 'a conta' }, { es: 'Cheers', pt: 'Valeu' }]),
      p('GB', '🇬🇧', 'Reino Unido', 'No Reino Unido', ['en-GB'], ['pounds', 'libras'], ['four pounds', 'quatro libras'], ['fifteen pounds', 'quinze libras'], [{ es: 'the toilet', pt: 'o banheiro' }, { es: 'the bill', pt: 'a conta' }, { es: 'the Tube', pt: 'o metrô de Londres' }, { es: 'the queue', pt: 'a fila' }, { es: 'Cheers', pt: 'Valeu, obrigado' }]),
    ],
  };
})();
