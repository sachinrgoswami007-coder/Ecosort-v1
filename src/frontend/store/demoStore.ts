import type {
  AppNotification,
  CleaningEvent,
  Group,
  GroupMessage,
  KdmcPickupRequest,
  Reward,
  RewardRedemption,
  WasteScan,
} from '@/shared/types'
import { POINT_RULES } from '@/shared/data/rewardsData'

const STORE_KEY = 'ecosort_demo_state_v1'
export const STORE_UPDATED_EVENT = 'ecosort-store-updated'

export interface DemoState {
  total_points: number
  completed_drives: number
  waste_scans_count: number
  daily_scan_count: number
  last_scan_date: string | null
  streak_days: number
  last_action_date: string | null
  claimed_streaks: number[]
  scans: WasteScan[]
  image_hashes: string[]
  joined_group_ids: string[]
  first_group_bonus_claimed: boolean
  custom_groups: Group[]
  group_messages: Record<string, GroupMessage[]>
  registered_drive_ids: string[]
  checked_in_drive_ids: string[]
  after_photo_drive_ids: string[]
  custom_drives: CleaningEvent[]
  civic_reports: KdmcPickupRequest[]
  completed_guides: string[]
  redemptions: RewardRedemption[]
  notifications: AppNotification[]
}

function todayStr(): string {
  return new Date().toISOString().split('T')[0]
}

function yesterdayStr(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d.toISOString().split('T')[0]
}

const INITIAL_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-seed-1',
    user_id: 'demo-user',
    title: 'KDMC Ghanta Gadi Schedule Active (Prabhag B)',
    message:
      'Wet Waste (Green) collection runs 6:30–9:00 AM and Dry Waste (Blue) runs 7:00–9:45 AM today.',
    type: 'general',
    reference_id: null,
    reference_type: 'kdmc_schedule',
    is_read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 25).toISOString(),
  },
  {
    id: 'notif-seed-2',
    user_id: 'demo-user',
    title: 'Live Cleanup Drive: Kala Talao Lakefront',
    message:
      'RSVP and check in via GPS within 200m of the drive pin to earn +50 points (+25 pts for verified after photo).',
    type: 'event',
    reference_id: 'curated-kala-talao',
    reference_type: 'event',
    is_read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 90).toISOString(),
  },
  {
    id: 'notif-seed-3',
    user_id: 'demo-user',
    title: 'Earn 500+ Points for Zomato Vouchers & Certificates',
    message:
      'Scan waste (+10 pts +5 bin bonus), complete Recycling Guides (+20 pts), and build a 3-day or 7-day streak (+15 / +50 pts).',
    type: 'reward',
    reference_id: null,
    reference_type: 'reward',
    is_read: false,
    created_at: new Date(Date.now() - 1000 * 60 * 240).toISOString(),
  },
  {
    id: 'notif-seed-4',
    user_id: 'demo-user',
    title: 'KDMC Mobile E-Waste Van This Saturday',
    message:
      'Drop dead batteries, old phones, and chargers at Khadakpada Circle (10 AM–1 PM) or Phadke Road (2 PM–5 PM).',
    type: 'general',
    reference_id: null,
    reference_type: 'kdmc_camp',
    is_read: true,
    created_at: new Date(Date.now() - 1000 * 60 * 60 * 18).toISOString(),
  },
]

function createDefaultState(): DemoState {
  return {
    total_points: 120,
    completed_drives: 2,
    waste_scans_count: 0,
    daily_scan_count: 0,
    last_scan_date: null,
    streak_days: 1,
    last_action_date: null,
    claimed_streaks: [],
    scans: [],
    image_hashes: [],
    joined_group_ids: [],
    first_group_bonus_claimed: false,
    custom_groups: [],
    group_messages: {},
    registered_drive_ids: [],
    checked_in_drive_ids: [],
    after_photo_drive_ids: [],
    custom_drives: [],
    civic_reports: [],
    completed_guides: [],
    redemptions: [],
    notifications: INITIAL_NOTIFICATIONS,
  }
}

export function loadDemoState(): DemoState {
  if (typeof window === 'undefined') return createDefaultState()
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return createDefaultState()
    const parsed = JSON.parse(raw) as Partial<DemoState>
    const base = createDefaultState()
    return {
      ...base,
      ...parsed,
      notifications:
        Array.isArray(parsed.notifications) && parsed.notifications.length > 0
          ? parsed.notifications
          : base.notifications,
    }
  } catch {
    return createDefaultState()
  }
}

