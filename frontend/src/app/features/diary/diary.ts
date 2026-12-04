import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  Injector,
  signal,
  viewChild,
} from '@angular/core';
import { HeadacheService } from '../../services/headache.service';
import { rxResource } from '@angular/core/rxjs-interop';
import { ListItem } from '../../components/list-item/list-item';
import { WorkoutService } from '../../services/workout.service';
import { Workout } from '../../models/workout.model';
import { Headache } from '../../models/headache.model';
import { MedicationIntake } from '../../models/medication.model';
import { MedicationService } from '../../services/medication.service';
import { UserService } from '../../services/user.service';
import { HistorySummary } from '../../models/user.model';
import { INTAKE_EFFECT_LABELS, intakeLabel } from '../../utils/medication';
import { forkJoin, map } from 'rxjs';
import { formatDuration } from '../../utils/duration';
import { dayKey, formatTime, monthLabel, monthStart, weekdayShort } from '../../utils/date';
import { ProgressSpinner } from '../../components/progress-spinner/progress-spinner';
import { ErrorMessage } from '../../components/error-message/error-message';
import { DiaryCalendar, EntryKind } from './diary-calendar/diary-calendar';

/** How long after tapping a day the scroll position is left to the smooth scroll instead of moving the selection. */
const SCROLL_LOCK_MS = 700;

/** Whether any headache, workout or dose was logged before `date`. */
function hasEntriesBefore({ headaches, workouts, intakes }: HistorySummary, date: Date): boolean {
  return [headaches, workouts, intakes].some(
    ({ firstStartedAt }) => firstStartedAt !== null && new Date(firstStartedAt) < date,
  );
}

interface DiaryMonth {
  month: Date;
  headaches: Headache[];
  workouts: Workout[];
  intakes: MedicationIntake[];
}

interface DiaryEntry {
  kind: EntryKind;
  id: string;
  title: string;
  /** Shown on the right: "14:05" or "14:05 – 15:30". */
  time: string;
  line: string;
  details: string[];
  link: string[];
  startedAt: Date;
}

export interface DiaryDay {
  key: string;
  /** "THU". */
  weekday: string;
  dayNumber: number;
  isToday: boolean;
  entries: DiaryEntry[];
}

@Component({
  imports: [ErrorMessage, ListItem, ProgressSpinner, DiaryCalendar],
  selector: 'app-diary',
  styleUrl: './diary.scss',
  templateUrl: './diary.html',
})
export class Diary {
  private headacheService = inject(HeadacheService);
  private workoutService = inject(WorkoutService);
  private medicationService = inject(MedicationService);
  private userService = inject(UserService);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private destroyRef = inject(DestroyRef);
  private injector = inject(Injector);

  private calendarBar = viewChild<ElementRef<HTMLElement>>('calendarBar');
  private scrollLockedUntil = 0;

  today = new Date();

  /** First day of the month shown. */
  month = signal(monthStart(0, this.today));
  /** `dayKey` of the day selected in the calendar. */
  selected = signal(dayKey(this.today));
  /** Whether the calendar shows the whole month rather than the selected week. */
  calendarExpanded = signal(false);

  monthTitle = computed(() => monthLabel(this.month()));

  entriesResource = rxResource({
    params: () => ({ month: this.month() }),
    stream: ({ params: { month } }) => {
      const to = new Date(month.getFullYear(), month.getMonth() + 1, 1);
      return forkJoin({
        headaches: this.headacheService.getHeadaches({ from: month, to }),
        workouts: this.workoutService.getWorkouts({ from: month, to }),
        intakes: this.medicationService.getIntakes({ from: month, to }),
      }).pipe(map((entries): DiaryMonth => ({ month, ...entries })));
    },
  });

  /** First date of each kind of entry, loaded once: it tells whether anything is older than the month shown. */
  private history = rxResource({ stream: () => this.userService.historySummary() });

  /** Entries of the month shown; undefined while it loads or when it failed. */
  private loaded = computed(() => {
    if (!this.entriesResource.hasValue()) return undefined;
    const value = this.entriesResource.value();
    return value.month === this.month() ? value : undefined;
  });

  isLoading = computed(() => this.entriesResource.isLoading());
  hasError = computed(() => !!this.entriesResource.error());
  isEmpty = computed(() => !!this.loaded() && this.days().length === 0);

  canGoPrev = computed(() => this.history.hasValue() && hasEntriesBefore(this.history.value(), this.month()));
  canGoNext = computed(() => this.month() < monthStart(0, this.today));

  /** Days of the month with entries, newest first. */
  days = computed<DiaryDay[]>(() => {
    const entries = [...this.headacheEntries(), ...this.workoutEntries(), ...this.intakeEntries()]
      .sort((a, b) => b.startedAt.getTime() - a.startedAt.getTime());
    return this.groupByDay(entries);
  });

  /** Kinds logged on each day, for the calendar. */
  marks = computed(() => new Map(this.days().map((day) => [day.key, new Set(day.entries.map((e) => e.kind))])));

  constructor() {
    afterNextRender(() => this.watchLayout());
  }

  goToMonth(delta: number) {
    const current = this.month();
    const month = new Date(current.getFullYear(), current.getMonth() + delta, 1);
    this.month.set(month);
    this.selected.set(dayKey(month.getTime() === monthStart(0, this.today).getTime() ? this.today : month));
    this.host.nativeElement.scrollIntoView({ block: 'start' });
  }

