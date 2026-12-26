import { Pipe, PipeTransform, inject } from '@angular/core';

import { formatNumber, isolateText } from './format';
import { LanguageService } from './language.service';

/**
 * A figure inside a sentence, in the figures of the reading language.
 * Arabic shows Arabic-Indic figures, the other three languages Western ones.
 */
@Pipe({ name: 'num' })
export class NumberPipe implements PipeTransform {
  private readonly language = inject(LanguageService);

  transform(value: number | null | undefined): string {
    return formatNumber(value, this.language.locale());
  }
}

/**
 * Someone's own words inside a sentence: kept together, so a Latin name in an
 * Arabic sentence cannot pull the rest of the line out of order.
 */
@Pipe({ name: 'bidi' })
export class IsolatePipe implements PipeTransform {
  transform(value: string | null | undefined): string {
    return isolateText(value);
  }
}
