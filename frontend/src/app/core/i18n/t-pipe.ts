import { Pipe, PipeTransform, inject } from '@angular/core';

import { I18n, TextParams } from './i18n';

/** `{{ 'nav.books' | t }}`, or with values: `{{ 'state.results' | t: { count: 12 } }}`. */
@Pipe({ name: 't' })
export class TPipe implements PipeTransform {
  private readonly i18n = inject(I18n);

  transform(key: string, params?: TextParams): string {
    return this.i18n.t(key, params);
  }
}
