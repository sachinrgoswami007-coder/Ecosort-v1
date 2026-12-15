'use client'
import React, { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { CleaningEvent, Group, KdmcDropoffCenter } from '@/shared/types'
import { formatDateTime } from '@/shared/utils'

export interface MapMarkerSelection {
  kind: 'event' | 'group' | 'center'
  id: string
}

interface InteractiveDriveMapProps {
  center: { latitude: number; longitude: number }
  radiusKm: number
  events: (CleaningEvent & { distance?: number; isCurated?: boolean })[]
  groups: (Group & { distance?: number })[]
  centers: (KdmcDropoffCenter & { distance?: number })[]
  showGroups: boolean
  showCenters: boolean
  selected: MapMarkerSelection | null
  onSelect: (sel: MapMarkerSelection) => void
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

export default function InteractiveDriveMap({
  center,
  radiusKm,
  events,
  groups,
  centers,
  showGroups,
  showCenters,
  selected,
  onSelect,
}: InteractiveDriveMapProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const layerGroupRef = useRef<L.LayerGroup | null>(null)
  const markerLookupRef = useRef<Record<string, L.Marker>>({})

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [center.latitude, center.longitude],
      zoom: 12,
      zoomControl: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    const layerGroup = L.layerGroup().addTo(map)
    mapRef.current = map
    layerGroupRef.current = layerGroup

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Recenter when user location changes
  useEffect(() => {
    if (!mapRef.current) return
    mapRef.current.setView([center.latitude, center.longitude], 12, { animate: true })
  }, [center.latitude, center.longitude])

  // Render markers and radius circle
  useEffect(() => {
    const map = mapRef.current
    const layerGroup = layerGroupRef.current
    if (!map || !layerGroup) return

    layerGroup.clearLayers()
    markerLookupRef.current = {}

    // Search radius circle (only if finite radius <= 100 km)
    if (radiusKm > 0 && radiusKm <= 100) {
      L.circle([center.latitude, center.longitude], {
        radius: radiusKm * 1000,
        color: '#15803d',
        weight: 1.5,
        opacity: 0.45,
        fillColor: '#22c55e',
        fillOpacity: 0.06,
      }).addTo(layerGroup)
    }

    // User location marker
    const userIcon = L.divIcon({
      className: 'ecosort-user-marker',
      html: `<div style="position:relative;width:18px;height:18px;">
        <span style="position:absolute;inset:-6px;border-radius:9999px;background:rgba(37,99,235,0.28);"></span>
        <span style="position:relative;display:block;width:18px;height:18px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(0,0,0,0.35);"></span>
      </div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    })

    L.marker([center.latitude, center.longitude], { icon: userIcon, zIndexOffset: 500 })
      .bindPopup('<div style="font-family:sans-serif;font-size:13px;"><strong>Your Location</strong></div>')
      .addTo(layerGroup)

    // Cleaning Drive markers
    events.forEach((ev) => {
      if (!ev.latitude || !ev.longitude) return
      const isLive = ev.status === 'ongoing'
      const isSelected = selected?.kind === 'event' && selected.id === ev.id
      const bg = isLive ? '#16a34a' : '#15803d'
      const ring = isSelected ? '0 0 0 4px #fde047, 0 6px 14px rgba(0,0,0,0.35)' : '0 3px 10px rgba(0,0,0,0.3)'

      const icon = L.divIcon({
        className: 'ecosort-drive-marker',
        html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:34px;height:34px;border-radius:9999px;background:${bg};color:#fff;border:2.5px solid #fff;box-shadow:${ring};font-size:15px;font-weight:700;">
          🧹
          ${isLive ? '<span style="position:absolute;top:-3px;right:-3px;width:11px;height:11px;border-radius:9999px;background:#ef4444;border:2px solid #fff;"></span>' : ''}
        </div>`,
        iconSize: [34, 34],
        iconAnchor: [17, 17],
        popupAnchor: [0, -16],
      })

      const distLabel = ev.distance !== undefined ? ` • ${ev.distance.toFixed(1)} km away` : ''
      const statusBadge = isLive
        ? '<span style="display:inline-block;padding:2px 7px;border-radius:9999px;background:#dcfce7;color:#15803d;font-size:11px;font-weight:700;">LIVE NOW</span>'
        : '<span style="display:inline-block;padding:2px 7px;border-radius:9999px;background:#dbeafe;color:#1d4ed8;font-size:11px;font-weight:600;">UPCOMING</span>'

      const actionLink = ev.isCurated
        ? `<a href="/dashboard/drives" style="display:inline-block;margin-top:8px;padding:5px 10px;background:#15803d;color:#fff;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">Explore Drives</a>`
        : `<a href="/dashboard/drives/${encodeURIComponent(ev.id)}" style="display:inline-block;margin-top:8px;padding:5px 10px;background:#15803d;color:#fff;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">View Drive Details</a>`

      const popupHtml = `
        <div style="font-family:system-ui,sans-serif;min-width:210px;max-width:260px;">
          <div style="margin-bottom:6px;">${statusBadge}</div>
          <div style="font-weight:700;color:#14532d;font-size:14px;margin-bottom:4px;">${escapeHtml(ev.title)}</div>
          <div style="font-size:12px;color:#4b5563;margin-bottom:2px;">📍 ${escapeHtml(ev.location_name)}${distLabel}</div>
          <div style="font-size:12px;color:#4b5563;margin-bottom:2px;">🕒 ${escapeHtml(formatDateTime(ev.event_date))}</div>
          <div style="font-size:12px;color:#4b5563;">👥 ${ev.participant_count}/${ev.max_participants} participants</div>
          ${actionLink}
        </div>
      `

      const marker = L.marker([ev.latitude, ev.longitude], { icon, zIndexOffset: isSelected ? 400 : 200 })
        .bindPopup(popupHtml)
        .on('click', () => onSelect({ kind: 'event', id: ev.id }))
        .addTo(layerGroup)

      markerLookupRef.current[`event:${ev.id}`] = marker
    })

    // Community Group markers
    if (showGroups) {
      groups.forEach((gr) => {
        if (!gr.latitude || !gr.longitude) return
        const isSelected = selected?.kind === 'group' && selected.id === gr.id
        const ring = isSelected ? '0 0 0 4px #fde047, 0 6px 14px rgba(0,0,0,0.35)' : '0 3px 10px rgba(0,0,0,0.28)'
        const icon = L.divIcon({
          className: 'ecosort-group-marker',
          html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#7c3aed;color:#fff;border:2px solid #fff;box-shadow:${ring};font-size:13px;">👥</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          popupAnchor: [0, -14],
        })

        const popupHtml = `
          <div style="font-family:system-ui,sans-serif;min-width:190px;">
            <div style="font-size:11px;font-weight:700;color:#7c3aed;margin-bottom:3px;">ECO GROUP</div>
            <div style="font-weight:700;color:#1f2937;font-size:14px;margin-bottom:4px;">${escapeHtml(gr.name)}</div>
            <div style="font-size:12px;color:#4b5563;margin-bottom:6px;">📍 ${escapeHtml(gr.location_name || 'Community Group')} • ${gr.member_count} members</div>
            <a href="/dashboard/community/${encodeURIComponent(gr.id)}" style="display:inline-block;padding:5px 10px;background:#7c3aed;color:#fff;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">Open Group</a>
          </div>
        `

        const marker = L.marker([gr.latitude, gr.longitude], { icon, zIndexOffset: 150 })
          .bindPopup(popupHtml)
          .on('click', () => onSelect({ kind: 'group', id: gr.id }))
          .addTo(layerGroup)

        markerLookupRef.current[`group:${gr.id}`] = marker
      })
    }

    // KDMC Drop-off Center markers
    if (showCenters) {
      centers.forEach((c) => {
        const isSelected = selected?.kind === 'center' && selected.id === c.id
        const ring = isSelected ? '0 0 0 4px #fde047, 0 6px 14px rgba(0,0,0,0.35)' : '0 3px 10px rgba(0,0,0,0.28)'
        const icon = L.divIcon({
          className: 'ecosort-center-marker',
          html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#0284c7;color:#fff;border:2px solid #fff;box-shadow:${ring};font-size:13px;">♻️</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15],
          popupAnchor: [0, -14],
        })

        const popupHtml = `
          <div style="font-family:system-ui,sans-serif;min-width:210px;max-width:260px;">
            <div style="font-size:11px;font-weight:700;color:#0284c7;margin-bottom:3px;">KDMC DROP-OFF CENTER</div>
            <div style="font-weight:700;color:#0f172a;font-size:14px;margin-bottom:4px;">${escapeHtml(c.name)}</div>
            <div style="font-size:12px;color:#4b5563;margin-bottom:2px;">📍 ${escapeHtml(c.address)}</div>
            <div style="font-size:12px;color:#4b5563;margin-bottom:4px;">🕒 ${escapeHtml(c.timings)}</div>
            <div style="font-size:11px;color:#0369a1;">Accepts: ${escapeHtml(c.accepted.join(', '))}</div>
          </div>
        `

        const marker = L.marker([c.latitude, c.longitude], { icon, zIndexOffset: 120 })
          .bindPopup(popupHtml)
          .on('click', () => onSelect({ kind: 'center', id: c.id }))
          .addTo(layerGroup)

        markerLookupRef.current[`center:${c.id}`] = marker
      })
    }
  }, [center.latitude, center.longitude, radiusKm, events, groups, centers, showGroups, showCenters, selected, onSelect])

  // Fly to selected marker
  useEffect(() => {
    const map = mapRef.current
    if (!map || !selected) return
    const key = `${selected.kind}:${selected.id}`
    const marker = markerLookupRef.current[key]
    if (marker) {
      const latLng = marker.getLatLng()
      map.flyTo(latLng, 14, { duration: 0.7 })
      marker.openPopup()
    }
  }, [selected])

  return (
    <div
      ref={containerRef}
      className="w-full h-[430px] lg:h-[520px] rounded-2xl overflow-hidden border border-green-200 shadow-sm z-0"
    />
  )
}
