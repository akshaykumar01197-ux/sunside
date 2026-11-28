import { Sun } from 'lucide-react'
import { SunsideApp } from '@/components/sunside/sunside-app'
import { HeatLegend } from '@/components/sunside/seat-map'

export default function Page() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-2xl bg-foreground text-amber-400">
            <Sun className="size-6" aria-hidden />
          </span>
          <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl">SunSide</h1>
        </div>
        <p className="max-w-2xl text-pretty text-lg text-muted-foreground">
          Find the seat where the sun won&apos;t bother you — on any bus, train or car, between any two places in India — cities, towns, villages, ghats and hill stations.
        </p>
        <HeatLegend />
      </header>
      <SunsideApp />
    </main>
  )
}
