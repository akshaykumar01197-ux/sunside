'use client'

import { ChevronDown } from 'lucide-react'
import type { Analysis } from '@/lib/journey'
import { type Heat, HEAT_STYLE } from '@/lib/seats'
import { compass, formatDuration } from '@/lib/sun'

function SideStrip({ analysis, side }: { analysis: Analysis; side: 'left' | 'right' }) {
  const seatIndex = analysis.seats.findIndex((s) => s.seat.side === side && s.seat.position === 'window')
  const n = analysis.samples.length
  const step = Math.max(1, Math.ceil(n / 180))
  const cells: Heat[] = []
  for (let i = 0; i < n; i += step) cells.push(analysis.samples[i].heat[seatIndex])
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 shrink-0 text-xs font-medium text-muted-foreground capitalize">{side} window</span>
      <div className="flex h-6 flex-1 overflow-hidden rounded-md" role="img" aria-label={`Sun timeline for the ${side} window seat`}>
        {cells.map((h, i) => (
          <div key={i} className="h-full flex-1" style={{ background: HEAT_STYLE[h].color }} />
        ))}
      </div>
    </div>
  )
}

export function MoreDetails({ analysis, distanceKm }: { analysis: Analysis; distanceKm: number }) {
  const { samples } = analysis
  const ranked = [...analysis.seats].sort((a, b) => a.score - b.score)

  return (
    <details className="group rounded-2xl border border-border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 font-semibold text-foreground [&::-webkit-details-marker]:hidden">
        Read more details
        <ChevronDown className="size-5 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="flex flex-col gap-6 border-t border-border p-5 text-sm leading-relaxed">
        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-foreground">Sun timeline by side</h3>
          <SideStrip analysis={analysis} side="left" />
          <SideStrip analysis={analysis} side="right" />
          <div className="flex justify-between pl-27 text-xs text-muted-foreground tabular-nums">
            <span>{samples[0].time}</span>
            <span>{samples[samples.length - 1].time}</span>
          </div>
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-foreground">When the road turns and the sun changes side</h3>
          {analysis.sideSwitches.length ? (
            <ul className="flex flex-col gap-1.5">
              {analysis.sideSwitches.slice(0, 10).map((s) => (
                <li key={s.index} className="text-muted-foreground">
                  <span className="font-medium text-foreground tabular-nums">{samples[s.index].time}</span> — road heads{' '}
                  {compass(s.heading)}, sun moves to the <span className="font-medium text-foreground">{s.to}</span> side.
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">The sun stays on the same side for the whole trip.</p>
          )}
        </section>

        <section className="flex flex-col gap-2">
          <h3 className="font-semibold text-foreground">All seats, coolest first</h3>
          <div className="overflow-x-auto">
            <table className="w-full min-w-md text-left">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th className="py-1.5 font-medium">Seat</th>
                  <th className="py-1.5 font-medium">Sun on face</th>
                  <th className="py-1.5 font-medium">Heat on body</th>
                  <th className="py-1.5 font-medium">Overall</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((s) => (
                  <tr key={s.seat.id} className="border-t border-border">
                    <td className="py-1.5 font-medium text-foreground">{s.seat.label}</td>
                    <td className="py-1.5 tabular-nums">{formatDuration(s.harshMin)}</td>
                    <td className="py-1.5 tabular-nums">{formatDuration(s.warmMin)}</td>
                    <td className="py-1.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="size-2.5 rounded-full" style={{ background: HEAT_STYLE[s.overall].color }} aria-hidden />
                        {HEAT_STYLE[s.overall].short}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex flex-col gap-2 text-muted-foreground">
          <h3 className="font-semibold text-foreground">How this is worked out</h3>
          <p>
            The route follows real roads from OpenStreetMap ({Math.round(distanceKm)} km), so every curve and turn is
            included. Travel time is estimated automatically from road speeds — buses are slower to allow for stops, and
            trains are estimated along the same corridor.
          </p>
          <p>
            For every minute of the trip we calculate where the sun is in the sky, which way the vehicle is facing, and
            whether the sunbeam passes through the window band at face height or lap height for each seat. Low sun
            reaches deep into the cabin (even the aisle and far side), high sun only warms laps of window seats, and sun
            almost overhead is blocked by the roof. Clouds, curtains, tinted glass and trees are not included.
          </p>
        </section>
      </div>
    </details>
  )
}
