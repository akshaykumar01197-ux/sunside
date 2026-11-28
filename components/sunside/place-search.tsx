'use client'

import { useEffect, useId, useState } from 'react'
import useSWR from 'swr'
import { LocateFixed, MapPin, Loader2 } from 'lucide-react'
import type { Place } from '@/lib/journey'

const fetcher = (url: string) => fetch(url).then((r) => r.json())

type Props = {
  label: string
  value: Place | null
  onChange: (place: Place | null) => void
  bias?: Place | null
  allowLocate?: boolean
}

export function PlaceSearch({ label, value, onChange, bias, allowLocate }: Props) {
  const id = useId()
  const [text, setText] = useState(value?.name ?? '')
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const [locating, setLocating] = useState(false)
  const [locError, setLocError] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setQuery(text.trim()), 280)
    return () => clearTimeout(t)
  }, [text])

  const biasQs = bias ? `&lat=${bias.lat}&lon=${bias.lon}` : ''
  const shouldSearch = open && query.length >= 2 && query !== value?.name
  const { data, isLoading } = useSWR<{ places: Place[] }>(
    shouldSearch ? `/api/places?q=${encodeURIComponent(query)}${biasQs}` : null,
    fetcher,
    { keepPreviousData: true },
  )
  const places = shouldSearch ? (data?.places ?? []) : []

  function choose(place: Place) {
    onChange(place)
    setText(place.name)
    setOpen(false)
  }

  function locate() {
    setLocError(null)
    if (!('geolocation' in navigator)) {
      setLocError('Location is not supported on this device.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude, longitude } = pos.coords
        const outsideIndia = latitude < 6.5 || latitude > 35.7 || longitude < 68.1 || longitude > 97.5
        if (outsideIndia) {
          setLocating(false)
          setLocError('Your location is outside India. SunSide works for journeys within India only.')
          return
        }
        let place: Place = { id: 'me', name: 'My location', detail: '', lat: latitude, lon: longitude }
        try {
          const res = await fetch(`/api/places?reverse=1&lat=${latitude}&lon=${longitude}`)
          const json = (await res.json()) as { places: Place[] }
          if (json.places[0]) place = { ...json.places[0], lat: latitude, lon: longitude }
        } catch {}
        setLocating(false)
        choose(place)
      },
      () => {
        setLocating(false)
        setLocError('Location permission was denied. You can type the place instead.')
      },
      { enableHighAccuracy: true, timeout: 12000 },
    )
  }

  const listId = `${id}-list`

  return (
    <div className="relative flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
      </label>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            id={id}
            role="combobox"
            aria-expanded={open && places.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && places[active] ? `${id}-opt-${active}` : undefined}
            autoComplete="off"
            placeholder="Any city, town, village, ghat or hill station in India"
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setOpen(true)
              setActive(0)
              if (value) onChange(null)
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (!places.length) return
              if (e.key === 'ArrowDown') {
                e.preventDefault()
                setActive((a) => (a + 1) % places.length)
              } else if (e.key === 'ArrowUp') {
                e.preventDefault()
                setActive((a) => (a - 1 + places.length) % places.length)
              } else if (e.key === 'Enter') {
                if (e.nativeEvent.isComposing || e.keyCode === 229) return
                e.preventDefault()
                choose(places[active])
              } else if (e.key === 'Escape') setOpen(false)
            }}
            className="h-12 w-full rounded-xl border border-input bg-card pr-9 pl-9 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-primary"
          />
          {isLoading && shouldSearch && (
            <Loader2 className="absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin text-muted-foreground" aria-hidden />
          )}
        </div>
        {allowLocate && (
          <button
            type="button"
            onClick={locate}
            disabled={locating}
            className="flex h-12 shrink-0 items-center gap-2 rounded-xl border border-input bg-card px-3 text-sm font-medium text-foreground hover:bg-secondary disabled:opacity-60"
          >
            {locating ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <LocateFixed className="size-4" aria-hidden />}
            <span className="hidden sm:inline">Use my location</span>
            <span className="sr-only sm:hidden">Use my location</span>
          </button>
        )}
      </div>
      {value?.detail && <p className="truncate text-xs text-muted-foreground">{value.detail}</p>}
      {locError && <p className="text-xs text-destructive">{locError}</p>}

      {open && places.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute top-full right-0 left-0 z-[1000] mt-1 max-h-72 overflow-auto rounded-xl border border-border bg-popover p-1 shadow-lg"
        >
          {places.map((p, i) => (
            <li
              key={p.id + i}
              id={`${id}-opt-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseDown={(e) => {
                e.preventDefault()
                choose(p)
              }}
              onMouseEnter={() => setActive(i)}
              className={`cursor-pointer rounded-lg px-3 py-2 ${i === active ? 'bg-secondary' : ''}`}
            >
              <span className="flex items-center gap-2">
                <span className="truncate text-sm font-medium text-foreground">{p.name}</span>
                {p.kind && (
                  <span className="shrink-0 rounded-full bg-secondary px-2 py-0.5 text-[11px] font-medium text-secondary-foreground">
                    {p.kind}
                  </span>
                )}
              </span>
              {p.detail && <span className="block truncate text-xs text-muted-foreground">{p.detail}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
