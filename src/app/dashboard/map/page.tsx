'use client'
import React, { useState, useEffect, useMemo, useCallback } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useLocation } from '@/frontend/hooks/useLocation'
import { isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { EmptyState } from '@/frontend/components/ui/EmptyState'
import { Badge } from '@/frontend/components/ui/Badge'
import { calculateDistance, formatDateTime } from '@/shared/utils'
import {
  CURATED_CLEANING_DRIVES,
  KDMC_CENTER_COORDS,
  KDMC_DROPOFF_CENTERS,
} from '@/shared/data/kdmcData'
import type { CleaningEvent, Group, KdmcDropoffCenter } from '@/shared/types'
import type { MapMarkerSelection } from '@/frontend/components/map/InteractiveDriveMap'
import {
  Map as MapIcon, MapPin, CalendarCheck, Users, Search,
  Navigation, Radio, Building2, Compass, Layers, ArrowRight,
} from 'lucide-react'
import toast from 'react-hot-toast'

const InteractiveDriveMap = dynamic(
  () => import('@/frontend/components/map/InteractiveDriveMap'),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[430px] lg:h-[520px] rounded-2xl bg-green-50 border border-green-200 flex items-center justify-center">
        <LoadingSpinner text="Loading interactive map..." />
      </div>
    ),
  }
)

type FilterTab = 'all' | 'live' | 'groups' | 'centers'

