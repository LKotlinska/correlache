import { Service, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';

/**
 * Tells caches of the user's entries (headaches, workouts, medications and doses) when entries changed, so they
 * load again instead of showing stale data. Caches read `version()` in their resource params; every service method
 * that writes entries wraps its request in `notifyAfter`.
 */
@Service()
export class EntryChanges {
  private readonly count = signal(0);

  /** Goes up by one after each change. */
  readonly version = this.count.asReadonly();

  /** `request`, reporting a change once it succeeds. */
  notifyAfter<T>(request: Observable<T>): Observable<T> {
    return request.pipe(tap({ complete: () => this.count.update(n => n + 1) }));
  }
}
