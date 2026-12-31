"use client"

import { motion } from "motion/react"

import { cn } from "@/lib/utils"

interface CatAvatarProps {
  size?: "sm" | "md" | "lg" | "hero"
  active?: boolean
  onClick?: () => void
  ariaLabel?: string
  className?: string
}

export function CatAvatar({
  size = "md",
  active = false,
  onClick,
  ariaLabel = "Pet Jetpack Cat",
  className,
}: CatAvatarProps) {
  const sizeClass =
    size === "hero"
      ? "size-20 sm:size-24"
      : size === "lg"
        ? "size-14"
        : size === "sm"
          ? "size-8"
          : "size-10"

  const inner = (
    <>
      <div
        aria-hidden="true"
        className={cn(
          "pointer-events-none absolute inset-0 rounded-full transition-opacity",
          active ? "cat-aura cat-aura-active opacity-100" : "cat-aura opacity-65"
        )}
      />
      <img
        src="/jetpack-cat-avatar-v2.jpg"
        alt="Jetpack Cat"
        width={192}
        height={192}
        draggable={false}
        className="relative size-full rounded-full object-cover ring-1 ring-amber-300/45 select-none"
      />
    </>
  )

  if (onClick) {
    return (
      <motion.button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: "spring", stiffness: 460, damping: 24 }}
        className={cn(
          "cat-focus relative shrink-0 cursor-pointer rounded-full p-[2px]",
          sizeClass,
          className
        )}
      >
        {inner}
      </motion.button>
    )
  }

  return (
    <div
      className={cn(
        "relative shrink-0 rounded-full p-[2px]",
        sizeClass,
        className
      )}
    >
      {inner}
    </div>
  )
}
