const { test, expect } = require('../firebase-fixture.cjs');
for (const width of [1440, 768, 393])
  test('people totals and manual split ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.route('https://api.frankfurter.dev/v2/rates?**', route => route.fulfill({ json: [] }));
    await page.goto('/');
    await expect(page.locator('#cloudStatusText')).toContainText('Salvo no Firebase');
    await page.evaluate(() => {
      let s = Finance.empty();
      const add = (id, category, description, amount, extra = {}) => {
        s = Finance.update(s, { type: 'add', entry: { id, category, description, store: '', amount, currency: 'BRL', status: 'paid', date: '2026-11-14', ...extra } });
      };
      add('shop', Finance.categories[7], 'Lista Shein (100)', 60000);
      add('food', Finance.categories[2], 'Comida', 20000);
      add('place', Finance.categories[1], 'Buscar na Casa da Nathalia', 15000);
      add('linked', Finance.categories[7], 'Compra da Dominadora', 10000, { source: 'wishlist', note: 'Dominadora · R$ 60,00\n• Anel · Loja: Pandora · R$ 60,00\nBruna · R$ 40,00\n• Produto · Loja: Shein · R$ 40,00' });
      FinanceUI.save(s);
      window.beforePeople = JSON.stringify(WalletStore.finance().entries);
    });
    await page.locator('[data-panel=financePanel]').click();
    const disclosure = page.locator('#financePeopleToggle');
    const breakdown = page.locator('#financePeopleTotals');
    await expect(disclosure).toHaveAttribute('aria-expanded', 'false');
    await page.locator('#financeTopTotal').click({ position: { x: 4, y: 4 } });
    await expect(disclosure).toHaveAttribute('aria-expanded', 'true');
    await breakdown.locator('.finance-person-total').first().click();
    await expect(breakdown).toBeVisible();
    await disclosure.press('Space');
    await expect(breakdown).toBeHidden();
    await page.locator('#financeShowCad').click();
    await expect(breakdown).toBeHidden();
    await page.locator('#financeShowCad').click();
    await page.locator('#homeTotal').click();
    await expect(breakdown).toBeVisible();
    const person = (name) => page.locator('.finance-person-total').filter({ has: page.locator('span', { hasText: new RegExp('^' + name + '$') }) });
    await expect(person('Luana')).toContainText('910,00');
    await expect(person('Mel')).toContainText('100,00');
    await expect(person('Bruna')).toContainText('40,00');
    await expect(page.locator('.finance-friends-total')).toContainText('140,00');
    await expect(page.locator('#homeTotal')).toContainText('1.050,00');
    expect(await page.evaluate(() => JSON.stringify(WalletStore.finance().entries) === window.beforePeople)).toBe(true);
    await page.locator('[data-note-edit=shop]').click();
    await page.locator('#entryPeople > summary').click();
    await page.locator('#entryPeopleAdd').click();
    await page.getByLabel('Pessoa da divisão', { exact: true }).fill('Bruna');
    await page.getByLabel('Valor da pessoa', { exact: true }).fill('100');
    await expect(page.locator('#entryPeopleRemainder')).toContainText('500,00');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: '.local/people-editor-' + width + '.png' });
    await page.locator('#saveEntry').click();
    await page.locator('[data-dialog-confirm]').click();
    await expect(page.locator('.note-edit-dialog')).toHaveCount(0);
    await expect(person('Luana')).toContainText('810,00');
    await expect(page.locator('.finance-friends-total')).toContainText('240,00');
    await expect(person('Bruna')).toContainText('140,00');
    const oldPurchase = page.locator('[data-note-ids="shop"]');
    await expect(oldPurchase.locator('.note-purchase-person-heading')).toHaveCount(2);
    await expect(oldPurchase.locator('.note-purchase-person-heading').first()).toContainText('Luana');
    await expect(oldPurchase.locator('.note-purchase-person-heading').first()).toContainText('500,00');
    await expect(oldPurchase.locator('.note-purchase-person-heading').last()).toContainText('Bruna');
    await expect(oldPurchase.locator('.note-purchase-person-heading').last()).toContainText('100,00');
    await page.evaluate(() => window.dispatchEvent(new Event('wallet:remote')));
    await expect(oldPurchase.locator('.note-purchase-person-heading')).toHaveCount(2);
    await expect(person('Bruna')).toContainText('140,00');
    await expect(page.locator('#homeTotal')).toContainText('1.050,00');
    expect(await page.evaluate(() => WalletStore.finance().entries.find((e) => e.id === 'shop').amount)).toBe(60000);
    await page.locator('[data-note-edit=shop]').click();
    await page.locator('#entryPeople > summary').click();
    await expect(page.getByLabel('Valor da pessoa', { exact: true })).toHaveValue('100,00');
    await page.keyboard.press('Escape');
    await page.locator('#financeTopTotal').scrollIntoViewIfNeeded();
    await page.waitForTimeout(350);
    await page.screenshot({ path: '.local/people-summary-' + width + '.png' });
  });

