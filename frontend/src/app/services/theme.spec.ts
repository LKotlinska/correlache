import { TestBed } from '@angular/core/testing';
import { Theme, THEME_STORAGE_KEY } from './theme';

describe('Theme', () => {
  let systemDark: boolean;

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.style.colorScheme = '';
    systemDark = false;
    window.matchMedia = ((query: string) => ({
      matches: systemDark,
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });

  function create() {
    const theme = TestBed.inject(Theme);
    TestBed.tick();
    return theme;
  }

  it('follows the system setting when nothing is saved', () => {
    systemDark = true;
    const theme = create();
    expect(theme.scheme()).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('prefers a saved choice over the system setting', () => {
    systemDark = true;
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(create().scheme()).toBe('light');
  });

  it('toggles, applies and remembers the choice', () => {
    const theme = create();
    theme.toggle();
    TestBed.tick();
    expect(theme.isDark()).toBe(true);
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
