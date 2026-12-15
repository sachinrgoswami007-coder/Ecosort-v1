'use client'
import React, { useState } from 'react'
import Link from 'next/link'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { Badge } from '@/frontend/components/ui/Badge'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import type { DisposalGuidanceResult } from '@/shared/types'
import {
  Sparkles, Search, CheckCircle2, XCircle, AlertTriangle,
  Recycle, Leaf, ShieldAlert, Building2, Lightbulb, Mic, History, ArrowRight,
} from 'lucide-react'
import toast from 'react-hot-toast'

const QUICK_ITEMS = [
  'Greasy pizza box',
  'Broken CFL / tube light',
  'Multi-layer chips packet',
  'Expired medicines & blister packs',
  'Tetra Pak juice carton',
  'Used cooking oil',
  'Lithium phone battery',
  'Coconut shells & garden leaves',
]

const BIN_GUIDE = [
  {
    bin: 'Green Bin — Wet / Organic',
    color: 'bg-green-600',
    border: 'border-green-200 bg-green-50/70',
    examples: 'Fruit & vegetable peels, cooked food, tea leaves, eggshells, garden clippings.',
  },
  {
    bin: 'Blue Bin — Dry & Recyclable',
    color: 'bg-blue-600',
    border: 'border-blue-200 bg-blue-50/70',
    examples: 'Rinsed plastic bottles, clean paper/cardboard, metal cans, glass jars, Tetra Pak.',
  },
  {
    bin: 'Red Bin — Domestic Hazardous',
    color: 'bg-red-600',
    border: 'border-red-200 bg-red-50/70',
    examples: 'Expired medicines, sanitary pads/diapers (wrapped), paint cans, syringes, aerosols.',
  },
  {
    bin: 'Purple Point — E-Waste',
    color: 'bg-purple-600',
    border: 'border-purple-200 bg-purple-50/70',
    examples: 'Old phones, chargers, batteries, CFL/LED bulbs, circuit boards, broken cables.',
  },
]

