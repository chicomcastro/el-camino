import { chromium } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, expect, open, openEn, saved, savedEn, act, screen, startLesson, lessons, solve, student, evidence, EN } from './helpers.mjs';

// Relato de 26/12/2026: "avancei no inglês, fechei, entrei de novo e tinha perdido o progresso".

// Aba congelada pelo celular: não recebe nenhum aviso de que outra aba gravou.
const surda = (page) => page.addInitScript(() => {
  ['storage', 'focus', 'pageshow', 'visibilitychange'].forEach((t) => window.addEventListener(t, (e) => e.stopImmediatePropagation(), true));
});
const outraAba = async (page) => { const p = await page.context().newPage(); await p.goto('/index.html'); await expect(p.locator('.screen')).toBeVisible(); return p; };
const fazer = async (page, i) => { await startLesson(page, i); await solve(page, (await lessons(page))[i].exercises); await act(page, 'finish').click(); };

for (const idioma of ['en', 'es']) {
  test(`fechar o navegador e voltar mantém o progresso (${idioma})`, async ({ baseURL }, info) => {
    const dir = mkdtempSync(join(tmpdir(), 'camino-'));
    const { launchOptions, viewport, locale, timezoneId } = info.project.use;
    const abrir = async () => {
      const ctx = await chromium.launchPersistentContext(dir, { ...launchOptions, viewport, locale, timezoneId, baseURL });
      const page = await ctx.newPage(); await page.goto('/index.html');
      await expect(page.locator('.screen')).toBeVisible();
      return { ctx, page };
    };
    let { ctx, page } = await abrir();
    await page.locator(`[data-act="obCourse"][data-id="${idioma}"]`).click();
    await page.fill('#ob-name', 'Ana'); await act(page, 'obName').click(); await act(page, 'obTrip').click(); await act(page, 'obFinish').click();
    await fazer(page, 0); await fazer(page, 1);
    // para no meio da terceira
    const L = await lessons(page); await startLesson(page, 2); await solve(page, L[2].exercises, { until: 2 });
    await ctx.close();

    ({ ctx, page } = await abrir());
    await expect(act(page, 'askCourse')).toHaveText(idioma === 'en' ? 'Inglês' : 'Espanhol');
    const s = await (idioma === 'en' ? savedEn(page) : saved(page));
    expect(s.progress).toBe(2);
    expect(s.totalXp).toBeGreaterThan(0);
    expect(s.session).toMatchObject({ id: L[2].id, ex: 2 });
    await expect(page.locator('.screen')).toContainText('2 de 8 lições');
    await ctx.close();
  });
}

test('fechar o app na tela de parabéns não perde a lição', async ({ page }) => {
  await openEn(page);
  await startLesson(page, 0); await solve(page, (await lessons(page))[0].exercises);
  expect(await screen(page)).toBe('complete');
  const antes = await savedEn(page);
  expect(antes).toMatchObject({ progress: 1, session: null });
  await page.reload();
  expect(await screen(page)).toBe('home');
  expect((await savedEn(page)).totalXp).toBe(antes.totalXp);
  await expect(page.locator('.node[data-gi="1"]')).toBeEnabled();
});

test('o botão da comemoração não credita duas vezes', async ({ page }) => {
  await openEn(page);
  await startLesson(page, 0); await solve(page, (await lessons(page))[0].exercises);
  const { totalXp, gems } = await savedEn(page);
  await page.evaluate(() => { const b = document.querySelector('[data-act="finish"]'); b.click(); b.click(); });
  expect(await savedEn(page)).toMatchObject({ progress: 1, totalXp, gems });
});

test('situação treinada também fica guardada na comemoração', async ({ page }) => {
  await openEn(page, student({ progress: 3 }));
  const ex = await page.evaluate(() => window.CAMINO_COURSE.situations.extra[0]);
  await act(page, 'goSituations').click(); await page.locator(`[data-id="${ex.id}"]`).click(); await solve(page, ex.exercises);
  expect(await screen(page)).toBe('complete');
  await page.reload();
  expect(Object.keys((await savedEn(page)).sitDone)).toEqual([ex.id]);
});

