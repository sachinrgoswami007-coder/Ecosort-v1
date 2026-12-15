import { NextRequest, NextResponse } from 'next/server'
import { callGroqChat, getGroqApiKey, type GroqChatMessage } from '@/backend/ai/groq'
import { getLanguageOption } from '@/shared/data/languages'

interface IncomingHistoryItem {
  role: 'user' | 'assistant'
  text: string
}

export async function POST(request: NextRequest) {
  try {
    if (!getGroqApiKey()) {
      return NextResponse.json(
        { error: 'AI assistant not configured (missing GROQ_API_KEY).' },
        { status: 503 }
      )
    }

    const body = await request.json().catch(() => null)
    const message = typeof body?.message === 'string' ? body.message.trim() : ''
    const languageCode = typeof body?.language === 'string' ? body.language : 'en'
    const history: IncomingHistoryItem[] = Array.isArray(body?.history)
      ? body.history.slice(-6)
      : []

    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 })
    }

    const langOpt = getLanguageOption(languageCode)

    const systemPrompt = `You are EcoSort's friendly Multilingual Voice Waste-Segregation & Disposal Assistant.
CRITICAL LANGUAGE RULE: Respond strictly in ${langOpt.label} (${langOpt.nativeName}, code: ${langOpt.code}) unless the user explicitly asks to switch languages.
Be practical, warm, and concise (2-4 clear sentences) so it sounds natural when read aloud by text-to-speech.
Use standard waste segregation rules (Wet/Green, Dry/Blue, Domestic Hazardous/Red, E-Waste/Purple) and include KDMC (Kalyan-Dombivli Municipal Corporation) Ghanta Gadi or drop-off tips when relevant.

Return ONLY valid JSON with these keys:
{
  "reply": "string (clear answer in ${langOpt.label} with practical steps)",
  "speech_text": "string (plain natural text in ${langOpt.label} without markdown bullets or symbols, ready for speech synthesis)",
  "recommended_bin": "string or null (short bin label in English/local e.g. 'Green Bin (Wet Waste)', 'Blue Bin (Dry Waste)', 'Red Bin (Hazardous)', 'Purple E-Waste Point')",
  "bin_color": "hex color string or null (#16a34a, #2563eb, #dc2626, #7c3aed, #eab308)"
}`

    const messages: GroqChatMessage[] = [{ role: 'system', content: systemPrompt }]
    for (const h of history) {
      if ((h.role === 'user' || h.role === 'assistant') && typeof h.text === 'string' && h.text.trim()) {
        messages.push({ role: h.role, content: h.text.trim().slice(0, 600) })
      }
    }
    messages.push({ role: 'user', content: message })

    const { content, model } = await callGroqChat({
      messages,
      temperature: 0.35,
      maxTokens: 1200,
      jsonMode: true,
    })

    const jsonStr = content.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()
    const parsed = JSON.parse(jsonStr) as {
      reply?: string
      speech_text?: string
      recommended_bin?: string | null
      bin_color?: string | null
    }

    const reply = parsed.reply || content
    const speechText = (parsed.speech_text || reply).replace(/[*#_`]/g, '')

    return NextResponse.json({
      success: true,
      reply,
      speechText,
      recommendedBin: parsed.recommended_bin || null,
      binColor: parsed.bin_color || null,
      language: langOpt.code,
      model,
    })
  } catch (error) {
    console.error('Multilingual assistant chat error:', error)
    return NextResponse.json(
      { error: 'Assistant could not respond right now. Please try again.' },
      { status: 500 }
    )
  }
}
