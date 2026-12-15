'use client'
import React, { useState, useEffect, useRef, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import DashboardLayout from '@/frontend/components/layout/DashboardLayout'
import { ASSISTANT_LANGUAGES, getLanguageOption } from '@/shared/data/languages'
import type { AssistantLanguageCode, AssistantMessage } from '@/shared/types'
import { LoadingSpinner } from '@/frontend/components/ui/LoadingSpinner'
import {
  Mic, MicOff, Volume2, VolumeX, Send, Languages,
  Sparkles, Square, Bot, User as UserIcon, Trash2,
} from 'lucide-react'
import toast from 'react-hot-toast'

function AssistantContent() {
  const searchParams = useSearchParams()
  const initialQuestion = searchParams.get('q') || ''

  const [language, setLanguage] = useState<AssistantLanguageCode>('en')
  const [messages, setMessages] = useState<AssistantMessage[]>(() => [
    {
      id: 'greeting-en',
      role: 'assistant',
      text: getLanguageOption('en').greeting,
      language: 'en',
      timestamp: '',
    },
  ])
  const [inputText, setInputText] = useState('')
  const [sending, setSending] = useState(false)
  const [isRecording, setIsRecording] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [autoSpeak, setAutoSpeak] = useState(true)
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const [recordingSeconds, setRecordingSeconds] = useState(0)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const audioChunksRef = useRef<Blob[]>([])
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const chatEndRef = useRef<HTMLDivElement>(null)
  const hasAutoQueriedRef = useRef(false)

  const langOpt = getLanguageOption(language)

  const handleLanguageChange = (newLang: AssistantLanguageCode) => {
    stopSpeaking()
    setLanguage(newLang)
    const nextOpt = getLanguageOption(newLang)
    setMessages((prev) => {
      if (prev.length === 0 || (prev.length === 1 && prev[0].id.startsWith('greeting-'))) {
        return [
          {
            id: `greeting-${newLang}`,
            role: 'assistant',
            text: nextOpt.greeting,
            language: newLang,
            timestamp: '',
          },
        ]
      }
      return prev
    })
  }

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, sending, transcribing])

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel()
      }
    }
  }, [])

  const speakText = (text: string, langCode: AssistantLanguageCode, msgId: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      toast.error('Text-to-speech is not supported in this browser')
      return
    }
    window.speechSynthesis.cancel()
    const targetLang = getLanguageOption(langCode)
    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = targetLang.bcp47
    utterance.rate = 0.98

    const voices = window.speechSynthesis.getVoices()
    const exactVoice =
      voices.find((v) => v.lang.toLowerCase() === targetLang.bcp47.toLowerCase()) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(targetLang.code.toLowerCase()))
    if (exactVoice) utterance.voice = exactVoice

    utterance.onstart = () => setSpeakingId(msgId)
    utterance.onend = () => setSpeakingId(null)
    utterance.onerror = () => setSpeakingId(null)
    window.speechSynthesis.speak(utterance)
  }

  const stopSpeaking = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    setSpeakingId(null)
  }

  const sendMessage = async (textToSend: string, langOverride?: AssistantLanguageCode) => {
    const trimmed = textToSend.trim()
    if (!trimmed || sending) return

    const activeLang = langOverride || language
    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: trimmed,
      language: activeLang,
      timestamp: new Date().toISOString(),
    }

    setMessages((prev) => [...prev, userMsg])
    setInputText('')
    setSending(true)

    try {
      const historyPayload = messages
        .filter((m) => !m.id.startsWith('greeting-'))
        .slice(-6)
        .map((m) => ({ role: m.role, text: m.text }))

      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          language: activeLang,
          history: historyPayload,
        }),
      })

      const data = await res.json()
      if (!res.ok) {
        toast.error(data.error || 'Assistant could not reply')
        return
      }

      const assistantMsg: AssistantMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        language: activeLang,
        recommendedBin: data.recommendedBin || undefined,
        binColor: data.binColor || undefined,
        timestamp: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, assistantMsg])

      if (autoSpeak) {
        speakText(data.speechText || data.reply, activeLang, assistantMsg.id)
      }
    } catch {
      toast.error('Failed to reach Multilingual AI Assistant')
    } finally {
      setSending(false)
    }
  }

  // Handle ?q=... deep-link from Smart Disposal Guidance
  useEffect(() => {
    if (initialQuestion && !hasAutoQueriedRef.current) {
      hasAutoQueriedRef.current = true
      sendMessage(initialQuestion)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion])

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      toast.error('Microphone access is not available in this browser')
      return
    }
    stopSpeaking()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const mimeType = MediaRecorder.isTypeSupported('audio/webm')
        ? 'audio/webm'
        : 'audio/mp4'
      const recorder = new MediaRecorder(stream, { mimeType })
      audioChunksRef.current = []

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop())
        if (timerRef.current) {
          clearInterval(timerRef.current)
          timerRef.current = null
        }
        setRecordingSeconds(0)

        const blob = new Blob(audioChunksRef.current, { type: mimeType })
        if (blob.size < 500) {
          toast.error('Recording was too short. Hold and speak clearly.')
          return
        }

        setTranscribing(true)
        try {
          const ext = mimeType.includes('webm') ? 'webm' : 'm4a'
          const file = new File([blob], `voice.${ext}`, { type: mimeType })
          const formData = new FormData()
          formData.append('audio', file)
          formData.append('language', langOpt.whisperCode)

          const res = await fetch('/api/assistant/transcribe', {
            method: 'POST',
            body: formData,
          })
          const data = await res.json()
          if (!res.ok) {
            toast.error(data.error || 'Could not transcribe voice')
            return
          }
          await sendMessage(data.text, language)
        } catch {
          toast.error('Voice transcription failed')
        } finally {
          setTranscribing(false)
        }
      }

      mediaRecorderRef.current = recorder
      recorder.start()
      setIsRecording(true)
      setRecordingSeconds(0)
      timerRef.current = setInterval(() => {
        setRecordingSeconds((s) => s + 1)
      }, 1000)
    } catch {
      toast.error('Microphone permission denied. Please allow mic access or type below.')
    }
  }

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop()
    }
    setIsRecording(false)
  }

  const clearChat = () => {
    stopSpeaking()
    setMessages([
      {
        id: `greeting-${language}`,
        role: 'assistant',
        text: langOpt.greeting,
        language,
        timestamp: new Date().toISOString(),
      },
    ])
  }

  return (
    <DashboardLayout>
      <div className="page-container max-w-5xl space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="section-title mb-1 flex items-center gap-2">
              <Languages className="h-7 w-7 text-green-700" /> Multilingual Voice AI Assistant
            </h2>
            <p className="text-sm text-gray-600">
              Speak or type in 8 languages for real-time waste segregation & KDMC disposal guidance.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (autoSpeak) stopSpeaking()
                setAutoSpeak(!autoSpeak)
              }}
              className={`px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                autoSpeak
                  ? 'bg-green-700 text-white border-green-700'
                  : 'bg-white text-gray-600 border-green-200 hover:bg-green-50'
              }`}
            >
              {autoSpeak ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              {autoSpeak ? 'Voice Reply: ON' : 'Voice Reply: OFF'}
            </button>
            <button
              onClick={clearChat}
              className="btn-secondary text-xs py-2 px-3 flex items-center gap-1"
              title="Reset conversation"
            >
              <Trash2 className="h-4 w-4" /> Reset
            </button>
          </div>
        </div>

        {/* Language Selector */}
        <div className="card p-4">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2.5">
            Select Assistant Language (Voice Input + Spoken Reply)
          </p>
          <div className="flex flex-wrap gap-2">
            {ASSISTANT_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleLanguageChange(lang.code)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border ${
                  language === lang.code
                    ? 'bg-green-700 text-white border-green-700 shadow-sm'
                    : 'bg-green-50/60 text-green-900 border-green-200 hover:bg-green-100'
                }`}
              >
                {lang.nativeName}{' '}
                <span className="opacity-75 font-normal">({lang.label})</span>
              </button>
            ))}
          </div>
        </div>

        {/* Chat + Voice Area */}
        <div className="card p-0 overflow-hidden flex flex-col">
          {/* Messages */}
          <div className="p-5 space-y-4 h-[380px] overflow-y-auto bg-gradient-to-b from-green-50/40 to-white">
            {messages.map((msg) => {
              const isUser = msg.role === 'user'
              const isSpeaking = speakingId === msg.id
              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : ''}`}
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      isUser ? 'bg-green-700 text-white' : 'bg-emerald-100 text-green-800'
                    }`}
                  >
                    {isUser ? <UserIcon className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                  </div>

                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                      isUser
                        ? 'bg-green-700 text-white rounded-tr-sm'
                        : 'bg-white border border-green-100 text-gray-800 rounded-tl-sm'
                    }`}
                  >
                    {!isUser && msg.recommendedBin && (
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-gray-100 text-xs font-semibold text-gray-800 mb-2">
                        <span
                          className="w-2.5 h-2.5 rounded-full"
                          style={{ backgroundColor: msg.binColor || '#16a34a' }}
                        />
                        {msg.recommendedBin}
                      </div>
                    )}
                    <p className="whitespace-pre-wrap">{msg.text}</p>

                    {!isUser && (
                      <div className="mt-2 pt-2 border-t border-gray-100 flex items-center gap-2">
                        {isSpeaking ? (
                          <button
                            onClick={stopSpeaking}
                            className="text-xs text-red-600 font-semibold flex items-center gap-1 hover:underline"
                          >
                            <Square className="h-3 w-3 fill-current" /> Stop Speaking
                          </button>
                        ) : (
                          <button
                            onClick={() => speakText(msg.text, msg.language, msg.id)}
                            className="text-xs text-green-700 font-semibold flex items-center gap-1 hover:underline"
                          >
                            <Volume2 className="h-3.5 w-3.5" /> Listen ({getLanguageOption(msg.language).nativeName})
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}

            {(transcribing || sending) && (
              <div className="flex items-center gap-2 text-xs text-green-700 font-medium px-2">
                <Sparkles className="h-4 w-4 animate-spin" />
                {transcribing
                  ? 'Transcribing your voice with Groq Whisper...'
                  : `Thinking in ${langOpt.nativeName}...`}
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Sample Prompts in Selected Language */}
          <div className="px-5 py-3 bg-green-50/70 border-t border-green-100 flex flex-wrap gap-2">
            {langOpt.samplePrompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                disabled={sending || transcribing}
                onClick={() => sendMessage(prompt)}
                className="text-xs px-3 py-1.5 rounded-full bg-white text-green-800 border border-green-200 hover:bg-green-100 transition-colors"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Voice + Text Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendMessage(inputText)
            }}
            className="p-4 bg-white border-t border-green-100 flex items-center gap-3"
          >
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              disabled={transcribing || sending}
              className={`h-12 px-4 rounded-2xl font-semibold text-xs flex items-center gap-2 transition-all shrink-0 ${
                isRecording
                  ? 'bg-red-600 hover:bg-red-700 text-white animate-pulse shadow-md'
                  : 'bg-emerald-100 hover:bg-emerald-200 text-green-900'
              }`}
              title={isRecording ? 'Tap to stop recording' : 'Tap to speak'}
            >
              {isRecording ? (
                <>
                  <MicOff className="h-5 w-5" />
                  <span>Stop ({recordingSeconds}s)</span>
                </>
              ) : (
                <>
                  <Mic className="h-5 w-5" />
                  <span className="hidden sm:inline">Speak</span>
                </>
              )}
            </button>

            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={`Ask in ${langOpt.nativeName} or press Speak...`}
              disabled={isRecording || transcribing}
              className="input-field flex-1"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || sending || transcribing || isRecording}
              className="btn-primary h-12 px-5 flex items-center gap-1.5 shrink-0"
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">Send</span>
            </button>
          </form>
        </div>
      </div>
    </DashboardLayout>
  )
}

export default function AssistantPage() {
  return (
    <Suspense
      fallback={
        <DashboardLayout>
          <div className="page-container">
            <LoadingSpinner text="Loading Multilingual Voice Assistant..." />
          </div>
        </DashboardLayout>
      }
    >
      <AssistantContent />
    </Suspense>
  )
}