export default function SmartGuidancePage() {
  const [item, setItem] = useState('')
  const [context, setContext] = useState('')
  const [municipality, setMunicipality] = useState('KDMC (Kalyan-Dombivli Municipal Corporation)')
  const [loading, setLoading] = useState(false)
  const [guidance, setGuidance] = useState<DisposalGuidanceResult | null>(null)
  const [modelUsed, setModelUsed] = useState<string | null>(null)
  const [recentQueries, setRecentQueries] = useState<DisposalGuidanceResult[]>([])

  const fetchGuidance = async (queryItem: string) => {
    const trimmed = queryItem.trim()
    if (!trimmed) {
      toast.error('Enter a waste item or choose an example below')
      return
    }
    setItem(trimmed)
    setLoading(true)
    try {
      const res = await fetch('/api/guidance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ item: trimmed, context, municipality }),
      })
      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Failed to get disposal guidance')
        return
      }
      setGuidance(data.guidance)
      setModelUsed(data.model || null)
      setRecentQueries((prev) => {
        const filtered = prev.filter((g) => g.item_name.toLowerCase() !== data.guidance.item_name.toLowerCase())
        return [data.guidance, ...filtered].slice(0, 6)
      })
    } catch {
      toast.error('Network error while contacting AI guidance service')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    fetchGuidance(item)
  }

  return (
    <DashboardLayout>
      <div className="page-container">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <h2 className="section-title mb-1 flex items-center gap-2">
              <Sparkles className="h-7 w-7 text-green-700" /> Smart Disposal Guidance
            </h2>
            <p className="text-sm text-gray-600">
              AI-powered segregation steps, bin matching, and safe disposal rules for any waste item.
            </p>
          </div>
          <Link
            href="/dashboard/assistant"
            className="btn-secondary text-xs py-2 px-4 flex items-center gap-1.5 self-start"
          >
            <Mic className="h-4 w-4 text-green-700" /> Ask Multilingual Voice AI
          </Link>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Query & Result */}
          <div className="lg:col-span-8 space-y-6">
            {/* Search Card */}
            <div className="card">
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-green-900 mb-1.5">
                    What waste item do you need to dispose of?
                  </label>
                  <div className="relative">
                    <Search className="absolute left-3.5 top-3.5 h-5 w-5 text-gray-400" />
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => setItem(e.target.value)}
                      placeholder="e.g., Greasy pizza box, broken CFL bulb, blister medicine pack..."
                      className="input-field pl-11"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Item condition / extra detail (optional)
                    </label>
                    <input
                      type="text"
                      value={context}
                      onChange={(e) => setContext(e.target.value)}
                      placeholder="e.g., half full, food-stained, cracked screen"
                      className="input-field text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">
                      Municipal rule profile
                    </label>
                    <select
                      value={municipality}
                      onChange={(e) => setMunicipality(e.target.value)}
                      className="input-field text-sm"
                    >
                      <option value="KDMC (Kalyan-Dombivli Municipal Corporation)">
                        KDMC (Kalyan-Dombivli) Rules
                      </option>
                      <option value="Standard Urban 3-Bin Municipal Guidelines">
                        Standard 3-Bin Municipal Rules
                      </option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button type="submit" disabled={loading} className="btn-primary flex items-center gap-2">
                    <Sparkles className="h-4 w-4" />
                    {loading ? 'Analyzing...' : 'Get AI Disposal Guidance'}
                  </button>
                  <Link href="/dashboard/scanner" className="text-xs text-green-700 font-medium hover:underline">
                    Have a photo instead? Use AI Waste Scanner →
                  </Link>
                </div>
              </form>

              {/* Quick Examples */}
              <div className="mt-5 pt-4 border-t border-green-100">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Common Confusing Items
                </p>
                <div className="flex flex-wrap gap-2">
                  {QUICK_ITEMS.map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => fetchGuidance(example)}
                      className="text-xs px-3 py-1.5 rounded-full bg-green-50 text-green-800 border border-green-200 hover:bg-green-100 transition-colors"
                    >
                      {example}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Loading State */}
            {loading && (
              <div className="card py-12">
                <LoadingSpinner text="Generating tailored segregation & disposal instructions..." />
              </div>
            )}

            {/* Guidance Result */}
            {!loading && guidance && (
              <div className="card space-y-5 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-green-100">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Badge variant="info">{guidance.waste_category}</Badge>
                      {modelUsed && (
                        <span className="text-[11px] text-gray-400">Powered by Groq ({modelUsed})</span>
                      )}
                    </div>
                    <h3 className="text-2xl font-bold text-gray-900">{guidance.item_name}</h3>
                    {guidance.confidence_note && (
                      <p className="text-xs text-gray-600 mt-1">{guidance.confidence_note}</p>
                    )}
                  </div>
                  <Link
                    href={`/dashboard/assistant?q=${encodeURIComponent(`How should I dispose of ${guidance.item_name}?`)}`}
                    className="btn-secondary text-xs py-2 px-3 flex items-center gap-1.5 shrink-0"
                  >
                    <Mic className="h-3.5 w-3.5" /> Hear in Local Language
                  </Link>
                </div>

                {/* Recommended Bin + Status Flags */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="flex items-center gap-3 p-4 rounded-xl bg-gray-50 border border-gray-200">
                    <div
                      className="w-10 h-10 rounded-xl shrink-0 shadow-inner border border-black/10"
                      style={{ backgroundColor: guidance.bin_color || '#2563eb' }}
                    />
                    <div>
                      <p className="text-xs text-gray-500 font-medium">Recommended Bin</p>
                      <p className="text-sm font-bold text-gray-900">{guidance.recommended_bin}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 p-4 rounded-xl bg-green-50/50 border border-green-100">
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${guidance.recyclable ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}`}>
                      {guidance.recyclable ? <Recycle className="h-3.5 w-3.5" /> : <XCircle className="h-3.5 w-3.5" />}
                      {guidance.recyclable ? 'Recyclable' : 'Not Recyclable'}
                    </span>
                    <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full ${guidance.compostable ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>
                      <Leaf className="h-3.5 w-3.5" />
                      {guidance.compostable ? 'Compostable' : 'Non-Compostable'}
                    </span>
                    {guidance.hazardous && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-red-100 text-red-700">
                        <ShieldAlert className="h-3.5 w-3.5" /> Handle with Care
                      </span>
                    )}
                  </div>
                </div>

                {/* Segregation Steps */}
                {guidance.segregation_steps.length > 0 && (
                  <div>
                    <h4 className="text-sm font-bold text-green-900 mb-2">Step-by-Step Preparation & Segregation</h4>
                    <ol className="space-y-2">
                      {guidance.segregation_steps.map((step, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm text-gray-700">
                          <span className="w-5 h-5 rounded-full bg-green-700 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                            {idx + 1}
                          </span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                )}

                {/* Do's and Don'ts */}
                <div className="grid sm:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-emerald-800 mb-2 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4" /> Do&apos;s
                    </h4>
                    <ul className="space-y-1.5 text-xs text-emerald-950">
                      {guidance.dos.map((d, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-emerald-600 font-bold">•</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-4 rounded-xl bg-red-50/70 border border-red-200">
                    <h4 className="text-xs font-bold uppercase tracking-wide text-red-800 mb-2 flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4" /> Don&apos;ts
                    </h4>
                    <ul className="space-y-1.5 text-xs text-red-950">
                      {guidance.donts.map((d, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <span className="text-red-600 font-bold">•</span>
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* KDMC & Environmental Notes */}
                <div className="grid sm:grid-cols-2 gap-4">
                  {guidance.kdmc_disposal_note && (
                    <div className="p-4 rounded-xl bg-sky-50 border border-sky-200">
                      <h4 className="text-xs font-bold text-sky-900 mb-1 flex items-center gap-1.5">
                        <Building2 className="h-4 w-4 text-sky-700" /> Municipal Guidance
                      </h4>
                      <p className="text-xs text-sky-900 leading-relaxed">{guidance.kdmc_disposal_note}</p>
                      <Link
                        href="/dashboard/municipal"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline mt-2"
                      >
                        Check KDMC Collection Schedule <ArrowRight className="h-3 w-3" />
                      </Link>
                    </div>
                  )}

                  {guidance.reuse_alternatives.length > 0 && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <h4 className="text-xs font-bold text-amber-900 mb-1 flex items-center gap-1.5">
                        <Lightbulb className="h-4 w-4 text-amber-700" /> Reuse & Reduce Ideas
                      </h4>
                      <ul className="space-y-1 text-xs text-amber-950">
                        {guidance.reuse_alternatives.map((tip, i) => (
                          <li key={i}>• {tip}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {guidance.environmental_impact && (
                  <p className="text-xs text-gray-600 bg-gray-50 rounded-xl p-3 border border-gray-100">
                    <strong className="text-gray-800">Environmental Impact:</strong> {guidance.environmental_impact}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right Column: Segregation Reference & Recent Searches */}
          <div className="lg:col-span-4 space-y-6">
            <div className="card">
              <h3 className="font-bold text-green-900 mb-3 text-base">Quick Bin Color Guide</h3>
              <div className="space-y-3">
                {BIN_GUIDE.map((b) => (
                  <div key={b.bin} className={`p-3 rounded-xl border ${b.border}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`w-3 h-3 rounded-full ${b.color}`} />
                      <p className="text-xs font-bold text-gray-900">{b.bin}</p>
                    </div>
                    <p className="text-xs text-gray-600 leading-relaxed">{b.examples}</p>
                  </div>
                ))}
              </div>
            </div>

            {recentQueries.length > 0 && (
              <div className="card">
                <h3 className="font-bold text-green-900 mb-3 text-sm flex items-center gap-1.5">
                  <History className="h-4 w-4" /> Recent Lookups
                </h3>
                <div className="space-y-2">
                  {recentQueries.map((prev) => (
                    <button
                      key={prev.item_name}
                      onClick={() => setGuidance(prev)}
                      className="w-full text-left p-2.5 rounded-xl hover:bg-green-50 border border-transparent hover:border-green-200 transition-all flex items-center gap-2.5"
                    >
                      <span
                        className="w-3 h-3 rounded-full shrink-0"
                        style={{ backgroundColor: prev.bin_color }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-gray-800 truncate">{prev.item_name}</p>
                        <p className="text-[11px] text-gray-500 truncate">{prev.recommended_bin}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}
