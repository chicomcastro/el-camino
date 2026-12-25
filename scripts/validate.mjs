/* ============================================================
   Valida a integridade do currículo (assets/data.js).
   Usado pela CI e localmente:  node scripts/validate.mjs
   ============================================================ */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const fail = (msg) => errors.push(msg);

// Carrega data.js num "window" falso.
globalThis.window = {};
const COURSE = process.argv[2] || 'es';
const FILES = ['data', 'situations', 'testimony', 'places', 'why', 'en/data', 'en/situations', 'en/testimony', 'en/places', 'en/why', 'courses'];
// eslint-disable-next-line no-eval
FILES.forEach((f) => (0, eval)(readFileSync(join(ROOT, 'assets', f + '.js'), 'utf8')));

const C = globalThis.window.CAMINO_COURSES[COURSE];
const DATA = C.data;
const ICONS = globalThis.window.CAMINO_ICONS;

function checkExercise(ex, where) {
  if (!ex.prompt) fail(`${where}: sem prompt`);
  if (!['mcq', 'bank', 'listen', 'speak', 'cloze', 'match', 'grammar', 'pic', 'emoji', 'dialog'].includes(ex.type)) fail(`${where}: tipo inválido (${ex.type})`);
  if (ex.type === 'dialog') {
    if (!Array.isArray(ex.turns) || ex.turns.length < 1) fail(`${where}: "dialog" precisa de "turns"`);
    (ex.turns || []).forEach((tn, i) => {
      if (!tn.npc) fail(`${where}: turno ${i} sem "npc"`);
      if (!Array.isArray(tn.options) || tn.options.length < 2) fail(`${where}: turno ${i} poucas opções`);
      if (!Array.isArray(tn.optionsPt) || tn.optionsPt.length !== tn.options.length || tn.optionsPt.some((o) => !o)) fail(`${where}: turno ${i} precisa de "optionsPt", com a tradução de cada opção`);
      if (new Set(tn.options).size !== tn.options.length) fail(`${where}: turno ${i} opções duplicadas`);
      if (typeof tn.correct !== 'number' || !tn.options[tn.correct]) fail(`${where}: turno ${i} "correct" inválido`);
      // "accept": respostas alternativas válidas no turno
      if (tn.accept !== undefined) {
        if (!Array.isArray(tn.accept) || tn.accept.length < 1) fail(`${where}: turno ${i} "accept" deve ser lista não-vazia`);
        (tn.accept || []).forEach((a) => { if (typeof a !== 'number' || !tn.options[a]) fail(`${where}: turno ${i} "accept" índice inválido (${a})`); });
        if (Array.isArray(tn.accept) && tn.accept.indexOf(tn.correct) < 0) fail(`${where}: turno ${i} "accept" deve incluir "correct"`);
      }
      // "branches": opção → índice do próximo turno (ramificação)
      if (tn.branches !== undefined) {
        if (typeof tn.branches !== 'object' || tn.branches === null) fail(`${where}: turno ${i} "branches" deve ser objeto`);
        else Object.keys(tn.branches).forEach((k) => {
          const oi = Number(k); const dest = tn.branches[k];
          if (!Number.isInteger(oi) || !tn.options[oi]) fail(`${where}: turno ${i} "branches" opção inválida (${k})`);
          if (!Number.isInteger(dest) || dest < 0 || dest >= (ex.turns || []).length) fail(`${where}: turno ${i} "branches" destino inválido (${dest})`);
        });
      }
    });
    return;
  }
  if (ex.type === 'emoji') {
    if (!ex.emoji || typeof ex.emoji !== 'string') fail(`${where}: "emoji" sem "emoji"`);
    if (!Array.isArray(ex.options) || ex.options.length < 2) fail(`${where}: poucas opções`);
    if (new Set(ex.options).size !== ex.options.length) fail(`${where}: opções duplicadas`);
    if (typeof ex.correct !== 'number' || !ex.options[ex.correct]) fail(`${where}: índice "correct" inválido`);
    return;
  }
  if (ex.type === 'pic') {
    if (!ex.es || typeof ex.es !== 'string') fail(`${where}: "pic" sem "es"`);
    if (!Array.isArray(ex.options) || ex.options.length < 2) fail(`${where}: poucas opções`);
    if (typeof ex.correct !== 'number' || !ex.options[ex.correct]) fail(`${where}: índice "correct" inválido`);
    return;
  }
  if (ex.type === 'grammar') {
    if (!ex.title) fail(`${where}: "grammar" sem "title"`);
    if (!Array.isArray(ex.rows) || ex.rows.length < 1) fail(`${where}: "grammar" precisa de "rows"`);
    (ex.rows || []).forEach((r, i) => { if (!Array.isArray(r) || r.length !== 2 || !r[0] || !r[1]) fail(`${where}: row ${i} inválida (espera [a, b])`); });
    return;
  }
  if (ex.type === 'speak') {
    if (!ex.es || typeof ex.es !== 'string') fail(`${where}: exercício "speak" sem "es"`);
    return;
  }
  if (ex.type === 'match') {
    if (!Array.isArray(ex.pairs) || ex.pairs.length < 2) fail(`${where}: "match" precisa de >= 2 pares`);
    (ex.pairs || []).forEach((p, i) => {
      if (!Array.isArray(p) || p.length !== 2 || !p[0] || !p[1]) fail(`${where}: par ${i} inválido (espera ["es","pt"])`);
    });
    return;
  }
  if (ex.type === 'cloze') {
    if (!ex.sentence || ex.sentence.indexOf('___') < 0) fail(`${where}: "cloze" precisa de "sentence" com "___"`);
    if (!Array.isArray(ex.options) || ex.options.length < 2) fail(`${where}: poucas opções`);
    if (typeof ex.correct !== 'number' || !ex.options || !ex.options[ex.correct]) fail(`${where}: índice "correct" inválido`);
    return;
  }
  if (ex.type === 'mcq') {
    if (!Array.isArray(ex.options) || ex.options.length < 2) fail(`${where}: poucas opções`);
    if (typeof ex.correct !== 'number' || !ex.options || !ex.options[ex.correct]) {
      fail(`${where}: índice "correct" inválido`);
    }
  } else {
    if (!Array.isArray(ex.words) || ex.words.length === 0) fail(`${where}: sem "words"`);
    if (!Array.isArray(ex.solution) || ex.solution.length === 0) fail(`${where}: sem "solution"`);
    for (const w of ex.solution || []) {
      if (!(ex.words || []).includes(w)) fail(`${where}: palavra da solução fora do banco: "${w}"`);
    }
    if (ex.type === 'listen' && !ex.audioEs) fail(`${where}: exercício "listen" sem audioEs`);
  }
}

