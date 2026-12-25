import { test, expect, open, act, screen, saved, startLesson, lessons, solve, evidence, student } from './helpers.mjs';

test('ao errar, explica e espera o aluno; ao acertar, avança sozinho', async ({ page }) => {
  await page.clock.install();
  await open(page);
  await startLesson(page, 0);
  await act(page, 'teachDone').click();
  await page.locator('.opt[data-i="0"]').click();
  await act(page, 'verify').click();
  await page.clock.runFor(2000);
  await expect(page.locator('.prompt')).toHaveText('O que significa em português?');
  await page.locator('.opt[data-i="1"]').click();
  await act(page, 'verify').click();
  await act(page, 'next').click();
  const l = (await lessons(page))[0];
  await solve(page, l.exercises, { from: 2, until: 3 });
  await page.locator('.opt[data-i="1"]').click(); // "De nada"
  await act(page, 'verify').click();
  await page.clock.runFor(60_000);
  await expect(page.locator('.feedback .ttl')).toHaveText('Quase! A resposta é');
  await expect(page.locator('.why')).toContainText('Quer dizer “Por favor”');
  await expect(act(page, 'next')).toBeVisible();
  await evidence(page, 'erro-explicado');
});

test('sair no meio guarda a lição, mesmo fechando o app', async ({ page }) => {
  await open(page);
  const [l] = await lessons(page);
  await startLesson(page, 0);
  await solve(page, l.exercises, { until: 3, wrongAt: 1 });
  await act(page, 'close').click();
  await expect(page.getByText('Lição salva')).toBeVisible();
  await expect(page.locator('.node-start-tip')).toContainText('CONTINUAR');
  await evidence(page, 'licao-salva');
  await page.reload();
  await startLesson(page, 0);
  await expect(page.locator('.prompt')).toHaveText(l.exercises[3].prompt);
  await solve(page, l.exercises, { from: 3 });
  await expect(page.getByText('Você acertou 4 de 5')).toBeVisible(); // 1 erro e a fala pulada
  await act(page, 'finish').click();
  const s = await saved(page);
  expect([s.progress, s.session]).toEqual([1, null]);
});

test('sem vidas, revisar devolve 2 e a lição continua de onde parou', async ({ page }) => {
  await open(page, student({ hearts: 1, heartsTs: Date.now() }));
  const [l] = await lessons(page);
  await startLesson(page, 0);
  await solve(page, l.exercises, { until: 3, wrongAt: 2 });
  expect(await screen(page)).toBe('lives');
  await evidence(page, 'sem-vidas-revisar');
  await act(page, 'practice').click();
  await expect(page.getByText('Sem perder vidas')).toBeVisible();
  // erra tudo na revisão: não custa vida
  while (await screen(page) === 'lesson') {
    if (await page.locator('.opt').count()) await page.locator('.opt').last().click();
    else await page.locator('[data-act="bankAdd"]').first().click();
    await act(page, 'verify').click(); await act(page, 'next').click();
  }
  await act(page, 'finish').click();
  expect((await saved(page)).hearts).toBe(2);
  await startLesson(page, 0);
  await expect(page.locator('.prompt')).toHaveText(l.exercises[2].prompt);
});
