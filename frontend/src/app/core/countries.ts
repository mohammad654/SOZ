/**
 * The countries Soz ships to, grouped the way the shipping table is (NL, Belgium and Germany, the
 * rest of the European Union, the rest of the world). "Elsewhere" is a real choice, not a gap.
 */
export interface Country {
  readonly code: string;
  readonly zone: 'NL' | 'BE_DE' | 'EU' | 'WORLD';
}

export const COUNTRIES: readonly Country[] = [
  { code: 'NL', zone: 'NL' },
  { code: 'BE', zone: 'BE_DE' },
  { code: 'DE', zone: 'BE_DE' },
  { code: 'AT', zone: 'EU' },
  { code: 'DK', zone: 'EU' },
  { code: 'ES', zone: 'EU' },
  { code: 'FI', zone: 'EU' },
  { code: 'FR', zone: 'EU' },
  { code: 'GR', zone: 'EU' },
  { code: 'IE', zone: 'EU' },
  { code: 'IT', zone: 'EU' },
  { code: 'LU', zone: 'EU' },
  { code: 'PL', zone: 'EU' },
  { code: 'PT', zone: 'EU' },
  { code: 'SE', zone: 'EU' },
  { code: 'ZZ', zone: 'WORLD' },
];

export const DEFAULT_COUNTRY = 'NL';
