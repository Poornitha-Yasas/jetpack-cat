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
          initial={{ opacity: 0, y: 12, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 8, scale: 0.95 }}
          transition={{ type: "spring", stiffness: 420, damping: 28 }}
          className="mx-auto mb-2 flex w-full max-w-3xl items-center justify-center px-1"
        >
          <div className="cat-search-shell group relative inline-flex max-w-full items-center gap-1 rounded-full border border-amber-300/25 bg-[linear-gradient(135deg,rgba(36,28,22,0.92),rgba(20,17,25,0.95))] p-1 pr-1.5 shadow-[inset_0_1px_0_rgba(255,232,185,0.16),0_12px_30px_-14px_rgba(255,158,27,0.45)] backdrop-blur-xl">
            <motion.a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ scale: 1.015, y: -1 }}
              whileTap={{ scale: 0.97 }}
              transition={{ type: "spring", stiffness: 460, damping: 26 }}
              className="cat-focus inline-flex min-w-0 items-center gap-2 rounded-full py-1 pr-2.5 pl-1.5 text-xs font-medium text-[#FFF6E6] transition-colors hover:bg-amber-400/10"
            >
              <span className="relative flex size-6 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(145deg,#FFD147_0%,#FF9E1B_100%)] text-[#140E07] shadow-[0_0_14px_-2px_rgba(255,158,27,0.75)]">
                <SearchIcon className="size-3.5 stroke-[2.5]" />
              </span>
              <span className="shrink-0 text-amber-200/90">Search web</span>
              <span className="h-3 w-px shrink-0 bg-amber-300/25" aria-hidden="true" />
              <span className="max-w-[180px] truncate font-semibold text-[#FFF8EB] sm:max-w-[280px]">
                {topic}
              </span>
              <ArrowUpRightIcon className="size-3.5 shrink-0 text-amber-300 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
            </motion.a>

            <button
              type="button"
              onClick={() => setDismissedTopic(topic)}
              aria-label="Hide search shortcut"
              className="cat-focus inline-flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
            >
              <XIcon className="size-3" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
