'use client'

import { Sun } from 'lucide-react'
import type { Analysis, SeatSummary } from '@/lib/journey'
import { type Cabin, type Heat, HEAT_STYLE } from '@/lib/seats'
import { formatDuration } from '@/lib/sun'

type Props = {
  cabin: Cabin
  analysis: Analysis
  mode: 'trip' | 'now'
  onModeChange: (m: 'trip' | 'now') => void
  index: number
  selectedId: string
  onSelect: (id: string) => void
}

export function HeatLegend({ compact }: { compact?: boolean }) {
  const keys: Heat[] = ['harsh', 'warm', 'bright', 'shade']
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1.5 ${compact ? 'text-xs' : 'text-sm'}`}>
      {keys.map((k) => (
        <li key={k} className="flex items-center gap-2 text-muted-foreground">
          <span className="size-3.5 rounded-sm" style={{ background: HEAT_STYLE[k].color }} aria-hidden />
          <span>
            <span className="font-semibold text-foreground">{HEAT_STYLE[k].short}</span>
            {!compact && ` — ${HEAT_STYLE[k].label.toLowerCase()}`}
          </span>
        </li>
      ))}
    </ul>
  )
}

function describe(s: SeatSummary) {
  const parts = []
  if (s.harshMin) parts.push(`harsh sun ${formatDuration(s.harshMin)}`)
  if (s.warmMin) parts.push(`warm ${formatDuration(s.warmMin)}`)
  return parts.length ? parts.join(', ') : 'mostly shade'
}

export function SeatMap({ cabin, analysis, mode, onModeChange, index, selectedId, onSelect }: Props) {
  const sample = analysis.samples[index]
  const rows = Array.from({ length: cabin.rows }, (_, r) =>
    analysis.seats.map((s, i) => ({ s, i })).filter(({ s }) => s.seat.row === r).sort((a, b) => a.s.seat.x - b.s.seat.x),
  )
  const sunUp = sample.altitude > 0
  const angle = sample.rel

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Seat colours show" className="flex overflow-hidden rounded-xl border border-input text-sm">
          {(
            [
              ['trip', 'Whole journey'],
              ['now', `At ${sample.time}`],
            ] as const
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={mode === m}
              onClick={() => onModeChange(m)}
              className={`px-3 py-2 font-semibold ${mode === m ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-secondary'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <HeatLegend compact />
      </div>

      <div className="relative mx-auto w-full max-w-sm py-10">
        {mode === 'now' && (
          <div
            className="pointer-events-none absolute inset-0 z-10"
            style={{ transform: `rotate(${angle}deg)` }}
            aria-hidden
          >
            <div className="absolute top-0 left-1/2 flex -translate-x-1/2 flex-col items-center">
              <Sun className={`size-8 ${sunUp ? 'text-amber-500' : 'text-stone-400'}`} fill="currentColor" style={{ transform: `rotate(${-angle}deg)` }} />
              {sunUp && <div className="h-10 w-1 rounded-full bg-gradient-to-b from-amber-400 to-transparent" />}
            </div>
          </div>
        )}

        <div className="relative rounded-[2rem] border-2 border-foreground/80 bg-card px-4 pt-3 pb-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between text-[11px] font-semibold tracking-widest text-muted-foreground uppercase">
            <span>Left</span>
            <span className="rounded-full bg-secondary px-2 py-0.5">Front ↑</span>
            <span>Right</span>
          </div>
          <div className="flex flex-col gap-2">
            {rows.map((row, r) => (
              <div key={r} className="flex items-center justify-center gap-1.5">
                {row.map(({ s, i }, k) => {
                  const heat = mode === 'trip' ? s.overall : sample.heat[i]
                  const style = HEAT_STYLE[heat]
                  const gap = k > 0 && s.seat.x - row[k - 1].s.seat.x > 0.6
                  const selected = s.seat.id === selectedId
                  return (
                    <div key={s.seat.id} className="flex items-center gap-1.5">
                      {gap && <div className="w-5 sm:w-7" aria-hidden />}
                      <button
                        type="button"
                        onClick={() => onSelect(s.seat.id)}
                        aria-pressed={selected}
                        aria-label={`Seat ${s.seat.label}, ${s.seat.position} on the ${s.seat.side}: ${
                          mode === 'trip' ? describe(s) : style.label
                        }`}
                        className={`flex items-center justify-center rounded-lg font-semibold transition-all ${
                          cabin.vehicle === 'car' ? 'h-14 w-16 text-[11px] leading-tight' : 'h-10 w-10 text-xs sm:h-11 sm:w-11'
                        } ${selected ? 'scale-110 ring-[3px] ring-foreground ring-offset-2 ring-offset-card' : 'hover:scale-105'}`}
                        style={{ background: style.color, color: style.text }}
                      >
                        {s.seat.label}
                      </button>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export function SeatDetails({ summary, analysis }: { summary: SeatSummary; analysis: Analysis }) {
  const s = summary
  const style = HEAT_STYLE[s.overall]
  const label = /^\d/.test(s.seat.label) ? `Seat ${s.seat.label}` : s.seat.label
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-secondary/60 p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-11 items-center justify-center rounded-lg text-sm font-bold" style={{ background: style.color, color: style.text }}>
          {s.seat.id}
        </span>
        <div>
          <p className="font-semibold text-foreground">
            {label} · {s.seat.position} seat, {s.seat.side} side
          </p>
          <p className="text-sm text-muted-foreground">{style.label}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-card p-3">
          <dt className="text-muted-foreground">Sun on face</dt>
          <dd className="text-lg font-bold text-foreground">{formatDuration(s.harshMin)}</dd>
        </div>
        <div className="rounded-xl bg-card p-3">
          <dt className="text-muted-foreground">Heat on body</dt>
          <dd className="text-lg font-bold text-foreground">{formatDuration(s.warmMin)}</dd>
        </div>
      </dl>
      {s.periods.length > 0 ? (
        <div>
          <p className="mb-1.5 text-sm font-medium text-foreground">When the sun hits this seat</p>
          <ul className="flex flex-col gap-1.5">
            {s.periods.slice(0, 6).map((p) => (
              <li key={p.start} className="flex items-center gap-2 text-sm">
                <span className="size-2.5 rounded-full" style={{ background: HEAT_STYLE[p.heat].color }} aria-hidden />
                <span className="font-medium text-foreground tabular-nums">
                  {analysis.samples[p.start].time} – {analysis.samples[p.end].time}
                </span>
                <span className="text-muted-foreground">({formatDuration(p.end - p.start + 1)})</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">No meaningful direct sun on this seat during the trip.</p>
      )}
    </div>
  )
}
