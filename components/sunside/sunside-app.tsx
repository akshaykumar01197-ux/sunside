'use client'

import { useEffect, useMemo, useState } from 'react'
import useSWR from 'swr'
import tzlookup from 'tz-lookup'
import { Loader2 } from 'lucide-react'
import { type Analysis, type Place, type RouteData, analyseJourney } from '@/lib/journey'
import { type Cabin, type Vehicle, buildCabin } from '@/lib/seats'
import { to24h, zonedToUtc } from '@/lib/sun'
import { PlaceSearch } from './place-search'
import { type Time12, TimePicker } from './time-picker'
import { VehiclePicker } from './vehicle-picker'
import { AnswerCard } from './answer-card'
import { SeatDetails, SeatMap } from './seat-map'
import { JourneyReplay } from './journey-replay'
import { MoreDetails } from './more-details'

const fetchRoute = async (url: string): Promise<RouteData> => {
  const res = await fetch(url)
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? 'Could not find a route.')
  return json
}

function todayLocal() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function originTimeZone(place: Place) {
  try {
    return tzlookup(place.lat, place.lon)
  } catch {
    return Intl.DateTimeFormat().resolvedOptions().timeZone
  }
}

export function SunsideApp() {
  const [from, setFrom] = useState<Place | null>(null)
  const [to, setTo] = useState<Place | null>(null)
  const [date, setDate] = useState('')
  const [time, setTime] = useState<Time12>({ hour: 9, minute: 0, period: 'AM' })
  const [vehicle, setVehicle] = useState<Vehicle>('bus')

  useEffect(() => {
    setDate((d) => d || todayLocal())
  }, [])

  const routeKey =
    from && to && (from.lat !== to.lat || from.lon !== to.lon)
      ? `/api/route?from=${from.lon.toFixed(5)},${from.lat.toFixed(5)}&to=${to.lon.toFixed(5)},${to.lat.toFixed(5)}`
      : null
  const { data: route, error, isLoading } = useSWR(routeKey, fetchRoute, { revalidateOnFocus: false })

  const cabin = useMemo(() => buildCabin(vehicle, from?.countryCode), [vehicle, from?.countryCode])
  const tz = useMemo(() => (from ? originTimeZone(from) : 'UTC'), [from])
  const startMs = useMemo(
    () => (date ? zonedToUtc(date, to24h(time.hour, time.period), time.minute, tz) : null),
    [date, time, tz],
  )
  const analysis = useMemo(
    () => (route && startMs !== null ? analyseJourney(route, cabin, startMs, tz) : null),
    [route, cabin, startMs, tz],
  )

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="Your journey" className="flex flex-col gap-5 rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-6">
        <div className="relative flex flex-col gap-4">
          <PlaceSearch label="From" value={from} onChange={setFrom} allowLocate />
          <PlaceSearch label="To" value={to} onChange={setTo} bias={from} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="dep-date" className="text-sm font-medium text-foreground">
              Date
            </label>
            <input
              id="dep-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="h-12 rounded-xl border border-input bg-card px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary"
            />
          </div>
          <TimePicker value={time} onChange={setTime} />
        </div>
        <VehiclePicker value={vehicle} onChange={setVehicle} />
      </section>

      {!routeKey && (
        <p className="rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">
          Choose where you start and where you are going. Any city, town or village works.
        </p>
      )}
      {routeKey && isLoading && (
        <p className="flex items-center justify-center gap-2 p-6 text-muted-foreground">
          <Loader2 className="size-5 animate-spin" aria-hidden /> Mapping the road and the sun…
        </p>
      )}
      {routeKey && error && (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-5 text-center text-destructive">
          {error.message}
        </p>
      )}

      {analysis && route && from && to && (
        <Results
          key={`${routeKey}|${vehicle}|${startMs}`}
          analysis={analysis}
          route={route}
          cabin={cabin}
          from={from}
          to={to}
          vehicle={vehicle}
        />
      )}
    </div>
  )
}

function Results({
  analysis,
  route,
  cabin,
  from,
  to,
  vehicle,
}: {
  analysis: Analysis
  route: RouteData
  cabin: Cabin
  from: Place
  to: Place
  vehicle: Vehicle
}) {
  const [index, setIndex] = useState(() => {
    const firstSun = analysis.samples.findIndex((s) => s.heat.some((h) => h === 'harsh'))
    return firstSun > 0 ? firstSun : 0
  })
  const [mode, setMode] = useState<'trip' | 'now'>('trip')
  const [selectedId, setSelectedId] = useState(analysis.best.seat.id)
  const selected = analysis.seats.find((s) => s.seat.id === selectedId) ?? analysis.best

  return (
    <>
      <AnswerCard analysis={analysis} from={from} to={to} vehicle={vehicle} distanceKm={route.distanceKm} />

      <section aria-labelledby="seat-heading" className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div>
          <h2 id="seat-heading" className="text-xl font-bold text-foreground">
            Seat sunlight map
          </h2>
          <p className="text-sm text-muted-foreground">Tap any seat to see how long and when the sun hits it.</p>
        </div>
        <div className="grid items-start gap-6 md:grid-cols-[1fr_1fr]">
          <SeatMap
            cabin={cabin}
            analysis={analysis}
            mode={mode}
            onModeChange={setMode}
            index={index}
            selectedId={selected.seat.id}
            onSelect={setSelectedId}
          />
          <SeatDetails summary={selected} analysis={analysis} />
        </div>
      </section>

      <section aria-labelledby="replay-heading" className="flex flex-col gap-4 rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div>
          <h2 id="replay-heading" className="text-xl font-bold text-foreground">
            Watch the sun move during your ride
          </h2>
          <p className="text-sm text-muted-foreground">Press play — as the road turns, the sunlight shifts between seats.</p>
        </div>
        <JourneyReplay
          route={route}
          cabin={cabin}
          analysis={analysis}
          index={index}
          onIndexChange={(i) => {
            setIndex(i)
            setMode('now')
          }}
        />
      </section>

      <MoreDetails analysis={analysis} distanceKm={route.distanceKm} />
    </>
  )
}
