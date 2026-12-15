'use client'
import React, { useState, useEffect } from 'react'
import Link from 'next/link'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import {
  computeFileSha256,
  loadDemoState,
  recordDemoCivicReport,
  resolveDemoCivicReport,
  STORE_UPDATED_EVENT,
} from '@/frontend/store/demoStore'
import { Badge } from '@/frontend/components/ui/Badge'
import {
  KDMC_DROPOFF_CENTERS,
  KDMC_UPDATES,
  KDMC_WARD_SCHEDULES,
} from '@/shared/data/kdmcData'
import { POINT_RULES } from '@/shared/data/rewardsData'
import type { KdmcPickupRequest, KdmcUpdate, KdmcWardSchedule } from '@/shared/types'
import { formatDateTime } from '@/shared/utils'
import {
  Building2, Clock, Truck, BellRing, AlertCircle, MapPin,
  Phone, CheckCircle2, Send, Calendar, Sparkles, Radio, Camera, Navigation,
} from 'lucide-react'
import toast from 'react-hot-toast'

const STORAGE_WARD_KEY = 'ecosort_kdmc_ward'
const STORAGE_ALERTS_KEY = 'ecosort_kdmc_alerts'

const ALERT_OPTIONS = [
  { id: 'morning_pickup', label: 'Daily Ghanta Gadi Pickup Reminders (Wet & Dry)' },
  { id: 'delay_alerts', label: 'Route Delays & Holiday Schedule Changes' },
  { id: 'ewaste_camp', label: 'Monthly E-Waste & Hazardous Van Camps' },
  { id: 'monsoon_advisory', label: 'Monsoon Cleanliness & Ward Emergency Advisories' },
]

