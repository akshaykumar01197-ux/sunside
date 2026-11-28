import type { NextRequest } from 'next/server'

type PhotonFeature = {
  geometry: { coordinates: [number, number] }
  properties: {
    osm_id: number
    osm_type: string
    name?: string
    street?: string
    housenumber?: string
    city?: string
    district?: string
    county?: string
    state?: string
    country?: string
    countrycode?: string
    osm_value?: string
  }
}

function toPlace(f: PhotonFeature) {
  const p = f.properties
  const name = p.name ?? [p.housenumber, p.street].filter(Boolean).join(' ') ?? 'Unnamed place'
  const detail = [p.city !== p.name ? p.city : null, p.district, p.county, p.state, p.country]
    .filter((v, i, arr) => v && v !== name && arr.indexOf(v) === i)
    .join(', ')
  return {
    id: `${p.osm_type}${p.osm_id}`,
    name: name || 'Unnamed place',
    detail,
    kind: p.osm_value,
    lat: f.geometry.coordinates[1],
    lon: f.geometry.coordinates[0],
    countryCode: p.countrycode,
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl
  const lat = searchParams.get('lat')
  const lon = searchParams.get('lon')
  const q = searchParams.get('q')?.trim().slice(0, 120)

  let url: string
  if (searchParams.get('reverse') && lat && lon) {
    url = `https://photon.komoot.io/reverse?lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&limit=1&lang=en`
  } else {
    if (!q || q.length < 2) return Response.json({ places: [] })
    url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=7&lang=en`
    if (lat && lon) url += `&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}`
  }

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'SunSide seat planner (v0.app)' },
      next: { revalidate: 86400 },
    })
    if (!res.ok) throw new Error(`Search failed: ${res.status}`)
    const data = (await res.json()) as { features: PhotonFeature[] }
    return Response.json({ places: data.features.map(toPlace) })
  } catch {
    return Response.json({ places: [], error: 'Place search is unavailable right now.' }, { status: 502 })
  }
}
