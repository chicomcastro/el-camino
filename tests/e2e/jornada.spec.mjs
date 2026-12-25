import { test, expect, open, act, screen, saved, startLesson, lessons, solve, evidence, student } from './helpers.mjs';

test('primeira visita: do onboarding à primeira lição concluída', async ({ page }) => {
  await open(page, null);
  await page.locator('[data-act="obCourse"][data-id="es"]').click();
  await page.fill('#ob-name', 'Ana');
  await act(page, 'obName').click();
  await act(page, 'obTrip').click();
  await act(page, 'obFinish').click();
  await expect(page.getByText('¡Hola, Ana!')).toBeVisible();
  const all = await lessons(page);
  await startLesson(page, 0);
  await solve(page, all[0].exercises);
  expect(await screen(page)).toBe('complete');
  await evidence(page, 'licao-concluida');
  await act(page, 'finish').click();
  expect((await saved(page)).progress).toBe(1);
});

test('todas as lições da trilha podem ser concluídas', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  const all = await lessons(page);
  for (let i = 0; i < all.length; i++) {
    await startLesson(page, i);
    await solve(page, all[i].exercises);
    expect(await screen(page), all[i].id).toBe('complete');
    await act(page, 'finish').click();
    if (await act(page, 'finishLevelUp').count()) await act(page, 'finishLevelUp').click();
    expect((await saved(page)).progress, all[i].id).toBe(i + 1);
    if (i < all.length - 1) expect(await screen(page)).toBe('home');
  }
});

test('Bolso e Perfil abrem pela navegação', async ({ page }) => {
  await open(page, student({ progress: 3, totalXp: 120 }));
  await act(page, 'goGuide').click();
  await expect(page.getByText('Que Dios te bendiga')).toBeVisible();
  await page.locator('[data-tab="verses"]').click();
  await expect(page.getByText('Juan 3:16')).toBeVisible();
  await act(page, 'goProfile').click();
  await expect(page.getByText('Conquistas')).toBeVisible();
});
