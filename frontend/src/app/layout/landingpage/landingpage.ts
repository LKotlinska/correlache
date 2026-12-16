import { Component, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIcon } from '@angular/material/icon';
import { ActivatedRoute, NavigationEnd, Router } from '@angular/router';
import { filter, first } from 'rxjs';
import { DialogKey, DialogService } from '../../components/dialog/dialog.service';
import { SIGN_IN_PARAM, SIGN_IN_REQUIRED } from '../../guards/sign-in-redirect';
import { Theme } from '../../services/theme';

/** Example weeks for the "Workouts vs headaches" preview. */
const PREVIEW_WEEKS = ['21 Sep', '28 Sep', '5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov'];
const PREVIEW_WORKOUTS = [4, 6, 3, 2, 3, 2, 3, 1];
const PREVIEW_HEADACHES = [1, 2, 2, 1, 2, 0, 0, 1];
const PREVIEW_MAX = 6;

@Component({
  imports: [MatIcon],
  selector: 'app-landingpage',
  styleUrl: './landingpage.scss',
  templateUrl: './landingpage.html',
  host: { '(document:keydown.escape)': 'menuOpen.set(false)' },
})
export class Landingpage {
  protected theme = inject(Theme);
  private dialogService = inject(DialogService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  /** The mobile menu under the header; hidden by CSS on wide screens. */
  menuOpen = signal(false);

  themeIcon = computed(() => (this.theme.isDark() ? 'light_mode' : 'dark_mode'));
  themeLabel = computed(() =>
    this.theme.isDark() ? 'Switch to light mode' : 'Switch to dark mode',
  );

  readonly personas = [
    {
      quote:
        '“My headaches never feel quite the same from one day to the next. I want to see what each kind has in common.”',
      who: 'Varied headaches',
    },
    {
      quote:
        '“I’ve been training for a while now. Do my headaches show up after certain workouts, or is it all in my head?”',
      who: 'Regular training',
    },
    {
      quote: '“I want a clear record of every headache, so I have something to show my doctor.”',
      who: 'Preparing for a visit',
    },
  ];

  readonly steps = [
    {
      n: '01',
      icon: 'bolt',
      title: 'Log a headache in a few taps',
      text: 'When it started, how bad it was, where it hurt, triggers, symptoms, what helped and any medication you took. Every detail, without the hassle.',
    },
    {
      n: '02',
      title: 'Add your training',
      text: 'Pick from the exercise library and add your sets: weight and reps, time or distance. The muscles each exercise works are tagged for you.',
    },
    {
      n: '03',
      icon: 'calendar_today',
      title: 'Watch your diary grow',
      text: 'Headaches, workouts and medication sit side by side, week by week.',
    },
    {
      n: '04',
      icon: 'monitoring',
      title: 'Find your patterns',
      text: 'See which patterns your headaches resemble, which exercises and muscle groups stand out, and how soon after training they start. Then get a simple idea of what to try leaving out next.',
    },
  ];

  /** Bars of the preview chart, as heights in percent of the plot. */
  readonly chart = PREVIEW_WEEKS.map((label, i) => ({
    label,
    height: (PREVIEW_WORKOUTS[i] / PREVIEW_MAX) * 100,
  }));

  /** Headache line over the bars, in the SVG's 800 × 190 viewBox (one 100-wide slot per week). */
  readonly linePoints = PREVIEW_HEADACHES.map(
    (v, i) => `${(i + 0.5) * 100},${190 - (v / PREVIEW_MAX) * 190}`,
  ).join(' ');

  /** Dots on the headache line, as positions in percent of the plot. */
  readonly dots = PREVIEW_HEADACHES.map((v, i) => ({
    left: ((i + 0.5) / PREVIEW_WEEKS.length) * 100,
    bottom: (v / PREVIEW_MAX) * 100,
  }));

  /** Week under the pointer in the preview chart, if any. */
  hovered = signal<number | null>(null);
  hoverText = computed(() => {
    const i = this.hovered();
    if (i === null) return '';
    const headaches = PREVIEW_HEADACHES[i];
    return `${PREVIEW_WEEKS[i]}: ${PREVIEW_WORKOUTS[i]} workouts, ${headaches} headache${headaches === 1 ? '' : 's'}`;
  });

  readonly chartLabel =
    'Bar and line chart over eight weeks: workouts per week as bars, headaches per week as a line. ' +
    'Headaches are more frequent in the weeks with more workouts.';

  constructor() {
    // An observable, not the snapshot: when authGuard redirects here while the landing page
    // is already showing (e.g. Back after signing out), the router reuses this instance.
    this.route.queryParamMap
      .pipe(
        filter((params) => params.get(SIGN_IN_PARAM) === SIGN_IN_REQUIRED),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.dialogService.open('login', { notice: 'Please sign in to continue.' });
        this.clearSignInFlag();
      });
  }

  /** Closes the menu first (when opened from it), so the dialog takes focus over it. */
  openDialog(key: DialogKey) {
    this.menuOpen.set(false);
    this.dialogService.open(key);
  }

  /** In-page links scroll instead of navigating, so the router doesn't see a "#section" URL. */
  scrollTo(event: Event, section: HTMLElement) {
    event.preventDefault();
    this.menuOpen.set(false);
    section.scrollIntoView({ behavior: 'smooth' });
  }

  /** Drops the flag so a refresh or Back doesn't reopen the dialog. */
  private clearSignInFlag() {
    // Wait for the redirect navigation to finish, so this one doesn't start in the middle of it
    this.router.events.pipe(first((e) => e instanceof NavigationEnd)).subscribe(() =>
      this.router.navigate([], {
        queryParams: { [SIGN_IN_PARAM]: null },
        queryParamsHandling: 'merge',
        replaceUrl: true,
      }),
    );
  }
}
