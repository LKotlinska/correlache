import { Component, computed, input } from '@angular/core';
import { MatListItem } from '@angular/material/list';
import { MatIcon } from '@angular/material/icon';
import { RouterLink } from '@angular/router';

type Tone = 'activity' | 'headache' | 'medication';

const ICONS: Record<Tone, string> = {
  headache: 'bolt',
  activity: 'cardio_load',
  medication: 'medication',
};

@Component({
  imports: [MatListItem, MatIcon, RouterLink],
  selector: 'app-list-item',
  styleUrl: './list-item.scss',
  templateUrl: './list-item.html',
})
export class ListItem {
  link = input.required<string | unknown[]>();
  title = input.required<string>();
  tone = input.required<Tone>();
  /** Shown on the right, such as "14:05" or "14:05 – 15:30". */
  time = input<string>('');
  line = input<string>('');
  details = input<string[]>([]);

  icon = computed(() => ICONS[this.tone()]);
}