function saveDemoState(state: DemoState): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state))
    window.dispatchEvent(new Event(STORE_UPDATED_EVENT))
  } catch {
    // Ignore quota errors
  }
}

function pushNotification(
  state: DemoState,
  title: string,
  message: string,
  type: AppNotification['type'] = 'general'
): DemoState {
  const notif: AppNotification = {
    id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    user_id: 'demo-user',
    title,
    message,
    type,
    reference_id: null,
    reference_type: type,
    is_read: false,
    created_at: new Date().toISOString(),
  }
  return {
    ...state,
    notifications: [notif, ...state.notifications].slice(0, 50),
  }
}

function applyDailyStreak(state: DemoState): { next: DemoState; streakBonus: number; streakDay: number } {
  const today = todayStr()
  if (state.last_action_date === today) {
    return { next: state, streakBonus: 0, streakDay: state.streak_days }
  }

  let newStreak = 1
  if (state.last_action_date === yesterdayStr()) {
    newStreak = (state.streak_days || 1) + 1
  }

  let bonus = 0
  const claimed = [...state.claimed_streaks]
  if (newStreak >= 3 && !claimed.includes(3)) {
    bonus += POINT_RULES.STREAK_3_DAYS
    claimed.push(3)
  }
  if (newStreak >= 7 && !claimed.includes(7)) {
    bonus += POINT_RULES.STREAK_7_DAYS
    claimed.push(7)
  }

  let next: DemoState = {
    ...state,
    streak_days: newStreak,
    last_action_date: today,
    claimed_streaks: claimed,
    total_points: state.total_points + bonus,
  }

  if (bonus > 0) {
    next = pushNotification(
      next,
      `${newStreak}-Day Eco Streak Bonus! (+${bonus} pts)`,
      `You stayed consistent for ${newStreak} days in a row and earned +${bonus} bonus points!`,
      'points'
    )
  }

  return { next, streakBonus: bonus, streakDay: newStreak }
}

export async function computeFileSha256(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer)
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

export function isDuplicateImageHash(hash: string): boolean {
  if (!hash) return false
  const state = loadDemoState()
  return state.image_hashes.includes(hash)
}

export function getTodayScanCount(): number {
  const state = loadDemoState()
  return state.last_scan_date === todayStr() ? state.daily_scan_count : 0
}

export function recordDemoScan(scan: WasteScan, imageHash?: string): {
  state: DemoState
  pointsEarned: number
  duplicate: boolean
  limitReached: boolean
  streakBonus: number
} {
  let state = loadDemoState()
  const today = todayStr()
  const currentDaily = state.last_scan_date === today ? state.daily_scan_count : 0
  const duplicate = Boolean(imageHash && state.image_hashes.includes(imageHash))
  const limitReached = currentDaily >= POINT_RULES.SCAN_DAILY_LIMIT

  const pointsEarned = duplicate || limitReached ? 0 : POINT_RULES.SCAN_BASE

  const storedScan: WasteScan = {
    ...scan,
    image_hash: imageHash || scan.image_hash || null,
    points_awarded: pointsEarned,
    disposal_confirmed: false,
  }

  state = {
    ...state,
    total_points: state.total_points + pointsEarned,
    waste_scans_count: state.waste_scans_count + 1,
    daily_scan_count: pointsEarned > 0 ? currentDaily + 1 : currentDaily,
    last_scan_date: today,
    scans: [storedScan, ...state.scans].slice(0, 50),
    image_hashes:
      imageHash && !duplicate
        ? [imageHash, ...state.image_hashes].slice(0, 200)
        : state.image_hashes,
  }

  let streakBonus = 0
  if (pointsEarned > 0) {
    const streakRes = applyDailyStreak(state)
    state = streakRes.next
    streakBonus = streakRes.streakBonus
    state = pushNotification(
      state,
      `Waste Scanned (+${pointsEarned} pts)`,
      `Identified "${scan.waste_name}" (${scan.waste_category}). Confirm the disposal bin for +5 bonus pts!`,
      'points'
    )
  }

  saveDemoState(state)
  return { state, pointsEarned, duplicate, limitReached, streakBonus }
}

