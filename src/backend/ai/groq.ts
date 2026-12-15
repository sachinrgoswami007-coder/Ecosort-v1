export interface GroqChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface GroqChatOptions {
  messages: GroqChatMessage[]
  temperature?: number
  maxTokens?: number
  jsonMode?: boolean
  models?: string[]
}

const DEFAULT_CHAT_MODELS = [
  'openai/gpt-oss-120b',
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
]

export function getGroqApiKey(): string | undefined {
  return process.env.GROQ_API_KEY
}

export async function callGroqChat({
  messages,
  temperature = 0.3,
  maxTokens = 2048,
  jsonMode = false,
  models = DEFAULT_CHAT_MODELS,
}: GroqChatOptions): Promise<{ content: string; model: string }> {
  const apiKey = getGroqApiKey()
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured')
  }

  let lastError = 'Unknown Groq error'

  for (const model of models) {
    const body: Record<string, unknown> = {
      model,
      messages,
      temperature,
      max_tokens: maxTokens,
    }

    if (model.startsWith('openai/gpt-oss')) {
      body.reasoning_effort = 'low'
    }
    if (jsonMode) {
      body.response_format = { type: 'json_object' }
    }

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        })

        if (res.ok) {
          const data = await res.json()
          const rawContent: string = data.choices?.[0]?.message?.content || ''
          const cleaned = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, '').trim()
          if (cleaned) {
            return { content: cleaned, model: data.model || model }
          }
          lastError = `Empty response from ${model}`
          break
        }

        lastError = await res.text()
        if (res.status === 404 || res.status === 400) break
        if (res.status === 429 || res.status === 503) {
          await new Promise((r) => setTimeout(r, 1000))
        }
      } catch (err) {
        lastError = String(err)
      }
    }
  }

  throw new Error(`Groq chat request failed: ${lastError}`)
}

export async function callGroqWhisper({
  audioFile,
  language,
}: {
  audioFile: File
  language?: string
}): Promise<{ text: string; language?: string }> {
  const apiKey = getGroqApiKey()
  if (!apiKey) {
    throw new Error('GROQ_API_KEY is not configured')
  }

  const whisperModels = ['whisper-large-v3-turbo', 'whisper-large-v3']
  let lastError = 'Unknown transcription error'

  for (const model of whisperModels) {
    const formData = new FormData()
    formData.append('file', audioFile, audioFile.name || 'recording.webm')
    formData.append('model', model)
    formData.append('response_format', 'verbose_json')
    if (language && language !== 'auto') {
      formData.append('language', language)
    }

    try {
      const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
        },
        body: formData,
      })

      if (res.ok) {
        const data = await res.json()
        return {
          text: (data.text || '').trim(),
          language: data.language,
        }
      }

      lastError = await res.text()
      if (res.status === 404) continue
    } catch (err) {
      lastError = String(err)
    }
  }

  throw new Error(`Groq Whisper transcription failed: ${lastError}`)
}
