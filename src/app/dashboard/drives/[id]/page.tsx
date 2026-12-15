'use client'
import React, { useState, useEffect, Suspense } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import {
  checkInDemoDrive,
  computeFileSha256,
  loadDemoState,
  rsvpDemoDrive,
  STORE_UPDATED_EVENT,
  submitDemoAfterPhoto,
} from '@/frontend/store/demoStore'
import { CURATED_CLEANING_DRIVES } from '@/shared/data/kdmcData'
import { POINT_RULES } from '@/shared/data/rewardsData'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { EmptyState } from '@/frontend/components/ui/EmptyState'
import { Badge } from '@/frontend/components/ui/Badge'
import { Avatar } from '@/frontend/components/ui/Avatar'
import { calculateDistance, formatDateTime } from '@/shared/utils'
import type { CleaningEvent, EventRegistration } from '@/shared/types'
import {
  CalendarCheck, MapPin, Clock, Users as UsersIcon, CheckSquare,
  Upload, Crown, Navigation, ShieldCheck, ArrowLeft, Camera,
} from 'lucide-react'
import toast from 'react-hot-toast'

function EventDetailContent() {
  const { id } = useParams()
  const { user, refreshProfile } = useAuth()
  const supabase = createClient()
  const [event, setEvent] = useState<CleaningEvent | null>(null)
  const [registrations, setRegistrations] = useState<EventRegistration[]>([])
  const [isRegistered, setIsRegistered] = useState(false)
  const [isCheckedIn, setIsCheckedIn] = useState(false)
  const [afterPhotoSubmitted, setAfterPhotoSubmitted] = useState(false)
  const [isOrganizer, setIsOrganizer] = useState(false)
  const [loading, setLoading] = useState(true)
  const [attendanceChecked, setAttendanceChecked] = useState<Set<string>>(new Set())
  const [checkingIn, setCheckingIn] = useState(false)
  const [lastDistanceMeters, setLastDistanceMeters] = useState<number | null>(null)

  const [beforeUrl, setBeforeUrl] = useState('')
  const [afterUrl, setAfterUrl] = useState('')
  const [afterFile, setAfterFile] = useState<File | null>(null)
  const [evidenceDesc, setEvidenceDesc] = useState('')

  useEffect(() => {
    if (!user || !id) return
    if (!isSupabaseConfigured) {
      const syncDemo = () => {
        const s = loadDemoState()
        const all = [...s.custom_drives, ...CURATED_CLEANING_DRIVES]
        const found = all.find((e) => e.id === id) || null
        const reg = s.registered_drive_ids.includes(id as string)
        setEvent(
          found
            ? { ...found, participant_count: reg ? found.participant_count + 1 : found.participant_count }
            : null
        )
        setIsRegistered(reg)
        setIsCheckedIn(s.checked_in_drive_ids.includes(id as string))
        setAfterPhotoSubmitted(s.after_photo_drive_ids.includes(id as string))
        setIsOrganizer(found?.organizer_id === user.id)
        setLoading(false)
      }
      const timer = setTimeout(syncDemo, 0)
      window.addEventListener(STORE_UPDATED_EVENT, syncDemo)
      return () => {
        clearTimeout(timer)
        window.removeEventListener(STORE_UPDATED_EVENT, syncDemo)
      }
    }

    const fetchData = async () => {
      try {
        const [evRes, regRes] = await Promise.all([
          supabase.from('cleaning_events').select('*, organizer:profiles!organizer_id(*), groups(name)').eq('id', id).single(),
          supabase.from('event_registrations').select('*, profiles(*)').eq('event_id', id).neq('status', 'cancelled'),
        ])
        const found = evRes.data || CURATED_CLEANING_DRIVES.find((e) => e.id === id) || null
        setEvent(found)
        setRegistrations(regRes.data || [])
        setIsRegistered((regRes.data || []).some((r: EventRegistration) => r.user_id === user.id))
        setIsOrganizer(found?.organizer_id === user.id)
      } catch {
        setEvent(CURATED_CLEANING_DRIVES.find((e) => e.id === id) || null)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id, user, supabase])

  const handleRegister = async () => {
    if (!event) return
    try {
      if (!isSupabaseConfigured) {
        rsvpDemoDrive(event.id, event.title)
        toast.success('RSVP confirmed!')
        refreshProfile()
        return
      }
      const res = await fetch('/api/events/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: id }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error)
        return
      }
      toast.success('Registered!')
      setIsRegistered(true)
      setEvent({ ...event, participant_count: event.participant_count + 1 })
    } catch {
      toast.error('Failed')
    }
  }

  const handleCancel = async () => {
    try {
      const res = await fetch('/api/events/register', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: id }),
      })
      if (!res.ok) {
        toast.error('Failed')
        return
      }
      toast.success('Registration cancelled')
      setIsRegistered(false)
      if (event) setEvent({ ...event, participant_count: Math.max(0, event.participant_count - 1) })
    } catch {
      toast.error('Failed')
    }
  }

  const handleGpsCheckIn = () => {
    if (!event) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      toast.error('GPS geolocation is required for 200m geo-fenced check-in.')
      return
    }
    setCheckingIn(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const distKm = calculateDistance(
          position.coords.latitude,
          position.coords.longitude,
          event.latitude,
          event.longitude
        )
        const distMeters = Math.round(distKm * 1000)
        setLastDistanceMeters(distMeters)
        setCheckingIn(false)

        if (distMeters > POINT_RULES.DRIVE_GEOFENCE_METERS) {
          toast.error(
            `Geo-Fence Check Failed: You are ${distMeters}m away. You must be within ${POINT_RULES.DRIVE_GEOFENCE_METERS}m of the drive pin.`
          )
          return
        }

        if (!isSupabaseConfigured) {
          const res = checkInDemoDrive(event.id, event.title)
          if (res.alreadyCheckedIn) {
            toast('Already checked in for this drive')
            return
          }
          toast.success(`GPS Check-In Verified (${distMeters}m away)! +${res.pointsAwarded} points`)
          refreshProfile()
        } else {
          setIsCheckedIn(true)
          toast.success(`GPS Check-In Verified (${distMeters}m away)!`)
        }
      },
      () => {
        setCheckingIn(false)
        toast.error('Unable to read GPS location. Allow location permission to verify 200m geo-fence.')
      },
      { enableHighAccuracy: true, timeout: 8000 }
    )
  }

  const handleAttendance = async () => {
    if (attendanceChecked.size === 0) {
      toast.error('Select participants')
      return
    }
    try {
      const res = await fetch('/api/events/attendance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event_id: id, user_ids: Array.from(attendanceChecked) }),
      })
      if (!res.ok) {
        toast.error('Failed')
        return
      }
      toast.success('Attendance marked & points awarded!')
    } catch {
      toast.error('Failed')
    }
  }

  const handleEvidence = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!event) return

    try {
      if (!isSupabaseConfigured) {
        if (!afterFile) {
          toast.error('Please upload an after-cleanup photo file to verify and prevent duplicates.')
          return
        }
        const hash = await computeFileSha256(afterFile)
        const res = submitDemoAfterPhoto(event.id, event.title, hash)
        if (res.duplicate) {
          toast.error('Duplicate photo detected! Same cleanup photo cannot be submitted twice for points.')
          return
        }
        if (res.alreadyClaimed) {
          toast('After-cleanup photo already submitted for this drive')
          return
        }
        toast.success(`Verified after-cleanup photo submitted! +${res.pointsAwarded} points`)
        setAfterFile(null)
        setEvidenceDesc('')
        refreshProfile()
        return
      }

      const res = await fetch('/api/events/evidence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          event_id: id,
          before_image_url: beforeUrl,
          after_image_url: afterUrl,
          description: evidenceDesc,
        }),
      })
      if (!res.ok) {
        toast.error('Failed')
        return
      }
      toast.success('Evidence submitted!')
      setBeforeUrl('')
      setAfterUrl('')
      setEvidenceDesc('')
    } catch {
      toast.error('Failed')
    }
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <LoadingSpinner text="Loading event..." />
        </div>
      </DashboardLayout>
    )
  }
  if (!event) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <EmptyState title="Event not found" icon={<CalendarCheck className="h-12 w-12" />} />
        </div>
      </DashboardLayout>
    )
  }

  const statusVariant = {
    upcoming: 'info' as const,
    ongoing: 'warning' as const,
    completed: 'success' as const,
    cancelled: 'danger' as const,
    verified: 'success' as const,
  }

  return (
    <DashboardLayout>
      <div className="page-container max-w-4xl">
        <Link href="/dashboard/drives" className="inline-flex items-center gap-1 text-sm text-green-700 hover:underline mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Cleaning Drives
        </Link>

        {/* Header */}
        <div className="card mb-6 animate-fade-in">
          <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
            <div>
              <Badge variant={statusVariant[event.status]}>{event.status}</Badge>
              <h2 className="text-2xl font-bold text-green-800 mt-2">{event.title}</h2>
            </div>
            {!isOrganizer && (event.status === 'upcoming' || event.status === 'ongoing') && (
              isRegistered ? (
                isSupabaseConfigured ? (
                  <button onClick={handleCancel} className="btn-danger text-sm">
                    Cancel Registration
                  </button>
                ) : (
                  <Badge variant="success">RSVP Confirmed ✓</Badge>
                )
              ) : (
                <button
                  onClick={handleRegister}
                  className="btn-primary"
                  disabled={event.participant_count >= event.max_participants}
                >
                  {event.participant_count >= event.max_participants ? 'Full' : 'RSVP Now'}
                </button>
              )
            )}
          </div>
          {event.description && <p className="text-gray-600 mb-4">{event.description}</p>}
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <p className="flex items-center gap-2 text-gray-600">
              <MapPin className="h-4 w-4 text-green-600" />
              {event.location_name}
            </p>
            <p className="flex items-center gap-2 text-gray-600">
              <Clock className="h-4 w-4 text-green-600" />
              {formatDateTime(event.event_date)}
            </p>
            <p className="flex items-center gap-2 text-gray-600">
              <UsersIcon className="h-4 w-4 text-green-600" />
              {event.participant_count}/{event.max_participants} participants
            </p>
            {event.meeting_point && (
              <p className="flex items-center gap-2 text-gray-600">
                <MapPin className="h-4 w-4 text-green-600" />
                Meet at: {event.meeting_point}
              </p>
            )}
            <p className="flex items-center gap-2 text-gray-600">
              <Crown className="h-4 w-4 text-green-600" />
              Organizer: {event.organizer?.full_name || 'KDMC & EcoSort Volunteers'}
            </p>
            {event.cleaning_type && (
              <p className="flex items-center gap-2 text-gray-600">
                <CheckSquare className="h-4 w-4 text-green-600" />
                {event.cleaning_type}
              </p>
            )}
          </div>
          {event.required_equipment.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-medium text-gray-700 mb-2">Required Equipment:</p>
              <div className="flex flex-wrap gap-2">
                {event.required_equipment.map((eq) => (
                  <Badge key={eq}>{eq}</Badge>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 200m Geo-Fenced GPS Check-In Card */}
        <div className="card mb-6 bg-gradient-to-r from-emerald-50 to-green-50 border-green-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-green-900 flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-green-700" /> GPS Attendance Check-In (200m Geo-Fence)
              </h3>
              <p className="text-xs text-gray-700 mt-1">
                Verify you are within {POINT_RULES.DRIVE_GEOFENCE_METERS}m of the event pin ({event.latitude.toFixed(4)}, {event.longitude.toFixed(4)}) to claim +{POINT_RULES.DRIVE_GPS_CHECKIN} points.
              </p>
              {lastDistanceMeters !== null && (
                <p className={`text-xs font-semibold mt-1 ${lastDistanceMeters <= POINT_RULES.DRIVE_GEOFENCE_METERS ? 'text-green-700' : 'text-red-600'}`}>
                  Last measured distance from pin: {lastDistanceMeters} meters
                </p>
              )}
            </div>
            {isCheckedIn ? (
              <Badge variant="success" className="self-start sm:self-center">
                Checked In (+{POINT_RULES.DRIVE_GPS_CHECKIN} pts) ✓
              </Badge>
            ) : (
              <button
                onClick={handleGpsCheckIn}
                disabled={checkingIn}
                className="btn-primary text-sm flex items-center gap-2 shrink-0"
              >
                <Navigation className="h-4 w-4" />
                {checkingIn ? 'Checking GPS...' : `Check In via GPS (+${POINT_RULES.DRIVE_GPS_CHECKIN} pts)`}
              </button>
            )}
          </div>
        </div>

        {/* Participants */}
        {isSupabaseConfigured && (
          <div className="card mb-6">
            <h3 className="font-semibold text-green-800 mb-4 flex items-center gap-2">
              <UsersIcon className="h-5 w-5" /> Participants
            </h3>
            {registrations.length === 0 ? (
              <p className="text-gray-500 text-sm">No participants yet</p>
            ) : (
              <div className="space-y-2">
                {registrations.map((reg) => (
                  <div key={reg.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-green-50">
                    {isOrganizer && event.status !== 'verified' && (
                      <input
                        type="checkbox"
                        checked={attendanceChecked.has(reg.user_id)}
                        onChange={(e) => {
                          const s = new Set(attendanceChecked)
                          if (e.target.checked) s.add(reg.user_id)
                          else s.delete(reg.user_id)
                          setAttendanceChecked(s)
                        }}
                        className="rounded text-green-600"
                      />
                    )}
                    <Avatar src={reg.profiles?.avatar_url} name={reg.profiles?.full_name || 'User'} size="sm" />
                    <span className="text-sm font-medium flex-1">{reg.profiles?.full_name}</span>
                    <Badge variant={reg.status === 'attended' ? 'success' : 'default'}>{reg.status}</Badge>
                  </div>
                ))}
              </div>
            )}
            {isOrganizer && registrations.length > 0 && event.status !== 'verified' && (
              <button onClick={handleAttendance} className="btn-primary mt-4 text-sm" disabled={attendanceChecked.size === 0}>
                <CheckSquare className="h-4 w-4 inline mr-1" /> Mark Attendance &amp; Award Points
              </button>
            )}
          </div>
        )}

        {/* Upload Verified After-Cleanup Photo */}
        {(isRegistered || isCheckedIn) && (
          <div className="card mb-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-green-800 flex items-center gap-2">
                <Upload className="h-5 w-5" /> Submit Verified &ldquo;After&rdquo; Cleanup Photo
              </h3>
              <Badge variant="info">+{POINT_RULES.DRIVE_AFTER_PHOTO} pts</Badge>
            </div>

            {afterPhotoSubmitted ? (
              <p className="text-sm text-green-700 font-medium bg-green-50 p-3 rounded-xl">
                ✓ After-cleanup photo verified and +{POINT_RULES.DRIVE_AFTER_PHOTO} points awarded!
              </p>
            ) : (
              <form onSubmit={handleEvidence} className="space-y-3">
                {!isSupabaseConfigured ? (
                  <label className="flex items-center gap-3 p-4 rounded-xl border-2 border-dashed border-green-300 bg-green-50/40 cursor-pointer hover:bg-green-50">
                    <Camera className="h-5 w-5 text-green-700 shrink-0" />
                    <span className="text-sm text-gray-700">
                      {afterFile ? `Selected: ${afterFile.name}` : 'Upload or capture original "After" cleanup photo (SHA-256 verified)'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={(e) => setAfterFile(e.target.files?.[0] || null)}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <>
                    <input type="url" value={beforeUrl} onChange={(e) => setBeforeUrl(e.target.value)} className="input-field" placeholder="Before image URL" />
                    <input type="url" value={afterUrl} onChange={(e) => setAfterUrl(e.target.value)} className="input-field" placeholder="After image URL" />
                  </>
                )}
                <textarea
                  value={evidenceDesc}
                  onChange={(e) => setEvidenceDesc(e.target.value)}
                  className="input-field"
                  rows={2}
                  placeholder="Description of cleanup work"
                />
                <button type="submit" className="btn-primary text-sm">
                  Submit Verified Cleanup Photo (+{POINT_RULES.DRIVE_AFTER_PHOTO} pts)
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function EventDetailPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="page-container">
            <LoadingSpinner text="Loading event..." />
          </div>
        </DashboardLayout>
      }
    >
      <EventDetailContent />
    </Suspense>
  )
}
