export type Vehicle = 'bus' | 'car' | 'train'

export type Seat = {
  id: string
  label: string
  row: number
  /** Metres from the left wall to the seat centre. */
  x: number
  /** Metres from the front of the cabin to the seat centre. */
  y: number
  side: 'left' | 'right'
  position: 'window' | 'middle' | 'aisle'
  /** Number of seats between this one and each wall (they partly block the beam). */
  seatsFromLeft: number
  seatsFromRight: number
  isDriver?: boolean
}

export type Cabin = {
  vehicle: Vehicle
  width: number
  length: number
  windowBottom: number
  windowTop: number
  faceHeight: number
  lapHeight: number
  frontGlass: boolean
  rearGlass: boolean
  seats: Seat[]
  /** Seat columns per row for drawing, `null` marks the aisle. */
  columns: (string | null)[]
  rows: number
  speedFactor: number
}

function buildRows(opts: {
  rows: number
  firstY: number
  pitch: number
  columns: { letter: string; x: number }[]
  width: number
}) {
  const seats: Seat[] = []
  const xs = opts.columns.map((c) => c.x)
  for (let r = 0; r < opts.rows; r++) {
    opts.columns.forEach((c, i) => {
      const side = c.x < opts.width / 2 ? 'left' : 'right'
      const sameSide = opts.columns.filter((o) => (o.x < opts.width / 2 ? 'left' : 'right') === side)
      const idxInSide = side === 'left' ? i : opts.columns.length - 1 - i
      const position: Seat['position'] =
        idxInSide === 0 ? 'window' : idxInSide === sameSide.length - 1 ? 'aisle' : 'middle'
      seats.push({
        id: `${r + 1}${c.letter}`,
        label: `${r + 1}${c.letter}`,
        row: r,
        x: c.x,
        y: opts.firstY + r * opts.pitch,
        side,
        position,
        seatsFromLeft: xs.filter((x) => x < c.x).length,
        seatsFromRight: xs.filter((x) => x > c.x).length,
      })
    })
  }
  return seats
}

const DRIVES_ON_LEFT = new Set([
  'IN', 'GB', 'IE', 'AU', 'NZ', 'JP', 'ZA', 'PK', 'BD', 'LK', 'NP', 'BT', 'MY', 'SG', 'TH', 'ID', 'KE', 'UG', 'TZ',
  'ZM', 'ZW', 'MW', 'MZ', 'BW', 'NA', 'HK', 'MO', 'CY', 'MT', 'JM', 'TT', 'BS', 'BB', 'GY', 'SR', 'MU', 'FJ', 'BN',
])

export function buildCabin(vehicle: Vehicle, countryCode?: string): Cabin {
  if (vehicle === 'car') {
    const driverOnRight = countryCode ? DRIVES_ON_LEFT.has(countryCode.toUpperCase()) : false
    const seats: Seat[] = [
      { id: 'FL', label: driverOnRight ? 'Front left' : 'Driver', row: 0, x: 0.42, y: 1.05, side: 'left', position: 'window', seatsFromLeft: 0, seatsFromRight: 1 },
      { id: 'FR', label: driverOnRight ? 'Driver' : 'Front right', row: 0, x: 1.08, y: 1.05, side: 'right', position: 'window', seatsFromLeft: 1, seatsFromRight: 0 },
      { id: 'RL', label: 'Rear left', row: 1, x: 0.38, y: 1.95, side: 'left', position: 'window', seatsFromLeft: 0, seatsFromRight: 2 },
      { id: 'RM', label: 'Rear middle', row: 1, x: 0.75, y: 1.95, side: 'left', position: 'middle', seatsFromLeft: 1, seatsFromRight: 1 },
      { id: 'RR', label: 'Rear right', row: 1, x: 1.12, y: 1.95, side: 'right', position: 'window', seatsFromLeft: 2, seatsFromRight: 0 },
    ]
    seats.forEach((s) => (s.isDriver = s.label === 'Driver'))
    return {
      vehicle, width: 1.5, length: 2.6, windowBottom: 0.85, windowTop: 1.3, faceHeight: 1.05, lapHeight: 0.6,
      frontGlass: true, rearGlass: true, seats, columns: [], rows: 2, speedFactor: 1,
    }
  }

  if (vehicle === 'train') {
    const columns = [
      { letter: 'A', x: 0.35 }, { letter: 'B', x: 0.85 }, { letter: 'C', x: 1.35 },
      { letter: 'D', x: 2.15 }, { letter: 'E', x: 2.65 },
    ]
    return {
      vehicle, width: 3.0, length: 11, windowBottom: 0.85, windowTop: 1.75, faceHeight: 1.2, lapHeight: 0.65,
      frontGlass: false, rearGlass: false, rows: 12, columns: ['A', 'B', 'C', null, 'D', 'E'],
      seats: buildRows({ rows: 12, firstY: 0.8, pitch: 0.85, columns, width: 3.0 }), speedFactor: 0.9,
    }
  }

  const columns = [
    { letter: 'A', x: 0.32 }, { letter: 'B', x: 0.8 }, { letter: 'C', x: 1.7 }, { letter: 'D', x: 2.18 },
  ]
  return {
    vehicle, width: 2.5, length: 10.5, windowBottom: 1.0, windowTop: 1.95, faceHeight: 1.3, lapHeight: 0.8,
    frontGlass: true, rearGlass: false, rows: 10, columns: ['A', 'B', null, 'C', 'D'],
    seats: buildRows({ rows: 10, firstY: 2.2, pitch: 0.8, columns, width: 2.5 }), speedFactor: 1.3,
  }
}

