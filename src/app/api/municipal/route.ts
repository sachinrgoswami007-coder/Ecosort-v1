import { NextRequest, NextResponse } from 'next/server'
import {
  KDMC_DROPOFF_CENTERS,
  KDMC_UPDATES,
  KDMC_WARD_SCHEDULES,
} from '@/shared/data/kdmcData'
import { createServerSupabaseClient, createServiceRoleClient } from '@/backend/db/supabaseServer'
import type { KdmcPickupRequest } from '@/shared/types'

export async function GET(request: NextRequest) {
  const wardCode = request.nextUrl.searchParams.get('ward')
  const query = (request.nextUrl.searchParams.get('q') || '').toLowerCase()

  let schedules = KDMC_WARD_SCHEDULES
  if (wardCode) {
    schedules = schedules.filter((s) => s.wardCode === wardCode)
  }
  if (query) {
    schedules = schedules.filter(
      (s) =>
        s.wardName.toLowerCase().includes(query) ||
        s.wardCode.toLowerCase().includes(query) ||
        s.areas.some((a) => a.toLowerCase().includes(query))
    )
  }

  return NextResponse.json({
    municipality: 'Kalyan-Dombivli Municipal Corporation (KDMC)',
    integrationMode: 'planned_coordination',
    schedules,
    updates: KDMC_UPDATES,
    dropoffCenters: KDMC_DROPOFF_CENTERS,
  })
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const action = body?.action

    let userId: string | null = null
    if (
      process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    ) {
      try {
        const supabase = await createServerSupabaseClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()
        userId = user?.id || null
      } catch {
        userId = null
      }
    }

    if (action === 'subscribe') {
      const wardCode = String(body?.wardCode || '')
      const ward = KDMC_WARD_SCHEDULES.find((w) => w.wardCode === wardCode)
      if (!ward) {
        return NextResponse.json({ error: 'Invalid KDMC ward selected' }, { status: 400 })
      }

      const channels = Array.isArray(body?.alerts) ? body.alerts : ['morning_pickup']

      if (userId && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          const serviceClient = createServiceRoleClient()
          await serviceClient.from('notifications').insert({
            user_id: userId,
            title: `KDMC Alerts Active (${ward.wardCode})`,
            message: `Subscribed to ${channels.length} alert channel(s) for ${ward.wardName}. Next wet waste window: ${ward.wetWasteWindow}.`,
            type: 'general',
            reference_type: 'kdmc_schedule',
          })
        } catch (err) {
          console.error('Failed to insert KDMC notification:', err)
        }
      }

      return NextResponse.json({
        success: true,
        message: `Citizen alerts saved for ${ward.wardName}`,
        ward,
        notifiedInApp: Boolean(userId && process.env.SUPABASE_SERVICE_ROLE_KEY),
      })
    }

    if (action === 'pickup_request') {
      const wardCode = String(body?.wardCode || '')
      const area = String(body?.area || '').trim()
      const requestType = String(body?.requestType || 'Uncollected Garbage Dump')
      const notes = String(body?.notes || '').trim()
      const photoHash = typeof body?.photoHash === 'string' ? body.photoHash : undefined
      const latitude = typeof body?.latitude === 'number' ? body.latitude : undefined
      const longitude = typeof body?.longitude === 'number' ? body.longitude : undefined

      const ward = KDMC_WARD_SCHEDULES.find((w) => w.wardCode === wardCode)
      if (!ward || !area) {
        return NextResponse.json(
          { error: 'Please select a ward and specify your area or society.' },
          { status: 400 }
        )
      }

      const ticket: KdmcPickupRequest = {
        id: `KDMC-${Math.floor(100000 + Math.random() * 900000)}`,
        wardCode: ward.wardCode,
        area,
        requestType: requestType as KdmcPickupRequest['requestType'],
        notes,
        photoHash,
        latitude,
        longitude,
        status: 'Logged (Planned KDMC Sync)',
        createdAt: new Date().toISOString(),
      }

      if (userId && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try {
          const serviceClient = createServiceRoleClient()
          await serviceClient.from('notifications').insert({
            user_id: userId,
            title: `KDMC Request Logged (${ticket.id})`,
            message: `${ticket.requestType} for ${area} (${ward.wardCode}) has been recorded for municipal coordination.`,
            type: 'general',
            reference_type: 'kdmc_request',
          })
        } catch (err) {
          console.error('Failed to log KDMC ticket notification:', err)
        }
      }

      return NextResponse.json({ success: true, ticket })
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 })
  } catch (error) {
    console.error('Municipal API error:', error)
    return NextResponse.json({ error: 'Request failed' }, { status: 500 })
  }
}
