'use client'
import React, { useState, useEffect } from 'react'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import { loadDemoState, STORE_UPDATED_EVENT } from '@/frontend/store/demoStore'
import { PRE_SEEDED_COMMUNITIES } from '@/shared/data/communityData'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { Avatar } from '@/frontend/components/ui/Avatar'
import { Badge } from '@/frontend/components/ui/Badge'
import type { Profile, Group } from '@/shared/types'
import { Trophy, Medal, Crown, Users } from 'lucide-react'

export default function LeaderboardPage() {
  const { user } = useAuth()
  const supabase = createClient()
  const [tab, setTab] = useState<'individual' | 'groups'>('individual')
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [groups, setGroups] = useState<Group[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!isSupabaseConfigured) {
      const syncDemo = () => {
        const s = loadDemoState()
        const baseLeaders: Profile[] = [
          {
            id: 'leader-1',
            email: 'aarav@ecosort.local',
            full_name: 'Aarav Kulkarni',
            avatar_url: null,
            city: 'Kalyan West (Ward B)',
            bio: null,
            environmental_interests: [],
            role: 'organizer',
            total_points: 680,
            completed_drives: 8,
            waste_scans_count: 34,
            groups_joined: 2,
            daily_scan_count: 0,
            last_scan_date: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'leader-2',
            email: 'priya@ecosort.local',
            full_name: 'Priya Deshmukh',
            avatar_url: null,
            city: 'Dombivli East (Ward F)',
            bio: null,
            environmental_interests: [],
            role: 'user',
            total_points: 540,
            completed_drives: 6,
            waste_scans_count: 28,
            groups_joined: 2,
            daily_scan_count: 0,
            last_scan_date: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: '2026-01-01T00:00:00.000Z',
          },
          {
            id: 'leader-3',
            email: 'rohan@ecosort.local',
            full_name: 'Rohan Patil',
            avatar_url: null,
            city: 'Dombivli West (Ward G)',
            bio: null,
            environmental_interests: [],
            role: 'user',
            total_points: 290,
            completed_drives: 3,
            waste_scans_count: 15,
            groups_joined: 1,
            daily_scan_count: 0,
            last_scan_date: null,
            created_at: '2026-01-01T00:00:00.000Z',
            updated_at: '2026-01-01T00:00:00.000Z',
          },
        ]
        const sampleLeaders: Profile[] = [
          ...baseLeaders,
          ...(user
            ? [
                {
                  ...user,
                  total_points: s.total_points,
                  completed_drives: s.completed_drives,
                },
              ]
            : []),
        ].sort((a, b) => b.total_points - a.total_points)

        setProfiles(sampleLeaders)
        setGroups(
          [...s.custom_groups, ...PRE_SEEDED_COMMUNITIES].sort(
            (a, b) => b.member_count - a.member_count
          )
        )
        setLoading(false)
      }
      const id = setTimeout(syncDemo, 0)
      window.addEventListener(STORE_UPDATED_EVENT, syncDemo)
      return () => {
        clearTimeout(id)
        window.removeEventListener(STORE_UPDATED_EVENT, syncDemo)
      }
    }

    const fetchData = async () => {
      try {
        const [pRes, gRes] = await Promise.all([
          supabase.from('profiles').select('*').order('total_points', { ascending: false }).limit(50),
          supabase.from('groups').select('*, organizer:profiles!organizer_id(full_name)').order('member_count', { ascending: false }).limit(30),
        ])
        setProfiles(pRes.data || [])
        setGroups(gRes.data && gRes.data.length > 0 ? gRes.data : PRE_SEEDED_COMMUNITIES)
      } catch {
        setGroups(PRE_SEEDED_COMMUNITIES)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [supabase, user])

  const podiumColors = ['border-yellow-400 bg-yellow-50', 'border-gray-400 bg-gray-50', 'border-orange-400 bg-orange-50']
  const podiumIcons = [
    <Crown key="1" className="h-5 w-5 text-yellow-500" />,
    <Medal key="2" className="h-5 w-5 text-gray-400" />,
    <Medal key="3" className="h-5 w-5 text-orange-400" />,
  ]

  return (
    <DashboardLayout>
      <div className="page-container">
        <h2 className="section-title flex items-center gap-2">
          <Trophy className="h-7 w-7" /> Leaderboard
        </h2>

        <div className="flex gap-2 mb-6">
          {[
            { key: 'individual' as const, label: 'Individual', icon: Trophy },
            { key: 'groups' as const, label: 'Ward & Society Groups', icon: Users },
          ].map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                tab === t.key
                  ? 'bg-green-700 text-white'
                  : 'bg-white text-gray-600 hover:bg-green-50 border border-green-100'
              }`}
            >
              <t.icon className="h-4 w-4" /> {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSpinner text="Loading leaderboard..." />
        ) : tab === 'individual' ? (
          <>
            {/* Top 3 Podium */}
            <div className="grid grid-cols-3 gap-4 mb-8">
              {profiles.slice(0, 3).map((p, i) => (
                <div key={p.id} className={`card border-2 ${podiumColors[i]} text-center animate-fade-in`}>
                  <div className="flex justify-center mb-2">{podiumIcons[i]}</div>
                  <Avatar src={p.avatar_url} name={p.full_name || 'User'} size="lg" className="mx-auto mb-2" />
                  <p className="font-semibold text-sm truncate">{p.full_name}</p>
                  <p className="text-xs text-gray-500">{p.city || 'Earth'}</p>
                  <p className="text-lg font-bold text-green-700 mt-1">{p.total_points} pts</p>
                  <p className="text-xs text-gray-500">{p.completed_drives} drives</p>
                </div>
              ))}
            </div>

            {/* Full List */}
            <div className="card">
              <div className="space-y-1">
                {profiles.map((p, i) => (
                  <div
                    key={p.id}
                    className={`flex items-center gap-3 p-3 rounded-xl transition-colors ${
                      p.id === user?.id ? 'bg-green-100 ring-1 ring-green-300' : i % 2 === 0 ? 'bg-gray-50/50' : ''
                    }`}
                  >
                    <span
                      className={`text-sm font-bold w-8 text-center ${
                        i === 0 ? 'text-yellow-500' : i === 1 ? 'text-gray-400' : i === 2 ? 'text-orange-400' : 'text-gray-500'
                      }`}
                    >
                      #{i + 1}
                    </span>
                    <Avatar src={p.avatar_url} name={p.full_name || 'User'} size="sm" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        {p.full_name}
                        {p.id === user?.id ? ' (You)' : ''}
                      </p>
                      <p className="text-xs text-gray-500">
                        {p.city || 'Earth'} · {p.completed_drives} drives
                      </p>
                    </div>
                    <span className="text-sm font-bold text-green-700">{p.total_points}</span>
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <div className="card">
            <div className="space-y-1">
              {groups.map((g, i) => (
                <div key={g.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-green-50">
                  <span
                    className={`text-sm font-bold w-8 text-center ${
                      i === 0 ? 'text-yellow-500' : i === 1 ? 'text-gray-400' : i === 2 ? 'text-orange-400' : 'text-gray-500'
                    }`}
                  >
                    #{i + 1}
                  </span>
                  <div className="bg-green-100 rounded-xl p-2">
                    <Users className="h-5 w-5 text-green-700" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{g.name}</p>
                    <p className="text-xs text-gray-500">by {g.organizer?.full_name || 'Ward Coordinator'}</p>
                  </div>
                  <Badge variant="success">{g.member_count} members</Badge>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  )
}
