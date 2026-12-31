"use client"

import * as React from "react"
import { AnimatePresence, motion } from "motion/react"
import { ArrowUpRightIcon, SearchIcon, XIcon } from "lucide-react"

interface SearchPillProps {
  topic: string
}

export function SearchPill({ topic }: SearchPillProps) {
  const [dismissedTopic, setDismissedTopic] = React.useState<string | null>(null)
  const visible = Boolean(topic) && topic !== dismissedTopic
  const href = `https://www.google.com/search?q=${encodeURIComponent(topic)}`

  return (
    <AnimatePresence mode="wait">
      {visible && (
        <motion.div
          key={topic}
          initial={{ opacity: 0, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className="w-full shrink-0"
        >
          <div className="cat-search-shell group relative flex w-full items-center gap-1 rounded-2xl border border-amber-300/25 bg-[linear-gradient(135deg,rgba(36,28,22,0.92),rgba(20,17,25,0.95))] p-1.5 shadow-[inset_0_1px_0_rgba(255,232,185,0.16),0_10px_24px_-14px_rgba(255,158,27,0.45)] backdrop-blur-xl">
            <motion.a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ scale: 1.01, y: -1 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: "spring", stiffness: 460, damping: 26 }}
              className="cat-focus flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-1.5 py-1 transition-colors hover:bg-amber-400/10"
            >
              <span className="relative flex size-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_100%)] text-[#140E07] shadow-[0_0_14px_-2px_rgba(255,158,27,0.75)]">
                <SearchIcon className="size-3.5 stroke-[2.5]" />
              </span>

              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-[10px] font-semibold tracking-wider text-amber-200/85 uppercase">
                  Search web
                </span>
                <span className="truncate text-xs font-semibold text-[#FFF8EB]">
                  {topic}
                </span>
              </span>

              <ArrowUpRightIcon className="size-3.5 shrink-0 text-amber-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </motion.a>

            <button
              type="button"
              onClick={() => setDismissedTopic(topic)}
              aria-label="Hide search shortcut"
              className="cat-focus inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
            >
              <XIcon className="size-3" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
