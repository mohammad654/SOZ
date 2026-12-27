import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { HouseFigures } from '../core/api/public.models';
import { CountUpComponent } from './count-up';
import { IconComponent, IconName } from './icon';

interface HouseFigure {
  readonly key: keyof HouseFigures;
  readonly icon: IconName;
  readonly label: string;
}

/**
 * What the house holds, in four figures. Every number is counted in the database and none is
 * ever written by hand (Guardrail 11); only the words beside them are ours. One component, so
 * the home page and the about page say the same thing in the same shape.
 */
@Component({
  selector: 'soz-house-figures',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, CountUpComponent, IconComponent],
  host: { class: 'd-block' },
  template: `
    <ul class="d-grid gap-8 grid-sm-2 grid-lg-4">
      @for (line of lines; track line.key) {
        <li class="d-flex flex-column align-items-center text-center">
          <span class="figure-tile" aria-hidden="true">
            <soz-icon [name]="line.icon" [size]="36" />
          </span>
          <span class="figure-count numeric mt-6 d-block font-display">
            <soz-count-up [value]="figures()[line.key]" />
          </span>
          <span class="mt-2 d-block fs-lg opacity-80">{{ line.label | transloco }}</span>
        </li>
      }
    </ul>
  `,
})
export class HouseFiguresComponent {
  readonly figures = input.required<HouseFigures>();

  protected readonly lines: readonly HouseFigure[] = [
    { key: 'books', icon: 'book', label: 'nav.books' },
    { key: 'writers', icon: 'users', label: 'home.authors' },
    { key: 'languages', icon: 'language', label: 'about.languages.title' },
    { key: 'genres', icon: 'grid', label: 'admin.nav.genres' },
  ];
}