test('edits a CAD expense and retains the assigned split in BRL', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 844 });
  await page.route('https://api.frankfurter.dev/v2/rates?**', route =>
    route.fulfill({ json: [{ base: 'CAD', quote: 'BRL', date: '2025-05-10', rate: 4 }] }));
  await page.goto('/');
  await expect(page.locator('#cloudStatusText')).toContainText('Salvo no Firebase');
  await page.evaluate(() => {
    FinanceUI.save(Finance.update(Finance.empty(), { type: 'add', entry: {
      id: 'split-cad', category: 'Lista de Compras', description: 'Compra em CAD',
      date: '2025-05-10', currency: 'BRL', amount: 40000, status: 'paid',
      cadReference: { amount: 10000, basisAmount: 40000, kind: 'original', source: 'manual', methodVersion: 2 },
      personAllocations: [{ person: 'Bruna', amount: 10000 }],
    } }));
  });
  await page.locator('[data-panel=financePanel]').click();
  await page.locator('[data-note-edit=split-cad]').click();
  await expect(page.locator('#entryLegacyCurrency')).toBeHidden();
  await page.locator('#entryPeople > summary').click();
  const cad = page.getByLabel('Valor da pessoa em CAD', { exact: true });
  const brl = page.getByLabel('Valor da pessoa', { exact: true });
  await expect(cad).toHaveValue('25,00');
  await page.locator('#entryCadOriginal').fill('CAD 120,50');
  await expect(page.locator('#entryAmount')).toHaveValue('482,00');
  await cad.fill('CA$ 30,25');
  await expect(brl).toHaveValue('121,00');
  await expect(page.locator('#entryPeopleRemainder')).toContainText('361,00');
  await page.locator('#saveEntry').click();
  await page.locator('[data-dialog-confirm]').click();
  await expect(page.locator('.note-edit-dialog')).toHaveCount(0);
  const entry = await page.evaluate(() => WalletStore.finance().entries.find(item => item.id === 'split-cad'));
  expect(entry.amount).toBe(48200);
  expect(entry.cadReference.amount).toBe(12050);
  expect(entry.personAllocations).toEqual([{ person: 'Bruna', amount: 12100 }]);
});

test('totals and filters follow new recipients in existing purchase details', async ({ page }) => {
  await page.route('https://api.frankfurter.dev/v2/rates?**', route => route.fulfill({ json: [] }));
  await page.goto('/');
  await expect(page.locator('#cloudStatusText')).toContainText('Salvo no Firebase');
  const newFriend = 'Cecília';
  await page.evaluate(() => {
    const common = {
      category: 'Lista de Compras', currency: 'BRL', status: 'paid', date: '2025-05-10',
    };
    const structured = Finance.update(Finance.empty(), { type: 'add', entry: {
      ...common, id: 'structured', description: 'Compra detalhada', amount: 10000,
      purchaseItems: [
        { id: 'first', wishId: 'linked', title: 'Blusa', store: 'Loja A', person: 'Luana', quantity: 1, amount: 2500, cadAmount: null },
        { id: 'second', title: 'Saia', store: 'Loja A', person: 'Luana', quantity: 1, amount: 7500, cadAmount: null },
      ],
      personAllocations: [{ person: 'Luana', amount: 10000 }],
    } });
    FinanceUI.save(Finance.update(structured, { type: 'add', entry: {
      ...common, id: 'legacy', description: 'Compra antiga', amount: 6000, source: 'wishlist',
      note: 'Natália · R$ 10,00\n• Pulseira · Loja: Loja B · R$ 10,00\nMel · R$ 35,00\n• Colar · Loja: Loja B · R$ 35,00\nNathália · R$ 15,00\n• Brinco · Loja: Loja B · R$ 15,00',
    } }));
  });
  await page.locator('[data-panel=financePanel]').click();
  await page.locator('#financePeopleToggle').click();
  await expect(page.locator('.finance-friends-total')).toContainText('60,00');
  const before = await page.evaluate(() => WalletStore.finance());

  await page.evaluate((name) => {
    const wallet = WalletStore.snapshot();
    wallet.simulator.wishlistPeople = JSON.stringify([{ id: 'new-friend', name }, { id: 'nat', name: 'Natália' }, { id: 'nath', name: 'Nathália' }]);
    wallet.simulator.wishlist = JSON.stringify([
      { id: 'linked', title: 'Blusa', person: 'Luana', personId: 'new-friend', purchaseNoteId: 'structured', store: 'Loja A', bought: true },
      { id: 'pulseira', title: 'Pulseira', person: 'Natália', personId: 'nat', purchaseNoteId: 'legacy', store: 'Loja B', bought: true },
      { id: 'colar', title: 'Colar', person: 'Mel', personId: 'new-friend', purchaseNoteId: 'legacy', store: 'Loja B', bought: true },
    ]);
    WalletStore.commitBoth(wallet.finance, wallet.simulator);
    window.dispatchEvent(new CustomEvent('wallet:remote', { detail: { financeChanged: false, changedKeys: ['wishlist', 'wishlistPeople'] } }));
  }, newFriend);

  const totals = page.locator('#financePeopleTotals');
  await expect(totals.locator('.finance-person-total').filter({ hasText: newFriend })).toContainText('60,00');
  await expect(totals.locator('.finance-person-total').filter({ hasText: 'Nathália' })).toContainText('15,00');
  await expect(totals.locator('.finance-person-total').filter({ hasText: 'Natália' })).toContainText('10,00');
  await expect(totals.locator('.finance-person-total').filter({ hasText: 'Luana' })).toContainText('75,00');
  await expect(totals.locator('.finance-friends-total')).toContainText('85,00');
  await expect(totals).not.toContainText('Mel');
  await expect(page.locator('#homeTotal')).toContainText('160,00');
  await expect(page.locator('.note-purchase-person-heading').filter({ hasText: newFriend })).toHaveCount(2);

  await page.locator('#financeFilters > summary').click();
  await page.locator('#financePerson').selectOption(newFriend);
  await expect(page.locator('#financeSearchResults')).toContainText('Parte de Cecília: R$');
  await expect(page.locator('#financeSearchResults')).toContainText('60,00');
  expect(await page.evaluate(() => WalletStore.finance())).toEqual(before);
});

