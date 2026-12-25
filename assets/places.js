/* ============================================================
   Camino — espanhol do destino
   langs: vozes preferidas, em ordem. cafe/taxi: valores de exemplo nos diálogos.
   words: o que mais muda no dia a dia de cada país.
   ============================================================ */
(function () {
  var LATAM = ['es-419', 'es-MX', 'es-US'];
  var p = function (id, flag, name, on, lang, coin, cafe, taxi, words) {
    return { id: id, flag: flag, name: name, on: on, langs: [lang].concat(LATAM), coin: coin, cafe: cafe, taxi: taxi, words: words };
  };
  // Quem vai para um país fora da lista: espanhol neutro. A voz é a mexicana porque nem todo celular entende "es-419".
  var latam = p('LAT', '🌎', 'América Latina', 'Na América Latina', 'es-MX', ['dólares', 'dólares'], ['dos dólares', 'dois dólares'], ['cinco dólares', 'cinco dólares'], [
    { es: 'el bus', pt: 'o ônibus' }, { es: 'el baño', pt: 'o banheiro' }, { es: 'la cuenta', pt: 'a conta' }, { es: 'el jugo', pt: 'o suco' }, { es: 'el celular', pt: 'o celular' }]);
  latam.group = 'Outros países';
  window.CAMINO_PLACES = {
    fallback: LATAM.concat(['es-ES']),
    home: 'ES', // país em que os diálogos foram escritos
    list: [
      p('AR', '🇦🇷', 'Argentina', 'Na Argentina', 'es-AR', ['pesos', 'pesos'], ['cuatro mil pesos', 'quatro mil pesos'], ['quince mil pesos', 'quinze mil pesos'], [
        { es: 'el colectivo', pt: 'o ônibus' }, { es: '¿Vos de dónde sos?', pt: 'De onde você é? (usam “vos”)' }, { es: 'Dale', pt: 'Combinado, vamos' }, { es: '¡Qué bárbaro!', pt: 'Que ótimo!' }, { es: 'el mozo', pt: 'o garçom' }]),
      p('BO', '🇧🇴', 'Bolívia', 'Na Bolívia', 'es-BO', ['bolivianos', 'bolivianos'], ['quince bolivianos', 'quinze bolivianos'], ['treinta bolivianos', 'trinta bolivianos'], [
        { es: 'el micro', pt: 'o ônibus' }, { es: 'el trufi', pt: 'a van de lotação' }, { es: 'la wawa', pt: 'o bebê' }, { es: 'la palta', pt: 'o abacate' }]),
      p('CL', '🇨🇱', 'Chile', 'No Chile', 'es-CL', ['pesos', 'pesos'], ['dos mil quinientos pesos', 'dois mil e quinhentos pesos'], ['ocho mil pesos', 'oito mil pesos'], [
        { es: 'la micro', pt: 'o ônibus' }, { es: '¡Qué bacán!', pt: 'Que legal!' }, { es: '¿Cachái?', pt: 'Entendeu?' }, { es: 'al tiro', pt: 'agora mesmo' }, { es: 'la palta', pt: 'o abacate' }]),
      p('CO', '🇨🇴', 'Colômbia', 'Na Colômbia', 'es-CO', ['pesos', 'pesos'], ['cinco mil pesos', 'cinco mil pesos'], ['veinte mil pesos', 'vinte mil pesos'], [
        { es: 'la buseta', pt: 'o ônibus pequeno' }, { es: '¿Qué más?', pt: 'Tudo bem?' }, { es: '¡Qué chévere!', pt: 'Que legal!' }, { es: 'un tinto', pt: 'um café preto' }, { es: 'Con mucho gusto', pt: 'De nada' }]),
      p('EC', '🇪🇨', 'Equador', 'No Equador', 'es-EC', ['dólares', 'dólares'], ['dos dólares', 'dois dólares'], ['cinco dólares', 'cinco dólares'], [
        { es: 'el bus', pt: 'o ônibus' }, { es: '¿Mande?', pt: 'Como? Pode repetir?' }, { es: '¡Qué chévere!', pt: 'Que legal!' }, { es: '¡Achachay!', pt: 'Que frio!' }, { es: 'el ñaño', pt: 'o irmão' }]),
      p('ES', '🇪🇸', 'Espanha', 'Na Espanha', 'es-ES', ['euros', 'euros'], ['tres euros', 'três euros'], ['diez euros', 'dez euros'], [
        { es: 'el autobús', pt: 'o ônibus' }, { es: 'Vale', pt: 'Ok, combinado' }, { es: '¡Qué guay!', pt: 'Que legal!' }, { es: 'el zumo', pt: 'o suco' }, { es: 'el móvil', pt: 'o celular' }]),
      p('MX', '🇲🇽', 'México', 'No México', 'es-MX', ['pesos', 'pesos'], ['cuarenta pesos', 'quarenta pesos'], ['ciento cincuenta pesos', 'cento e cinquenta pesos'], [
        { es: 'el camión', pt: 'o ônibus' }, { es: '¿Mande?', pt: 'Como? Pode repetir?' }, { es: '¡Qué padre!', pt: 'Que legal!' }, { es: 'ahorita', pt: 'já já (pode demorar)' }]),
      p('PY', '🇵🇾', 'Paraguai', 'No Paraguai', 'es-PY', ['guaraníes', 'guaranis'], ['quince mil guaraníes', 'quinze mil guaranis'], ['cincuenta mil guaraníes', 'cinquenta mil guaranis'], [
        { es: 'el colectivo', pt: 'o ônibus' }, { es: '¿Vos de dónde sos?', pt: 'De onde você é? (usam “vos”)' }, { es: 'el tereré', pt: 'o mate gelado' }, { es: 'la chipa', pt: 'o pão de polvilho com queijo' }]),
      p('PE', '🇵🇪', 'Peru', 'No Peru', 'es-PE', ['soles', 'soles'], ['ocho soles', 'oito soles'], ['veinte soles', 'vinte soles'], [
        { es: 'el micro', pt: 'o ônibus' }, { es: '¡Qué chévere!', pt: 'Que legal!' }, { es: 'al toque', pt: 'rapidinho' }, { es: 'la palta', pt: 'o abacate' }, { es: 'el choclo', pt: 'o milho' }]),
      p('UY', '🇺🇾', 'Uruguai', 'No Uruguai', 'es-UY', ['pesos', 'pesos'], ['ciento ochenta pesos', 'cento e oitenta pesos'], ['cuatrocientos pesos', 'quatrocentos pesos'], [
        { es: 'el ómnibus', pt: 'o ônibus' }, { es: '¡Bárbaro!', pt: 'Ótimo, combinado' }, { es: 'Ta', pt: 'Tá bom' }, { es: '¿Vos de dónde sos?', pt: 'De onde você é? (usam “vos”)' }]),
      latam,
    ],
  };
})();
