import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * The small set of line drawings the site uses, drawn here as plain paths so no icon font and no
 * icon library is loaded. One stroke weight, one grid of 24, in the colour of the text around it.
 * An icon is never the only carrier of meaning: every one of them sits next to a word or carries
 * a label of its own (§7).
 */
export type IconName =
  | 'search'
  | 'heart'
  | 'heart-filled'
  | 'bag'
  | 'user'
  | 'menu'
  | 'close'
  | 'grid'
  | 'list'
  | 'filter'
  | 'play'
  | 'pause'
  | 'truck'
  | 'card'
  | 'quill'
  | 'return'
  | 'arrow';

const PATHS: Readonly<Record<IconName, string>> = {
  search: 'M10.5 3.75a6.75 6.75 0 1 0 0 13.5 6.75 6.75 0 0 0 0-13.5Zm5 11.5 4.75 4.75',
  heart: 'M12 20.25S3.75 15.5 3.75 9.75a4.25 4.25 0 0 1 8.25-1.45 4.25 4.25 0 0 1 8.25 1.45c0 5.75-8.25 10.5-8.25 10.5Z',
  'heart-filled':
    'M12 20.25S3.75 15.5 3.75 9.75a4.25 4.25 0 0 1 8.25-1.45 4.25 4.25 0 0 1 8.25 1.45c0 5.75-8.25 10.5-8.25 10.5Z',
  bag: 'M5.25 7.5h13.5l-1 12.75H6.25L5.25 7.5Zm3.5 0V6a3.25 3.25 0 0 1 6.5 0v1.5',
  user: 'M12 11.75a3.75 3.75 0 1 0 0-7.5 3.75 3.75 0 0 0 0 7.5Zm-7 8.5a7 7 0 0 1 14 0',
  menu: 'M3.75 6.75h16.5m-16.5 5.5h16.5m-16.5 5.5h16.5',
  close: 'M5.5 5.5l13 13m0-13l-13 13',
  grid: 'M4 4h7v7H4V4Zm9 0h7v7h-7V4ZM4 13h7v7H4v-7Zm9 0h7v7h-7v-7Z',
  list: 'M4 6h16M4 12h16M4 18h16',
  filter: 'M3.75 5.75h16.5l-6.5 7.5v5.25l-3.5 1.75V13.25l-6.5-7.5Z',
  play: 'M8 5.5l10 6.5-10 6.5v-13Z',
  pause: 'M9 5.5v13m6-13v13',
  truck: 'M2.75 6.75h10.5v10.5H2.75V6.75Zm10.5 3.5h4l3 3.25v3.75h-7v-7ZM7 17.25a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Zm10 0a1.75 1.75 0 1 0 0 3.5 1.75 1.75 0 0 0 0-3.5Z',
  card: 'M2.75 5.75h18.5v12.5H2.75V5.75Zm0 4.5h18.5M6 14.75h4',
  quill: 'M20.25 3.75C11.5 5 6.5 9.5 5.25 18.25M20.25 3.75c0 7.5-4.5 11-9.5 11M4 20l4.5-4.5',
  return: 'M4 9.25h11.25a4.75 4.75 0 0 1 0 9.5H9M4 9.25l4-4m-4 4 4 4',
  arrow: 'M4.75 12h14.5m-5.5-5.5 5.5 5.5-5.5 5.5',
};

@Component({
  selector: 'soz-icon',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex' },
  template: `
    <svg
      [attr.width]="size()"
      [attr.height]="size()"
      viewBox="0 0 24 24"
      [attr.fill]="filled() ? 'currentColor' : 'none'"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      focusable="false"
      class="block"
    >
      <path [attr.d]="path()" />
    </svg>
  `,
})
export class IconComponent {
  readonly name = input.required<IconName>();
  readonly size = input(20);

  protected readonly path = computed(() => PATHS[this.name()]);
  protected readonly filled = computed(() => this.name() === 'heart-filled');
}
