import { expect, test } from '@playwright/test';

test.setTimeout(60_000);

const routes = ['/', '/engineering/', '/finance/', '/mathematics/', '/medical/', '/utilities/', '/creative/', '/research/'];
const widths = [375, 768, 1366, 1440, 1919, 1920, 2560, 3840];

for (const width of widths) {
  test(`browsing layouts stay centered and fit ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    for (const route of routes) {
      await page.goto(route);
      await expect(page.locator('h1')).toBeVisible();

      const layout = await page.evaluate(() => {
        const containers = Array.from(document.querySelectorAll<HTMLElement>('.max-w-6xl'));
        const grids = Array.from(document.querySelectorAll<HTMLElement>('.grid')).filter(el =>
          el.classList.contains('ultrawide-tool-grid'));
        return {
          overflow: document.documentElement.scrollWidth > window.innerWidth,
          containers: containers.map(el => ({ width: el.getBoundingClientRect().width, x: el.getBoundingClientRect().x })),
          grids: grids.map(el => ({
            columns: getComputedStyle(el).gridTemplateColumns.split(' ').filter(track => parseFloat(track) > 0).length,
            count: el.children.length,
            cardWidth: el.firstElementChild?.getBoundingClientRect().width,
          })),
        };
      });
      expect(layout.overflow, route).toBe(false);
      expect(layout.containers.length, route).toBeGreaterThanOrEqual(2);
      for (const container of layout.containers) {
        expect(container.width, route).toBeCloseTo(width >= 1920 ? Math.min(width * 0.9, 2720) : Math.min(width, 1152), 1);
        expect(container.x, route).toBeCloseTo((width - container.width) / 2, 1);
      }
      for (const grid of layout.grids) {
        const columns = width >= 1920
          ? grid.count === 9 && width >= 2400 ? 5 : Math.min(grid.count, width >= 2400 ? 6 : 4)
          : width >= (route === '/' ? 1280 : 1024) ? 3 : width >= 768 ? 2 : 1;
        expect(grid.columns, route).toBe(columns);
        if (width >= 1920) {
          expect(grid.cardWidth, route).toBeGreaterThanOrEqual(340);
          expect(grid.cardWidth, route).toBeLessThan(450);
        }
      }

      if (width < 1920) {
        // Compare actual element geometry with the new utilities removed in memory.
        // This checks the pre-change layout without a second build or source edits.
        const unchanged = await page.evaluate(() => {
          const elements = Array.from(document.querySelectorAll<HTMLElement>('body *'));
          const geometry = () => elements.map(el => {
            const r = el.getBoundingClientRect();
            return [r.x, r.y, r.width, r.height];
          });
          const before = JSON.stringify(geometry());
          const additions = elements.map(el => ({ el, tokens: Array.from(el.classList).filter(token => token.startsWith('ultrawide-')) }));
          additions.forEach(({ el, tokens }) => el.classList.remove(...tokens));
          const baseline = JSON.stringify(geometry());
          additions.forEach(({ el, tokens }) => el.classList.add(...tokens));
          return before === baseline;
        });
        expect(unchanged, `Existing geometry changed on ${route}`).toBe(true);
      }
      if (route === '/') {
        await page.screenshot({ path: test.info().outputPath(`homepage-${width}.png`) });
        if (width >= 1920) {
          console.log(`Measured ${width}px homepage: ${JSON.stringify(layout)}`);
          await page.locator('#general').screenshot({ path: test.info().outputPath(`tool-cards-${width}.png`) });
          expect(await page.locator('.ultrawide-overview > div').last().evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(576);
          expect(await page.locator('.ultrawide-overview .max-w-2xl').evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(672);
        }
      } else if (width >= 1920 && ['/engineering/', '/finance/', '/medical/'].includes(route)) {
        await page.screenshot({ path: test.info().outputPath(`${route.split('/')[1]}-${width}.png`) });
      }
    }

    // The shared chrome may widen, but the calculator itself must retain its cap.
    await page.goto('/finance/roi-calculator/');
    await expect(page.locator('h1')).toBeVisible();
    expect(await page.locator('main .max-w-3xl').evaluate(el => el.getBoundingClientRect().width)).toBe(Math.min(width, 768));
    expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false);
  });
}

for (const width of [1920, 2560, 3840]) {
  test(`sticky search and category navigation work at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.getByRole('button', { name: 'Add Text Analyzer to favorites', exact: true }).click();
    const favorite = page.locator('#favorites .ultrawide-tool-grid');
    expect(await favorite.evaluate(el => el.getBoundingClientRect().width)).toBeLessThanOrEqual(440);
    const nav = page.getByRole('navigation', { name: 'Tool categories and favorites filter' });
    for (const button of await nav.getByRole('button').all()) await expect(button).toBeInViewport({ ratio: 1 });
    await page.evaluate(() => window.scrollTo(0, 900));
    const sticky = page.getByTestId('sticky-controls');
    expect((await sticky.boundingBox())!.y).toBe(0);
    await page.keyboard.press('Control+k');
    await expect(page.locator('#tool-search')).toBeFocused();
    await page.locator('#tool-search').fill('Mortgage');
    await expect(page.getByText('1 tool found')).toBeVisible();
    await page.getByRole('button', { name: 'Clear search', exact: true }).click();
    await nav.getByRole('button', { name: 'Engineering', exact: true }).click();
    await expect.poll(async () => (await page.locator('#engineering').boundingBox())!.y).toBeGreaterThanOrEqual((await sticky.boundingBox())!.height);
    await expect(page.locator('#engineering h3').first()).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Back to top', exact: true }).click();
    await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  });
}
