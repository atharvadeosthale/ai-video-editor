import { useRef, useCallback, useEffect } from 'react'
import { useVideoStore } from '@renderer/stores/video.store'

export function useVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const isSeeking = useRef(false)

  const {
    filePath,
    isPlaying,
    currentTime,
    volume,
    playbackRate,
    duration,
    metadata,
    setCurrentTime,
    setIsPlaying
  } = useVideoStore()

  const fps = metadata?.fps || 30
  const frameDuration = 1 / fps

  // Sync video element with store state
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (isPlaying && video.paused) {
      video.play().catch(() => setIsPlaying(false))
    } else if (!isPlaying && !video.paused) {
      video.pause()
    }
  }, [isPlaying, setIsPlaying])

  // Sync volume
  useEffect(() => {
    const video = videoRef.current
    if (video) {
      video.volume = volume
    }
  }, [volume])

  // Sync playback rate
  useEffect(() => {
    const video = videoRef.current
    if (video) {
      video.playbackRate = Math.abs(playbackRate)
    }
  }, [playbackRate])

  // Handle time updates from video element
  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current
    if (video && !isSeeking.current) {
      setCurrentTime(video.currentTime)
    }
  }, [setCurrentTime])

  // Handle seeking from store
  useEffect(() => {
    const video = videoRef.current
    if (!video || isSeeking.current) return

    const diff = Math.abs(video.currentTime - currentTime)
    // Only seek if difference is significant (more than a frame)
    if (diff > frameDuration) {
      isSeeking.current = true
      video.currentTime = currentTime
      // Reset seeking flag after a small delay
      setTimeout(() => {
        isSeeking.current = false
      }, 50)
    }
  }, [currentTime, frameDuration])

  // Video control methods
  const play = useCallback(() => {
    setIsPlaying(true)
  }, [setIsPlaying])

  const pause = useCallback(() => {
    setIsPlaying(false)
  }, [setIsPlaying])

  const togglePlayPause = useCallback(() => {
    setIsPlaying(!isPlaying)
  }, [isPlaying, setIsPlaying])

  const seek = useCallback(
    (time: number) => {
      const clampedTime = Math.max(0, Math.min(time, duration))
      setCurrentTime(clampedTime)
    },
    [duration, setCurrentTime]
  )

  const stepFrame = useCallback(
    (direction: 1 | -1) => {
      setIsPlaying(false)
      const newTime = currentTime + direction * frameDuration
      seek(newTime)
    },
    [currentTime, frameDuration, seek, setIsPlaying]
  )

  const jumpSeconds = useCallback(
    (seconds: number) => {
      seek(currentTime + seconds)
    },
    [currentTime, seek]
  )

  const seekToPercent = useCallback(
    (percent: number) => {
      const time = (percent / 100) * duration
      seek(time)
    },
    [duration, seek]
  )

  const handleVideoEnded = useCallback(() => {
    setIsPlaying(false)
  }, [setIsPlaying])

  const handleLoadedMetadata = useCallback(() => {
    const video = videoRef.current
    if (video) {
      video.volume = volume
      video.playbackRate = Math.abs(playbackRate)
    }
  }, [volume, playbackRate])

  return {
    videoRef,
    // State
    isPlaying,
    currentTime,
    duration,
    volume,
    playbackRate,
    filePath,
    // Methods
    play,
    pause,
    togglePlayPause,
    seek,
    stepFrame,
    jumpSeconds,
    seekToPercent,
    // Event handlers for video element
    handleTimeUpdate,
    handleVideoEnded,
    handleLoadedMetadata
  }
}
