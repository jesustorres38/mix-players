export type Region = 'europe' | 'latam' | 'other'

export interface Country {
  value: string
  label: string
  code: string
  region: Region
}

const rows: Array<[string, string, string, Region]> = [
  ['Spain', 'España', 'es', 'europe'], ['Portugal', 'Portugal', 'pt', 'europe'],
  ['Italy', 'Italia', 'it', 'europe'], ['France', 'Francia', 'fr', 'europe'],
  ['Germany', 'Alemania', 'de', 'europe'], ['United Kingdom', 'Reino Unido', 'gb', 'europe'],
  ['Ireland', 'Irlanda', 'ie', 'europe'], ['Netherlands', 'Países Bajos', 'nl', 'europe'],
  ['Belgium', 'Bélgica', 'be', 'europe'], ['Switzerland', 'Suiza', 'ch', 'europe'],
  ['Austria', 'Austria', 'at', 'europe'], ['Poland', 'Polonia', 'pl', 'europe'],
  ['Greece', 'Grecia', 'gr', 'europe'], ['Sweden', 'Suecia', 'se', 'europe'],
  ['Norway', 'Noruega', 'no', 'europe'], ['Denmark', 'Dinamarca', 'dk', 'europe'],
  ['Romania', 'Rumanía', 'ro', 'europe'], ['Ukraine', 'Ucrania', 'ua', 'europe'],
  ['Serbia', 'Serbia', 'rs', 'europe'], ['Croatia', 'Croacia', 'hr', 'europe'],
  ['Argentina', 'Argentina', 'ar', 'latam'], ['Uruguay', 'Uruguay', 'uy', 'latam'],
  ['Paraguay', 'Paraguay', 'py', 'latam'], ['Chile', 'Chile', 'cl', 'latam'],
  ['Bolivia', 'Bolivia', 'bo', 'latam'], ['Peru', 'Perú', 'pe', 'latam'],
  ['Ecuador', 'Ecuador', 'ec', 'latam'], ['Colombia', 'Colombia', 'co', 'latam'],
  ['Venezuela', 'Venezuela', 've', 'latam'], ['Brazil', 'Brasil', 'br', 'latam'],
  ['Mexico', 'México', 'mx', 'latam'], ['Cuba', 'Cuba', 'cu', 'latam'],
  ['Dominican Republic', 'República Dominicana', 'do', 'latam'],
  ['Costa Rica', 'Costa Rica', 'cr', 'latam'], ['Panama', 'Panamá', 'pa', 'latam'],
  ['Guatemala', 'Guatemala', 'gt', 'latam'], ['Honduras', 'Honduras', 'hn', 'latam'],
  ['El Salvador', 'El Salvador', 'sv', 'latam'], ['Nicaragua', 'Nicaragua', 'ni', 'latam'],
  ['USA', 'Estados Unidos', 'us', 'other'], ['Canada', 'Canadá', 'ca', 'other'],
  ['India', 'India', 'in', 'other'], ['China', 'China', 'cn', 'other'],
  ['Japan', 'Japón', 'jp', 'other'], ['Morocco', 'Marruecos', 'ma', 'other'],
  ['Senegal', 'Senegal', 'sn', 'other'], ['Nigeria', 'Nigeria', 'ng', 'other'],
  ['Australia', 'Australia', 'au', 'other'],
]

export const COUNTRIES: Country[] = rows
  .map(([value, label, code, region]) => ({ value, label, code, region }))
  .sort((a, b) => a.label.localeCompare(b.label, 'es'))

const byValue = new Map(COUNTRIES.map((country) => [country.value, country]))

export function getCountry(nationality: string | null): Country | null {
  return nationality ? byValue.get(nationality) ?? null : null
}
