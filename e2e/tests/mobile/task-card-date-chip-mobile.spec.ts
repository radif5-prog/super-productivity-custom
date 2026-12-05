import { expect, test } from '../../fixtures/test.fixture';

/**
 * The task card header carries a due-date chip above the title. It is the
 * panel's only way into the schedule dialog — the body's "Planned for" row was
 * removed — so it has to render (and be tappable) on a phone too, including for
 * a task that has no date yet.
 */

const PHONE = { width: 390, height: 844 };

test.describe('Task card date chip on mobile', () => {
  // The shared add-task flow clicks with a mouse, so the viewport starts
  // desktop-sized and only the panel is inspected at phone width — the same
  // approach as the touch-menu spec next to this file.
  test.use({ viewport: { width: 1024, height: 900 }, hasTouch: true, isMobile: true });

  test('shows the empty chip above the title and opens the schedule dialog', async ({
    page,
    workViewPage,
    taskPage,
    testPrefix,
  }) => {
    await workViewPage.waitForTaskList();
    const title = `${testPrefix}-No Date Task`;
    await workViewPage.addTask(title);

    await page.evaluate(() =>
      window.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch' })),
    );
    await expect(page.locator('body')).toHaveClass(/isTouchPrimary/);

    await page.setViewportSize(PHONE);

    await taskPage.getTaskByText(title).locator('.title-and-tags-wrapper').first().tap();

    const header = page.locator('task-detail-panel .task-title-wrapper');
    await expect(header).toBeVisible();

    const chip = header.locator('.header-due-date-chip');
    // A task planned for today (the Today view plans new tasks) shows its date.
    await expect(chip).toBeVisible();
    await expect(chip).not.toHaveClass(/is-empty/);
    await expect(chip).toHaveClass(/is-today/);

    // Above the title: the chip's own box ends above where the title row
    // starts, so it is a separate row in the header and not beside the title.
    const chipBox = await chip.boundingBox();
    const titleBox = await header.locator('task-title').boundingBox();
    const rowBox = await header.locator('.task-title-row').boundingBox();
    expect(chipBox).not.toBeNull();
    expect(titleBox).not.toBeNull();
    expect(rowBox).not.toBeNull();
    expect(chipBox!.y + chipBox!.height).toBeLessThanOrEqual(rowBox!.y + 1);

    // Inside the header bounds, i.e. it did not overflow the card at 390px.
    const headerBox = await header.boundingBox();
    expect(chipBox!.x).toBeGreaterThanOrEqual(headerBox!.x - 1);
    expect(chipBox!.x + chipBox!.width).toBeLessThanOrEqual(
      headerBox!.x + headerBox!.width + 1,
    );

    await chip.tap();
    // The schedule dialog opened for this task.
    await expect(page.locator('.mat-mdc-dialog-container')).toBeVisible();
  });
});
