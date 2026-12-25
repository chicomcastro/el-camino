import { test, expect, open, act, saved, evidence, student } from './helpers.mjs';

// Vozes simuladas: registra o que o app pediu para falar e com qual voz.
const vozes = (page, langs) => page.addInitScript((ls) => {
  window.__falas = [];
  const voices = ls.map((lang) => ({ lang, name: lang }));
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  Object.defineProperty(window, 'speechSynthesis', { value: { getVoices: () => voices, cancel() {}, speak(u) { window.__falas.push({ t: u.text, l: u.lang }); } } });
}, langs);
const falas = (page) => page.evaluate(() => window.__falas);

test('o destino escolhido no início muda a voz, a moeda e o Bolso', async ({ page }) => {
  await vozes(page, ['pt-BR', 'es-ES', 'es-MX']);
  await open(page, null);
  await page.locator('[data-act="obCourse"][data-id="es"]').click();
  await page.fill('#ob-name', 'Ana'); await act(page, 'obName').click();
  await page.selectOption('#ob-place', 'MX');
  await evidence(page, 'onboarding');
  await act(page, 'obTrip').click(); await act(page, 'obFinish').click();
  expect((await saved(page)).place).toBe('MX');
  await expect(page.getByRole('button', { name: 'Espanhol, destino México' })).toBeVisible();
  await act(page, 'goGuide').click();
  await expect(page.locator('.pocket-group').first()).toContainText('No México');
  await expect(page.locator('.pocket-group').first()).toContainText('el camión');
  await evidence(page, 'bolso');
  await page.locator('.pocket-item').first().click();
  expect((await falas(page)).at(-1)).toEqual({ t: 'el camión', l: 'es-MX' });
  await act(page, 'goSituations').click();
  await page.locator('[data-id="bas-m4-l2"]').click();
  if (await act(page, 'teachDone').count()) await act(page, 'teachDone').click();
  for (let i = 0; i < 3; i++) { await page.locator('.opt[data-i="0"]').click(); await act(page, 'verify').click(); await act(page, 'next').click(); }
  await expect(page.locator('.dlg-row.npc').last()).toContainText('Hemos llegado. Son ciento cincuenta pesos.');
  await expect(page.locator('.dlg-row.npc').last()).toContainText('São cento e cinquenta pesos.');
  await evidence(page, 'taxi');
});

test('sem a voz do país, usa a latino-americana mais próxima', async ({ page }) => {
  await vozes(page, ['es-ES', 'es-US']);
  await open(page, student({ place: 'CL' }));
  await act(page, 'goGuide').click();
  await page.locator('.pocket-item').first().click();
  expect((await falas(page)).at(-1).l).toBe('es-US');
});

test('aparelho sem voz em espanhol recebe um aviso', async ({ page }) => {
  await vozes(page, ['pt-BR']);
  await open(page);
  await act(page, 'goGuide').click();
  await page.locator('.pocket-item').first().click();
  await expect(page.locator('#toast')).toContainText('não tem voz em espanhol');
});

test('dá para trocar o destino no perfil', async ({ page }) => {
  await open(page, student({ place: 'MX' }));
  await act(page, 'goProfile').click();
  await act(page, 'editPlace').click();
  await page.selectOption('#sheet-in', 'AR');
  await act(page, 'sheetOk').click();
  await act(page, 'goGuide').click();
  await expect(page.getByText('el colectivo')).toBeVisible();
  await expect(page.getByText('el camión')).toHaveCount(0);
});

test('quem vai para um país fora da lista escolhe América Latina', async ({ page }) => {
  await vozes(page, ['pt-BR', 'es-ES', 'es-US']);
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page, student({ place: 'MX' }));
  await act(page, 'goProfile').click();
  await act(page, 'editPlace').click();
  await expect(page.locator('#sheet-in optgroup[label="Outros países"] option')).toHaveText([/América Latina/]);
  await page.selectOption('#sheet-in', 'LAT');
  await evidence(page, 'america-latina');
  await act(page, 'sheetOk').click();
  expect((await saved(page)).place).toBe('LAT');
  await act(page, 'goGuide').click();
  await expect(page.locator('.pocket-group').first()).toContainText('Na América Latina');
  await page.locator('.pocket-item').first().click();
  expect((await falas(page)).at(-1)).toEqual({ t: 'el bus', l: 'es-US' });
  const dialogos = await page.evaluate(() => JSON.stringify(window.CAMINO_COURSE.data.levels));
  expect(dialogos).toContain('Son cinco dólares.');
  expect(dialogos).not.toContain('euros');
});