test('CAD toggle shows exact and apportioned subtotals beside BRL without hiding incomplete amounts', async ({ page }) => {
  await page.setViewportSize({ width: 393, height: 850 });
  await page.route('https://api.frankfurter.dev/v2/rates?**', route => route.fulfill({ json: [] }));
  await page.goto('/');
  await expect(page.locator('#cloudStatusText')).toHaveText('Salvo no Firebase');
  await page.evaluate(() => {
    const common = { category: 'Lista de Compras', status: 'paid', date: '2026-11-14', currency: 'BRL' };
    const original = (amount, basisAmount) => ({ kind: 'original', source: 'manual', methodVersion: 2, amount, basisAmount });
    const entries = [
      { id: 'split', description: 'Valor dividido', amount: 10001, cadReference: original(2501, 10001), personAllocations: [{ person: 'Ana', amount: 3333 }] },
      { id: 'items', description: 'Compra por item', amount: 10000, cadReference: original(2500, 10000), purchaseItems: [
        { id: 'item-one', title: 'Item 1', person: 'Ana', quantity: 1, amount: 8000, cadAmount: 1000 },
        { id: 'item-two', title: 'Item 2', person: 'Bruna', quantity: 1, amount: 2000, cadAmount: 1500 },
      ] },
      { id: 'missing', description: 'Compra sem cotação', amount: 800, personAllocations: [{ person: 'Lívia', amount: 800 }] },
    ];
    FinanceUI.save(entries.reduce((state, entry) => Finance.update(state, { type: 'add', entry: { ...common, ...entry } }), Finance.empty()));
  });
  await page.locator('[data-panel=financePanel]').click();
  await page.locator('#financePeopleToggle').click();
  const breakdown = page.locator('#financePeopleTotals');
  const cadFor = name => breakdown.locator('.finance-person-total').filter({ has: page.getByText(name, { exact: true }) }).locator('.finance-person-cad');
  await expect(breakdown.locator('.finance-person-cad')).toHaveCount(0);
  await page.locator('#financeShowCad').check();
  await expect(cadFor('Luana')).toHaveText(/≈ CAD\s*16,68/);
  await expect(cadFor('Ana')).toHaveText(/≈ CAD\s*18,33/);
  await expect(cadFor('Bruna')).toHaveText(/^CAD\s*15,00$/);
  await expect(cadFor('Lívia')).toHaveText('CAD indisponível');
  await expect(breakdown.locator('.finance-friends-total')).toContainText('CAD indisponível');
  await expect(breakdown.locator('.finance-friends-total strong')).toContainText('141,33');
  await page.evaluate(() => FinanceUI.save(Finance.update(WalletStore.finance(), { type: 'edit', id: 'missing', patch: {
    cadReference: { kind: 'original', source: 'manual', methodVersion: 2, amount: 200, basisAmount: 800 },
  } })));
  await expect(breakdown.locator('.finance-friends-total .finance-person-cad')).toContainText('35,33');
  await expect(page.locator('#financeCadTotal')).toContainText('52,01');
  await page.locator('#financeShowCad').uncheck();
  await expect(breakdown.locator('.finance-person-cad')).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
