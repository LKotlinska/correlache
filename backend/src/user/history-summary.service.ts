import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Headache } from '../headaches/entities/headache.entity.js';
import { Workout } from '../exercise-library/entities/workout.entity.js';
import { MedicationIntake } from '../medications/entities/medication-intake.entity.js';

/** How much of one kind of entry a user has logged. */
export interface SourceSummary {
  count: number;
  /** When the earliest entry started (for a dose: was taken), or null when there are none. */
  firstStartedAt: Date | null;
}

export interface HistorySummary {
  headaches: SourceSummary;
  workouts: SourceSummary;
  intakes: SourceSummary;
}

/**
 * Counts and first dates of a user's entries, so the client can tell if there is enough history, or whether there
 * is anything before a date, without loading the entries.
 */
@Injectable()
export class HistorySummaryService {
  constructor(
    @InjectRepository(Headache) private readonly headacheRepo: Repository<Headache>,
    @InjectRepository(Workout) private readonly workoutRepo: Repository<Workout>,
    @InjectRepository(MedicationIntake) private readonly intakeRepo: Repository<MedicationIntake>,
  ) {}

  async summarize(userId: string): Promise<HistorySummary> {
    const [headaches, workouts, intakes] = await Promise.all([
      this.summarizeSource(this.headacheRepo, 'startedAt', userId),
      this.summarizeSource(this.workoutRepo, 'startedAt', userId),
      this.summarizeSource(this.intakeRepo, 'takenAt', userId),
    ]);
    return { headaches, workouts, intakes };
  }

  /** One aggregate query, served by each table's (userId, time) index. */
  private async summarizeSource<T extends { userId: string }>(
    repo: Repository<T>,
    timeColumn: keyof T & string,
    userId: string,
  ): Promise<SourceSummary> {
    const raw = await repo
      .createQueryBuilder('entry')
      .select('COUNT(*)', 'count')
      .addSelect(`MIN(entry.${timeColumn})`, 'first')
      .where('entry.userId = :userId', { userId })
      .getRawOne<{ count: string | number; first: Date | string | null }>();
    // MySQL returns COUNT as a string
    return {
      count: Number(raw?.count ?? 0),
      firstStartedAt: raw?.first ? new Date(raw.first) : null,
    };
  }
}
