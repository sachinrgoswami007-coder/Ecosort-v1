import type { Challenge, Reward } from '@/shared/types'

export const POINT_RULES = {
  SCAN_BASE: 10,
  SCAN_DAILY_LIMIT: 5,
  SCAN_BIN_CONFIRM_BONUS: 5,
  STREAK_3_DAYS: 15,
  STREAK_7_DAYS: 50,
  LEARNING_COMPLETE: 20,
  DRIVE_GPS_CHECKIN: 50,
  DRIVE_GEOFENCE_METERS: 200,
  DRIVE_AFTER_PHOTO: 25,
  CIVIC_ISSUE_REPORT: 30,
  CIVIC_ISSUE_RESOLVED_BONUS: 40,
  FIRST_GROUP_JOIN: 25,
  ORGANIZE_GROUP_CLEANUP_MIN_5: 50,
} as const

export interface PointEarningGuideItem {
  category: 'Core Daily Actions' | 'Community & Civic Actions' | 'Anti-Abuse & Verification'
  title: string
  points: string
  description: string
}

export const POINT_EARNING_GUIDE: PointEarningGuideItem[] = [
  {
    category: 'Core Daily Actions',
    title: 'AI Waste Scan',
    points: '+10 pts (+5 bin bonus)',
    description:
      'Earn +10 pts per verified unique scan (capped at 5 scans/day), plus +5 bonus pts when you confirm the disposal bin.',
  },
  {
    category: 'Core Daily Actions',
    title: 'Daily Eco Streak',
    points: '+15 to +50 pts',
    description:
      'Scan or log sustainable actions 3 days in a row for +15 pts, scaling up to +50 pts for a 7-day streak.',
  },
  {
    category: 'Core Daily Actions',
    title: 'Recycling Quizzes & Guides',
    points: '+20 pts',
    description:
      'Complete any Recycling Guide or pass the built-in waste segregation quiz.',
  },
  {
    category: 'Community & Civic Actions',
    title: 'Cleanup Drive Participation',
    points: '+50 pts (+25 after photo)',
    description:
      'RSVP and check in via GPS within 200m of an event pin (e.g. Kala Talao or Durgadi Creek), plus +25 pts for a verified after-cleanup photo.',
  },
  {
    category: 'Community & Civic Actions',
    title: 'KDMC Civic Issue Reporting',
    points: '+30 pts (+40 resolved)',
    description:
      'Report an uncollected dump or overflowing bin with geo-tagged photo evidence (+30 pts), plus +40 bonus pts once resolved.',
  },
  {
    category: 'Community & Civic Actions',
    title: 'Eco Community Engagement',
    points: '+25 pts (+50 organize)',
    description:
      'Join your first local KDMC ward or society group (+25 pts), and earn +50 pts for organizing a cleanup with 5+ attendees.',
  },
  {
    category: 'Anti-Abuse & Verification',
    title: 'Duplicate Photo Detection',
    points: 'SHA-256 Verified',
    description:
      'Every waste scan, cleanup after-photo, and civic report photo is hashed so duplicate images cannot claim points twice.',
  },
  {
    category: 'Anti-Abuse & Verification',
    title: '200m Drive Geo-Fencing',
    points: 'GPS Verified',
    description:
      'Drive attendance check-in checks that your live coordinates are within 200 meters of the event location.',
  },
]

export const DEFAULT_REWARDS: Reward[] = [
  {
    id: 'reward-cloth-kit',
    name: 'EcoSort Reusable Segregation Bag Kit',
    description:
      'Color-coded washable Green & Blue household segregation bags for easy daily sorting.',
    image_url: null,
    points_cost: 200,
    category: 'eco-kit',
    is_active: true,
    stock: 40,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'reward-cafe-coupon',
    name: 'Green Cafe ₹100 Organic Treat Coupon',
    description:
      'Redeem ₹100 off at participating zero-plastic neighborhood cafes across Kalyan & Dombivli.',
    image_url: null,
    points_cost: 300,
    category: 'coupon',
    is_active: true,
    stock: 25,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'reward-kdmc-certificate',
    name: 'EcoSort & KDMC Green Citizen Certificate',
    description:
      'Official digital certificate recognizing 500+ points of verified waste segregation and civic eco-action.',
    image_url: null,
    points_cost: 500,
    category: 'certificate',
    is_active: true,
    stock: 999,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'reward-zomato-150',
    name: 'Zomato ₹150 Eco-Champion Food Voucher',
    description:
      'Unlocked at 500+ points! Enjoy ₹150 off restaurant orders on Zomato as a reward for keeping your ward clean.',
    image_url: null,
    points_cost: 500,
    category: 'voucher',
    is_active: true,
    stock: 50,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'reward-zomato-250',
    name: 'Zomato ₹250 Green Diner Coupon',
    description:
      'Save ₹250 on Zomato dining or delivery orders from eco-friendly restaurants using eco-packaging.',
    image_url: null,
    points_cost: 750,
    category: 'voucher',
    is_active: true,
    stock: 30,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'reward-zomato-500',
    name: 'Zomato ₹500 Sustainability Hero Feast Voucher',
    description:
      'Top-tier ₹500 Zomato restaurant ordering voucher plus Gold Sustainability Champion recognition.',
    image_url: null,
    points_cost: 1000,
    category: 'voucher',
    is_active: true,
    stock: 15,
    created_at: '2026-01-01T00:00:00.000Z',
  },
]

export const DEFAULT_CHALLENGES: Challenge[] = [
  {
    id: 'challenge-daily-scan',
    title: 'Sort & Confirm Today',
    description: 'Complete an AI waste scan and confirm the disposal bin (+15 pts total).',
    challenge_type: 'daily',
    requirement_type: 'scans',
    requirement_value: 1,
    points_reward: 15,
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'challenge-streak-3',
    title: '3-Day Consistency Streak',
    description: 'Log scans or eco-actions 3 days in a row to earn +15 bonus points.',
    challenge_type: 'daily',
    requirement_type: 'streak',
    requirement_value: 3,
    points_reward: 15,
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'challenge-weekly-drive',
    title: 'Ward Cleanup Warrior',
    description: 'Check in via GPS (within 200m) at a local KDMC cleanup drive.',
    challenge_type: 'weekly',
    requirement_type: 'drives',
    requirement_value: 1,
    points_reward: 50,
    start_date: '2026-12-01',
    end_date: '2026-12-31',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
  },
]
