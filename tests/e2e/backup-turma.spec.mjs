import { readFileSync } from 'node:fs';
import { test, expect, open, act, screen, saved, evidence, student } from './helpers.mjs';

const hoje = new Date('2026-12-25T10:00:00-03:00');
const membro = (page, d) => page.evaluate((x) => window.CAMINO_CORE.pack({ kind: 'member', data: x }), d);

test('a cópia leva tudo para outro celular', async ({ page, browser }) => {
  const antes = student({ progress: 12, totalXp: 800, gems: 40, place: 'PE', bestStreak: 7, sitDone: { 'sit-farmacia': '2026-12-20' }, srs: { 'ini-m1-l1#0': { box: 2, due: 1 } },
    story: { voice: 1, picks: { antes: ['so'], encontro: ['decidi'], agora: ['paz'], fim: ['orar'] } } });
  await open(page, antes);
  await act(page, 'goProfile').click();
  await act(page, 'backupSave').scrollIntoViewIfNeeded();
  await evidence(page, 'perfil');
  const [baixado] = await Promise.all([page.waitForEvent('download'), act(page, 'backupSave').click()]);
  const arquivo = await baixado.path();
  expect(baixado.suggestedFilename()).toMatch(/^camino-\d{4}-\d\d-\d\d\.txt$/);

  const outro = await (await browser.newContext({ baseURL: 'http://localhost:8137', viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })).newPage();
  await open(outro, student({ name: 'Novo' }));
  await act(outro, 'goProfile').click();
  await outro.setInputFiles('#backup-file', { name: 'x.txt', mimeType: 'text/plain', buffer: readFileSync(arquivo) });
  await expect(outro.getByText('Trazer o progresso de Ana?')).toBeVisible();
  await evidence(outro, 'trazer');
  await act(outro, 'sheetOk').click();
  await expect(outro.getByText('¡Hola, Ana!')).toBeVisible();
  const s = await saved(outro);
  for (const k of ['progress', 'totalXp', 'gems', 'place', 'bestStreak', 'sitDone', 'srs', 'story']) expect(s[k], k).toEqual(antes[k]);
  await outro.context().close();
});

test('arquivo errado não apaga nada', async ({ page }) => {
  await open(page, student({ progress: 5 }));
  await act(page, 'goProfile').click();
  await page.setInputFiles('#backup-file', { name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('lista de compras') });
  await expect(page.getByText('Não reconheci esse arquivo')).toBeVisible();
  await act(page, 'sheetOk').click();
  expect((await saved(page)).progress).toBe(5);
});

test('o aluno envia o progresso, e o líder abre pelo link', async ({ page, browser }) => {
  await page.addInitScript(() => { navigator.share = (d) => { window.__enviado = d.text; return Promise.resolve(); }; });
  await open(page, student({ name: 'Rute', progress: 9, lastActive: '2026-12-24', srs: {} }));
  await act(page, 'goProfile').click(); await act(page, 'goGroup').click();
  await act(page, 'groupShare').click();
  const texto = await page.evaluate(() => window.__enviado);
  expect(texto).toContain('Rute no Camino: 9 lições');
  const link = /https?:\S+/.exec(texto)[0];

  const lider = await (await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', timezoneId: 'America/Sao_Paulo' })).newPage();
  await lider.clock.install({ time: hoje });
  await open(lider, student({ name: 'Líder' }), link);
  await expect(lider.getByText('Adicionar Rute à sua turma?')).toBeVisible();
  await act(lider, 'sheetOk').click();
  await expect(lider.locator('.member')).toContainText('Praticou ontem');
  expect(lider.url()).not.toContain('#turma');
  await lider.context().close();
});

test('colar várias mensagens junta a turma, e quem está parado aparece primeiro', async ({ page }) => {
  await page.clock.install({ time: hoje });
  await open(page);
  await act(page, 'goProfile').click(); await act(page, 'goGroup').click();
  const base = { sits: 2, on: '2026-12-25' };
  const texto = (await Promise.all([
    membro(page, { ...base, id: 'aaaaaa1', name: 'Davi', lessons: 14, last: '2026-12-25' }),
    membro(page, { ...base, id: 'aaaaaa2', name: 'Lia', lessons: 1, sits: 1, last: '2026-12-19' }),
    membro(page, { ...base, id: 'aaaaaa3', name: 'Noé <b>', lessons: 0, sits: 0, last: null }),
    membro(page, { ...base, id: 'aaaaaa1', name: 'Davi', lessons: 3, last: '2026-12-10', on: '2026-12-10' }), // antiga: não volta atrás
  ])).map((c) => `[25/12] fulano: http://x/#turma=${c}`).join('\n');
  await act(page, 'groupPaste').click();
  await page.fill('#sheet-in', texto);
  await act(page, 'sheetOk').click();
  await expect(page.locator('.mb-n')).toHaveText(['Noé <b>', 'Lia', 'Davi']);
  await expect(page.locator('.member').nth(1)).toContainText('1 lição · 1 situação');
  await expect(page.locator('.member').nth(1)).toContainText('Sem praticar há 6 dias');
  await expect(page.locator('.member').nth(2)).toContainText('14 lições');
  await page.clock.runFor(3000);
  await evidence(page, 'turma');
  await page.getByRole('button', { name: 'Tirar Lia da turma' }).click();
  await act(page, 'sheetOk').click();
  await expect(page.locator('.member')).toHaveCount(2);
});
