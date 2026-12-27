/* ============================================================
   Camino — regras puras (sem tela), usadas pelo app e pelos testes
   ============================================================ */
(function (root) {
  'use strict';

  // Dia no fuso do aparelho, em 'AAAA-MM-DD' (compara como texto).
  function dayStr(ms) {
    var d = new Date(ms);
    var two = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  }
  // Anda pelo calendário (e não por 24 h) para não errar no horário de verão.
  function addDays(day, n) {
    var p = day.split('-').map(Number);
    return dayStr(new Date(p[0], p[1] - 1, p[2] + n, 12).getTime());
  }

  function daysBetween(a, b) {
    var ms = function (d) { var p = d.split('-').map(Number); return Date.UTC(p[0], p[1] - 1, p[2]); };
    return Math.round((ms(b) - ms(a)) / 86400000);
  }

  // A ofensiva vale enquanto a meta foi batida hoje ou ontem.
  function streakNow(streak, goalMetDate, today) {
    if (!streak || !goalMetDate) return 0;
    return goalMetDate >= addDays(today, -1) ? streak : 0;
  }

  // Vidas ganhas desde `ts`; devolve também o novo início da contagem.
  function regen(hearts, ts, now, max, every) {
    if (hearts >= max) return { hearts: hearts, ts: now };
    var from = Math.min(ts || now, now); // relógio atrasado não trava a contagem
    var gained = Math.floor((now - from) / every);
    if (gained <= 0) return { hearts: hearts, ts: from };
    var h = Math.min(max, hearts + gained);
    return { hearts: h, ts: h >= max ? now : from + gained * every };
  }

  // ---- Dois cursos, um aluno ----
  // Nome, meta, ofensiva, vidas, gemas e turma são do aluno; o resto é de cada curso.
  var SHARED = ['name', 'onboarded', 'dailyGoalXp', 'soundOn', 'talk', 'totalXp', 'gems', 'xpToday', 'xpTodayDate', 'goalMetDate',
    'hearts', 'heartsTs', 'streak', 'bestStreak', 'lastActive', 'uid', 'group', 'newsDay'];
  function withShared(target, from) {
    var out = Object.assign({}, target);
    SHARED.forEach(function (f) { if (from[f] !== undefined) out[f] = from[f]; });
    ['totalXp', 'bestStreak'].forEach(function (f) { if (target[f] > from[f]) out[f] = target[f]; }); // só crescem
    return out;
  }

  // Duas abas gravaram o mesmo curso: fica o maior avanço, e nada treinado se perde.
  function mergeSaved(mine, theirs) {
    var out = Object.assign({}, mine), late = function (a, b) { return (a || '') >= (b || '') ? a : b; };
    if (!theirs || typeof theirs !== 'object') return out;
    ['progress', 'totalXp', 'bestStreak'].forEach(function (f) { out[f] = Math.max(mine[f] || 0, theirs[f] || 0); });
    if ((theirs.progress || 0) > (mine.progress || 0)) out.session = theirs.session || null;
    if ((theirs.goalMetDate || '') > (mine.goalMetDate || '')) { out.goalMetDate = theirs.goalMetDate; out.streak = theirs.streak; }
    if (mine.xpTodayDate === theirs.xpTodayDate) out.xpToday = Math.max(mine.xpToday || 0, theirs.xpToday || 0);
    out.dailyDoneDate = late(mine.dailyDoneDate, theirs.dailyDoneDate) || null;
    out.lastActive = late(mine.lastActive, theirs.lastActive) || null;
    ['sitDone', 'srs', 'group'].forEach(function (f) { out[f] = Object.assign({}, theirs[f], mine[f]); });
    ['uid', 'story', 'place', 'trip'].forEach(function (f) { out[f] = mine[f] || theirs[f] || null; });
    if (!mine.onboarded && theirs.onboarded) ['onboarded', 'name', 'dailyGoalXp', 'gems', 'hearts', 'heartsTs'].forEach(function (f) { out[f] = theirs[f]; });
    return out;
  }

  // ---- Comparar falas ----
  // O reconhecimento devolve "20", "$10" e "I'm" onde a frase diz "twenty", "ten dollars" e "I am".
  var NUMBERS = {
    es: 'dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte',
    en: 'two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty',
  };
  function norm(text, lang) {
    var s = (text || '').toLowerCase().replace(/[’‘]/g, "'").replace(/([$£€])\s?(\d+)/g, function (_, c, n) {
      return n + ' ' + (lang === 'en' ? { $: 'dollars', '£': 'pounds', '€': 'euros' }[c] : { $: 'pesos', '£': 'libras', '€': 'euros' }[c]);
    });
    if (lang === 'en') {
      s = s.replace(/\bwon't\b/g, 'will not').replace(/\bcan't\b|\bcannot\b/g, 'can not').replace(/n't\b/g, ' not')
        .replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would').replace(/'s\b/g, ' is');
    }
    var list = NUMBERS[lang].split(' ');
    return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').split(/\s+/).filter(Boolean)
      .map(function (w) { var i = list.indexOf(w); return i >= 0 ? String(i + 2) : w; }).join(' ');
  }
  // Acertos por palavra da frase original; `ok` a partir de 60%.
  function evaluate(alts, target, lang) {
    var words = target.split(/\s+/).map(function (w) { return norm(w, lang).split(' ').filter(Boolean); });
    var best = { acc: 0, hits: words.map(function () { return false; }), heard: '' };
    (alts || []).forEach(function (a) {
      var said = norm(a, lang).split(' ');
      var hits = words.map(function (w) { return w.every(function (x) { return said.indexOf(x) >= 0; }); });
      var acc = hits.length ? hits.filter(Boolean).length / hits.length : 0;
      if (acc > best.acc || !best.heard) best = { acc: acc, hits: hits, heard: a };
    });
    best.ok = best.acc >= 0.6;
    return best;
  }

  // ---- Códigos para guardar e compartilhar ----
  // "CAMINO1.<conteúdo>.<soma>": a soma acusa código cortado ao copiar.
  function checksum(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function pack(obj) {
    var bytes = new TextEncoder().encode(JSON.stringify(obj)), bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    var body = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return 'CAMINO1.' + body + '.' + checksum(body);
  }
  // Devolve todos os códigos válidos de um texto (uma conversa inteira colada, por exemplo).
  function unpackAll(text) {
    var out = [], re = /CAMINO1\.([\w-]+)\.([a-z0-9]+)/g, m;
    while ((m = re.exec(text || ''))) {
      if (checksum(m[1]) !== m[2]) continue;
      try {
        var bin = atob(m[1].replace(/-/g, '+').replace(/_/g, '/'));
        out.push(JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, function (c) { return c.charCodeAt(0); }))));
      } catch (e) {}
    }
    return out;
  }

  var isDay = function (v) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v); };
  var int = function (v, max) { return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0; };
  var isObj = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };

  // Cópia vinda de fora: só entra o que o app conhece, no formato certo.
  function cleanBackup(d, lim) {
    if (!isObj(d) || typeof d.name !== 'string' || typeof d.progress !== 'number') return null;
    var s = {
      name: d.name.trim().slice(0, 24) || 'Aluno', onboarded: true, soundOn: d.soundOn !== false, talk: d.talk === true,
      dailyGoalXp: lim.goals.indexOf(d.dailyGoalXp) >= 0 ? d.dailyGoalXp : 50,
      progress: int(d.progress, lim.lessons), totalXp: int(d.totalXp, 1e7), gems: int(d.gems, 1e6), xpToday: int(d.xpToday, 1e5),
      hearts: int(d.hearts, lim.hearts), heartsTs: int(d.heartsTs, 1e14), streak: int(d.streak, 1e4), bestStreak: int(d.bestStreak, 1e4),
      place: lim.places.indexOf(d.place) >= 0 ? d.place : null, session: null, sitDone: {}, srs: {}, story: null, uid: null, group: {}, newsDay: 'done',
    };
    ['xpTodayDate', 'dailyDoneDate', 'goalMetDate', 'lastActive', 'trip'].forEach(function (f) { s[f] = isDay(d[f]) ? d[f] : null; });
    if (isObj(d.sitDone)) Object.keys(d.sitDone).forEach(function (id) { if (/^[\w-]+$/.test(id) && isDay(d.sitDone[id])) s.sitDone[id] = d.sitDone[id]; });
    if (isObj(d.srs)) Object.keys(d.srs).forEach(function (id) {
      var i = d.srs[id];
      if (/^[\w-]+#\d+$/.test(id) && isObj(i)) s.srs[id] = { box: int(i.box, 5), due: int(i.due, 1e14) };
    });
    if (isObj(d.story) && isObj(d.story.picks)) {
      s.story = { voice: d.story.voice === 1 ? 1 : 0, picks: {} };
      ['antes', 'encontro', 'agora', 'fim'].forEach(function (p) {
        s.story.picks[p] = (Array.isArray(d.story.picks[p]) ? d.story.picks[p] : []).filter(function (x) { return typeof x === 'string'; });
      });
    }
    if (typeof d.uid === 'string' && /^[a-z0-9]{6,20}$/.test(d.uid)) s.uid = d.uid;
    if (isObj(d.group)) Object.keys(d.group).forEach(function (id) { var m = cleanMember(d.group[id]); if (m) s.group[m.id] = m; });
    return s;
  }
  // Progresso de um membro da turma.
  function cleanMember(d) {
    if (!isObj(d) || typeof d.id !== 'string' || !/^[a-z0-9]{6,20}$/.test(d.id) || typeof d.name !== 'string' || !isDay(d.on)) return null;
    return { id: d.id, name: d.name.trim().slice(0, 24) || 'Aluno', lessons: int(d.lessons, 1000), sits: int(d.sits, 1000), last: isDay(d.last) ? d.last : null, on: d.on,
      langs: (Array.isArray(d.langs) ? d.langs : []).filter(function (l) { return l === 'es' || l === 'en'; }) };
  }

  var api = { withShared: withShared, mergeSaved: mergeSaved, norm: norm, evaluate: evaluate, pack: pack, unpackAll: unpackAll, cleanBackup: cleanBackup, cleanMember: cleanMember, dayStr: dayStr, addDays: addDays, daysBetween: daysBetween, streakNow: streakNow, regen: regen };
  root.CAMINO_CORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
