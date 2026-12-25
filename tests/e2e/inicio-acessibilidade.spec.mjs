import AxeBuilder from '@axe-core/playwright';
import { test, expect, open, act, screen, saved, startLesson, lessons, solve, evidence, student } from './helpers.mjs';

// WCAG 2 A e AA: contraste, nomes de botões, zoom etc.
export async function semBarreiras(page, onde) {
  await page.waitForTimeout(400);
  const r = await new AxeBuilder({ page }).exclude('#toast').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(' || ')}`), onde).toEqual([]);
}

test('o início mostra uma ação principal e no máximo uma sugestão', async ({ page }) => {
  await open(page, student({ progress: 30, xpToday: 20, xpTodayDate: null, streak: 6 }));
  await expect(page.locator('.hero .btn-3d')).toHaveText('COMEÇAR');
  await expect(page.locator('.hero .btn-3d')).toBeInViewport();
  expect(await page.locator('.daily').count()).toBe(1);
  await evidence(page, 'inicio');
  const all = await lessons(page);
  await expect(page.locator('.hero-next')).toContainText(all[30].title);
  await page.locator('.hero .btn-3d').click();
  expect(['teach', 'lesson']).toContain(await screen(page));
});

test('a trilha mostra o nome de cada lição sem cobrir o módulo', async ({ page }) => {
  await open(page);
  await expect(page.locator('.node-name').first()).toHaveText('Saudações');
  await page.locator('.node-name').nth(1).scrollIntoViewIfNeeded();
  await evidence(page, 'trilha');
  const tip = await page.locator('.node-start-tip').boundingBox();
  const banner = await page.locator('.unit-banner').first().boundingBox();
  expect(tip.y).toBeGreaterThanOrEqual(banner.y + banner.height);
});

test('tocar numa alternativa não faz a tela piscar', async ({ page }) => {
  await open(page);
  await startLesson(page, 0);
  await act(page, 'teachDone').click();
  await page.locator('.opt').first().click();
  await expect(page.locator('.screen')).not.toHaveClass(/enter/);
});

test('dá para responder só com o teclado', async ({ page }) => {
  await open(page);
  await startLesson(page, 0);
  await act(page, 'teachDone').click();
  await page.locator('.opt[data-i="0"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.opt[data-i="0"]')).toBeFocused();
  await act(page, 'verify').focus();
  await page.keyboard.press('Enter');
  await expect(act(page, 'next')).toBeFocused();
  await expect(page.locator('#live')).toContainText('¡Muy bien!');
});

test('trocar o nome e reiniciar usam a janela do app', async ({ page }) => {
  await open(page, student({ progress: 3 }));
  await act(page, 'goProfile').click();
  await act(page, 'rename').click();
  await page.fill('#sheet-in', 'Bia');
  await page.keyboard.press('Enter');
  expect((await saved(page)).name).toBe('Bia');
  await act(page, 'reset').click();
  await evidence(page, 'janela-reiniciar');
  await page.keyboard.press('Escape');
  expect((await saved(page)).progress).toBe(3);
  await act(page, 'reset').click();
  await act(page, 'sheetOk').click();
  expect(await screen(page)).toBe('onboarding');
});

test('sem barreiras WCAG AA nas telas principais', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page, null);
  for (const [n, next] of [['boas-vindas', 'obNext'], ['nome', 'obName'], ['viagem', 'obTrip'], ['meta', 'obFinish']]) {
    await semBarreiras(page, n);
    if (n === 'nome') await page.fill('#ob-name', 'Ana');
    await act(page, next).click();
  }
  await semBarreiras(page, 'início');
  await act(page, 'goLevels').click(); await semBarreiras(page, 'níveis'); await act(page, 'goHome').click();
  await act(page, 'goSituations').click(); await semBarreiras(page, 'situações');
  await act(page, 'goGuide').click(); await semBarreiras(page, 'frases');
  await page.locator('[data-tab="verses"]').click(); await semBarreiras(page, 'versículos');
  await page.locator('[data-tab="story"]').click(); await semBarreiras(page, 'testemunho vazio');
  await act(page, 'storyStart').click(); await page.locator('.opt').first().click(); await semBarreiras(page, 'montar testemunho'); await act(page, 'storyBack').click();
  await act(page, 'goProfile').click(); await semBarreiras(page, 'perfil'); await act(page, 'goGroup').click(); await semBarreiras(page, 'turma'); await act(page, 'goProfile').click(); await act(page, 'goHome').click();
  await startLesson(page, 0); await semBarreiras(page, 'aprenda'); await act(page, 'teachDone').click();
  await semBarreiras(page, 'exercício');
  await page.locator('.opt[data-i="1"]').click(); await act(page, 'verify').click(); await semBarreiras(page, 'erro');
});

test('sem barreiras no diálogo falado', async ({ page }) => {
  await page.addInitScript(() => { window.webkitSpeechRecognition = class { start() {} }; });
  await open(page, student({ talk: true }));
  await act(page, 'goSituations').click();
  await page.locator('[data-id="int2-m4-l1"]').click();
  if (await act(page, 'teachDone').count()) await act(page, 'teachDone').click();
  await act(page, 'talkHelp').click();
  await semBarreiras(page, 'diálogo falado');
});

test('sem barreiras em cada tipo de exercício e nas cores de cada nível', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, student({ progress: 75 }));
  const all = await lessons(page); const visto = new Set();
  for (let l = 0; l < 7; l++) {
    await semBarreiras(page, 'nível ' + (7 - l));
    if (l < 6) await act(page, 'levelPrev').click();
  }
  for (let li = 0; li < 7; li++) {
    await page.evaluate(() => document.querySelector('[data-act="goLevels"]').click());
    await page.locator(`[data-act="openLevel"][data-li="${li}"]`).click();
    for (const gi of await page.locator('.node:not(:disabled)').evaluateAll((n) => n.map((b) => +b.dataset.gi))) {
      const at = all[gi].exercises.findIndex((e) => !visto.has(e.type));
      if (at < 0) continue;
      visto.add(all[gi].exercises[at].type);
      await startLesson(page, gi);
      if (await act(page, 'teachDone').count()) await act(page, 'teachDone').click();
      await solve(page, all[gi].exercises, { until: at });
      await semBarreiras(page, all[gi].exercises[at].type);
      await act(page, 'close').click();
      await act(page, 'goLevels').click();
      await page.locator(`[data-act="openLevel"][data-li="${li}"]`).click();
    }
  }
  expect(visto.size).toBe(10);
});
