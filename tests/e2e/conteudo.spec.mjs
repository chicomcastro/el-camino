import { test, expect, open, act, startLesson, lessons, solve, evidence, student } from './helpers.mjs';

test('erro de gramática traz a regra, em até duas frases', async ({ page }) => {
  await open(page, student({ progress: 11 }));
  const l = (await lessons(page))[11]; // Gramática: ser
  await startLesson(page, 11);
  await solve(page, l.exercises, { until: 1 });
  await page.locator('.opt[data-i="1"]').click();
  await act(page, 'verify').click();
  await expect(page.locator('.why')).toContainText('Eu sou = “yo soy”');
  await evidence(page, 'regra');
});

test('erro no diálogo traduz o que o aluno disse', async ({ page }) => {
  await open(page, student({ progress: 65 }));
  await startLesson(page, 65);
  if (await act(page, 'teachDone').count()) await act(page, 'teachDone').click();
  await evidence(page, 'dialogo-equilibrado');
  await page.locator('.opt[data-i="2"]').click();
  await act(page, 'verify').click();
  await expect(page.locator('.dlg-bubble.wrong')).toContainText('Desculpe, mas a senhora não pode falar comigo desse jeito.');
  await evidence(page, 'dialogo-erro');
});

test('alternativa em português não tem botão de áudio em espanhol', async ({ page }) => {
  await open(page);
  await startLesson(page, 0);
  await act(page, 'teachDone').click();
  await expect(page.locator('.opt')).toHaveCount(4);
  await expect(page.locator('.opt-audio')).toHaveCount(0);
});

test('nenhum erro fica sem explicação', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page, student({ progress: 76, hearts: 5 }));
  const mudos = await page.evaluate(async () => {
    const q = (s) => document.querySelector(s); const out = [];
    const all = window.CAMINO_COURSE.data.levels.flatMap((l) => l.modules.flatMap((m) => m.lessons));
    q('[data-act="goLevels"]').click();
    for (let li = 0; li < 7; li++) {
      q(`[data-act="openLevel"][data-li="${li}"]`).click();
      const gis = [...document.querySelectorAll('.node')].map((n) => +n.dataset.gi);
      for (const gi of gis) {
        q(`.node[data-gi="${gi}"]`).click(); if (q('[data-act="teachDone"]')) q('[data-act="teachDone"]').click();
        for (const [i, e] of all[gi].exercises.entries()) {
          if (['mcq', 'cloze', 'emoji', 'pic'].includes(e.type)) {
            q(`[data-act="select"][data-i="${(e.correct + 1) % e.options.length}"]`).click(); q('[data-act="verify"]').click();
            if (!q('.why') && !['emoji', 'pic'].includes(e.type)) out.push(all[gi].id + '#' + i);
            q('[data-act="next"]').click();
          } else if (e.type === 'grammar') q('[data-act="next"]').click();
          else break; // o resto da lição já foi visto na trilha completa
        }
        if (q('[data-act="close"]')) q('[data-act="close"]').click(); else if (q('[data-act="finish"]')) q('[data-act="finish"]').click();
        q('[data-act="goLevels"]').click(); q(`[data-act="openLevel"][data-li="${li}"]`).click();
      }
      q('[data-act="goLevels"]').click();
    }
    return out;
  });
  expect(mudos).toEqual([]);
});
