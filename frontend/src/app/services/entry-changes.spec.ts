import { TestBed } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { EntryChanges } from './entry-changes';

describe('EntryChanges', () => {
  let changes: EntryChanges;

  beforeEach(() => {
    changes = TestBed.inject(EntryChanges);
  });

  it('reports a change once the request succeeds', () => {
    const response = new Subject<void>();
    changes.notifyAfter(response).subscribe();
    expect(changes.version()).toBe(0);

    response.next();
    response.complete();

    expect(changes.version()).toBe(1);
  });

  it('passes the response through', () => {
    const received = vi.fn();
    changes.notifyAfter(of({ id: 'h-1' })).subscribe(received);

    expect(received).toHaveBeenCalledWith({ id: 'h-1' });
  });

  it('reports nothing when the request fails', () => {
    changes.notifyAfter(throwError(() => new Error('400'))).subscribe({ error: () => undefined });

    expect(changes.version()).toBe(0);
  });

  it('reports nothing until someone subscribes, as the request is not sent before', () => {
    changes.notifyAfter(of(null));

    expect(changes.version()).toBe(0);
  });
});