export default function MunicipalKdmcPage() {
  const { refreshProfile } = useAuth()
  const [schedules] = useState<KdmcWardSchedule[]>(KDMC_WARD_SCHEDULES)
  const [updates] = useState<KdmcUpdate[]>(KDMC_UPDATES)
  const [selectedWardCode, setSelectedWardCode] = useState<string>(KDMC_WARD_SCHEDULES[1].wardCode)
  const [selectedAlerts, setSelectedAlerts] = useState<string[]>(['morning_pickup', 'ewaste_camp'])
  const [savingAlerts, setSavingAlerts] = useState(false)
  const [updateFilter, setUpdateFilter] = useState<string>('All')

  // Civic Issue / Pickup request form
  const [area, setArea] = useState('')
  const [requestType, setRequestType] = useState<KdmcPickupRequest['requestType']>('Uncollected Garbage Dump')
  const [notes, setNotes] = useState('')
  const [evidencePhoto, setEvidencePhoto] = useState<File | null>(null)
  const [geoCoords, setGeoCoords] = useState<{ latitude: number; longitude: number } | null>(null)
  const [submittingReq, setSubmittingReq] = useState(false)
  const [tickets, setTickets] = useState<KdmcPickupRequest[]>([])

  useEffect(() => {
    const syncState = () => {
      try {
        const savedWard = localStorage.getItem(STORAGE_WARD_KEY)
        if (savedWard && KDMC_WARD_SCHEDULES.some((w) => w.wardCode === savedWard)) {
          setSelectedWardCode(savedWard)
        }
        const savedAlerts = localStorage.getItem(STORAGE_ALERTS_KEY)
        if (savedAlerts) setSelectedAlerts(JSON.parse(savedAlerts))
      } catch {
        // Ignore storage errors
      }
      if (!isSupabaseConfigured) {
        setTickets(loadDemoState().civic_reports)
      }
    }
    const timer = setTimeout(syncState, 0)
    window.addEventListener(STORE_UPDATED_EVENT, syncState)
    return () => {
      clearTimeout(timer)
      window.removeEventListener(STORE_UPDATED_EVENT, syncState)
    }
  }, [])

  const selectedWard = schedules.find((w) => w.wardCode === selectedWardCode) || schedules[0]

  const toggleAlert = (id: string) => {
    setSelectedAlerts((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const handleSaveSubscriptions = async () => {
    setSavingAlerts(true)
    try {
      localStorage.setItem(STORAGE_WARD_KEY, selectedWard.wardCode)
      localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(selectedAlerts))

      const res = await fetch('/api/municipal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'subscribe',
          wardCode: selectedWard.wardCode,
          alerts: selectedAlerts,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Could not save preferences')
        return
      }
      toast.success(`Alert preferences saved for ${selectedWard.wardCode}`)
    } catch {
      toast.error('Failed to save notification settings')
    } finally {
      setSavingAlerts(false)
    }
  }

  const captureGeoLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('Geolocation is unavailable in this browser')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude })
        toast.success('GPS coordinates attached!')
      },
      () => toast.error('Could not access GPS location')
    )
  }

  const handlePickupRequest = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!area.trim()) {
      toast.error('Please enter your locality or housing society name')
      return
    }
    setSubmittingReq(true)
    try {
      let photoHash: string | undefined
      if (evidencePhoto) {
        photoHash = await computeFileSha256(evidencePhoto)
      }

      const res = await fetch('/api/municipal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'pickup_request',
          wardCode: selectedWard.wardCode,
          area: area.trim(),
          requestType,
          notes: notes.trim(),
          photoHash,
          latitude: geoCoords?.latitude,
          longitude: geoCoords?.longitude,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to log request')
        return
      }

      if (!isSupabaseConfigured) {
        const recorded = recordDemoCivicReport(data.ticket as KdmcPickupRequest)
        if (recorded.duplicatePhoto) {
          toast.error('Duplicate photo detected! Please attach an original geo-tagged photo.')
          return
        }
        setTickets(recorded.state.civic_reports)
        toast.success(
          recorded.pointsAwarded > 0
            ? `Report ${data.ticket.id} logged with photo! +${recorded.pointsAwarded} pts (+${POINT_RULES.CIVIC_ISSUE_RESOLVED_BONUS} pts when resolved)`
            : `Request ${data.ticket.id} logged for ${selectedWard.wardCode}`
        )
        refreshProfile()
      } else {
        setTickets((prev) => [data.ticket as KdmcPickupRequest, ...prev])
        toast.success(`Request ${data.ticket.id} logged for ${selectedWard.wardCode}`)
      }

      setArea('')
      setNotes('')
      setEvidencePhoto(null)
    } catch {
      toast.error('Failed to submit municipal request')
    } finally {
      setSubmittingReq(false)
    }
  }

  const handleMarkResolved = (ticketId: string) => {
    const res = resolveDemoCivicReport(ticketId)
    setTickets(res.state.civic_reports)
    if (res.bonusAwarded > 0) {
      toast.success(`KDMC ticket resolved! +${res.bonusAwarded} bonus points awarded!`)
      refreshProfile()
    }
  }

  const filteredUpdates =
    updateFilter === 'All' ? updates : updates.filter((u) => u.category === updateFilter)

  const statusBadgeVariant = (status: KdmcWardSchedule['status']) => {
    if (status === 'Active Window') return 'success' as const
    if (status === 'Slight Delay (15m)') return 'warning' as const
    return 'info' as const
  }

  return (
    <DashboardLayout>
      <div className="page-container space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="section-title mb-1 flex items-center gap-2">
              <Building2 className="h-7 w-7 text-green-700" /> Municipal Integration (KDMC)
            </h2>
            <p className="text-sm text-gray-600">
              Kalyan-Dombivli Municipal schedules, citizen alerts, and civic issue reporting (+30 pts with photo, +40 pts when resolved).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/map" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
              <MapPin className="h-4 w-4" /> Drop-Off Centers Map
            </Link>
            <Link href="/dashboard/guidance" className="btn-primary text-xs py-2 px-3 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Segregation Rules
            </Link>
          </div>
        </div>

        {/* Planned Coordination Notice */}
        <div className="card bg-gradient-to-r from-sky-50 to-emerald-50 border-sky-200 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-sky-700 mt-0.5 shrink-0" />
          <div className="text-xs sm:text-sm text-sky-950">
            <p className="font-semibold">Planned Municipal Authority Coordination Preview</p>
            <p className="text-sky-800 mt-0.5">
              EcoSort coordinates with KDMC Solid Waste Management ward timings and citizen reporting. Attach a geo-tagged photo to report uncollected garbage dumps (+30 pts) and earn +40 bonus points once resolved!
            </p>
          </div>
        </div>

        {/* Ward Selector */}
        <div className="card">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1">
              <label className="block text-sm font-bold text-green-900 mb-1.5">
                Select Your KDMC Prabhag / Ward
              </label>
              <select
                value={selectedWardCode}
                onChange={(e) => setSelectedWardCode(e.target.value)}
                className="input-field"
              >
                {schedules.map((ward) => (
                  <option key={ward.wardCode} value={ward.wardCode}>
                    {ward.wardName}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-1.5 md:max-w-md">
              {selectedWard.areas.map((a) => (
                <Badge key={a} variant="success" className="text-xs">
                  {a}
                </Badge>
              ))}
            </div>
          </div>
        </div>

        {/* Main Grid */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left: Schedule & Notification Subscriptions */}
          <div className="lg:col-span-7 space-y-6">
            <div className="card space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-green-100">
                <div>
                  <span className="text-xs font-bold text-green-700 uppercase tracking-wider">
                    {selectedWard.wardCode}
                  </span>
                  <h3 className="text-lg font-bold text-gray-900">{selectedWard.wardName}</h3>
                </div>
                <Badge variant={statusBadgeVariant(selectedWard.status)} className="flex items-center gap-1">
                  <Radio className="h-3 w-3" /> {selectedWard.status}
                </Badge>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-green-50 border border-green-200">
                  <p className="text-xs font-bold text-green-800 flex items-center gap-1.5 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-green-600" /> Wet Waste (Green Bin)
                  </p>
                  <p className="text-sm font-semibold text-gray-900">{selectedWard.wetWasteWindow}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200">
                  <p className="text-xs font-bold text-blue-800 flex items-center gap-1.5 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-blue-600" /> Dry Waste (Blue Bin)
                  </p>
                  <p className="text-sm font-semibold text-gray-900">{selectedWard.dryWasteWindow}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200">
                  <p className="text-xs font-bold text-red-800 flex items-center gap-1.5 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-red-600" /> Domestic Hazardous (Red)
                  </p>
                  <p className="text-xs font-semibold text-gray-900">{selectedWard.hazardousDay}</p>
                </div>

                <div className="p-3.5 rounded-xl bg-purple-50 border border-purple-200">
                  <p className="text-xs font-bold text-purple-800 flex items-center gap-1.5 mb-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-600" /> E-Waste Mobile Van
                  </p>
                  <p className="text-xs font-semibold text-gray-900">{selectedWard.ewasteCampDay}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-gray-600 bg-gray-50 p-3 rounded-xl">
                <span className="flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-green-700" />
                  <strong>Route:</strong> {selectedWard.vehicleRoute}
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-green-700" />
                  <strong>Garden/Bulk:</strong> {selectedWard.gardenBulkDay}
                </span>
                <span className="flex items-center gap-1.5">
                  <Phone className="h-4 w-4 text-green-700" />
                  <strong>Ward Desk:</strong> {selectedWard.coordinatorPhone}
                </span>
              </div>
            </div>

            <div className="card space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-green-900 flex items-center gap-2">
                  <BellRing className="h-5 w-5 text-green-700" /> Citizen Collection Notifications
                </h3>
                <Badge variant="success">{selectedAlerts.length} active</Badge>
              </div>
              <p className="text-xs text-gray-600">
                Choose which KDMC collection reminders and civic updates you want pushed to your EcoSort notifications.
              </p>

              <div className="space-y-2.5">
                {ALERT_OPTIONS.map((opt) => {
                  const active = selectedAlerts.includes(opt.id)
                  return (
                    <label
                      key={opt.id}
                      className={`flex items-center gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                        active
                          ? 'bg-green-50 border-green-300'
                          : 'bg-white border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleAlert(opt.id)}
                        className="rounded text-green-600"
                      />
                      <span className="text-sm text-gray-800 font-medium">{opt.label}</span>
                    </label>
                  )
                })}
              </div>

              <button
                onClick={handleSaveSubscriptions}
                disabled={savingAlerts}
                className="btn-primary text-sm flex items-center gap-2"
              >
                <CheckCircle2 className="h-4 w-4" />
                {savingAlerts ? 'Saving...' : `Save Alerts for ${selectedWard.wardCode}`}
              </button>
            </div>

            <div className="card space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-green-900">KDMC Drop-Off &amp; MRF Centers</h3>
                <Link href="/dashboard/map" className="text-xs text-green-700 font-semibold hover:underline">
                  View on Map →
                </Link>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                {KDMC_DROPOFF_CENTERS.map((c) => (
                  <div key={c.id} className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                    <p className="text-xs font-bold text-gray-900">{c.name}</p>
                    <p className="text-[11px] text-sky-700 font-medium mt-0.5">{c.type}</p>
                    <p className="text-[11px] text-gray-500 mt-1 flex items-start gap-1">
                      <Clock className="h-3 w-3 mt-0.5 shrink-0" /> {c.timings}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Circulars & Geo-Tagged Civic Issue Report */}
          <div className="lg:col-span-5 space-y-6">
            <div className="card space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h3 className="font-bold text-green-900">KDMC Updates &amp; Circulars</h3>
                <div className="flex gap-1">
                  {['All', 'Policy', 'Special Camp', 'Cleanup Drive'].map((cat) => (
                    <button
                      key={cat}
                      onClick={() => setUpdateFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                        updateFilter === cat
                          ? 'bg-green-700 text-white'
                          : 'bg-gray-100 text-gray-600 hover:bg-green-50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {filteredUpdates.map((upd) => (
                  <div key={upd.id} className="p-3.5 rounded-xl bg-green-50/40 border border-green-100 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={
                          upd.priority === 'high'
                            ? 'danger'
                            : upd.priority === 'medium'
                            ? 'warning'
                            : 'info'
                        }
                      >
                        {upd.category}
                      </Badge>
                      <span className="text-[11px] text-gray-400">{formatDateTime(upd.publishedAt)}</span>
                    </div>
                    <h4 className="text-sm font-bold text-gray-900">{upd.title}</h4>
                    <p className="text-xs text-gray-600 leading-relaxed">{upd.summary}</p>
                    <p className="text-[11px] font-medium text-green-700">Scope: {upd.wardScope}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Geo-tagged Civic Issue Report */}
            <div className="card space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-bold text-green-900">Report Civic Waste Issue</h3>
                <Badge variant="success">+{POINT_RULES.CIVIC_ISSUE_REPORT} pts w/ photo</Badge>
              </div>
              <form onSubmit={handlePickupRequest} className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Issue / Request Type</label>
                  <select
                    value={requestType}
                    onChange={(e) => setRequestType(e.target.value as KdmcPickupRequest['requestType'])}
                    className="input-field text-sm"
                  >
                    <option value="Uncollected Garbage Dump">Uncollected Garbage Dump (+30 pts w/ photo)</option>
                    <option value="Overflowing Bin">Overflowing Public Bin Alert (+30 pts w/ photo)</option>
                    <option value="Missed Pickup">Missed Ghanta Gadi Pickup</option>
                    <option value="E-Waste Pickup">Bulk E-Waste Collection</option>
                    <option value="Bulk / Garden Waste">Garden / Bulk Waste Pickup</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Society / Landmark ({selectedWard.wardCode}) *
                  </label>
                  <input
                    type="text"
                    value={area}
                    onChange={(e) => setArea(e.target.value)}
                    placeholder="e.g., Near Khadakpada Circle, Kalyan West"
                    className="input-field text-sm"
                    required
                  />
                </div>

                {/* Geo-tagged photo + GPS */}
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-green-200 bg-green-50/60 hover:bg-green-100 text-xs font-medium text-green-900 cursor-pointer">
                    <Camera className="h-4 w-4 shrink-0" />
                    <span className="truncate">{evidencePhoto ? evidencePhoto.name : 'Attach Photo (+30 pts)'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => setEvidencePhoto(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={captureGeoLocation}
                    className="flex items-center justify-center gap-1.5 p-2.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 text-xs font-medium text-sky-900"
                  >
                    <Navigation className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {geoCoords ? `${geoCoords.latitude.toFixed(3)}, ${geoCoords.longitude.toFixed(3)}` : 'Tag GPS Location'}
                    </span>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Details</label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    rows={2}
                    placeholder="Landmark or waste details..."
                    className="input-field text-sm"
                  />
                </div>
                <button
                  type="submit"
                  disabled={submittingReq}
                  className="btn-primary w-full text-sm flex items-center justify-center gap-2"
                >
                  <Send className="h-4 w-4" />
                  {submittingReq ? 'Logging...' : 'Submit Civic Report'}
                </button>
              </form>

              {tickets.length > 0 && (
                <div className="pt-3 border-t border-green-100 space-y-2">
                  <p className="text-xs font-bold text-gray-600">Recent Civic Tickets</p>
                  {tickets.map((t) => (
                    <div key={t.id} className="p-2.5 rounded-xl bg-gray-50 border border-gray-200 text-xs space-y-1">
                      <div className="flex items-center justify-between font-semibold text-gray-800">
                        <span>{t.id} · {t.requestType}</span>
                        <Badge variant={t.status === 'Resolved' ? 'success' : 'info'}>{t.wardCode}</Badge>
                      </div>
                      <p className="text-gray-600">{t.area}</p>
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-green-700 font-medium">
                          {t.status}{t.pointsAwarded ? ` · +${t.pointsAwarded} pts` : ''}
                        </span>
                        {!isSupabaseConfigured && t.status !== 'Resolved' && (
                          <button
                            type="button"
                            onClick={() => handleMarkResolved(t.id)}
                            className="text-[11px] font-semibold text-sky-700 hover:underline"
                          >
                            Mark Resolved (+{POINT_RULES.CIVIC_ISSUE_RESOLVED_BONUS} pts)
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
