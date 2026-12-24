import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * The Soz wordmark, redrawn as SVG in one colour, so it works on every cloth colour and on
 * paper. The open book in the O is the only ornament of the whole design (§7).
 * The letters use the display face, which is self-hosted, so nothing is fetched from Google.
 */
@Component({
  selector: 'soz-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg
      [attr.height]="height()"
      viewBox="0 0 300 150"
      fill="none"
      role="img"
      [attr.aria-label]="label()"
      class="block w-auto"
      style="color: inherit"
    >
      <title>{{ label() }}</title>

      <!-- S -->
      <text
        x="6"
        y="98"
        font-family="var(--font-display)"
        font-size="104"
        font-weight="400"
        fill="currentColor"
      >S</text>

      <!-- The O: an open ring, with the book resting in it -->
      <path
        d="M118 84 A 36 36 0 1 1 190 84"
        stroke="currentColor"
        stroke-width="7"
        stroke-linecap="butt"
        fill="none"
      />
      <path
        d="M154 104 C 141 92 126 87 110 87 L 110 79 C 128 79 144 85 154 95 Z"
        fill="currentColor"
      />
      <path
        d="M154 104 C 167 92 182 87 198 87 L 198 79 C 180 79 164 85 154 95 Z"
        fill="currentColor"
      />
      <path
        d="M154 110 C 141 99 126 94 110 94 L 110 90 C 128 90 144 96 154 104 Z"
        fill="currentColor"
        opacity="0.75"
      />
      <path
        d="M154 110 C 167 99 182 94 198 94 L 198 90 C 180 90 164 96 154 104 Z"
        fill="currentColor"
        opacity="0.75"
      />

      <!-- Z -->
      <text
        x="200"
        y="98"
        font-family="var(--font-display)"
        font-size="104"
        font-weight="400"
        fill="currentColor"
      >Z</text>

      @if (withSubtitle()) {
        <text
          x="150"
          y="140"
          text-anchor="middle"
          font-family="var(--font-body)"
          font-size="22"
          letter-spacing="0.5"
          fill="currentColor"
        >Weşan / Publishing</text>
      }
    </svg>
  `,
})
export class LogoComponent {
  readonly height = input(48);
  readonly withSubtitle = input(false);
  readonly label = input('Soz Publishing');
}