export function confirmDemoScanBin(scanId: string, selectedBin: string): {
  success: boolean
  bonusAwarded: number
  isCorrect: boolean
  state: DemoState
} {
  let state = loadDemoState()
  const idx = state.scans.findIndex((s) => s.id === scanId)
  if (idx === -1) {
    return { success: false, bonusAwarded: 0, isCorrect: false, state }
  }
  const scan = state.scans[idx]
  if (scan.disposal_confirmed) {
    return { success: false, bonusAwarded: 0, isCorrect: true, state }
  }

  const rec = (scan.recommended_bin || '').toLowerCase()
  const chosen = selectedBin.toLowerCase()
  const isCorrect =
    scan.is_mixed ||
    rec.includes(chosen) ||
    (chosen === 'green' && (rec.includes('green') || scan.waste_category === 'Wet Waste')) ||
    (chosen === 'blue' && (rec.includes('blue') || scan.waste_category === 'Dry Waste' || scan.waste_category === 'Recyclable')) ||
    (chosen === 'red' && (rec.includes('red') || scan.waste_category === 'Hazardous' || scan.waste_category === 'Non-Recyclable')) ||
    (chosen === 'purple' && (rec.includes('purple') || rec.includes('e-waste') || scan.waste_category === 'E-Waste'))

  const bonus = isCorrect ? POINT_RULES.SCAN_BIN_CONFIRM_BONUS : 0
  const updatedScan: WasteScan = {
    ...scan,
    disposal_confirmed: true,
    points_awarded: (scan.points_awarded || 0) + bonus,
  }
  const scans = [...state.scans]
  scans[idx] = updatedScan

  state = {
    ...state,
    scans,
    total_points: state.total_points + bonus,
  }

  if (bonus > 0) {
    state = pushNotification(
      state,
      `Bin Confirmed! (+${bonus} bonus pts)`,
      `Great job placing "${scan.waste_name}" into the ${selectedBin} bin.`,
      'points'
    )
  }

  saveDemoState(state)
  return { success: true, bonusAwarded: bonus, isCorrect, state }
}

export function completeDemoGuide(guideId: string, title: string): {
  awarded: number
  alreadyDone: boolean
  state: DemoState
} {
  let state = loadDemoState()
  if (state.completed_guides.includes(guideId)) {
    return { awarded: 0, alreadyDone: true, state }
  }
  const awarded = POINT_RULES.LEARNING_COMPLETE
  state = {
    ...state,
    completed_guides: [...state.completed_guides, guideId],
    total_points: state.total_points + awarded,
  }
  const streakRes = applyDailyStreak(state)
  state = pushNotification(
    streakRes.next,
    `Guide Completed (+${awarded} pts)`,
    `You earned +${awarded} points for completing "${title}".`,
    'learning'
  )
  saveDemoState(state)
  return { awarded, alreadyDone: false, state }
}

export function joinDemoGroup(group: Group): {
  alreadyJoined: boolean
  bonusAwarded: number
  state: DemoState
} {
  let state = loadDemoState()
  if (state.joined_group_ids.includes(group.id)) {
    return { alreadyJoined: true, bonusAwarded: 0, state }
  }
  const bonusAwarded = !state.first_group_bonus_claimed
    ? POINT_RULES.FIRST_GROUP_JOIN
    : 0

  state = {
    ...state,
    joined_group_ids: [...state.joined_group_ids, group.id],
    first_group_bonus_claimed: true,
    total_points: state.total_points + bonusAwarded,
  }
  state = pushNotification(
    state,
    bonusAwarded > 0 ? `Joined ${group.name} (+${bonusAwarded} pts)` : `Joined ${group.name}`,
    bonusAwarded > 0
      ? `Welcome to your first local eco community! You earned +${bonusAwarded} bonus points.`
      : `You are now a member of ${group.name}.`,
    'group'
  )
  saveDemoState(state)
  return { alreadyJoined: false, bonusAwarded, state }
}

export function leaveDemoGroup(groupId: string): DemoState {
  const state = loadDemoState()
  const next = {
    ...state,
    joined_group_ids: state.joined_group_ids.filter((id) => id !== groupId),
  }
  saveDemoState(next)
  return next
}

