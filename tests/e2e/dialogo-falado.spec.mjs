import { test, expect, open, act, screen, saved, solve, evidence, student } from './helpers.mjs';

// Microfone simulado: "ouve" o que o teste mandar em window.__fala.
const microfone = (page, erro) => page.addInitScript((err) => {
  window.webkitSpeechRecognition = class {
    start() { setTimeout(() => { if (err) this.onerror({ error: err }); else this.onresult({ results: [[{ transcript: window.__fala }]] }); this.onend(); }, 60); }
  };
  window.SpeechRecognition = undefined;
}, erro);
const falar = async (page, texto) => { await page.evaluate((t) => { window.__fala = t; }, texto); await act(page, 'micStart').click(); };
const abrir = async (page) => { await act(page, 'goSituations').click(); await page.locator('[data-id="bas-m4-l1"]').click(); if (await act(page, 'teachDone').count()) await act(page, 'teachDone').click(); };

test('conversa inteira em voz alta, a partir da ideia em português', async ({ page }) => {
  await microfone(page);
  await open(page);
  await abrir(page);
  await page.locator('[data-act="talkMode"][data-i="1"]').click();
  await expect(page.locator('.opt')).toHaveCount(0);
  await expect(page.locator('.talk-idea')).toContainText('“Um café, por favor.” ou “Um chá, por favor.”');
  await evidence(page, 'falar');
  await falar(page, 'un té por favor');
  await expect(page.locator('.feedback .ttl')).toHaveText('¡Muy bien!');
  await act(page, 'next').click();
  for (const t of ['pequeño por favor', 'no gracias cuánto es', 'aquí tiene gracias']) {
    await expect(act(page, 'micStart')).toBeVisible();
    await falar(page, t);
    await expect(page.locator('.feedback .ttl')).toHaveText('¡Muy bien!');
    await act(page, 'next').click();
  }
  await expect(page.locator('.prompt')).toHaveText('Como se diz "Mais alguma coisa?"');
  expect((await saved(page)).srs['bas-m4-l1#0'].box).toBe(1);
  expect((await saved(page)).talk).toBe(true);
});

test('se a fala não bate, pede de novo e depois mostra como se diz', async ({ page }) => {
  await microfone(page);
  await open(page, student({ talk: true }));
  await abrir(page);
  await falar(page, 'quiero dormir');
  await expect(page.getByText('Ouvi “quiero dormir”. Tente de novo.')).toBeVisible();
  await expect(page.locator('.talk-help')).toHaveCount(0);
  await falar(page, 'un boleto gracias'); // é uma das alternativas erradas
  await expect(page.locator('.talk-help')).toContainText('Un café, por favor.');
  await evidence(page, 'ajuda');
  expect((await saved(page)).hearts).toBe(5);
  await falar(page, 'un café por favor');
  await expect(page.locator('.dlg-row.me')).toContainText('Un café, por favor.');
  await evidence(page, 'certa');
});

test('sem permissão de microfone, volta para tocar', async ({ page }) => {
  await microfone(page, 'not-allowed');
  await open(page, student({ talk: true }));
  await abrir(page);
  await falar(page, '');
  await expect(page.locator('.opt')).toHaveCount(3);
});

test('navegador sem reconhecimento de voz não mostra a opção', async ({ page }) => {
  await page.addInitScript(() => { window.webkitSpeechRecognition = undefined; window.SpeechRecognition = undefined; });
  await open(page, student({ talk: true }));
  await abrir(page);
  await expect(page.locator('.opt')).toHaveCount(3);
  await expect(page.locator('.talk-seg')).toHaveCount(0);
});
