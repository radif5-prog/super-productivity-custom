import { expect, test } from '../../fixtures/test.fixture';
import { Page } from '@playwright/test';

/**
 * Layout contract for a board view in both layouts and at every breakpoint.
 *
 * The board's base styles pin `flex-direction: row !important` and
 * `flex: 0 0 300px !important` per column so the columns can scroll sideways.
 * Every responsive override therefore has to win with its own `!important`,
 * and it is easy to break one breakpoint while fixing another (that happened
 * three times in a row: list stayed a board on desktop, list stacked sideways
 * on phones, and the tabbed board pushed its only column off-screen).
 *
 * These tests assert the geometry, not class names, so they catch a broken
 * cascade rather than a renamed class.
 */

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'laptop-1024', width: 1024, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'phone-390', width: 390, height: 844 },
] as const;

interface PanelRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface BoardGeometry {
  isListLayout: boolean;
  flexDirection: string;
  overflowX: string;
  hasHorizontalOverflow: boolean;
  scrollWidth: number;
  clientWidth: number;
  panels: PanelRect[];
  rowsComponents: number;
  cardsComponents: number;
  sectionCount: number;
  mobileTabsVisible: boolean;
  viewportWidth: number;
  viewportHeight: number;
}

const readGeometry = (page: Page): Promise<BoardGeometry> =>
  page.evaluate(() => {
    const host = document.querySelector('board');
    if (!host) throw new Error('board element is missing');
    const hostStyle = getComputedStyle(host);
    const panels = Array.from(document.querySelectorAll('board-panel'));
    const tabs = document.querySelector('.mobile-panel-tabs');
    return {
      isListLayout: host.classList.contains('isListLayout'),
      flexDirection: hostStyle.flexDirection,
      overflowX: hostStyle.overflowX,
      hasHorizontalOverflow: host.scrollWidth > host.clientWidth + 2,
      scrollWidth: host.scrollWidth,
      clientWidth: host.clientWidth,
      panels: panels.map((panel) => {
        const rect = panel.getBoundingClientRect();
        return {
          x: Math.round(rect.x),
          y: Math.round(rect.y),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        };
      }),
      rowsComponents: document.querySelectorAll('board-panel-rows').length,
      cardsComponents: document.querySelectorAll('board-panel-cards').length,
      sectionCount: document.querySelectorAll('collapsible').length,
      mobileTabsVisible: tabs ? getComputedStyle(tabs).display !== 'none' : false,
      viewportWidth: window.innerWidth,
      viewportHeight: window.innerHeight,
    };
  });

/** Opens the Kanban board and clears the tag callout that covers the columns. */
const openBoard = async (page: Page): Promise<void> => {
  await page.goto('/#/boards/KANBAN_DEFAULT');
  const createTag = page.getByRole('button', { name: /Create.*Tag/i });
  if (await createTag.count()) {
    await createTag.first().click();
  }
  await expect(page.locator('board-panel').first()).toBeVisible();
};

const isListLayout = (page: Page): Promise<boolean> =>
  page.evaluate(() => !!document.querySelector('board.isListLayout'));

const setLayout = async (page: Page, layout: 'list' | 'board'): Promise<void> => {
  if ((await isListLayout(page)) === (layout === 'list')) return;

  const titleBarButton = page.locator('button.view-layout-btn');
  if (await titleBarButton.count()) {
    await titleBarButton.first().click();
  } else {
    await page
      .locator('button[aria-label="Другие действия"], button[aria-label="More actions"]')
      .first()
      .click();
    await page
      .locator('.mat-mdc-menu-item')
      .filter({ hasText: /Показать как|Show as/i })
      .first()
      .click();
  }

  await page.waitForFunction(
    (wantList) => !!document.querySelector('board.isListLayout') === wantList,
    layout === 'list',
  );
  await page.waitForTimeout(500);
};

