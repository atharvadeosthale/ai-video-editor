import { useEffect, useCallback, useRef } from 'react'
import { useVideoStore } from '@renderer/stores/video.store'

interface KeyboardShortcutCallbacks {
  onSetInPoint?: () => void
  onSetOutPoint?: () => void
  onAddMarker?: () => void
  onCut?: () => void
}

export function useKeyboardShortcuts(callbacks?: KeyboardShortcutCallbacks) {
  const {
    isPlaying,
    setIsPlaying,
    currentTime,
    setCurrentTime,
    duration,
    playbackRate,
    setPlaybackRate,
    metadata
  } = useVideoStore()

  // Track JKL shuttle state
  const shuttleRef = useRef<'rewind' | 'pause' | 'forward' | null>(null)
  const shuttleSpeedRef = useRef(1)

  const fps = metadata?.fps || 30
  const frameDuration = 1 / fps

  const stepFrame = useCallback(
    (direction: 1 | -1) => {
      const newTime = currentTime + direction * frameDuration
      setCurrentTime(Math.max(0, Math.min(newTime, duration)))
    },
    [currentTime, frameDuration, duration, setCurrentTime]
  )

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return
      }

      switch (e.code) {
        // Play/Pause
        case 'Space':
          e.preventDefault()
          setIsPlaying(!isPlaying)
          break

        // JKL Shuttle Control
        case 'KeyJ':
          e.preventDefault()
          if (shuttleRef.current === 'rewind') {
            // Increase rewind speed
            shuttleSpeedRef.current = Math.min(shuttleSpeedRef.current * 2, 8)
          } else {
            shuttleRef.current = 'rewind'
            shuttleSpeedRef.current = 1
          }
          setPlaybackRate(-shuttleSpeedRef.current)
          setIsPlaying(true)
          break

        case 'KeyK':
          e.preventDefault()
          shuttleRef.current = 'pause'
          shuttleSpeedRef.current = 1
          setIsPlaying(false)
          break

        case 'KeyL':
          e.preventDefault()
          if (shuttleRef.current === 'forward') {
            // Increase forward speed
            shuttleSpeedRef.current = Math.min(shuttleSpeedRef.current * 2, 8)
          } else {
            shuttleRef.current = 'forward'
            shuttleSpeedRef.current = 1
          }
          setPlaybackRate(shuttleSpeedRef.current)
          setIsPlaying(true)
          break

        // Frame stepping
        case 'ArrowLeft':
          e.preventDefault()
          if (e.shiftKey) {
            // Jump 1 second back
            setCurrentTime(Math.max(0, currentTime - 1))
          } else {
            stepFrame(-1)
          }
          setIsPlaying(false)
          break

        case 'ArrowRight':
          e.preventDefault()
          if (e.shiftKey) {
            // Jump 1 second forward
            setCurrentTime(Math.min(duration, currentTime + 1))
          } else {
            stepFrame(1)
          }
          setIsPlaying(false)
          break

        // Jump to start/end
        case 'Home':
          e.preventDefault()
          setCurrentTime(0)
          break

        case 'End':
          e.preventDefault()
          setCurrentTime(duration)
          break

        // In/Out points
        case 'KeyI':
          e.preventDefault()
          callbacks?.onSetInPoint?.()
          break

        case 'KeyO':
          e.preventDefault()
          callbacks?.onSetOutPoint?.()
          break

        // Marker
        case 'KeyM':
          e.preventDefault()
          callbacks?.onAddMarker?.()
          break

        // Cut
        case 'KeyC':
          if (e.metaKey || e.ctrlKey) {
            // Allow copy
            return
          }
          e.preventDefault()
          callbacks?.onCut?.()
          break

        // Speed presets
        case 'Digit1':
          if (e.altKey) {
            e.preventDefault()
            setPlaybackRate(0.5)
          }
          break

        case 'Digit2':
          if (e.altKey) {
            e.preventDefault()
            setPlaybackRate(1)
          }
          break

        case 'Digit3':
          if (e.altKey) {
            e.preventDefault()
            setPlaybackRate(1.5)
          }
          break

        case 'Digit4':
          if (e.altKey) {
            e.preventDefault()
            setPlaybackRate(2)
          }
          break
      }
    },
    [
      isPlaying,
      setIsPlaying,
      currentTime,
      setCurrentTime,
      duration,
      playbackRate,
      setPlaybackRate,
      stepFrame,
      callbacks
    ]
  )

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  return {
    stepFrame,
    shuttleState: shuttleRef.current
  }
}
