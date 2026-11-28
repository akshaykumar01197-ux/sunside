import { ExternalLink } from 'lucide-react'
import type { Analysis, Place } from '@/lib/journey'
import { HEAT_STYLE, type Vehicle } from '@/lib/seats'
import { formatDuration } from '@/lib/sun'

function seatName(label: string) {
  return /^\d/.test(label) ? `seat ${label}` : `the ${label.toLowerCase()} seat`
}

export function AnswerCard({
  analysis,
  from,
  to,
  vehicle,
  distanceKm,
}: {
  analysis: Analysis
  from: Place
  to: Place
  vehicle: Vehicle
  distanceKm: number
}) {
  const { best, worst, samples, daylightMin } = analysis
  const quiet = worst.harshMin + worst.warmMin < 5

  let headline: string
  let detail: string
  if (daylightMin === 0) {
    headline = 'Any seat is fine'
    detail = 'The sun is down for this whole journey.'
  } else if (quiet) {
    headline = 'Any seat is fine'
    detail = 'Very little direct sun reaches inside on this trip.'
  } else {
    headline = `Sit on the ${best.seat.side} side`
    detail = `${seatName(best.seat.label).replace(/^./, (c) => c.toUpperCase())} stays coolest. Avoid ${seatName(worst.seat.label)} — sun on the face for ${formatDuration(worst.harshMin)}.`
  }

  const google = `https://www.google.com/maps/dir/?api=1&origin=${from.lat},${from.lon}&destination=${to.lat},${to.lon}&travelmode=${vehicle === 'car' ? 'driving' : 'transit'}`
  const apple = `https://maps.apple.com/?saddr=${from.lat},${from.lon}&daddr=${to.lat},${to.lon}&dirflg=${vehicle === 'car' ? 'd' : 'r'}`

  const facts = [
    ['Leaves', samples[0].time],
    ['Arrives about', samples[samples.length - 1].time],
    ['Travel time', formatDuration(analysis.durationMin)],
    ['Distance', `${Math.round(distanceKm)} km`],
  ]

  return (
    <section aria-live="polite" className="flex flex-col gap-5 rounded-3xl bg-foreground p-6 text-background sm:p-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium text-background/70">
          {from.name} → {to.name}
        </p>
        <h2 className="text-balance text-3xl font-bold tracking-tight sm:text-4xl">{headline}</h2>
        <p className="text-pretty text-base text-background/80">{detail}</p>
        {!quiet && daylightMin > 0 && (
          <p className="mt-1 inline-flex w-fit items-center gap-2 rounded-full bg-background/10 px-3 py-1 text-sm">
            <span className="size-2.5 rounded-full" style={{ background: HEAT_STYLE.shade.color }} aria-hidden />
            Best pick: <span className="font-bold">{best.seat.label}</span>
          </p>
        )}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {facts.map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-background/10 p-3">
            <dt className="text-xs text-background/70">{k}</dt>
            <dd className="text-lg font-semibold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap gap-2">
        <a href={google} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl bg-background px-4 py-2.5 text-sm font-semibold text-foreground hover:opacity-90">
          Open in Google Maps <ExternalLink className="size-4" aria-hidden />
        </a>
        <a href={apple} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-xl border border-background/30 px-4 py-2.5 text-sm font-semibold hover:bg-background/10">
          Open in Apple Maps <ExternalLink className="size-4" aria-hidden />
        </a>
      </div>
    </section>
  )
}
