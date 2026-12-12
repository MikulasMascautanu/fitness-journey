import { expect, test, type Page } from '@playwright/test';

async function demo(page: Page) {
  await page.goto('/');
  await expect(page).toHaveTitle('Fitness Journey');
  await expect(page.getByRole('link', { name: 'Fitness Journey', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Explore the demo' }).click();
  await expect(page.getByRole('heading', { name: 'Body', exact: true })).toBeVisible();
  const dismiss = page.getByRole('button', { name: 'Dismiss', exact: true });
  await expect(dismiss).toBeVisible();
  await dismiss.click();
}

test('body logging, same-date overwrite, and reload persistence', async ({ page }) => {
  await demo(page);
  await page.getByLabel('Weight', { exact: true }).fill('85.5');
  await page.getByLabel('Waist', { exact: true }).fill('90');
  const skinfolds = page.locator('.form-section').filter({ has: page.getByRole('heading', { name: 'Skinfold readings' }) });
  await skinfolds.getByLabel('Biceps', { exact: true }).fill('10');
  await skinfolds.getByLabel('Triceps', { exact: true }).fill('15');
  await skinfolds.getByLabel('Subscapular', { exact: true }).fill('10');
  await skinfolds.getByLabel('Suprailiac', { exact: true }).fill('15');
  await expect(page.locator('.estimate-value')).toHaveText('21.5%');
  await expect(page.locator('.estimate')).toContainText('Male table · age 30–39 on entry date · 50 mm total');
  await page.getByRole('button', { name: 'Update entry', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Updated your entry' })).toBeVisible();
  await page.getByLabel('Weight', { exact: true }).fill('85,2');
  await page.getByRole('button', { name: 'Update entry', exact: true }).click();
  await expect(page.locator('.summary-primary .big-number')).toHaveText('85.2kg');
  await page.reload();
  await expect(page.getByLabel('Weight', { exact: true })).toHaveValue('85.2');
  await expect(page.getByLabel('Suprailiac', { exact: true })).toHaveValue('15');
  await expect(page.locator('.estimate-value')).toHaveText('21.5%');
  await expect(page.locator('tbody tr')).toHaveCount(7);
  await page.getByRole('button', { name: 'Waist', exact: true }).click();
  const chart = page.getByRole('group', { name: /Waist history/ });
  const point = chart.getByRole('img').last();
  if (test.info().project.name === 'mobile') await point.tap();
  else await point.hover();
  await expect(page.getByRole('tooltip').locator('strong')).toHaveText('90 cm');
  await point.focus();
  await point.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
});

test('body logging hints use the last reading for each field before the selected date', async ({ page }) => {
  await demo(page);
  const field = (label: string) => page.getByLabel(label, { exact: true });
  const save = page.getByRole('button', { name: 'Save entry', exact: true });
  await field('Date').fill('2020-03-01');
  await field('Weight').fill('80');
  await field('Waist').fill('88.5');
  for (const [site, reading] of Object.entries({ Biceps: '10', Triceps: '15', Subscapular: '12', Suprailiac: '13' })) {
    await field(site).fill(reading);
  }
  await save.click();
  await expect(page.getByRole('heading', { name: 'Update your entry' })).toBeVisible();

  await field('Date').fill('2020-03-02');
  await field('Weight').fill('79.8');
  await save.click();
  await expect(page.getByRole('heading', { name: 'Update your entry' })).toBeVisible();
  await field('Date').fill('2020-03-03');
  for (const [label, hint] of Object.entries({ Weight: '79.8', Waist: '88.5', Biceps: '10', Triceps: '15', Subscapular: '12', Suprailiac: '13' })) {
    await expect(field(label)).toHaveAttribute('placeholder', hint);
    await expect(field(label)).toHaveValue('');
  }
  await field('Date').fill('2020-02-29');
  await expect(field('Waist')).toHaveAttribute('placeholder', '—');
  await expect(field('Biceps')).toHaveAttribute('placeholder', '—');
});

test('nutrition settings and daily logging persist', async ({ page }) => {
  await demo(page);
  await page.getByRole('link', { name: 'Nutrition', exact: true }).click();
  await page.getByLabel('Activity level').selectOption('1.2');
  await page.locator('input[name="weekly-goal"][value="0"]').check();
  await page.getByRole('button', { name: 'Save targets' }).click();
  await expect(page.getByRole('button', { name: 'Save targets' })).toBeDisabled();
  await expect(page.getByRole('radio', { name: 'Maintain 0%', exact: true })).toBeChecked();
  await page.getByRole('spinbutton', { name: 'Calories', exact: true }).fill('2400');
  await page.getByRole('spinbutton', { name: 'Protein', exact: true }).fill('160');
  await page.getByRole('spinbutton', { name: 'Carbs', exact: true }).fill('260');
  await page.getByRole('spinbutton', { name: 'Fat', exact: true }).fill('80');
  await page.getByRole('button', { name: 'Save day', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved your nutrition' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: 'Calories', exact: true })).toHaveValue('2400');
  await expect(page.getByRole('radio', { name: 'Maintain 0%', exact: true })).toBeChecked();
  await expect(page.getByLabel('Activity level')).toHaveValue('1.2');
});

test('nutrition target and plan fit in the initial desktop view', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop');
  await page.setViewportSize({ width: 1280, height: 900 });
  await demo(page);
  await page.getByRole('link', { name: 'Nutrition', exact: true }).click();
  await expect(page.locator('.plan-card')).toHaveAttribute('open');
  const target = await page.locator('.target-card').boundingBox();
  const plan = await page.locator('.plan-card').boundingBox();
  expect(target).not.toBeNull();
  expect(plan).not.toBeNull();
  expect(target!.y).toBeGreaterThanOrEqual(0);
  expect(plan!.y + plan!.height).toBeLessThanOrEqual(900);
});

test('custom macro targets validate, preview, and persist', async ({ page }) => {
  await demo(page);
  await page.getByRole('link', { name: 'Nutrition', exact: true }).click();
  const protein = page.getByRole('spinbutton', { name: 'Protein target (grams per kg)', exact: true });
  const fat = page.getByRole('spinbutton', { name: 'Fat target (% of calories)', exact: true });
  const liveProtein = page.locator('.target-card .macro-grid>div').first().locator('strong');
  const originalProtein = await liveProtein.textContent();
  await protein.fill('');
  await fat.fill('14');
  await page.getByRole('button', { name: 'Save targets' }).click();
  await expect(protein).toHaveValue('');
  expect(await protein.evaluate((input: HTMLInputElement) => input.validity.valueMissing)).toBe(true);
  await protein.fill('1.8');
  expect(await fat.evaluate((input: HTMLInputElement) => input.validity.rangeUnderflow)).toBe(true);
  await fat.fill('15');
  await expect(liveProtein).not.toHaveText(originalProtein!);
  await expect(page.locator('.target-card .macro-bar .fat')).toHaveAttribute('style', 'width: 15%;');
  await page.getByRole('button', { name: 'Save targets' }).click();
  await expect(page.getByRole('button', { name: 'Save targets' })).toBeDisabled();
  await expect(page.locator('.macro-bar .fat')).toHaveAttribute('style', 'width: 15%;');
  await page.reload();
  await expect(protein).toHaveValue('1.8');
  await expect(fat).toHaveValue('15');
  await page.getByRole('group', { name: 'Protein target presets', exact: true }).getByRole('button', { name: '2.4 g/kg', exact: true }).click();
  await expect(protein).toHaveValue('2.4');
  await protein.fill('2.5');
  await fat.fill('23');
  await page.getByRole('button', { name: 'Save targets' }).click();
  await expect(page.locator('.macro-bar .fat')).toHaveAttribute('style', 'width: 23%;');
  await expect(page.getByRole('button', { name: 'Save targets' })).toHaveText('Save targets');
  await expect(page.getByRole('button', { name: 'Save targets' })).toBeDisabled();
  await page.reload();
  await expect(protein).toHaveValue('2.5');
  await expect(fat).toHaveValue('23');
});

test('plan stays open when presets restore saved targets', async ({ page }) => {
  await demo(page);
  await page.getByRole('link', { name: 'Nutrition', exact: true }).click();
  const plan = page.locator('.plan-card');
  const summary = plan.locator('summary');
  const proteinPresets = page.getByRole('group', { name: 'Protein target presets', exact: true });
  const fatPresets = page.getByRole('group', { name: 'Fat target presets', exact: true });
  const save = page.getByRole('button', { name: 'Save targets' });
  await expect(plan).toHaveAttribute('open');
  await proteinPresets.getByRole('button', { name: '2.4 g/kg', exact: true }).click();
  await save.click();
  await expect(plan).toHaveAttribute('open');
  await proteinPresets.getByRole('button', { name: '1.6 g/kg', exact: true }).click();
  await expect(save).toBeEnabled();
  await proteinPresets.getByRole('button', { name: '2.4 g/kg', exact: true }).click();
  await expect(plan).toHaveAttribute('open');
  await expect(save).toBeDisabled();
  await fatPresets.getByRole('button', { name: '20 %', exact: true }).click();
  await fatPresets.getByRole('button', { name: '25 %', exact: true }).click();
  await expect(plan).toHaveAttribute('open');
  await expect(save).toBeDisabled();
  await proteinPresets.getByRole('button', { name: '1.6 g/kg', exact: true }).click();
  await summary.click();
  await expect(plan).not.toHaveAttribute('open');
  await summary.click();
  await expect(page.getByRole('spinbutton', { name: 'Protein target (grams per kg)', exact: true })).toHaveValue('1.6');
});

test('account settings select the female skinfold table', async ({ page }) => {
  await demo(page);
  await page.getByRole('link', { name: /Demo account/ }).click();
  await page.getByLabel('Sex used in formulas').selectOption('f');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Profile saved' })).toBeVisible();
  await page.getByRole('link', { name: 'Body', exact: true }).click();
  await page.getByLabel('Biceps', { exact: true }).fill('10');
  await page.getByLabel('Triceps', { exact: true }).fill('15');
  await page.getByLabel('Subscapular', { exact: true }).fill('10');
  await page.getByLabel('Suprailiac', { exact: true }).fill('15');
  await expect(page.locator('.estimate-value')).toHaveText('28.2%');
  await expect(page.locator('.estimate')).toContainText('Female table · age 30–39 on entry date · 50 mm total');
});

test('skinfold estimates use backdated age bands, interpolate, validate, and clear', async ({ page }) => {
  await demo(page);
  await page.getByRole('link', { name: /Demo account/ }).click();
  await page.getByLabel('Birthdate', { exact: true }).fill('1996-06-15');
  await page.getByRole('button', { name: 'Save profile' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Profile saved' })).toBeVisible();
  await page.getByRole('link', { name: 'Body', exact: true }).click();
  await page.getByLabel('Date', { exact: true }).fill('2026-06-14');
  await page.getByLabel('Weight', { exact: true }).fill('85');
  await page.getByLabel('Biceps', { exact: true }).fill('10');
  await page.getByRole('button', { name: 'Save entry', exact: true }).click();
  await expect(page.getByRole('alert')).toHaveText('Enter all four skinfolds, or leave all four empty.');
  await page.getByLabel('Triceps', { exact: true }).fill('15');
  await page.getByLabel('Subscapular', { exact: true }).fill('10');
  await page.getByLabel('Suprailiac', { exact: true }).fill('15');
  await expect(page.locator('.estimate-value')).toHaveText('19.0%');
  await expect(page.locator('.estimate')).toContainText('age 17–29');
  await page.getByRole('button', { name: 'Save entry', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved your entry' })).toBeVisible();
  await page.getByLabel('Date', { exact: true }).fill('2026-06-15');
  await page.getByLabel('Weight', { exact: true }).fill('85');
  for (const site of ['Biceps', 'Triceps', 'Subscapular']) await page.getByLabel(site, { exact: true }).fill('10');
  await page.getByLabel('Suprailiac', { exact: true }).fill('22.5');
  await expect(page.locator('.estimate-value')).toHaveText('22.0%');
  await expect(page.locator('.estimate')).toContainText('age 30–39 on entry date · 52.5 mm total · interpolated between 50 and 55 mm');
  for (const site of ['Biceps', 'Triceps', 'Subscapular', 'Suprailiac']) await page.getByLabel(site, { exact: true }).fill('50');
  await page.getByRole('button', { name: 'Save entry', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('table covers totals of 20–170 mm');
  await expect(page.locator('.estimate-value')).toHaveText('—%');
  for (const site of ['Biceps', 'Triceps', 'Subscapular', 'Suprailiac']) await page.getByLabel(site, { exact: true }).fill('');
  await page.getByRole('button', { name: 'Save entry', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved your entry' })).toBeVisible();
  await page.reload();
  await page.getByLabel('Date', { exact: true }).fill('2026-06-14');
  await expect(page.locator('.estimate-value')).toHaveText('19.0%');
  for (const site of ['Biceps', 'Triceps', 'Subscapular', 'Suprailiac']) await page.getByLabel(site, { exact: true }).fill('');
  await page.getByRole('button', { name: 'Update entry', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Updated your entry' })).toBeVisible();
  await page.reload();
  await page.getByLabel('Date', { exact: true }).fill('2026-06-14');
  await expect(page.locator('.estimate-value')).toHaveText('—%');
});

test('offline loading, deep navigation, and local entry', async ({ page, context }) => {
  await demo(page);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.goto('/nutrition');
  await expect(page.getByRole('heading', { name: 'Nutrition', exact: true })).toBeVisible();
  await page.getByRole('spinbutton', { name: 'Calories', exact: true }).fill('2100');
  await page.getByRole('spinbutton', { name: 'Protein', exact: true }).fill('150');
  await page.getByRole('spinbutton', { name: 'Carbs' }).fill('240');
  await page.getByRole('spinbutton', { name: 'Fat', exact: true }).fill('60');
  await page.getByRole('button', { name: 'Save day', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved your nutrition' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: 'Calories', exact: true })).toHaveValue('2100');
  await page.goto('/');
  const tables = page.getByRole('link', { name: 'View male/female tables' });
  await expect(tables).toHaveAttribute('href', '/reference/durnin-womersley.html');
  const popupPromise = page.waitForEvent('popup');
  await tables.click();
  const reference = await popupPromise;
  await expect(reference.getByRole('heading', { name: 'Durnin–Womersley 4-site skinfold tables' })).toBeVisible();
  await expect(reference.getByRole('heading', { name: 'Male table', exact: true })).toBeVisible();
  await expect(reference.locator('#m tbody tr').filter({ has: reference.getByRole('rowheader', { name: '50', exact: true }) }).getByRole('cell')).toHaveText(['19.0', '21.5', '24.6', '26.5']);
  await expect(reference.locator('#f tbody tr').filter({ has: reference.getByRole('rowheader', { name: '50', exact: true }) }).getByRole('cell')).toHaveText(['26.5', '28.2', '31.0', '33.4']);
  await context.setOffline(false);
});

test('light and dark layouts fit the viewport and sign-out hides data', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await demo(page);
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    for (const name of ['Body', 'Nutrition', 'Portions']) {
      await page.getByRole('link', { name, exact: true }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `test-results/${test.info().project.name}-${name.toLowerCase()}-${colorScheme}.png`, fullPage: true });
    }
  }
  await page.getByRole('button', { name: 'Leave demo' }).click();
  await expect(page.getByRole('heading', { name: 'A place for your progress' })).toBeVisible();
  await expect(page.locator('table')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('portion settings validate, cancel, update, and persist offline without editing another person', async ({ page, context }) => {
  await demo(page);
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('fit-log-v1', 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction('accounts', 'readwrite');
    const store = transaction.objectStore('accounts');
    const request = store.get('demo');
    request.onsuccess = () => store.put({ ...request.result, portions: [{ account_id: 'other-demo-user', display_name: 'Alex', meat_raw_g: 200, carbs_raw_g: 90 }] }, 'demo');
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    database.close();
  });
  await page.reload();
  await page.getByRole('link', { name: 'Portions', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Portions', exact: true })).toBeVisible();
  const list = page.getByRole('table');
  await expect(list.getByRole('row', { name: 'Alex 200 90', exact: true })).toBeVisible();
  await expect(list.getByRole('button')).toHaveCount(0);
  await expect(page.locator('main form')).toHaveCount(0);
  await page.getByRole('link', { name: 'Manage your portion sizes in your profile.' }).click();
  await expect(page.getByRole('heading', { name: 'Your profile', exact: true })).toBeVisible();
  const name = page.getByLabel('Name shown in the list');
  const meat = page.getByLabel('Meat per portion');
  const carbs = page.getByLabel('Carbs per portion');
  const save = page.getByRole('button', { name: 'Save portions', exact: true });
  await expect(name).toHaveValue('');
  await name.fill('   ');
  await meat.fill('150'); await carbs.fill('75'); await save.click();
  await expect(page.getByRole('alert')).toHaveText('Enter a name between 1 and 80 characters.');
  await name.fill('Sam'); await meat.fill('-1'); await save.click();
  expect(await meat.evaluate((input: HTMLInputElement) => input.validity.rangeUnderflow)).toBe(true);
  await meat.fill('150.55'); await save.click();
  expect(await meat.evaluate((input: HTMLInputElement) => input.validity.stepMismatch)).toBe(true);
  await meat.fill('150.5'); await carbs.fill('5001'); await save.click();
  expect(await carbs.evaluate((input: HTMLInputElement) => input.validity.rangeOverflow)).toBe(true);
  await carbs.fill('75'); await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Portions saved.' })).toBeVisible();
  await page.getByRole('link', { name: 'Portions', exact: true }).click();
  await expect(list.getByRole('row', { name: 'Sam You 150.5 75', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Demo account/ }).click();
  await meat.fill('175');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(meat).toHaveValue('150.5');
  await expect(save).toBeDisabled();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);
  await context.setOffline(true);
  await page.goto('/account');
  await expect(meat).toHaveValue('150.5');
  await name.fill('Sam updated'); await meat.fill('175'); await carbs.fill('0'); await save.click();
  await expect(page.getByRole('status').filter({ hasText: 'Portions saved.' })).toBeVisible();
  await page.reload();
  await expect(name).toHaveValue('Sam updated');
  await expect(carbs).toHaveValue('0');
  await page.goto('/portions');
  await expect(page.locator('main form')).toHaveCount(0);
  await expect(list.getByRole('row')).toHaveCount(3);
  await expect(list.getByRole('row', { name: 'Alex 200 90', exact: true })).toBeVisible();
  await expect(list.getByRole('row', { name: 'Sam updated You 175 0', exact: true })).toBeVisible();
  await context.setOffline(false);
});

test('manifest supplies install icons', async ({ request }) => {
  const response = await request.get('/manifest.webmanifest');
  expect(response.ok()).toBe(true);
  const manifest = await response.json();
  expect(manifest.display).toBe('standalone');
  expect(manifest.name).toBe('Fitness Journey — Body & Nutrition');
  expect(manifest.short_name).toBe('Fitness Journey');
  expect(manifest.icons.map((icon: { sizes: string }) => icon.sizes)).toContain('512x512');
  for (const icon of manifest.icons) expect((await request.get(icon.src)).ok()).toBe(true);
});

test('saving from two tabs preserves both sets of entries', async ({ page, context }) => {
  await demo(page);
  const second = await context.newPage();
  await second.goto('/');
  await expect(second.getByRole('heading', { name: 'Body', exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Nutrition', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Calories', exact: true }).fill('2345');
  await page.getByRole('spinbutton', { name: 'Protein', exact: true }).fill('150');
  await page.getByRole('spinbutton', { name: 'Carbs', exact: true }).fill('260');
  await page.getByRole('spinbutton', { name: 'Fat', exact: true }).fill('70');
  await page.getByRole('button', { name: 'Save day', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved your nutrition' })).toBeVisible();
  await second.getByLabel('Weight', { exact: true }).fill('84.1');
  await second.getByRole('button', { name: 'Update entry', exact: true }).click();
  await expect(second.getByRole('status').filter({ hasText: 'Updated your entry' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: 'Calories', exact: true })).toHaveValue('2345');
  await page.getByRole('link', { name: 'Body', exact: true }).click();
  await expect(page.getByLabel('Weight', { exact: true })).toHaveValue('84.1');
});

test('removed recipe writes are discarded from the browser queue and health saves still work', async ({ page }) => {
  await demo(page);
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('fit-log-v1', 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction('accounts', 'readwrite');
    const store = transaction.objectStore('accounts');
    const request = store.get('demo');
    request.onsuccess = () => {
      const recipe = { id: 'retired-recipe', account_id: 'demo', title: 'A saved idea' };
      store.put({ ...request.result, recipes: [recipe], pending: [{ table: 'recipes', record: recipe, key: 'recipe:retired-recipe', revision: 'retired-revision' }] }, 'demo');
    };
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    database.close();
  });
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Body', exact: true })).toBeVisible();
  await expect(page.locator('.pending-note')).toHaveCount(0);
  await page.getByRole('link', { name: 'Nutrition', exact: true }).click();
  await page.getByRole('spinbutton', { name: 'Calories', exact: true }).fill('2345');
  await page.getByRole('spinbutton', { name: 'Protein', exact: true }).fill('150');
  await page.getByRole('spinbutton', { name: 'Carbs', exact: true }).fill('260');
  await page.getByRole('spinbutton', { name: 'Fat', exact: true }).fill('70');
  await page.getByRole('button', { name: 'Save day', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Saved your nutrition' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('spinbutton', { name: 'Calories', exact: true })).toHaveValue('2345');
  const cached = await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('fit-log-v1', 2);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    try {
      return await new Promise<{ pending: unknown[] }>((resolve, reject) => {
        const request = database.transaction('accounts', 'readonly').objectStore('accounts').get('demo');
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally { database.close(); }
  });
  expect(cached.pending).toEqual([]);
  expect(Object.hasOwn(cached, 'archivedPending')).toBe(false);
});
