import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { EntryChanges } from '../../services/entry-changes';
import { InsightsData } from './insights-data';
import { RANGES } from './period';

describe('InsightsData', () => {
  let data: InsightsData;
  let http: HttpTestingController;

  const headacheRequests = () => http.match(req => req.url === '/api/headaches');

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [InsightsData, provideHttpClient(), provideHttpClientTesting()] });
    data = TestBed.inject(InsightsData);
    http = TestBed.inject(HttpTestingController);
  });

  /** Registers a chart needing headaches from 1 January, as a chart's constructor would. */
  function showHeadacheChart() {
    TestBed.runInInjectionContext(() => data.since('headaches', signal(new Date('2026-01-01'))));
    TestBed.tick();
  }

  it('loads headaches once a chart needs them', () => {
    TestBed.tick();
    expect(headacheRequests()).toHaveLength(0);

    showHeadacheChart();

    expect(headacheRequests()).toHaveLength(1);
  });

  it('loads headaches and the history again when entries change', () => {
    showHeadacheChart();
    headacheRequests().forEach(req => req.flush([]));
    http.match('/api/user/me/history').forEach(req => req.flush({}));

    TestBed.inject(EntryChanges).notifyAfter(of(null)).subscribe();
    TestBed.tick();

    expect(headacheRequests()).toHaveLength(1);
    expect(http.match('/api/user/me/history')).toHaveLength(1);
  });

  it('derives the period from the picked range key', () => {
    data.rangeKey.set('4w');

    expect(data.range()).toBe(RANGES.find(r => r.key === '4w')!.period);
  });
});
