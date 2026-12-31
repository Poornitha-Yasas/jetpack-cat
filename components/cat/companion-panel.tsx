"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import {
  CheckIcon,
  DownloadIcon,
  MessageSquarePlusIcon,
  PencilIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"

import {
  CHAT_MODE_MAP,
  type ChatMode,
  type ProviderStatusResponse,
} from "@/lib/ai/config"
import type { ConversationRecord } from "@/lib/storage/conversations"
import { SearchPill } from "@/components/cat/search-pill"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

interface CompanionPanelProps {
  activeMode: ChatMode
  providerStatus: ProviderStatusResponse | null
  topic: string
  conversations: ConversationRecord[]
  activeId: string
  onSelectConversation: (id: string) => void
  onNewChat: () => void
  onRenameConversation: (id: string, title: string) => void
  onDeleteConversation: (id: string) => void
  onExportConversation: (conv: ConversationRecord) => void
  onOpenSettings: (tab?: "brain" | "style" | "keys") => void
  mobileOpen: boolean
  onCloseMobile: () => void
}

function isSameDay(a: number, b: number): boolean {
  const da = new Date(a)
  const db = new Date(b)
  return (
    da.getFullYear() === db.getFullYear() &&
    da.getMonth() === db.getMonth() &&
    da.getDate() === db.getDate()
  )
}

function PanelBody({
  activeMode,
  providerStatus,
  topic,
  conversations,
  activeId,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onExportConversation,
  onOpenSettings,
  onAfterNavigate,
}: Omit<CompanionPanelProps, "mobileOpen" | "onCloseMobile"> & {
  onAfterNavigate?: () => void
}) {
  const [query, setQuery] = React.useState("")
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [draftTitle, setDraftTitle] = React.useState("")

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return conversations
    return conversations.filter((c) => c.title.toLowerCase().includes(q))
  }, [conversations, query])

  const { today, earlier } = React.useMemo(() => {
    const now = Date.now()
    const t: ConversationRecord[] = []
    const e: ConversationRecord[] = []
    for (const c of filtered) {
      if (isSameDay(c.updatedAt, now)) t.push(c)
      else e.push(c)
    }
    return { today: t, earlier: e }
  }, [filtered])

  const commitRename = (id: string) => {
    const trimmed = draftTitle.trim()
    if (trimmed) onRenameConversation(id, trimmed)
    setEditingId(null)
  }

  const modeInfo = CHAT_MODE_MAP[activeMode]
  const liveCount = providerStatus?.configuredCount ?? 0

  const renderGroup = (label: string, items: ConversationRecord[]) => {
    if (items.length === 0) return null
    return (
      <div className="flex flex-col gap-1">
        <span className="px-2 pt-2 pb-1 text-[10.5px] font-semibold tracking-wider text-muted-foreground uppercase">
          {label}
        </span>
        <AnimatePresence initial={false}>
          {items.map((conv) => {
            const isActive = conv.id === activeId
            if (editingId === conv.id) {
              return (
                <motion.div
                  key={conv.id}
                  layout
                  initial={{ opacity: 0, scale: 0.97 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.16 }}
                  className="flex items-center gap-1 rounded-xl bg-accent px-2 py-1.5"
                >
                  <input
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") commitRename(conv.id)
                      if (e.key === "Escape") setEditingId(null)
                    }}
                    autoFocus
                    aria-label="Rename chat"
                    className="cat-focus min-w-0 flex-1 rounded bg-background/70 px-1.5 py-0.5 text-xs text-foreground"
                  />
                  <Button
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Save title"
                    onClick={() => commitRename(conv.id)}
                  >
                    <CheckIcon className="size-3.5 text-emerald-400" />
                  </Button>
                </motion.div>
              )
            }

            return (
              <motion.div
                key={conv.id}
                layout
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10, scale: 0.95 }}
                transition={{ duration: 0.2, ease: [0.16, 0.8, 0.2, 1] }}
                className={cn(
                  "group flex items-center gap-1 rounded-xl px-2.5 py-2 transition-colors",
                  isActive
                    ? "border border-amber-300/30 bg-amber-400/12 text-[#FFF8EB]"
                    : "border border-transparent hover:bg-white/[0.045]"
                )}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectConversation(conv.id)
                    onAfterNavigate?.()
                  }}
                  className="cat-focus flex min-w-0 flex-1 cursor-pointer flex-col items-start rounded text-left"
                >
                  <span className="w-full truncate text-[13px] font-medium">
                    {conv.title}
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {conv.messages.length} messages
                  </span>
                </button>
                <div className="flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(conv.id)
                      setDraftTitle(conv.title)
                    }}
                    aria-label={`Rename ${conv.title}`}
                    className="cat-focus inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
                  >
                    <PencilIcon className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onExportConversation(conv)}
                    aria-label={`Export ${conv.title}`}
                    className="cat-focus inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-white/10 hover:text-foreground"
                  >
                    <DownloadIcon className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conv.id)}
                    aria-label={`Delete ${conv.title}`}
                    className="cat-focus inline-flex size-6 cursor-pointer items-center justify-center rounded-md text-muted-foreground hover:bg-destructive/15 hover:text-destructive"
                  >
                    <Trash2Icon className="size-3" />
                  </button>
                </div>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col gap-3 p-3.5">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <div className="flex items-center gap-2">
          <span className="font-heading text-sm font-semibold tracking-tight text-[#FFF8EB]">
            Chats
          </span>
          <span className="rounded-full border border-amber-300/20 bg-amber-400/12 px-2 py-0.5 font-mono text-[10.5px] font-medium text-amber-200 tabular-nums">
            {conversations.length}
          </span>
        </div>

        {onAfterNavigate && (
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={onAfterNavigate}
            aria-label="Close panel"
            className="lg:hidden"
          >
            <XIcon className="size-4" />
          </Button>
        )}
      </div>

      <motion.div
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 460, damping: 28 }}
      >
        <Button
          variant="secondary"
          onClick={() => {
            onNewChat()
            onAfterNavigate?.()
          }}
          className="h-9 w-full justify-between rounded-xl border border-amber-300/25 bg-amber-400/12 px-3 text-xs font-medium text-amber-100 hover:bg-amber-400/20"
        >
          <span className="inline-flex items-center gap-2">
            <MessageSquarePlusIcon className="size-4 text-primary" />
            New chat
          </span>
          <kbd className="rounded border border-amber-300/20 bg-black/25 px-1.5 py-0.5 font-mono text-[10px] text-amber-200/80">
            Ctrl K
          </kbd>
        </Button>
      </motion.div>

      <div className="relative">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search chats…"
          aria-label="Search saved chats"
          className="cat-focus h-8 w-full rounded-xl border border-white/[0.08] bg-black/25 pr-2.5 pl-8 text-xs text-foreground placeholder:text-muted-foreground"
        />
      </div>

      <div className="cat-scroll flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto pr-0.5">
        {filtered.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-white/12 px-3 py-10 text-center"
          >
            <span className="text-xs font-medium text-foreground/85">
              {conversations.length === 0 ? "No saved chats yet" : "No matches"}
            </span>
            <span className="text-[11px] leading-relaxed text-muted-foreground">
              {conversations.length === 0
                ? "Your chats are saved privately in this browser."
                : "Try a different keyword."}
            </span>
          </motion.div>
        ) : (
          <>
            {renderGroup("Today", today)}
            {renderGroup("Earlier", earlier)}
          </>
        )}
      </div>

      <SearchPill topic={topic} />

      <motion.button
        type="button"
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: "spring", stiffness: 460, damping: 28 }}
        onClick={() => {
          onOpenSettings("brain")
          onAfterNavigate?.()
        }}
        className="cat-focus group flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-left transition-colors hover:border-amber-300/35 hover:bg-amber-400/[0.08]"
      >
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-xs font-semibold text-foreground">
            {modeInfo.label}
          </span>
          <span className="truncate text-[11px] text-muted-foreground tabular-nums">
            {liveCount > 0
              ? `${liveCount}/2 free AI keys live`
              : "Preview · Tap to connect key"}
          </span>
        </div>
        <SlidersHorizontalIcon className="size-4 shrink-0 text-primary transition-transform duration-200 group-hover:rotate-12" />
      </motion.button>
    </div>
  )
}