export function addDemoGroupMessage(groupId: string, msg: GroupMessage): DemoState {
  const state = loadDemoState()
  const prevMsgs = state.group_messages[groupId] || []
  const next = {
    ...state,
    group_messages: {
      ...state.group_messages,
      [groupId]: [...prevMsgs, msg],
    },
  }
  saveDemoState(next)
  return next
}

export function createDemoGroup(group: Group): DemoState {
  let state = loadDemoState()
  const bonus = !state.first_group_bonus_claimed ? POINT_RULES.FIRST_GROUP_JOIN : 0
  state = {
    ...state,
    custom_groups: [group, ...state.custom_groups],
    joined_group_ids: [...state.joined_group_ids, group.id],
    first_group_bonus_claimed: true,
    total_points: state.total_points + bonus,
  }
  state = pushNotification(
    state,
    `Community Created: ${group.name}`,
    `Your ward/society group is live! Organize a cleanup with 5+ attendees for +50 points.`,
    'group'
  )
  saveDemoState(state)
  return state
}

export function rsvpDemoDrive(eventId: string, title: string): DemoState {
  let state = loadDemoState()
  if (state.registered_drive_ids.includes(eventId)) return state
  state = {
    ...state,
    registered_drive_ids: [...state.registered_drive_ids, eventId],
  }
  state = pushNotification(
    state,
    `RSVP Confirmed: ${title}`,
    `Check in via GPS within 200m at the event location to earn +50 points!`,
    'event'
  )
  saveDemoState(state)
  return state
}

export function checkInDemoDrive(eventId: string, title: string): {
  alreadyCheckedIn: boolean
  pointsAwarded: number
  state: DemoState
} {
  let state = loadDemoState()
  if (state.checked_in_drive_ids.includes(eventId)) {
    return { alreadyCheckedIn: true, pointsAwarded: 0, state }
  }
  const pointsAwarded = POINT_RULES.DRIVE_GPS_CHECKIN
  const regs = state.registered_drive_ids.includes(eventId)
    ? state.registered_drive_ids
    : [...state.registered_drive_ids, eventId]

  state = {
    ...state,
    registered_drive_ids: regs,
    checked_in_drive_ids: [...state.checked_in_drive_ids, eventId],
    completed_drives: state.completed_drives + 1,
    total_points: state.total_points + pointsAwarded,
  }
  const streakRes = applyDailyStreak(state)
  state = pushNotification(
    streakRes.next,
    `GPS Check-In Verified! (+${pointsAwarded} pts)`,
    `Attendance verified within 200m for "${title}". Upload an after-cleanup photo for +25 more points!`,
    'event'
  )
  saveDemoState(state)
  return { alreadyCheckedIn: false, pointsAwarded, state }
}

export function submitDemoAfterPhoto(
  eventId: string,
  title: string,
  photoHash: string
): { duplicate: boolean; alreadyClaimed: boolean; pointsAwarded: number; state: DemoState } {
  let state = loadDemoState()
  if (state.image_hashes.includes(photoHash)) {
    return { duplicate: true, alreadyClaimed: false, pointsAwarded: 0, state }
  }
  if (state.after_photo_drive_ids.includes(eventId)) {
    return { duplicate: false, alreadyClaimed: true, pointsAwarded: 0, state }
  }
  const pointsAwarded = POINT_RULES.DRIVE_AFTER_PHOTO
  state = {
    ...state,
    after_photo_drive_ids: [...state.after_photo_drive_ids, eventId],
    image_hashes: [photoHash, ...state.image_hashes].slice(0, 200),
    total_points: state.total_points + pointsAwarded,
  }
  state = pushNotification(
    state,
    `Cleanup Evidence Verified (+${pointsAwarded} pts)`,
    `Thank you for uploading an after-cleanup photo for "${title}".`,
    'points'
  )
  saveDemoState(state)
  return { duplicate: false, alreadyClaimed: false, pointsAwarded, state }
}

