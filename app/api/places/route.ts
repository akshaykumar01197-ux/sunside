import type { NextRequest } from 'next/server'

const INDIA_BBOX = '68.1,6.5,97.5,35.7'
const USER_AGENT = 'SunSide seat planner (v0.app)'

type Place = {
  id: string
  name: string
  detail: string
  kind?: string
  lat: number
  lon: number
  countryCode?: string
  rank: number
}

type PhotonFeature = {
  geometry: { coordinates: [number, number] }
  properties: {
    osm_id: number
    osm_type: string
    osm_key?: string
    osm_value?: string
    name?: string
    street?: string
    housenumber?: string
    city?: string
    district?: string
    county?: string
    state?: string
    countrycode?: string
  }
}

type NominatimResult = {
  osm_type: string
  osm_id: number
  lat: string
  lon: string
  name?: string
  display_name: string
  category?: string
  type?: string
  importance?: number
  address?: Record<string, string>
}

const KIND_LABELS: Record<string, string> = {
  city: 'City',
  town: 'Town',
  village: 'Village',
  hamlet: 'Hamlet',
  suburb: 'Area',
  neighbourhood: 'Area',
  quarter: 'Area',
  locality: 'Locality',
  isolated_dwelling: 'Settlement',
  county: 'District',
  district: 'District',
  state_district: 'District',
  municipality: 'Town',
  peak: 'Hill / peak',
  hill: 'Hill',
  mountain_range: 'Hills',
  ridge: 'Ridge',
  mountain_pass: 'Ghat / pass',
  saddle: 'Ghat / pass',
  valley: 'Valley',
  viewpoint: 'Viewpoint',
  attraction: 'Attraction',
  waterfall: 'Waterfall',
  station: 'Railway station',
  halt: 'Railway halt',
  bus_station: 'Bus stand',
  bus_stop: 'Bus stop',
  aerodrome: 'Airport',
  temple: 'Temple',
  place_of_worship: 'Temple / shrine',
  beach: 'Beach',
  lake: 'Lake',
  nature_reserve: 'Nature reserve',
  national_park: 'National park',
  administrative: 'Region',
}

const KIND_RANK: Record<string, number> = {
  city: 0,
  town: 1,
  municipality: 1,
  village: 2,
  hamlet: 3,
  mountain_pass: 3,
  saddle: 3,
  suburb: 4,
  locality: 4,
  peak: 4,
  hill: 4,
  mountain_range: 4,
  ridge: 4,
  valley: 4,
  viewpoint: 5,
  station: 5,
  bus_station: 5,
  administrative: 6,
}

function kindLabel(value?: string, name?: string) {
  if (name && /\bghat(s|i)?\b/i.test(name) && value !== 'station') return 'Ghat'
  return value ? KIND_LABELS[value] : undefined
}

function uniqueJoin(parts: (string | undefined | null)[], exclude: string) {
  return parts.filter((v, i, arr): v is string => !!v && v !== exclude && arr.indexOf(v) === i).join(', ')
}

function fromPhoton(f: PhotonFeature): Place | null {
  const p = f.properties
  if (p.countrycode && p.countrycode.toUpperCase() !== 'IN') return null
  if (p.osm_key === 'highway' && p.osm_value !== 'bus_stop') return null
  const name = p.name || [p.housenumber, p.street].filter(Boolean).join(' ')
  if (!name) return null
  return {
    id: `${p.osm_type}${p.osm_id}`,
    name,
    detail: uniqueJoin([p.city, p.district, p.county, p.state], name),
    kind: kindLabel(p.osm_value, name),
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    countryCode: 'IN',
    rank: KIND_RANK[p.osm_value ?? ''] ?? 7,
  }
}

function fromNominatim(r: NominatimResult): Place | null {
  const a = r.address ?? {}
  if (a.country_code && a.country_code.toLowerCase() !== 'in') return null
  if (r.category === 'highway' && r.type !== 'bus_stop') return null
  const name = r.name || r.display_name.split(',')[0]
  if (!name) return null
  return {
    id: `${r.osm_type[0]?.toUpperCase()}${r.osm_id}`,
    name,
    detail: uniqueJoin(
      [a.village, a.town, a.city, a.suburb, a.county, a.state_district, a.state],
      name,
    ),
    kind: kindLabel(r.type, name),
    lat: Number(r.lat),
    lon: Number(r.lon),
    countryCode: 'IN',
    rank: (KIND_RANK[r.type ?? ''] ?? 7) - (r.importance ?? 0),
  }
}

async function getJson<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'en' },
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(6000),
    })
    if (!res.ok) return null
    return (await res.json()) as T
  } catch {
    return null
  }
}

function isSamePlace(a: Place, b: Place) {
  const close = Math.abs(a.lat - b.lat) < 0.01 && Math.abs(a.lon - b.lon) < 0.01
  return a.id === b.id || (close && a.name.toLowerCase() === b.name.toLowerCase())
}

function merge(lists: Place[][], limit: number) {
  const out: Place[] = []
  for (const list of lists) {
    for (const p of list) {
      if (!out.some((o) => isSamePlace(o, p))) out.push(p)
    }
  }
  return out
    .map((p, i) => ({ p, score: p.rank + i * 0.15 }))
    .sort((x, y) => x.score - y.score)
    .slice(0, limit)
    .map(({ p }) => {
      const { rank: _rank, ...rest } = p
      return rest
    })
}

function inIndia(lat: number, lon: number) {
  return lat >= 6.5 && lat <= 35.7 && lon >= 68.1 && lon <= 97.5
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const lat = searchParams.get('lat')
  const lon = searchParams.get('lon')
  const q = searchParams.get('q')?.trim().slice(0, 120)

  if (searchParams.get('reverse') && lat && lon) {
    const data = await getJson<{ features: PhotonFeature[] }>(
      `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&limit=1&lang=en`,
    )
    const place = data?.features.map(fromPhoton).find(Boolean)
    if (!place || !inIndia(Number(lat), Number(lon))) {
      return Response.json({ places: [], error: 'SunSide currently works for places in India only.' })
    }
    return Response.json({ places: merge([[place]], 1) })
  }

  if (!q || q.length < 2) return Response.json({ places: [] })

  const hasBias = lat && lon && inIndia(Number(lat), Number(lon))
  const bias = hasBias ? `&lat=${encodeURIComponent(lat!)}&lon=${encodeURIComponent(lon!)}` : ''
  const encoded = encodeURIComponent(q)

  const [photon, nominatim] = await Promise.all([
    getJson<{ features: PhotonFeature[] }>(
      `https://photon.komoot.io/api/?q=${encoded}&limit=12&lang=en&bbox=${INDIA_BBOX}${bias}`,
    ),
    getJson<NominatimResult[]>(
      `https://nominatim.openstreetmap.org/search?q=${encoded}&format=jsonv2&countrycodes=in&limit=8&addressdetails=1&accept-language=en`,
    ),
  ])

  if (!photon && !nominatim) {
    return Response.json({ places: [], error: 'Place search is unavailable right now.' }, { status: 502 })
  }

  const photonPlaces = (photon?.features ?? []).map(fromPhoton).filter((p): p is Place => !!p)
  const nominatimPlaces = (nominatim ?? []).map(fromNominatim).filter((p): p is Place => !!p)

  return Response.json({ places: merge([nominatimPlaces, photonPlaces], 10) })
}