export function CompanionPanel(props: CompanionPanelProps) {
  return (
    <>
      <motion.aside
        initial={{ opacity: 0, x: 14 }}
        animate={{ opacity: 1, x: 0 }}
        transition={{ duration: 0.36, delay: 0.06, ease: [0.16, 0.8, 0.2, 1] }}
        className="cat-glass hidden w-[276px] shrink-0 overflow-hidden rounded-3xl lg:flex lg:flex-col"
      >
        <PanelBody
          activeMode={props.activeMode}
          providerStatus={props.providerStatus}
          topic={props.topic}
          conversations={props.conversations}
          activeId={props.activeId}
          onSelectConversation={props.onSelectConversation}
          onNewChat={props.onNewChat}
          onRenameConversation={props.onRenameConversation}
          onDeleteConversation={props.onDeleteConversation}
          onExportConversation={props.onExportConversation}
          onOpenSettings={props.onOpenSettings}
        />
      </motion.aside>

      <AnimatePresence>
        {props.mobileOpen && (
          <>
            <motion.div
              key="panel-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              onClick={props.onCloseMobile}
              className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
              aria-hidden="true"
            />
            <motion.aside
              key="mobile-panel"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 380, damping: 34 }}
              aria-label="Chats"
              className="cat-glass fixed inset-y-0 right-0 z-50 w-[290px] max-w-[88vw] overscroll-contain rounded-l-3xl border-r-0 lg:hidden"
            >
              <PanelBody
                activeMode={props.activeMode}
                providerStatus={props.providerStatus}
                topic={props.topic}
                conversations={props.conversations}
                activeId={props.activeId}
                onSelectConversation={props.onSelectConversation}
                onNewChat={props.onNewChat}
                onRenameConversation={props.onRenameConversation}
                onDeleteConversation={props.onDeleteConversation}
                onExportConversation={props.onExportConversation}
                onOpenSettings={props.onOpenSettings}
                onAfterNavigate={props.onCloseMobile}
              />
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  )
}
