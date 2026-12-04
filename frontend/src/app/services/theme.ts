import { computed, effect, Injectable, signal } from '@angular/core';

export type ColorScheme = 'light' | 'dark';

/** Must match the key read by the inline script in index.html, which applies the choice before the app loads. */
export const THEME_STORAGE_KEY = 'correlache-theme';

/**
 * Light or dark mode for the whole app. Follows the browser/OS setting until the user picks one,
 * then remembers that choice on this device.
 *
 * Every colour is a CSS light-dark() value, so switching only sets `color-scheme` on <html>.
 */
@Injectable({ providedIn: 'root' })
export class Theme {
  // Missing in some test environments (jsdom); fall back to light
  private readonly query = window.matchMedia?.('(prefers-color-scheme: dark)');
  private readonly systemScheme = signal<ColorScheme>(this.query?.matches ? 'dark' : 'light');
  /** The user's explicit choice, or null to follow the system. */
  private readonly choice = signal<ColorScheme | null>(readStoredChoice());

  readonly scheme = computed<ColorScheme>(() => this.choice() ?? this.systemScheme());
  readonly isDark = computed(() => this.scheme() === 'dark');

  constructor() {
    this.query?.addEventListener('change', (e) => this.systemScheme.set(e.matches ? 'dark' : 'light'));
    effect(() => {
      document.documentElement.style.colorScheme = this.scheme();
    });
  }

  set(scheme: ColorScheme) {
    this.choice.set(scheme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, scheme);
    } catch {
      // Storage blocked (private mode): the choice still applies until the page reloads
    }
  }

  toggle() {
    this.set(this.isDark() ? 'light' : 'dark');
  }
}

function readStoredChoice(): ColorScheme | null {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : null;
  } catch {
    return null;
  }
}
