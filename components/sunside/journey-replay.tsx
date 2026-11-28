'use client'

import dynamic from 'next/dynamic'
import { useEffect, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import type { Analysis, RouteData } from '@/lib/journey'
import type { Cabin } from '@/lib/seats'
import { compass } from '@/lib/sun'

const RouteMap = dynamic(() => import('./route-map'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})
const Vehicle3D = dynamic(() => import('./vehicle-3d'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-secondary" />,
})

function sunSentence(rel: number, altitude: number) {
  if (altitude <= 0) return 'The sun is down.'
  const lateral = Math.sin((rel * Math.PI) / 180)
  const height = altitude < 20 ? 'low' : altitude < 50 ? 'mid-height' : 'high'
  if (altitude > 68) return 'Sun is almost overhead — the roof shades everyone.'
  if (Math.abs(lateral) < 0.3) return rel < 90 || rel > 270 ? `Sun is ahead (${height}) — glare on the front rows.` : `Sun is behind (${height}).`
  return `Sun is ${height} on the ${lateral > 0 ? 'RIGHT' : 'LEFT'} side.`
}

export function JourneyReplay({
  route,
  cabin,
  analysis,
  index,
  onIndexChange,
}: {
  route: RouteData
  cabin: Cabin
  analysis: Analysis
  index: number
  onIndexChange: (i: number) => void
}) {
  const [playing, setPlaying] = useState(false)
  const max = analysis.samples.length - 1
  const sample = analysis.samples[index]

  useEffect(() => {
    if (!playing) return
    const step = Math.max(1, Math.round(max / 240))
    const t = setInterval(() => {
      onIndexChange(index + step > max ? max : index + step)
      if (index + step >= max) setPlaying(false)
    }, 60)
    return () => clearInterval(t)
  }, [playing, index, max, onIndexChange])

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => {
            if (index >= max) onIndexChange(0)
            setPlaying((p) => !p)
          }}
          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:opacity-90"
          aria-label={playing ? 'Pause journey' : 'Play journey'}
        >
          {playing ? <Pause className="size-5" fill="currentColor" /> : <Play className="size-5 translate-x-0.5" fill="currentColor" />}
        </button>
        <div className="flex flex-1 flex-col gap-1">
          <input
            type="range"
            min={0}
            max={max}
            value={index}
            onChange={(e) => {
              setPlaying(false)
              onIndexChange(Number(e.target.value))
            }}
            aria-label="Move through the journey"
            aria-valuetext={sample.time}
            className="w-full accent-[#c2410c]"
          />
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{analysis.samples[0].time}</span>
            <span>{analysis.samples[max].time}</span>
          </div>
        </div>
      </div>

      <p className="rounded-xl bg-secondary px-4 py-3 text-sm text-foreground" aria-live="polite">
        <span className="font-bold tabular-nums">{sample.time}</span> · heading {compass(sample.heading)} · {sunSentence(sample.rel, sample.altitude)}
      </p>

      <div className="grid gap-4 lg:grid-cols-2">
        <figure className="flex flex-col gap-2">
          <div className="h-72 overflow-hidden rounded-2xl border border-border sm:h-80">
            <RouteMap coords={route.coords} sample={sample} spanKm={route.distanceKm} />
          </div>
          <figcaption className="text-xs text-muted-foreground">
            Real road route. Arrow = your vehicle and direction, dotted amber line = where the sun is.
          </figcaption>
        </figure>
        <figure className="flex flex-col gap-2">
          <div className="h-72 overflow-hidden rounded-2xl border border-border sm:h-80">
            <Vehicle3D cabin={cabin} sample={sample} />
          </div>
          <figcaption className="text-xs text-muted-foreground">
            3D cabin with live sunlight through the windows. Drag to rotate. Seat colours change as the road turns.
          </figcaption>
        </figure>
      </div>
    </div>
  )
}
