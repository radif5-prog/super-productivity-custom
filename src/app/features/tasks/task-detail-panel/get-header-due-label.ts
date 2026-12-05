import { formatMonthDay } from '../../../util/format-month-day.util';
import { dateStrToUtcDate } from '../../../util/date-str-to-utc-date';
import { DateTimeLocale } from '../../../core/locale.constants';

interface HeaderDueLabelOpts {
  dueDay: string | null;
  dueWithTime: number | null;
  overdueDays: number;
  isPlannedForTodayDay: boolean;
  locale: DateTimeLocale;
  /** "сегодня" in the current UI language (T.G.TODAY_TAG_TITLE). */
  todayLabel: string;
  /** Short day suffix in the current UI language (G.D_SHORT, e.g. "d"/"д"). */
  daySuffix: string;
}

/**
 * "5 дек" plus a relative tail, the TickTick phrasing: ", Сегодня" for today
 * and ", 2д" once overdue, so the header says how late a task is instead of
 * only that it is late. Pure so the panel's header chip stays a computed cheap
 * enough to run on every task switch.
 */
export const getHeaderDueLabel = ({
  dueDay,
  dueWithTime,
  overdueDays,
  isPlannedForTodayDay,
  locale,
  todayLabel,
  daySuffix,
}: HeaderDueLabelOpts): string => {
  if (!dueDay && !dueWithTime) {
    return '';
  }
  const dayParts = dueDay
    ? formatMonthDay(dateStrToUtcDate(dueDay), locale)
    : new Date(dueWithTime as number).toLocaleDateString(locale, {
        day: 'numeric',
        month: 'short',
      });
  if (overdueDays > 0) {
    return `${dayParts}, ${overdueDays}${daySuffix}`;
  }
  if (isPlannedForTodayDay) {
    return `${dayParts}, ${todayLabel}`;
  }
  return dayParts;
};
