import { expect, test } from '../../fixtures/test.fixture';

/**
 * The task card header carries a due-date chip above the title. It is the
 * panel's only way into the schedule dialog — the body's "Planned for" row was
 * removed — so it has to render (and be tappable) on a phone too, including for
 * a task that has no date yet.
 */

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1024, height: 900 };

test.describe('Task card date chip on mobile', () => {
  // The shared add-task flow clicks with a mouse, so the viewport starts
  // desktop-sized and only the panel is inspected at phone width — the same
  // approach as the touch-menu spec next to this file.
  test.use({ viewport: DESKTOP, hasTouch: true, isMobile: true });

  const openPanelAtPhoneWidth = async (
    page: import('@playwright/test').Page,
    taskPage: { getTaskByText: (t: string) => import('@playwright/test').Locator },
    title: string,
  ): Promise<import('@playwright/test').Locator> => {
    await page.evaluate(() =>
      window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })),
    );
    await expect(page.locator('body')).toHaveClass(/isTouchPrimary/);
    await page.setViewportSize(PHONE);
    await taskPage.getTaskByText(title).locator('.title-and-tags-wrapper').first().tap();
    const header = page.locator('task-detail-panel .task-title-wrapper');
    await expect(header).toBeVisible();
    return header;
  };

  test('shows the date chip above the title and opens the schedule dialog', async ({
    page,
    workViewPage,
    taskPage,
    testPrefix,
  }) => {
    await workViewPage.waitForTaskList();
    const title = `${testPrefix}-Dated Task`;
    await workViewPage.addTask(title);

    const header = await openPanelAtPhoneWidth(page, taskPage, title);
    const chip = header.locator('.header-due-date-chip');
    // The Today view plans a new task for today, so it arrives dated.
    await expect(chip).toBeVisible();
    await expect(chip).toHaveClass(/is-today/);

    // Above the title in two senses: in the DOM the chip's wrapper comes first,
    // and on screen its row ends above where the title row starts.
    const order = await header.evaluate((el) => {
      const kids = Array.from(el.children).map((c) => c.className);
      const chipIdx = kids.findIndex((c) => c.includes('header-due-date'));
      const rowIdx = kids.findIndex((c) => c.includes('task-title-row'));
      return chipIdx >= 0 && rowIdx >= 0 && chipIdx < rowIdx ? 'chip-first' : 'row-first';
    });
    expect(order).toBe('chip-first');

    const chipWrapBox = await header.locator('.header-due-date').boundingBox();
    const rowBox = await header.locator('.task-title-row').boundingBox();
    expect(chipWrapBox).not.toBeNull();
    expect(rowBox).not.toBeNull();
    expect(chipWrapBox!.y + chipWrapBox!.height).toBeLessThanOrEqual(rowBox!.y + 1);

    // Inside the header bounds, i.e. it did not overflow the card at 390px.
    const chipBox = await chip.boundingBox();
    const headerBox = await header.boundingBox();
    expect(chipBox).not.toBeNull();
    expect(chipBox!.x).toBeGreaterThanOrEqual(headerBox!.x - 1);
    expect(chipBox!.x + chipBox!.width).toBeLessThanOrEqual(
      headerBox!.x + headerBox!.width + 1,
    );

    await chip.tap();
    await expect(page.locator('.mat-mdc-dialog-container')).toBeVisible();
  });

  test('offers "Date and reminder" for a task without a date', async ({
    page,
    workViewPage,
    taskPage,
    projectPage,
    testPrefix,
  }) => {
    // A task created in a project has no due date, unlike one in the Today view.
    await workViewPage.waitForTaskList();
    await projectPage.createAndGoToTestProject();
    await workViewPage.waitForTaskList();

    const title = `${testPrefix}-Undated Task`;
    await workViewPage.addTask(title);

    const header = await openPanelAtPhoneWidth(page, taskPage, title);
    const chip = header.locator('.header-due-date-chip');
    await expect(chip).toBeVisible();
    await expect(chip).toHaveClass(/is-empty/);
    // Plus icon, muted style, and the label names what the dialog holds.
    await expect(chip.locator('mat-icon')).toHaveText('add');
    await expect(chip).toContainText(/(Date and reminder|Дата и напоминание)/);

    await chip.tap();
    await expect(page.locator('.mat-mdc-dialog-container')).toBeVisible();
  });
});
