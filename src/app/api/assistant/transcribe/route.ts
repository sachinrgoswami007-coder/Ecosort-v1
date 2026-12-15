import { NextRequest, NextResponse } from 'next/server'
import { callGroqWhisper, getGroqApiKey } from '@/backend/ai/groq'

export async function POST(request: NextRequest) {
  try {
    if (!getGroqApiKey()) {
      return NextResponse.json(
        { error: 'Voice transcription service not configured (missing GROQ_API_KEY).' },
        { status: 503 }
      )
    }

    const formData = await request.formData()
    const audioFile = formData.get('audio') as File | null
    const language = (formData.get('language') as string | null) || undefined

    if (!audioFile) {
      return NextResponse.json({ error: 'No audio recording provided' }, { status: 400 })
    }

    if (audioFile.size > 15 * 1024 * 1024) {
      return NextResponse.json({ error: 'Audio recording is too large (max 15 MB)' }, { status: 400 })
    }

    const result = await callGroqWhisper({ audioFile, language })
    if (!result.text) {
      return NextResponse.json(
        { error: 'Could not detect speech in the recording. Please try speaking closer to the mic.' },
        { status: 422 }
      )
    }

    return NextResponse.json({
      success: true,
      text: result.text,
      detectedLanguage: result.language || language || 'unknown',
    })
  } catch (error) {
    console.error('Transcription error:', error)
    return NextResponse.json(
      { error: 'Voice transcription failed. Please try again or type your message.' },
      { status: 500 }
    )
  }
}
