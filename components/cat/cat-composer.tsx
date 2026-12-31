"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import {
  ArrowUpIcon,
  HeadphonesIcon,
  MicIcon,
  MicOffIcon,
  MoonIcon,
  SquareIcon,
  VolumeXIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"

interface SpeechRecognitionResultEvent {
  results: ArrayLike<{
    0: { transcript: string }
    isFinal: boolean
  }>
}

interface SpeechRecognitionInstance {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  onresult: ((event: SpeechRecognitionResultEvent) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance

function getSpeechRecognition(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

interface CatComposerProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
  onStop: () => void
  status: "submitted" | "streaming" | "ready" | "error"
  sleepMode: boolean
  onToggleSleepMode: () => void
  voiceMode: boolean
  onToggleVoiceMode: () => void
  language: "auto" | "en" | "si"
}

export function CatComposer({
  value,
  onChange,
  onSubmit,
  onStop,
  status,
  sleepMode,
  onToggleSleepMode,
  voiceMode,
  onToggleVoiceMode,
  language,
}: CatComposerProps) {
  const textareaRef = React.useRef<HTMLTextAreaElement>(null)
  const recognitionRef = React.useRef<SpeechRecognitionInstance | null>(null)
  const [listening, setListening] = React.useState(false)
  const [micNote, setMicNote] = React.useState<string | null>(null)

  const isStreaming = status === "submitted" || status === "streaming"
  const canSend = value.trim().length > 0 && !isStreaming

  React.useEffect(() => {
    const el = textareaRef.current
    if (!el) return
    if (!value) {
      el.style.height = "28px"
      return
    }
    el.style.height = "auto"
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`
  }, [value])

  React.useEffect(() => {
    return () => {
      recognitionRef.current?.stop()
    }
  }, [])

  const toggleMic = () => {
    setMicNote(null)
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop()
      setListening(false)
      return
    }

    const Recognition = getSpeechRecognition()
    if (!Recognition) {
      setMicNote("Voice typing works best in Chrome or Edge.")
      setTimeout(() => setMicNote(null), 3500)
      return
    }

    try {
      const rec = new Recognition()
      rec.lang = language === "si" ? "si-LK" : "en-US"
      rec.interimResults = true
      rec.maxAlternatives = 1

      rec.onresult = (event) => {
        let transcript = ""
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript
        }
        onChange(transcript)
      }
      rec.onerror = () => {
        setListening(false)
        setMicNote("Could not hear microphone. Check browser permission.")
        setTimeout(() => setMicNote(null), 3500)
      }
      rec.onend = () => {
        setListening(false)
      }

      recognitionRef.current = rec
      setListening(true)
      rec.start()
    } catch {
      setListening(false)
      setMicNote("Microphone permission was blocked.")
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      if (canSend) onSubmit()
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay: 0.08, ease: [0.16, 0.8, 0.2, 1] }}
      className="shrink-0"
    >
      <AnimatePresence>
        {micNote && (
          <motion.p
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.16 }}
            className="mx-auto mb-1.5 max-w-3xl px-2 text-xs text-amber-200"
          >
            {micNote}
          </motion.p>
        )}
      </AnimatePresence>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (canSend) onSubmit()
        }}
        className="cat-dock mx-auto flex max-w-3xl flex-col gap-2 rounded-3xl p-3 transition-[border-color,box-shadow] focus-within:border-amber-300/45 focus-within:shadow-[inset_0_1px_0_rgba(255,238,198,0.14),0_18px_46px_-20px_rgba(0,0,0,0.86),0_0_0_3px_rgba(255,158,27,0.16)]"
      >
        <textarea
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            listening
              ? "Listening… speak now"
              : "Ask Jetpack Cat in English or සිංහල…"
          }
          aria-label="Ask Jetpack Cat"
          className="cat-scroll max-h-[140px] min-h-[28px] w-full resize-none overflow-y-auto bg-transparent px-1.5 py-0.5 text-[14.5px] leading-relaxed text-[#FFF8EB] placeholder:text-muted-foreground focus:outline-none"
        />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              role="switch"
              aria-checked={sleepMode}
              onClick={onToggleSleepMode}
              whileTap={{ scale: 0.94 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              className={cn(
                "cat-focus inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
                sleepMode
                  ? "border-amber-300/45 bg-amber-400/18 text-amber-100"
                  : "border-white/10 bg-white/[0.04] text-muted-foreground hover:bg-white/[0.09] hover:text-foreground"
              )}
            >
              <MoonIcon className="size-3.5 shrink-0" />
              <span>Sleep</span>
            </motion.button>

            <motion.button
              type="button"
              role="switch"
              aria-checked={voiceMode}
              onClick={onToggleVoiceMode}
              whileTap={{ scale: 0.94 }}
              transition={{ type: "spring", stiffness: 500, damping: 28 }}
              className={cn(
                "cat-focus inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors",
                voiceMode
                  ? "border-amber-300/45 bg-amber-400/18 text-amber-100"
                  : "border-white/10 bg-white/[0.04] text-muted-foreground hover:bg-white/[0.09] hover:text-foreground"
              )}
            >
              {voiceMode ? (
                <HeadphonesIcon className="size-3.5 shrink-0 text-amber-300" />
              ) : (
                <VolumeXIcon className="size-3.5 shrink-0" />
              )}
              <span>Voice</span>
            </motion.button>
          </div>

          <div className="flex items-center gap-1.5">
            <motion.button
              type="button"
              onClick={toggleMic}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              transition={{ type: "spring", stiffness: 480, damping: 26 }}
              aria-label={listening ? "Stop voice input" : "Speak to Jetpack Cat"}
              aria-pressed={listening}
              className={cn(
                "cat-focus inline-flex size-9 cursor-pointer items-center justify-center rounded-full border transition-colors",
                listening
                  ? "cat-mic-active border-rose-400/60 bg-rose-500/25 text-rose-100"
                  : "border-white/10 bg-white/[0.04] text-amber-200 hover:border-amber-300/40 hover:bg-white/[0.09]"
              )}
            >
              {listening ? (
                <MicOffIcon className="size-4" />
              ) : (
                <MicIcon className="size-4" />
              )}
            </motion.button>

            <AnimatePresence mode="wait" initial={false}>
              {isStreaming ? (
                <motion.button
                  key="stop-btn"
                  type="button"
                  onClick={onStop}
                  aria-label="Stop reply"
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.8, opacity: 0 }}
                  whileHover={{ scale: 1.06 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ type: "spring", stiffness: 480, damping: 26 }}
                  className="cat-focus inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-[#FFF8EB] text-[#140E07]"
                >
                  <SquareIcon className="size-3.5 fill-current" />
                </motion.button>
              ) : (
                <motion.button
                  key="send-btn"
                  type="submit"
                  disabled={!canSend}
                  aria-label="Send message"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  whileHover={canSend ? { scale: 1.06 } : undefined}
                  whileTap={canSend ? { scale: 0.92 } : undefined}
                  transition={{ type: "spring", stiffness: 480, damping: 26 }}
                  className={cn(
                    "cat-focus inline-flex size-9 items-center justify-center rounded-full transition-[filter,opacity] duration-150",
                    canSend
                      ? "cursor-pointer bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_60%,#F97316_100%)] text-[#140E07] shadow-[0_6px_20px_-4px_rgba(255,158,27,0.75)] hover:brightness-110"
                      : "cursor-not-allowed bg-white/[0.08] text-muted-foreground/60"
                  )}
                >
                  <ArrowUpIcon className="size-4 stroke-[2.4]" />
                </motion.button>
              )}
            </AnimatePresence>
          </div>
        </div>
      </form>
    </motion.div>
  )
}
