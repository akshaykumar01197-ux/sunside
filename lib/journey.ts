import { bearing, distanceKm, makeClock, sunPosition } from './sun'
import { type Cabin, type Heat, type Seat, heatOf, seatLight } from './seats'

export type Place = {
  id: string
  name: string
  detail: string
  lat: number
  lon: number
  kind?: string
  countryCode?: string
}

export type RouteData = {
  /** [lon, lat] pairs along the real road. */
  coords: [number, number][]
  distanceKm: number
  durationMin: number
}

export type Sample = {
  ms: number
  time: string
  lat: number
  lon: number
  heading: number
  altitude: number
  azimuth: number
  rel: number
  heat: Heat[]
}

export type Period = { start: number; end: number; heat: Heat }

export type SeatSummary = {
  seat: Seat
  harshMin: number
  warmMin: number
  brightMin: number
  score: number
  overall: Heat
  periods: Period[]
}

export type Analysis = {
  samples: Sample[]
  seats: SeatSummary[]
  daylightMin: number
  durationMin: number
  sideShare: { left: number; right: number }
  best: SeatSummary
  worst: SeatSummary
  sideSwitches: { index: number; to: 'left' | 'right'; heading: number }[]
}

function cumulative(coords: [number, number][]) {
  const cum = [0]
  for (let i = 1; i < coords.length; i++) {
    cum.push(cum[i - 1] + distanceKm(coords[i - 1][1], coords[i - 1][0], coords[i][1], coords[i][0]))
  }
  return cum
}

function pointAt(coords: [number, number][], cum: number[], km: number) {
  const total = cum[cum.length - 1]
  const d = Math.max(0, Math.min(total, km))
  let lo = 0
  let hi = cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (cum[mid] <= d) lo = mid
    else hi = mid
  }
  const seg = cum[hi] - cum[lo] || 1
  const t = (d - cum[lo]) / seg
  return {
    lon: coords[lo][0] + (coords[hi][0] - coords[lo][0]) * t,
    lat: coords[lo][1] + (coords[hi][1] - coords[lo][1]) * t,
  }
}

export function analyseJourney(route: RouteData, cabin: Cabin, startMs: number, timeZone: string): Analysis {
  const clock = makeClock(timeZone)
  const cum = cumulative(route.coords)
  const total = cum[cum.length - 1] || route.distanceKm
  const minutes = Math.max(1, Math.round(route.durationMin * cabin.speedFactor))
  const look = Math.min(0.25, total / 20)

  const samples: Sample[] = []
  for (let i = 0; i <= minutes; i++) {
    const km = (i / minutes) * total
    const here = pointAt(route.coords, cum, km)
    const behind = pointAt(route.coords, cum, km - look)
    const ahead = pointAt(route.coords, cum, km + look)
    const heading =
      km + look <= total ? bearing(behind.lat, behind.lon, ahead.lat, ahead.lon) : (samples[i - 1]?.heading ?? 0)
    const ms = startMs + i * 60000
    const sun = sunPosition(ms, here.lat, here.lon)
    const rel = (sun.azimuth - heading + 360) % 360
    samples.push({
      ms,
      time: clock(ms),
      lat: here.lat,
      lon: here.lon,
      heading,
      altitude: sun.altitude,
      azimuth: sun.azimuth,
      rel,
      heat: cabin.seats.map((s) => heatOf(seatLight(cabin, s, rel, sun.altitude), sun.altitude)),
    })
  }

  const daylightMin = samples.filter((s) => s.altitude > 0).length

  const seats: SeatSummary[] = cabin.seats.map((seat, si) => {
    let harshMin = 0
    let warmMin = 0
    let brightMin = 0
    const periods: Period[] = []
    samples.forEach((s, i) => {
      const h = s.heat[si]
      if (h === 'harsh') harshMin++
      else if (h === 'warm') warmMin++
      else if (h === 'bright') brightMin++
      if (h === 'harsh' || h === 'warm') {
        const last = periods[periods.length - 1]
        if (last && i - last.end <= 3) {
          last.end = i
          if (h === 'harsh') last.heat = 'harsh'
        } else periods.push({ start: i, end: i, heat: h })
      }
    })
    const significant = periods.filter((p) => p.end - p.start >= 2)
    const score = harshMin + warmMin * 0.55 + brightMin * 0.15
    const base = Math.max(daylightMin, 1)
    let overall: Heat = 'shade'
    if (daylightMin === 0) overall = 'night'
    else if (harshMin >= Math.max(8, base * 0.18)) overall = 'harsh'
    else if (harshMin + warmMin >= Math.max(6, base * 0.12)) overall = 'warm'
    else if (harshMin + warmMin + brightMin >= Math.max(5, base * 0.08)) overall = 'bright'
    return { seat, harshMin, warmMin, brightMin, score, overall, periods: significant }
  })

  const passengerSeats = seats.filter((s) => !s.seat.isDriver)
  const ranked = [...passengerSeats].sort(
    (a, b) => a.score - b.score || Number(b.seat.position === 'window') - Number(a.seat.position === 'window'),
  )

  let leftLit = 0
  let rightLit = 0
  const sideSwitches: Analysis['sideSwitches'] = []
  let currentSide: 'left' | 'right' | null = null
  let run = 0
  samples.forEach((s, i) => {
    if (s.altitude <= 2) return
    const lateral = Math.sin((s.rel * Math.PI) / 180)
    if (Math.abs(lateral) < 0.3) return
    const side = lateral > 0 ? 'right' : 'left'
    if (side === 'left') leftLit++
    else rightLit++
    if (side !== currentSide) {
      run++
      if (run >= 4) {
        if (currentSide) sideSwitches.push({ index: i - 3, to: side, heading: samples[i - 3].heading })
        currentSide = side
        run = 0
      }
    } else run = 0
  })
  const lit = leftLit + rightLit || 1

  return {
    samples,
    seats,
    daylightMin,
    durationMin: minutes,
    sideShare: { left: Math.round((leftLit / lit) * 100), right: Math.round((rightLit / lit) * 100) },
    best: ranked[0],
    worst: ranked[ranked.length - 1],
    sideSwitches,
  }
}
