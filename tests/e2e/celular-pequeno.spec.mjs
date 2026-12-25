import { test, expect, open, act, saved, evidence, student } from './helpers.mjs';

test.use({ viewport: { width: 360, height: 640 } });

test('em conversa longa, a fala atual e as respostas aparecem sem rolar', async ({ page }) => {
  await open(page, student({ place: 'PE' }));
  await act(page, 'goSituations').click();
  await page.locator('[data-id="av2-m5-l2"]').click();
  await act(page, 'teachDone').click();
  for (let i = 0; i < 5; i++) {
    await expect(page.locator('.dlg-row.npc').last()).toBeInViewport({ ratio: 0.9 });
    await expect(page.locator('.opt').first()).toBeInViewport({ ratio: 0.9 });
    if (i === 4) await evidence(page, 'dialogo');
    const antes = await page.locator('.lesson-body').evaluate((e) => e.scrollTop);
    await page.locator('.opt[data-i="0"]').evaluate((e) => e.click());
    expect(await page.locator('.lesson-body').evaluate((e) => e.scrollTop), 'tocar não mexe na rolagem').toBe(antes);
    await act(page, 'verify').click();
    await expect(page.locator('.dlg-row.me').last()).toBeInViewport({ ratio: 0.9 });
    await act(page, 'next').click();
  }
});

test('nenhuma tela principal vaza para os lados', async ({ page }) => {
  await open(page, student({ progress: 40, place: 'PY', trip: '2099-01-01' }));
  const cabe = async (n) => expect(await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    return [...document.querySelectorAll('.screen button, .screen h1, .screen h2')].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > w + 1 || r.left < -1); }).length;
  }), n).toBe(0);
  await cabe('início');
  for (const t of ['goSituations', 'goGuide', 'goProfile', 'goGroup']) { await act(page, t).click(); await cabe(t); }
  await act(page, 'goHome').click(); await act(page, 'goLevels').click(); await cabe('níveis');
  expect((await saved(page)).progress).toBe(40);
});

test('quem já usava a versão antiga continua de onde estava', async ({ page }) => {
  // Formato salvo pela versão 1, sem nenhum campo novo.
  await open(page, { name: 'Bia', onboarded: true, dailyGoalXp: 100, soundOn: true, progress: 22, totalXp: 1210, gems: 75, xpToday: 0, xpTodayDate: '2026-06-20', dailyDoneDate: null, goalMetDate: '2026-06-20', hearts: 3, heartsTs: 1, streak: 4, lastActive: '2026-06-20', srs: { 'ini-m1-l1#0': { box: 1, due: 1 } } });
  await expect(page.getByText('¡Hola, Bia!')).toBeVisible();
  await expect(page.locator('.hero-next')).toContainText('Transporte 2');
  await act(page, 'goProfile').click();
  await expect(page.getByText('1.210')).toBeVisible();
  const s = await saved(page);
  expect([s.progress, s.gems, s.bestStreak, s.hearts]).toEqual([22, 75, 4, 5]);
});
