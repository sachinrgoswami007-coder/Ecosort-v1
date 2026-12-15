'use client'
import React, { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import Image from 'next/image'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { useAuth, isSupabaseConfigured } from '@/frontend/hooks/useAuth'
import { createClient } from '@/frontend/services/supabaseClient'
import {
  computeFileSha256,
  confirmDemoScanBin,
  getTodayScanCount,
  isDuplicateImageHash,
  loadDemoState,
  recordDemoScan,
} from '@/frontend/store/demoStore'
import { POINT_RULES } from '@/shared/data/rewardsData'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import { EmptyState } from '@/frontend/components/ui/EmptyState'
import { Badge } from '@/frontend/components/ui/Badge'
import { timeAgo } from '@/shared/utils'
import type { WasteScan } from '@/shared/types'
import {
  Camera, Upload, Recycle, AlertTriangle, CheckCircle, XCircle,
  History, X, Sparkles, Image as ImageIcon, Mic, Layers, ShieldCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'

const BIN_CONFIRM_OPTIONS = [
  { id: 'Green', label: 'Green Bin (Wet / Organic)', color: '#16a34a' },
  { id: 'Blue', label: 'Blue Bin (Dry / Recyclable)', color: '#2563eb' },
  { id: 'Red', label: 'Red Bin (Hazardous / Non-Recyclable)', color: '#dc2626' },
  { id: 'Purple', label: 'Purple Point (E-Waste)', color: '#7c3aed' },
]

export default function ScannerPage() {
  const { user, refreshProfile } = useAuth()
  const supabase = createClient()
  const [selectedImage, setSelectedImage] = useState<File | null>(null)
  const [preview, setPreview] = useState<string | null>(null)
  const [scanning, setScanning] = useState(false)
  const [result, setResult] = useState<WasteScan | null>(null)
  const [pointsAwarded, setPointsAwarded] = useState(0)
  const [history, setHistory] = useState<WasteScan[]>([])
  const [loadingHistory, setLoadingHistory] = useState(true)
  const [todayScans, setTodayScans] = useState(0)
  const [duplicateNotice, setDuplicateNotice] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const cameraInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!user) return
    if (!isSupabaseConfigured) {
      const id = setTimeout(() => {
        const state = loadDemoState()
        setHistory(state.scans)
        setTodayScans(getTodayScanCount())
        setLoadingHistory(false)
      }, 0)
      return () => clearTimeout(id)
    }
    const fetchHistory = async () => {
      try {
        const { data } = await supabase
          .from('waste_scans')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20)
        setHistory(data || [])
      } catch {
        // Ignore
      } finally {
        setLoadingHistory(false)
      }
    }
    fetchHistory()
  }, [user, supabase])

  const handleImageSelect = (file: File) => {
    setSelectedImage(file)
    setPreview(URL.createObjectURL(file))
    setResult(null)
    setDuplicateNotice(false)
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) handleImageSelect(file)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && file.type.startsWith('image/')) handleImageSelect(file)
  }

  const clearImage = () => {
    setSelectedImage(null)
    setPreview(null)
    setResult(null)
    setDuplicateNotice(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (cameraInputRef.current) cameraInputRef.current.value = ''
  }

  const handleScan = async () => {
    if (!selectedImage) return
    setScanning(true)
    setResult(null)
    setDuplicateNotice(false)

    try {
      const clientHash = await computeFileSha256(selectedImage)
      const isClientDup = !isSupabaseConfigured && isDuplicateImageHash(clientHash)

      const formData = new FormData()
      formData.append('image', selectedImage)
      const response = await fetch('/api/scan', { method: 'POST', body: formData })
      const data = await response.json()
      if (!response.ok) {
        toast.error(data.error || 'Scan failed')
        return
      }

      if (!isSupabaseConfigured) {
        const recorded = recordDemoScan(data.scan, data.imageHash || clientHash)
        const isDup = isClientDup || recorded.duplicate || Boolean(data.duplicateImage)
        setDuplicateNotice(isDup)
        setPointsAwarded(recorded.pointsEarned)
        const savedScan = recorded.state.scans[0] || data.scan
        setResult(savedScan)
        setHistory(recorded.state.scans)
        setTodayScans(getTodayScanCount())

        if (isDup) {
          toast('Duplicate photo detected — 0 pts awarded (anti-spam)', { icon: '🛡️' })
        } else if (recorded.limitReached) {
          toast(`Daily scan cap reached (${POINT_RULES.SCAN_DAILY_LIMIT}/day) — scan saved!`, { icon: 'ℹ️' })
        } else {
          toast.success(
            recorded.streakBonus > 0
              ? `Scan saved! +${recorded.pointsEarned} pts + ${recorded.streakBonus} streak bonus!`
              : `Scan complete! +${recorded.pointsEarned} points`
          )
        }
        refreshProfile()
      } else {
        setResult(data.scan)
        setPointsAwarded(data.pointsAwarded)
        setDuplicateNotice(Boolean(data.duplicateImage))
        toast.success(
          data.duplicateImage
            ? 'Duplicate image detected — 0 pts awarded'
            : `Scan complete! +${data.pointsAwarded} points`
        )
        setHistory((prev) => [data.scan, ...prev])
        refreshProfile()
      }
    } catch {
      toast.error('Failed to scan image. Please try again.')
    } finally {
      setScanning(false)
    }
  }

  const handleConfirmBin = (binId: string) => {
    if (!result) return
    if (!isSupabaseConfigured) {
      const res = confirmDemoScanBin(result.id, binId)
      if (!res.success) {
        toast('Disposal bin already confirmed for this scan')
        return
      }
      setHistory(res.state.scans)
      const updated = res.state.scans.find((s) => s.id === result.id)
      if (updated) setResult(updated)
      if (res.bonusAwarded > 0) {
        setPointsAwarded((p) => p + res.bonusAwarded)
        toast.success(`Bin confirmed! +${res.bonusAwarded} bonus points`)
      } else {
        toast.error(`Wait — recommended bin is ${result.recommended_bin}. Double-check before tossing!`)
      }
      refreshProfile()
    } else {
      setResult({ ...result, disposal_confirmed: true })
      toast.success('Disposal logged!')
    }
  }

  const getCategoryVariant = (cat: string) => {
    const map: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'purple'> = {
      'Wet Waste': 'success',
      'Dry Waste': 'info',
      'Recyclable': 'warning',
      'Non-Recyclable': 'danger',
      'Hazardous': 'danger',
      'E-Waste': 'purple',
      'Mixed Waste': 'warning',
    }
    return map[cat] || 'default'
  }

  return (
    <DashboardLayout>
      <div className="page-container">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
          <div>
            <h2 className="section-title mb-1 flex items-center gap-2">
              <Camera className="h-7 w-7" /> AI Waste Scanner
            </h2>
            <p className="text-xs text-gray-600">
              +10 pts per verified unique scan (up to {POINT_RULES.SCAN_DAILY_LIMIT}/day) · +5 bonus pts for confirming disposal bin · Mixed materials separated automatically
            </p>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            {!isSupabaseConfigured && (
              <Badge variant="info">
                Today: {todayScans}/{POINT_RULES.SCAN_DAILY_LIMIT} rewarded scans
              </Badge>
            )}
            <Link href="/dashboard/guidance" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" /> Smart Guidance
            </Link>
            <Link href="/dashboard/assistant" className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5">
              <Mic className="h-4 w-4" /> Voice AI
            </Link>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          {/* Scanner Section */}
          <div className="space-y-4">
            {!preview ? (
              <div
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                className="card border-2 border-dashed border-green-300 hover:border-green-400 transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="flex flex-col items-center py-12">
                  <div className="bg-green-100 rounded-full p-4 mb-4">
                    <Upload className="h-10 w-10 text-green-600" />
                  </div>
                  <p className="text-lg font-semibold text-green-800 mb-1">Upload Waste Image</p>
                  <p className="text-sm text-gray-500 mb-4 text-center max-w-sm">
                    Single item or mixed trash (paper, glass, plastic, food) — AI detects each material and assigns separate bins.
                  </p>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      className="btn-secondary text-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        fileInputRef.current?.click()
                      }}
                    >
                      <ImageIcon className="h-4 w-4 inline mr-1" /> Choose File
                    </button>
                    <button
                      type="button"
                      className="btn-primary text-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        cameraInputRef.current?.click()
                      }}
                    >
                      <Camera className="h-4 w-4 inline mr-1" /> Take Photo
                    </button>
                  </div>
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} className="hidden" />
              </div>
            ) : (
              <div className="card">
                <div className="relative w-full h-64">
                  <Image
                    src={preview}
                    alt="Selected waste"
                    fill
                    unoptimized
                    className="object-cover rounded-xl"
                  />
                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute top-2 right-2 bg-black/50 text-white rounded-full p-1.5 hover:bg-black/70 z-10"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <button onClick={handleScan} disabled={scanning} className="btn-primary w-full mt-4">
                  {scanning ? (
                    <span className="flex items-center justify-center gap-2">
                      <Recycle className="h-5 w-5 animate-spin-slow" /> Analyzing with AI...
                    </span>
                  ) : (
                    <span className="flex items-center justify-center gap-2">
                      <Sparkles className="h-5 w-5" /> Scan with AI
                    </span>
                  )}
                </button>
              </div>
            )}

            {scanning && (
              <div className="card text-center py-8 animate-fade-in">
                <Recycle className="h-16 w-16 text-green-500 animate-spin-slow mx-auto mb-4" />
                <p className="text-lg font-semibold text-green-800">Analyzing waste...</p>
                <p className="text-sm text-gray-500 mt-1">
                  Detecting material types, mixed waste &amp; recommended bins
                </p>
              </div>
            )}
          </div>

          {/* Results & History Section */}
          <div>
            {result && (
              <div className="card animate-fade-in">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-bold text-green-800">Scan Results</h3>
                  <div className="flex items-center gap-2">
                    {duplicateNotice && (
                      <Badge variant="warning" className="flex items-center gap-1">
                        <ShieldCheck className="h-3 w-3" /> Duplicate Check: 0 pts
                      </Badge>
                    )}
                    {pointsAwarded > 0 && <Badge variant="success">+{pointsAwarded} pts</Badge>}
                  </div>
                </div>

                {result.needs_verification && (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-4 flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-yellow-800">Low Confidence</p>
                      <p className="text-xs text-yellow-700">AI confidence is low. Please verify this classification.</p>
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <p className="text-2xl font-bold text-gray-800">{result.waste_name}</p>
                    <div className="flex flex-wrap gap-2 mt-1">
                      <Badge variant={getCategoryVariant(result.waste_category)}>
                        {result.waste_category}
                      </Badge>
                      {result.is_mixed && (
                        <Badge variant="warning" className="flex items-center gap-1">
                          <Layers className="h-3 w-3" /> Mixed Materials Detected
                        </Badge>
                      )}
                    </div>
                  </div>

                  {/* Mixed Materials Separate-Bin Breakdown */}
                  {result.is_mixed && result.mixed_items && result.mixed_items.length > 0 && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-2.5">
                      <p className="text-xs font-bold uppercase tracking-wide text-amber-900 flex items-center gap-1.5">
                        <Layers className="h-4 w-4 text-amber-700" />
                        Mixed Waste Detected — Put Each Material in Its Own Bin
                      </p>
                      <div className="space-y-2">
                        {result.mixed_items.map((item, idx) => (
                          <div
                            key={`${item.item}-${idx}`}
                            className="flex items-start gap-3 p-2.5 rounded-xl bg-white border border-amber-100"
                          >
                            <span
                              className="w-4 h-4 rounded-md mt-0.5 shrink-0 border border-black/10"
                              style={{ backgroundColor: item.bin_color || '#2563eb' }}
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span className="text-sm font-semibold text-gray-900">
                                  {item.item} ({item.material})
                                </span>
                                <span className="text-xs font-bold text-green-800">
                                  → {item.recommended_bin}
                                </span>
                              </div>
                              <p className="text-xs text-gray-600 mt-0.5">{item.instruction}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.confidence_score !== null && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1">Confidence</p>
                      <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div
                          className="h-2.5 rounded-full transition-all"
                          style={{
                            width: `${result.confidence_score * 100}%`,
                            backgroundColor:
                              result.confidence_score > 0.7
                                ? '#16a34a'
                                : result.confidence_score > 0.4
                                ? '#eab308'
                                : '#ef4444',
                          }}
                        />
                      </div>
                      <p className="text-xs text-gray-500 mt-1">{Math.round(result.confidence_score * 100)}%</p>
                    </div>
                  )}

                  <div className="flex items-center gap-3 p-3 rounded-xl bg-gray-50">
                    <div className="w-8 h-8 rounded-lg shrink-0" style={{ backgroundColor: result.bin_color || '#6b7280' }} />
                    <div>
                      <p className="text-xs text-gray-500">Recommended Bin</p>
                      <p className="text-sm font-medium">{result.recommended_bin}</p>
                    </div>
                  </div>

                  {/* +5 Bonus Points Bin Confirmation */}
                  <div className="p-3.5 rounded-xl bg-green-50 border border-green-200">
                    <p className="text-xs font-bold text-green-900 mb-2">
                      {result.disposal_confirmed
                        ? '✓ Disposal bin logged!'
                        : `Log the bin you disposed it in (+${POINT_RULES.SCAN_BIN_CONFIRM_BONUS} bonus pts):`}
                    </p>
                    {!result.disposal_confirmed && (
                      <div className="grid grid-cols-2 gap-2">
                        {BIN_CONFIRM_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => handleConfirmBin(opt.id)}
                            className="flex items-center gap-2 p-2 rounded-lg bg-white border border-green-200 hover:bg-green-100 text-left text-xs font-medium text-gray-800 transition-colors"
                          >
                            <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: opt.color }} />
                            <span className="truncate">{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {result.recyclable ? (
                      <>
                        <CheckCircle className="h-5 w-5 text-green-600" />
                        <span className="text-sm font-medium text-green-700">Recyclable</span>
                      </>
                    ) : (
                      <>
                        <XCircle className="h-5 w-5 text-red-500" />
                        <span className="text-sm font-medium text-red-600">Not Recyclable</span>
                      </>
                    )}
                  </div>

                  {result.disposal_instructions && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1 font-medium">Disposal Instructions</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{result.disposal_instructions}</p>
                    </div>
                  )}

                  {result.environmental_impact && (
                    <div>
                      <p className="text-xs text-gray-500 mb-1 font-medium">Environmental Impact</p>
                      <p className="text-sm text-gray-700 leading-relaxed">{result.environmental_impact}</p>
                    </div>
                  )}
                </div>

                <button onClick={clearImage} className="btn-secondary w-full mt-4">
                  Scan Another
                </button>
              </div>
            )}

            {/* Saved Scan History */}
            <div className={`card ${result ? 'mt-6' : ''}`}>
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-green-800 flex items-center gap-2">
                  <History className="h-5 w-5" /> Saved Scan History
                </h3>
                <span className="text-xs text-gray-500">{history.length} saved</span>
              </div>
              {loadingHistory ? (
                <LoadingSpinner size="sm" />
              ) : history.length === 0 ? (
                <EmptyState icon={<Camera className="h-10 w-10" />} title="No scans yet" description="Upload an image to start saving your scan history" />
              ) : (
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {history.map((scan) => (
                    <button
                      type="button"
                      key={scan.id}
                      onClick={() => {
                        setResult(scan)
                        setPointsAwarded(scan.points_awarded || 0)
                      }}
                      className="w-full text-left flex items-center gap-3 p-3 rounded-xl hover:bg-green-50 transition-colors border border-transparent hover:border-green-100"
                    >
                      <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: scan.bin_color || '#22c55e' }} />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{scan.waste_name}</p>
                        <p className="text-xs text-gray-500">
                          {timeAgo(scan.created_at)}
                          {scan.points_awarded > 0 ? ` · +${scan.points_awarded} pts` : ''}
                        </p>
                      </div>
                      <Badge variant={getCategoryVariant(scan.waste_category)}>{scan.waste_category}</Badge>
                    </button>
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
