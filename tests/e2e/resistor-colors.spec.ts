import { expect, test } from '@playwright/test';

for (const colorScheme of ['light', 'dark'] as const) {
  test(`resistor bands and swatches match selected colors in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto('/engineering/ece/resistor-decoder/');

    const example = page.getByRole('button', { name: '10kΩ', exact: true });
    await example.click();
    await expect(page.getByTitle('Band 1: brown = 1', { exact: true })).toHaveCSS('background-color', 'rgb(146, 64, 14)');
    await expect(page.getByTitle('Band 2: black = 0', { exact: true })).toHaveCSS('background-color', 'rgb(31, 41, 55)');
    await expect(page.getByTitle('Band 3 (Multiplier): orange = 10^3', { exact: true })).toHaveCSS('background-color', 'rgb(249, 115, 22)');
    await expect(page.getByTitle('Tolerance: gold = ±5%', { exact: true })).toHaveCSS('background-color', 'rgb(212, 175, 55)');
    await expect(example.locator('div > div').last()).toHaveCSS('background-color', 'rgb(212, 175, 55)');
    await expect(page.getByText('10 kΩ', { exact: true })).toBeVisible();
    await expect(page.getByText('9,500 Ω – 10,500 Ω', { exact: true })).toBeVisible();

    await page.locator('select').nth(3).selectOption('silver');
    await expect(page.getByTitle('Tolerance: silver = ±10%', { exact: true })).toHaveCSS('background-color', 'rgb(192, 192, 192)');
    await expect(page.getByText('10 kΩ', { exact: true })).toBeVisible();
    await expect(page.getByText('9,000 Ω – 11,000 Ω', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: '47Ω (precision)', exact: true }).click();
    await expect(page.getByTitle('Tolerance: brown = ±1%', { exact: true })).toHaveCSS('background-color', 'rgb(146, 64, 14)');
    await expect(page.getByText('47 Ω', { exact: true })).toBeVisible();
    await expect(page.getByText('46.53 Ω – 47.47 Ω', { exact: true })).toBeVisible();
  });
}
