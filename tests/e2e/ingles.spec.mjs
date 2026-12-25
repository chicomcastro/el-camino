import { readFileSync } from 'node:fs';
import { test, expect, open, openEn, savedEn, act, screen, saved, startLesson, lessons, solve, evidence, student } from './helpers.mjs';
import { semBarreiras } from './axe.mjs';

const hoje = new Date('2026-12-25T10:00:00-03:00');
const estado = (page, k) => page.evaluate((x) => JSON.parse(localStorage.getItem(x)), k);

test('quem chega pode escolher inglês e concluir a primeira lição', async ({ page }) => {
  await open(page, null);
  await evidence(page, 'escolha');
  await page.locator('[data-act="obCourse"][data-id="en"]').click();
  await expect(page.locator('#ob-name')).toBeVisible();
  await page.fill('#ob-name', 'Ana'); await act(page, 'obName').click();
  await expect(page.locator('#ob-place option')).toHaveText(['Ainda não sei', /África do Sul/, /Austrália/, /Canadá/, /Estados Unidos/, /Irlanda/, /Nova Zelândia/, /Reino Unido/, /Europa/, /África$/, /Américas/, /Ásia ou Oceania/]);
  await page.selectOption('#ob-place', 'GB'); await act(page, 'obTrip').click();
  await act(page, 'obFinish').click();
  await expect(page.getByText('Hi, Ana!')).toBeVisible();
  await page.waitForTimeout(2600);
  await evidence(page, 'inicio');
  await startLesson(page, 0);
  await solve(page, (await lessons(page))[0].exercises);
  await expect(page.getByText('Lesson complete!')).toBeVisible();
  await act(page, 'finish').click();
  expect((await savedEn(page)).progress).toBe(1);
  expect(await estado(page, 'camino.v1')).toBeNull();
});

test('todas as lições de inglês podem ser concluídas', async ({ page }) => {
  test.setTimeout(120_000);
  await openEn(page);
  const all = await lessons(page);
  expect(all).toHaveLength(76);
  for (let i = 0; i < all.length; i++) {
    await startLesson(page, i);
    await solve(page, all[i].exercises);
    expect(await screen(page), all[i].id).toBe('complete');
    await act(page, 'finish').click();
    if (await act(page, 'finishLevelUp').count()) await act(page, 'finishLevelUp').click();
    expect((await savedEn(page)).progress, all[i].id).toBe(i + 1);
  }
  await expect(page.getByText('Congratulations!')).toBeVisible();
});

test('todas as situações em inglês podem ser concluídas', async ({ page }) => {
  test.setTimeout(90_000);
  await openEn(page);
  await act(page, 'goSituations').click();
  const all = await page.evaluate(() => {
    const C = window.CAMINO_COURSE; const l = C.data.levels.flatMap((x) => x.modules.flatMap((m) => m.lessons)).concat(C.situations.extra);
    return C.situations.groups.flatMap((g) => g.items).map((id) => l.find((x) => x.id === id));
  });
  for (const l of all) {
    await page.locator(`[data-id="${l.id}"]`).click();
    await solve(page, l.exercises);
    expect(await screen(page), l.id).toBe('complete');
    await act(page, 'finish').click();
  }
  expect(Object.keys((await savedEn(page)).sitDone)).toHaveLength(20);
});

test('quem já usava vê a novidade por um dia, troca e volta sem perder nada', async ({ page }) => {
  await page.clock.install({ time: hoje });
  const antes = student({ newsDay: undefined, progress: 22, totalXp: 900, streak: 4, goalMetDate: '2026-12-24', srs: { 'ini-m1-l1#0': { box: 2, due: 9e15 } } });
  await open(page, antes);
  await expect(page.locator('.daily')).toContainText('Novidade: agora tem inglês');
  await evidence(page, 'novidade');
  await page.locator('.daily').click();
  await evidence(page, 'trocar');
  await page.locator('[data-act="sheetPick"][data-id="en"]').click();
  await expect(page.getByText('Hi, Ana!')).toBeVisible();
  const en = await savedEn(page);
  expect([en.progress || 0, en.streak, en.totalXp, en.srs]).toEqual([0, 4, 900, undefined]);
  await startLesson(page, 0);
  await solve(page, (await lessons(page))[0].exercises);
  await act(page, 'finish').click();
  await page.locator('.where').click();
  await expect(page.locator('[data-act="sheetPick"][data-id="es"]')).toContainText('22 lições feitas');
  await page.locator('[data-act="sheetPick"][data-id="es"]').click();
  await expect(page.getByText('¡Hola, Ana!')).toBeVisible();
  const es = await saved(page);
  expect([es.progress, es.totalXp > 900, es.srs]).toEqual([22, true, antes.srs]);
  await expect(page.locator('.daily')).not.toContainText('Novidade');
});

