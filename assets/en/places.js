/* ============================================================
   Camino — inglês · destinos
   ============================================================ */
(function () {
  var p = function (id, flag, name, on, langs, coin, cafe, taxi, words) {
    return { id: id, flag: flag, name: name, on: on, langs: langs, coin: coin, cafe: cafe, taxi: taxi, words: words };
  };
  // "Outro país": o continente define o inglês, porque nem todo aluno sabe qual se usa lá (ADR 0014).
  var UK = 'Outros países · inglês britânico', USA = 'Outros países · inglês americano';
  var other = function (group, x) { x.group = group; return x; };
  var euros = [['euros', 'euros'], ['four euros', 'quatro euros'], ['fifteen euros', 'quinze euros']];
  var dollars = [['dollars', 'dólares'], ['three dollars', 'três dólares'], ['ten dollars', 'dez dólares']];
  var ukWords = [{ es: 'the toilet', pt: 'o banheiro' }, { es: 'the bill', pt: 'a conta' }, { es: 'the queue', pt: 'a fila' }, { es: 'takeaway', pt: 'para viagem (comida)' }, { es: 'the mobile', pt: 'o celular' }];
  var usWords = [{ es: 'the restroom', pt: 'o banheiro (em lugar público)' }, { es: 'the check', pt: 'a conta' }, { es: 'the line', pt: 'a fila' }, { es: 'to go', pt: 'para viagem (comida)' }, { es: 'the cell phone', pt: 'o celular' }];
  window.CAMINO_EN.places = {
    fallback: ['en-US', 'en-GB'],
    home: 'US', // país em que os diálogos foram escritos
    list: [
      p('ZA', '🇿🇦', 'África do Sul', 'Na África do Sul', ['en-ZA', 'en-GB'], ['rand', 'rands'], ['forty rand', 'quarenta rands'], ['a hundred and fifty rand', 'cento e cinquenta rands'], [{ es: 'Howzit?', pt: 'Oi, tudo bem?' }, { es: 'the robot', pt: 'o semáforo' }, { es: 'just now', pt: 'daqui a pouco (não é agora)' }, { es: 'a braai', pt: 'um churrasco' }, { es: 'the bill', pt: 'a conta' }]),
      p('AU', '🇦🇺', 'Austrália', 'Na Austrália', ['en-AU', 'en-GB'], ['dollars', 'dólares'], ['five dollars', 'cinco dólares'], ['twenty-five dollars', 'vinte e cinco dólares'], [{ es: 'G\'day', pt: 'Olá' }, { es: 'No worries', pt: 'Sem problema, de nada' }, { es: 'this arvo', pt: 'hoje à tarde' }, { es: 'the toilet', pt: 'o banheiro' }, { es: 'takeaway', pt: 'para viagem (comida)' }]),
      p('CA', '🇨🇦', 'Canadá', 'No Canadá', ['en-CA', 'en-US'], ['dollars', 'dólares'], ['four dollars', 'quatro dólares'], ['fifteen dollars', 'quinze dólares'], [{ es: 'the washroom', pt: 'o banheiro (em lugar público)' }, { es: 'the bill', pt: 'a conta' }, { es: 'a double-double', pt: 'um café com dois cremes e dois açúcares' }, { es: 'a toque', pt: 'um gorro de inverno' }, { es: 'a loonie', pt: 'a moeda de um dólar' }]),
      p('US', '🇺🇸', 'Estados Unidos', 'Nos Estados Unidos', ['en-US'], ['dollars', 'dólares'], ['three dollars', 'três dólares'], ['ten dollars', 'dez dólares'], [{ es: 'the restroom', pt: 'o banheiro (em lugar público)' }, { es: 'the check', pt: 'a conta' }, { es: 'the subway', pt: 'o metrô' }, { es: 'to go', pt: 'para viagem (comida)' }, { es: 'Awesome!', pt: 'Que incrível!' }]),
      p('IE', '🇮🇪', 'Irlanda', 'Na Irlanda', ['en-IE', 'en-GB'], ['euros', 'euros'], ['four euros', 'quatro euros'], ['fifteen euros', 'quinze euros'], [{ es: 'Grand', pt: 'Tudo certo, ótimo' }, { es: 'What\'s the craic?', pt: 'E aí, quais as novidades?' }, { es: 'the Garda', pt: 'a polícia' }, { es: 'the bill', pt: 'a conta' }, { es: 'Cheers', pt: 'Valeu' }]),
      p('NZ', '🇳🇿', 'Nova Zelândia', 'Na Nova Zelândia', ['en-NZ', 'en-AU', 'en-GB'], ['dollars', 'dólares'], ['six dollars', 'seis dólares'], ['twenty-five dollars', 'vinte e cinco dólares'], [{ es: 'Kia ora', pt: 'Olá (vem do maori)' }, { es: 'Sweet as', pt: 'Tudo certo, ótimo' }, { es: 'the dairy', pt: 'o mercadinho do bairro' }, { es: 'the toilet', pt: 'o banheiro' }, { es: 'takeaways', pt: 'comida para viagem' }]),
      p('GB', '🇬🇧', 'Reino Unido', 'No Reino Unido', ['en-GB'], ['pounds', 'libras'], ['four pounds', 'quatro libras'], ['fifteen pounds', 'quinze libras'], [{ es: 'the toilet', pt: 'o banheiro' }, { es: 'the bill', pt: 'a conta' }, { es: 'the Tube', pt: 'o metrô de Londres' }, { es: 'the queue', pt: 'a fila' }, { es: 'Cheers', pt: 'Valeu, obrigado' }]),
      other(UK, p('EUR', '🇪🇺', 'Europa', 'Na Europa', ['en-GB'], euros[0], euros[1], euros[2], ukWords)),
      other(UK, p('AFR', '🌍', 'África', 'Na África', ['en-GB'], dollars[0], dollars[1], dollars[2], ukWords)),
      other(USA, p('AME', '🌎', 'Américas', 'Nas Américas', ['en-US'], dollars[0], dollars[1], dollars[2], usWords)),
      other(USA, p('ASI', '🌏', 'Ásia ou Oceania', 'Na Ásia e na Oceania', ['en-US'], dollars[0], dollars[1], dollars[2], usWords)),
    ],
  };
})();
