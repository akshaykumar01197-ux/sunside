import type { NextRequest } from 'next/server'

const coord = /^-?\d{1,3}(\.\d+)?,-?\d{1,2}(\.\d+)?$/

export async function GET(req: NextRequest) {
  const from = req.nextUrl.searchParams.get('from') ?? ''
  const to = req.nextUrl.searchParams.get('to') ?? ''
  if (!coord.test(from) || !coord.test(to)) {
    return Response.json({ error: 'Invalid coordinates.' }, { status: 400 })
  }

  try {
    const res = await fetch(
      `https://router.project-osrm.org/route/v1/driving/${from};${to}?overview=full&geometries=geojson&alternatives=false&steps=false`,
      { headers: { 'User-Agent': 'SunSide seat planner (v0.app)' }, next: { revalidate: 86400 } },
    )
    const data = await res.json()
    if (data.code !== 'Ok' || !data.routes?.length) {
      return Response.json({ error: 'No road route found between these places.' }, { status: 404 })
    }
    const route = data.routes[0]
    return Response.json({
      coords: route.geometry.coordinates,
      distanceKm: route.distance / 1000,
      durationMin: route.duration / 60,
    })
  } catch {
    return Response.json({ error: 'Routing service is unavailable right now.' }, { status: 502 })
  }
}