test('voz, moeda e palavras seguem o país', async ({ page }) => {
  await page.addInitScript(() => {
    window.__falas = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => ['es-MX', 'en-US', 'en-GB'].map((lang) => ({ lang })), cancel() {}, speak(u) { window.__falas.push([u.text, u.lang]); } } });
  });
  await openEn(page, student({ place: 'IE' }));
  await act(page, 'goGuide').click();
  await expect(page.locator('.pocket-group').first()).toContainText("What's the craic?");
  await evidence(page, 'bolso');
  await page.locator('.pocket-item').first().click();
  expect(await page.evaluate(() => window.__falas.at(-1))).toEqual(['Grand', 'en-GB']);
  await act(page, 'goSituations').click();
  await page.locator('[data-id="bas-m4-l2"]').click(); await act(page, 'teachDone').click();
  for (let i = 0; i < 3; i++) { await page.locator('.opt[data-i="0"]').click(); await act(page, 'verify').click(); await act(page, 'next').click(); }
  await expect(page.locator('.dlg-row.npc').last()).toContainText("That's fifteen euros.");
  await expect(page.locator('.dlg-row.npc').last()).toContainText('São quinze euros.');
});

test('a fala aceita contração e número como o reconhecimento devolve', async ({ page }) => {
  await page.addInitScript(() => {
    window.SpeechRecognition = undefined;
    window.webkitSpeechRecognition = class { start() { window.__lang = this.lang; setTimeout(() => { this.onresult({ results: [[{ transcript: window.__fala }]] }); this.onend(); }, 50); } };
  });
  await openEn(page, student({ talk: true }));
  await act(page, 'goSituations').click();
  await page.locator('[data-id="bas-m3-l3"]').click(); await act(page, 'teachDone').click();
  await expect(page.locator('.talk-idea')).toContainText('Diga em inglês');
  await evidence(page, 'falar');
  await page.evaluate(() => { window.__fala = 'hi I am fine thanks'; });
  await act(page, 'micStart').click();
  await expect(page.locator('.feedback .ttl')).toHaveText('Well done!');
  expect(await page.evaluate(() => window.__lang)).toBe('en-US');
});

test('testemunho em inglês não pergunta o gênero', async ({ page }) => {
  await openEn(page);
  await act(page, 'goGuide').click(); await page.locator('[data-tab="story"]').click();
  await act(page, 'storyStart').click();
  await expect(page.locator('.voice')).toHaveCount(0);
  for (const id of ['so', 'amigo', 'paz', 'evoce']) { await page.locator(`[data-act="storyPick"][data-id="${id}"]`).click(); await act(page, 'storyNext').click(); }
  await expect(page.locator('.story-line .es')).toHaveText(['I felt alone.', 'A friend told me about Jesus.', 'Now I have peace.', 'How about you, what do you believe?']);
  await evidence(page, 'testemunho');
});

