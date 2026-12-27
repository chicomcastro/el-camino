/* ============================================================
   Camino — cursos (idiomas)
   Cada curso traz o próprio conteúdo e guarda o próprio progresso.
   A escolha fica em `camino.course`; trocar de curso recarrega o app.
   ============================================================ */
(function () {
  var W = window;
  W.CAMINO_COURSES = {
    es: {
      id: 'es', key: 'camino.v1', name: 'espanhol', title: 'Espanhol', lang: 'es', mic: 'es-MX',
      data: W.CAMINO_DATA, situations: W.CAMINO_SITUATIONS, testimony: W.CAMINO_TESTIMONY, places: W.CAMINO_PLACES, why: W.CAMINO_WHY,
      txt: {
        hi: function (n) { return '¡Hola, ' + n + '!'; }, go: function (n) { return '¡Vamos, ' + n + '!'; },
        good: '¡Muy bien!', said: '¡Bien dicho!', match: '¡Perfecto!', lesson: '¡Lección completada!', daily: '¡Desafío completado!',
        review: '¡Repaso completado!', noLives: '¡Te quedaste sin vidas!', next: '¡Vamos en serio!', congrats: '¡Felicidades!',
      },
    },
    en: {
      id: 'en', key: 'camino.en.v1', name: 'inglês', title: 'Inglês', lang: 'en', mic: 'en-US',
      data: W.CAMINO_EN.data, situations: W.CAMINO_EN.situations, testimony: W.CAMINO_EN.testimony, places: W.CAMINO_EN.places, why: W.CAMINO_EN.why,
      txt: {
        hi: function (n) { return 'Hi, ' + n + '!'; }, go: function (n) { return "Let's go, " + n + '!'; },
        good: 'Well done!', said: 'Well said!', match: 'Perfect!', lesson: 'Lesson complete!', daily: 'Challenge complete!',
        review: 'Review complete!', noLives: "You're out of lives!", next: "Let's do this!", congrats: 'Congratulations!',
      },
    },
  };
  var chosen = null;
  try {
    chosen = localStorage.getItem('camino.course');
    // Escolha perdida, mas só há progresso em inglês: abre nele, e não num espanhol vazio.
    if (!chosen && localStorage.getItem('camino.en.v1') && !localStorage.getItem('camino.v1')) chosen = 'en';
  } catch (e) {}
  W.CAMINO_COURSE = W.CAMINO_COURSES[chosen === 'en' ? 'en' : 'es'];
  W.CAMINO_COURSE_CHOSEN = !!chosen; // já escolheu? (o onboarding não pergunta de novo)
})();
