const { test, expect } = require('../firebase-fixture.cjs');

test.use({ serviceWorkers: 'block' });

for (const width of [390, 1440]) {
  test.describe(`${width}px`, () => {
    test.use({ hasTouch: width === 390 });
    test('places friend participation at its own height below the monthly total', async ({ page }) => {
      await page.setViewportSize({ width, height: 850 });
      await page.clock.setFixedTime(new Date('2026-11-29T18:00:00Z'));
      await page.route('https://api.frankfurter.dev/v2/rates?**', route => route.fulfill({ json: [] }));
      await page.goto('/');
      await expect(page.locator('#cloudStatusText')).toContainText('Salvo no Firebase');
      const before = await page.evaluate(() => {
        const items = [
          { date: '2026-11-02', amount: 1200, personAllocations: [{ person: 'Bruna', amount: 1200 }] },
          { date: '2026-11-03', amount: 3000, personAllocations: [{ person: 'Bruna', amount: 1500 }, { person: 'Ana', amount: 750 }] },
          { date: '2026-11-04', amount: 1500, currency: 'USD' },
          { date: '2026-11-23', amount: 50000 },
          { date: '2026-11-29', amount: 30000 },
          { date: '2026-11-12', amount: 500 },
          { date: '2026-10-30', amount: 1000, personAllocations: [{ person: 'Ana', amount: 1000 }] },
          { date: '2026-10-29', amount: 500, personAllocations: [{ person: 'Ana', amount: 500 }] },
          { date: '2025-08-01', amount: 1000 },
          { date: '', amount: 2200, currency: 'USD' },
          { date: '2026-09-01', amount: 8000, status: 'refunded' },
        ];
        const finance = items.reduce((state, item, index) => Finance.update(state, {
          type: 'add',
          entry: { description: `Gasto ${index + 1}`, category: Finance.categories[0], status: 'paid', currency: 'BRL', ...item },
        }), Finance.empty());
        WalletStore.commitFinance(finance);
        return finance;
      });
      await page.locator('[data-panel=financePanel]').click();
      const disclosure = page.locator('#financeTimeline');
      const summary = disclosure.locator('summary');
      await summary.locator('.finance-timeline-chevron').click({ delay: 180 });
      await expect(disclosure).toHaveJSProperty('open', true);
      await summary.press('Enter');
      await expect(disclosure).toHaveJSProperty('open', false);
      const bounds = await summary.boundingBox();
      await summary.click({ position: { x: bounds.width - 3, y: 18 }, delay: 180 });
      await expect(disclosure).toHaveJSProperty('open', true);
      const timeline = page.locator('#financeTimelineContent');
      const details = timeline.locator('#financeTimelineMonthDetails');
      const picker = timeline.getByLabel('Mês em detalhe');
      const entries = details.locator('#financeTimelineEntries li');
      await expect(picker.locator('option')).toHaveCount(3);
      await expect(picker.locator('optgroup')).toHaveCount(2);
      await expect(details.locator('.timeline-period-summary').first()).toContainText('6 lançamentos · 6 datas · novembro de 2026');
      await expect(details.locator('.timeline-period-summary').first()).toContainText(/847,00.*15,00/);
      await expect(entries).toHaveCount(6);
      await expect(timeline.locator('.timeline-line')).toHaveAttribute('points', /,100 /);
      await expect(timeline).toContainText('1 lançamento(s) sem data');
      await expect(timeline.locator('[data-month="2026-09"]')).toHaveCount(0);

      const busy = details.locator('.timeline-peak[data-peak="count"]');
      const expensive = details.locator('.timeline-peak[data-peak="amount"]');
      await expect(busy).toContainText('02/11 a 04/11');
      await expect(busy).toContainText('3 lançamentos');
      await expect(expensive).toContainText('23/11 a 29/11');
      await expect(expensive).toContainText('800,00');
      await expect(expensive).toContainText('94% dos gastos em reais do mês');
      await expect(timeline.locator('.timeline-average-band')).toHaveCount(1);
      await expect(timeline.locator('.timeline-average-label')).toContainText('0,3 lançamentos');
      await expect(entries.filter({ has: page.getByRole('img', { name: 'Mais lançamentos em até 3 dias' }) })).toHaveCount(3);
      await expect(entries.filter({ has: page.getByRole('img', { name: 'Maior gasto em até 7 dias' }) })).toHaveCount(2);
      await expect(entries.filter({ hasNot: page.locator('.timeline-key') })).toHaveCount(1);

      const frequency = await timeline.locator('.timeline-line').getAttribute('points');
      await timeline.getByRole('button', { name: 'Gastos em R$' }).click();
      await expect(timeline.locator('.timeline-line')).not.toHaveAttribute('points', frequency);
      await expect(timeline.locator('.timeline-average-label')).toContainText(/R\$\s*2,50/);
      await expect(details.locator('.timeline-friends-summary')).toHaveText(/2 amigas em 2 lançamentos.*34,50.*4,1% dos gastos em reais/);
      const mixed = entries.filter({ hasText: 'Gasto 2' });
      await expect(mixed.locator('.timeline-friend')).toHaveText([/Luana\s+25%/, /Bruna\s+50%/, /Ana\s+25%/]);
      await expect(mixed.locator('.timeline-friend-luana')).toHaveCount(1);
      await expect(entries.filter({ hasText: 'Gasto 1' }).locator('.timeline-friend')).toHaveText(/Bruna\s+100%/);
      await expect(entries.filter({ hasText: 'Gasto 3' }).locator('.timeline-friend')).toHaveCount(0);
      const tooltip = timeline.locator('.timeline-point-tooltip');
      const plot = timeline.locator('.timeline-plot');
      const novemberTotal = plot.locator('.timeline-dot-total[data-month="2026-11"]');
      const novemberFriends = plot.locator('.timeline-dot-friends[data-month="2026-11"]');
      const novemberGuide = plot.locator('[data-guide-month="2026-11"]');
      const october = plot.locator('.timeline-dot[data-month="2026-10"]');
      const august = plot.locator('.timeline-dot[data-month="2025-08"]');
      const position = dot => dot.evaluate(button => ({
        x: parseFloat(button.style.getPropertyValue('--period-x')),
        y: parseFloat(button.style.getPropertyValue('--period-y')),
      }));
      await expect(plot.locator('polyline')).toHaveCount(1);
      await expect(plot.locator('polygon')).toHaveCount(1);
      await expect(plot.locator('.timeline-dot')).toHaveCount(4);
      await expect(timeline.locator('.timeline-legend')).toContainText('Total do mês');
      await expect(timeline.locator('.timeline-legend')).toContainText('Parcela das amigas');
      expect(await position(novemberTotal)).toEqual({ x: 100, y: 0 });
      expect((await plot.locator('polyline').getAttribute('points')).split(' ')).toContain('100,0');
      const sharePosition = await position(novemberFriends);
      expect(sharePosition.x).toBe(100);
      expect(sharePosition.y).toBeCloseTo(100 * (1 - 34.5 / 847), 5);
      await expect(novemberGuide).toHaveClass(/is-selected/);
      await expect(novemberGuide.locator('.timeline-guide-luana')).toHaveAttribute('d', `M100 0V${sharePosition.y}`);
      await expect(novemberGuide.locator('.timeline-guide-friends')).toHaveAttribute('d', `M100 ${sharePosition.y}V100`);
      await expect(plot.locator('.timeline-cursor')).toHaveAttribute('visibility', 'hidden');
      await expect(plot.locator('[data-guide-month="2025-08"]')).toHaveCount(0);
      await expect(october).toHaveClass(/timeline-dot-both/);
      await expect(october).toHaveAccessibleName(/1 amiga.*15,00.*100%.*Luana.*0,00/);
      await expect(august).toHaveClass(/timeline-dot-total/);
      await expect(novemberTotal).toHaveAccessibleName(/novembro de 2026.*2 amigas.*34,50.*Luana.*812,50/);
      if (width === 390) await novemberFriends.tap();
      else await novemberFriends.hover();
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toContainText(/2 amigas.*34,50.*4,1%/);
      await expect(tooltip).toContainText(/Luana.*812,50/);
      const pointBounds = await novemberFriends.boundingBox();
      const tooltipBounds = await tooltip.boundingBox();
      expect(tooltipBounds.y + tooltipBounds.height).toBeLessThan(pointBounds.y);
      await novemberTotal.press('Escape');
      await expect(tooltip).toBeHidden();
      await timeline.getByRole('button', { name: 'Frequência' }).click();
      await expect(novemberTotal).toHaveAccessibleName(/novembro de 2026.*2 amigas.*2 lançamentos.*Só Luana.*4 lançamentos/);
      await expect(novemberTotal).toHaveAttribute('aria-pressed', 'true');
      await expect(plot.locator('polyline')).toHaveCount(1);
      await expect(timeline.locator('.timeline-legend')).toContainText('Lançamentos com amigas');
      expect(await position(novemberTotal)).toEqual({ x: 100, y: 0 });
      const countPosition = await position(novemberFriends);
      expect(countPosition.x).toBe(100);
      expect(countPosition.y).toBeCloseTo(100 * (1 - 2 / 6), 5);
      await expect(novemberGuide.locator('.timeline-guide-luana')).toHaveAttribute('d', `M100 0V${countPosition.y}`);
      await expect(novemberGuide.locator('.timeline-guide-friends')).toHaveAttribute('d', `M100 ${countPosition.y}V100`);
      await expect(details.locator('.timeline-friends-summary')).toHaveText('2 amigas em 2 lançamentos');
      await expect(october).toHaveClass(/timeline-dot-both/);
      await expect(entries).toHaveCount(6);
      await expect(picker).toHaveValue('2026-11');
      await august.click();
      await expect(details).toContainText('1 lançamento · 1 data · agosto de 2025');
      await expect(details.locator('.timeline-peak')).toHaveCount(0);
      await expect(august).toHaveAccessibleName(/0 amigas/);
      await expect(timeline.locator('.timeline-cursor')).toHaveAttribute('x1', '0');
      await expect(timeline.locator('.timeline-cursor')).toHaveAttribute('visibility', 'visible');
      await expect(novemberGuide).not.toHaveClass(/is-selected/);
      await picker.selectOption('2026-10');
      await expect(entries).toHaveCount(2);
      await expect(entries.first()).toContainText('Gasto 7');
      await expect(entries.first().getByRole('img')).toHaveCount(2);
      await expect(october).toHaveAccessibleName(/1 amiga.*2 lançamentos.*Só Luana.*0 lançamentos/);
      await picker.selectOption('2026-11');
      await expect(entries).toHaveCount(6);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      expect(await page.evaluate(() => WalletStore.finance())).toEqual(before);
    });
  });
}
