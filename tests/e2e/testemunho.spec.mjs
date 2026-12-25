import { test, expect, open, act, screen, saved, evidence, student } from './helpers.mjs';

const pick = (page, ...ids) => page.evaluate((x) => x.forEach((id) => document.querySelector(`[data-act="storyPick"][data-id="${id}"]`).click()), ids);

test('monta, guarda e treina o testemunho, no feminino', async ({ page }) => {
  await open(page);
  await act(page, 'goGuide').click();
  await page.locator('[data-tab="story"]').click();
  await act(page, 'storyStart').click();
  await expect(page.getByRole('button', { name: 'CONTINUAR' })).toBeDisabled();
  await page.locator('[data-act="storyVoice"][data-i="1"]').click();
  await pick(page, 'so', 'medo');
  await evidence(page, 'montar');
  await act(page, 'storyNext').click();
  await pick(page, 'amigo'); await act(page, 'storyNext').click();
  await pick(page, 'paz', 'naoso'); await act(page, 'storyNext').click();
  await pick(page, 'evoce'); await act(page, 'storyNext').click();
  await expect(page.locator('.story-line .es')).toHaveText(['Vivía con miedo y ansiedad.', 'Me sentía sola.', 'Un amigo me habló de Jesús.', 'Ahora tengo paz.', 'Sé que no estoy sola.', 'Y tú, ¿en qué crees?']);
  await evidence(page, 'pronto');
  await page.reload();
  await act(page, 'goGuide').click();
  await page.locator('[data-tab="story"]').click();
  await expect(page.getByText('Me sentía sola.')).toBeVisible();
  await act(page, 'storyTrain').click();
  await expect(page.locator('.speak-phrase')).toContainText('Vivía con miedo y ansiedad.');
  await evidence(page, 'treinar');
  for (let i = 0; i < 6; i++) await act(page, 'speakSkip').click();
  expect(await screen(page)).toBe('complete');
  await act(page, 'finish').click();
  await expect(page.locator('.story-card')).toBeVisible();
  expect((await saved(page)).progress).toBe(0);
});

test('o limite de escolhas troca a mais antiga, e voltar não perde nada', async ({ page }) => {
  await open(page);
  await act(page, 'goGuide').click();
  await page.locator('[data-tab="story"]').click();
  await act(page, 'storyStart').click();
  await pick(page, 'vazio', 'medo', 'so');
  await expect(page.locator('.opt.on')).toHaveText(['Eu vivia com medo e ansiedade.', 'Eu me sentia só.']);
  await act(page, 'storyNext').click();
  await act(page, 'storyBack').click();
  await expect(page.locator('.opt.on')).toHaveCount(2);
});

test('copiar leva o texto em espanhol', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page, student({ story: { voice: 0, picks: { antes: ['so'], encontro: ['decidi'], agora: ['paz'], fim: ['orar'] } } }));
  await act(page, 'goGuide').click();
  await page.locator('[data-tab="story"]').click();
  await act(page, 'storyCopy').click();
  await expect(page.getByText('Texto copiado')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Me sentía solo. Decidí seguir a Jesús. Ahora tengo paz. ¿Puedo orar por ti?');
});
