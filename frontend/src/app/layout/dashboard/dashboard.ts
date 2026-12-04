import { Component, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatTabsModule } from '@angular/material/tabs';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {MatMenuModule} from '@angular/material/menu';
import {MatButtonModule} from '@angular/material/button';
import { InsightsData } from '../../features/insights/insights-data';

const items = [
  { label: 'Diary', icon: 'note_alt', path: 'diary' },
  { label: 'Insights', icon: 'analytics', path: 'insights' },
  { label: 'Settings', icon: 'settings', path: 'settings' },
] as const;

@Component({
  imports: [MatMenuModule, MatButtonModule, MatIconModule, RouterOutlet, RouterLink, RouterLinkActive, MatTabsModule],
  // Here rather than on the insights page, so its loaded data survives switching tabs. Created on first use only.
  providers: [InsightsData],
  selector: 'app-dashboard',
  styleUrl: './dashboard.scss',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly items = items;
  protected readonly open = signal(false);
}
