import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { firstValueFrom } from 'rxjs';
import { WorkoutService } from './workout.service';
import { Exercise } from '../models/workout.model';

describe('WorkoutService', () => {
  let service: WorkoutService;
  let http: HttpTestingController;

  const library = [{ id: 7, name: 'Bench press' }] as Exercise[];

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(WorkoutService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('getExercises', () => {
    it('fetches the library once and shares it with later callers', async () => {
      const first = firstValueFrom(service.getExercises());
      http.expectOne('/api/workout/exercises').flush(library);
      await expect(first).resolves.toEqual(library);

      // Served from the cache: no second request
      await expect(firstValueFrom(service.getExercises())).resolves.toEqual(library);
    });

    it('fetches again after a failed load instead of keeping the error', async () => {
      const failed = firstValueFrom(service.getExercises());
      http.expectOne('/api/workout/exercises').flush('down', { status: 503, statusText: 'Service Unavailable' });
      await expect(failed).rejects.toBeTruthy();

      const retried = firstValueFrom(service.getExercises());
      http.expectOne('/api/workout/exercises').flush(library);
      await expect(retried).resolves.toEqual(library);
    });
  });
});