export default function MapPage() {
  const { location, loading: locLoading, permissionDenied, setManualLocation } = useLocation()
  const supabase = useMemo(() => createClient(), [])
  const [dbEvents, setDbEvents] = useState<CleaningEvent[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [maxDistance, setMaxDistance] = useState(99999)
  const [activeTab, setActiveTab] = useState<FilterTab>('all')
  const [showCuratedDrives, setShowCuratedDrives] = useState(true)
  const [showCentersOnMap, setShowCentersOnMap] = useState(true)
  const [showGroupsOnMap, setShowGroupsOnMap] = useState(true)
  const [selected, setSelected] = useState<MapMarkerSelection | null>(null)
  const [manualLat, setManualLat] = useState('')
  const [manualLng, setManualLng] = useState('')

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const id = setTimeout(() => setLoading(false), 0)
      return () => clearTimeout(id)
    }
    const fetchData = async () => {
      try {
        const [evRes, grRes] = await Promise.all([
          supabase
            .from('cleaning_events')
            .select('*')
            .in('status', ['upcoming', 'ongoing'])
            .gte('event_date', new Date().toISOString()),
          supabase.from('groups').select('*').eq('is_public', true),
        ])
        setDbEvents(evRes.data || [])
        setGroups(grRes.data || [])
      } catch {
        // Fallback cleanly if Supabase is not configured yet
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [supabase])

  const effectiveLocation = useMemo(
    () => location || KDMC_CENTER_COORDS,
    [location]
  )

  const combinedEvents = useMemo(() => {
    const liveMarked = dbEvents.map((e) => ({ ...e, isCurated: false }))
    const curatedMarked = showCuratedDrives
      ? CURATED_CLEANING_DRIVES.map((e) => ({ ...e, isCurated: true }))
      : []
    return [...liveMarked, ...curatedMarked]
  }, [dbEvents, showCuratedDrives])

  const withDistance = useCallback(
    <T extends { latitude?: number | null; longitude?: number | null }>(items: T[]) => {
      return items
        .map((item) => ({
          ...item,
          distance:
            item.latitude && item.longitude
              ? calculateDistance(
                  effectiveLocation.latitude,
                  effectiveLocation.longitude,
                  item.latitude,
                  item.longitude
                )
              : undefined,
        }))
        .filter((item) => item.distance === undefined || item.distance <= maxDistance)
        .sort((a, b) => (a.distance ?? 9999) - (b.distance ?? 9999))
    },
    [effectiveLocation.latitude, effectiveLocation.longitude, maxDistance]
  )

  const nearbyEvents = useMemo(() => {
    const q = search.toLowerCase()
    return withDistance(combinedEvents).filter((e) => {
      const matchesSearch =
        e.title.toLowerCase().includes(q) ||
        e.location_name.toLowerCase().includes(q) ||
        (e.cleaning_type || '').toLowerCase().includes(q)
      if (!matchesSearch) return false
      if (activeTab === 'live') return e.status === 'ongoing'
      return true
    })
  }, [combinedEvents, withDistance, search, activeTab])

  const nearbyGroups = useMemo(() => {
    const q = search.toLowerCase()
    return withDistance(groups).filter(
      (g) =>
        g.name.toLowerCase().includes(q) ||
        (g.location_name || '').toLowerCase().includes(q)
    )
  }, [groups, withDistance, search])

  const nearbyCenters: (KdmcDropoffCenter & { distance?: number })[] = useMemo(() => {
    const q = search.toLowerCase()
    return withDistance(KDMC_DROPOFF_CENTERS).filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.accepted.some((a) => a.toLowerCase().includes(q))
    )
  }, [withDistance, search])

  const jumpToKdmc = () => {
    setManualLocation(KDMC_CENTER_COORDS.latitude, KDMC_CENTER_COORDS.longitude)
    setMaxDistance(25)
    toast.success('Map centered on Kalyan-Dombivli (KDMC)')
  }

  const handleManualCoords = () => {
    if (!manualLat || !manualLng) return
    setManualLocation(parseFloat(manualLat), parseFloat(manualLng))
    toast.success('Updated map location')
  }

  const liveCount = combinedEvents.filter((e) => e.status === 'ongoing').length

  return (
    <DashboardLayout>
      <div className="page-container">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="section-title mb-1 flex items-center gap-2">
              <MapIcon className="h-7 w-7 text-green-700" /> Live Cleaning Drive Map
            </h2>
            <p className="text-sm text-gray-600">
              Discover active & upcoming cleanup drives, eco groups, and KDMC recycling centers near you.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={jumpToKdmc}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5"
            >
              <Compass className="h-4 w-4 text-green-700" /> Focus KDMC Region
            </button>
            <Link href="/dashboard/drives" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
              <CalendarCheck className="h-4 w-4" /> All Drives
            </Link>
          </div>
        </div>

        {/* Location Notice */}
        {permissionDenied && (
          <div className="card bg-amber-50 border-amber-200 mb-4 animate-fade-in">
            <p className="text-sm text-amber-800 mb-2">
              📍 Browser location permission is off. Enter your coordinates manually or click &ldquo;Focus KDMC Region&rdquo;:
            </p>
            <div className="flex flex-wrap gap-2 items-end">
              <input
                type="number"
                step="any"
                placeholder="Latitude (e.g. 19.2403)"
                value={manualLat}
                onChange={(e) => setManualLat(e.target.value)}
                className="input-field text-sm flex-1 min-w-36"
              />
              <input
                type="number"
                step="any"
                placeholder="Longitude (e.g. 73.1305)"
                value={manualLng}
                onChange={(e) => setManualLng(e.target.value)}
                className="input-field text-sm flex-1 min-w-36"
              />
              <button onClick={handleManualCoords} className="btn-primary text-sm py-2.5 px-4 flex items-center gap-1">
                <Navigation className="h-4 w-4" /> Apply
              </button>
            </div>
          </div>
        )}

        {/* Search & Map Layer Controls */}
        <div className="card p-4 mb-6">
          <div className="flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-52">
              <Search className="absolute left-3 top-3 h-5 w-5 text-gray-400" />
              <input
                type="text"
                placeholder="Search drives, areas, Kalyan, Dombivli..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-field pl-11"
              />
            </div>
            <select
              value={maxDistance}
              onChange={(e) => setMaxDistance(Number(e.target.value))}
              className="input-field w-auto"
            >
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={25}>Within 25 km</option>
              <option value={50}>Within 50 km</option>
              <option value={100}>Within 100 km</option>
              <option value={99999}>Any distance</option>
            </select>
          </div>

          {/* Layer Toggles & Legend */}
          <div className="flex flex-wrap items-center justify-between gap-3 mt-3 pt-3 border-t border-green-100 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              <span className="font-semibold text-gray-600 flex items-center gap-1">
                <Layers className="h-3.5 w-3.5" /> Map Layers:
              </span>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-gray-700">
                <input
                  type="checkbox"
                  checked={showCuratedDrives}
                  onChange={(e) => setShowCuratedDrives(e.target.checked)}
                  className="rounded text-green-600"
                />
                <span>Include KDMC Curated Drives</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-gray-700">
                <input
                  type="checkbox"
                  checked={showGroupsOnMap}
                  onChange={(e) => setShowGroupsOnMap(e.target.checked)}
                  className="rounded text-purple-600"
                />
                <span>Eco Groups ({nearbyGroups.length})</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-gray-700">
                <input
                  type="checkbox"
                  checked={showCentersOnMap}
                  onChange={(e) => setShowCentersOnMap(e.target.checked)}
                  className="rounded text-sky-600"
                />
                <span>KDMC Drop-Off Centers ({nearbyCenters.length})</span>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-gray-600">
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-green-600 inline-block" /> Drive</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Live Now ({liveCount})</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-purple-600 inline-block" /> Group</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" /> KDMC Center</span>
              <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-blue-600 inline-block" /> You</span>
            </div>
          </div>
        </div>

        {locLoading || loading ? (
          <LoadingSpinner text="Loading live cleaning drive map..." />
        ) : (
          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Interactive Map */}
            <div className="lg:col-span-7">
              <InteractiveDriveMap
                center={effectiveLocation}
                radiusKm={maxDistance}
                events={nearbyEvents}
                groups={nearbyGroups}
                centers={nearbyCenters}
                showGroups={showGroupsOnMap}
                showCenters={showCentersOnMap}
                selected={selected}
                onSelect={setSelected}
              />
            </div>

            {/* Interactive Directory Sidebar */}
            <div className="lg:col-span-5 space-y-4">
              {/* Tabs */}
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {[
                  { key: 'all' as const, label: `Drives (${nearbyEvents.length})` },
                  { key: 'live' as const, label: `Live (${liveCount})` },
                  { key: 'groups' as const, label: `Groups (${nearbyGroups.length})` },
                  { key: 'centers' as const, label: `KDMC Centers (${nearbyCenters.length})` },
                ].map((t) => (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                      activeTab === t.key
                        ? 'bg-green-700 text-white shadow-sm'
                        : 'bg-white text-gray-600 border border-green-100 hover:bg-green-50'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="space-y-3 max-h-[470px] overflow-y-auto pr-1">
                {(activeTab === 'all' || activeTab === 'live') && (
                  nearbyEvents.length === 0 ? (
                    <EmptyState
                      icon={<CalendarCheck className="h-10 w-10" />}
                      title="No cleaning drives in this range"
                      description="Try increasing the distance filter or click Focus KDMC Region."
                    />
                  ) : (
                    nearbyEvents.map((event) => {
                      const isSel = selected?.kind === 'event' && selected.id === event.id
                      const isLive = event.status === 'ongoing'
                      return (
                        <div
                          key={event.id}
                          onClick={() => setSelected({ kind: 'event', id: event.id })}
                          className={`card p-4 cursor-pointer transition-all hover:shadow-md ${
                            isSel ? 'ring-2 ring-green-600 bg-green-50/40' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2 mb-1.5">
                            <h4 className="font-semibold text-green-900 text-sm leading-snug">
                              {event.title}
                            </h4>
                            {isLive ? (
                              <Badge variant="success" className="flex items-center gap-1 shrink-0">
                                <Radio className="h-3 w-3 animate-pulse" /> Live
                              </Badge>
                            ) : (
                              <Badge variant="info" className="shrink-0">Upcoming</Badge>
                            )}
                          </div>
                          {event.description && (
                            <p className="text-xs text-gray-600 line-clamp-2 mb-2">{event.description}</p>
                          )}
                          <div className="text-xs text-gray-500 space-y-1">
                            <p className="flex items-center gap-1">
                              <MapPin className="h-3.5 w-3.5 text-green-600 shrink-0" />
                              <span>{event.location_name}</span>
                              {event.distance !== undefined && (
                                <span className="text-green-700 font-semibold ml-1">
                                  ({event.distance.toFixed(1)} km)
                                </span>
                              )}
                            </p>
                            <p>{formatDateTime(event.event_date)}</p>
                          </div>
                          <div className="flex items-center justify-between mt-3 pt-2 border-t border-green-50">
                            <span className="text-xs text-gray-600">
                              {event.participant_count}/{event.max_participants} joined
                            </span>
                            {event.isCurated ? (
                              <Link
                                href="/dashboard/drives"
                                onClick={(e) => e.stopPropagation()}
                                className="text-xs font-semibold text-green-700 hover:underline flex items-center gap-1"
                              >
                                Join via Drives <ArrowRight className="h-3 w-3" />
                              </Link>
                            ) : (
                              <Link
                                href={`/dashboard/drives/${event.id}`}
                                onClick={(e) => e.stopPropagation()}
                                className="text-xs font-semibold text-green-700 hover:underline flex items-center gap-1"
                              >
                                Details <ArrowRight className="h-3 w-3" />
                              </Link>
                            )}
                          </div>
                        </div>
                      )
                    })
                  )
                )}

                {activeTab === 'groups' && (
                  nearbyGroups.length === 0 ? (
                    <EmptyState
                      icon={<Users className="h-10 w-10" />}
                      title="No nearby eco groups"
                      description="Explore or create an eco group in Eco Community."
                    />
                  ) : (
                    nearbyGroups.map((group) => {
                      const isSel = selected?.kind === 'group' && selected.id === group.id
                      return (
                        <div
                          key={group.id}
                          onClick={() => setSelected({ kind: 'group', id: group.id })}
                          className={`card p-4 cursor-pointer transition-all hover:shadow-md ${
                            isSel ? 'ring-2 ring-purple-600 bg-purple-50/30' : ''
                          }`}
                        >
                          <h4 className="font-semibold text-green-900 text-sm">{group.name}</h4>
                          <p className="text-xs text-gray-600 line-clamp-2 mt-1">{group.description}</p>
                          <div className="flex items-center justify-between mt-2.5 text-xs">
                            <span className="text-gray-500 flex items-center gap-1">
                              <MapPin className="h-3 w-3" /> {group.location_name || 'Community'}
                              {group.distance !== undefined && ` (${group.distance.toFixed(1)} km)`}
                            </span>
                            <Link
                              href={`/dashboard/community/${group.id}`}
                              onClick={(e) => e.stopPropagation()}
                              className="text-purple-700 font-semibold hover:underline"
                            >
                              Open Group →
                            </Link>
                          </div>
                        </div>
                      )
                    })
                  )
                )}

                {activeTab === 'centers' && (
                  nearbyCenters.map((center) => {
                    const isSel = selected?.kind === 'center' && selected.id === center.id
                    return (
                      <div
                        key={center.id}
                        onClick={() => setSelected({ kind: 'center', id: center.id })}
                        className={`card p-4 cursor-pointer transition-all hover:shadow-md ${
                          isSel ? 'ring-2 ring-sky-600 bg-sky-50/30' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h4 className="font-semibold text-gray-900 text-sm">{center.name}</h4>
                          <Building2 className="h-4 w-4 text-sky-600 shrink-0" />
                        </div>
                        <p className="text-xs text-sky-700 font-medium mb-1">{center.type}</p>
                        <p className="text-xs text-gray-500 mb-1">
                          📍 {center.address}
                          {center.distance !== undefined && (
                            <span className="text-sky-700 font-semibold ml-1">
                              ({center.distance.toFixed(1)} km)
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-gray-500 mb-2">🕒 {center.timings}</p>
                        <div className="flex flex-wrap gap-1">
                          {center.accepted.map((item) => (
                            <Badge key={item} variant="info" className="text-[10px]">
                              {item}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
