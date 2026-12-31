"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import {
  ArrowUpRightIcon,
  CheckIcon,
  CopyIcon,
  GitBranchIcon,
  RefreshCwIcon,
  SparklesIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react"

import {
  CHAT_MODE_MAP,
  PERSONA_MAP,
  STARTER_PROMPTS,
  type CatUIMessage,
} from "@/lib/ai/config"
import { CatAvatar } from "@/components/cat/cat-avatar"
import { MessageMarkdown } from "@/components/cat/message-markdown"
import { Bubble, BubbleContent } from "@/components/ui/bubble"
import {
  Message,
  MessageAvatar,
  MessageContent,
} from "@/components/ui/message"
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "@/components/ui/trace"
import { cn } from "@/lib/utils"

interface CatMessagesProps {
  messages: CatUIMessage[]
  status: "submitted" | "streaming" | "ready" | "error"
  showRoutingTrace: boolean
  catMeowing: boolean
  onPetCat: () => void
  speakingId: string | null
  onSpeak: (id: string, text: string) => void
  onStopSpeaking: () => void
  onRegenerate: (assistantMessageId: string) => void
  onSelectStarter: (prompt: string) => void
}

function getMessageText(message: CatUIMessage): string {
  return message.parts
    .filter((p): p is { type: "text"; text: string } => p.type === "text")
    .map((p) => p.text)
    .join("")
}

