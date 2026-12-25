import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { test, expect, open, act, screen, saved, startLesson, lessons, solve, evidence, student } from './helpers.mjs';

test.use({ serviceWorkers: 'allow' });

// Publica como o GitHub Pages: só os arquivos do deploy, dentro de /el-camino/.
let server, dir, url;
const requests = [];
test.beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), 'camino-'));
  const lista = /cp -r (.+) _site\//.exec(readFileSync('.github/workflows/deploy.yml', 'utf8'))[1].split(' ');
  lista.forEach((f) => cpSync(f, join(dir, f), { recursive: true }));
  const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
  server = createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/^\/el-camino\//, '') || 'index.html';
    try { const b = readFileSync(join(dir, p)); r.writeHead(200, { 'content-type': mime[extname(p)] || 'text/plain' }); r.end(b); } catch { r.writeHead(404); r.end(); }
  });
  await new Promise((ok) => server.listen(0, ok));
  url = `http://localhost:${server.address().port}/el-camino/`;
});
test.afterAll(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });

test('depois da primeira visita, o app inteiro funciona sem internet', async ({ page, context }) => {
  page.on('request', (r) => requests.push(r.url()));
  await open(page, student({ progress: 3 }), url);
  await act(page, 'goProfile').click();
  await expect(page.getByText('Pronto para usar sem internet')).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('.hero')).toBeVisible();
  await evidence(page, 'sem-internet');
  expect(await page.evaluate(() => document.fonts.ready.then((f) => [...f].some((x) => x.status === 'loaded')))).toBe(true);
  await startLesson(page, 3);
  const all = await lessons(page);
  await solve(page, all[3].exercises);
  expect(await screen(page)).toBe('complete');
  await act(page, 'finish').click();
  expect((await saved(page)).progress).toBe(4);
  await act(page, 'goGuide').click();
  await page.locator('[data-tab="pocket"]').click();
  await expect(page.getByText('Perdí mi pasaporte')).toBeVisible();
  await act(page, 'goProfile').click();
  await page.getByText('Pronto para usar sem internet').scrollIntoViewIfNeeded();
  await evidence(page, 'perfil');
  expect(requests.filter((u) => !u.startsWith(url)), 'nada vem de fora do site').toEqual([]);
});

test('sem internet, a fala vira ouvir e repetir', async ({ page, context }) => {
  await open(page, student(), url);
  await page.evaluate(() => navigator.serviceWorker.ready);
  const [l] = await lessons(page);
  await startLesson(page, 0);
  await solve(page, l.exercises, { until: 5 });
  await context.setOffline(true);
  await act(page, 'micStart').click();
  await expect(page.getByText('Sem internet, não consigo corrigir a sua fala.')).toBeVisible();
  await evidence(page, 'fala-sem-internet');
  await act(page, 'speakSelfOk').click();
  await expect(act(page, 'next')).toBeVisible();
});