/** Every column of a list must sit under the previous one on the same x. */
const expectStacked = (geometry: BoardGeometry): void => {
  expect(geometry.flexDirection).toBe('column');
  expect(geometry.panels.length).toBeGreaterThan(1);

  const xs = new Set(geometry.panels.map((panel) => panel.x));
  expect(xs.size, 'all sections share one x when stacked').toBe(1);

  for (let i = 1; i < geometry.panels.length; i++) {
    expect(
      geometry.panels[i].y,
      `section ${i} sits below section ${i - 1}`,
    ).toBeGreaterThanOrEqual(geometry.panels[i - 1].y + geometry.panels[i - 1].height);
  }
};

/** Every column of a board must sit in one row and scroll sideways if needed. */
const expectInRow = (geometry: BoardGeometry): void => {
  expect(geometry.flexDirection).toBe('row');

  const ys = new Set(geometry.panels.map((panel) => panel.y));
  expect(ys.size, 'all columns share one y when in a row').toBe(1);
};

test.describe('Board layout contract', () => {
  for (const viewport of VIEWPORTS) {
    test(`list layout stacks its sections at ${viewport.name}`, async ({ page }) => {
      await openBoard(page);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(800);
      await setLayout(page, 'list');
      await page.waitForTimeout(800);

      const geometry = await readGeometry(page);

      expect(geometry.isListLayout).toBe(true);
      expect(geometry.rowsComponents, 'list renders rows, not cards').toBe(
        geometry.panels.length,
      );
      expect(geometry.cardsComponents).toBe(0);
      expectStacked(geometry);
      expect(
        geometry.hasHorizontalOverflow,
        'a stacked list must not scroll sideways',
      ).toBe(false);
    });

    test(`board layout keeps its columns in one row at ${viewport.name}`, async ({
      page,
    }) => {
      await openBoard(page);
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.waitForTimeout(800);
      await setLayout(page, 'board');
      await page.waitForTimeout(800);

      const geometry = await readGeometry(page);

      expect(geometry.isListLayout).toBe(false);
      expect(geometry.cardsComponents).toBe(geometry.panels.length);
      expect(geometry.rowsComponents).toBe(0);
      expectInRow(geometry);
    });
  }

  test('a stacked list scrolls down to its last section on a phone', async ({
    page,
  }) => {
    await openBoard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(800);
    await setLayout(page, 'list');
    await page.waitForTimeout(800);

    expectStacked(await readGeometry(page));

    const reachable = await page.evaluate(async () => {
      const host = document.querySelector('board') as HTMLElement | null;
      if (!host) return null;
      host.scrollTop = host.scrollHeight;
      await new Promise((resolve) => setTimeout(resolve, 400));
      const panels = Array.from(document.querySelectorAll('board-panel'));
      const last = panels[panels.length - 1]?.getBoundingClientRect();
      return {
        canScroll: host.scrollHeight > host.clientHeight + 2,
        lastPanelInViewport: last
          ? last.bottom <= window.innerHeight + 4 && last.top >= -4
          : false,
      };
    });

    expect(reachable).not.toBeNull();
    expect(reachable!.canScroll, 'the list is taller than the screen').toBe(true);
    expect(
      reachable!.lastPanelInViewport,
      'the last section can be scrolled into view',
    ).toBe(true);
  });

  test('a tabbed board keeps its only column on screen on a phone', async ({
    page,
  }) => {
    await openBoard(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(800);
    await setLayout(page, 'board');
    await page.waitForTimeout(800);

    const geometry = await readGeometry(page);

    expect(geometry.mobileTabsVisible, 'phones show the tab bar').toBe(true);
    expect(geometry.panels.length, 'phones show one column at a time').toBe(1);
    expect(
      geometry.hasHorizontalOverflow,
      'the tab bar and the column must not sit in one row',
    ).toBe(false);

    const [column] = geometry.panels;
    expect(column.x, 'the column starts inside the viewport').toBeGreaterThanOrEqual(0);
    expect(
      column.x + column.width,
      'the column ends inside the viewport',
    ).toBeLessThanOrEqual(geometry.scrollWidth + 2);
  });
});