test('a cópia leva os dois idiomas, e a cópia antiga continua valendo', async ({ page, browser }) => {
  await page.addInitScript((v) => { if (!localStorage.getItem('camino.v1')) localStorage.setItem('camino.v1', v); }, JSON.stringify(student({ progress: 12, place: 'PE' })));
  await openEn(page, student({ progress: 5, place: 'US', totalXp: 700 }));
  await act(page, 'goProfile').click();
  const [d] = await Promise.all([page.waitForEvent('download'), act(page, 'backupSave').click()]);
  const novo = readFileSync(await d.path());
  const antigo = Buffer.from(await page.evaluate((s) => window.CAMINO_CORE.pack({ kind: 'backup', data: s }), student({ name: 'Rui', progress: 8 })));
  for (const [arquivo, ola, es, en] of [[novo, 'Hi, Ana!', 12, 5], [antigo, '¡Hola, Rui!', 8, null]]) {
    const outro = await (await browser.newContext({ baseURL: 'http://localhost:8137', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
    await open(outro, student({ name: 'Novo' }));
    await act(outro, 'goProfile').click();
    await outro.setInputFiles('#backup-file', { name: 'x.txt', mimeType: 'text/plain', buffer: arquivo });
    await act(outro, 'sheetOk').click();
    await expect(outro.getByText(ola)).toBeVisible();
    expect((await saved(outro)).progress).toBe(es);
    expect((await savedEn(outro))?.progress ?? null).toBe(en);
    await outro.context().close();
  }
});

test('o líder vê a soma dos dois idiomas', async ({ page }) => {
  await page.addInitScript((v) => { navigator.share = (d) => { window.__enviado = d.text; return Promise.resolve(); }; localStorage.setItem('camino.v1', v); }, JSON.stringify(student({ progress: 12 })));
  await openEn(page, student({ progress: 5 }));
  await act(page, 'goProfile').click(); await act(page, 'goGroup').click(); await act(page, 'groupShare').click();
  const texto = await page.evaluate(() => window.__enviado);
  expect(texto).toContain('17 lições');
  const m = await page.evaluate((t) => window.CAMINO_CORE.unpackAll(t)[0].data, texto);
  expect([m.lessons, m.langs]).toEqual([17, ['en', 'es']]);
});

test('reiniciar apaga os dois idiomas', async ({ page }) => {
  await openEn(page, student({ progress: 5 }));
  await act(page, 'goProfile').click(); await act(page, 'reset').click(); await act(page, 'sheetOk').click();
  await expect(page.locator('[data-act="obCourse"]')).toHaveCount(2);
  expect(await page.evaluate(() => localStorage.getItem('camino.course'))).toBeNull();
});

// Erra todas as perguntas até `last` e devolve as que ficaram sem explicação.
async function solveWrong(page, exs, last, id) {
  const mudos = [];
  for (let n = 0; n <= last; n++) {
    if (!['mcq', 'cloze'].includes(exs[n].type)) { await solve(page, exs, { from: n, until: n + 1 }); continue; }
    const why = await page.evaluate((i) => {
      document.querySelector(`[data-act="select"][data-i="${i}"]`).click(); document.querySelector('[data-act="verify"]').click();
      return document.querySelector('.why')?.textContent;
    }, 1);
    if (!why) mudos.push(`${id}#${n}`);
    if (n < last) await page.evaluate(() => document.querySelector('[data-act="next"]').click());
  }
  return mudos;
}

test('erro em inglês sempre tem explicação', async ({ page }) => {
  test.setTimeout(90_000);
  await openEn(page, student({ progress: 76 }));
  const all = await lessons(page); const mudos = [];
  const tap = (s) => page.evaluate((x) => document.querySelector(x).click(), s);
  for (let gi = 0; gi < all.length; gi++) {
    const last = all[gi].exercises.findLastIndex((e) => ['mcq', 'cloze'].includes(e.type));
    if (last < 0) continue;
    const li = await page.evaluate((id) => window.CAMINO_COURSE.data.levels.findIndex((l) => l.modules.some((m) => m.lessons.some((x) => x.id === id))), all[gi].id);
    await tap('[data-act="goLevels"]'); await tap(`[data-act="openLevel"][data-li="${li}"]`); await tap(`.node[data-gi="${gi}"]`);
    await page.evaluate(() => document.querySelector('[data-act="teachDone"]')?.click());
    mudos.push(...await solveWrong(page, all[gi].exercises, last, all[gi].id));
    if (gi === 11) await evidence(page, 'erro');
    await tap('[data-act="close"]');
  }
  expect(mudos).toEqual([]);
});

test('sem barreiras na escolha e na troca de idioma', async ({ page }) => {
  await open(page, null); await semBarreiras(page, 'escolha');
  await page.evaluate((s) => { localStorage.setItem('camino.v1', s); }, JSON.stringify(student()));
  await page.reload(); await page.locator('.where').click(); await semBarreiras(page, 'troca');
});

test('quem vai para outro país escolhe o continente e recebe o inglês certo', async ({ page }) => {
  await page.addInitScript(() => {
    window.__falas = [];
    window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
    Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => ['pt-BR', 'en-US', 'en-GB'].map((lang) => ({ lang, name: lang })), cancel() {}, speak(u) { window.__falas.push(u.lang); } } });
  });
  await openEn(page, student({ place: null }));
  const casos = [['EUR', 'Na Europa', 'en-GB', 'four euros'], ['AFR', 'Na África', 'en-GB', 'three dollars'], ['AME', 'Nas Américas', 'en-US', 'three dollars'], ['ASI', 'Na Ásia e na Oceania', 'en-US', 'three dollars'], ['ZA', 'Na África do Sul', 'en-GB', 'forty rand'], ['CA', 'No Canadá', 'en-US', 'four dollars']];
  for (const [id, titulo, voz, cafe] of casos) {
    await act(page, 'goProfile').click(); await act(page, 'editPlace').click();
    await expect(page.locator('#sheet-in optgroup')).toHaveCount(2);
    await page.selectOption('#sheet-in', id); await act(page, 'sheetOk').click();
    await act(page, 'goGuide').click();
    await expect(page.locator('.pocket-group').first()).toContainText(titulo);
    await page.locator('.pocket-item').first().click();
    expect(await page.evaluate(() => window.__falas.at(-1)), id).toBe(voz);
    const falas = await page.evaluate(() => JSON.stringify(window.CAMINO_COURSE.data.levels));
    expect(falas, id).toContain(`That's ${cafe}`);
  }
  await page.setViewportSize({ width: 320, height: 640 });
  await act(page, 'goProfile').click(); await act(page, 'editPlace').click();
  await page.selectOption('#sheet-in', 'ASI');
  await semBarreiras(page);
  await evidence(page, 'destinos');
});
