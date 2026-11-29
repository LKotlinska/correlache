import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { Observable, shareReplay } from 'rxjs';
import { CreateWorkoutPayload, Exercise, Workout, WorkoutDetail } from '../models/workout.model';
import { dateRangeParams } from '../utils/date';
import { EntryChanges } from './entry-changes';

@Service()
export class WorkoutService {
    private http = inject(HttpClient);
    private entryChanges = inject(EntryChanges);

    /**
     * Fetched on first use, then shared by every caller for the rest of the session, as the library is the same
     * for everyone and rarely changes. shareReplay resets after an error, so a failed load is retried next time.
     */
    private readonly exercises$ = this.http.get<Exercise[]>('/api/workout/exercises').pipe(shareReplay(1));

    getExercises(): Observable<Exercise[]> {
        return this.exercises$;
    }

    create(payload: CreateWorkoutPayload) {
        return this.entryChanges.notifyAfter(this.http.post<Workout>('/api/workout', payload));
    }

    update(id: string, payload: CreateWorkoutPayload) {
        return this.entryChanges.notifyAfter(this.http.put<Workout>(`/api/workout/${id}`, payload));
    }

    delete(id: string) {
        return this.entryChanges.notifyAfter(this.http.delete<void>(`/api/workout/${id}`));
    }

    /** Workouts newest first, optionally only those started from `from` (inclusive) until `to` (exclusive). */
    getWorkouts(range: { from?: Date; to?: Date } = {}): Observable<Workout[]> {
        return this.http.get<Workout[]>('/api/workout', { params: dateRangeParams(range) });
    }

    getWorkoutById(id: string): Observable<WorkoutDetail> {
        return this.http.get<WorkoutDetail>(`/api/workout/${id}`)
    }
}
