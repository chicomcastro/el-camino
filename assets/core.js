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

  var api = { dayStr: dayStr, addDays: addDays, daysBetween: daysBetween, streakNow: streakNow, regen: regen };
  root.CAMINO_CORE = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
