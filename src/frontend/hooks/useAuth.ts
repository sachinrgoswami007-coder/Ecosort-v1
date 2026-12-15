'use client'
import { useState, useEffect, useCallback, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/frontend/services/supabaseClient'
import { loadDemoState, STORE_UPDATED_EVENT } from '@/frontend/store/demoStore'
import type { Profile } from '@/shared/types'

const DEMO_STORAGE_KEY = 'ecosort_demo_user'

const DEFAULT_DEMO_PROFILE: Profile = {
  id: '00000000-0000-0000-0000-000000000000',
  email: 'demo@ecosort.local',
  full_name: 'Eco Explorer (Demo)',
  avatar_url: null,
  city: 'Kalyan-Dombivli',
  bio: 'Local preview session (Supabase not configured)',
  environmental_interests: ['Waste Segregation', 'Community Cleanups'],
  role: 'user',
  total_points: 120,
  completed_drives: 2,
  waste_scans_count: 0,
  groups_joined: 0,
  daily_scan_count: 0,
  last_scan_date: null,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
}

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL &&
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
  process.env.NEXT_PUBLIC_SUPABASE_URL !== 'your_supabase_project_url'
)

function readDemoProfile(): Profile {
  if (typeof window === 'undefined') return DEFAULT_DEMO_PROFILE
  const demoState = loadDemoState()
  let fullName = DEFAULT_DEMO_PROFILE.full_name
  let email = DEFAULT_DEMO_PROFILE.email
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as { full_name?: string; email?: string }
      fullName = parsed.full_name || fullName
      email = parsed.email || email
    }
  } catch {
    // Ignore parse error
  }
  return {
    ...DEFAULT_DEMO_PROFILE,
    full_name: fullName,
    email,
    total_points: demoState.total_points,
    completed_drives: demoState.completed_drives,
    waste_scans_count: demoState.waste_scans_count,
    groups_joined: demoState.joined_group_ids.length,
    daily_scan_count: demoState.daily_scan_count,
    last_scan_date: demoState.last_scan_date,
  }
}

export function useAuth() {
  const [user, setUser] = useState<Profile | null>(
    isSupabaseConfigured ? null : DEFAULT_DEMO_PROFILE
  )
  const [loading, setLoading] = useState(isSupabaseConfigured)
  const router = useRouter()
  const supabase = useMemo(() => createClient(), [])

  const fetchProfile = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setUser(readDemoProfile())
      setLoading(false)
      return
    }
    try {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()
      if (authUser) {
        const { data } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .single()
        setUser(data)
      } else {
        setUser(null)
      }
    } catch {
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [supabase])

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const syncDemo = () => setUser(readDemoProfile())
      const id = setTimeout(syncDemo, 0)
      window.addEventListener(STORE_UPDATED_EVENT, syncDemo)
      return () => {
        clearTimeout(id)
        window.removeEventListener(STORE_UPDATED_EVENT, syncDemo)
      }
    }
    const id = setTimeout(() => {
      fetchProfile()
    }, 0)
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      fetchProfile()
    })
    return () => {
      clearTimeout(id)
      subscription.unsubscribe()
    }
  }, [supabase, fetchProfile])

  const signOut = async () => {
    if (!isSupabaseConfigured) {
      localStorage.removeItem(DEMO_STORAGE_KEY)
      router.push('/')
      return
    }
    await supabase.auth.signOut()
    setUser(null)
    router.push('/auth/login')
  }

  return { user, loading, signOut, refreshProfile: fetchProfile }
}
