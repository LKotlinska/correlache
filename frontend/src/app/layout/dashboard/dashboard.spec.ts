import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Dashboard } from './dashboard';

@Component({ template: '' })
class Stub {}

describe('Dashboard', () => {
  let harness: RouterTestingHarness;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'user',
            component: Dashboard,
            children: [
              { path: 'diary', component: Stub },
              { path: 'insights', component: Stub },
              { path: 'settings', component: Stub },
            ],
          },
        ]),
      ],
    }).compileComponents();
    harness = await RouterTestingHarness.create();
  });

  it('should create', async () => {
    const dashboard = await harness.navigateByUrl('/user/diary', Dashboard);
    expect(dashboard).toBeTruthy();
  });

  it('renders a nav tab for every page', async () => {
    await harness.navigateByUrl('/user/diary', Dashboard);
    const tabs = harness.routeNativeElement!.querySelectorAll('nav a');
    expect(Array.from(tabs).map((t) => t.querySelector('.label')?.textContent?.trim())).toEqual([
      'Diary',
      'Insights',
      'Settings',
    ]);
  });

  it('has no page-title header: the nav already names the page', async () => {
    await harness.navigateByUrl('/user/diary', Dashboard);
    expect(harness.routeNativeElement!.querySelector('header')).toBeNull();
  });
});
