import { Globe } from 'lucide-react'
import { getCountry } from '../../domain/regions'
import { useI18n } from '../../i18n'

const flags = import.meta.glob<string>(
  '/node_modules/flag-icons/flags/4x3/{es,pt,it,fr,de,gb,ie,nl,be,ch,at,pl,gr,se,no,dk,ro,ua,rs,hr,ar,uy,py,cl,bo,pe,ec,co,ve,br,mx,cu,do,cr,pa,gt,hn,sv,ni,us,ca,in,cn,jp,ma,sn,ng,au}.svg',
  { eager: true, query: '?url', import: 'default' },
)

export function Flag({ nationality }: { nationality: string | null }) {
  const { t, countryName } = useI18n()
  const country = getCountry(nationality)
  const src = country && flags[`/node_modules/flag-icons/flags/4x3/${country.code}.svg`]
  if (!country || !src) {
    return (
      <span role="img" aria-label={t.profile.unknownNationality} className="inline-flex h-[15px] w-5 shrink-0 items-center justify-center rounded-[3px] bg-subtle text-muted">
        <Globe className="size-3" aria-hidden="true" />
      </span>
    )
  }
  return <img src={src} alt={countryName(nationality) ?? country.value} width={20} height={15} className="h-[15px] w-5 shrink-0 rounded-[3px] object-cover ring-1 ring-black/15" />
}
