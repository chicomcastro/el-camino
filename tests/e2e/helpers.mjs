import { test as base, expect } from '@playwright/test';
import { mkdirSync } from 'node:fs';

export { expect };
export const KEY = 'camino.v1';

// Todo teste falha se a página lançar um erro de JavaScript.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await use(page);
    expect(errors, 'erros de JavaScript na página').toEqual([]);
  },
});

export const student = (extra = {}) => ({
  name: 'Ana', onboarded: true, dailyGoalXp: 50, soundOn: false, progress: 0, totalXp: 0, gems: 0,
  newsDay: 'done', xpToday: 0, hearts: 5, streak: 0, srs: {}, ...extra,
});

// Abre o app já com um progresso salvo (null = primeira visita).
export async function open(page, state = student(), path = '/index.html') {
  if (state) {
    await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [KEY, JSON.stringify(state)]);
  }
  await page.goto(path);

  await expect(page.locator('.screen')).toBeVisible();
}
export const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
export const act = (page, name) => page.locator(`[data-act="${name}"]`).first();
export const screen = (page) => page.locator('.screen').getAttribute('data-screen');
export const startLesson = (page, gi) => page.locator(`.node[data-gi="${gi}"]`).click();
export const lessons = (page) => page.evaluate(() => window.CAMINO_COURSE.data.levels.flatMap((l) => l.modules.flatMap((m) => m.lessons)));

// Responde a lição aberta por cliques reais no DOM, com o gabarito do currículo.
// opts.wrongAt = índice do exercício para errar de propósito.
export function solve(page, exercises, opts = {}) {
  return page.evaluate(([exs, o]) => {
    const q = (s) => document.querySelector(s);
    const hit = (s) => { const el = q(s); if (!el) throw new Error('não achei ' + s + ' em ' + q('.screen').dataset.screen); el.click(); };
    const pick = (i) => hit(`[data-act="select"][data-i="${i}"]`);
    if (q('[data-act="teachDone"]')) hit('[data-act="teachDone"]');
    const limit = o.until ?? exs.length;
    for (let n = o.from ?? 0; n < limit; n++) {
      const ex = exs[n]; const wrong = o.wrongAt === n;
      if (ex.type === 'grammar') { hit('[data-act="next"]'); continue; }
      if (ex.type === 'speak') { hit('[data-act="speakSkip"]'); continue; }
      if (ex.type === 'match') {
        ex.pairs.forEach((_, i) => { hit(`[data-act="matchLeft"][data-i="${i}"]`); hit(`[data-act="matchRight"][data-i="${i}"]`); });
        hit('[data-act="next"]'); continue;
      }
      if (ex.type === 'dialog') {
        let t = 0;
        while (t < ex.turns.length) {
          const turn = ex.turns[t]; const c = turn.correct;
          pick(c); hit('[data-act="verify"]'); hit('[data-act="next"]');
          t = turn.branches && turn.branches[c] != null ? turn.branches[c] : t + 1;
        }
        continue;
      }
      if (ex.type === 'bank' || ex.type === 'listen') {
        (wrong ? ex.solution.slice(0, 1) : ex.solution).forEach((w) => {
          const chip = [...document.querySelectorAll('[data-act="bankAdd"]')].find((b) => b.textContent === w);
          if (!chip) throw new Error('palavra fora do banco: ' + w); chip.click();
        });
      } else pick(wrong ? (ex.correct + 1) % ex.options.length : ex.correct);
      hit('[data-act="verify"]'); hit('[data-act="next"]');
    }
  }, [exercises, opts]);
}

// Gera a imagem de evidência do PR quando EVIDENCIA aponta para uma pasta.
export async function evidence(page, name) {
  const dir = process.env.EVIDENCIA; if (!dir) return;
  mkdirSync(dir, { recursive: true });
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 72 });
}

// Curso de inglês já escolhido, com este progresso.
export const EN = 'camino.en.v1';
export async function openEn(page, state = student()) {
  await page.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) { localStorage.setItem(k, v); localStorage.setItem('camino.course', 'en'); } }, [EN, JSON.stringify(state)]);
  await page.goto('/index.html');
  await expect(page.locator('.screen')).toBeVisible();
}
export const savedEn = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), EN);
