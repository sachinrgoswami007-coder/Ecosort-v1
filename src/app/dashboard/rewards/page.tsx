'use client'
import React, { useState, useEffect } from 'react'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import {
  loadDemoState,
  redeemDemoReward,
  STORE_UPDATED_EVENT,
} from '@/frontend/store/demoStore'
import {
  DEFAULT_CHALLENGES,
  DEFAULT_REWARDS,
  POINT_EARNING_GUIDE,
} from '@/shared/data/rewardsData'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { EmptyState } from '@/frontend/components/ui/EmptyState'
import { Badge } from '@/frontend/components/ui/Badge'
import { formatDate } from '@/shared/utils'
import type { Reward, RewardRedemption, Challenge } from '@/shared/types'
import {
  Gift, Coins, Star, ShoppingBag, Zap, Flame, Award, Utensils, ShieldCheck, CheckCircle2,
} from 'lucide-react'
import toast from 'react-hot-toast'

export default function RewardsPage() {
  const { user, refreshProfile } = useAuth()
  const supabase = createClient()
  const [rewards, setRewards] = useState<Reward[]>([])
  const [redemptions, setRedemptions] = useState<RewardRedemption[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [streakDays, setStreakDays] = useState(1)
  const [loading, setLoading] = useState(true)
  const [redeeming, setRedeeming] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    if (!isSupabaseConfigured) {
      const syncDemo = () => {
        const s = loadDemoState()
        setRewards(DEFAULT_REWARDS)
        setChallenges(DEFAULT_CHALLENGES)
        setRedemptions(s.redemptions)
        setStreakDays(s.streak_days || 1)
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
        const [rwRes, rdRes, chRes] = await Promise.all([
          supabase.from('rewards').select('*').eq('is_active', true).order('points_cost'),
          supabase
            .from('reward_redemptions')
            .select('*, rewards(*)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase.from('challenges').select('*').eq('is_active', true),
        ])
        setRewards(rwRes.data && rwRes.data.length > 0 ? rwRes.data : DEFAULT_REWARDS)
        setRedemptions(rdRes.data || [])
        setChallenges(chRes.data && chRes.data.length > 0 ? chRes.data : DEFAULT_CHALLENGES)
      } catch {
        setRewards(DEFAULT_REWARDS)
        setChallenges(DEFAULT_CHALLENGES)
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [user, supabase])

  const handleRedeem = async (reward: Reward) => {
    if (!user || (user.total_points || 0) < reward.points_cost) {
      toast.error(`You need ${reward.points_cost - (user?.total_points || 0)} more points`)
      return
    }
    setRedeeming(reward.id)
    try {
      if (!isSupabaseConfigured) {
        const res = redeemDemoReward(reward)
        if (!res.success) {
          toast.error(res.error || 'Could not redeem')
          return
        }
        setRedemptions(res.state.redemptions)
        toast.success(`Redeemed! Code: ${res.redemption?.voucher_code}`)
        refreshProfile()
        return
      }

      const res = await fetch('/api/rewards/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reward_id: reward.id }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error)
        return
      }
      toast.success('Reward redeemed!')
      refreshProfile()
    } catch {
      toast.error('Failed to redeem')
    } finally {
      setRedeeming(null)
    }
  }

  const getRewardIcon = (reward: Reward) => {
    if (reward.category === 'certificate') return <Award className="h-10 w-10 text-amber-600 mx-auto" />
    if (reward.name.toLowerCase().includes('zomato')) return <Utensils className="h-10 w-10 text-red-500 mx-auto" />
    return <Gift className="h-10 w-10 text-green-600 mx-auto" />
  }

  return (
    <DashboardLayout>
      <div className="page-container space-y-6">
        <h2 className="section-title mb-0 flex items-center gap-2">
          <Gift className="h-7 w-7" /> Rewards &amp; Points Guide
        </h2>

        {/* Points Balance + Streak */}
        <div className="grid md:grid-cols-3 gap-4">
          <div className="md:col-span-2 card bg-gradient-to-r from-green-700 to-green-800 text-white animate-fade-in">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-4">
                <div className="bg-green-500/30 rounded-2xl p-4">
                  <Coins className="h-10 w-10" />
                </div>
                <div>
                  <p className="text-green-200 text-sm">Your Balance</p>
                  <p className="text-4xl font-bold">
                    {user?.total_points || 0}{' '}
                    <span className="text-lg font-normal text-green-300">points</span>
                  </p>
                </div>
              </div>
              <div className="text-xs bg-white/10 rounded-xl px-3 py-2 text-green-100">
                {(user?.total_points || 0) >= 500
                  ? '🎉 500+ pts tier unlocked! Zomato vouchers & Certificates ready.'
                  : `${500 - (user?.total_points || 0)} pts away from 500-pt Certificate & Zomato ₹150 Voucher`}
              </div>
            </div>
          </div>

          <div className="card bg-gradient-to-br from-amber-50 to-orange-50 border-amber-200 flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-orange-100 text-orange-600 shrink-0">
              <Flame className="h-8 w-8" />
            </div>
            <div>
              <p className="text-xs font-semibold text-orange-800 uppercase">Daily Eco Streak</p>
              <p className="text-2xl font-bold text-gray-900">{streakDays} Day{streakDays === 1 ? '' : 's'}</p>
              <p className="text-xs text-gray-600">3 days = +15 pts · 7 days = +50 pts</p>
            </div>
          </div>
        </div>

        {/* Available Rewards (including 500+ Zomato & Certificates) */}
        <div>
          <h3 className="text-lg font-semibold text-green-800 mb-3 flex items-center gap-2">
            <Star className="h-5 w-5" /> Available Rewards, Certificates &amp; Zomato Vouchers
          </h3>
          {loading ? (
            <LoadingSpinner />
          ) : rewards.length === 0 ? (
            <EmptyState
              icon={<Gift className="h-12 w-12" />}
              title="No rewards available"
              description="Check back later for exciting rewards!"
            />
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rewards.map((reward) => {
                const canAfford = (user?.total_points || 0) >= reward.points_cost
                return (
                  <div
                    key={reward.id}
                    className={`card hover:shadow-md transition-shadow animate-fade-in flex flex-col justify-between ${
                      reward.points_cost >= 500 ? 'border-amber-200' : ''
                    }`}
                  >
                    <div>
                      <div
                        className={`rounded-xl p-4 text-center mb-3 relative ${
                          reward.name.toLowerCase().includes('zomato')
                            ? 'bg-red-50'
                            : reward.category === 'certificate'
                            ? 'bg-amber-50'
                            : 'bg-green-100'
                        }`}
                      >
                        {getRewardIcon(reward)}
                        {reward.points_cost >= 500 && (
                          <Badge variant="warning" className="absolute top-2 right-2 text-[10px]">
                            500+ Tier
                          </Badge>
                        )}
                      </div>
                      <h4 className="font-semibold text-green-900">{reward.name}</h4>
                      {reward.description && (
                        <p className="text-sm text-gray-600 mt-1">{reward.description}</p>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-4 pt-3 border-t border-green-50">
                      <span className="text-lg font-bold text-green-700 flex items-center gap-1">
                        <Coins className="h-4 w-4" />
                        {reward.points_cost}
                      </span>
                      <button
                        onClick={() => handleRedeem(reward)}
                        disabled={redeeming === reward.id || !canAfford}
                        className="btn-primary text-sm py-1.5 px-4"
                      >
                        {redeeming === reward.id
                          ? '...'
                          : canAfford
                          ? 'Redeem'
                          : `Need ${reward.points_cost - (user?.total_points || 0)} more`}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        {/* Active Challenges */}
        {challenges.length > 0 && (
          <div>
            <h3 className="text-lg font-semibold text-green-800 mb-3 flex items-center gap-2">
              <Zap className="h-5 w-5" /> Active Challenges
            </h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {challenges.map((ch) => (
                <div key={ch.id} className="card border-l-4 border-l-yellow-400 animate-fade-in">
                  <div className="flex items-start justify-between">
                    <div>
                      <Badge variant={ch.challenge_type === 'daily' ? 'warning' : 'info'}>
                        {ch.challenge_type}
                      </Badge>
                      <h4 className="font-semibold text-sm mt-2">{ch.title}</h4>
                      {ch.description && <p className="text-xs text-gray-500 mt-1">{ch.description}</p>}
                    </div>
                    <span className="text-sm font-bold text-green-700">+{ch.points_reward}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* How to Earn Points Rules */}
        <div className="card space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h3 className="text-lg font-bold text-green-900 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-green-700" /> How to Earn Reward Points &amp; Anti-Abuse Rules
            </h3>
            <Badge variant="success">Fair &amp; Verified</Badge>
          </div>
          <div className="grid md:grid-cols-2 gap-3">
            {POINT_EARNING_GUIDE.map((rule) => (
              <div key={rule.title} className="p-3.5 rounded-xl bg-green-50/50 border border-green-100">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-[11px] font-semibold text-green-700 uppercase tracking-wide">
                    {rule.category}
                  </span>
                  <Badge variant="info">{rule.points}</Badge>
                </div>
                <p className="text-sm font-bold text-gray-900">{rule.title}</p>
                <p className="text-xs text-gray-600 mt-1 leading-relaxed">{rule.description}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Redemption History */}
        <div>
          <h3 className="text-lg font-semibold text-green-800 mb-3 flex items-center gap-2">
            <ShoppingBag className="h-5 w-5" /> Redemption History &amp; Unlocked Vouchers
          </h3>
          {redemptions.length === 0 ? (
            <EmptyState
              icon={<ShoppingBag className="h-10 w-10" />}
              title="No redemptions yet"
              description="Earn points from scans, drives, guides, and KDMC reports to unlock certificates and Zomato vouchers."
            />
          ) : (
            <div className="card">
              <div className="space-y-3">
                {redemptions.map((rd) => (
                  <div key={rd.id} className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-gray-50">
                    <CheckCircle2 className="h-5 w-5 text-green-600 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold truncate">{rd.rewards?.name}</p>
                      <p className="text-xs text-gray-500">
                        {formatDate(rd.created_at)} · {rd.points_spent} pts
                      </p>
                    </div>
                    {rd.voucher_code && (
                      <code className="px-2.5 py-1 rounded-lg bg-green-100 text-green-900 font-mono text-xs font-bold">
                        {rd.voucher_code}
                      </code>
                    )}
                    <Badge variant={rd.status === 'fulfilled' ? 'success' : rd.status === 'cancelled' ? 'danger' : 'warning'}>
                      {rd.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}
