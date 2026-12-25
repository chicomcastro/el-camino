import { test, expect, open, act, screen, saved, startLesson, lessons, solve, evidence, student } from './helpers.mjs';

const noite = new Date('2026-12-22T20:50:00-03:00');

test('a meta do dia não zera às 21h', async ({ page }) => {
  await page.clock.install({ time: noite });
  await open(page, student({ xpToday: 45, xpTodayDate: '2026-12-22' }));
  await page.clock.runFor(20 * 60_000); // 21h10
  await act(page, 'goProfile').click(); await act(page, 'goHome').click();
  await expect(page.getByText('45 de 50 XP hoje')).toBeVisible();
  await evidence(page, 'meta-as-21h10');
});

test('ofensiva parada some da tela, mas a conquista fica', async ({ page }) => {
  await page.clock.install({ time: noite });
  await open(page, student({ progress: 3, streak: 9, goalMetDate: '2026-11-01' }));
  await expect(page.locator('.pill.streak')).toHaveText('0');
  expect((await saved(page)) .streak).toBe(9);
  await act(page, 'goProfile').click();
  expect((await saved(page)).bestStreak).toBe(9);
});

test('recuperar vidas antes de começar abre a lição pedida', async ({ page }) => {
  await page.clock.install({ time: noite });
  await open(page, student({ hearts: 0, heartsTs: noite.getTime(), gems: 60 }));
  await startLesson(page, 0);
  await expect(page.getByText(/chega em cerca de 20 min/)).toBeVisible();
  await evidence(page, 'sem-vidas');
  await act(page, 'revive').click();
  await expect(page.getByText('Aprenda primeiro')).toBeVisible();
  await evidence(page, 'depois-de-recuperar');
  const s = await saved(page);
  expect([s.hearts, s.gems]).toEqual([5, 10]);
});

test('com o app aberto, as vidas voltam sozinhas', async ({ page }) => {
  await page.clock.install({ time: noite });
  await open(page, student({ hearts: 0, heartsTs: noite.getTime() }));
  await startLesson(page, 0);
  await page.clock.runFor(21 * 60_000);
  await expect(page.getByText(/já recuperou 1 vida/)).toBeVisible();
  await act(page, 'livesGo').click();
  await expect(page.getByText('Aprenda primeiro')).toBeVisible();
});

test('perder a última vida e recuperar refaz o mesmo exercício', async ({ page }) => {
  await open(page, student({ hearts: 1, heartsTs: Date.now(), gems: 50 }));
  const [l] = await lessons(page);
  await startLesson(page, 0);
  await solve(page, l.exercises, { until: 2, wrongAt: 1 });
  expect(await screen(page)).toBe('lives');
  await act(page, 'revive').click();
  await expect(page.locator('.prompt')).toHaveText(l.exercises[1].prompt);
  await solve(page, l.exercises, { from: 1 });
  expect(await screen(page)).toBe('complete');
});

test('pular a fala não conta como acerto nem como erro', async ({ page }) => {
  await open(page);
  const [l] = await lessons(page);
  await startLesson(page, 0);
  await solve(page, l.exercises, { until: 5 });
  await expect(act(page, 'micStart')).toBeVisible();
  await evidence(page, 'fala-com-botao-de-ouvir');
  await expect(page.locator('.speak-phrase .play')).toHaveCSS('background-color', 'rgb(131, 55, 236)');
  await act(page, 'speakSkip').click();
  await expect(page.getByText('Você acertou 5 de 5')).toBeVisible();
  expect((await saved(page)).srs['ini-m1-l1#5']).toBeUndefined();
});

test('um diálogo conta como uma revisão, não uma por turno', async ({ page }) => {
  await open(page, student({ progress: 16 }));
  const all = await lessons(page);
  await startLesson(page, 16);
  await solve(page, all[16].exercises);
  expect((await saved(page)).srs['bas-m3-l3#0'].box).toBe(1);
});