const AssistantTurn = React.memo(function AssistantTurn({
  message,
  isLast,
  isStreaming,
  showRoutingTrace,
  catMeowing,
  onPetCat,
  isSpeaking,
  onSpeak,
  onStopSpeaking,
  onRegenerate,
}: {
  message: CatUIMessage
  isLast: boolean
  isStreaming: boolean
  showRoutingTrace: boolean
  catMeowing: boolean
  onPetCat: () => void
  isSpeaking: boolean
  onSpeak: (id: string, text: string) => void
  onStopSpeaking: () => void
  onRegenerate: (id: string) => void
}) {
  const [copied, setCopied] = React.useState(false)
  const text = getMessageText(message)
  const meta = message.metadata
  const hasFailover = (meta?.failoverTrail?.length ?? 0) > 0
  const modeLabel = meta?.mode ? CHAT_MODE_MAP[meta.mode].label : "Smart Auto"
  const personaLabel = meta?.persona ? PERSONA_MAP[meta.persona].label : null

  const routeTitle = meta
    ? hasFailover
      ? `Switched to ${meta.providerLabel}`
      : meta.isDemo
        ? `${modeLabel} · Preview`
        : `${modeLabel} → ${meta.providerLabel}`
    : isStreaming
      ? "Choosing best brain…"
      : "Jetpack Cat"

  const routeDesc = meta
    ? [
        meta.latencyMs !== undefined ? `${meta.latencyMs}ms` : null,
        meta.totalTokens ? `${meta.totalTokens} tok` : null,
      ]
        .filter(Boolean)
        .join(" · ")
    : undefined

  const handleCopy = async () => {
    if (!text) return
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.985 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.28, ease: [0.16, 0.8, 0.2, 1] }}
    >
      <Message align="start" className="gap-2.5 sm:gap-3">
        <MessageAvatar className="size-8 self-start overflow-visible bg-transparent pt-0.5">
          <CatAvatar
            size="sm"
            active={(isLast && isStreaming) || isSpeaking || (isLast && catMeowing)}
            onClick={onPetCat}
            ariaLabel="Pet Jetpack Cat"
          />
        </MessageAvatar>

        <MessageContent className="gap-1.5">
          {showRoutingTrace && (
            <Trace>
              <TraceCollapsible>
                <TraceCollapsibleTrigger className="rounded-full border border-amber-300/18 bg-amber-400/[0.06] px-2.5 py-1 text-xs hover:bg-amber-400/[0.12]">
                  <TraceLine status={isLast && isStreaming ? "running" : undefined}>
                    <TraceIcon>
                      {hasFailover ? (
                        <GitBranchIcon className="size-3.5 text-amber-300" />
                      ) : (
                        <SparklesIcon className="size-3.5 text-primary" />
                      )}
                    </TraceIcon>
                    <TraceTitle className="text-xs font-medium text-amber-100">
                      {routeTitle}
                    </TraceTitle>
                    {routeDesc && (
                      <TraceDescription className="font-mono text-[11px]">
                        {routeDesc}
                      </TraceDescription>
                    )}
                  </TraceLine>
                </TraceCollapsibleTrigger>
                <TraceCollapsibleContent className="mt-1 rounded-xl border border-amber-300/14 bg-[#121016]/95 px-3 py-2 text-xs text-muted-foreground">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px]">
                    <span>Mode: {modeLabel}</span>
                    {meta?.model && <span translate="no">Model: {meta.model}</span>}
                    {personaLabel && <span>Style: {personaLabel}</span>}
                    {meta?.latencyMs !== undefined && (
                      <span className="tabular-nums">Latency: {meta.latencyMs}ms</span>
                    )}
                  </div>
                  {hasFailover && meta?.failoverTrail && (
                    <div className="mt-1.5 flex flex-col gap-0.5 border-t border-white/10 pt-1.5">
                      <span className="text-[11px] font-medium text-amber-300">
                        Automatic backup switched cleanly
                      </span>
                      {meta.failoverTrail.map((entry, idx) => (
                        <span key={idx} className="text-[11px] text-muted-foreground">
                          {idx + 1}. {entry.provider}: {entry.reason}
                        </span>
                      ))}
                    </div>
                  )}
                </TraceCollapsibleContent>
              </TraceCollapsible>
            </Trace>
          )}

          <Bubble variant="muted" align="start" className="max-w-[92%] sm:max-w-[86%]">
            <BubbleContent className="cat-bubble rounded-2xl rounded-tl-md px-4 py-3 text-foreground">
              {text ? (
                <MessageMarkdown content={text} />
              ) : (
                <span className="inline-flex items-center gap-2 text-sm font-medium">
                  <span className="inline-flex items-center gap-1" aria-hidden="true">
                    <span className="cat-thinking-dot" />
                    <span className="cat-thinking-dot" />
                    <span className="cat-thinking-dot" />
                  </span>
                  <span className="cat-shimmer">Jetpack Cat is thinking…</span>
                </span>
              )}
            </BubbleContent>
          </Bubble>

          {text && !(isLast && isStreaming) && (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="flex items-center gap-0.5 pl-0.5"
            >
              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={handleCopy}
                aria-label={copied ? "Copied message" : "Copy message"}
                className="cat-focus inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-amber-400/10 hover:text-amber-100"
              >
                {copied ? (
                  <motion.span
                    initial={{ scale: 0.7 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 520, damping: 22 }}
                    className="inline-flex items-center gap-1 text-emerald-400"
                  >
                    <CheckIcon className="size-3.5" />
                    <span>Copied</span>
                  </motion.span>
                ) : (
                  <>
                    <CopyIcon className="size-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() =>
                  isSpeaking ? onStopSpeaking() : onSpeak(message.id, text)
                }
                aria-label={isSpeaking ? "Stop reading aloud" : "Read reply aloud"}
                className={cn(
                  "cat-focus inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs transition-colors",
                  isSpeaking
                    ? "bg-amber-400/15 text-amber-200 hover:bg-amber-400/25"
                    : "text-muted-foreground hover:bg-amber-400/10 hover:text-amber-100"
                )}
              >
                {isSpeaking ? (
                  <>
                    <VolumeXIcon className="size-3.5" />
                    <span>Stop</span>
                  </>
                ) : (
                  <>
                    <Volume2Icon className="size-3.5" />
                    <span>Listen</span>
                  </>
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => onRegenerate(message.id)}
                aria-label="Try again"
                className="cat-focus inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs text-muted-foreground transition-colors hover:bg-amber-400/10 hover:text-amber-100"
              >
                <RefreshCwIcon className="size-3.5" />
                <span>Try again</span>
              </motion.button>
            </motion.div>
          )}
        </MessageContent>
      </Message>
    </motion.div>
  )
})

