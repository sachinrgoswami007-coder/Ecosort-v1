'use client'
import React, { useState, useEffect, Suspense } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import {
  addDemoGroupMessage,
  joinDemoGroup,
  leaveDemoGroup,
  loadDemoState,
  STORE_UPDATED_EVENT,
} from '@/frontend/store/demoStore'
import { PRE_SEEDED_COMMUNITIES, PRE_SEEDED_GROUP_MESSAGES } from '@/shared/data/communityData'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { EmptyState } from '@/frontend/components/ui/EmptyState'
import { Badge } from '@/frontend/components/ui/Badge'
import { Avatar } from '@/frontend/components/ui/Avatar'
import { timeAgo } from '@/shared/utils'
import type { Group, GroupMember, GroupMessage, GroupJoinRequest } from '@/shared/types'
import { Users, MessageCircle, Send, MapPin, Globe, Lock, Crown, LogOut, Check, X, Megaphone, ArrowLeft } from 'lucide-react'
import toast from 'react-hot-toast'

function GroupDetailContent() {
  const { id } = useParams()
  const { user, refreshProfile } = useAuth()
  const supabase = createClient()
  const [group, setGroup] = useState<Group | null>(null)
  const [members, setMembers] = useState<GroupMember[]>([])
  const [messages, setMessages] = useState<GroupMessage[]>([])
  const [requests, setRequests] = useState<GroupJoinRequest[]>([])
  const [isMember, setIsMember] = useState(false)
  const [isOrganizer, setIsOrganizer] = useState(false)
  const [tab, setTab] = useState<'discussion' | 'members' | 'requests'>('discussion')
  const [newMessage, setNewMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)

  useEffect(() => {
    if (!user || !id) return
    if (!isSupabaseConfigured) {
      const syncDemo = () => {
        const s = loadDemoState()
        const all = [...s.custom_groups, ...PRE_SEEDED_COMMUNITIES]
        const found = all.find((g) => g.id === id) || null
        const joined = s.joined_group_ids.includes(id as string)
        setGroup(found ? { ...found, member_count: joined ? found.member_count + 1 : found.member_count } : null)
        setIsMember(joined)
        setIsOrganizer(found?.organizer_id === user.id)
        const baseMsgs = PRE_SEEDED_GROUP_MESSAGES[id as string] || []
        const userMsgs = s.group_messages[id as string] || []
        setMessages([...baseMsgs, ...userMsgs])
        const seedMembers: GroupMember[] = found?.organizer
          ? [
              {
                id: `org-${found.id}`,
                group_id: found.id,
                user_id: found.organizer.id,
                role: 'organizer',
                joined_at: found.created_at,
                profiles: found.organizer,
              },
            ]
          : []
        if (joined && found?.organizer_id !== user.id) {
          seedMembers.push({
            id: `me-${user.id}`,
            group_id: id as string,
            user_id: user.id,
            role: 'member',
            joined_at: new Date().toISOString(),
            profiles: user,
          })
        }
        setMembers(seedMembers)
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
        const [groupRes, membersRes, messagesRes] = await Promise.all([
          supabase.from('groups').select('*, organizer:profiles!organizer_id(*)').eq('id', id).single(),
          supabase.from('group_members').select('*, profiles(*)').eq('group_id', id),
          supabase.from('group_messages').select('*, profiles(*)').eq('group_id', id).order('created_at', { ascending: true }).limit(100),
        ])
        setGroup(groupRes.data || PRE_SEEDED_COMMUNITIES.find((g) => g.id === id) || null)
        setMembers(membersRes.data || [])
        setMessages(messagesRes.data || [])
        const memberRecord = (membersRes.data || []).find((m: GroupMember) => m.user_id === user.id)
        setIsMember(!!memberRecord)
        setIsOrganizer(groupRes.data?.organizer_id === user.id)
        if (groupRes.data?.organizer_id === user.id) {
          const reqRes = await supabase.from('group_join_requests').select('*, profiles(*)').eq('group_id', id).eq('status', 'pending')
          setRequests(reqRes.data || [])
        }
      } catch {
        setGroup(PRE_SEEDED_COMMUNITIES.find((g) => g.id === id) || null)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [id, user, supabase])

  const handleDemoJoin = () => {
    if (!group) return
    const res = joinDemoGroup(group)
    if (!res.alreadyJoined) {
      toast.success(
        res.bonusAwarded > 0
          ? `Joined! +${res.bonusAwarded} first-community bonus points`
          : `Joined ${group.name}!`
      )
      refreshProfile()
    }
  }

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newMessage.trim() || !user || !id) return
    setSending(true)
    try {
      if (!isSupabaseConfigured) {
        const msg: GroupMessage = {
          id: `msg-${Date.now()}`,
          group_id: id as string,
          user_id: user.id,
          content: newMessage.trim(),
          is_announcement: false,
          created_at: new Date().toISOString(),
          profiles: user,
        }
        addDemoGroupMessage(id as string, msg)
        setNewMessage('')
        return
      }

      const res = await fetch('/api/groups/message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ group_id: id, content: newMessage.trim() }),
      })
      if (!res.ok) {
        const d = await res.json()
        toast.error(d.error)
        return
      }
      const data = await res.json()
      setMessages((prev) => [...prev, { ...data.message, profiles: user }])
      setNewMessage('')
    } catch {
      toast.error('Failed to send')
    } finally {
      setSending(false)
    }
  }

  const handleRequest = async (requestId: string, action: 'approve' | 'reject') => {
    try {
      const res = await fetch('/api/groups/requests', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ request_id: requestId, action }),
      })
      if (!res.ok) {
        toast.error('Failed')
        return
      }
      toast.success(action === 'approve' ? 'Approved!' : 'Rejected')
      setRequests((prev) => prev.filter((r) => r.id !== requestId))
    } catch {
      toast.error('Failed')
    }
  }

  const handleLeave = async () => {
    if (!user || !id || isOrganizer) {
      toast.error('Organizers cannot leave their own group')
      return
    }
    try {
      if (!isSupabaseConfigured) {
        leaveDemoGroup(id as string)
        toast.success('Left group')
        refreshProfile()
        return
      }
      const res = await fetch('/api/groups/leave', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ group_id: id }),
      })
      if (!res.ok) {
        toast.error('Failed to leave')
        return
      }
      toast.success('Left group')
      setIsMember(false)
    } catch {
      toast.error('Failed')
    }
  }

  if (loading) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <LoadingSpinner text="Loading group..." />
        </div>
      </DashboardLayout>
    )
  }
  if (!group) {
    return (
      <DashboardLayout>
        <div className="page-container">
          <EmptyState title="Group not found" icon={<Users className="h-12 w-12" />} />
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="page-container">
        <Link href="/dashboard/community" className="inline-flex items-center gap-1 text-sm text-green-700 hover:underline mb-4">
          <ArrowLeft className="h-4 w-4" /> Back to Eco Community
        </Link>

        {/* Header */}
        <div className="card mb-6 animate-fade-in">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-2xl font-bold text-green-800">{group.name}</h2>
                {group.is_public ? <Globe className="h-4 w-4 text-green-500" /> : <Lock className="h-4 w-4 text-orange-500" />}
              </div>
              {group.location_name && (
                <p className="text-sm text-gray-500 flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {group.location_name}
                </p>
              )}
              {group.description && <p className="text-gray-600 mt-2">{group.description}</p>}
              <div className="flex flex-wrap gap-1 mt-3">
                {(group.environmental_goals || []).map((g) => (
                  <Badge key={g} variant="success">
                    {g}
                  </Badge>
                ))}
              </div>
              <div className="flex items-center gap-4 mt-3 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {group.member_count} members
                </span>
                <span className="flex items-center gap-1">
                  <Crown className="h-4 w-4" />
                  {group.organizer?.full_name}
                </span>
              </div>
            </div>
            {isMember && !isOrganizer ? (
              <button onClick={handleLeave} className="btn-danger text-sm flex items-center gap-1">
                <LogOut className="h-4 w-4" /> Leave
              </button>
            ) : !isMember && !isSupabaseConfigured ? (
              <button onClick={handleDemoJoin} className="btn-primary text-sm">
                Join Ward Group (+25 pts first group)
              </button>
            ) : null}
          </div>
        </div>

        {!isMember && !group.is_public ? (
          <div className="card text-center py-12">
            <Lock className="h-12 w-12 text-orange-400 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-gray-700">Private Group</h3>
            <p className="text-gray-500">Request to join to see group content</p>
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="flex gap-2 mb-6">
              {[
                { key: 'discussion' as const, label: 'Discussion', icon: MessageCircle },
                { key: 'members' as const, label: 'Members', icon: Users },
                ...(isOrganizer ? [{ key: 'requests' as const, label: `Requests (${requests.length})`, icon: Megaphone }] : []),
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl font-medium text-sm transition-all ${
                    tab === t.key ? 'bg-green-700 text-white' : 'bg-white text-gray-600 hover:bg-green-50 border border-green-100'
                  }`}
                >
                  <t.icon className="h-4 w-4" /> {t.label}
                </button>
              ))}
            </div>

            {tab === 'discussion' && (
              <div className="card">
                <div className="space-y-4 max-h-96 overflow-y-auto mb-4">
                  {messages.length === 0 ? (
                    <EmptyState icon={<MessageCircle className="h-10 w-10" />} title="No messages yet" description="Join the group and start the conversation!" />
                  ) : (
                    messages.map((msg) => (
                      <div key={msg.id} className={`flex gap-3 ${msg.user_id === user?.id ? 'flex-row-reverse' : ''}`}>
                        <Avatar src={msg.profiles?.avatar_url} name={msg.profiles?.full_name || 'User'} size="sm" />
                        <div className={`max-w-xs lg:max-w-md ${msg.user_id === user?.id ? 'text-right' : ''}`}>
                          <p className="text-xs text-gray-500 mb-1">
                            {msg.profiles?.full_name} · {timeAgo(msg.created_at)}
                          </p>
                          <div
                            className={`inline-block px-4 py-2 rounded-2xl text-sm ${
                              msg.user_id === user?.id ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-800'
                            }`}
                          >
                            {msg.content}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
                {isMember && (
                  <form onSubmit={sendMessage} className="flex gap-2">
                    <input
                      type="text"
                      value={newMessage}
                      onChange={(e) => setNewMessage(e.target.value)}
                      placeholder="Type a message..."
                      className="input-field flex-1"
                    />
                    <button type="submit" disabled={sending || !newMessage.trim()} className="btn-primary px-4">
                      <Send className="h-4 w-4" />
                    </button>
                  </form>
                )}
              </div>
            )}

            {tab === 'members' && (
              <div className="card">
                <div className="space-y-3">
                  {members.map((m) => (
                    <div key={m.id} className="flex items-center gap-3 p-3 rounded-xl hover:bg-green-50">
                      <Avatar src={m.profiles?.avatar_url} name={m.profiles?.full_name || 'User'} size="sm" />
                      <div className="flex-1">
                        <p className="text-sm font-medium">{m.profiles?.full_name}</p>
                        <p className="text-xs text-gray-500">Joined {timeAgo(m.joined_at)}</p>
                      </div>
                      {m.role === 'organizer' && (
                        <Badge variant="success">
                          <Crown className="h-3 w-3 inline mr-1" />
                          Organizer
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'requests' && isOrganizer && (
              <div className="card">
                {requests.length === 0 ? (
                  <EmptyState title="No pending requests" icon={<Users className="h-10 w-10" />} />
                ) : (
                  <div className="space-y-3">
                    {requests.map((req) => (
                      <div key={req.id} className="flex items-center gap-3 p-3 rounded-xl bg-yellow-50">
                        <Avatar src={req.profiles?.avatar_url} name={req.profiles?.full_name || 'User'} size="sm" />
                        <div className="flex-1">
                          <p className="text-sm font-medium">{req.profiles?.full_name}</p>
                          {req.message && <p className="text-xs text-gray-500">{req.message}</p>}
                        </div>
                        <div className="flex gap-2">
                          <button onClick={() => handleRequest(req.id, 'approve')} className="p-2 rounded-lg bg-green-100 text-green-700 hover:bg-green-200">
                            <Check className="h-4 w-4" />
                          </button>
                          <button onClick={() => handleRequest(req.id, 'reject')} className="p-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200">
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </DashboardLayout>
  )
}

export default function GroupDetailPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="page-container">
            <LoadingSpinner text="Loading group..." />
          </div>
        </DashboardLayout>
      }
    >
      <GroupDetailContent />
    </Suspense>
  )
}
