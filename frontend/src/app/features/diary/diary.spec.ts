import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Diary } from './diary';
import { HistorySummary } from '../../models/user.model';

describe('Diary', () => {
  let component: Diary;
  let fixture: ComponentFixture<Diary>;
  let http: HttpTestingController;

  const none = { count: 0, firstStartedAt: null };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Diary],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Diary);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    TestBed.tick();
  });

  /** Answers the first page's requests: no entries in it, and `history` for everything ever logged. */
  async function loadFirstPage(history: HistorySummary) {
    const requests = http.match(() => true);
    expect(requests.map(r => r.request.url).sort()).toEqual([
      '/api/headaches',
      '/api/medication-intakes',
      '/api/user/me/history',
      '/api/workout',
    ]);
    for (const req of requests) req.flush(req.request.url.endsWith('/history') ? history : []);
    await fixture.whenStable();
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('offers earlier weeks when something was logged before the loaded ones', async () => {
    await loadFirstPage({ headaches: none, workouts: none, intakes: { count: 1, firstStartedAt: '2020-01-01T08:00:00Z' } });

    expect(component.hasEarlier()).toBe(true);
  });

  it('offers no earlier weeks when everything falls within the loaded ones', async () => {
    const today = new Date().toISOString();
    await loadFirstPage({ headaches: { count: 1, firstStartedAt: today }, workouts: none, intakes: none });

    expect(component.hasEarlier()).toBe(false);
  });
});