  selectDay(date: Date) {
    const key = dayKey(date);
    this.selected.set(key);
    const target = this.scrollTarget(key);
    if (!target) return;
    this.scrollLockedUntil = Date.now() + SCROLL_LOCK_MS;
    this.dayElement(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /** Expands or collapses the calendar, keeping the selected day at the top of the list as the calendar changes height. */
  toggleCalendar(expanded: boolean) {
    this.calendarExpanded.set(expanded);
    afterNextRender(
      () => {
        const target = this.scrollTarget(this.selected());
        const bar = this.calendarBar()?.nativeElement;
        if (!target || !bar) return;
        // Set now rather than waiting for the ResizeObserver, so the scroll lands under the new height
        this.host.nativeElement.style.setProperty('--calendar-height', `${bar.offsetHeight}px`);
        this.scrollLockedUntil = Date.now() + SCROLL_LOCK_MS;
        this.dayElement(target)?.scrollIntoView({ block: 'start' });
      },
      { injector: this.injector },
    );
  }

  /** The day the list scrolls to for `key`: that day, else the nearest earlier day with entries, else the month's oldest one. */
  scrollTarget(key: string): string | undefined {
    const keys = this.days().map((day) => day.key);
    return keys.find((k) => k <= key) ?? keys.at(-1);
  }

  retry() {
    this.entriesResource.reload();
  }

  private dayElement(key: string): HTMLElement | null {
    return this.host.nativeElement.querySelector(`[data-day="${key}"]`);
  }

  /** Keeps `--calendar-height` in step with the sticky calendar, and the selection in step with the scroll position. */
  private watchLayout() {
    const host = this.host.nativeElement;
    const resize = new ResizeObserver(() => {
      const bar = this.calendarBar()?.nativeElement;
      if (bar) host.style.setProperty('--calendar-height', `${bar.offsetHeight}px`);
    });
    const bar = this.calendarBar()?.nativeElement;
    if (bar) resize.observe(bar);

    // Scroll events don't bubble, so listen in the capture phase to hear the page's scroll container
    const onScroll = () => this.syncSelectionToScroll();
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });

    this.destroyRef.onDestroy(() => {
      resize.disconnect();
      document.removeEventListener('scroll', onScroll, { capture: true });
    });
  }

  /** Selects the day at the top of the list, just under the calendar. */
  private syncSelectionToScroll() {
    if (Date.now() < this.scrollLockedUntil) return;
    const bar = this.calendarBar()?.nativeElement;
    if (!bar) return;
    const top = bar.getBoundingClientRect().bottom + 12;
    let current: string | null = null;
    for (const section of this.host.nativeElement.querySelectorAll<HTMLElement>('[data-day]')) {
      if (section.getBoundingClientRect().top <= top) current = section.dataset['day'] ?? null;
      else break;
    }
    if (current && current !== this.selected()) this.selected.set(current);
  }

  private headacheEntries = computed<DiaryEntry[]>(() =>
    (this.loaded()?.headaches ?? []).map((headache) => ({
      kind: 'headache',
      id: headache.id,
      title: `Headache - ${headache.painLevel}/10`,
      time: this.timeRange(headache.startedAt, headache.endedAt),
      line: '',
      details: [(headache.locations ?? []).map((l) => l.name).join(', ')].filter(Boolean),
      link: ['/user/headache', headache.id],
      startedAt: new Date(headache.startedAt),
    })),
  );

  private workoutEntries = computed<DiaryEntry[]>(() =>
    (this.loaded()?.workouts ?? []).map((workout) => ({
      kind: 'activity',
      id: workout.id,
      title: workout.title,
      time: formatTime(new Date(workout.startedAt)),
      line: formatDuration(workout.durationSeconds),
      details: [this.workoutDetail(workout)].filter(Boolean),
      link: ['/user/workout', workout.id],
      startedAt: new Date(workout.startedAt),
    })),
  );

  private intakeEntries = computed<DiaryEntry[]>(() =>
    (this.loaded()?.intakes ?? []).map((intake) => ({
      kind: 'medication',
      id: intake.id,
      title: intakeLabel(intake),
      time: formatTime(new Date(intake.takenAt)),
      line: '',
      details: [intake.effect ? INTAKE_EFFECT_LABELS[intake.effect] : ''].filter(Boolean),
      link: ['/user/medication', intake.id],
      startedAt: new Date(intake.takenAt),
    })),
  );

  private groupByDay(entries: DiaryEntry[]): DiaryDay[] {
    const todayKey = dayKey(this.today);
    const days = new Map<string, DiaryDay>();
    for (const entry of entries) {
      const key = dayKey(entry.startedAt);
      if (!days.has(key)) {
        days.set(key, {
          key,
          weekday: weekdayShort(entry.startedAt),
          dayNumber: entry.startedAt.getDate(),
          isToday: key === todayKey,
          entries: [],
        });
      }
      days.get(key)!.entries.push(entry);
    }
    return [...days.values()];
  }

  /** "14:05" or, when it has ended, "14:05 – 15:30". */
  private timeRange(startedAt: string, endedAt: string | null): string {
    const start = formatTime(new Date(startedAt));
    return endedAt ? `${start} – ${formatTime(new Date(endedAt))}` : start;
  }

  private workoutDetail(workout: Workout): string {
    const exercises = workout.exercises.length;
    const sets = workout.exercises.reduce((sum, e) => sum + e.sets.length, 0);
    return [
      exercises && `${exercises} ${exercises === 1 ? 'exercise' : 'exercises'}`,
      sets && `${sets} ${sets === 1 ? 'set' : 'sets'}`,
    ].filter(Boolean).join(' · ');
  }
}