test('uma aba antiga mostra e usa o progresso da nova', async ({ page }) => {
  await openEn(page);
  const nova = await outraAba(page);
  await fazer(nova, 0); await fazer(nova, 1);
  await expect(page.getByText('2 de 8 lições')).toBeVisible();
  await act(page, 'goProfile').click();
  expect((await savedEn(page)).progress).toBe(2);
});

test('aba congelada, sem aviso nenhum, não apaga o que a outra gravou', async ({ page }) => {
  await surda(page);
  await openEn(page, student({ sitDone: { 'sit-familia': '2026-12-01' } }));
  const nova = await outraAba(page);
  await fazer(nova, 0); await fazer(nova, 1);
  const feito = await savedEn(nova);
  await nova.close();
  await act(page, 'goProfile').click();
  const s = await savedEn(page);
  expect(s).toMatchObject({ progress: 2, totalXp: feito.totalXp, sitDone: { 'sit-familia': '2026-12-01' } });
  expect(Object.keys(s.srs).sort()).toEqual(Object.keys(feito.srs).sort());
  await act(page, 'goHome').click();
  await expect(page.getByText('2 de 8 lições')).toBeVisible();
  await evidence(page, 'aba-antiga');
});

test('a mesma proteção vale no espanhol', async ({ page }) => {
  await surda(page);
  await open(page, student({ progress: 4 }));
  const nova = await outraAba(page);
  await fazer(nova, 4);
  await act(page, 'goProfile').click();
  expect((await saved(page)).progress).toBe(5);
});

test('aba parada no início não apaga quem já começou em outra', async ({ page }) => {
  await surda(page);
  await page.goto('/index.html');
  await page.locator('[data-act="obCourse"][data-id="en"]').click();
  await expect(page.locator('#ob-name')).toBeVisible();
  const nova = await outraAba(page);
  await nova.fill('#ob-name', 'Ana'); await act(nova, 'obName').click(); await act(nova, 'obTrip').click(); await act(nova, 'obFinish').click();
  await fazer(nova, 0);
  await page.fill('#ob-name', 'Ana'); await act(page, 'obName').click();
  expect(await savedEn(page)).toMatchObject({ progress: 1, onboarded: true });
});

test('trocar de idioma em uma aba leva a outra junto', async ({ page }) => {
  await open(page, student({ progress: 3 }));
  const nova = await outraAba(page);
  await act(nova, 'askCourse').click(); await nova.locator('[data-act="sheetPick"][data-id="en"]').click();
  await expect(act(nova, 'askCourse')).toHaveText('Inglês');
  await fazer(nova, 0);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(act(page, 'askCourse')).toHaveText('Inglês');
  expect((await savedEn(page)).progress).toBe(1);
  expect((await saved(page)).progress).toBe(3);
});

test('se a escolha do idioma se perder, abre onde há progresso', async ({ page }) => {
  await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [EN, JSON.stringify(student({ progress: 5 }))]);
  await page.goto('/index.html');
  await expect(act(page, 'askCourse')).toHaveText('Inglês');
  expect((await savedEn(page)).progress).toBe(5);
});

test('avisa quando o navegador não guarda o progresso', async ({ page }) => {
  await openEn(page);
  await page.evaluate(() => { Storage.prototype.setItem = () => { throw new Error('cheio'); }; });
  await act(page, 'goProfile').click();
  await expect(page.getByText('Seu progresso não está sendo guardado')).toBeVisible();
  await evidence(page, 'aviso');
  await act(page, 'sheetOk').click();
  await act(page, 'goHome').click();
  await expect(page.getByText('Seu progresso não está sendo guardado')).toHaveCount(0);
});
