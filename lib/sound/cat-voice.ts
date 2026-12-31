let cachedAudio: HTMLAudioElement | null = null

export interface PlayCatMeowOptions {
  volume?: number
  onEnd?: () => void
}

export function playCatMeow(options: PlayCatMeowOptions = {}): boolean {
  if (typeof window === "undefined") return false
  try {
    if (!cachedAudio) {
      cachedAudio = new Audio("/sounds/jetpack-cat-meow.mp3")
      cachedAudio.preload = "auto"
    }
    const audio = cachedAudio
    audio.volume = Math.max(0, Math.min(1, options.volume ?? 0.72))
    audio.onended = options.onEnd ?? null
    audio.currentTime = 0
    const playPromise = audio.play()
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(() => {
        options.onEnd?.()
      })
    }
    return true
  } catch {
    options.onEnd?.()
    return false
  }
}