if (!DATA || !ICONS) {
  fail('data.js não definiu window.CAMINO_DATA / window.CAMINO_ICONS');
} else {
  if (!Array.isArray(DATA.levels) || DATA.levels.length === 0) fail('levels vazio');

  let lessons = 0, exercises = 0, modules = 0;
  const lessonIds = new Set();
  const levelIds = new Set();

  for (const lv of DATA.levels) {
    for (const key of ['id', 'name', 'accent']) {
      if (!lv[key]) fail(`nível ${lv.id || '?'} sem campo "${key}"`);
    }
    if (levelIds.has(lv.id)) fail(`id de nível duplicado: ${lv.id}`);
    levelIds.add(lv.id);
    if (!Array.isArray(lv.modules) || lv.modules.length === 0) fail(`nível ${lv.id} sem módulos`);

    for (const mod of lv.modules || []) {
      modules++;
      if (!mod.id) fail(`módulo sem id no nível ${lv.id}`);
      if (!ICONS[mod.icon]) fail(`módulo ${mod.id} usa ícone inexistente: "${mod.icon}"`);
      if (!mod.color || !mod.theme) fail(`módulo ${mod.id} sem theme/color`);
      if (!Array.isArray(mod.lessons) || mod.lessons.length === 0) fail(`módulo ${mod.id} sem lições`);

      for (const l of mod.lessons || []) {
        lessons++;
        if (!l.id) fail(`lição sem id no módulo ${mod.id}`);
        if (lessonIds.has(l.id)) fail(`id de lição duplicado: ${l.id}`);
        lessonIds.add(l.id);
        if (!ICONS[l.icon]) fail(`lição ${l.id} usa ícone inexistente: "${l.icon}"`);
        if (l.teach !== undefined) {
          if (!Array.isArray(l.teach) || l.teach.length === 0) fail(`lição ${l.id}: "teach" deve ser uma lista não-vazia`);
          (l.teach || []).forEach((t, i) => { if (!t || !t.es || !t.pt) fail(`lição ${l.id}: teach[${i}] precisa de es e pt`); });
        }
        if (!Array.isArray(l.exercises) || l.exercises.length === 0) fail(`lição ${l.id} sem exercícios`);
        (l.exercises || []).forEach((ex, i) => { exercises++; checkExercise(ex, `${l.id}#${i} (${ex.type})`); });
      }
    }
  }

  // Explicações de erro (assets/why.js)
  const exIds = new Set();
  const SITS = C.situations;
  const trail = DATA.levels.flatMap((lv) => lv.modules.flatMap((mo) => mo.lessons));
  SITS.extra.forEach((l) => { if (lessonIds.has(l.id)) fail(`situação com id repetido: ${l.id}`); l.exercises.forEach((ex, i) => checkExercise(ex, `${l.id}#${i} (${ex.type})`)); });
  const all = trail.concat(SITS.extra);
  const known = new Set(all.map((l) => l.id));
  const listed = SITS.groups.flatMap((g) => g.items);
  [...listed, ...SITS.trip].forEach((id) => { if (!known.has(id)) fail(`situação inexistente: ${id}`); });
  if (new Set(listed).size !== listed.length) fail('situação listada em dois grupos');
  SITS.groups.forEach((g) => { if (!ICONS[g.icon]) fail(`situações: ícone inexistente "${g.icon}"`); });
  all.forEach((l) => l.exercises.forEach((_, i) => exIds.add(`${l.id}#${i}`)));
  for (const [id, text] of Object.entries(C.why)) {
    if (!exIds.has(id)) fail(`why.js: exercício inexistente "${id}"`);
    if (text.length > 120) fail(`why.js: "${id}" passa de 120 caracteres`);
  }

  // A resposta certa não pode se entregar pelo tamanho nem pelo áudio.
  const longest = (opts, c) => opts.every((o, i) => i === c || o.length < opts[c].length);
  const share = (list) => list.filter(([o, c]) => longest(o, c)).length / list.length;
  const exs = all.flatMap((l) => l.exercises.map((e, i) => ({ ...e, id: `${l.id}#${i}` })));
  const turns = exs.filter((e) => e.type === 'dialog').flatMap((e) => e.turns.map((t) => [t.options, t.correct]));
  const mcqs = exs.filter((e) => e.type === 'mcq').map((e) => [e.options, e.correct]);
  if (share(turns) > 0.4) fail(`diálogos: a certa é a mais longa em ${Math.round(share(turns) * 100)}% (máx. 40%)`);
  if (share(mcqs) > 0.4) fail(`múltipla escolha: a certa é a mais longa em ${Math.round(share(mcqs) * 100)}% (máx. 40%)`);
  const flat = (s) => s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, '').trim();
  exs.filter((e) => e.type === 'mcq' && e.audioEs && flat(e.options[e.correct]) === flat(e.audioEs)).forEach((e) => fail(`${e.id}: o áudio entrega a resposta`));
  console.log(`Certa é a mais longa: ${Math.round(share(turns) * 100)}% nos diálogos, ${Math.round(share(mcqs) * 100)}% na múltipla escolha`);

  // Destinos
  if (new Set(C.places.list.map((p) => p.id)).size !== C.places.list.length) fail('destino com id repetido');
  if (C.places.list.some((p, i, l) => i && l[i - 1].group && !p.group)) fail('destinos com grupo ficam no fim da lista');
  for (const p of C.places.list) {
    if (!p.langs[0].startsWith(C.lang + '-') || p.coin.length !== 2 || p.cafe.length !== 2 || p.taxi.length !== 2) fail(`destino ${p.id}: dados incompletos`);
    if (p.words.length < 4 || p.words.some((w) => !w.es || !w.pt)) fail(`destino ${p.id}: palavras incompletas`);
  }

  // Meu testemunho
  for (const p of C.testimony) {
    if (new Set(p.options.map((o) => o.id)).size !== p.options.length) fail(`testemunho ${p.id}: id repetido`);
    p.options.forEach((o) => { if (!o.pt || !o.es || (Array.isArray(o.es) && o.es.length !== 2)) fail(`testemunho ${p.id}/${o.id}: tradução incompleta`); });
  }

  // Conquistas
  if (!Array.isArray(DATA.achievements) || DATA.achievements.length === 0) fail('achievements vazio');
  for (const a of DATA.achievements || []) {
    if (!a.id || !a.name) fail('conquista sem id/name');
    if (!ICONS[a.icon]) fail(`conquista ${a.id} usa ícone inexistente: "${a.icon}"`);
    if (!['level', 'lessons', 'streak', 'xp'].includes(a.kind)) fail(`conquista ${a.id}: kind inválido (${a.kind})`);
    if (a.kind === 'level' && !levelIds.has(a.n)) fail(`conquista ${a.id}: nível "${a.n}" inexistente`);
    if (a.kind === 'lessons' && (typeof a.n !== 'number' || a.n < 1 || a.n > lessons)) {
      fail(`conquista ${a.id}: n (${a.n}) fora de 1..${lessons}`);
    }
    if ((a.kind === 'streak' || a.kind === 'xp') && (typeof a.n !== 'number' || a.n < 1)) fail(`conquista ${a.id}: n inválido`);
  }

  // Versículos (aba "Bolso")
  if (DATA.verses !== undefined) {
    if (!Array.isArray(DATA.verses) || DATA.verses.length === 0) fail('verses vazio');
    (DATA.verses || []).forEach((v, i) => {
      if (!v || !v.ref || !v.es || !v.pt) fail(`verses[${i}] precisa de ref, es e pt`);
    });
  }

  // Frases de bolso (aba "Bolso")
  if (DATA.pocket !== undefined) {
    if (!Array.isArray(DATA.pocket) || DATA.pocket.length === 0) fail('pocket vazio');
    (DATA.pocket || []).forEach((g, i) => {
      if (!g || !g.title) fail(`pocket[${i}] sem title`);
      if (g && g.icon && !ICONS[g.icon]) fail(`pocket[${i}] usa ícone inexistente: "${g.icon}"`);
      if (!Array.isArray(g.items) || g.items.length === 0) fail(`pocket[${i}] sem items`);
      (g.items || []).forEach((it, j) => { if (!it || !it.es || !it.pt) fail(`pocket[${i}].items[${j}] precisa de es e pt`); });
    });
  }

  console.log(`Currículo de ${C.name}: ${DATA.levels.length} níveis · ${modules} módulos · ${lessons} lições · ${exercises} exercícios · ${DATA.achievements.length} conquistas`);
}

if (errors.length) {
  console.error(`\n✖ ${errors.length} problema(s) encontrado(s):`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log('✓ Currículo válido.');
