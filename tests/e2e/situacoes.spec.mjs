import { test, expect, open, act, screen, saved, solve, evidence, student } from './helpers.mjs';

const hoje = new Date('2026-12-25T10:00:00-03:00');
const situacoes = (page) => page.evaluate(() => {
  const S = window.CAMINO_COURSE.situations;
  const all = window.CAMINO_COURSE.data.levels.flatMap((l) => l.modules.flatMap((m) => m.lessons)).concat(S.extra);
  return S.groups.flatMap((g) => g.items).map((id) => all.find((l) => l.id === id));
});

test('quem acabou de chegar treina a imigração sem abrir a trilha', async ({ page }) => {
  await open(page, student({ hearts: 0, heartsTs: Date.now() }));
  await act(page, 'goSituations').click();
  await evidence(page, 'lista');
  const l = (await situacoes(page)).find((x) => x.id === 'int2-m4-l1');
  await page.locator('[data-id="int2-m4-l1"]').click();
  await solve(page, l.exercises);
  expect(await screen(page)).toBe('complete');
  await act(page, 'finish').click();
  expect(await screen(page)).toBe('situations');
  await expect(page.locator('[data-id="int2-m4-l1"]')).toContainText('Feita');
  const s = await saved(page);
  expect([s.progress, s.hearts]).toEqual([0, 2]);
});

test('todas as situações podem ser concluídas', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await act(page, 'goSituations').click();
  const all = await situacoes(page);
  for (const l of all) {
    await page.locator(`[data-id="${l.id}"]`).click();
    await solve(page, l.exercises);
    expect(await screen(page), l.id).toBe('complete');
    await act(page, 'finish').click();
  }
  expect(Object.keys((await saved(page)).sitDone)).toHaveLength(20);
});

test('com a data da viagem, o início sugere o que treinar', async ({ page }) => {
  await page.clock.install({ time: hoje });
  await open(page, null);
  await page.locator('[data-act="obCourse"][data-id="es"]').click();
  await page.fill('#ob-name', 'Ana'); await act(page, 'obName').click();
  await evidence(page, 'onboarding-viagem');
  await page.fill('#ob-trip', '2027-01-06'); await act(page, 'obTrip').click();
  await act(page, 'obFinish').click();
  await expect(page.locator('.daily')).toContainText('Faltam 12 dias para a viagem');
  await expect(page.locator('.daily')).toContainText('Na imigração');
  await page.clock.runFor(3000);
  await evidence(page, 'inicio-com-viagem');
  await page.locator('.daily').click();
  await expect(page.locator('.lesson-head h1')).toHaveText('Na imigração');
  await act(page, 'close').click();
  expect(await screen(page)).toBe('situations');
});

test('a data pode ser mudada ou apagada no perfil', async ({ page }) => {
  await page.clock.install({ time: hoje });
  await open(page, student({ trip: '2027-01-06' }));
  await act(page, 'goProfile').click();
  await act(page, 'editTrip').click();
  await page.fill('#sheet-in', ''); await act(page, 'sheetOk').click();
  expect((await saved(page)).trip).toBeNull();
  await act(page, 'goHome').click();
  await expect(page.locator('.daily')).toHaveCount(0);
});
