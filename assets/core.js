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
      place: lim.places.indexOf(d.place) >= 0 ? d.place : null, session: null, sitDone: {}, srs: {}, story: null, uid: null, group: {},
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
    return { id: d.id, name: d.name.trim().slice(0, 24) || 'Aluno', lessons: int(d.lessons, 1000), sits: int(d.sits, 1000), last: isDay(d.last) ? d.last : null, on: d.on };
  }

  var api = { pack: pack, unpackAll: unpackAll, cleanBackup: cleanBackup, cleanMember: cleanMember, dayStr: dayStr, addDays: addDays, daysBetween: daysBetween, streakNow: streakNow, regen: regen };
  root.CAMINO_CORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
