'use client'

import { Bus, Car, TrainFront } from 'lucide-react'
import type { Vehicle } from '@/lib/seats'

const OPTIONS: { value: Vehicle; label: string; Icon: typeof Bus }[] = [
  { value: 'bus', label: 'Bus', Icon: Bus },
  { value: 'train', label: 'Train', Icon: TrainFront },
  { value: 'car', label: 'Car / Cab', Icon: Car },
]

export function VehiclePicker({ value, onChange }: { value: Vehicle; onChange: (v: Vehicle) => void }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-foreground">How are you travelling?</legend>
      <div role="radiogroup" aria-label="Transport" className="grid grid-cols-3 gap-2">
        {OPTIONS.map(({ value: v, label, Icon }) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={value === v}
            onClick={() => onChange(v)}
            className={`flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
              value === v
                ? 'border-primary bg-primary text-primary-foreground'
                : 'border-input bg-card text-foreground hover:bg-secondary'
            }`}
          >
            <Icon className="size-4" aria-hidden />
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
