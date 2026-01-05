import { useRef, useCallback, useEffect, useMemo } from 'react'
import { useVideoStore } from '@renderer/stores/video.store'
import { useCutsStore } from '@renderer/stores/cuts.store'

export function useVideo() {
  const videoRef = useRef<HTMLVideoElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  const isSeeking = useRef(false)
  const isSkippingCut = useRef(false)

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

  const { cuts, getAcceptedCuts } = useCutsStore()

  const fps = metadata?.fps || 30
  const frameDuration = 1 / fps

  // Get sorted accepted cuts for skip logic
  const acceptedCuts = useMemo(() => {
    return getAcceptedCuts().sort((a, b) => a.startTime - b.startTime)
  }, [cuts, getAcceptedCuts])

  // Check if current time is inside an accepted cut and skip it
  const checkAndSkipCuts = useCallback(
    (time: number): number => {
      if (isSkippingCut.current) return time

      for (const cut of acceptedCuts) {
        // If we're inside an accepted cut, skip to the end
        if (time >= cut.startTime && time < cut.endTime) {
          isSkippingCut.current = true
          const skipTo = cut.endTime + 0.01 // Small offset to ensure we're past it

          // Schedule reset of skip flag
          setTimeout(() => {
            isSkippingCut.current = false
          }, 100)

          return Math.min(skipTo, duration)
        }
      }
      return time
    },
    [acceptedCuts, duration]
  )

  // Sync video element with store state
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    if (isPlaying && video.paused) {
      // Check if video is ready to play
      if (video.readyState >= 2) {
        video.play().catch((err) => {
          console.error('Failed to play video:', err)
          setIsPlaying(false)
        })
      } else {
        // Wait for video to be ready
        const handleCanPlay = () => {
          video.play().catch((err) => {
            console.error('Failed to play video:', err)
            setIsPlaying(false)
          })
          video.removeEventListener('canplay', handleCanPlay)
        }
        video.addEventListener('canplay', handleCanPlay)
        return () => video.removeEventListener('canplay', handleCanPlay)
      }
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

  // Handle time updates from video element - with cut skipping
  const handleTimeUpdate = useCallback(() => {
    const video = videoRef.current
    if (video && !isSeeking.current) {
      const currentVideoTime = video.currentTime
      const adjustedTime = checkAndSkipCuts(currentVideoTime)

      // If we need to skip, update video position
      if (adjustedTime !== currentVideoTime) {
        video.currentTime = adjustedTime
        setCurrentTime(adjustedTime)
      } else {
        setCurrentTime(currentVideoTime)
      }
    }
  }, [setCurrentTime, checkAndSkipCuts])

  // Handle seeking from store
  useEffect(() => {
    const video = videoRef.current
    if (!video || isSeeking.current || isSkippingCut.current) return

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

  const goToStart = useCallback(() => {
    seek(0)
  }, [seek])

  const goToEnd = useCallback(() => {
    seek(duration)
  }, [seek, duration])

  // Skip to next/previous cut
  const skipToNextCut = useCallback(() => {
    const allCuts = [...cuts].sort((a, b) => a.startTime - b.startTime)
    const nextCut = allCuts.find((cut) => cut.startTime > currentTime + 0.1)
    if (nextCut) {
      seek(nextCut.startTime)
    }
  }, [cuts, currentTime, seek])

  const skipToPrevCut = useCallback(() => {
    const allCuts = [...cuts].sort((a, b) => b.startTime - a.startTime)
    const prevCut = allCuts.find((cut) => cut.startTime < currentTime - 0.1)
    if (prevCut) {
      seek(prevCut.startTime)
    }
  }, [cuts, currentTime, seek])

  // Check if currently inside a cut
  const currentCut = useMemo(() => {
    return cuts.find(
      (cut) => currentTime >= cut.startTime && currentTime <= cut.endTime
    )
  }, [cuts, currentTime])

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
    currentCut,
    acceptedCuts,
    // Methods
    play,
    pause,
    togglePlayPause,
    seek,
    stepFrame,
    jumpSeconds,
    seekToPercent,
    goToStart,
    goToEnd,
    skipToNextCut,
    skipToPrevCut,
    // Event handlers for video element
    handleTimeUpdate,
    handleVideoEnded,
    handleLoadedMetadata
  }
}
