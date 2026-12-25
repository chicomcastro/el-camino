import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';

// WCAG 2 A e AA: contraste, nomes de botões, zoom etc.
export async function semBarreiras(page, onde) {
  await page.waitForTimeout(400);
  const r = await new AxeBuilder({ page }).exclude('#toast').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html.slice(0, 140)).join(' || ')}`), onde).toEqual([]);
}
