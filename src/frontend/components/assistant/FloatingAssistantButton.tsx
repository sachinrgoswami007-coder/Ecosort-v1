'use client'
import React from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Mic } from 'lucide-react'

export function FloatingAssistantButton() {
  const pathname = usePathname()
  if (pathname === '/dashboard/assistant') return null

  return (
    <Link
      href="/dashboard/assistant"
      title="Open Multilingual Voice AI Assistant"
      className="fixed bottom-20 right-5 lg:bottom-6 lg:right-6 z-40 flex items-center gap-2 bg-gradient-to-r from-green-700 to-emerald-600 hover:from-green-800 hover:to-emerald-700 text-white px-4 py-3 rounded-full shadow-lg hover:shadow-xl transition-all group"
    >
      <Mic className="h-5 w-5 group-hover:scale-110 transition-transform" />
      <span className="text-xs font-semibold hidden sm:inline">Voice AI</span>
    </Link>
  )
}
