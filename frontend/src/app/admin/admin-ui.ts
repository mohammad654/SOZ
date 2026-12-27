import {
  ChangeDetectionStrategy,
  Component,
  Signal,
  WritableSignal,
  computed,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { IconComponent, IconName } from '../ui/icon';
import { ModalComponent } from '../ui/modal';
import { NumberPipe } from '../core/i18n/i18n.pipes';

/** One tile on the board above a list: how many stand in a state, and the filter on it. */
export interface AdminTile {
  readonly key: string;
  readonly label: string;
  readonly count: number | null;
  readonly icon: IconName;
  /** '', 'primary', 'ok', 'info', 'wait' or 'bad' — the ground the tile reads on. */
  readonly tone: string;
  /** Written out instead of the count, for an amount of money or another ready-made figure. */
  readonly text?: string;
  /** One line under the label, for what the figure is made of. */
  readonly note?: string;
}

/**
 * The top of an admin screen: the name of the list, a refresh beside it, and room for the one
 * action that makes a new record. Every screen opens the same way, as the orders screen does.
 */
@Component({
  selector: 'soz-admin-header',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, IconComponent],
  template: `
    <header class="d-flex flex-wrap align-items-end justify-content-between gap-4">
      <h1>{{ title() }}</h1>
      <span class="d-flex flex-wrap align-items-center gap-2">
        <button type="button" class="btn btn-secondary btn-sm" (click)="refresh.emit()">
          <soz-icon [name]="'return'" [size]="16" />
          {{ 'action.refresh' | transloco }}
        </button>
        <ng-content />
      </span>
    </header>
  `,
})
export class AdminHeaderComponent {
  readonly title = input.required<string>();
  readonly refresh = output<void>();
}

/** How many records stand in each state. A tile is also the filter on that state. */
@Component({
  selector: 'soz-admin-tiles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgTemplateOutlet, IconComponent, NumberPipe],
  template: `
    <ul class="mt-8 d-grid grid-2 gap-3 grid-sm-3 grid-xl-6">
      @for (tile of tiles(); track tile.key) {
        <li>
          @if (filters()) {
            <button
              type="button"
              [class]="statClass(tile.tone)"
              [attr.aria-pressed]="active() === tile.key"
              (click)="picked.emit(tile.key)"
            >
              <ng-container
                [ngTemplateOutlet]="face"
                [ngTemplateOutletContext]="{ $implicit: tile }"
              />
            </button>
          } @else {
            <div [class]="statClass(tile.tone)">
              <ng-container
                [ngTemplateOutlet]="face"
                [ngTemplateOutletContext]="{ $implicit: tile }"
              />
            </div>
          }
        </li>
      }
    </ul>

    <!-- What stands on a tile, written once, whether the tile filters or only reports. -->
    <ng-template #face let-tile>
      <span class="d-flex align-items-start justify-content-between gap-2">
        <span class="numeric fs-2xl fw-semibold">{{ tile.text ?? ((tile.count ?? 0) | num) }}</span>
        <span [class]="statMarkClass(tile.tone)" aria-hidden="true">
          <soz-icon [name]="tile.icon" [size]="32" />
        </span>
      </span>
      <span class="mt-1 d-block text-truncate fs-sm opacity-70">{{ tile.label }}</span>
      @if (tile.note) {
        <span class="d-block text-truncate fs-sm opacity-70">{{ tile.note }}</span>
      }
    </ng-template>
  `,
})
export class AdminTilesComponent {
  readonly tiles = input.required<readonly AdminTile[]>();
  readonly active = input('');
  /** False where the board only reports, such as the finance screens, so no tile is a button. */
  readonly filters = input(true);
  readonly picked = output<string>();

  /** The tile and its sign take the ground of the state they stand for. */
  protected statClass(tone: string): string {
    return tone === '' ? 'stat' : `stat stat-${tone}`;
  }

  protected statMarkClass(tone: string): string {
    return tone === '' ? 'stat-mark' : `stat-mark stat-mark-${tone}`;
  }
}

