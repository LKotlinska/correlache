import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Diary } from './diary';
import { HistorySummary } from '../../models/user.model';
import { dayKey, monthStart } from '../../utils/date';

describe('Diary', () => {
  let component: Diary;
  let fixture: ComponentFixture<Diary>;
  let http: HttpTestingController;

  const none = { count: 0, firstStartedAt: null };
  const nothingLogged: HistorySummary = { headaches: none, workouts: none, intakes: none };

  beforeEach(async () => {
    // jsdom has no layout, so no scrolling
    Element.prototype.scrollIntoView ??= () => {};
    await TestBed.configureTestingModule({
      imports: [Diary],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Diary);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  const isEntryRequest = (req: HttpRequest<unknown>) => !req.url.endsWith('/history');

  /** Answers the open requests: `history` for the summary, and `entries` by URL for the month's lists. */
  async function respond(history: HistorySummary | null, entries: Record<string, unknown[]> = {}) {
    for (const req of http.match(() => true)) {
      if (req.request.url.endsWith('/history')) req.flush(history);
      else req.flush(entries[req.request.url] ?? []);
    }
    await fixture.whenStable();
  }

  /** A headache on `day` of the month shown, at 09:00. */
  function headacheOn(day: number, id = `h${day}`) {
    const month = component.month();
    const startedAt = new Date(month.getFullYear(), month.getMonth(), day, 9).toISOString();
    return { id, painLevel: 5, startedAt, endedAt: null, locations: [] };
  }

  function intakeOn(day: number, id = `m${day}`) {
    const month = component.month();
    const takenAt = new Date(month.getFullYear(), month.getMonth(), day, 8).toISOString();
    return { id, takenAt, effect: null, medication: { name: 'Ibuprofen' }, dose: null };
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('loads the current month', async () => {
    const requests = http.match(isEntryRequest);
    expect(requests.map((r) => r.request.url).sort()).toEqual(['/api/headaches', '/api/medication-intakes', '/api/workout']);
    for (const req of requests) {
      expect(req.request.params.get('from')).toBe(monthStart(0).toISOString());
      expect(req.request.params.get('to')).toBe(monthStart(-1).toISOString());
      req.flush([]);
    }
    await respond(nothingLogged);
  });

  it('loads the previous month when going back', async () => {
    await respond(nothingLogged);

    component.goToMonth(-1);
    TestBed.tick();

    const requests = http.match(isEntryRequest);
    expect(requests.length).toBe(3);
    expect(requests[0].request.params.get('from')).toBe(monthStart(1).toISOString());
    expect(component.selected()).toBe(dayKey(monthStart(1)));
    for (const req of requests) req.flush([]);
    await fixture.whenStable();
  });

  it('offers the previous month only when something was logged before this one', async () => {
    await respond({ headaches: none, workouts: none, intakes: { count: 1, firstStartedAt: '2020-01-01T08:00:00Z' } });
    expect(component.canGoPrev()).toBe(true);
    expect(component.canGoNext()).toBe(false);
  });

  it('offers no previous month when everything is in this one', async () => {
    await respond({ headaches: { count: 1, firstStartedAt: new Date().toISOString() }, workouts: none, intakes: none });
    expect(component.canGoPrev()).toBe(false);
  });

  describe('with entries', () => {
    beforeEach(async () => {
    // jsdom has no layout, so no scrolling
    Element.prototype.scrollIntoView ??= () => {};
      // Go to last month so every day in it is in the past
      await respond(nothingLogged);
      component.goToMonth(-1);
      TestBed.tick();
      await respond(null, {
        '/api/headaches': [headacheOn(5), headacheOn(20)],
        '/api/medication-intakes': [intakeOn(20)],
      });
    });

    it('groups the month by day, newest first', () => {
      expect(component.days().map((d) => d.dayNumber)).toEqual([20, 5]);
      expect(component.days()[0].entries.map((e) => e.kind)).toEqual(['headache', 'medication']);
    });

    it('marks the kinds logged on each day', () => {
      const [day20, day5] = component.days();
      expect([...component.marks().get(day20.key)!].sort()).toEqual(['headache', 'medication']);
      expect([...component.marks().get(day5.key)!]).toEqual(['headache']);
    });

    it('scrolls to the tapped day, else the nearest earlier one, else the oldest', () => {
      const [day20, day5] = component.days().map((d) => d.key);
      const key = (day: number) => `${day20.slice(0, 8)}${String(day).padStart(2, '0')}`;

      expect(component.scrollTarget(day20)).toBe(day20);
      expect(component.scrollTarget(key(12))).toBe(day5);
      expect(component.scrollTarget(key(25))).toBe(day20);
      expect(component.scrollTarget(key(2))).toBe(day5);
    });
  });
});