export function recordDemoCivicReport(report: KdmcPickupRequest): {
  duplicatePhoto: boolean
  pointsAwarded: number
  state: DemoState
} {
  let state = loadDemoState()
  if (report.photoHash && state.image_hashes.includes(report.photoHash)) {
    return { duplicatePhoto: true, pointsAwarded: 0, state }
  }

  const pointsAwarded = report.photoHash ? POINT_RULES.CIVIC_ISSUE_REPORT : 0
  const saved: KdmcPickupRequest = {
    ...report,
    pointsAwarded,
  }

  state = {
    ...state,
    civic_reports: [saved, ...state.civic_reports].slice(0, 25),
    image_hashes: report.photoHash
      ? [report.photoHash, ...state.image_hashes].slice(0, 200)
      : state.image_hashes,
    total_points: state.total_points + pointsAwarded,
  }

  if (pointsAwarded > 0) {
    const streakRes = applyDailyStreak(state)
    state = pushNotification(
      streakRes.next,
      `KDMC Report Submitted (+${pointsAwarded} pts)`,
      `Ticket ${report.id} logged with geo-tagged photo for ${report.area}. +40 bonus pts when resolved!`,
      'general'
    )
  } else {
    state = pushNotification(
      state,
      `KDMC Request Logged (${report.id})`,
      `${report.requestType} logged for ${report.area} (${report.wardCode}). Attach a geo-tagged photo next time for +30 pts!`,
      'general'
    )
  }

  saveDemoState(state)
  return { duplicatePhoto: false, pointsAwarded, state }
}

export function resolveDemoCivicReport(ticketId: string): {
  bonusAwarded: number
  state: DemoState
} {
  let state = loadDemoState()
  const idx = state.civic_reports.findIndex((r) => r.id === ticketId)
  if (idx === -1) return { bonusAwarded: 0, state }

  const existing = state.civic_reports[idx]
  if (existing.resolvedBonusClaimed) return { bonusAwarded: 0, state }

  const bonusAwarded = POINT_RULES.CIVIC_ISSUE_RESOLVED_BONUS
  const updated = {
    ...existing,
    status: 'Resolved' as const,
    resolvedBonusClaimed: true,
  }
  const reports = [...state.civic_reports]
  reports[idx] = updated

  state = {
    ...state,
    civic_reports: reports,
    total_points: state.total_points + bonusAwarded,
  }
  state = pushNotification(
    state,
    `KDMC Ticket Resolved! (+${bonusAwarded} bonus pts)`,
    `Municipal team resolved ${existing.id} (${existing.area}). You earned +${bonusAwarded} bonus points!`,
    'points'
  )
  saveDemoState(state)
  return { bonusAwarded, state }
}

export function redeemDemoReward(reward: Reward): {
  success: boolean
  error?: string
  redemption?: RewardRedemption
  state: DemoState
} {
  let state = loadDemoState()
  if (state.total_points < reward.points_cost) {
    return { success: false, error: 'Not enough points yet', state }
  }

  const codePrefix =
    reward.category === 'certificate'
      ? 'ECOSORT-CERT'
      : reward.name.toLowerCase().includes('zomato')
      ? 'ZOMATO-ECO'
      : 'ECO-COUPON'
  const voucherCode = `${codePrefix}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`

  const redemption: RewardRedemption = {
    id: `red-${Date.now()}`,
    user_id: 'demo-user',
    reward_id: reward.id,
    points_spent: reward.points_cost,
    status: 'fulfilled',
    voucher_code: voucherCode,
    created_at: new Date().toISOString(),
    rewards: reward,
  }

  state = {
    ...state,
    total_points: state.total_points - reward.points_cost,
    redemptions: [redemption, ...state.redemptions],
  }
  state = pushNotification(
    state,
    `Reward Unlocked: ${reward.name}`,
    `Redeemed for ${reward.points_cost} pts! Voucher/Certificate Code: ${voucherCode}`,
    'reward'
  )
  saveDemoState(state)
  return { success: true, redemption, state }
}

export function markDemoNotificationRead(id: string): DemoState {
  const state = loadDemoState()
  const next = {
    ...state,
    notifications: state.notifications.map((n) =>
      n.id === id ? { ...n, is_read: true } : n
    ),
  }
  saveDemoState(next)
  return next
}

export function markAllDemoNotificationsRead(): DemoState {
  const state = loadDemoState()
  const next = {
    ...state,
    notifications: state.notifications.map((n) => ({ ...n, is_read: true })),
  }
  saveDemoState(next)
  return next
}

export function getUnreadDemoNotificationCount(): number {
  const state = loadDemoState()
  return state.notifications.filter((n) => !n.is_read).length
}