export function CatMessages({
  messages,
  status,
  showRoutingTrace,
  catMeowing,
  onPetCat,
  speakingId,
  onSpeak,
  onStopSpeaking,
  onRegenerate,
  onSelectStarter,
}: CatMessagesProps) {
  const isBusy = status === "submitted" || status === "streaming"

  if (messages.length === 0) {
    return (
      <div className="cat-scroll flex min-h-0 flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-4 py-6 sm:px-8 sm:py-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.16, 0.8, 0.2, 1] }}
          className="flex flex-col items-center gap-3.5 text-center"
        >
          <div className="relative flex flex-col items-center gap-2 pt-4">
            <AnimatePresence>
              {catMeowing && (
                <motion.span
                  key="meow-pill"
                  role="status"
                  aria-live="polite"
                  initial={{ opacity: 0, y: 12, scale: 0.8 }}
                  animate={{ opacity: 1, y: -4, scale: 1 }}
                  exit={{ opacity: 0, y: -14, scale: 0.88 }}
                  transition={{ type: "spring", stiffness: 460, damping: 22 }}
                  className="pointer-events-none absolute -top-2 z-20 rounded-full border border-amber-200/50 bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_100%)] px-3 py-1 text-xs font-bold whitespace-nowrap text-[#140E07] shadow-[0_8px_22px_-6px_rgba(255,158,27,0.75)]"
                >
                  Meow! · මියාව්!
                </motion.span>
              )}
            </AnimatePresence>

            <div className="cat-float relative">
              {/* Expanding amber pulse ring when petted */}
              <AnimatePresence>
                {catMeowing && (
                  <motion.span
                    key="tap-ring"
                    aria-hidden="true"
                    initial={{ scale: 0.82, opacity: 0.7 }}
                    animate={{ scale: 1.4, opacity: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.75, ease: [0.16, 0.8, 0.2, 1] }}
                    className="pointer-events-none absolute inset-0 rounded-full border-2 border-amber-300/75"
                  />
                )}
              </AnimatePresence>

              {/* Coupled warm thruster glow beneath hovering jetpack */}
              <span
                aria-hidden="true"
                className="cat-thruster-glow pointer-events-none absolute right-6 -bottom-2 left-6 h-5 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,158,27,0.48)_0%,rgba(255,209,71,0.16)_50%,transparent_76%)] blur-md"
              />

              <motion.button
                type="button"
                onClick={onPetCat}
                aria-label="Tap Jetpack Cat to hear meow"
                whileHover={{ scale: 1.06, y: -3 }}
                whileTap={{ scale: 0.93, y: 2 }}
                animate={catMeowing ? { rotate: [0, -3, 3, 0] } : { rotate: 0 }}
                transition={{ duration: 0.42, ease: [0.16, 0.8, 0.2, 1] }}
                className="cat-focus group relative flex size-36 cursor-pointer items-center justify-center rounded-3xl sm:size-44"
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "pointer-events-none absolute inset-4 rounded-full bg-[radial-gradient(circle,rgba(255,158,27,0.34)_0%,rgba(255,209,71,0.12)_48%,transparent_75%)] blur-xl transition-opacity",
                    catMeowing ? "opacity-100" : "opacity-65 group-hover:opacity-95"
                  )}
                />
                <img
                  src="/jetpack-cat-hero.jpg"
                  alt="Jetpack Cat hovering in its jetpack"
                  width={352}
                  height={352}
                  draggable={false}
                  className="relative size-full rounded-3xl object-contain select-none [mask-image:radial-gradient(ellipse_78%_76%_at_50%_50%,#000_64%,transparent_100%)]"
                />
              </motion.button>
            </div>

            <span className="text-[11px] font-medium text-muted-foreground/85">
              Tap Jetpack Cat to say hi
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            <h1 className="font-heading text-balance text-2xl font-bold tracking-tight text-[#FFF8EB] sm:text-4xl">
              Hi, I&apos;m{" "}
              <span className="bg-[linear-gradient(90deg,#FFD147_0%,#FF9E1B_58%,#F97316_100%)] bg-clip-text text-transparent">
                Jetpack Cat
              </span>
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-[#DDD5C9]">
              ආයුබෝවන්! සිංහලෙන් හෝ English වලින් අහන්න — නැත්නම් මයික්‍රෆෝනය
              ඔබලා කතා කරන්න.
            </p>
            <p className="text-xs text-muted-foreground">
              Ask me anything, write messages, learn fast, or switch voices anytime.
            </p>
          </div>
        </motion.div>

        <div className="grid w-full max-w-xl grid-cols-1 gap-2.5 sm:grid-cols-2">
          {STARTER_PROMPTS.map((item, idx) => (
            <motion.button
              key={item.label}
              type="button"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: 0.34,
                delay: 0.08 + idx * 0.055,
                ease: [0.16, 0.8, 0.2, 1],
              }}
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              onClick={() => onSelectStarter(item.prompt)}
              className="cat-focus group flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-amber-200/10 bg-[#1B1821]/75 px-4 py-3 text-left transition-[border-color,background-color] duration-150 hover:border-amber-300/40 hover:bg-[#231F2A]/90"
            >
              <span className="text-[13.5px] font-medium text-[#F4EFE6]">
                {item.label}
              </span>
              <ArrowUpRightIcon className="size-4 shrink-0 text-amber-300/75 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-amber-300" />
            </motion.button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <MessageScrollerProvider autoScroll>
      <MessageScroller className="flex-1">
        <MessageScrollerViewport className="cat-scroll px-3 sm:px-5">
          <MessageScrollerContent className="mx-auto w-full max-w-3xl gap-5 py-4 sm:py-6">
            {messages.map((message, index) => {
              const isLast = index === messages.length - 1
              if (message.role === "user") {
                const text = getMessageText(message)
                return (
                  <MessageScrollerItem
                    key={message.id}
                    messageId={message.id}
                    scrollAnchor
                  >
                    <motion.div
                      initial={{ opacity: 0, y: 12, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.24, ease: [0.16, 0.8, 0.2, 1] }}
                    >
                      <Message align="end">
                        <MessageContent>
                          <Bubble
                            variant="default"
                            align="end"
                            className="max-w-[86%] sm:max-w-[78%]"
                          >
                            <BubbleContent className="rounded-2xl rounded-tr-md border border-amber-200/40 bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_52%,#F97316_100%)] px-4 py-2.5 text-[14.5px] leading-relaxed font-semibold text-[#140E07] shadow-[0_10px_28px_-14px_rgba(255,158,27,0.75)]">
                              {text}
                            </BubbleContent>
                          </Bubble>
                        </MessageContent>
                      </Message>
                    </motion.div>
                  </MessageScrollerItem>
                )
              }

              return (
                <MessageScrollerItem key={message.id} messageId={message.id}>
                  <AssistantTurn
                    message={message}
                    isLast={isLast}
                    isStreaming={isBusy}
                    showRoutingTrace={showRoutingTrace}
                    catMeowing={catMeowing}
                    onPetCat={onPetCat}
                    isSpeaking={speakingId === message.id}
                    onSpeak={onSpeak}
                    onStopSpeaking={onStopSpeaking}
                    onRegenerate={onRegenerate}
                  />
                </MessageScrollerItem>
              )
            })}

            {status === "submitted" &&
              messages[messages.length - 1]?.role === "user" && (
                <MessageScrollerItem messageId="cat-thinking">
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: [0.16, 0.8, 0.2, 1] }}
                  >
                    <Message align="start" className="gap-2.5 sm:gap-3">
                      <MessageAvatar className="size-8 self-start overflow-visible bg-transparent pt-0.5">
                        <CatAvatar size="sm" active />
                      </MessageAvatar>
                      <MessageContent>
                        <div className="cat-bubble inline-flex w-fit items-center gap-2.5 rounded-2xl rounded-tl-md px-4 py-2.5">
                          <span className="inline-flex items-center gap-1" aria-hidden="true">
                            <span className="cat-thinking-dot" />
                            <span className="cat-thinking-dot" />
                            <span className="cat-thinking-dot" />
                          </span>
                          <span className="cat-shimmer text-sm font-medium">
                            Jetpack Cat is thinking…
                          </span>
                        </div>
                      </MessageContent>
                    </Message>
                  </motion.div>
                </MessageScrollerItem>
              )}
          </MessageScrollerContent>
        </MessageScrollerViewport>
        <MessageScrollerButton className="cat-pill border-amber-300/35 text-amber-100 shadow-lg" />
      </MessageScroller>
    </MessageScrollerProvider>
  )
}
