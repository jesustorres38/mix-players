export type Region = 'europe' | 'latam' | 'other'

export interface Country {
  value: string
  code: string
  region: Region
}

// Names are shown in the visitor's language with Intl.DisplayNames (see src/i18n).
const rows: Array<[string, string, Region]> = [
  ['Spain', 'es', 'europe'], ['Portugal', 'pt', 'europe'],
  ['Italy', 'it', 'europe'], ['France', 'fr', 'europe'],
  ['Germany', 'de', 'europe'], ['United Kingdom', 'gb', 'europe'],
  ['Ireland', 'ie', 'europe'], ['Netherlands', 'nl', 'europe'],
  ['Belgium', 'be', 'europe'], ['Switzerland', 'ch', 'europe'],
  ['Austria', 'at', 'europe'], ['Poland', 'pl', 'europe'],
  ['Greece', 'gr', 'europe'], ['Sweden', 'se', 'europe'],
  ['Norway', 'no', 'europe'], ['Denmark', 'dk', 'europe'],
  ['Romania', 'ro', 'europe'], ['Ukraine', 'ua', 'europe'],
  ['Serbia', 'rs', 'europe'], ['Croatia', 'hr', 'europe'],
  ['Argentina', 'ar', 'latam'], ['Uruguay', 'uy', 'latam'],
  ['Paraguay', 'py', 'latam'], ['Chile', 'cl', 'latam'],
  ['Bolivia', 'bo', 'latam'], ['Peru', 'pe', 'latam'],
  ['Ecuador', 'ec', 'latam'], ['Colombia', 'co', 'latam'],
  ['Venezuela', 've', 'latam'], ['Brazil', 'br', 'latam'],
  ['Mexico', 'mx', 'latam'], ['Cuba', 'cu', 'latam'],
  ['Dominican Republic', 'do', 'latam'],
  ['Costa Rica', 'cr', 'latam'], ['Panama', 'pa', 'latam'],
  ['Guatemala', 'gt', 'latam'], ['Honduras', 'hn', 'latam'],
  ['El Salvador', 'sv', 'latam'], ['Nicaragua', 'ni', 'latam'],
  ['USA', 'us', 'other'], ['Canada', 'ca', 'other'],
  ['India', 'in', 'other'], ['China', 'cn', 'other'],
  ['Japan', 'jp', 'other'], ['Morocco', 'ma', 'other'],
  ['Senegal', 'sn', 'other'], ['Nigeria', 'ng', 'other'],
  ['Australia', 'au', 'other'],
]

export const COUNTRIES: Country[] = rows
  .map(([value, code, region]) => ({ value, code, region }))

const byValue = new Map(COUNTRIES.map((country) => [country.value, country]))

export function getCountry(nationality: string | null): Country | null {
  return nationality ? byValue.get(nationality) ?? null : null
}
