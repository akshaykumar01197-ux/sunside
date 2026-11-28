'use client'

export type Time12 = { hour: number; minute: number; period: 'AM' | 'PM' }

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1)
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5)

const selectClass =
  'h-12 rounded-xl border border-input bg-card px-3 text-base text-foreground focus-visible:outline-2 focus-visible:outline-primary'

export function TimePicker({ value, onChange }: { value: Time12; onChange: (t: Time12) => void }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 text-sm font-medium text-foreground">Departure time</legend>
      <div className="flex items-center gap-2">
        <label className="sr-only" htmlFor="dep-hour">
          Hour
        </label>
        <select
          id="dep-hour"
          className={selectClass}
          value={value.hour}
          onChange={(e) => onChange({ ...value, hour: Number(e.target.value) })}
        >
          {HOURS.map((h) => (
            <option key={h} value={h}>
              {h}
            </option>
          ))}
        </select>
        <span aria-hidden className="font-semibold text-muted-foreground">
          :
        </span>
        <label className="sr-only" htmlFor="dep-minute">
          Minute
        </label>
        <select
          id="dep-minute"
          className={selectClass}
          value={value.minute}
          onChange={(e) => onChange({ ...value, minute: Number(e.target.value) })}
        >
          {MINUTES.map((m) => (
            <option key={m} value={m}>
              {String(m).padStart(2, '0')}
            </option>
          ))}
        </select>
        <div role="radiogroup" aria-label="AM or PM" className="flex h-12 overflow-hidden rounded-xl border border-input">
          {(['AM', 'PM'] as const).map((p) => (
            <button
              key={p}
              type="button"
              role="radio"
              aria-checked={value.period === p}
              onClick={() => onChange({ ...value, period: p })}
              className={`px-4 text-sm font-semibold transition-colors ${
                value.period === p ? 'bg-primary text-primary-foreground' : 'bg-card text-muted-foreground hover:bg-secondary'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>
    </fieldset>
  )
}
