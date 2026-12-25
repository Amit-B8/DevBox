import { expect, test } from '@playwright/test';

const calculators = [
  { route: 'iol-power', labels: ['Axial Length (mm)', 'Keratometry (D)', 'Target Refraction (D)', 'A-Constant'], values: ['23.5', '43.5', '-0.25', '118.8'], result: 'Estimated Results', expected: '47.6 mm' },
  { route: 'iv-drip-rate', labels: ['Volume (mL)', 'Duration (hours)', 'Drop Factor (gtt/mL)'], values: ['500', '4', '15'], result: 'Estimated Infusion Rate', expected: '31.25' },
  { route: 'bsa-calculator', labels: ['Height (cm)', 'Weight (kg)'], values: ['170', '70'], result: 'Body Surface Area', expected: '1.82 m\u00b2' },
];

for (const width of [375, 1440, 2560]) {
  for (const calculator of calculators) {
    test(`${calculator.route}: labels, live validation and recovery at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/medical/${calculator.route}/`);
      const results = page.getByText(calculator.result, { exact: true });
      await expect(results).toBeVisible();
      await expect(page.getByText(calculator.expected, { exact: true })).toBeVisible();
      for (const [index, label] of calculator.labels.entries()) {
        const input = page.getByLabel(label, { exact: true });
        await expect(input).toBeVisible();
        await input.fill('');
        await expect(page.locator('p[role="alert"]')).toContainText('enter a finite number');
        await expect(input).toHaveAttribute('aria-invalid', 'true');
        const inputId = await input.getAttribute('id');
        await expect(input).toHaveAttribute('aria-describedby', `${inputId}-error`);
        await expect(input).toHaveAccessibleDescription(/enter a finite number/);
        for (const otherLabel of calculator.labels.filter((other) => other !== label)) {
          const other = page.getByLabel(otherLabel, { exact: true });
          await expect(other).toHaveAttribute('aria-invalid', 'false');
          expect((await other.getAttribute('aria-describedby')) ?? '').not.toContain('-error');
        }
        await expect(results).toHaveCount(0);
        await input.fill(calculator.values[index]);
        await expect(results).toBeVisible();
        await expect(page.locator('p[role="alert"]')).toHaveCount(0);
        await expect(input).toHaveAttribute('aria-invalid', 'false');
      }
      const first = page.getByLabel(calculator.labels[0], { exact: true });
      for (const invalid of ['0', '-1', '1e308']) {
        await first.fill(invalid);
        await expect(page.locator('p[role="alert"]')).toBeVisible();
        await expect(results).toHaveCount(0);
        // Finite positive inputs that overflow are calculation-wide errors.
        for (const [index, label] of calculator.labels.entries()) {
          await expect(page.getByLabel(label, { exact: true })).toHaveAttribute(
            'aria-invalid', index === 0 && invalid !== '1e308' ? 'true' : 'false',
          );
        }
      }
      await first.fill(calculator.values[0]);
      await expect(results).toBeVisible();
      await expect(page.getByText(calculator.expected, { exact: true })).toBeVisible();
      // Multiple independent field errors remain correctly associated as one is fixed.
      const second = page.getByLabel(calculator.labels[1], { exact: true });
      await first.fill('');
      await second.fill('-1');
      await expect(first).toHaveAttribute('aria-invalid', 'true');
      await expect(second).toHaveAttribute('aria-invalid', 'true');
      await expect(first).toHaveAccessibleDescription(/enter a finite number/);
      await expect(second).toHaveAccessibleDescription(/greater than zero/);
      for (const label of calculator.labels.slice(2)) {
        await expect(page.getByLabel(label, { exact: true })).toHaveAttribute('aria-invalid', 'false');
      }
      await first.fill(calculator.values[0]);
      await expect(first).toHaveAttribute('aria-invalid', 'false');
      await expect(first).not.toHaveAccessibleDescription(/enter a finite number/);
      await expect(second).toHaveAttribute('aria-invalid', 'true');
      await expect(results).toHaveCount(0);
      await second.fill(calculator.values[1]);
      await expect(results).toBeVisible();
      await expect(page.locator('p[role="alert"]')).toHaveCount(0);
      await first.focus();
      await page.keyboard.press('Tab');
      await expect(page.getByLabel(calculator.labels[1], { exact: true })).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    });
  }
}

test('IOL rejects unsupported zero and negative power without a fabricated focal length', async ({ page }) => {
  await page.goto('/medical/iol-power/');
  await page.getByLabel('Axial Length (mm)').fill('35');
  await page.getByLabel('Keratometry (D)').fill('50');
  await page.getByLabel('Target Refraction (D)').fill('0');
  await page.getByLabel('A-Constant').fill('100');
  await expect(page.locator('p[role="alert"]')).toContainText('positive and finite');
  await expect(page.getByText('Equivalent Focal Length', { exact: true })).toHaveCount(0);
  for (const label of calculators[0].labels) {
    const input = page.getByLabel(label, { exact: true });
    await expect(input).toHaveAttribute('aria-invalid', 'false');
    await expect(input).toHaveAttribute('aria-describedby', 'iol-constraints');
  }
  await page.getByLabel('A-Constant').fill('132.5');
  await expect(page.locator('p[role="alert"]')).toContainText('positive and finite');
  await page.getByLabel('A-Constant').fill('140');
  await expect(page.getByText('7.50 D', { exact: true })).toBeVisible();
  await expect(page.locator('p[role="alert"]')).toHaveCount(0);
});
