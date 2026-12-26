import { Injectable } from '@angular/core';

import { ApiError, errorTextKey, isApiError } from '../api/api-error';
import english from '../../../../public/i18n/en.json';

/** What a text may be given to fill its {{placeholders}}. */
export type TextParams = Record<string, string | number>;

/**
 * Every visible word of the site comes from public/i18n/en.json, so a template never holds text
 * itself. The file is read at build time: nothing is fetched while a page loads, and the server
 * renders the same words as the browser.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly texts = english as Record<string, string>;

  /** The text of a key, with its placeholders filled in. An unknown key shows itself. */
  t(key: string, params?: TextParams): string {
    const text = this.texts[key];
    if (text === undefined) {
      return key;
    }
    if (!params) {
      return text;
    }
    return text.replace(/{{\s*(\w+)\s*}}/g, (whole, name: string) =>
      name in params ? String(params[name]) : whole,
    );
  }

  has(key: string): boolean {
    return this.texts[key] !== undefined;
  }

  /**
   * The text that belongs to an error code. A code we have no text for yet still says something
   * sensible instead of showing the code to a reader.
   */
  errorText(failure: ApiError | string): string {
    const code = isApiError(failure) ? failure.code : failure;
    const key = errorTextKey(code);
    return this.has(key) ? this.t(key) : this.t(errorTextKey('internal.error'));
  }
}
