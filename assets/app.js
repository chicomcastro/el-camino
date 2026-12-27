/* ============================================================
   Camino — lógica do app (vanilla JS, sem build)
   Estados de tela: home · lesson · complete · lives · profile
   Progresso, XP, vidas e ofensiva persistem em localStorage.
   ============================================================ */
(function () {
  'use strict';

  var COURSE = window.CAMINO_COURSE;      // idioma em estudo
  var COURSES = window.CAMINO_COURSES;
  var TXT = COURSE.txt;
  var DATA = COURSE.data;
  var IC = window.CAMINO_ICONS;
  var CORE = window.CAMINO_CORE;
  var SITS = COURSE.situations;
  var STORY = COURSE.testimony;
  var PLACES = COURSE.places;
  var STORE_KEY = COURSE.key;

  var HEARTS_MAX = 5;
  var HEARTS_REGEN_MS = 20 * 60 * 1000; // 1 vida a cada 20 min
  var REVIVE_COST = 50;                 // gemas para recuperar todas as vidas

  // ---- trilha achatada: sequência contínua de lições ----
  // Cada item conhece seu nível e módulo, para agrupar a UI por nível.
  var TRAIL = [];
  DATA.levels.forEach(function (lv, levelIdx) {
    var levelStart = TRAIL.length;
    lv.modules.forEach(function (mod, moduleIdx) {
      mod.lessons.forEach(function (l, lessonIdx) {
        TRAIL.push({
          level: lv, levelIdx: levelIdx, levelStart: levelStart,
          module: mod, moduleIdx: moduleIdx,
          lesson: l, lessonIdx: lessonIdx, globalIdx: TRAIL.length,
        });
      });
    });
  });
  var TOTAL_LESSONS = TRAIL.length;

  // ---- índices de exercícios (para a revisão espaçada / SRS) ----
  // exId estável = "<lessonId>#<idx>". Como os objetos de exercício são
  // referências compartilhadas, dá para mapear objeto → id e id → objeto.
  var EX_ID_OF = new Map();
  var EX_BY_ID = {};
  TRAIL.forEach(function (t) {
    t.lesson.exercises.forEach(function (ex, i) {
      var id = t.lesson.id + '#' + i;
      EX_ID_OF.set(ex, id);
      EX_BY_ID[id] = ex;
    });
  });

  // Situações: lições da trilha abertas a qualquer momento, mais as extras.
  var LESSON_BY_ID = {};
  TRAIL.forEach(function (t) { LESSON_BY_ID[t.lesson.id] = t.lesson; });
  SITS.extra.forEach(function (l) {
    LESSON_BY_ID[l.id] = l;
    l.exercises.forEach(function (ex, i) { EX_ID_OF.set(ex, l.id + '#' + i); EX_BY_ID[l.id + '#' + i] = ex; });
  });

  // Faixa [início, fim) de lições de cada nível e seu tamanho.
  var LEVEL_BOUNDS = DATA.levels.map(function (lv, i) {
    var idxs = TRAIL.filter(function (t) { return t.levelIdx === i; });
    var start = idxs.length ? idxs[0].globalIdx : TRAIL.length;
    return { id: lv.id, start: start, end: start + idxs.length, size: idxs.length };
  });
  // Um nível está concluído quando o progresso passou de seu fim.
  function levelDone(i) { return S.progress >= LEVEL_BOUNDS[i].end; }
  // Índice do nível "atual" (onde está a próxima lição).
  function currentLevelIdx() {
    for (var i = 0; i < LEVEL_BOUNDS.length; i++) {
      if (S.progress < LEVEL_BOUNDS[i].end) return i;
    }
    return LEVEL_BOUNDS.length - 1;
  }

  // ===========================================================
  //  Persistência
  // ===========================================================
  function defaults() {
    return {
      name: 'Lucas',
      onboarded: false,     // já passou pelo onboarding?
      dailyGoalXp: 50,      // meta diária de XP
      soundOn: true,        // efeitos sonoros de feedback
      progress: 0,          // nº de lições concluídas (índice da lição atual)
      totalXp: 0,
      gems: 0,              // gemas (moeda) p/ recuperar vidas
      xpToday: 0,           // XP ganho hoje (meta diária)
      xpTodayDate: null,    // dia de referência do xpToday
      dailyDoneDate: null,  // dia em que o desafio diário foi concluído
      goalMetDate: null,    // dia em que a meta diária foi atingida (p/ ofensiva)
      hearts: HEARTS_MAX,
      heartsTs: Date.now(), // momento da última perda (base p/ regenerar)
      streak: 0,
      bestStreak: 0,        // maior ofensiva já feita (conquistas não se perdem)
      lastActive: null,     // 'YYYY-MM-DD'
      sitDone: {},          // situações treinadas: { id: 'AAAA-MM-DD' }
      place: null,          // país de destino (id em places.js)
      trip: null,           // data da viagem: 'AAAA-MM-DD'
      talk: false,          // responder aos diálogos falando?
      story: null,          // meu testemunho: { voice: 0|1, picks: { antes: [ids]… } }
      newsDay: null,        // dia em que o aviso do inglês apareceu ('done' = não mostrar)
      uid: null,            // identifica o aluno na turma (criado ao compartilhar)
      group: {},            // turma que este aparelho acompanha: { uid: membro }
      session: null,        // lição interrompida: { id, ex, correct, skipped }
      srs: {},              // revisão espaçada: { exId: { box, due } }
    };
  }

  var lastRaw = null; // o que esta aba leu ou gravou por último: se mudou, outra aba gravou (ADR 0015)
  function rawState() { try { return localStorage.getItem(STORE_KEY); } catch (e) { return null; } }
  function load() {
    var saved = {};
    lastRaw = rawState();
    try { saved = JSON.parse(lastRaw) || {}; } catch (e) {}
    var s = Object.assign(defaults(), saved);
    // Migração: quem já usava o app antes do onboarding não deve revê-lo.
    if (saved.onboarded === undefined && (saved.name !== undefined || saved.progress)) {
      s.onboarded = true;
    }
    s.bestStreak = Math.max(s.bestStreak || 0, s.streak || 0);
    return s;
  }
  function snapshot() {
    return {
      name: S.name, onboarded: S.onboarded, dailyGoalXp: S.dailyGoalXp, soundOn: S.soundOn,
      progress: S.progress, totalXp: S.totalXp, gems: S.gems,
      xpToday: S.xpToday, xpTodayDate: S.xpTodayDate, dailyDoneDate: S.dailyDoneDate,
      goalMetDate: S.goalMetDate,
      hearts: S.hearts, heartsTs: S.heartsTs, streak: S.streak, bestStreak: S.bestStreak, lastActive: S.lastActive,
      srs: S.srs, session: S.session, sitDone: S.sitDone, trip: S.trip, place: S.place, story: S.story, talk: S.talk,
      uid: S.uid, group: S.group, newsDay: S.newsDay,
    };
  }
  function persist() {
    var raw = rawState();
    if (raw && raw !== lastRaw) { // outra aba avançou: junta, nunca passa por cima
      try { Object.assign(S, CORE.mergeSaved(snapshot(), JSON.parse(raw))); } catch (e) {}
    }
    var next = JSON.stringify(snapshot());
    try { localStorage.setItem(STORE_KEY, next); lastRaw = next; } catch (e) { warnNoStore(); }
  }
  var warned = false;
  function warnNoStore() {
    if (warned) return;
    warned = true;
    setTimeout(function () {
      ask({ title: 'Seu progresso não está sendo guardado', text: 'Este navegador bloqueou o espaço do Camino. Abra no Chrome ou no Safari, fora da aba anônima.', ok: 'ENTENDI', then: function () {} });
    }, 0);
  }

  // Regenera vidas com base no tempo decorrido.
  function regenHearts() {
    var r = CORE.regen(S.hearts, S.heartsTs, Date.now(), HEARTS_MAX, HEARTS_REGEN_MS);
    var changed = r.hearts !== S.hearts;
    S.hearts = r.hearts; S.heartsTs = r.ts;
    return changed;
  }
  function currentStreak() { return CORE.streakNow(S.streak, S.goalMetDate, todayStr()); }

  // ===========================================================
  //  Estado em memória (persistente + runtime da lição)
  // ===========================================================
  var S = load();
  regenHearts();

  // runtime (não persiste)
  S.screen = S.onboarded ? 'home' : 'onboarding';
  S.goalJustMet = false; // meta diária acabou de ser batida? (comemoração)
  S.obStep = window.CAMINO_COURSE_CHOSEN ? 1 : 0;       // passo do onboarding
  S.obGoal = S.dailyGoalXp; // seleção temporária de meta no onboarding
  S.homeLevel = null; // nível em foco na home (null = nível atual)
  S.guideTab = 'pocket'; // aba "Bolso": 'pocket' | 'verses' | 'story'
  S.draft = null;        // testemunho em montagem: { step, voice, picks }
  S.versesShown = {};    // versículos com a tradução revelada (id → true)
  S.levelUpIdx = 0;   // nível recém-concluído (tela de level-up)
  S.cur = null;       // índice global da lição em curso (-1 = desafio diário)
  S.daily = false;    // estamos no desafio diário?
  S.review = false;   // estamos numa sessão de revisão espaçada?
  S.replay = false;   // estamos refazendo uma lição já concluída?
  S.speakStatus = 'idle'; // idle | listening | done (exercício de fala)
  S.speakHeard = '';      // transcrição reconhecida
  S.speakHits = null;     // acertos por palavra (feedback de pronúncia)
  S.speakAcc = 0;         // precisão da fala (0..1)
  S.speakAwarded = false; // já contou o acerto deste exercício de fala?
  S.skipped = 0;          // exercícios de fala pulados (não contam na precisão)
  S.sit = null;           // situação em treino (id)
  S.pending = null;       // sessão barrada por falta de vidas: { kind, gi }
  S.speakMode = null;     // 'fallback' quando não há reconhecimento de voz
  S.matchSelLeft = null;  // pareamento: coluna esquerda selecionada
  S.matchDone = [];       // pareamento: índices já casados
  S.matchOrderR = null;   // pareamento: ordem (embaralhada) da coluna direita
  S.optOrder = null;      // ordem embaralhada das alternativas (mcq/cloze)
  S.dialogTurn = 0;       // diálogo: turno atual
  S.dialogAllOk = true;   // diálogo: acertou todos os turnos até aqui?
  S.talkOpen = false;     // diálogo falado: opções à mostra neste turno?
  S.talkTries = 0;        // diálogo falado: tentativas neste turno
  S.dialogPath = [];      // diálogo: turnos já percorridos [{ t, sel }] (ramificação)
  S.activeExercises = []; // exercícios da sessão em curso
  S.exIndex = 0;
  S.selected = null;
  S.checked = false;
  S.lastOk = false;
  S.correct = 0;
  S.bank = [];
  S.answer = [];
  S.gainedXp = 0;
  S.gainedGems = 0;
  S.shakeKey = 0;
  ensureDaily();

  // ---- Espanhol do destino: voz, moeda e palavras do país ----
  function place() { return PLACES.list.find(function (p) { return p.id === S.place; }) || null; }
  function placeLangs() { var p = place(); return p ? p.langs.concat(PLACES.fallback) : PLACES.fallback; }
  var TURNS = [];
  Object.keys(LESSON_BY_ID).forEach(function (id) {
    LESSON_BY_ID[id].exercises.forEach(function (ex) {
      (ex.turns || []).forEach(function (t) { TURNS.push({ t: t, npc: t.npc, npcPt: t.npcPt, options: t.options, optionsPt: t.optionsPt }); });
    });
  });
  function localizeDialogs() {
    var p = place() || PLACES.list.find(function (x) { return x.id === PLACES.home; });
    var home = PLACES.list.find(function (x) { return x.id === PLACES.home; });
    var swap = function (i) {
      return function (s) { return s.replace(home.cafe[i], p.cafe[i]).replace(home.taxi[i], p.taxi[i]).split(home.coin[i]).join(p.coin[i]); };
    };
    var es = swap(0), pt = swap(1);
    TURNS.forEach(function (o) {
      o.t.npc = es(o.npc); o.t.npcPt = pt(o.npcPt); o.t.options = o.options.map(es); o.t.optionsPt = o.optionsPt.map(pt);
    });
  }
  localizeDialogs();
  function placeOptions(sel) {
    var group = '';
    return '<option value="">Ainda não sei</option>' + PLACES.list.map(function (p) {
      var open = '';
      if ((p.group || '') !== group) {
        open = (group ? '</optgroup>' : '') + '<optgroup label="' + esc(p.group) + '">';
        group = p.group;
      }
      return open + '<option value="' + p.id + '"' + (p.id === sel ? ' selected' : '') + '>' + p.flag + ' ' + esc(p.name) + '</option>';
    }).join('') + (group ? '</optgroup>' : '');
  }

  // Opções de meta diária (XP/dia ≈ minutos).
  var GOALS = [
    { xp: 20,  label: 'Casual',  mins: '5 min/dia' },
    { xp: 50,  label: 'Regular', mins: '10 min/dia' },
    { xp: 100, label: 'Sério',   mins: '15 min/dia' },
    { xp: 150, label: 'Intenso', mins: '20 min/dia' },
  ];

  function set(patch) { Object.assign(S, patch); persist(); render(); }

  // ===========================================================
  //  Helpers de UI
  // ===========================================================
  function esc(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmt(n) { try { return n.toLocaleString('pt-BR'); } catch (e) { return '' + n; } }
  function svg(path, size, color) {
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="' + color + '">' +
      '<path d="' + path + '"></path></svg>';
  }
  // Gema (moeda). Path próprio (não está no conjunto de ícones do currículo).
  var GEM = 'M6,2L2,8L12,22L22,8L18,2H6M9.5,4H14.5L16.5,7H7.5L9.5,4M5.43,7L7,4.5L8.5,7H5.43M11,9H13L12,18.5L11,9M9,9L9.9,17L4.3,9H9M15,9H19.7L14.1,17L15,9Z';
  function gemIcon(size, color) { return svg(GEM, size, color || '#22B8CF'); }

  // Anel de progresso (SVG) para a meta diária.
  function ring(pct, color, size) {
    var r = (size - 8) / 2, c = 2 * Math.PI * r, off = c * (1 - Math.max(0, Math.min(1, pct / 100)));
    var cx = size / 2;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="#EEF1F6" stroke-width="6"></circle>' +
      '<circle cx="' + cx + '" cy="' + cx + '" r="' + r + '" fill="none" stroke="' + color + '" stroke-width="6" ' +
      'stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" ' +
      'transform="rotate(-90 ' + cx + ' ' + cx + ')"></circle></svg>';
  }

  // Mascote "Paloma" (pomba com auréola). mood: 'happy' | 'sad'
  function mascot(size, mood) {
    var eye = mood === 'sad'
      ? '<path d="M58 38 q3 4 6 0" fill="none" stroke="#20293B" stroke-width="2.6" stroke-linecap="round"></path>'
      : '<circle cx="64" cy="34" r="3.3" fill="#20293B"></circle><circle cx="65.1" cy="32.9" r="1" fill="#fff"></circle>';
    return '<svg viewBox="0 0 100 100" width="' + size + '" height="' + size + '">' +
      '<ellipse cx="50" cy="15" rx="19" ry="5.5" fill="none" stroke="#FFCF8C" stroke-width="3"></ellipse>' +
      '<path d="M14 62 L4 56 L17 50 Z" fill="#EEF2FA" stroke="#CFD6E5" stroke-width="2"></path>' +
      '<ellipse cx="52" cy="61" rx="29" ry="25" fill="#FFFFFF" stroke="#CFD6E5" stroke-width="2.5"></ellipse>' +
      '<path d="M40 52 q18 8 34 0 l-2 8 q-15 6 -30 0 Z" fill="#D32536"></path>' +
      '<path d="M58 52 q22 5 18 26 q-14 2 -22 -11 Z" fill="#F7FAFF" stroke="#CFD6E5" stroke-width="2"></path>' +
      '<circle cx="58" cy="37" r="18" fill="#FFFFFF" stroke="#CFD6E5" stroke-width="2.5"></circle>' +
      '<path d="M75 37 L88 40 L75 44 Z" fill="#E8A13C"></path>' + eye + '</svg>';
  }


  function heartsColor(h) { return h <= 1 ? '#D32536' : (h <= 2 ? '#E8A13C' : '#D32536'); }

  // Uma conquista foi conquistada?
  function achEarned(a) {
    if (a.kind === 'lessons') return S.progress >= a.n;
    if (a.kind === 'streak') return S.bestStreak >= a.n;
    if (a.kind === 'xp') return S.totalXp >= a.n;
    if (a.kind === 'level') {
      var i = DATA.levels.findIndex(function (lv) { return lv.id === a.n; });
      return i >= 0 && levelDone(i);
    }
    return false;
  }
  // nº de conquistas desbloqueadas
  function medalsCount() {
    return DATA.achievements.filter(achEarned).length;
  }

  // ===========================================================
  //  Telas
  // ===========================================================

  // ---- Onboarding (primeira execução) ----
  function obDots(step) {
    var html = '<div class="ob-dots">';
    for (var i = 0; i < 4; i++) {
      html += '<i class="' + (i === step ? 'on' : (i < step ? 'done' : '')) + '"></i>';
    }
    return html + '</div>';
  }

  function viewOnboarding() {
    var step = S.obStep;
    var html = '<div class="onboarding">' + obDots(step);

    if (step === 0) {
      html += '<div class="ob-body">' +
        '<div class="pop" style="margin-bottom:8px;">' + mascot(150, 'happy') + '</div>' +
        '<h1 class="ob-title">Olá! Eu sou a Paloma 🕊️</h1>' +
        '<p class="ob-text">Vou te ajudar a se virar na viagem, puxar conversa e compartilhar sua fé. <b>O que você quer aprender?</b></p>' +
        '</div>' +
        '<div class="ob-cta ob-two">' + Object.keys(COURSES).map(function (id) {
          return '<button class="btn-3d go" data-act="obCourse" data-id="' + id + '">' + COURSES[id].title.toUpperCase() + '</button>';
        }).join('') + '<p class="page-s">Dá para trocar quando quiser.</p></div>';
    } else if (step === 1) {
      html += '<div class="ob-body">' +
        '<div style="margin-bottom:6px;">' + mascot(96, 'happy') + '</div>' +
        '<h1 class="ob-title">Como posso te chamar?</h1>' +
        '<p class="ob-text">Vou usar seu nome pra te incentivar pelo caminho.</p>' +
        '<input id="ob-name" class="ob-input" type="text" inputmode="text" autocomplete="given-name" ' +
        'maxlength="24" aria-label="Seu nome" placeholder="Seu nome" value="' + esc(S.name === 'Lucas' && !S.onboarded ? '' : S.name) + '">' +
        '</div>' +
        '<div class="ob-cta"><button class="btn-3d" data-act="obName" style="background:#0C7C22;box-shadow:0 4px 0 #075416;">CONTINUAR</button></div>';
    } else if (step === 2) {
      html += '<div class="ob-body">' +
        '<div style="margin-bottom:6px;">' + mascot(96, 'happy') + '</div>' +
        '<h1 class="ob-title">Para onde você vai?</h1>' +
        '<p class="ob-text">Eu uso o ' + COURSE.name + ' de lá e mostro primeiro o que você vai precisar.</p>' +
        '<label class="ob-label" for="ob-place">País</label>' +
        '<select id="ob-place" class="ob-input">' + placeOptions(S.place) + '</select>' +
        '<label class="ob-label" for="ob-trip">Data da viagem</label>' +
        '<input id="ob-trip" class="ob-input" type="date" min="' + todayStr() + '" value="' + (S.trip || '') + '">' +
        '</div>' +
        '<div class="ob-cta"><button class="btn-3d go" data-act="obTrip">CONTINUAR</button></div>';
    } else {
      html += '<div class="ob-body" style="justify-content:flex-start;padding-top:8px;">' +
        '<h1 class="ob-title">Qual sua meta diária?</h1>' +
        '<p class="ob-text">Você pode mudar depois no perfil.</p>' +
        '<div class="ob-goals">';
      GOALS.forEach(function (g) {
        var sel = S.obGoal === g.xp;
        html += '<button class="ob-goal' + (sel ? ' sel' : '') + '" aria-pressed="' + sel + '" data-act="obGoal" data-xp="' + g.xp + '">' +
          '<div class="g-left"><span class="g-label">' + g.label + (g.xp === 50 ? ' · recomendado' : '') + '</span>' +
          '<span class="g-mins">' + g.mins + '</span></div>' +
          '<span class="g-xp">' + g.xp + ' XP</span></button>';
      });
      html += '</div></div>' +
        '<div class="ob-cta"><button class="btn-3d" data-act="obFinish" style="background:#0C7C22;box-shadow:0 4px 0 #075416;">COMEÇAR A TRILHA</button></div>';
    }

    html += '</div>';
    return html;
  }

  function topbar() {
    var st = currentStreak();
    return '<div class="topbar">' +
      '<button class="where" data-act="askCourse" aria-label="' + COURSE.title + (place() ? ', destino ' + esc(place().name) : '') + '. Trocar idioma">' +
      (place() ? '<span aria-hidden="true">' + place().flag + '</span> ' : '') + COURSE.title + svg('M7.41,8.58L12,13.17L16.59,8.58L18,10L12,16L6,10L7.41,8.58Z', 20, '#5C667B') + '</button>' +
      '<div class="pill streak" role="img" aria-label="Ofensiva: ' + st + (st === 1 ? ' dia' : ' dias') + '">' + svg(IC.flame, 15, '#E8730C') + '<span>' + st + '</span></div>' +
      '<div class="pill medals" role="img" aria-label="Vidas: ' + S.hearts + ' de ' + HEARTS_MAX + '">' + svg(IC.heart, 15, '#D32536') + '<span>' + S.hearts + '</span></div>' +
      '</div>';
  }

  // ---- Trocar de curso ----
  function readState(id) { try { return JSON.parse(localStorage.getItem(COURSES[id].key)) || {}; } catch (e) { return {}; } }
  function otherIds() { return Object.keys(COURSES).filter(function (id) { return id !== COURSE.id; }); }
  function chooseCourse(id) { try { localStorage.setItem('camino.course', id); } catch (e) {} }
  function switchCourse(id) {
    persist();
    try { localStorage.setItem(COURSES[id].key, JSON.stringify(CORE.withShared(readState(id), snapshot()))); } catch (e) { toast('Não consegui trocar de idioma neste navegador'); return; }
    chooseCourse(id);
    location.reload();
  }
  function askCourse() {
    S.newsDay = 'done'; persist();
    ask({ title: 'O que você quer estudar agora?', text: 'Cada idioma guarda o seu lugar. A meta e a ofensiva são as mesmas.', then: function (id) { if (id && id !== COURSE.id) switchCourse(id); },
      choices: Object.keys(COURSES).map(function (id) {
        var n = id === COURSE.id ? S.progress : (readState(id).progress || 0);
        return { v: id, label: COURSES[id].title, sub: n ? plural(n, 'lição feita', 'lições feitas') : 'Começar do zero', on: id === COURSE.id };
      }) });
  }

  var CHEVRON = 'M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z';
  function suggestion(act, icon, color, bg, title, sub) {
    return '<button class="daily" data-act="' + act + '"><div class="d-ic" style="background:' + bg + ';">' + svg(icon, 22, color) + '</div>' +
      '<div class="d-mid"><div class="d-t">' + title + '</div><div class="d-s">' + sub + '</div></div>' + svg(CHEVRON, 22, color) + '</button>';
  }

  // O que fazer agora: uma ação principal (próxima lição) e, no máximo, uma sugestão.
  function todayCard() {
    ensureDaily();
    var goal = S.dailyGoalXp || 50;
    var pct = Math.min(100, Math.round((S.xpToday / goal) * 100));
    var met = S.xpToday >= goal;
    var next = TRAIL[S.progress];
    var html = '<section class="hero"><div class="hero-top"><div class="mascot">' + mascot(56, 'happy') + '</div>' +
      '<div class="hero-mid"><h1 class="t1">' + esc(TXT.hi(S.name)) + '</h1>' +
      '<div class="t2">' + (met ? 'Meta de hoje concluída 🎉' : S.xpToday + ' de ' + goal + ' XP hoje') + '</div>' +
      '<div class="goalbar" role="progressbar" aria-label="Meta de hoje" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%;"></i></div></div></div>';
    if (next) {
      html += '<div class="hero-next">Próxima lição: <b>' + esc(next.lesson.title) + '</b></div>' +
        '<button class="btn-3d go" data-act="start" data-gi="' + S.progress + '">' + (savedAt(S.progress) ? 'CONTINUAR' : 'COMEÇAR') + '</button>';
    } else {
      html += '<div class="hero-next">Você concluiu a trilha inteira. ' + TXT.congrats + '</div>' +
        '<button class="btn-3d go" data-act="practice">REVISAR</button>';
    }
    html += '</section>';

    var due = srsDue().length;
    var days = daysToTrip(), sit = days != null && days >= 0 && days <= 30 ? nextTripSituation() : null;
    if (S.newsDay && S.newsDay === todayStr()) {
      html += suggestion('askCourse', IC.earth, '#6A1FC7', '#F5F0FF', 'Novidade: agora tem inglês', 'Toque para conhecer. Seu ' + COURSE.name + ' continua aqui');
    } else if (sit) {
      html += suggestion('startSit" data-id="' + sit.id, IC.plane, '#2B63D4', '#E5EEFF',
        days === 0 ? 'É hoje! Boa viagem' : (days === 1 ? 'Falta 1 dia para a viagem' : 'Faltam ' + days + ' dias para a viagem'),
        'Treine agora: ' + esc(sit.title));
    } else if (S.progress > 0 && S.dailyDoneDate !== todayStr()) {
      html += suggestion('startDaily', IC.flame, '#A84B05', '#FFF1E0', 'Desafio do dia', 'Revisão rápida, sem perder vidas');
    } else if (due > 0) {
      html += suggestion('startReview', IC.book, '#2B63D4', '#E5F0FF', 'Revisão', due + (due === 1 ? ' item para fixar' : ' itens para fixar'));
    }
    return html;
  }

  function viewHome() {
    var pattern = [0, 46, 66, 46, 0, -46, -66, -46];
    var maxLevel = currentLevelIdx();
    var li = (S.homeLevel != null && S.homeLevel >= 0 && S.homeLevel <= maxLevel) ? S.homeLevel : maxLevel;
    var lv = DATA.levels[li];
    var b = LEVEL_BOUNDS[li];
    var doneInLevel = Math.max(0, Math.min(b.size, S.progress - b.start));

    var html = topbar();
    html += '<div class="scroll" style="padding:16px 18px 28px;">';

    html += todayCard();

    // nível em foco, com navegação entre os já abertos
    var pct = b.size ? Math.round((doneInLevel / b.size) * 100) : 0;
    html += '<div class="level-banner" style="background:' + lv.accentDk + ';">' +
      '<div class="lb-top">' +
      '<button class="lb-nav" aria-label="Nível anterior" ' + (li > 0 ? 'data-act="levelPrev"' : 'disabled') + '>' +
      svg('M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z', 22, '#fff') + '</button>' +
      '<div class="lb-mid"><h2 class="lb-name">' + esc(lv.name) + '</h2></div>' +
      '<button class="lb-nav" aria-label="Próximo nível" ' + (li < maxLevel ? 'data-act="levelNext"' : 'disabled') + '>' +
      svg(CHEVRON, 22, '#fff') + '</button>' +
      '</div>' +
      '<div class="lb-bar"><i style="width:' + pct + '%;"></i></div>' +
      '<div class="lb-foot"><span>' + doneInLevel + ' de ' + b.size + ' lições</span>' +
      '<button class="lb-all" data-act="goLevels">Ver todos os níveis</button></div>' +
      '</div>';

    // módulos do nível + nós
    lv.modules.forEach(function (mod) {
      html += '<div class="unit">';
      html += '<div class="unit-banner" style="background:' + mod.color + ';box-shadow:0 4px 0 ' + mod.shadow + ';">' +
        '<div style="flex:1;"><div class="label">' + esc(mod.theme) + '</div>' +
        '<h3 class="title">' + esc(mod.title) + '</h3></div>' +
        '<div class="ico">' + svg(IC[mod.icon], 22, '#fff') + '</div></div>';

      html += '<div class="nodes">';
      mod.lessons.forEach(function (l) {
        var gi = TRAIL.findIndex(function (t) { return t.lesson.id === l.id; });
        var isDone = gi < S.progress, isCurrent = gi === S.progress, locked = gi > S.progress;
        var color = locked ? 'var(--c-locked)' : mod.color;
        var shadow = locked ? 'var(--c-locked-dk)' : mod.shadow;
        var iconPath = locked ? IC.lock : IC[l.icon];
        var iconColor = locked ? '#5C667B' : '#fff';
        var off = pattern[(gi - b.start) % 8];

        html += '<div class="node-wrap' + (isCurrent ? ' current' : '') + '" style="transform:translateX(' + off + 'px);">';
        if (isCurrent) {
          html += '<div class="node-start-tip" style="border-color:' + mod.color + ';color:' + mod.color + ';">' + (savedAt(gi) ? 'CONTINUAR' : 'COMEÇAR') +
            '<span class="arrow" style="border-top-color:' + mod.color + ';"></span></div>';
        }
        // concluído e atual são clicáveis; concluído = refazer (revisão)
        var clickable = isCurrent || isDone;
        html += '<button class="node' + (isDone ? ' done' : '') + '" ' +
          (clickable ? 'data-act="start" data-gi="' + gi + '"' : 'disabled') +
          ' aria-label="' + esc(l.title) + (isDone ? ', concluída. Refazer' : (locked ? ', bloqueada' : '')) + '"' +
          ' style="background:' + color + ';box-shadow:0 6px 0 ' + shadow + ';">' +
          svg(iconPath, 34, iconColor) + '</button>';
        if (isDone) {
          html += '<div class="node-check">' + svg('M21,7L9,19L3.5,13.5L4.91,12.09L9,16.17L19.59,5.59L21,7Z', 13, '#fff') + '</div>';
        }
        // indicador "Aprenda": lição com material de introdução
        if (!locked && l.teach && l.teach.length) {
          html += '<div class="node-teach" title="Tem tela Aprenda">' + svg(IC.book, 12, '#5C19B1') + '</div>';
        }
        html += '<div class="node-name' + (locked ? ' off' : '') + '" aria-hidden="true">' + esc(l.title) + '</div></div>';
      });
      html += '</div></div>';
    });

    html += '</div>'; // scroll
    html += bottomnav('home');
    return html;
  }

  // ---- Situações: treino livre, sem perder vidas ----
  function daysToTrip() { return S.trip ? CORE.daysBetween(todayStr(), S.trip) : null; }
  function nextTripSituation() {
    var id = SITS.trip.find(function (x) { return !S.sitDone[x]; });
    return id ? LESSON_BY_ID[id] : null;
  }
  function viewSituations() {
    var html = topbar() + '<div class="scroll" style="padding:16px 18px 28px;">' +
      '<h1 class="page-t">Situações</h1>' +
      '<p class="page-s">Treine o que você vai precisar, em qualquer ordem. Aqui você não perde vidas.</p>';
    SITS.groups.forEach(function (g) {
      html += '<h2 class="sit-group">' + esc(g.title) + '</h2>';
      g.items.forEach(function (id) {
        var l = LESSON_BY_ID[id], done = !!S.sitDone[id];
        html += '<button class="sit" data-act="startSit" data-id="' + id + '"><span class="d-ic" style="background:' + g.bg + ';">' + svg(IC[l.icon] || IC[g.icon], 20, g.color) + '</span>' +
          '<span class="sit-t">' + esc(l.title) + '</span>' +
          (done ? '<span class="sit-ok">' + svg(IC.checkC, 18, '#0C7C22') + 'Feita</span>' : svg(CHEVRON, 22, '#5C667B')) + '</button>';
      });
    });
    return html + '</div>' + bottomnav('situations');
  }

  // ---- Visão geral dos níveis (a jornada inteira) ----
  function viewLevels() {
    var maxLevel = currentLevelIdx();
    var html = '<div class="lesson-head" style="justify-content:flex-start;gap:12px;">' +
      '<button class="iconbtn" data-act="goHome" aria-label="Voltar">' +
      svg('M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z', 24, '#5C667B') + '</button>' +
      '<h1 style="font-size:17px;font-weight:800;color:#20293B;">Sua jornada</h1></div>';

    html += '<div class="scroll" style="padding:6px 18px 28px;">';
    DATA.levels.forEach(function (lv, i) {
      var b = LEVEL_BOUNDS[i];
      var done = Math.max(0, Math.min(b.size, S.progress - b.start));
      var locked = i > maxLevel;
      var isCur = i === maxLevel;
      var pct = b.size ? Math.round((done / b.size) * 100) : 0;
      var bg = locked ? '#F4F6FB' : '#fff';
      var ring = locked ? '#E3E8F1' : lv.accent;
      var statusIco = levelDone(i)
        ? svg(IC.checkC, 22, lv.accent)
        : (locked ? svg(IC.lock, 20, '#5C667B') : svg(IC.flame, 20, lv.accent));
      html += '<button class="level-card" ' + (locked ? 'disabled' : 'data-act="openLevel" data-li="' + i + '"') +
        ' style="background:' + bg + ';border-color:' + (isCur ? lv.accent : '#E9EDF4') + ';">' +
        '<div class="lc-badge" style="background:' + (locked ? '#EEF1F6' : lv.accentDk) + ';color:' + (locked ? '#5C667B' : '#fff') + ';">' + esc(lv.short) + '</div>' +
        '<div class="lc-mid"><div class="lc-name" style="color:' + (locked ? '#5C667B' : '#20293B') + ';">' + esc(lv.name) + '</div>' +
        '<div class="lc-tag">' + esc(lv.tagline) + '</div>' +
        '<div class="lc-bar"><i style="width:' + pct + '%;background:' + ring + ';"></i></div></div>' +
        '<div class="lc-status">' + statusIco + '</div>' +
        '</button>';
    });
    html += '</div>' + bottomnav('home');
    return html;
  }

  // ---- Comemoração de subida de nível ----
  function viewLevelUp() {
    var lv = DATA.levels[S.levelUpIdx] || DATA.levels[0];
    var next = DATA.levels[S.levelUpIdx + 1];
    var html = '<div class="complete"><div class="confetti">';
    var palette = ['#D32536', '#2B63D4', '#8337EC', '#1AC136', '#E8A13C'];
    for (var i = 0; i < 26; i++) {
      var left = Math.round((i * 53 + 7) % 100);
      var size = 8 + (i % 3) * 3;
      var dur = (2.2 + (i % 4) * 0.4).toFixed(1);
      var delay = ((i % 6) * 0.3).toFixed(2);
      html += '<i style="left:' + left + '%;width:' + size + 'px;height:' + size + 'px;background:' +
        palette[i % palette.length] + ';animation-duration:' + dur + 's;animation-delay:' + delay + 's;"></i>';
    }
    html += '</div><div class="center">' +
      '<div class="pop levelup-badge" style="background:linear-gradient(135deg,' + lv.accent + ',' + lv.accentDk + ');">' +
      svg(IC.trophy, 64, '#fff') + '</div>' +
      '<div class="lu-kicker" style="color:' + lv.accent + ';">NÍVEL CONCLUÍDO</div>' +
      '<h1>' + esc(lv.name) + ' ✓</h1>' +
      '<div class="sub">' + (next
        ? 'Você desbloqueou o nível <b>' + esc(next.name) + '</b>. ' + TXT.next
        : 'Você concluiu toda a trilha, ' + esc(S.name) + '. ' + TXT.congrats) + '</div>' +
      '</div>' +
      '<div class="verify-wrap" style="position:relative;z-index:1;">' +
      '<button class="btn-3d" data-act="finishLevelUp" style="background:' + lv.accent + ';box-shadow:0 4px 0 ' + lv.accentDk + ';">' +
      (next ? 'CONTINUAR' : 'CONCLUIR') + '</button></div></div>';
    return html;
  }

  function bottomnav(active) {
    return '<nav class="bottomnav" aria-label="Principal">' +
      '<button class="navbtn ' + (active === 'home' ? 'active" aria-current="page' : '') + '" data-act="goHome">' +
      svg(IC.map, 26, active === 'home' ? '#D32536' : '#5C667B') + '<span>Trilha</span></button>' +
      '<button class="navbtn ' + (active === 'situations' ? 'active" aria-current="page' : '') + '" data-act="goSituations">' +
      svg(IC.chat, 26, active === 'situations' ? '#D32536' : '#5C667B') + '<span>Situações</span></button>' +
      '<button class="navbtn ' + (active === 'guide' ? 'active" aria-current="page' : '') + '" data-act="goGuide">' +
      svg(IC.book, 26, active === 'guide' ? '#D32536' : '#5C667B') + '<span>Bolso</span></button>' +
      '<button class="navbtn ' + (active === 'profile' ? 'active" aria-current="page' : '') + '" data-act="goProfile">' +
      svg(IC.account, 26, active === 'profile' ? '#D32536' : '#5C667B') + '<span>Perfil</span></button>' +
      '</nav>';
  }

  // O conjunto de exercícios em curso (lição normal ou desafio diário).
  function curEx() { return (S.activeExercises && S.activeExercises[S.exIndex]) || {}; }
  function curLessonLen() { return (S.activeExercises && S.activeExercises.length) || 1; }

  // Tela "aprenda" — introduz o vocabulário antes dos exercícios.
  function viewTeach() {
    var node = TRAIL[S.cur];
    var lesson = S.sit ? LESSON_BY_ID[S.sit] : (node ? node.lesson : null);
    var teach = (lesson && lesson.teach) || [];
    var spkPath = 'M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z';

    var html = '<div class="lesson-head">' +
      '<button class="iconbtn" data-act="close" aria-label="Fechar">' + svg('M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z', 24, '#5C667B') + '</button>' +
      '<h1 style="font-size:16px;font-weight:800;color:#20293B;">' + esc(lesson ? lesson.title : '') + '</h1></div>';

    html += '<div class="lesson-body">';
    html += '<div class="teach-head"><div class="mascot">' + mascot(58, 'happy') + '</div>' +
      '<div><div class="teach-title">Aprenda primeiro</div>' +
      '<div class="teach-sub">Toque para ouvir. Depois é só praticar!</div></div></div>';
    html += '<div class="teach-list">';
    teach.forEach(function (t) {
      html += '<button class="teach-item" data-act="speakText" data-text="' + esc(t.es) + '">' +
        '<div class="ti-ic">' + svg(spkPath, 22, '#8337EC') + '</div>' +
        '<div class="ti-tx"><div class="ti-es">' + esc(t.es) + '</div>' +
        '<div class="ti-pt">' + esc(t.pt) + '</div></div></button>';
    });
    html += '</div></div>';

    html += '<div class="footer"><div class="verify-wrap">' +
      '<button class="btn-3d" data-act="teachDone" style="background:#0C7C22;box-shadow:0 4px 0 #075416;">COMEÇAR</button>' +
      '</div></div>';
    return html;
  }

  var SPEAKER_PATH = 'M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z';
  // ---- Por que errei? ----
  // Dicionário espanhol → português montado com o que o próprio currículo ensina.
  var GLOSS = {};
  function gloss(text) { return GLOSS[normPhrase(text)] || ''; }
  function learn(es, pt) { var k = normPhrase(es); if (k && pt && !GLOSS[k]) GLOSS[k] = pt; }
  TRAIL.forEach(function (t) {
    (t.lesson.teach || []).forEach(function (w) { learn(w.es, w.pt); });
    t.lesson.exercises.forEach(function (ex) {
      if (ex.type === 'match') ex.pairs.forEach(function (p) { learn(p[0], p[1]); });
      if (ex.type === 'speak') learn(ex.es, ex.pt);
      if (ex.type === 'bank' && ex.bubblePt) learn(ex.solution.join(' '), ex.bubblePt);
    });
  });
  (DATA.pocket || []).forEach(function (g) { g.items.forEach(function (i) { learn(i.es, i.pt); }); });

  // Explica o erro em até duas frases: o que a resposta certa quer dizer e o que foi marcado.
  function whyWrong(ex) {
    var why = COURSE.why[EX_ID_OF.get(ex)];
    if (why) return why;
    var out = [];
    var opts = ex.options, right = ex.correct;
    if (ex.type === 'dialog') return ''; // a tradução aparece no próprio balão
    if (ex.type === 'mcq' && !optionsAreSpanish(ex)) {
      var quoted = /"([^"]+)"/.exec(ex.prompt || '');
      var es = (ex.audioEs || ex.bubblePt || (quoted && quoted[1]) || '').replace(/"/g, '');
      if (es && /signific|tradu/i.test(ex.prompt)) return '“' + es + '” quer dizer “' + ex.options[ex.correct].replace(/"/g, '') + '”.';
    }
    if (ex.type === 'cloze' && ex.pt) out.push('A frase quer dizer “' + ex.pt + '”.');
    else if (ex.type === 'bank' && ex.bubblePt) out.push('Quer dizer “' + ex.bubblePt + '”.');
    else if (ex.type === 'listen' && gloss(ex.audioEs)) out.push('Quer dizer “' + gloss(ex.audioEs) + '”.');
    else if (opts && gloss(opts[right])) out.push('Quer dizer “' + gloss(opts[right]) + '”.');
    if (opts && S.selected != null && ex.type !== 'pic' && gloss(opts[S.selected])) {
      out.push('Você marcou “' + opts[S.selected] + '”, que é “' + gloss(opts[S.selected]) + '”.');
    }
    return out.join(' ');
  }

  // Revisar nunca custa vida: errar faz parte de fixar.
  function heartsAtStake() { return !(S.daily || S.review || S.replay || S.sit || S.training); }
  function loseHeart() {
    if (!heartsAtStake()) return;
    S.hearts = Math.max(0, S.hearts - 1);
    if (S.hearts === HEARTS_MAX - 1) S.heartsTs = Date.now();
  }

  // As alternativas estão em espanhol? (então cabe botão de ouvir cada uma)
  function optionsAreSpanish(ex) {
    if (ex.optionsLang) return ex.optionsLang !== 'pt';
    if (ex.type === 'cloze' || ex.type === 'emoji') return true;
    if (ex.type === 'mcq') return !/signific|portugu/i.test(ex.prompt || '');
    return false;
  }
  // Alternativas (MCQ/cloze/emoji) na ordem embaralhada de S.optOrder.
  // data-i continua sendo o índice ORIGINAL, então a verificação não muda.
  function optionButtons(options, correct, spk) {
    var order = (S.optOrder && S.optOrder.length === options.length) ? S.optOrder
      : options.map(function (_, i) { return i; });
    var html = '<div class="mcq">';
    order.forEach(function (i) {
      var text = options[i];
      var bg = '#fff', border = '#CFD6E5', color = '#20293B';
      if (S.checked) {
        if (i === correct) { bg = '#E7FEEA'; border = '#1AC136'; color = '#08701A'; }
        else if (i === S.selected) { bg = '#FFF4E5'; border = '#E8A13C'; color = '#8E570B'; }
      } else if (i === S.selected) { bg = '#E5EEFF'; border = '#2B63D4'; color = '#0D378C'; } // selecionado = azul (não "errado")
      html += '<div class="opt-row">';
      html += '<button class="opt" ' + (S.checked ? 'disabled' : 'data-act="select" data-i="' + i + '" aria-pressed="' + (i === S.selected) + '"') +
        (spk ? ' lang="' + COURSE.lang + '"' : '') + ' style="background:' + bg + ';border-color:' + border + ';"><span style="color:' + color + ';">' +
        esc(text) + '</span></button>';
      if (spk) html += '<button class="opt-audio" data-act="speakOpt" data-text="' + esc(text) + '" aria-label="Ouvir: ' + esc(text) + '">' + svg(SPEAKER_PATH, 18, '#8337EC') + '</button>';
      html += '</div>';
    });
    return html + '</div>';
  }
  function optionsHtml(ex) { return optionButtons(ex.options, ex.correct, optionsAreSpanish(ex)); }

  // ---- Diálogo falado: responder em voz alta, a partir da ideia em português ----
  function canTalk() { return speechRecognitionAvailable() && navigator.onLine !== false; }
  function talking() { return S.talk && canTalk() && curEx().type === 'dialog'; }
  function talkSwitch() {
    if (!canTalk()) return '';
    return '<div class="seg talk-seg" role="group" aria-label="Como responder">' +
      [['0', 'Tocar'], ['1', 'Falar']].map(function (o) {
        var on = (o[0] === '1') === S.talk;
        return '<button class="seg-btn ' + (on ? 'on' : '') + '" aria-pressed="' + on + '" data-act="talkMode" data-i="' + o[0] + '">' + o[1] + '</button>';
      }).join('') + '</div>';
  }
  function goodAnswers(turn) { return turn.accept || [turn.correct]; }
  function viewTalk(turn) {
    var on = S.speakStatus === 'listening';
    var ideas = goodAnswers(turn).map(function (i) { return '“' + esc(turn.optionsPt[i]) + '”'; }).join(' ou ');
    return talkSwitch() + '<div class="talk"><p class="talk-idea">Diga em ' + COURSE.name + ':<b>' + ideas + '</b></p>' +
      '<button class="mic' + (on ? ' on' : '') + '" aria-label="Falar" data-act="micStart">' + svg('M12,2A3,3 0 0,1 15,5V11A3,3 0 0,1 9,11V5A3,3 0 0,1 12,2M19,11C19,14.53 16.39,17.44 13,17.93V21H11V17.93C7.61,17.44 5,14.53 5,11H7A5,5 0 0,0 12,16A5,5 0 0,0 17,11H19Z', 36, '#fff') + '</button>' +
      '<div class="mic-label" role="status">' + (on ? 'Ouvindo… fale agora' : (S.speakHeard ? 'Ouvi “' + esc(S.speakHeard) + '”. Tente de novo.' : 'Toque e fale')) + '</div>' +
      (S.talkOpen ? '<div class="talk-help">' + goodAnswers(turn).map(function (i) {
        return '<button class="pocket-item" data-act="speakOpt" data-text="' + esc(turn.options[i]) + '"><span class="pi-tx pi-es" lang="' + COURSE.lang + '">' + esc(turn.options[i]) + '</span>' + svg(SPEAKER_PATH, 18, '#8337EC') + '</button>';
      }).join('') + '</div>' : '<button class="speak-skip" data-act="talkHelp">Ver como se diz</button>') + '</div>';
  }
  // Compara a fala com as respostas do turno. Fala diferente não custa vida: pede de novo.
  function dialogHeard(alts) {
    var turn = curEx().turns[S.dialogTurn], best = { acc: 0, i: -1, heard: alts[0] || '' };
    turn.options.forEach(function (o, i) {
      var ev = speakEvaluate(alts, o);
      if (ev.acc > best.acc) best = { acc: ev.acc, i: i, heard: ev.heard };
    });
    S.speakStatus = 'idle';
    if (best.acc >= 0.6 && goodAnswers(turn).indexOf(best.i) >= 0) { S.speakHeard = ''; S.selected = best.i; verify(); return; }
    S.speakHeard = best.heard;
    S.talkTries += 1;
    if (S.talkTries >= 2) S.talkOpen = true;
    SFX.tap();
    render();
  }
  function resetTalk() { S.talkOpen = false; S.talkTries = 0; S.speakHeard = ''; S.speakStatus = 'idle'; }

  function bubblePt(turn, i) {
    return turn.optionsPt ? '<span class="dlg-pt">' + esc(turn.optionsPt[i]) + '</span>' : '';
  }

  function viewLesson() {
    var ex = curEx();
    var len = curLessonLen();
    var isMcq = ex.type === 'mcq';
    var isBank = ex.type === 'bank' || ex.type === 'listen';
    var isSpeak = ex.type === 'speak';
    var isCloze = ex.type === 'cloze';
    var isMatch = ex.type === 'match';
    var isGrammar = ex.type === 'grammar';
    var isPic = ex.type === 'pic';
    var isEmoji = ex.type === 'emoji';
    var isDialog = ex.type === 'dialog';
    var pct = Math.round(((S.exIndex + (S.checked ? 1 : 0)) / len) * 100);
    var hc = heartsColor(S.hearts);

    var html = '<div class="lesson-head">' +
      '<button class="iconbtn" data-act="close" aria-label="Fechar">' + svg('M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z', 24, '#5C667B') + '</button>' +
      '<div class="progress" role="progressbar" aria-label="Progresso da lição" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%;"></i></div>' +
      (heartsAtStake()
        ? '<div class="hearts" style="color:' + hc + ';">' + svg(IC.heart, 18, hc) + '<span>' + S.hearts + '</span></div>'
        : '<div class="hearts free">Sem perder vidas</div>') +
      '</div>';

    var shakeCls = (S.checked && !S.lastOk) ? ' style="animation:camShake 0.4s;"' : '';
    html += '<div class="lesson-body"' + shakeCls + '>';
    html += '<h1 class="prompt">' + esc(ex.prompt || '') + '</h1>';

    // áudio
    if (ex.audioEs) {
      html += '<div class="audio"><button class="play" data-act="speak" aria-label="Ouvir">' +
        svg('M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z', 30, '#fff') + '</button>';
      html += '<div style="flex:1;">';
      if (!ex.dictation) html += '<div class="es" lang="' + COURSE.lang + '">' + esc(ex.audioEs) + '</div>';
      else html += '<div class="hint">Toque para ouvir e monte a frase abaixo</div>';
      html += '<div class="wave">' +
        '<i style="height:11px;"></i><i style="height:20px;background:#B88DFF;"></i><i style="height:14px;"></i>' +
        '<i style="height:24px;background:#8337EC;"></i><i style="height:13px;"></i><i style="height:18px;background:#B88DFF;"></i></div>';
      html += '</div>';
      html += '<button class="slow" data-act="speakSlow">' +
        svg('M3,9V15H7L12,20V4L7,9H3M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23Z', 18, '#8337EC') + '<span>Lento</span></button>';
      html += '</div>';
    }

    // balão PT
    if (ex.bubblePt) {
      html += '<div class="bubble">' + mascot(58, 'happy') +
        '<div class="box"><div class="txt">' + esc(ex.bubblePt) + '</div><span class="tail"></span></div></div>';
    }

    // DIALOG (conversa de evangelização, multi-turnos)
    if (isDialog) {
      var dt = S.dialogTurn || 0;
      var turn = ex.turns[dt];
      var accountP = 'M12,4A4,4 0 0,1 16,8A4,4 0 0,1 12,12A4,4 0 0,1 8,8A4,4 0 0,1 12,4M12,14C16.42,14 20,15.79 20,18V20H4V18C4,15.79 7.58,14 12,14Z';
      html += '<div class="dlg-thread">';
      // turnos já percorridos (mostra a fala do interlocutor + a resposta escolhida)
      (S.dialogPath || []).forEach(function (step) {
        var pt = ex.turns[step.t];
        if (!pt) return;
        html += '<div class="dlg-row npc"><div class="dlg-av">' + svg(accountP, 18, '#5C667B') + '</div>' +
          '<div class="dlg-bubble">' + esc(pt.npc) + '</div></div>';
        html += '<div class="dlg-row me"><div class="dlg-bubble">' + esc(pt.options[step.sel]) + '</div></div>';
      });
      // turno atual: fala do interlocutor
      html += '<div class="dlg-row npc"><div class="dlg-av">' + svg(accountP, 18, '#5C667B') + '</div>' +
        '<div class="dlg-bubble">' + esc(turn.npc) +
        (turn.npcPt ? '<span class="dlg-pt">' + esc(turn.npcPt) + '</span>' : '') +
        '<button class="dlg-audio" aria-label="Ouvir" data-act="speakOpt" data-text="' + esc(turn.npc) + '">' + svg(SPEAKER_PATH, 16, '#5C667B') + '</button>' +
        '</div></div>';
      // se já respondeu, mostra a resposta escolhida/correta nesta volta
      if (S.checked) {
        var chosen = turn.options[S.selected];
        html += '<div class="dlg-row me"><div class="dlg-bubble' + (S.lastOk ? '' : ' wrong') + '">' + esc(chosen) + bubblePt(turn, S.selected) + '</div></div>';
        if (!S.lastOk) html += '<div class="dlg-row me"><div class="dlg-bubble">' + esc(turn.options[turn.correct]) + bubblePt(turn, turn.correct) + '</div></div>';
      }
      html += '</div>';
      if (!S.checked) html += talking() ? viewTalk(turn) : talkSwitch() + optionButtons(turn.options, turn.correct, true);
    }

    // EMOJI (mostra a imagem; escolha a palavra)
    if (isEmoji) {
      html += '<div class="emoji-prompt">' + esc(ex.emoji) + '</div>';
      html += optionsHtml(ex);
    }

    // PIC (toque na imagem / emoji)
    if (isPic) {
      var spkP = 'M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z';
      html += '<div class="pic-word"><button class="play sm" data-act="speak" aria-label="Ouvir">' + svg(spkP, 26, '#fff') + '</button>' +
        '<div class="es" lang="' + COURSE.lang + '">' + esc(ex.es) + '</div></div>';
      var pOrder = (S.optOrder && S.optOrder.length === ex.options.length) ? S.optOrder : ex.options.map(function (_, i) { return i; });
      html += '<div class="pic-grid">';
      pOrder.forEach(function (i) {
        var border = '#CFD6E5';
        if (S.checked) { if (i === ex.correct) border = '#1AC136'; else if (i === S.selected) border = '#E8A13C'; }
        else if (i === S.selected) border = '#8337EC';
        html += '<button class="pic-opt" ' + (S.checked ? 'disabled' : 'data-act="select" data-i="' + i + '"') +
          ' style="border-color:' + border + ';">' + esc(ex.options[i]) + '</button>';
      });
      html += '</div>';
    }

    // GRAMMAR (carta de regra)
    if (isGrammar) {
      html += '<div class="grammar"><div class="gr-title">' + esc(ex.title) + '</div>';
      if (ex.body) html += '<div class="gr-body">' + esc(ex.body) + '</div>';
      html += '<div class="gr-table">';
      ex.rows.forEach(function (r) {
        html += '<div class="gr-row"><span class="gr-a">' + esc(r[0]) + '</span>' +
          '<span class="gr-b">' + esc(r[1]) + '</span></div>';
      });
      html += '</div>';
      if (ex.example) html += '<div class="gr-example">' + esc(ex.example) + '</div>';
      html += '</div>';
    }

    // SPEAK (pronúncia / fala)
    if (isSpeak) {
      var st = S.speakStatus || 'idle';
      var micPath = 'M12,2A3,3 0 0,1 15,5V11A3,3 0 0,1 9,11V5A3,3 0 0,1 12,2M19,11C19,14.53 16.39,17.44 13,17.93V21H11V17.93C7.61,17.44 5,14.53 5,11H7A5,5 0 0,0 12,16A5,5 0 0,0 17,11H19Z';
      var spkPath = 'M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z';
      html += '<div class="speak">';
      html += '<div class="speak-phrase"><button class="play sm" data-act="speak" aria-label="Ouvir">' + svg(spkPath, 26, '#fff') + '</button>' +
        '<div style="flex:1;"><div class="es">' + esc(ex.es) + '</div>' +
        (ex.pt ? '<div class="hint">' + esc(ex.pt) + '</div>' : '') + '</div></div>';
      if (S.speakMode === 'fallback') {
        html += '<div class="mic-label">' + (S.speakOffline ? 'Sem internet, não consigo corrigir a sua fala.' : 'Seu navegador não reconhece voz aqui.') + ' Ouça e repita em voz alta.</div>';
        if (!S.checked) html += '<button class="btn-3d" data-act="speakSelfOk" style="margin-top:6px;background:#8337EC;box-shadow:0 4px 0 #6A1FC7;">JÁ REPETI EM VOZ ALTA</button>';
      } else if (!S.checked) {
        html += '<button class="mic' + (st === 'listening' ? ' on' : '') + '" aria-label="Falar" data-act="micStart">' + svg(micPath, 36, '#fff') + '</button>';
        html += '<div class="mic-label">' + (st === 'listening' ? 'Ouvindo… fale agora 🎤' : 'Toque no microfone e fale') + '</div>';
        html += '<button class="speak-skip" data-act="speakSkip">Não consigo falar agora</button>';
      }
      if (S.checked && S.speakMode !== 'fallback') {
        // feedback palavra por palavra
        var tw = ex.es.split(/\s+/);
        html += '<div class="speak-eval">';
        tw.forEach(function (w, idx) {
          var hit = S.speakHits && S.speakHits[idx];
          html += '<span class="sw ' + (hit ? 'ok' : 'no') + '">' + esc(w) + '</span> ';
        });
        html += '</div>';
        html += '<div class="speak-acc">Precisão: ' + Math.round((S.speakAcc || 0) * 100) + '%</div>';
        if (S.speakHeard) html += '<div class="mic-result">Você disse: <b>' + esc(S.speakHeard) + '</b></div>';
        html += '<button class="speak-skip" data-act="speakRetry">🎤 Tentar de novo</button>';
      } else if (S.checked && S.speakMode === 'fallback') {
        html += '<div class="mic-result">Você confirmou que repetiu em voz alta ✓</div>';
      }
      html += '</div>';
    }

    // CLOZE (preencher a lacuna)
    if (isCloze) {
      var filled = S.selected != null ? ex.options[S.selected] : '_____';
      var sentenceHtml = esc(ex.sentence).replace('___', '<span class="cloze-blank' + (S.selected != null ? ' filled' : '') + '">' + esc(filled) + '</span>');
      html += '<div class="cloze-sentence">' + sentenceHtml + '</div>';
      if (ex.pt) html += '<div class="cloze-hint">' + esc(ex.pt) + '</div>';
      html += optionsHtml(ex);
    }

    // MATCH (pareamento)
    if (isMatch) {
      var order = (S.matchOrderR && S.matchOrderR.length === ex.pairs.length) ? S.matchOrderR
        : (S.matchOrderR = shuffledIdx(ex.pairs.length));
      var done = S.matchDone || [];
      html += '<div class="match"><div class="match-col">';
      ex.pairs.forEach(function (p, i) {
        var m = done.indexOf(i) >= 0, sel = S.matchSelLeft === i;
        html += '<button class="match-chip' + (m ? ' matched' : '') + (sel ? ' sel' : '') + '" ' +
          (m ? 'disabled' : 'data-act="matchLeft" data-i="' + i + '"') + '>' + esc(p[0]) + '</button>';
      });
      html += '</div><div class="match-col">';
      order.forEach(function (i) {
        var m = done.indexOf(i) >= 0;
        html += '<button class="match-chip right' + (m ? ' matched' : '') + '" ' +
          (m ? 'disabled' : 'data-act="matchRight" data-i="' + i + '"') + '>' + esc(ex.pairs[i][1]) + '</button>';
      });
      html += '</div></div>';
    }

    // MCQ
    if (isMcq) {
      html += optionsHtml(ex);
    }

    // word bank
    if (isBank) {
      html += '<div><div class="answer-line">';
      S.answer.forEach(function (it) {
        html += '<button class="chip" ' + (S.checked ? 'disabled' : 'data-act="bankRemove" data-id="' + it.id + '"') + '>' + esc(it.w) + '</button>';
      });
      html += '</div><div class="bank-pool">';
      S.bank.forEach(function (it) {
        html += '<button class="chip" ' + (S.checked ? 'disabled' : 'data-act="bankAdd" data-id="' + it.id + '"') + '>' + esc(it.w) + '</button>';
      });
      html += '</div></div>';
    }

    html += '</div>'; // lesson-body

    // footer / verificar
    var canVerify = (isMcq || isCloze || isPic || isEmoji || isDialog) ? S.selected !== null : (isBank ? S.answer.length > 0 : false);
    var enabled = S.checked || canVerify;
    var footerBg = !S.checked ? '#fff' : (S.lastOk ? '#E7FEEA' : '#FFF4E5');
    var correctAnswer = '';
    if (isSpeak || isPic) correctAnswer = ex.es;
    else if (isMcq || isCloze || isEmoji) correctAnswer = ex.options ? ex.options[ex.correct] : '';
    else if (isDialog) correctAnswer = ''; // a resposta certa já aparece no chat
    else if (isMatch) correctAnswer = '';
    else correctAnswer = ex.solution ? ex.solution.join(' ') : '';

    html += '<div class="footer">';
    if (S.checked) {
      var fg = S.lastOk ? '#08701A' : '#8E570B';
      var icon = S.lastOk ? IC.checkC : IC.alert;
      var title = S.lastOk ? (isSpeak ? TXT.said : (isMatch ? TXT.match : TXT.good)) : (isSpeak ? 'Continue praticando — imite o áudio' : (isDialog ? 'Quase! Veja uma boa resposta' : 'Quase! A resposta é'));
      html += '<div class="feedback" style="background:' + footerBg + ';">' +
        '<div class="ttl" style="color:' + fg + ';">' + svg(icon, 22, fg) + '<span>' + title + '</span></div>' +
        (correctAnswer ? '<div class="msg" style="color:' + fg + ';">' + esc(correctAnswer) + '</div>' : '') +
        (!S.lastOk && !isSpeak && whyWrong(ex) ? '<div class="why">' + esc(whyWrong(ex)) + '</div>' : '') + '</div>';
      // barra de contagem do avanço automático (não no speak, que permite repetir)
      if (!isSpeak && S.lastOk) {
        html += '<div class="autobar" style="background:' + footerBg + ';"><i style="background:' + fg +
          ';animation-duration:' + autoAdvanceDelay() + 'ms;"></i></div>';
      }
    }
    // speak/match antes de concluir não têm botão (a ação é o microfone / parear)
    var showBtn = !((isSpeak || isMatch || talking()) && !S.checked);
    if (isGrammar) {
      // carta de regra: só "ENTENDI" para avançar (instrucional, sem verificar)
      html += '<div class="verify-wrap">' +
        '<button class="btn-3d" data-act="next" style="color:#fff;background:#0C7C22;box-shadow:0 4px 0 #075416;">ENTENDI</button></div>';
    } else if (showBtn) {
      var vBg = !enabled ? '#E3E8F1' : (S.checked && !S.lastOk ? '#94590B' : '#0C7C22');
      var vColor = !enabled ? '#5C667B' : '#fff';
      var vShadow = !enabled ? '#C2CADB' : (S.checked && !S.lastOk ? '#6E4106' : '#075416');
      var vLabel = S.checked ? 'CONTINUAR' : 'VERIFICAR';
      var vAct = enabled ? (S.checked ? 'next' : 'verify') : '';
      html += '<div class="verify-wrap" style="background:' + footerBg + ';">' +
        '<button class="btn-3d" ' + (enabled ? 'data-act="' + vAct + '"' : 'disabled') +
        ' style="color:' + vColor + ';background:' + vBg + ';box-shadow:0 4px 0 ' + vShadow + ';">' + vLabel + '</button></div>';
    } else {
      html += '<div class="verify-wrap" style="background:' + footerBg + ';"></div>';
    }
    html += '</div>';

    return html;
  }

  function viewComplete() {
    // cartas de gramática são instrucionais; não contam na precisão
    var gradable = (S.activeExercises || []).filter(function (e) { return e.type !== 'grammar'; }).length - S.skipped;
    var accuracy = gradable > 0 ? Math.round((S.correct / gradable) * 100) : 100;
    var palette = ['#D32536', '#2B63D4', '#8337EC', '#1AC136', '#E8A13C'];

    var html = '<div class="complete"><div class="confetti">';
    for (var i = 0; i < 22; i++) {
      var left = Math.round((i * 53 + 7) % 100);
      var size = 8 + (i % 3) * 3;
      var dur = (2.4 + (i % 4) * 0.4).toFixed(1);
      var delay = ((i % 6) * 0.35).toFixed(2);
      html += '<i style="left:' + left + '%;width:' + size + 'px;height:' + size + 'px;background:' +
        palette[i % palette.length] + ';animation-duration:' + dur + 's;animation-delay:' + delay + 's;"></i>';
    }
    html += '</div>';

    html += '<div class="center"><div class="pop">' + mascot(132, 'happy') + '</div>' +
      '<h1>' + (S.daily ? TXT.daily : (S.sit || S.training ? TXT.good : (S.review || S.replay) ? TXT.review : TXT.lesson)) + '</h1>' +
      '<div class="sub">Você acertou ' + S.correct + ' de ' + gradable + ' · siga firme na missão!</div>' +
      '<div class="stat-cards">' +
      '<div class="stat-card" style="border-color:#FFE8C9;"><div class="cap" style="background:#94590B;">XP GANHO</div>' +
      '<div class="val" style="color:#8E570B;">' + svg(IC.star, 18, '#E8A13C') + '+' + S.gainedXp + '</div></div>' +
      '<div class="stat-card" style="border-color:#C9F0F6;"><div class="cap" style="background:#0B7285;">GEMAS</div>' +
      '<div class="val" style="color:#0B6E7E;">' + gemIcon(18, '#0F9FB5') + '+' + S.gainedGems + '</div></div>' +
      '<div class="stat-card" style="border-color:#CCFED5;"><div class="cap" style="background:#0C7C22;">PRECISÃO</div>' +
      '<div class="val" style="color:#08701A;">' + svg(IC.checkC, 18, '#1AC136') + accuracy + '%</div></div>' +
      '</div></div>';

    html += '<div class="verify-wrap" style="position:relative;z-index:1;">' +
      '<button class="btn-3d" data-act="finish" style="background:#0C7C22;box-shadow:0 4px 0 #075416;">CONTINUAR</button></div>';
    html += '</div>';
    return html;
  }

  function minutesToHeart() {
    return Math.max(1, Math.ceil((S.heartsTs + HEARTS_REGEN_MS - Date.now()) / 60000));
  }

  function viewLives() {
    var html = '<div class="lives"><div class="lesson-head">' +
      '<button class="iconbtn" data-act="close" aria-label="Fechar">' + svg('M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z', 24, '#5C667B') + '</button></div>';

    html += '<div class="center"><div style="position:relative;" class="pop">' + mascot(132, 'sad') +
      '<div class="badge-heart">' +
      svg('M12.1,18.55L12,18.65L11.89,18.55C7.14,14.24 4,11.39 4,8.5C4,6.5 5.5,5 7.5,5C9.04,5 10.54,6 11.07,7.36H12.93C13.46,6 14.96,5 16.5,5C18.5,5 20,6.5 20,8.5C20,11.39 16.86,14.24 12.1,18.55M16.5,3C14.76,3 13.09,3.81 12,5.08C10.91,3.81 9.24,3 7.5,3C4.42,3 2,5.41 2,8.5C2,12.27 5.4,15.36 10.55,20.03L12,21.35L13.45,20.03C18.6,15.36 22,12.27 22,8.5C22,5.41 19.58,3 16.5,3M9.1,8L8,9.1L10.9,12L8,14.9L9.1,16L12,13.1L14.9,16L16,14.9L13.1,12L16,9.1L14.9,8L12,10.9L9.1,8Z', 22, '#D32536') +
      '</div></div>' +
      '<h1>' + TXT.noLives + '</h1>' +
      '<div class="sub">' + (S.hearts > 0 ? 'Você já recuperou ' + S.hearts + (S.hearts === 1 ? ' vida.' : ' vidas.') + ' Pode continuar!'
        : 'A próxima vida chega em cerca de ' + minutesToHeart() + ' min. Ou ganhe ' + PRACTICE_HEARTS + ' agora, revisando o que você já viu.') + '</div>' +
      '<div class="hearts-row">';
    for (var i = 0; i < HEARTS_MAX; i++) html += svg(IC.heart, 26, i < S.hearts ? '#D32536' : '#E9EDF4');
    html += '</div></div>';

    var canAfford = S.gems >= REVIVE_COST;
    html += '<div class="actions">' +
      (S.hearts > 0 ? '<button class="btn-3d" data-act="livesGo" style="background:#0C7C22;box-shadow:0 4px 0 #075416;">CONTINUAR</button>' : '') +
      (S.hearts > 0 ? '' : '<button class="btn-3d" data-act="practice" style="background:#0C7C22;box-shadow:0 4px 0 #075416;">REVISAR E GANHAR ' + PRACTICE_HEARTS + ' VIDAS</button>') +
      '<button class="btn-3d" ' + (canAfford ? 'data-act="revive"' : 'disabled') +
      ' style="background:' + (canAfford ? '#D32536' : '#E3E8F1') + ';color:' + (canAfford ? '#fff' : '#5C667B') +
      ';box-shadow:0 4px 0 ' + (canAfford ? '#C71C2D' : '#C2CADB') + ';display:flex;align-items:center;justify-content:center;gap:8px;">' +
      gemIcon(18, canAfford ? '#fff' : '#5C667B') + 'RECUPERAR · ' + REVIVE_COST + ' GEMAS</button>' +
      (canAfford ? '' : '<div class="lives-hint">Você tem ' + S.gems + ' 💎. Faça lições para ganhar mais.</div>') +
      '<button class="btn-3d" data-act="close" style="background:#F0F3FA;color:#5C667B;box-shadow:none;padding:14px;font-size:14px;">SAIR DA LIÇÃO</button>' +
      '</div></div>';
    return html;
  }

  function viewProfile() {
    var name = (S.name || 'Lucas').trim();
    var initials = (name.split(/\s+/).map(function (w) { return w[0]; }).join('').slice(0, 2) || 'L').toUpperCase();

    var curLv = DATA.levels[currentLevelIdx()];

    var html = '<div class="scroll">';
    html += '<div class="profile-head"><div class="avatar" aria-hidden="true">' + initials + '</div>' +
      '<div><h1 class="pname">' + esc(name) + '</h1>' +
      '<div class="prole">Missionário em formação · nível ' + esc(curLv.name) + '</div></div></div>';

    html += '<div class="stats">' +
      '<div class="stat" style="background:#FFF4E5;"><div class="n" style="color:#8E570B;">' + fmt(S.totalXp) + '</div><div class="l" style="color:#8E570B;">XP total</div></div>' +
      '<div class="stat" style="background:#E5EEFF;"><div class="n" style="color:#0D378C;">' + S.progress + '</div><div class="l" style="color:#1446AB;">Lições</div></div>' +
      '<div class="stat" style="background:#E3F7FB;"><div class="n" style="color:#0B5C6B;">' + fmt(S.gems) + '</div><div class="l" style="color:#0B5C6B;">Gemas</div></div>' +
      '<div class="stat" style="background:#FFE6E9;"><div class="n" style="color:#8D0A17;">' + medalsCount() + '</div><div class="l" style="color:#C71C2D;">Medalhas</div></div>' +
      '</div>';

    // progresso por tema (agrega todas as lições de cada tema na trilha)
    html += '<div style="padding:6px 22px 4px;"><h2 class="section-ttl">Progresso por tema</h2>';
    var THEMES = [
      { theme: 'Viagem', color: '#2B63D4' },
      { theme: 'Conversa', color: '#8337EC' },
      { theme: 'Evangelização', color: '#D32536' },
    ];
    THEMES.forEach(function (th) {
      var inTheme = TRAIL.filter(function (t) { return t.module.theme === th.theme; });
      var total = inTheme.length;
      var done = inTheme.filter(function (t) { return t.globalIdx < S.progress; }).length;
      var pct = total ? Math.round((done / total) * 100) : 0;
      html += '<div class="themebar"><div class="head"><span class="lbl">' + esc(th.theme) + '</span>' +
        '<span class="pct" style="color:' + th.color + ';">' + pct + '%</span></div>' +
        '<div class="track"><i style="width:' + pct + '%;background:' + th.color + ';"></i></div></div>';
    });
    html += '</div>';

    // conquistas
    html += '<div style="padding:14px 22px 20px;"><h2 class="section-ttl">Conquistas</h2><div class="ach-grid">';
    DATA.achievements.forEach(function (a) {
      var earned = achEarned(a);
      var bg = earned ? a.bg : '#F0F3FA';
      var ring = earned ? a.c : '#E3E8F1';
      var iconColor = earned ? a.c : '#5C667B';
      var labelColor = earned ? '#363D4D' : '#5C667B';
      html += '<div class="ach"><div class="medal" style="background:' + bg + ';border-color:' + ring + ';">' +
        svg(IC[a.icon], 28, iconColor) + '</div><span class="nm" style="color:' + labelColor + ';">' + esc(a.name) + '</span></div>';
    });
    html += '</div></div>';

    // preferências
    html += '<div style="padding:0 22px 8px;"><h2 class="section-ttl">Meta diária</h2>';
    html += '<div class="goal-grid">';
    GOALS.forEach(function (g) {
      var sel = S.dailyGoalXp === g.xp;
      html += '<button class="goal-opt' + (sel ? ' sel' : '') + '" aria-pressed="' + sel + '" data-act="setGoal" data-xp="' + g.xp + '">' +
        '<span class="go-xp">' + g.xp + ' XP</span>' +
        '<span class="go-label">' + g.label + '</span>' +
        '<span class="go-mins">' + g.mins + '</span>' +
        (sel ? '<span class="go-check">' + svg(IC.checkC, 16, '#D32536') + '</span>' : '') +
        '</button>';
    });
    html += '</div>';

    html += '<h2 class="section-ttl" style="margin-top:18px;">Preferências</h2>' +
      '<button class="pref-row" data-act="rename">' +
      '<div class="pref-ic" style="background:#E5EEFF;">' + svg(IC.account, 20, '#2B63D4') + '</div>' +
      '<div class="pref-txt"><span class="pref-t">Nome</span>' +
      '<span class="pref-s">' + esc(name) + '</span></div>' +
      svg('M8.59,16.58L13.17,12L8.59,7.41L10,6L16,12L10,18L8.59,16.58Z', 22, '#C2CADB') + '</button>' +
      '<button class="pref-row" data-act="askCourse">' +
      '<div class="pref-ic" style="background:#F5F0FF;">' + svg(IC.earth, 20, '#6A1FC7') + '</div>' +
      '<div class="pref-txt"><span class="pref-t">Idioma</span><span class="pref-s">' + COURSE.title + '</span></div>' +
      svg(CHEVRON, 22, '#5C667B') + '</button>' +
      '<button class="pref-row" data-act="editPlace">' +
      '<div class="pref-ic" style="background:#E5EEFF;">' + svg(IC.map, 20, '#2B63D4') + '</div>' +
      '<div class="pref-txt"><span class="pref-t">Destino</span>' +
      '<span class="pref-s">' + (place() ? esc(place().name) : 'Ainda não definido') + '</span></div>' +
      svg(CHEVRON, 22, '#5C667B') + '</button>' +
      '<button class="pref-row" data-act="editTrip">' +
      '<div class="pref-ic" style="background:#E5EEFF;">' + svg(IC.plane, 20, '#2B63D4') + '</div>' +
      '<div class="pref-txt"><span class="pref-t">Data da viagem</span>' +
      '<span class="pref-s">' + (S.trip ? S.trip.split('-').reverse().join('/') : 'Ainda não definida') + '</span></div>' +
      svg(CHEVRON, 22, '#5C667B') + '</button>' +
      '<button class="pref-row" role="switch" aria-checked="' + S.soundOn + '" data-act="toggleSound">' +
      '<div class="pref-ic" style="background:' + (S.soundOn ? '#F5F0FF' : '#F0F3FA') + ';">' +
      svg(S.soundOn
        ? 'M14,3.23V5.29C16.89,6.15 19,8.83 19,12C19,15.17 16.89,17.84 14,18.7V20.77C18,19.86 21,16.28 21,12C21,7.72 18,4.14 14,3.23M16.5,12C16.5,10.23 15.5,8.71 14,7.97V16C15.5,15.29 16.5,13.76 16.5,12M3,9V15H7L12,20V4L7,9H3Z'
        : 'M12,4L9.91,6.09L12,8.18M4.27,3L3,4.27L7.73,9H3V15H7L12,20V13.27L16.25,17.53C15.58,18.04 14.83,18.46 14,18.7V20.77C15.38,20.45 16.63,19.82 17.68,18.96L19.73,21L21,19.73L12,10.73M19,12C19,12.94 18.8,13.82 18.46,14.64L19.97,16.15C20.62,14.91 21,13.5 21,12C21,7.72 18,4.14 14,3.23V5.29C16.89,6.15 19,8.83 19,12Z',
        20, S.soundOn ? '#8337EC' : '#5C667B') + '</div>' +
      '<div class="pref-txt"><span class="pref-t">Som</span>' +
      '<span class="pref-s">' + (S.soundOn ? 'Efeitos sonoros ligados' : 'Efeitos sonoros desligados') + '</span></div>' +
      '<div class="toggle' + (S.soundOn ? ' on' : '') + '"><i></i></div></button>' +
      '</div>';

    var row = function (act, icon, color, bg, t, s) {
      return '<button class="pref-row" data-act="' + act + '"><div class="pref-ic" style="background:' + bg + ';">' + svg(icon, 20, color) + '</div>' +
        '<div class="pref-txt"><span class="pref-t">' + t + '</span><span class="pref-s">' + s + '</span></div>' + svg(CHEVRON, 22, '#5C667B') + '</button>';
    };
    html += '<div style="padding:8px 22px 8px;"><h2 class="section-ttl">Turma e cópia</h2>' +
      row('goGroup', IC.account, '#6A1FC7', '#F5F0FF', 'Turma', 'Envie seu progresso ou acompanhe um grupo') +
      row('backupSave', IC.checkC, '#0C7C22', '#E7FEEA', 'Guardar uma cópia', 'Para trocar de celular sem perder nada') +
      row('backupLoad', IC.book, '#2B63D4', '#E5EEFF', 'Trazer uma cópia de volta', 'Escolha o arquivo que você guardou') +
      '<input id="backup-file" type="file" accept=".txt,text/plain" hidden></div>';
    html += '<div class="offline-note" role="status">' + (S.offlineReady
      ? svg(IC.checkC, 18, '#0C7C22') + '<span>Pronto para usar sem internet</span>'
      : '<span>Para usar sem internet, abra o app uma vez conectado.</span>') + '</div>';
    html += '<button class="reset-btn" data-act="reset">Reiniciar progresso</button>';
    html += '<div style="height:14px;"></div>';

    html += '</div>'; // scroll
    html += bottomnav('profile');
    return html;
  }

  // ---- Meu testemunho ----
  function storyLines(st) {
    var out = [];
    STORY.forEach(function (part) {
      part.options.forEach(function (o) {
        if ((st.picks[part.id] || []).indexOf(o.id) >= 0) out.push({ es: Array.isArray(o.es) ? o.es[st.voice] : o.es, pt: o.pt });
      });
    });
    return out;
  }
  function viewStory() {
    if (!S.story) {
      return '<div class="story-empty">' + mascot(96, 'happy') + '<h2>Conte a sua história em ' + COURSE.name + '</h2>' +
        '<p>Responda a quatro perguntas em português. Eu monto o texto em ' + COURSE.name + ' para você ouvir e treinar.</p>' +
        '<button class="btn-3d go" data-act="storyStart">MONTAR MEU TESTEMUNHO</button></div>';
    }
    var html = '<div class="story-card">';
    storyLines(S.story).forEach(function (l) {
      html += '<button class="story-line" data-act="speakText" data-text="' + esc(l.es) + '"><span class="es" lang="' + COURSE.lang + '">' + esc(l.es) + '</span>' +
        '<span class="pt">' + esc(l.pt) + '</span></button>';
    });
    return html + '</div><button class="btn-3d go" data-act="storyTrain">TREINAR EM VOZ ALTA</button>' +
      '<div class="btn-pair"><button class="btn-plain" data-act="storyListen">Ouvir tudo</button>' +
      '<button class="btn-plain" data-act="storyCopy">Copiar</button>' +
      '<button class="btn-plain" data-act="storyStart">Mudar</button></div>';
  }
  function viewStoryBuild() {
    var d = S.draft, part = STORY[d.step], picks = d.picks[part.id] || [];
    var html = '<div class="lesson-head"><button class="iconbtn" data-act="storyBack" aria-label="Voltar">' +
      svg('M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z', 24, '#5C667B') + '</button>' +
      '<div class="progress" role="progressbar" aria-label="Progresso" aria-valuemin="0" aria-valuemax="' + STORY.length + '" aria-valuenow="' + d.step + '"><i style="width:' + (d.step / STORY.length * 100) + '%;"></i></div></div>' +
      '<div class="lesson-body"><h1 class="prompt" style="margin-bottom:4px;">' + esc(part.title) + '</h1><p class="page-s" style="margin-bottom:16px;">' + esc(part.hint) + '</p><div class="mcq">';
    part.options.forEach(function (o) {
      var on = picks.indexOf(o.id) >= 0;
      html += '<button class="opt pick' + (on ? ' on' : '') + '" data-act="storyPick" data-id="' + o.id + '" aria-pressed="' + on + '"><span>' + esc(o.pt) + '</span>' + (on ? svg(IC.checkC, 20, '#2B63D4') : '') + '</button>';
    });
    html += '</div>';
    var gendered = STORY.some(function (p) { return p.options.some(function (o) { return Array.isArray(o.es); }); });
    if (d.step === 0 && gendered) {
      html += '<div class="voice"><span id="voice-l">Você fala como</span><div class="seg" role="group" aria-labelledby="voice-l">' + ['homem', 'mulher'].map(function (v, i) {
        return '<button class="seg-btn ' + (d.voice === i ? 'on' : '') + '" aria-pressed="' + (d.voice === i) + '" data-act="storyVoice" data-i="' + i + '">' + v + '</button>';
      }).join('') + '</div></div>';
    }
    return html + '</div><div class="footer"><div class="verify-wrap"><button class="btn-3d' + (picks.length ? ' go' : '') + '" ' +
      (picks.length ? 'data-act="storyNext"' : 'disabled style="background:#E3E8F1;color:#5C667B;"') + '>' + (d.step === STORY.length - 1 ? 'VER EM ' + COURSE.name.toUpperCase() : 'CONTINUAR') + '</button></div></div>';
  }

  // ---- Guardar uma cópia e trazer de volta ----
  function saveBackup() {
    var file = new File([CORE.pack({ kind: 'backup', course: COURSE.id, data: snapshot(), others: otherIds().reduce(function (o, id) { o[id] = CORE.withShared(readState(id), snapshot()); return o; }, {}) })], 'camino-' + todayStr() + '.txt', { type: 'text/plain' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file], title: 'Cópia do Camino' }).catch(function () {});
      return;
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(file); a.download = file.name; a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    toast('Cópia salva nos seus downloads');
  }
  function readBackup(text) {
    var got = CORE.unpackAll(text).filter(function (x) { return x && x.kind === 'backup'; })[0];
    var clean = function (id, raw) {
      var c = COURSES[id];
      return CORE.cleanBackup(raw, { goals: GOALS.map(function (g) { return g.xp; }), hearts: HEARTS_MAX, places: c.places.list.map(function (p) { return p.id; }),
        lessons: c.data.levels.reduce(function (n, l) { return n + l.modules.reduce(function (m, x) { return m + x.lessons.length; }, 0); }, 0) });
    };
    var main = got && (COURSES[got.course] ? got.course : 'es'); // cópia antiga: só havia espanhol
    var d = got && clean(main, got.data);
    if (!d) { ask({ title: 'Não reconheci esse arquivo', text: 'Escolha o arquivo “camino-….txt” que você guardou.', ok: 'ENTENDI', then: function () {} }); return; }
    ask({ title: 'Trazer o progresso de ' + d.name + '?', text: plural(d.progress, 'lição', 'lições') + ' de ' + COURSES[main].name + ' e ' + fmt(d.totalXp) + ' XP. Isso substitui o que está neste aparelho.', ok: 'TRAZER DE VOLTA', then: function () {
      try {
        Object.keys(COURSES).forEach(function (id) {
          var raw = id === main ? got.data : (got.others || {})[id];
          var state = raw && clean(id, Object.assign({ progress: 0 }, raw));
          if (state) localStorage.setItem(COURSES[id].key, JSON.stringify(state)); else localStorage.removeItem(COURSES[id].key);
        });
        chooseCourse(main);
        sessionStorage.setItem('camino.toast', 'Tudo de volta, ' + d.name + '!');
      } catch (e) { toast('Não consegui gravar neste navegador'); return; }
      location.reload();
    } });
  }

  // ---- Turma: cada um envia o progresso, e o líder junta no aparelho dele ----
  // Soma os dois cursos: para o líder, importa se a pessoa está praticando.
  function totals() {
    var out = { lessons: S.progress, sits: Object.keys(S.sitDone).length, langs: S.progress || Object.keys(S.sitDone).length ? [COURSE.id] : [] };
    otherIds().forEach(function (id) {
      var o = readState(id), l = o.progress || 0, s = Object.keys(o.sitDone || {}).length;
      out.lessons += l; out.sits += s; if (l + s) out.langs.push(id);
    });
    return out;
  }
  function myReport() {
    if (!S.uid) { S.uid = Array.from(crypto.getRandomValues(new Uint8Array(6)), function (b) { return b.toString(36); }).join('').slice(0, 12).padEnd(6, '0'); persist(); }
    return CORE.pack({ kind: 'member', data: { id: S.uid, name: S.name, lessons: totals().lessons, sits: totals().sits, langs: totals().langs.sort(), last: S.lastActive, on: todayStr() } });
  }
  function shareReport() {
    var text = S.name + ' no Camino: ' + plural(totals().lessons, 'lição', 'lições') + ' e ' + plural(totals().sits, 'situação', 'situações') + '.\nPara ver na sua turma, toque: ' +
      location.origin + location.pathname + '#turma=' + myReport();
    if (navigator.share) navigator.share({ text: text }).catch(function () {});
    else copyText(text, 'Copiado. Cole na conversa com o seu líder');
  }
  function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  function membersIn(text) {
    return CORE.unpackAll(text).filter(function (x) { return x && x.kind === 'member'; }).map(function (x) { return CORE.cleanMember(x.data); }).filter(Boolean);
  }
  function addMembers(list) {
    list.forEach(function (m) { if (!S.group[m.id] || S.group[m.id].on <= m.on) S.group[m.id] = m; });
    persist();
  }
  function idleDays(m) { return m.last ? Math.max(0, CORE.daysBetween(m.last, todayStr())) : null; }
  function viewGroup() {
    var list = Object.keys(S.group).map(function (id) { return S.group[id]; });
    var rank = function (m) { var d = idleDays(m); return d == null ? 1e6 : d; };
    list.sort(function (a, b) { return rank(b) - rank(a) || a.name.localeCompare(b.name); });
    var html = '<div class="lesson-head"><button class="iconbtn" data-act="goProfile" aria-label="Voltar">' +
      svg('M15.41,16.58L10.83,12L15.41,7.41L14,6L8,12L14,18L15.41,16.58Z', 24, '#5C667B') + '</button><h1 style="font-size:17px;font-weight:800;">Turma</h1></div>' +
      '<div class="scroll" style="padding:4px 18px 28px;">' +
      '<div class="hero"><h2 class="t1">Faz parte de uma turma?</h2><p class="page-s">Envie o seu progresso para o líder. Vai só o seu nome, o que já treinou e o último dia em que praticou.</p>' +
      '<button class="btn-3d go" style="margin-top:14px;" data-act="groupShare">ENVIAR MEU PROGRESSO</button></div>' +
      '<h2 class="sit-group">Turma que você lidera</h2>';
    if (!list.length) html += '<p class="page-s">Peça para cada pessoa enviar o progresso. Toque no link que chegar, ou cole a mensagem aqui.</p>';
    list.forEach(function (m) {
      var d = idleDays(m), late = d == null || d >= 3;
      html += '<div class="member"><div class="mb-mid"><div class="mb-n">' + esc(m.name) + '</div>' +
        '<div class="mb-s">' + plural(m.lessons, 'lição', 'lições') + ' · ' + plural(m.sits, 'situação', 'situações') + ((m.langs || []).length ? ' · ' + m.langs.map(function (l) { return COURSES[l].title; }).join(' e ') : '') + '</div>' +
        '<div class="mb-d' + (late ? ' late' : '') + '">' + (d == null ? 'Ainda não praticou' : (d === 0 ? 'Praticou hoje' : (d === 1 ? 'Praticou ontem' : 'Sem praticar há ' + d + ' dias'))) + '</div></div>' +
        '<button class="iconbtn" data-act="groupRemove" data-id="' + m.id + '" aria-label="Tirar ' + esc(m.name) + ' da turma">' + svg('M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z', 20, '#5C667B') + '</button></div>';
    });
    if (list.length) html += '<p class="page-s">Vale o dia em que cada um enviou. Para atualizar, peça de novo.</p>';
    return html + '<button class="btn-plain outlined" data-act="groupPaste">Colar mensagens recebidas</button></div>' + bottomnav('profile');
  }
  // Link recebido: …/#turma=CAMINO1.…
  function openGroupLink() {
    if (location.hash.indexOf('#turma=') !== 0) return;
    var list = membersIn(decodeURIComponent(location.hash));
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}
    if (!list.length) { toast('Link incompleto. Peça para enviar de novo.'); return; }
    var m = list[0];
    if (m.id === S.uid) { toast('Esse é o seu próprio progresso 🙂'); return; }
    ask({ title: 'Adicionar ' + m.name + ' à sua turma?', text: 'Você verá o progresso em Perfil, Turma.', ok: 'ADICIONAR', then: function () {
      addMembers([m]);
      if (S.onboarded) set({ screen: 'group' });
    } });
  }

  // Aba "Bolso": versículos para memorizar + frases de consulta rápida.
  function viewGuide() {
    var tab = S.guideTab;
    var html = topbar();
    html += '<div class="scroll" style="padding:16px 18px 28px;">';

    html += '<div class="greet"><div class="mascot">' + mascot(56, 'happy') + '</div>' +
      '<div style="flex:1;"><h1 class="t1">Guia de bolso</h1>' +
      '<div class="t2">Consulta rápida, para usar em campo.</div></div></div>';

    // segmented control
    html += '<div class="seg">' +
      [['pocket', 'Frases'], ['verses', 'Versículos'], ['story', 'Testemunho']].map(function (t) {
        return '<button class="seg-btn ' + (tab === t[0] ? 'on" aria-current="true' : '') + '" data-act="guideTab" data-tab="' + t[0] + '">' + t[1] + '</button>';
      }).join('') +
      '</div>';

    if (tab === 'story') html += viewStory();
    else if (tab === 'verses') {
      html += '<div class="guide-hint">Leia em voz alta e tente lembrar a tradução antes de ver.</div>';
      (DATA.verses || []).forEach(function (v, i) {
        var shown = !!S.versesShown[i];
        html += '<div class="verse-card">' +
          '<div class="vc-top"><span class="vc-ref">' + esc(v.ref) + '</span>' +
          '<button class="vc-audio" data-act="speakText" data-text="' + esc(v.es) + '" aria-label="Ouvir ' + esc(v.ref) + '">' + svg(SPEAKER_PATH, 18, '#8337EC') + '</button></div>' +
          '<div class="vc-es" lang="' + COURSE.lang + '">' + esc(v.es) + '</div>' +
          (shown
            ? '<button class="vc-pt" data-act="verseToggle" data-i="' + i + '">' + esc(v.pt) + '</button>'
            : '<button class="vc-pt tap" data-act="verseToggle" data-i="' + i + '">Ver a tradução</button>') +
          '</div>';
      });
    } else {
      html += '<div class="guide-hint">Toque em qualquer frase para ouvir a pronúncia.</div>';
      var here = place();
      (here ? [{ title: here.on, icon: 'map', color: '#2B63D4', bg: '#E5EEFF', items: here.words }] : []).concat(DATA.pocket || []).forEach(function (g) {
        html += '<div class="pocket-group">' +
          '<div class="pg-head" style="background:' + (g.bg || '#F0F3FA') + ';">' +
          svg(IC[g.icon] || IC.star, 18, g.color || '#363D4D') + '<span>' + esc(g.title) + '</span></div>';
        (g.items || []).forEach(function (it) {
          html += '<button class="pocket-item" data-act="speakText" data-text="' + esc(it.es) + '">' +
            '<div class="pi-tx"><div class="pi-es">' + esc(it.es) + '</div>' +
            '<div class="pi-pt">' + esc(it.pt) + '</div></div>' +
            svg(SPEAKER_PATH, 18, '#8337EC') + '</button>';
        });
        html += '</div>';
      });
    }

    html += '</div>'; // scroll
    html += bottomnav('guide');
    return html;
  }

  // ===========================================================
  //  Render
  // ===========================================================
  var root = document.getElementById('app');

  // Preserva a posição de scroll entre re-renders da MESMA tela
  // (evita "voltar ao topo" ao trocar de nível, escolher meta, etc.).
  var _scrollByScreen = {};
  var _lastScreenKey = null;
  var _lastViewKey = null;

  // A tela é recriada a cada toque; sem isto, teclado e leitor de tela perderiam o lugar.
  function keyOf(el) {
    if (!el || !root.contains(el) || !el.getAttribute('data-act')) return null;
    return ['data-act', 'data-i', 'data-id', 'data-gi', 'data-li', 'data-xp', 'data-tab', 'data-text'].map(function (k) { return el.getAttribute(k); }).join('|');
  }
  function placeFocus(key, changed) {
    var el = null;
    if (S.sheet) el = root.querySelector('.sheet input, .sheet select, .sheet textarea, .sheet .btn-3d, .sheet .opt');
    else if (S.checked && S.screen === 'lesson') el = root.querySelector('.footer [data-act="next"]');
    else if (key) el = Array.prototype.find.call(root.querySelectorAll('[data-act]'), function (b) { return keyOf(b) === key; });
    if (!el && changed) el = root.querySelector('.screen');
    if (el) try { el.focus({ preventScroll: true }); } catch (e) {}
  }
  // Tocar numa opção mantém a rolagem. Em conversa longa, cada turno novo já aparece
  // com a última fala no alto, para as respostas caberem mesmo em celular pequeno.
  var _lastTurnKey = null;
  function placeLessonScroll(top) {
    var body = root.querySelector('.lesson-body');
    if (!body) { _lastTurnKey = null; return; }
    var key = S.exIndex + ':' + S.dialogTurn + ':' + S.checked, moved = key !== _lastTurnKey;
    _lastTurnKey = key;
    var rows = body.querySelectorAll('.dlg-row.npc'), last = rows[rows.length - 1];
    if (last && moved && (S.checked || rows.length > 1)) {
      body.scrollTop = S.checked ? body.scrollHeight : body.scrollTop + last.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
    } else body.scrollTop = top;
  }
  function announce(text) { var l = document.getElementById('live'); if (l) l.textContent = text; }

  // Janela do próprio app, no lugar das caixas do navegador.
  function viewSheet() {
    var sh = S.sheet;
    if (!sh) return '';
    return '<div class="sheet-bg"><div class="sheet" role="dialog" aria-modal="true" aria-labelledby="sheet-t">' +
      '<h2 id="sheet-t">' + esc(sh.title) + '</h2>' +
      (sh.text ? '<p>' + esc(sh.text) + '</p>' : '') +
      (sh.select ? '<select id="sheet-in" class="ob-input" aria-label="' + esc(sh.title) + '">' + sh.select + '</select>' : '') +
      (sh.area != null ? '<textarea id="sheet-in" class="sheet-area" rows="7" aria-label="' + esc(sh.title) + '">' + esc(sh.area) + '</textarea>' : '') +
      (sh.input != null ? '<input id="sheet-in" class="ob-input" type="' + (sh.type || 'text') + '" maxlength="24" aria-label="' + esc(sh.title) + '" value="' + esc(sh.input) + '">' : '') +
      (sh.choices || []).map(function (c) {
        return '<button class="opt pick' + (c.on ? ' on' : '') + '" data-act="sheetPick" data-id="' + c.v + '"' + (c.on ? ' aria-current="true"' : '') + '><span>' + esc(c.label) + '<small>' + esc(c.sub) + '</small></span>' + (c.on ? svg(IC.checkC, 20, '#2B63D4') : '') + '</button>';
      }).join('') +
      (sh.choices ? '' : '<button class="btn-3d' + (sh.danger ? ' danger' : ' go') + '" data-act="sheetOk">' + esc(sh.ok) + '</button>') +
      '<button class="btn-plain" data-act="sheetCancel">Cancelar</button></div></div>';
  }
  function ask(sheet) { S.sheet = sheet; render(); }

  function render() {
    ensureDaily();
    regenHearts();
    if (S.screen !== 'lesson') clearAutoAdvance();

    // salva o scroll atual antes de recriar o DOM
    var prevScroll = root.querySelector('.scroll');
    if (prevScroll && _lastScreenKey != null) _scrollByScreen[_lastScreenKey] = prevScroll.scrollTop;

    var body;
    switch (S.screen) {
      case 'onboarding': body = viewOnboarding(); break;
      case 'teach':    body = viewTeach(); break;
      case 'lesson':   body = viewLesson(); break;
      case 'complete': body = viewComplete(); break;
      case 'levelup':  body = viewLevelUp(); break;
      case 'levels':   body = viewLevels(); break;
      case 'lives':    body = viewLives(); break;
      case 'profile':  body = viewProfile(); break;
      case 'guide':    body = viewGuide(); break;
      case 'situations': body = viewSituations(); break;
      case 'story': body = viewStoryBuild(); break;
      case 'group': body = viewGroup(); break;
      default:         body = viewHome();
    }
    var focusKey = keyOf(document.activeElement);
    var viewKey = S.screen + ':' + (S.screen === 'lesson' ? S.exIndex : (S.screen === 'onboarding' ? S.obStep : (S.screen === 'story' ? S.draft.step : '')));
    var changed = viewKey !== _lastViewKey;
    _lastViewKey = viewKey;
    var oldBody = root.querySelector('.lesson-body'), bodyTop = oldBody && !changed ? oldBody.scrollTop : 0;
    root.innerHTML = '<main class="screen' + (changed ? ' enter' : '') + '" tabindex="-1" data-screen="' + S.screen + '"' + (S.sheet ? ' inert' : '') + '>' + body + '</main>' +
      viewSheet() + '<div class="toast" id="toast" role="status"></div>';
    placeFocus(focusKey, changed);

    placeLessonScroll(bodyTop);

    // restaura o scroll se continuamos na mesma tela; senão, começa no topo
    var sc = root.querySelector('.scroll');
    if (sc) sc.scrollTop = (S.screen === _lastScreenKey) ? (_scrollByScreen[S.screen] || 0) : 0;
    _lastScreenKey = S.screen;

    // Foco no campo de nome do onboarding.
    if (S.screen === 'onboarding' && S.obStep === 1) {
      var inp = document.getElementById('ob-name');
      if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 60);
    }

    // Comemoração ao bater a meta diária (dispara ao chegar na home).
    if (S.screen === 'home' && S.goalJustMet) {
      S.goalJustMet = false;
      celebrateGoal(S.streak);
    }
  }

  // Confete leve + toast quando a meta diária é batida.
  function celebrateGoal(streak) {
    SFX.win();
    var palette = ['#D32536', '#2B63D4', '#8337EC', '#1AC136', '#E8A13C'];
    var bits = '';
    for (var i = 0; i < 16; i++) {
      var left = Math.round((i * 53 + 9) % 100);
      var size = 7 + (i % 3) * 3;
      var dur = (1.8 + (i % 4) * 0.3).toFixed(1);
      var delay = ((i % 5) * 0.12).toFixed(2);
      bits += '<i style="left:' + left + '%;width:' + size + 'px;height:' + size + 'px;background:' +
        palette[i % palette.length] + ';animation-duration:' + dur + 's;animation-delay:' + delay + 's;"></i>';
    }
    var ov = document.createElement('div');
    ov.className = 'celebrate';
    ov.innerHTML = bits;
    try {
      root.appendChild(ov);
      setTimeout(function () { try { root.removeChild(ov); } catch (e) {} }, 2600);
    } catch (e) {}
    setTimeout(function () {
      toast(svg(IC.flame, 16, '#FFB259') + 'Meta diária batida! Ofensiva de ' + streak + (streak === 1 ? ' dia' : ' dias') + ' 🔥');
    }, 300);
  }

  var toastTimer = null;
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.innerHTML = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  // ===========================================================
  //  Voz (espanhol) via Web Speech API
  // ===========================================================
  function pickVoice(voices) {
    var norm = function (l) { return l.replace('_', '-').toLowerCase(); };
    var langs = placeLangs();
    for (var i = 0; i < langs.length; i++) {
      var hit = voices.find(function (v) { return norm(v.lang) === norm(langs[i]); });
      if (hit) return hit;
    }
    var any = voices.find(function (v) { return v.lang.slice(0, 2).toLowerCase() === COURSE.lang; });
    if (!any && voices.length && !S.voiceWarned) {
      S.voiceWarned = true;
      toast('Seu aparelho não tem voz em ' + COURSE.name + '. Instale uma nas configurações de voz.');
    }
    return any;
  }
  function speak(text, rate) {
    try {
      var synth = window.speechSynthesis;
      if (!synth || !text) return;
      synth.cancel();
      var u = new SpeechSynthesisUtterance(text);
      var v = pickVoice(synth.getVoices() || []);
      if (v) u.voice = v;
      u.lang = v ? v.lang : placeLangs()[0];
      u.rate = rate || 0.95;
      u.pitch = 1;
      synth.speak(u);
    } catch (e) {}
  }

  // ===========================================================
  //  Reconhecimento de fala (exercício "speak") via Web Speech API
  // ===========================================================
  function speechRecognitionAvailable() {
    return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
  }
  function normPhrase(s) { return CORE.norm(s, COURSE.lang); }
  function speakEvaluate(alts, target) { return CORE.evaluate(alts, target, COURSE.lang); }
  var _recog = null;
  function micStart() {
    if (S.checked) return;
    S.speakOffline = navigator.onLine === false;
    if (!speechRecognitionAvailable() || S.speakOffline) { set({ speakMode: 'fallback' }); return; }
    var ex = curEx();
    try {
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      _recog = new SR();
      _recog.lang = place() ? placeLangs()[0] : COURSE.mic;
      _recog.interimResults = false;
      _recog.maxAlternatives = 3;
      _recog.onresult = function (e) {
        var alts = [];
        try { for (var i = 0; i < e.results[0].length; i++) alts.push(e.results[0][i].transcript); } catch (err) {}
        var ev = ex.type === 'dialog' ? null : speakEvaluate(alts, ex.es);
        if (ex.type === 'dialog') { dialogHeard(alts); return; }
        S.speakHeard = ev.heard || '';
        S.speakHits = ev.hits;
        S.speakAcc = ev.acc;
        S.speakStatus = 'done';
        commitSpeak(ev.ok);
      };
      _recog.onerror = function (ev) {
        if (ev && ev.error === 'network') { S.speakMode = 'fallback'; S.speakOffline = true; }
        if (ev && (ev.error === 'not-allowed' || ev.error === 'service-not-allowed')) S.speakMode = 'fallback';
        S.speakStatus = 'idle';
        if (ex.type === 'dialog' && S.speakMode === 'fallback') { S.talk = false; toast('Não consegui usar o microfone. Responda tocando.'); }
        render();
      };
      _recog.onend = function () { if (S.speakStatus === 'listening') { S.speakStatus = 'idle'; render(); } };
      if (window.speechSynthesis) window.speechSynthesis.cancel(); // não gravar a própria voz do app
      S.speakStatus = 'listening'; render();
      _recog.start();
    } catch (e) { set({ speakMode: 'fallback' }); }
  }
  // ---- Pareamento (match) ----
  function matchLeft(i) {
    if (S.checked || (S.matchDone || []).indexOf(i) >= 0) return;
    set({ matchSelLeft: i });
  }
  function matchRight(i) {
    if (S.checked || (S.matchDone || []).indexOf(i) >= 0) return;
    if (S.matchSelLeft == null) return;
    if (S.matchSelLeft === i) {
      S.matchDone = (S.matchDone || []).concat([i]);
      S.matchSelLeft = null;
      SFX.correct();
      if (S.matchDone.length >= curEx().pairs.length) { commitMatch(); return; }
      render();
    } else {
      S.matchSelLeft = null; SFX.wrong(); render();
    }
  }
  function commitMatch() {
    S.checked = true; S.lastOk = true; S.correct += 1;
    srsRecord(EX_ID_OF.get(curEx()), true);
    persist(); render();
    scheduleAutoAdvance();
  }
  // Confirma o resultado da fala (sem tirar vidas — prática de baixo risco).
  // Conta o acerto só uma vez por exercício, mesmo com "tentar de novo".
  function commitSpeak(ok) {
    S.checked = true;
    S.lastOk = ok;
    if (ok) { if (!S.speakAwarded) { S.correct += 1; S.speakAwarded = true; } SFX.correct(); } else { SFX.wrong(); }
    srsRecord(EX_ID_OF.get(curEx()), ok);
    persist();
    render();
  }
  // Permite repetir a fala sem penalidade (não reconta o acerto).
  function speakRetry() {
    S.checked = false; S.lastOk = false; S.speakStatus = 'idle'; S.speakHeard = ''; S.speakHits = null; S.speakAcc = 0;
    render();
  }

  // ===========================================================
  //  Efeitos sonoros (WebAudio, sintetizados — sem arquivos)
  // ===========================================================
  var _actx = null;
  function audioCtx() {
    try {
      if (!_actx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        _actx = new AC();
      }
      if (_actx.state === 'suspended' && _actx.resume) _actx.resume();
      return _actx;
    } catch (e) { return null; }
  }
  // Toca uma sequência de notas: [{f, t, d, type, g}]
  function playSeq(notes) {
    if (!S.soundOn) return;
    var ctx = audioCtx();
    if (!ctx) return;
    var t0 = ctx.currentTime;
    notes.forEach(function (n) {
      try {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = n.type || 'sine';
        osc.frequency.value = n.f;
        var start = t0 + (n.t || 0);
        var dur = n.d || 0.12;
        var peak = n.g || 0.16;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(start); osc.stop(start + dur + 0.02);
      } catch (e) {}
    });
  }
  var SFX = {
    correct: function () { playSeq([{ f: 659.25, t: 0, d: 0.12 }, { f: 987.77, t: 0.1, d: 0.18 }]); },       // E5→B5
    wrong:   function () { playSeq([{ f: 196, t: 0, d: 0.22, type: 'sawtooth', g: 0.12 }, { f: 155.56, t: 0.08, d: 0.26, type: 'sawtooth', g: 0.12 }]); },
    win:     function () { playSeq([{ f: 523.25, t: 0, d: 0.13 }, { f: 659.25, t: 0.12, d: 0.13 }, { f: 783.99, t: 0.24, d: 0.13 }, { f: 1046.5, t: 0.36, d: 0.3 }]); }, // C-E-G-C
    levelup: function () { playSeq([{ f: 523.25, t: 0, d: 0.12 }, { f: 659.25, t: 0.1, d: 0.12 }, { f: 783.99, t: 0.2, d: 0.12 }, { f: 1046.5, t: 0.3, d: 0.14 }, { f: 1318.5, t: 0.44, d: 0.34 }]); },
    tap:     function () { playSeq([{ f: 330, t: 0, d: 0.06, g: 0.08 }]); },
  };

  // ===========================================================
  //  Ações da lição
  // ===========================================================
  function buildBank(ex) {
    if (!ex.words) return [];
    var items = ex.words.map(function (w, idx) { return { id: idx, w: w }; });
    // embaralha para o banco não vir na ordem da resposta
    var order = shuffledIdx(items.length);
    return order.map(function (i) { return items[i]; });
  }
  // Índices [0..n) embaralhados (coluna direita do pareamento).
  function shuffledIdx(n) {
    var a = []; for (var i = 0; i < n; i++) a.push(i);
    for (var j = a.length - 1; j > 0; j--) { var k = Math.floor(Math.random() * (j + 1)); var t = a[j]; a[j] = a[k]; a[k] = t; }
    return a;
  }
  // Ordem embaralhada das alternativas conforme o tipo de exercício.
  function initOptOrder(ex) {
    if (ex.type === 'dialog') return shuffledIdx(ex.turns[0].options.length);
    if (ex.type === 'mcq' || ex.type === 'cloze' || ex.type === 'pic' || ex.type === 'emoji') return shuffledIdx(ex.options.length);
    return null;
  }
  // Guarda onde o aluno está, para sair (ou o celular fechar) sem perder a lição.
  function saveSession(i) {
    if (!heartsAtStake() || !TRAIL[S.cur]) return;
    S.session = { id: TRAIL[S.cur].lesson.id, ex: i, correct: S.correct, skipped: S.skipped };
    persist();
  }
  function savedAt(gi) { // exercício em que a lição parou (0 = do começo)
    var s = S.session, l = TRAIL[gi] && TRAIL[gi].lesson;
    return s && l && s.id === l.id && s.ex > 0 && s.ex < l.exercises.length ? s.ex : 0;
  }
  function initEx(i) {
    var ex = S.activeExercises[i];
    if (S.speakOffline && navigator.onLine !== false) { S.speakMode = null; S.speakOffline = false; }
    saveSession(i);
    Object.assign(S, { exIndex: i, selected: null, checked: false, lastOk: false, bank: buildBank(ex), answer: [], speakStatus: 'idle', speakHeard: '', speakHits: null, speakAcc: 0, speakAwarded: false, matchSelLeft: null, matchDone: [], matchOrderR: ex.type === 'match' ? shuffledIdx(ex.pairs.length) : null, optOrder: initOptOrder(ex), dialogTurn: 0, dialogAllOk: true, dialogPath: [] });
    render();
    if (ex.audioEs) speak(ex.audioEs);
    else if (ex.type === 'dialog') { S.talkOpen = false; S.talkTries = 0; speak(ex.turns[0].npc); }
    else if ((ex.type === 'speak' || ex.type === 'pic') && ex.es) speak(ex.es);
  }
  // Sem vidas, a sessão pedida fica guardada: ela começa quando houver vidas.
  function blockedByHearts(kind, gi) {
    regenHearts();
    if (S.hearts > 0) { S.pending = null; return false; }
    set({ screen: 'lives', pending: { kind: kind, gi: gi } });
    return true;
  }
  // Depois de recuperar vidas: abre a sessão guardada ou refaz o exercício em que parou.
  function goAfterLives() {
    var p = S.pending; S.pending = null;
    if (p) startLesson(p.gi);
    else { S.screen = 'lesson'; initEx(S.exIndex); }
  }
  function startLesson(gi) {
    // refazer (replay) = lição já concluída (gi < progresso): revisão,
    // não regride o progresso e rende XP reduzido.
    var replay = gi < S.progress;
    if (!replay && blockedByHearts('lesson', gi)) return;
    var lesson = TRAIL[gi].lesson;
    var exs = lesson.exercises;
    Object.assign(S, {
      cur: gi, sit: null, daily: false, review: false, replay: replay, activeExercises: exs, correct: 0, skipped: 0, exIndex: 0,
      selected: null, checked: false, lastOk: false, bank: buildBank(exs[0]), answer: [], speakStatus: 'idle', speakHeard: '', speakHits: null, speakAcc: 0, speakAwarded: false, matchSelLeft: null, matchDone: [], matchOrderR: exs[0].type === 'match' ? shuffledIdx(exs[0].pairs.length) : null, optOrder: initOptOrder(exs[0]), dialogTurn: 0, dialogAllOk: true, dialogPath: [],
    });
    var at = replay ? 0 : savedAt(gi);
    if (at) {
      S.correct = S.session.correct || 0; S.skipped = S.session.skipped || 0;
      S.screen = 'lesson';
      initEx(at);
      return;
    }
    // se a lição tem "aprenda", mostra a introdução antes dos exercícios
    if (lesson.teach && lesson.teach.length) { S.screen = 'teach'; render(); return; }
    S.screen = 'lesson';
    initEx(0);
  }
  function startSituation(id) {
    var l = LESSON_BY_ID[id];
    if (!l) return;
    Object.assign(S, { cur: -3, sit: id, daily: false, review: false, replay: false, activeExercises: l.exercises, correct: 0, skipped: 0, exIndex: 0, checked: false, selected: null });
    if (l.teach && l.teach.length) { S.screen = 'teach'; render(); return; }
    S.screen = 'lesson';
    initEx(0);
  }
  // Sai da tela "aprenda" e começa os exercícios.
  function beginExercises() {
    S.screen = 'lesson';
    initEx(0);
  }

  // Treina o testemunho: uma frase falada por vez.
  function trainStory() {
    var exs = storyLines(S.story).map(function (l) { return { type: 'speak', prompt: 'Conte em voz alta', es: l.es, pt: l.pt }; });
    Object.assign(S, { screen: 'lesson', cur: -4, training: true, sit: null, daily: false, review: false, replay: false, activeExercises: exs, correct: 0, skipped: 0 });
    initEx(0);
  }
  function copyText(text, done) {
    var fail = function () { ask({ title: 'Copie o texto', area: text, ok: 'PRONTO', then: function () {} }); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { toast(done); }, fail);
    else fail();
  }

  // ---- Desafio diário ----
  // RNG determinístico por dia (mesmo desafio o dia todo).
  function seededRng(seedStr) {
    var h = 1779033703 ^ seedStr.length;
    for (var i = 0; i < seedStr.length; i++) {
      h = Math.imul(h ^ seedStr.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return (h >>> 0) / 4294967296;
    };
  }
  // Exercícios já aprendidos (lições concluídas); fallback p/ a 1ª lição.
  function dailyPool() {
    var pool = [];
    var maxLesson = Math.max(1, S.progress);
    for (var i = 0; i < maxLesson && i < TRAIL.length; i++) {
      TRAIL[i].lesson.exercises.forEach(function (ex) { pool.push(ex); });
    }
    return pool;
  }
  // Monta o desafio do dia (até 5 itens), PRIORIZANDO o que está
  // vencido na revisão espaçada (SRS) e completando com um sorteio
  // determinístico (estável durante o dia) do conteúdo já aprendido.
  function buildDaily() {
    var TARGET = 5;
    var picked = [];
    var seen = [];
    function add(ex) {
      if (!ex || picked.length >= TARGET || seen.indexOf(ex) >= 0) return;
      seen.push(ex); picked.push(ex);
    }
    // 1) itens vencidos do SRS (mais atrasados primeiro)
    srsDue().forEach(function (id) { add(EX_BY_ID[id]); });
    // 2) completa com sorteio determinístico do que já foi aprendido
    if (picked.length < TARGET) {
      var arr = dailyPool().slice();
      var rng = seededRng('camino-' + todayStr());
      for (var i = arr.length - 1; i > 0; i--) {
        var j = Math.floor(rng() * (i + 1));
        var tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
      }
      for (var k = 0; k < arr.length && picked.length < TARGET; k++) add(arr[k]);
    }
    return picked;
  }
  function startDaily() {
    var exs = buildDaily();
    if (!exs.length) { toast('Conclua uma lição para liberar o desafio'); return; }
    Object.assign(S, {
      screen: 'lesson', cur: -1, sit: null, daily: true, review: false, replay: false, activeExercises: exs, correct: 0, skipped: 0, exIndex: 0,
      selected: null, checked: false, lastOk: false, bank: buildBank(exs[0]), answer: [], speakStatus: 'idle', speakHeard: '', speakHits: null, speakAcc: 0, speakAwarded: false, matchSelLeft: null, matchDone: [], matchOrderR: exs[0].type === 'match' ? shuffledIdx(exs[0].pairs.length) : null, optOrder: initOptOrder(exs[0]), dialogTurn: 0, dialogAllOk: true, dialogPath: [],
    });
    initEx(0);
  }

  // ---- Revisão espaçada (Leitner) ----
  // Intervalos por caixa (ms). Caixa 0 = volta logo; sobe a cada acerto.
  var SRS_INTERVALS = [10 * 60e3, 24 * 3600e3, 3 * 24 * 3600e3, 7 * 24 * 3600e3, 16 * 24 * 3600e3, 35 * 24 * 3600e3];
  function srsRecord(exId, ok) {
    if (!exId) return;
    var it = S.srs[exId] || { box: 0, due: 0 };
    it.box = ok ? Math.min(SRS_INTERVALS.length - 1, it.box + 1) : 0;
    it.due = Date.now() + SRS_INTERVALS[it.box];
    S.srs[exId] = it;
  }
  // Itens vencidos (já vistos e na hora de revisar).
  function srsDue() {
    var now = Date.now();
    var ids = [];
    for (var id in S.srs) {
      if (Object.prototype.hasOwnProperty.call(S.srs, id) && EX_BY_ID[id] && S.srs[id].due <= now) ids.push(id);
    }
    // mais atrasados primeiro
    ids.sort(function (a, b) { return S.srs[a].due - S.srs[b].due; });
    return ids;
  }
  // Revisão rápida: o que está vencido e, se faltar, o que já foi visto.
  function practiceSet() {
    var due = srsDue().slice(0, 10);
    var ids = due.length ? due : Object.keys(S.srs).filter(function (id) { return EX_BY_ID[id]; });
    var exs = ids.map(function (id) { return EX_BY_ID[id]; });
    if (!exs.length) exs = TRAIL[0].lesson.exercises.slice();
    exs = exs.filter(function (ex) { return ex.type !== 'grammar'; });
    if (due.length) return exs;
    return shuffledIdx(exs.length).slice(0, 5).map(function (i) { return exs[i]; });
  }
  function startReview(practice) {
    var exs = practice ? practiceSet() : srsDue().slice(0, 10).map(function (id) { return EX_BY_ID[id]; });
    if (!exs.length) { toast('Nada para revisar agora 🙌'); return; }
    Object.assign(S, {
      screen: 'lesson', cur: -2, sit: null, daily: false, review: true, replay: false, activeExercises: exs, correct: 0, skipped: 0, exIndex: 0,
      selected: null, checked: false, lastOk: false, bank: buildBank(exs[0]), answer: [], speakStatus: 'idle', speakHeard: '', speakHits: null, speakAcc: 0, speakAwarded: false, matchSelLeft: null, matchDone: [], matchOrderR: exs[0].type === 'match' ? shuffledIdx(exs[0].pairs.length) : null, optOrder: initOptOrder(exs[0]), dialogTurn: 0, dialogAllOk: true, dialogPath: [],
    });
    initEx(0);
  }

  function verify() {
    var ex = curEx();
    var ok;
    if (ex.type === 'dialog') {
      // cada turno é avaliado; o acerto do diálogo conta 1x no fim (se tudo certo).
      // "accept" permite mais de uma resposta válida no mesmo turno (variação).
      var dturn = ex.turns[S.dialogTurn];
      var accept = dturn.accept || [dturn.correct];
      ok = accept.indexOf(S.selected) >= 0;
      S.checked = true; S.lastOk = ok;
      if (ok) SFX.correct();
      else { loseHeart(); SFX.wrong(); S.dialogAllOk = false; }
      persist(); render(); announceResult(); scheduleAutoAdvance();
      return;
    }
    if (ex.type === 'mcq' || ex.type === 'cloze' || ex.type === 'pic' || ex.type === 'emoji') ok = S.selected === ex.correct;
    else ok = S.answer.map(function (a) { return a.w; }).join(' ') === ex.solution.join(' ');
    S.checked = true;
    S.lastOk = ok;
    if (ok) { S.correct += 1; SFX.correct(); }
    else { loseHeart(); SFX.wrong(); }
    srsRecord(EX_ID_OF.get(ex), ok); // agenda a revisão espaçada deste item
    persist();
    render();
    announceResult();
    scheduleAutoAdvance();
  }
  function announceResult() {
    var fb = root.querySelector('.feedback');
    announce(fb ? fb.innerText.replace(/\s+/g, ' ') : '');
  }
  // Avança sozinho só quando acerta. No erro, o aluno lê no tempo dele e toca em CONTINUAR.
  var _advanceTimer = null;
  function clearAutoAdvance() { if (_advanceTimer) { clearTimeout(_advanceTimer); _advanceTimer = null; } }
  function autoAdvanceDelay() { return 1500; }
  function scheduleAutoAdvance() {
    clearAutoAdvance();
    if (!S.lastOk) return;
    _advanceTimer = setTimeout(function () {
      _advanceTimer = null;
      if (S.screen === 'lesson' && S.checked) next();
    }, autoAdvanceDelay());
  }
  function next() {
    clearAutoAdvance();
    var cx = curEx();
    if (cx.type === 'dialog' && S.checked) {
      var cturn = cx.turns[S.dialogTurn];
      // a continuação segue a opção escolhida (se acertou) ou a correta (modelo).
      var taken = S.lastOk ? S.selected : cturn.correct;
      S.dialogPath = (S.dialogPath || []).concat([{ t: S.dialogTurn, sel: taken }]);
      // ramificação opcional: branches[opção] = índice do próximo turno; senão, linear.
      var nextTurn = (cturn.branches && cturn.branches[taken] != null)
        ? cturn.branches[taken] : (S.dialogTurn + 1);
      if (nextTurn >= 0 && nextTurn < cx.turns.length) {
        S.dialogTurn = nextTurn; resetTalk(); S.selected = null; S.checked = false; S.lastOk = false;
        S.optOrder = shuffledIdx(cx.turns[S.dialogTurn].options.length);
        render();
        speak(cx.turns[S.dialogTurn].npc);
        return;
      }
      if (S.dialogAllOk) S.correct += 1; // diálogo todo certo = 1 acerto
      srsRecord(EX_ID_OF.get(cx), S.dialogAllOk); // uma revisão por diálogo, não por turno
      persist();
    }
    if (S.hearts <= 0 && heartsAtStake()) { S.pending = null; set({ screen: 'lives' }); return; }
    var len = curLessonLen();
    if (S.exIndex >= len - 1) {
      var gained, gems;
      if (S.daily) {
        // desafio diário: bônus generoso (precisão pesa) + gemas extras
        gained = 30 + S.correct * 6;
        gems = 15;
      } else if (S.review) {
        gained = 10 + S.correct * 3;
        gems = 5;
      } else {
        gained = 15 + S.correct * 5;
        gems = 3 + S.correct;
        if (S.replay || (S.sit && S.sitDone[S.sit])) { // refazer rende metade (revisão)
          gained = Math.max(5, Math.round(gained / 2));
          gems = Math.max(1, Math.round(gems / 2));
        }
      }
      SFX.win();
      Object.assign(S, { screen: 'complete', gainedXp: gained, gainedGems: gems });
      settle(); // guarda antes da comemoração: fechar o app aqui não perde nada
      set({});
    } else {
      initEx(S.exIndex + 1);
    }
  }
  // A meta e a ofensiva seguem o dia do aparelho, não o UTC (que no Brasil vira às 21h).
  function todayStr() { return CORE.dayStr(Date.now()); }
    // A ofensiva avança quando a META DIÁRIA é atingida (1x por dia).
  function creditGoalIfMet() {
    ensureDaily();
    if (S.xpToday >= S.dailyGoalXp && !(S.goalMetDate >= todayStr())) {
      S.streak = currentStreak() + 1;
      S.bestStreak = Math.max(S.bestStreak, S.streak);
      S.goalMetDate = todayStr();
      S.lastActive = todayStr();
      S.goalJustMet = true; // dispara a comemoração na home
    }
  }
  // Zera o XP do dia quando vira o dia.
  function ensureDaily() {
    var today = todayStr();
    if (S.xpTodayDate !== today) { S.xpTodayDate = today; S.xpToday = 0; }
  }
  function awardXp(xp, gems) {
    ensureDaily();
    S.totalXp += xp;
    S.xpToday += xp;
    S.gems += (gems || 0);
    S.lastActive = todayStr();
  }
  // Praticar devolve vidas: errar leva a revisar, não a esperar.
  var PRACTICE_HEARTS = 2;
  function rewardHearts() {
    if (S.hearts >= HEARTS_MAX) return '';
    var before = S.hearts;
    S.hearts = Math.min(HEARTS_MAX, S.hearts + PRACTICE_HEARTS);
    return ' +' + (S.hearts - before) + ' ❤️';
  }
  // Credita a sessão assim que ela termina. O botão da comemoração só muda de tela.
  function settle() {
    S.won = !heartsAtStake() ? rewardHearts() : '';
    S.doneLevel = -1;
    if (S.sit) S.sitDone[S.sit] = todayStr();
    else if (S.daily) S.dailyDoneDate = todayStr();
    else if (!S.training && !S.review && !S.replay && S.cur === S.progress) {
      var node = TRAIL[S.cur];
      S.progress = Math.min(TOTAL_LESSONS, S.progress + 1);
      S.session = null;
      if (S.progress >= LEVEL_BOUNDS[node.levelIdx].end) S.doneLevel = node.levelIdx;
    }
    awardXp(S.gainedXp, S.gainedGems);
    creditGoalIfMet();
    keepStorage();
  }
  // Pede ao navegador que não apague os dados do Camino quando faltar espaço.
  function keepStorage() {
    try { if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(function () {}); } catch (e) {}
  }
  function finishLesson() {
    if (S.screen !== 'complete') return;
    var say = function (html) { setTimeout(function () { toast(html); }, 350); };
    var home = { screen: 'home', homeLevel: null };
    if (S.training) { S.training = false; S.guideTab = 'story'; set({ screen: 'guide' }); return; }
    if (S.sit) { S.sit = null; set({ screen: 'situations' }); say('Situação treinada! +' + S.gainedXp + ' XP' + S.won); return; }
    if (S.daily) { S.daily = false; set(home); say(svg(IC.flame, 16, '#FFB259') + 'Desafio do dia concluído! +' + S.gainedGems + ' 💎' + S.won); return; }
    if (S.review) { S.review = false; set(home); say(svg(IC.checkC, 16, '#1AC136') + 'Revisão concluída!' + (S.won || ' 🧠')); return; }
    if (S.replay) { S.replay = false; set(home); say(svg(IC.checkC, 16, '#1AC136') + 'Lição revisada! +' + S.gainedXp + ' XP' + S.won); return; }
    S.homeLevel = null;
    if (S.doneLevel >= 0) { SFX.levelup(); set({ screen: 'levelup', levelUpIdx: S.doneLevel }); } else set({ screen: 'home' });
  }

  // ===========================================================
  //  Delegação de eventos
  // ===========================================================
  root.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.getAttribute('data-act');

    switch (act) {
      case 'obCourse': {
        var pick = t.getAttribute('data-id');
        chooseCourse(pick);
        if (pick !== COURSE.id) location.reload(); else set({ obStep: 1 });
        break;
      }
      case 'askCourse': askCourse(); break;
      case 'obName': {
        var inp = document.getElementById('ob-name');
        var nm = inp && inp.value ? inp.value.trim().slice(0, 24) : '';
        if (!nm) { toast('Digite seu nome 🙂'); if (inp) inp.focus(); break; }
        set({ name: nm, obStep: 2 });
        break;
      }
      case 'obTrip': {
        var when = document.getElementById('ob-trip').value;
        S.place = document.getElementById('ob-place').value || null;
        localizeDialogs();
        set({ trip: when || null, obStep: 3 });
        break;
      }
      case 'obGoal': set({ obGoal: parseInt(t.getAttribute('data-xp'), 10) }); break;
      case 'obFinish':
        set({ onboarded: true, newsDay: 'done', dailyGoalXp: S.obGoal, screen: 'home', obStep: 0 });
        setTimeout(function () { toast(esc(TXT.go(S.name)) + ' Sua trilha começa aqui 🚀'); }, 350);
        break;
      case 'setGoal': {
        var xp = parseInt(t.getAttribute('data-xp'), 10);
        if (xp === S.dailyGoalXp) break;
        S.dailyGoalXp = xp;
        // se o XP de hoje já alcança a nova meta, credita a ofensiva
        creditGoalIfMet();
        set({});
        toast('Meta diária: ' + xp + ' XP/dia');
        break;
      }
      case 'start': startLesson(parseInt(t.getAttribute('data-gi'), 10)); break;
      case 'goHome': set({ screen: 'home', homeLevel: null }); break;
      case 'goProfile': set({ screen: 'profile' }); break;
      case 'goSituations': set({ screen: 'situations' }); break;
      case 'startSit': startSituation(t.getAttribute('data-id')); break;
      case 'goGroup': set({ screen: 'group' }); break;
      case 'groupShare': shareReport(); break;
      case 'groupPaste':
        ask({ title: 'Cole as mensagens da turma', text: 'Pode colar várias de uma vez.', area: '', ok: 'ADICIONAR', then: function (v) {
          var got = membersIn(v).filter(function (m) { return m.id !== S.uid; });
          addMembers(got); render();
          toast(got.length ? plural(got.length, 'pessoa atualizada', 'pessoas atualizadas') : 'Não achei nenhum progresso nesse texto');
        } });
        break;
      case 'groupRemove': {
        var gone = S.group[t.getAttribute('data-id')];
        if (gone) ask({ title: 'Tirar ' + gone.name + ' da turma?', ok: 'TIRAR', danger: true, then: function () { delete S.group[gone.id]; persist(); } });
        break;
      }
      case 'backupSave': saveBackup(); break;
      case 'backupLoad': document.getElementById('backup-file').click(); break;
      case 'editPlace':
        ask({ title: 'Para onde você vai?', text: 'Muda a voz, a moeda dos diálogos e as palavras do Bolso.', select: placeOptions(S.place), ok: 'SALVAR', then: function (v) { S.place = v || null; localizeDialogs(); set({}); } });
        break;
      case 'editTrip':
        ask({ title: 'Quando você viaja?', type: 'date', input: S.trip || '', ok: 'SALVAR', text: 'Deixe em branco se ainda não sabe.', then: function (v) { set({ trip: v || null }); } });
        break;
      case 'storyStart':
        set({ screen: 'story', draft: { step: 0, voice: S.story ? S.story.voice : 0, picks: S.story ? JSON.parse(JSON.stringify(S.story.picks)) : {} } });
        break;
      case 'storyVoice': S.draft.voice = parseInt(t.getAttribute('data-i'), 10); render(); break;
      case 'storyPick': {
        var part = STORY[S.draft.step], pid = t.getAttribute('data-id'), list = (S.draft.picks[part.id] || []).slice(), at = list.indexOf(pid);
        if (at >= 0) list.splice(at, 1);
        else { list.push(pid); if (list.length > part.max) list.shift(); }
        S.draft.picks[part.id] = list;
        render();
        break;
      }
      case 'storyNext':
        if (S.draft.step < STORY.length - 1) { S.draft.step += 1; render(); break; }
        set({ story: { voice: S.draft.voice, picks: S.draft.picks }, draft: null, screen: 'guide', guideTab: 'story' });
        break;
      case 'storyBack':
        if (S.draft.step > 0) { S.draft.step -= 1; render(); break; }
        set({ draft: null, screen: 'guide', guideTab: 'story' });
        break;
      case 'storyTrain': trainStory(); break;
      case 'storyListen': speak(storyLines(S.story).map(function (l) { return l.es; }).join(' ')); break;
      case 'storyCopy': copyText(storyLines(S.story).map(function (l) { return l.es; }).join(' '), 'Texto copiado'); break;
      case 'goGuide': set({ screen: 'guide' }); break;
      case 'goLevels': set({ screen: 'levels' }); break;
      case 'guideTab': set({ guideTab: t.getAttribute('data-tab') }); break;
      case 'verseToggle': {
        var vi = t.getAttribute('data-i');
        var shown = Object.assign({}, S.versesShown);
        if (shown[vi]) delete shown[vi]; else shown[vi] = true;
        set({ versesShown: shown });
        break;
      }
      case 'openLevel': set({ screen: 'home', homeLevel: parseInt(t.getAttribute('data-li'), 10) }); break;
      case 'levelPrev': {
        var curL = (S.homeLevel != null ? S.homeLevel : currentLevelIdx());
        set({ homeLevel: Math.max(0, curL - 1) });
        break;
      }
      case 'levelNext': {
        var curN = (S.homeLevel != null ? S.homeLevel : currentLevelIdx());
        set({ homeLevel: Math.min(currentLevelIdx(), curN + 1) });
        break;
      }
      case 'finishLevelUp': set({ screen: 'home', homeLevel: null }); break;
      case 'close': {
        var kept = S.screen === 'lesson' && heartsAtStake() && savedAt(S.cur) > 0;
        S.pending = null;
        set({ screen: S.sit ? 'situations' : (S.training ? 'guide' : 'home'), sit: null, training: false, homeLevel: null, daily: false, review: false, replay: false });
        if (kept) toast('Lição salva. Continue quando quiser 👍');
        break;
      }
      case 'select':
        if (!S.checked) set({ selected: parseInt(t.getAttribute('data-i'), 10) });
        break;
      case 'bankAdd': {
        if (S.checked) break;
        var idA = parseInt(t.getAttribute('data-id'), 10);
        var itA = S.bank.find(function (b) { return b.id === idA; });
        S.bank = S.bank.filter(function (b) { return b.id !== idA; });
        S.answer = S.answer.concat([itA]);
        render();
        break;
      }
      case 'bankRemove': {
        if (S.checked) break;
        var idR = parseInt(t.getAttribute('data-id'), 10);
        var itR = S.answer.find(function (b) { return b.id === idR; });
        S.answer = S.answer.filter(function (b) { return b.id !== idR; });
        S.bank = S.bank.concat([itR]);
        render();
        break;
      }
      case 'verify': verify(); break;
      case 'next': next(); break;
      case 'finish': finishLesson(); break;
      case 'revive':
        if (S.gems < REVIVE_COST) { toast('Gemas insuficientes'); break; }
        S.gems -= REVIVE_COST; S.hearts = HEARTS_MAX; S.heartsTs = Date.now();
        persist();
        goAfterLives();
        toast('Vidas recuperadas! 💖');
        break;
      case 'sheetOk': {
        var box = document.getElementById('sheet-in'), sh = S.sheet;
        S.sheet = null;
        render();
        if (sh) { sh.then(box ? box.value : ''); if (!S.sheet && !document.querySelector('#toast.show')) render(); }
        break;
      }
      case 'sheetPick': { var chosen = S.sheet; S.sheet = null; render(); if (chosen) chosen.then(t.getAttribute('data-id')); break; }
      case 'sheetCancel': S.sheet = null; render(); break;
      case 'livesGo': goAfterLives(); break;
      case 'startDaily': startDaily(); break;
      case 'startReview': startReview(); break;
      case 'practice': startReview(true); break;
      case 'toggleSound': {
        var on = !S.soundOn;
        S.soundOn = on; // define antes para o SFX respeitar o novo estado
        set({ soundOn: on });
        if (on) SFX.correct();
        break;
      }
      case 'speak': speak(curEx().audioEs || curEx().es); break;
      case 'speakSlow': speak(curEx().audioEs || curEx().es, 0.55); break;
      case 'talkMode': resetTalk(); set({ talk: t.getAttribute('data-i') === '1', selected: null }); break;
      case 'talkHelp': S.talkOpen = true; render(); break;
      case 'micStart': micStart(); break;
      case 'matchLeft': matchLeft(parseInt(t.getAttribute('data-i'), 10)); break;
      case 'matchRight': matchRight(parseInt(t.getAttribute('data-i'), 10)); break;
      case 'teachDone': beginExercises(); break;
      case 'speakText': speak(t.getAttribute('data-text')); break;
      case 'speakOpt': speak(t.getAttribute('data-text')); break;
      case 'speakSkip': S.skipped += 1; next(); break; // não é acerto nem erro
      case 'speakSelfOk': S.speakHeard = ''; S.speakStatus = 'done'; commitSpeak(true); break;
      case 'speakRetry': speakRetry(); break;
      case 'rename': {
        ask({ title: 'Como você quer ser chamado?', input: S.name, ok: 'SALVAR', then: function (v) { if (v.trim()) set({ name: v.trim().slice(0, 24) }); } });
        break;
      }
      case 'reset': {
        ask({ title: 'Reiniciar todo o progresso?', text: 'Você perde lições, XP e conquistas dos dois idiomas. Não dá para desfazer.', ok: 'REINICIAR', danger: true, then: function () {
          try { Object.keys(COURSES).forEach(function (id) { localStorage.removeItem(COURSES[id].key); }); localStorage.removeItem('camino.course'); } catch (err) {}
          var d = defaults();
          Object.assign(S, d, { screen: 'onboarding', obStep: 0, obGoal: d.dailyGoalXp, cur: null, sit: null, exIndex: 0, correct: 0, gainedXp: 0, bank: [], answer: [], selected: null, checked: false });
          localizeDialogs(); persist(); render();
        } });
        break;
      }
    }
  });

  root.addEventListener('change', function (e) {
    if (e.target.id !== 'backup-file' || !e.target.files[0]) return;
    e.target.files[0].text().then(readBackup);
  });

  // Enter no campo de nome avança o onboarding.
  root.addEventListener('keydown', function (e) {
    if (S.sheet && e.key === 'Escape') { S.sheet = null; render(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'sheet-in') { root.querySelector('[data-act="sheetOk"]').click(); return; }
    if (e.key === 'Enter' && e.target && e.target.id === 'ob-name') {
      e.preventDefault();
      var nm = e.target.value ? e.target.value.trim().slice(0, 24) : '';
      if (!nm) { toast('Digite seu nome 🙂'); return; }
      set({ name: nm, obStep: 2 });
    }
  });

  // ===========================================================
  //  Altura real da viewport (contorna barras móveis)
  // ===========================================================
  function setAppHeight() {
    document.documentElement.style.setProperty('--app-h', window.innerHeight + 'px');
  }
  window.addEventListener('resize', setAppHeight);
  window.addEventListener('orientationchange', setAppHeight);
  setAppHeight();

  // Com o app aberto, as vidas voltam sozinhas: atualiza a cada 15 s e ao voltar ao app.
  function tickHearts() {
    if (document.hidden) return;
    var before = S.hearts;
    if (S.screen === 'lives') { render(); persist(); return; }
    if (S.hearts < HEARTS_MAX && regenHearts()) {
      persist();
      if (S.screen === 'home' && S.hearts !== before) render();
    }
  }
  setInterval(tickHearts, 15000);
  // Outra aba (ou o app instalado) gravou: esta passa a usar o que está guardado.
  var BUSY = ['lesson', 'teach', 'complete', 'levelup', 'lives'];
  function syncTabs() {
    if (document.hidden) return;
    var busy = BUSY.indexOf(S.screen) >= 0, course = null, raw = rawState();
    try { course = localStorage.getItem('camino.course'); } catch (e) { return; }
    if (!busy && course && course !== COURSE.id) { location.reload(); return; }
    if (raw === lastRaw) return;
    if (!raw) { if (!busy) location.reload(); return; } // progresso reiniciado em outra aba
    Object.assign(S, load());
    regenHearts();
    localizeDialogs();
    if (S.screen === 'onboarding' && S.onboarded) S.screen = 'home';
    if (!busy) render();
  }
  window.addEventListener('storage', syncTabs);
  window.addEventListener('pageshow', syncTabs);
  window.addEventListener('focus', syncTabs);
  document.addEventListener('visibilitychange', function () { syncTabs(); tickHearts(); });

  // pré-carrega vozes
  try {
    if (window.speechSynthesis) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = function () {};
    }
  } catch (e) {}

  // Guarda o app no aparelho para funcionar sem internet.
  if ('serviceWorker' in navigator && /^http/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').then(function () { return navigator.serviceWorker.ready; }).then(function () {
      S.offlineReady = true;
      if (S.screen === 'profile') render();
    }).catch(function () {});
  }

  // hook de teste (inofensivo em produção)
  try { window.CAMINO_TEST = { normPhrase: normPhrase, speakEvaluate: speakEvaluate }; } catch (e) {}

  if (S.onboarded && !S.newsDay) { S.newsDay = COURSE.id === 'es' ? todayStr() : 'done'; persist(); }
  render();
  try { var msg = sessionStorage.getItem('camino.toast'); if (msg) { sessionStorage.removeItem('camino.toast'); toast(esc(msg)); } } catch (e) {}
  openGroupLink();
  window.addEventListener('hashchange', openGroupLink);
})();
