const test = require('node:test');
const assert = require('node:assert/strict');
process.env.TZ = 'America/Sao_Paulo';
const C = require('../../assets/core.js');
const at = (s) => new Date(s).getTime();

test('o dia vira à meia-noite local, não às 21h', () => {
  assert.equal(C.dayStr(at('2026-12-22T20:50:00-03:00')), '2026-12-22');
  assert.equal(C.dayStr(at('2026-12-22T23:59:00-03:00')), '2026-12-22');
  assert.equal(C.dayStr(at('2026-12-23T00:01:00-03:00')), '2026-12-23');
});
test('anda pelo calendário na virada de mês e de ano', () => {
  assert.equal(C.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(C.addDays('2028-03-01', -1), '2028-02-29');
});
test('a ofensiva vale até o fim do dia seguinte', () => {
  assert.equal(C.streakNow(9, '2026-12-22', '2026-12-22'), 9);
  assert.equal(C.streakNow(9, '2026-12-22', '2026-12-23'), 9);
  assert.equal(C.streakNow(9, '2026-12-22', '2026-12-24'), 0);
  assert.equal(C.streakNow(9, null, '2026-12-24'), 0);
  // data gravada pela versão antiga (UTC), um dia à frente
  assert.equal(C.streakNow(9, '2026-12-23', '2026-12-22'), 9);
});
test('vidas regeneram no ritmo certo e guardam o tempo que sobrou', () => {
  const m = 60_000;
  assert.deepEqual(C.regen(0, 0 + 1, 1 + 45 * m, 5, 20 * m), { hearts: 2, ts: 1 + 40 * m });
  assert.deepEqual(C.regen(3, 1, 1 + 500 * m, 5, 20 * m), { hearts: 5, ts: 1 + 500 * m });
  assert.deepEqual(C.regen(2, 900 * m, 10 * m, 5, 20 * m), { hearts: 2, ts: 10 * m });
});
test('dias até a viagem', () => {
  assert.equal(C.daysBetween('2026-12-25', '2027-01-06'), 12);
  assert.equal(C.daysBetween('2026-12-25', '2026-12-25'), 0);
  assert.equal(C.daysBetween('2026-12-25', '2026-12-20'), -5);
});

const lim = { goals: [20, 50, 100, 150], lessons: 76, hearts: 5, places: ['MX'] };
test('código vai e volta com acentos, e código cortado é recusado', () => {
  const x = { kind: 'member', data: { name: 'João Ñandú 🕊️' } };
  const code = C.pack(x);
  assert.deepEqual(C.unpackAll('oi ' + code + ' tchau'), [x]);
  assert.deepEqual(C.unpackAll(code.slice(0, -8)), []);
  assert.deepEqual(C.unpackAll('nada aqui'), []);
});
test('cópia adulterada não entra: só campos conhecidos, no formato certo', () => {
  const s = C.cleanBackup({ name: 'Ana', progress: 9999, hearts: -3, trip: '"><img src=x onerror=alert(1)>', place: 'XX', dailyGoalXp: 7,
    srs: { 'a#1': { box: 99, due: 'x' }, '<b>': {} }, sitDone: { ok: '2026-12-25', ruim: 'hoje' }, group: { z: { id: '"onclick', name: 'x', on: '2026-12-25' } }, extra: 1 }, lim);
  assert.equal(s.progress, 76); assert.equal(s.hearts, 0); assert.equal(s.trip, null); assert.equal(s.place, null); assert.equal(s.dailyGoalXp, 50);
  assert.deepEqual(s.srs, { 'a#1': { box: 5, due: 0 } });
  assert.deepEqual(s.sitDone, { ok: '2026-12-25' }); assert.deepEqual(s.group, {}); assert.equal('extra' in s, false);
  assert.equal(C.cleanBackup({ foo: 1 }, lim), null);
});
