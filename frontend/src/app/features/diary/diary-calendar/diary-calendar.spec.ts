import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DiaryCalendar, EntryKind } from './diary-calendar';

describe('DiaryCalendar', () => {
  let fixture: ComponentFixture<DiaryCalendar>;
  let component: DiaryCalendar;

  async function render(inputs: {
    month: Date;
    today?: Date;
    marks?: Map<string, Set<EntryKind>>;
    selected?: string;
    canGoPrev?: boolean;
    canGoNext?: boolean;
    expanded?: boolean;
  }) {
    fixture.componentRef.setInput('expanded', inputs.expanded ?? true);
    fixture.componentRef.setInput('month', inputs.month);
    fixture.componentRef.setInput('today', inputs.today ?? new Date(2026, 10, 29));
    if (inputs.marks) fixture.componentRef.setInput('marks', inputs.marks);
    if (inputs.selected) fixture.componentRef.setInput('selected', inputs.selected);
    fixture.componentRef.setInput('canGoPrev', inputs.canGoPrev ?? false);
    fixture.componentRef.setInput('canGoNext', inputs.canGoNext ?? false);
    await fixture.whenStable();
  }

  const cells = () => [...fixture.nativeElement.querySelectorAll('.cell')] as HTMLButtonElement[];
  const dayNumbers = () => cells().map((c) => Number(c.querySelector('.number')!.textContent!.trim()));
  const titleToggle = () => fixture.nativeElement.querySelector('.title button') as HTMLButtonElement;
  const handle = () => fixture.nativeElement.querySelector('.handle') as HTMLButtonElement;
  const cellFor = (day: number) => cells().find((c) => !c.classList.contains('outside') && c.querySelector('.number')!.textContent!.trim() === String(day))!;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [DiaryCalendar] }).compileComponents();
    fixture = TestBed.createComponent(DiaryCalendar);
    component = fixture.componentInstance;
  });

  it('shows whole weeks from Monday to Sunday', async () => {
    await render({ month: new Date(2026, 10, 1) }); // Nov 2026 starts on a Sunday: 6 rows
    expect(cells().length).toBe(42);
    expect(cells()[0].querySelector('.number')!.textContent!.trim()).toBe('26');

    await render({ month: new Date(2026, 1, 1) }); // Feb 2026 starts on a Sunday and has 28 days: 5 rows
    expect(cells().length).toBe(35);
  });

  it('marks each kind logged on a day, in legend order', async () => {
    await render({
      month: new Date(2026, 10, 1),
      marks: new Map([['2026-11-26', new Set<EntryKind>(['activity', 'headache', 'medication'])]]),
    });

    const marks = [...cellFor(26).querySelectorAll('.mark')].map((m) => m.className.replace('mark', '').trim());
    expect(marks).toEqual(['headache', 'medication', 'activity']);
    expect(cellFor(26).getAttribute('aria-label')).toContain('headache, medication, workout');
    expect(cellFor(25).querySelectorAll('.mark').length).toBe(0);
  });

  it('disables days after today', async () => {
    await render({ month: new Date(2026, 10, 1), today: new Date(2026, 10, 20) });
    expect(cellFor(20).disabled).toBe(false);
    expect(cellFor(21).disabled).toBe(true);
  });

  it('emits the tapped day and month changes', async () => {
    await render({ month: new Date(2026, 10, 1), canGoPrev: true, canGoNext: false });
    const days: Date[] = [];
    const moves: number[] = [];
    component.daySelected.subscribe((d) => days.push(d));
    component.monthChange.subscribe((m) => moves.push(m));

    cellFor(12).click();
    const [prev, next] = fixture.nativeElement.querySelectorAll('.nav > button') as NodeListOf<HTMLButtonElement>;
    prev.click();

    expect(days.map((d) => d.getDate())).toEqual([12]);
    expect(moves).toEqual([-1]);
    expect(next.disabled).toBe(true);
  });

  it('highlights the selected day', async () => {
    await render({ month: new Date(2026, 10, 1), selected: '2026-11-12' });
    expect(cellFor(12).classList).toContain('selected');
    expect(cellFor(12).getAttribute('aria-pressed')).toBe('true');
  });

  it('starts collapsed to the week of the selected day', async () => {
    fixture.componentRef.setInput('month', new Date(2026, 10, 1));
    fixture.componentRef.setInput('today', new Date(2026, 10, 29));
    fixture.componentRef.setInput('selected', '2026-11-12');
    await fixture.whenStable();

    expect(dayNumbers()).toEqual([9, 10, 11, 12, 13, 14, 15]);
    expect(fixture.nativeElement.querySelector('.legend')).toBeNull();
  });

  it('follows the selected day to another week while collapsed', async () => {
    await render({ month: new Date(2026, 10, 1), selected: '2026-11-12', expanded: false });
    fixture.componentRef.setInput('selected', '2026-11-18');
    await fixture.whenStable();
    expect(dayNumbers()).toEqual([16, 17, 18, 19, 20, 21, 22]);
  });

  it('shows the week of today when the selected day is not in the grid', async () => {
    await render({ month: new Date(2026, 10, 1), today: new Date(2026, 10, 20), expanded: false });
    expect(dayNumbers()).toEqual([16, 17, 18, 19, 20, 21, 22]);
  });

  it('expands and collapses from the title and the handle', async () => {
    await render({ month: new Date(2026, 10, 1), selected: '2026-11-12', expanded: false });
    const changes: boolean[] = [];
    component.expanded.subscribe((e) => changes.push(e));

    titleToggle().click();
    await fixture.whenStable();
    expect(cells().length).toBe(42);
    expect(titleToggle().getAttribute('aria-expanded')).toBe('true');
    expect(handle().getAttribute('aria-expanded')).toBe('true');
    expect(fixture.nativeElement.querySelector('.legend')).not.toBeNull();

    handle().click();
    await fixture.whenStable();
    expect(cells().length).toBe(7);
    expect(titleToggle().getAttribute('aria-expanded')).toBe('false');
    expect(changes).toEqual([true, false]);
  });
});
