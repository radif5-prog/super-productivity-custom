import { getHeaderDueLabel } from './get-header-due-label';
import { DateTimeLocales } from '../../../core/locale.constants';
import { formatMonthDay } from '../../../util/format-month-day.util';
import { dateStrToUtcDate } from '../../../util/date-str-to-utc-date';

describe('getHeaderDueLabel', () => {
  const base = {
    dueDay: null as string | null,
    dueWithTime: null as number | null,
    overdueDays: 0,
    isPlannedForTodayDay: false,
    locale: DateTimeLocales.en,
    todayLabel: 'Today',
    daySuffix: 'd',
  };

  it('is empty without a date', () => {
    expect(getHeaderDueLabel({ ...base })).toBe('');
  });

  it('appends the "Today" tail for a task planned today', () => {
    expect(
      getHeaderDueLabel({
        ...base,
        dueDay: '2026-05-26',
        isPlannedForTodayDay: true,
      }),
    ).toBe('5/26, Today');
  });

  it('counts overdue days with the locale day suffix', () => {
    expect(getHeaderDueLabel({ ...base, dueDay: '2026-05-26', overdueDays: 2 })).toBe(
      '5/26, 2d',
    );
  });

  it('prefers the overdue tail over the today tail', () => {
    expect(
      getHeaderDueLabel({
        ...base,
        dueDay: '2026-05-26',
        overdueDays: 1,
        isPlannedForTodayDay: true,
      }),
    ).toBe('5/26, 1d');
  });

  it('formats a timed due date on its own calendar day', () => {
    const dueWithTime = new Date(2026, 4, 26, 14, 0).getTime();
    expect(getHeaderDueLabel({ ...base, dueWithTime })).toBe('May 26');
  });

  it('formats the due day through the locale month/day formatter', () => {
    const day = '2026-01-05';
    expect(getHeaderDueLabel({ ...base, dueDay: day })).toBe(
      formatMonthDay(dateStrToUtcDate(day), DateTimeLocales.en),
    );
  });

  it('keeps the day part for a German locale with its own padding', () => {
    const day = '2026-01-05';
    expect(getHeaderDueLabel({ ...base, dueDay: day, locale: DateTimeLocales.de })).toBe(
      formatMonthDay(dateStrToUtcDate(day), DateTimeLocales.de),
    );
  });
});
