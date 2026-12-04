import { Component, computed, input, model, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { addDays, dayKey, monthLabel, startOfWeek } from '../../../utils/date';

export type EntryKind = 'headache' | 'activity' | 'medication';

/** Order of the marks under a day, matching the legend. */
const MARK_ORDER: EntryKind[] = ['headache', 'medication', 'activity'];

const KIND_NAMES: Record<EntryKind, string> = {
  headache: 'headache',
  medication: 'medication',
  activity: 'workout',
};

interface CalendarCell {
  key: string;
  date: Date;
  dayNumber: number;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  isFuture: boolean;
  kinds: EntryKind[];
  ariaLabel: string;
}

@Component({
  imports: [MatButtonModule, MatIcon],
  selector: 'app-diary-calendar',
  styleUrl: './diary-calendar.scss',
  templateUrl: './diary-calendar.html',
})
export class DiaryCalendar {
  /** First day of the month shown. */
  month = input.required<Date>();
  /** Kinds of entry logged on each day, keyed by `dayKey`. */
  marks = input<Map<string, Set<EntryKind>>>(new Map());
  /** `dayKey` of the selected day. */
  selected = input<string | null>(null);
  canGoPrev = input(false);
  canGoNext = input(false);
  today = input(new Date());
  /** Full month when true; otherwise only the week holding the selected day. */
  expanded = model(false);

  monthChange = output<number>();
  daySelected = output<Date>();

  readonly weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  readonly legend: { kind: EntryKind; label: string }[] = [
    { kind: 'headache', label: 'Headache' },
    { kind: 'medication', label: 'Medication' },
    { kind: 'activity', label: 'Workout' },
  ];

  title = computed(() => monthLabel(this.month()));

  /** Whole weeks from the Monday on or before the 1st to the Sunday on or after the last day of the month. */
  cells = computed<CalendarCell[]>(() => {
    const month = this.month();
    const marks = this.marks();
    const selected = this.selected();
    const todayKey = dayKey(this.today());
    const lastDay = new Date(month.getFullYear(), month.getMonth() + 1, 0);
    const end = addDays(startOfWeek(lastDay), 6);

    const cells: CalendarCell[] = [];
    for (let date = startOfWeek(month); date <= end; date = addDays(date, 1)) {
      const key = dayKey(date);
      const kinds = MARK_ORDER.filter((kind) => marks.get(key)?.has(kind));
      cells.push({
        key,
        date,
        dayNumber: date.getDate(),
        inMonth: date.getMonth() === month.getMonth(),
        isToday: key === todayKey,
        isSelected: key === selected,
        isFuture: key > todayKey,
        kinds,
        ariaLabel: this.ariaLabel(date, kinds),
      });
    }
    return cells;
  });

  /** The whole grid, or when collapsed the week of the selected day (else of today, else the first week). */
  visibleCells = computed<CalendarCell[]>(() => {
    const cells = this.cells();
    if (this.expanded()) return cells;
    let index = cells.findIndex((cell) => cell.isSelected);
    if (index < 0) index = cells.findIndex((cell) => cell.isToday);
    const start = Math.max(0, Math.floor(index / 7) * 7);
    return cells.slice(start, start + 7);
  });

  toggle() {
    this.expanded.update((expanded) => !expanded);
  }

  private ariaLabel(date: Date, kinds: EntryKind[]): string {
    const day = date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
    return kinds.length ? `${day}: ${kinds.map((k) => KIND_NAMES[k]).join(', ')}` : day;
  }
}
