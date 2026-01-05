import { useEffect, useRef, useCallback, useState, useMemo } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronFirst,
  ChevronLast,
  Volume2,
  VolumeX,
  Scissors,
  Check,
  X,
  AlertCircle,
  Film,
  Maximize2
} from 'lucide-react'
import { useVideo } from '@renderer/hooks/useVideo'
import { useVideoStore } from '@renderer/stores/video.store'
import { useCutsStore } from '@renderer/stores/cuts.store'

interface VideoPlayerProps {
  className?: string
}

function formatTimecode(seconds: number, fps: number = 30): string {
  if (!isFinite(seconds) || isNaN(seconds)) return '00:00:00:00'

  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const frames = Math.floor((seconds % 1) * fps)

  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
}

export function VideoPlayer({ className = '' }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isHovering, setIsHovering] = useState(false)
  const [showControls, setShowControls] = useState(true)
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const {
    videoRef,
    isPlaying,
    filePath,
    currentTime,
    duration,
    togglePlayPause,
    handleTimeUpdate,
    handleVideoEnded,
    handleLoadedMetadata,
    stepFrame,
    goToStart,
    goToEnd,
    skipToNextCut,
    skipToPrevCut,
    currentCut,
    acceptedCuts
  } = useVideo()

  const { isLoading, error, fileName, metadata, volume, setVolume } = useVideoStore()
  const { acceptCut, rejectCut } = useCutsStore()

  const fps = metadata?.fps || 30

  // Calculate time saved from accepted cuts
  const timeSaved = useMemo(() => {
    return acceptedCuts.reduce((acc, cut) => acc + (cut.endTime - cut.startTime), 0)
  }, [acceptedCuts])

  // Auto-hide controls during playback
  useEffect(() => {
    if (isPlaying && !isHovering) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false)
      }, 2500)
    } else {
      setShowControls(true)
    }

    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current)
      }
    }
  }, [isPlaying, isHovering])

  const handleMouseMove = useCallback(() => {
    setShowControls(true)
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current)
    }
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false)
      }, 2500)
    }
  }, [isPlaying])

  // Handle double-click for fullscreen
  const handleDoubleClick = useCallback(() => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen()
      } else {
        containerRef.current.requestFullscreen()
      }
    }
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return

      switch (e.key) {
        case ' ':
          e.preventDefault()
          togglePlayPause()
          break
        case 'ArrowLeft':
          if (e.shiftKey) {
            stepFrame(-1)
          } else {
            skipToPrevCut()
          }
          break
        case 'ArrowRight':
          if (e.shiftKey) {
            stepFrame(1)
          } else {
            skipToNextCut()
          }
          break
        case 'Home':
          goToStart()
          break
        case 'End':
          goToEnd()
          break
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [togglePlayPause, stepFrame, skipToNextCut, skipToPrevCut, goToStart, goToEnd])

  // No video loaded state
  if (!filePath) {
    return (
      <div
        className={`relative flex flex-col bg-[#030304] overflow-hidden ${className}`}
      >
        {/* Scanline effect */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.015]"
          style={{
            backgroundImage: 'repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,0.03) 2px, rgba(255,255,255,0.03) 4px)'
          }}
        />

        {/* Vignette */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.6) 100%)'
          }}
        />

        <div className="flex-1 flex flex-col items-center justify-center relative z-10">
          <div className="relative mb-6">
            <div className="absolute inset-0 bg-amber-500/5 blur-3xl rounded-full scale-150" />
            <div className="relative p-6 rounded-2xl bg-gradient-to-br from-[#151517] to-[#0c0c0d] border border-[#252528] shadow-2xl">
              <Film className="w-12 h-12 text-[#3a3a3f]" strokeWidth={1.5} />
            </div>
          </div>

          <p className="text-[#5a5a62] text-sm font-medium tracking-wide mb-1">No video loaded</p>
          <p className="text-[#3a3a3f] text-xs">Drag and drop or press Cmd+O</p>
        </div>

        {/* Empty transport bar */}
        <div className="h-12 bg-[#0a0a0b] border-t border-[#1a1a1c]" />
      </div>
    )
  }

  // Loading state
  if (isLoading) {
    return (
      <div className={`relative flex flex-col items-center justify-center bg-[#030304] ${className}`}>
        <div className="relative w-16 h-16 mb-4">
          <div className="absolute inset-0 rounded-full border-2 border-[#252528]" />
          <div
            className="absolute inset-0 rounded-full border-2 border-transparent border-t-amber-500 animate-spin"
            style={{ animationDuration: '0.8s' }}
          />
        </div>
        <p className="text-[#808088] text-sm">Loading...</p>
        {fileName && <p className="text-[#4a4a52] text-xs font-mono mt-1">{fileName}</p>}
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div className={`relative flex flex-col items-center justify-center bg-[#030304] ${className}`}>
        <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 mb-4">
          <AlertCircle className="w-8 h-8 text-red-400" />
        </div>
        <p className="text-[#e0e0e4] text-sm font-medium">Failed to load video</p>
        <p className="text-[#6a6a72] text-xs mt-1 max-w-xs text-center">{error}</p>
      </div>
    )
  }

  return (
    <div
      ref={containerRef}
      className={`relative flex flex-col bg-[#030304] overflow-hidden min-h-0 ${className}`}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onMouseMove={handleMouseMove}
    >
      {/* Video Container */}
      <div
        className="flex-1 relative cursor-pointer min-h-0"
        onClick={togglePlayPause}
        onDoubleClick={handleDoubleClick}
      >
        {/* Video Element - absolute positioned to fill container */}
        <video
          ref={videoRef}
          src={filePath ? `local-video://${filePath}` : undefined}
          className="absolute inset-0 w-full h-full object-contain"
          onTimeUpdate={handleTimeUpdate}
          onEnded={handleVideoEnded}
          onLoadedMetadata={handleLoadedMetadata}
          onLoadedData={() => console.log('Video: loadeddata')}
          onCanPlay={() => console.log('Video: canplay')}
          onError={(e) => console.error('Video error:', e.currentTarget.error)}
          playsInline
          preload="auto"
        />

        {/* Cut overlay indicator */}
        {currentCut && (
          <div
            className={`absolute inset-0 pointer-events-none transition-all duration-200 ${
              currentCut.status === 'accepted'
                ? 'bg-emerald-500/5 border-2 border-emerald-500/30'
                : currentCut.status === 'rejected'
                  ? 'bg-red-500/5 border-2 border-red-500/20'
                  : 'bg-amber-500/5 border-2 border-amber-500/30'
            }`}
          />
        )}

        {/* Cut info badge */}
        {currentCut && showControls && (
          <div
            className={`absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-3 px-4 py-2.5 rounded-lg backdrop-blur-md transition-all duration-200 ${
              currentCut.status === 'accepted'
                ? 'bg-emerald-950/80 border border-emerald-500/40'
                : currentCut.status === 'rejected'
                  ? 'bg-red-950/60 border border-red-500/30'
                  : 'bg-amber-950/80 border border-amber-500/40'
            }`}
          >
            <div className="flex items-center gap-2">
              <Scissors
                className={`w-4 h-4 ${
                  currentCut.status === 'accepted'
                    ? 'text-emerald-400'
                    : currentCut.status === 'rejected'
                      ? 'text-red-400'
                      : 'text-amber-400'
                }`}
              />
              <span
                className={`text-xs font-semibold uppercase tracking-wider ${
                  currentCut.status === 'accepted'
                    ? 'text-emerald-300'
                    : currentCut.status === 'rejected'
                      ? 'text-red-300'
                      : 'text-amber-300'
                }`}
              >
                {currentCut.status === 'pending' ? 'Pending Cut' : currentCut.status}
              </span>
            </div>

            {currentCut.status === 'pending' && (
              <div className="flex items-center gap-1.5 ml-2 pl-3 border-l border-white/10">
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    acceptCut(currentCut.id)
                  }}
                  className="p-1.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 transition-colors"
                  title="Accept cut"
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation()
                    rejectCut(currentCut.id)
                  }}
                  className="p-1.5 rounded bg-red-500/20 hover:bg-red-500/30 text-red-400 transition-colors"
                  title="Reject cut"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Center play indicator (shown when paused and hovering) */}
        <div
          className={`absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-200 ${
            !isPlaying && isHovering ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="p-5 rounded-full bg-black/60 backdrop-blur-sm border border-white/10">
            <Play className="w-10 h-10 text-white/90 ml-1" fill="currentColor" />
          </div>
        </div>
      </div>

      {/* Transport Controls Bar */}
      <div
        className={`relative bg-gradient-to-t from-[#0a0a0b] via-[#0a0a0b] to-[#0a0a0b]/95 border-t border-[#1a1a1c] transition-opacity duration-300 ${
          showControls ? 'opacity-100' : 'opacity-0'
        }`}
      >
        {/* Progress bar */}
        <div className="h-1 bg-[#1a1a1c] relative">
          <div
            className="absolute inset-y-0 left-0 bg-amber-500"
            style={{ width: `${(currentTime / duration) * 100}%` }}
          />
          {/* Accepted cuts visualization on progress bar */}
          {acceptedCuts.map((cut) => (
            <div
              key={cut.id}
              className="absolute inset-y-0 bg-emerald-500/40"
              style={{
                left: `${(cut.startTime / duration) * 100}%`,
                width: `${((cut.endTime - cut.startTime) / duration) * 100}%`
              }}
            />
          ))}
        </div>

        <div className="flex items-center justify-between px-4 py-2">
          {/* Left: Timecode displays */}
          <div className="flex items-center gap-4">
            {/* Current time */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#111113] rounded border border-[#1f1f23]">
              <span className="text-[9px] text-[#4a4a52] font-semibold uppercase tracking-widest">TC</span>
              <span
                className="font-mono text-sm text-amber-400 tabular-nums tracking-wide"
                style={{ fontFeatureSettings: '"tnum"' }}
              >
                {formatTimecode(currentTime, fps)}
              </span>
            </div>

            {/* Duration */}
            <div className="flex items-center gap-2 text-xs text-[#5a5a62]">
              <span>/</span>
              <span className="font-mono tabular-nums">{formatTimecode(duration, fps)}</span>
            </div>

            {/* Time saved indicator */}
            {timeSaved > 0 && (
              <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-500/10 rounded border border-emerald-500/20">
                <Scissors className="w-3 h-3 text-emerald-400" />
                <span className="text-[10px] text-emerald-400 font-medium">
                  -{timeSaved.toFixed(1)}s saved
                </span>
              </div>
            )}
          </div>

          {/* Center: Transport buttons */}
          <div className="flex items-center gap-1">
            {/* Go to start */}
            <button
              onClick={goToStart}
              className="p-2 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Go to start (Home)"
            >
              <ChevronFirst className="w-5 h-5" />
            </button>

            {/* Previous cut */}
            <button
              onClick={skipToPrevCut}
              className="p-2 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Previous cut (←)"
            >
              <SkipBack className="w-5 h-5" />
            </button>

            {/* Frame back */}
            <button
              onClick={() => stepFrame(-1)}
              className="p-2 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Previous frame (Shift+←)"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="16" y="6" width="2" height="12" rx="1" />
                <path d="M12 12L6 7v10l6-5z" fill="currentColor" />
              </svg>
            </button>

            {/* Play/Pause */}
            <button
              onClick={togglePlayPause}
              className="p-3 mx-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black transition-colors"
              title="Play/Pause (Space)"
            >
              {isPlaying ? (
                <Pause className="w-6 h-6" fill="currentColor" />
              ) : (
                <Play className="w-6 h-6 ml-0.5" fill="currentColor" />
              )}
            </button>

            {/* Frame forward */}
            <button
              onClick={() => stepFrame(1)}
              className="p-2 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Next frame (Shift+→)"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="6" y="6" width="2" height="12" rx="1" />
                <path d="M12 12l6-5v10l-6-5z" fill="currentColor" />
              </svg>
            </button>

            {/* Next cut */}
            <button
              onClick={skipToNextCut}
              className="p-2 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Next cut (→)"
            >
              <SkipForward className="w-5 h-5" />
            </button>

            {/* Go to end */}
            <button
              onClick={goToEnd}
              className="p-2 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Go to end (End)"
            >
              <ChevronLast className="w-5 h-5" />
            </button>
          </div>

          {/* Right: Volume and fullscreen */}
          <div className="flex items-center gap-3">
            {/* Volume control */}
            <div className="flex items-center gap-2 group">
              <button
                onClick={() => setVolume(volume === 0 ? 1 : 0)}
                className="p-1.5 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              >
                {volume === 0 ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <div className="w-20 h-1 bg-[#1a1a1c] rounded-full overflow-hidden">
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={volume}
                  onChange={(e) => setVolume(parseFloat(e.target.value))}
                  className="w-full h-full appearance-none bg-transparent cursor-pointer
                    [&::-webkit-slider-runnable-track]:h-1
                    [&::-webkit-slider-runnable-track]:bg-[#2a2a2e]
                    [&::-webkit-slider-thumb]:appearance-none
                    [&::-webkit-slider-thumb]:w-3
                    [&::-webkit-slider-thumb]:h-3
                    [&::-webkit-slider-thumb]:rounded-full
                    [&::-webkit-slider-thumb]:bg-[#808088]
                    [&::-webkit-slider-thumb]:-mt-1
                    [&::-webkit-slider-thumb]:cursor-pointer
                    hover:[&::-webkit-slider-thumb]:bg-white
                  "
                />
              </div>
            </div>

            {/* Fullscreen */}
            <button
              onClick={handleDoubleClick}
              className="p-1.5 rounded hover:bg-[#1a1a1c] text-[#6a6a72] hover:text-[#a0a0a8] transition-colors"
              title="Toggle fullscreen"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
