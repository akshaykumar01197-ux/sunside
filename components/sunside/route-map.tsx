'use client'

import 'leaflet/dist/leaflet.css'
import L from 'leaflet'
import { useEffect, useMemo } from 'react'
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, useMap } from 'react-leaflet'
import type { Sample } from '@/lib/journey'

function FitBounds({ coords }: { coords: [number, number][] }) {
  const map = useMap()
  useEffect(() => {
    if (!coords.length) return
    map.fitBounds(L.latLngBounds(coords.map(([lon, lat]) => [lat, lon])), { padding: [24, 24] })
  }, [coords, map])
  return null
}

function sunRay(sample: Sample, km: number): [number, number][] {
  const a = (sample.azimuth * Math.PI) / 180
  const dLat = (km / 111) * Math.cos(a)
  const dLon = (km / (111 * Math.cos((sample.lat * Math.PI) / 180))) * Math.sin(a)
  return [
    [sample.lat, sample.lon],
    [sample.lat + dLat, sample.lon + dLon],
  ]
}

export default function RouteMap({
  coords,
  sample,
  spanKm,
}: {
  coords: [number, number][]
  sample: Sample
  spanKm: number
}) {
  const line = useMemo(() => coords.map(([lon, lat]) => [lat, lon] as [number, number]), [coords])
  const icon = useMemo(
    () =>
      L.divIcon({
        className: '',
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        html: `<div style="width:34px;height:34px;border-radius:999px;background:#1c1917;display:grid;place-items:center;box-shadow:0 2px 8px rgba(0,0,0,.35);transform:rotate(${sample.heading}deg)"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M12 2 20 21 12 16 4 21Z"/></svg></div>`,
      }),
    [sample.heading],
  )

  return (
    <MapContainer
      center={[sample.lat, sample.lon]}
      zoom={8}
      scrollWheelZoom={false}
      className="h-full w-full"
      attributionControl
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <FitBounds coords={coords} />
      <Polyline positions={line} pathOptions={{ color: '#0f766e', weight: 5, opacity: 0.85 }} />
      <CircleMarker center={line[0]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#0f766e', fillOpacity: 1 }} />
      <CircleMarker center={line[line.length - 1]} radius={7} pathOptions={{ color: '#fff', weight: 2, fillColor: '#dc2626', fillOpacity: 1 }} />
      {sample.altitude > 0 && (
        <Polyline
          positions={sunRay(sample, Math.max(2, spanKm * 0.12))}
          pathOptions={{ color: '#f59e0b', weight: 4, dashArray: '2 8', lineCap: 'round' }}
        />
      )}
      <Marker position={[sample.lat, sample.lon]} icon={icon} />
    </MapContainer>
  )
}