export type SeatLight = { face: number; body: number }

const smooth = (v: number) => Math.max(0, Math.min(1, v))

/** How strongly a sun beam reaching height `h` at horizontal distance `path` passes through the window band. */
function throughWindow(h: number, path: number, tanAlt: number, bottom: number, top: number) {
  const atWall = h + path * tanAlt
  const soft = 0.12
  return smooth((top - atWall) / soft + 0.5) * smooth((atWall - bottom) / soft + 0.5)
}

/**
 * Light on one seat for a sun direction relative to the vehicle.
 * `rel` is the sun's bearing relative to the heading (0 = straight ahead, 90 = right side).
 */
export function seatLight(cabin: Cabin, seat: Seat, rel: number, altitude: number): SeatLight {
  if (altitude <= 0) return { face: 0, body: 0 }
  const a = (Math.max(altitude, 0.5) * Math.PI) / 180
  const tanAlt = Math.tan(a)
  const haze = altitude < 4 ? altitude / 4 : 1
  const r = (rel * Math.PI) / 180
  const sx = Math.sin(r)
  const sy = Math.cos(r)

  let face = 0
  let body = 0
  const consider = (dist: number, component: number, blockers: number) => {
    if (component <= 0.05) return
    const path = dist / component
    if (path > cabin.length) return
    const incidence = 0.35 + 0.65 * component
    const intensity = haze * incidence
    face = Math.max(face, intensity * throughWindow(cabin.faceHeight, path, tanAlt, cabin.windowBottom, cabin.windowTop) * 0.62 ** blockers)
    body = Math.max(body, intensity * throughWindow(cabin.lapHeight, path, tanAlt, cabin.windowBottom - 0.25, cabin.windowTop) * 0.8 ** blockers)
  }

  if (sx > 0) consider(cabin.width - seat.x, sx, seat.seatsFromRight)
  else consider(seat.x, -sx, seat.seatsFromLeft)
  if (cabin.frontGlass && sy > 0) consider(seat.y, sy, seat.row)
  if (cabin.rearGlass && sy < 0) consider(cabin.length - seat.y, -sy, cabin.rows - 1 - seat.row)

  return { face, body }
}

export type Heat = 'harsh' | 'warm' | 'bright' | 'shade' | 'night'

export function heatOf(light: SeatLight, altitude: number): Heat {
  if (altitude <= 0) return 'night'
  if (light.face > 0.45) return 'harsh'
  if (light.face > 0.2 || light.body > 0.35) return 'warm'
  if (light.face > 0.06 || light.body > 0.1) return 'bright'
  return 'shade'
}

export const HEAT_STYLE: Record<Heat, { label: string; short: string; color: string; text: string }> = {
  harsh: { label: 'Harsh sun on your face', short: 'Harsh sun', color: '#dc2626', text: '#ffffff' },
  warm: { label: 'Hot on body or lap, not the face', short: 'Warm', color: '#f97316', text: '#ffffff' },
  bright: { label: 'Some light, little heat', short: 'Bright', color: '#facc15', text: '#1c1917' },
  shade: { label: 'Shade — no direct sun', short: 'Shade', color: '#0f766e', text: '#ffffff' },
  night: { label: 'Sun is down', short: 'Night', color: '#57534e', text: '#ffffff' },
}
