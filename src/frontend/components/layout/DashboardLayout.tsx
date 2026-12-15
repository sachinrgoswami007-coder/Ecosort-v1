'use client'
import React, { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import { getUnreadDemoNotificationCount, STORE_UPDATED_EVENT } from '@/frontend/store/demoStore'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'
import { MobileNav } from './MobileNav'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { FloatingAssistantButton } from '@/frontend/components/assistant/FloatingAssistantButton'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, signOut } = useAuth()
  const [unreadCount, setUnreadCount] = useState(0)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    if (!loading && !user) {
      router.push('/auth/login')
    }
  }, [user, loading, router])

  useEffect(() => {
    if (!user) return
    if (!isSupabaseConfigured) {
      const syncCount = () => setUnreadCount(getUnreadDemoNotificationCount())
      const id = setTimeout(syncCount, 0)
      window.addEventListener(STORE_UPDATED_EVENT, syncCount)
      return () => {
        clearTimeout(id)
        window.removeEventListener(STORE_UPDATED_EVENT, syncCount)
      }
    }
    const fetchUnread = async () => {
      try {
        const { count } = await supabase
          .from('notifications')
          .select('*', { count: 'exact', head: true })
          .eq('user_id', user.id)
          .eq('is_read', false)
        setUnreadCount(count || 0)
      } catch {
        // Ignore in local preview mode
      }
    }
    fetchUnread()
  }, [user, supabase])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-green-50/30">
        <LoadingSpinner size="lg" text="Loading EcoSort..." />
      </div>
    )
  }

  if (!user) return null

  return (
    <div className="min-h-screen bg-green-50/30">
      <Sidebar user={user} onSignOut={signOut} />
      <div className="lg:pl-64">
        <TopBar user={user} unreadCount={unreadCount} />
        <main className="pb-20 lg:pb-6">{children}</main>
      </div>
      <MobileNav user={user} />
      <FloatingAssistantButton />
    </div>
  )
}
