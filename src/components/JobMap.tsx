import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { Job } from '../types'

interface JobMapProps {
  jobs: Job[]
  selectedJobId: number | null
  draftCoords: { lat: number; lng: number } | null
  onSelectJob: (job: Job) => void
  onPickLocation: (lat: number, lng: number) => void
}

const MODE_COLORS: Record<Job['work_mode'], string> = {
  Hybrid: '#0f766e',
  Onsite: '#b45309',
  Remote: '#1d4ed8',
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function JobMap({
  jobs,
  selectedJobId,
  draftCoords,
  onSelectJob,
  onPickLocation,
}: JobMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const markersLayerRef = useRef<L.LayerGroup | null>(null)
  const draftLayerRef = useRef<L.LayerGroup | null>(null)
  const onPickRef = useRef(onPickLocation)
  const onSelectRef = useRef(onSelectJob)

  useEffect(() => {
    onPickRef.current = onPickLocation
    onSelectRef.current = onSelectJob
  }, [onPickLocation, onSelectJob])

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current).setView([13.7563, 100.5018], 6)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map)

    const markersLayer = L.layerGroup().addTo(map)
    const draftLayer = L.layerGroup().addTo(map)

    map.on('click', (event: L.LeafletMouseEvent) => {
      onPickRef.current(
        Number(event.latlng.lat.toFixed(4)),
        Number(event.latlng.lng.toFixed(4)),
      )
    })

    mapRef.current = map
    markersLayerRef.current = markersLayer
    draftLayerRef.current = draftLayer

    return () => {
      map.remove()
      mapRef.current = null
      markersLayerRef.current = null
      draftLayerRef.current = null
    }
  }, [])

  useEffect(() => {
    const layer = markersLayerRef.current
    const map = mapRef.current
    if (!layer || !map) return

    layer.clearLayers()

    for (const job of jobs) {
      const isSelected = job.id === selectedJobId
      const color = MODE_COLORS[job.work_mode]
      const marker = L.circleMarker([job.latitude, job.longitude], {
        radius: isSelected ? 11 : 8,
        color: isSelected ? '#141a18' : '#ffffff',
        weight: isSelected ? 3 : 2,
        fillColor: color,
        fillOpacity: 0.92,
      })

      marker.bindPopup(
        `<strong>${escapeHtml(job.title)}</strong><br/>${escapeHtml(job.company)}<br/>${escapeHtml(job.location_name)} (${escapeHtml(job.work_mode)})${
          job.salary_range ? `<br/>${escapeHtml(job.salary_range)}` : ''
        }`,
      )

      marker.on('click', () => {
        onSelectRef.current(job)
      })

      marker.addTo(layer)
      if (isSelected) {
        map.flyTo([job.latitude, job.longitude], 11, { duration: 0.45 })
        marker.openPopup()
      }
    }
  }, [jobs, selectedJobId])

  useEffect(() => {
    const layer = draftLayerRef.current
    if (!layer) return

    layer.clearLayers()
    if (!draftCoords) return

    L.circleMarker([draftCoords.lat, draftCoords.lng], {
      radius: 9,
      color: '#d97706',
      weight: 3,
      dashArray: '4 4',
      fillColor: '#fef3c7',
      fillOpacity: 0.85,
    })
      .bindTooltip('Selected pin', { permanent: false })
      .addTo(layer)
  }, [draftCoords])

  return (
    <div
      ref={containerRef}
      className="isolate h-full w-full"
      aria-label="Interactive map of job locations"
    />
  )
}