/** The bar above a table: the name of the table on one side, the filters on the other. */
@Component({
  selector: 'soz-admin-bar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mt-8 d-flex flex-wrap align-items-center justify-content-between gap-3">
      <h2 class="fs-base mb-0">{{ title() }}</h2>
      <!-- Every filter stands together on one side, however many a screen hangs here. -->
      <div class="d-flex flex-wrap align-items-center gap-3">
        <ng-content />
      </div>
    </div>
  `,
})
export class AdminBarComponent {
  readonly title = input.required<string>();
}

/** How many rows one page holds. The shortest is the first. */
@Component({
  selector: 'soz-admin-size',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, NumberPipe],
  template: `
    <label class="d-flex align-items-center gap-2 fs-sm" [for]="fieldId()">
      {{ 'state.perPage' | transloco }}
    </label>
    <select
      [id]="fieldId()"
      name="size"
      class="form-select form-select-sm w-auto"
      [ngModel]="value()"
      (ngModelChange)="value.set(+$event)"
    >
      @for (option of sizes; track option) {
        <option [value]="option">{{ option | num }}</option>
      }
    </select>
  `,
  styles: [':host { display: inline-flex; align-items: center; gap: 0.5rem; }'],
})
export class AdminSizeComponent {
  readonly fieldId = input.required<string>();
  readonly value = model(10);
  protected readonly sizes = [10, 15, 20];
}

/** The search field, with its sign inside it, as the orders screen wears it. */
@Component({
  selector: 'soz-admin-search',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [FormsModule, TranslocoPipe, IconComponent],
  template: `
    <div class="position-relative grow flex-sm-grow-0">
      <label class="visually-hidden" [for]="fieldId()">{{ 'admin.filter.search' | transloco }}</label>
      <soz-icon
        [name]="'search'"
        [size]="16"
        class="pe-none position-absolute start-3 top-50 translate-middle-y opacity-60"
      />
      <input
        [id]="fieldId()"
        name="search"
        class="form-control ps-9 w-sm-80"
        [placeholder]="placeholder()"
        [ngModel]="value()"
        (ngModelChange)="value.set($event)"
      />
    </div>
  `,
  styles: [':host { display: contents; }'],
})
export class AdminSearchComponent {
  readonly fieldId = input.required<string>();
  readonly placeholder = input('');
  readonly value = model('');
}

/**
 * The one question asked before a record is removed: it names the record and says the step
 * cannot be undone. Every screen asks it the same way.
 */
@Component({
  selector: 'soz-admin-confirm',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [TranslocoPipe, ModalComponent],
  template: `
    <soz-modal [title]="title()" [closeLabel]="'action.close' | transloco" (closed)="closed.emit()">
      <p class="mb-2">{{ text() }}</p>
      <p class="mb-0 fs-sm opacity-70">{{ 'admin.delete.permanent' | transloco }}</p>
      <button modalFooter type="button" class="btn btn-secondary btn-sm" (click)="closed.emit()">
        {{ 'action.close' | transloco }}
      </button>
      <button
        modalFooter
        type="button"
        class="btn btn-danger btn-sm"
        [disabled]="busy()"
        (click)="confirmed.emit()"
      >
        {{ confirmLabel() }}
      </button>
    </soz-modal>
  `,
})
export class AdminConfirmComponent {
  readonly title = input.required<string>();
  readonly text = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly busy = input(false);
  readonly confirmed = output<void>();
  readonly closed = output<void>();
}

/** Someone's initials, from the name they gave, and from their address if they gave none. */
export function initialsOf(name: string | null | undefined, email?: string | null): string {
  const parts = (name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = parts.slice(0, 2).map((part) => part[0]);
  if (letters.length > 0) {
    return letters.join('').toUpperCase();
  }
  return ((email ?? '?').slice(0, 1) || '?').toUpperCase();
}

/** One page of a list the browser already holds, as the orders screen pages its own. */
export interface ListPage<T> {
  /** How many rows a page holds. Changing it starts again at the first page. */
  readonly size: Signal<number>;
  /** The page in force, counted from zero. */
  readonly page: Signal<number>;
  /** At least one, however short the list. */
  readonly totalPages: Signal<number>;
  /** The rows of the page in force. */
  readonly items: Signal<readonly T[]>;
  setSize(size: number): void;
  goTo(page: number): void;
  reset(): void;
}

/**
 * Pages a list that is already in the browser. The screens that load their whole list once, so
 * the tiles can count the states, hand their filtered rows to this and read `items` in the table.
 */
export function listPage<T>(rows: () => readonly T[], size = 10): ListPage<T> {
  const held: WritableSignal<number> = signal(size);
  const page: WritableSignal<number> = signal(0);
  const totalPages = computed(() => Math.max(1, Math.ceil(rows().length / held())));
  const items = computed(() => {
    const start = Math.min(page(), totalPages() - 1) * held();
    return rows().slice(start, start + held());
  });
  return {
    size: held,
    page,
    totalPages,
    items,
    setSize: (next: number) => {
      held.set(next);
      page.set(0);
    },
    goTo: (next: number) => page.set(next),
    reset: () => page.set(0),
  };
}
