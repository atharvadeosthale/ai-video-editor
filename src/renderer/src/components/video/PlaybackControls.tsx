import { useState, useRef, useEffect, useCallback } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Volume1,
  VolumeX,
  ChevronLeft,
  ChevronRight,
  Gauge,
  Maximize2
} from 'lucide-react'
import { useVideoStore } from '@renderer/stores/video.store'
import { useVideo } from '@renderer/hooks/useVideo'

const PLAYBACK_SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 4]

function formatTime(seconds: number): string {
  if (!isFinite(seconds) || isNaN(seconds)) return '00:00'

  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hrs > 0) {
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
}

function formatTimecode(seconds: number, fps: number = 30): string {
  if (!isFinite(seconds) || isNaN(seconds)) return '00:00:00:00'

  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const frames = Math.floor((seconds % 1) * fps)

  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
}

interface PlaybackControlsProps {
  className?: string
  onFullscreen?: () => void
}

export function PlaybackControls({ className = '', onFullscreen }: PlaybackControlsProps) {
  const {
    isPlaying,
    currentTime,
    duration,
    volume,
    playbackRate,
    metadata,
    filePath,
    setVolume,
    setPlaybackRate
  } = useVideoStore()

  const { togglePlayPause, stepFrame, jumpSeconds } = useVideo()

  const [showVolumeSlider, setShowVolumeSlider] = useState(false)
  const [showSpeedMenu, setShowSpeedMenu] = useState(false)
  const [prevVolume, setPrevVolume] = useState(1)
  const [isDraggingVolume, setIsDraggingVolume] = useState(false)

  const volumeRef = useRef<HTMLDivElement>(null)
  const speedRef = useRef<HTMLDivElement>(null)
  const volumeSliderRef = useRef<HTMLInputElement>(null)

  const fps = metadata?.fps || 30
  const hasVideo = !!filePath

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (volumeRef.current && !volumeRef.current.contains(e.target as Node)) {
        if (!isDraggingVolume) {
          setShowVolumeSlider(false)
        }
      }
      if (speedRef.current && !speedRef.current.contains(e.target as Node)) {
        setShowSpeedMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isDraggingVolume])

  const toggleMute = useCallback(() => {
    if (volume > 0) {
      setPrevVolume(volume)
      setVolume(0)
    } else {
      setVolume(prevVolume || 1)
    }
  }, [volume, prevVolume, setVolume])

  const handleVolumeChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setVolume(parseFloat(e.target.value))
  }, [setVolume])

  const getVolumeIcon = () => {
    if (volume === 0) return VolumeX
    if (volume < 0.5) return Volume1
    return Volume2
  }

  const VolumeIcon = getVolumeIcon()

  // Calculate progress percentage
  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0

  return (
    <div
      className={`
        relative flex items-center justify-between gap-4
        px-4 py-3
        bg-gradient-to-t from-[#0a0a0b] to-[#0d0d0e]
        border-t border-[#1a1a1c]
        ${!hasVideo ? 'opacity-50 pointer-events-none' : ''}
        ${className}
      `}
    >
      {/* Subtle top highlight line */}
      <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#2a2a2e]/50 to-transparent" />

      {/* Left Section: Transport Controls */}
      <div className="flex items-center gap-0.5">
        {/* Frame Back */}
        <button
          onClick={() => stepFrame(-1)}
          disabled={!hasVideo}
          className="
            group relative p-2.5 rounded-md
            hover:bg-[#1f1f22] active:bg-[#252528]
            transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed
          "
          title="Previous Frame"
        >
          <ChevronLeft
            className="w-4 h-4 text-[#71717a] group-hover:text-[#e4e4e7] transition-colors"
            strokeWidth={2}
          />
        </button>

        {/* Skip Back 5s */}
        <button
          onClick={() => jumpSeconds(-5)}
          disabled={!hasVideo}
          className="
            group relative p-2.5 rounded-md
            hover:bg-[#1f1f22] active:bg-[#252528]
            transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed
          "
          title="Back 5 seconds"
        >
          <SkipBack
            className="w-4 h-4 text-[#71717a] group-hover:text-[#e4e4e7] transition-colors"
            strokeWidth={2}
          />
        </button>

        {/* Play/Pause - Primary action button */}
        <button
          onClick={togglePlayPause}
          disabled={!hasVideo}
          className={`
            group relative p-3.5 mx-1.5 rounded-lg
            transition-all duration-200 ease-out
            disabled:opacity-40 disabled:cursor-not-allowed
            ${isPlaying
              ? 'bg-[#6366f1] shadow-[0_0_24px_rgba(99,102,241,0.35)] hover:bg-[#818cf8] hover:shadow-[0_0_28px_rgba(99,102,241,0.45)]'
              : 'bg-[#1c1c1f] hover:bg-[#252528] border border-[#2a2a2e] hover:border-[#3f3f46]'
            }
          `}
          title={isPlaying ? 'Pause (Space)' : 'Play (Space)'}
        >
          {isPlaying ? (
            <Pause
              className="w-5 h-5 text-white"
              fill="white"
              strokeWidth={0}
            />
          ) : (
            <Play
              className="w-5 h-5 text-[#e4e4e7] group-hover:text-white ml-0.5 transition-colors"
              fill="currentColor"
              strokeWidth={0}
            />
          )}

          {/* Subtle pulse animation when playing */}
          {isPlaying && (
            <span className="absolute inset-0 rounded-lg animate-ping bg-[#6366f1]/20" style={{ animationDuration: '2s' }} />
          )}
        </button>

        {/* Skip Forward 5s */}
        <button
          onClick={() => jumpSeconds(5)}
          disabled={!hasVideo}
          className="
            group relative p-2.5 rounded-md
            hover:bg-[#1f1f22] active:bg-[#252528]
            transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed
          "
          title="Forward 5 seconds"
        >
          <SkipForward
            className="w-4 h-4 text-[#71717a] group-hover:text-[#e4e4e7] transition-colors"
            strokeWidth={2}
          />
        </button>

        {/* Frame Forward */}
        <button
          onClick={() => stepFrame(1)}
          disabled={!hasVideo}
          className="
            group relative p-2.5 rounded-md
            hover:bg-[#1f1f22] active:bg-[#252528]
            transition-all duration-150
            disabled:opacity-40 disabled:cursor-not-allowed
          "
          title="Next Frame"
        >
          <ChevronRight
            className="w-4 h-4 text-[#71717a] group-hover:text-[#e4e4e7] transition-colors"
            strokeWidth={2}
          />
        </button>
      </div>

      {/* Center Section: Timecode Display */}
      <div className="flex items-center gap-6">
        {/* Current Timecode - Prominent display */}
        <div className="flex items-baseline gap-3 px-4 py-2.5 bg-[#0a0a0a] rounded-lg border border-[#1a1a1c] shadow-inner">
          <span
            className="font-mono text-lg tracking-wider text-[#6366f1] tabular-nums select-none"
            style={{ fontFamily: 'var(--font-family-mono)', fontFeatureSettings: '"tnum"' }}
          >
            {formatTimecode(currentTime, fps)}
          </span>
          <span className="text-[10px] text-[#52525a] font-semibold uppercase tracking-widest">
            TC
          </span>
        </div>

        {/* Separator */}
        <div className="w-px h-6 bg-[#2a2a2e]" />

        {/* Duration */}
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] text-[#52525a] font-semibold uppercase tracking-widest">
            Dur
          </span>
          <span
            className="font-mono text-sm text-[#a1a1aa] tabular-nums select-none"
            style={{ fontFamily: 'var(--font-family-mono)' }}
          >
            {formatTime(duration)}
          </span>
        </div>

        {/* Progress indicator */}
        <div className="hidden md:flex items-center gap-2">
          <div className="w-20 h-1 bg-[#1a1a1c] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#6366f1] to-[#818cf8] rounded-full transition-all duration-100"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="text-[10px] text-[#52525a] font-mono tabular-nums">
            {progressPercent.toFixed(0)}%
          </span>
        </div>
      </div>

      {/* Right Section: Volume, Speed, and Utility Controls */}
      <div className="flex items-center gap-1.5">
        {/* Playback Speed */}
        <div ref={speedRef} className="relative">
          <button
            onClick={() => setShowSpeedMenu(!showSpeedMenu)}
            disabled={!hasVideo}
            className={`
              flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium
              transition-all duration-150
              disabled:opacity-40 disabled:cursor-not-allowed
              ${playbackRate !== 1
                ? 'bg-[#6366f1]/15 text-[#818cf8] border border-[#6366f1]/30 hover:bg-[#6366f1]/20'
                : 'bg-[#141416] text-[#a1a1aa] hover:bg-[#1c1c1f] hover:text-[#e4e4e7] border border-[#1a1a1c]'
              }
            `}
            title="Playback Speed"
          >
            <Gauge className="w-3.5 h-3.5" strokeWidth={2} />
            <span
              className="font-mono tabular-nums text-xs"
              style={{ fontFamily: 'var(--font-family-mono)' }}
            >
              {playbackRate}x
            </span>
          </button>

          {/* Speed dropdown */}
          {showSpeedMenu && (
            <div
              className="
                absolute bottom-full right-0 mb-2
                py-1.5 bg-[#141416] border border-[#2a2a2e]
                rounded-lg shadow-2xl shadow-black/50
                min-w-[110px] z-50
                animate-in fade-in slide-in-from-bottom-2 duration-150
              "
            >
              <div className="px-3 py-1.5 border-b border-[#1f1f23] mb-1">
                <span className="text-[10px] text-[#52525a] font-semibold uppercase tracking-widest">
                  Speed
                </span>
              </div>
              {PLAYBACK_SPEEDS.map((speed) => (
                <button
                  key={speed}
                  onClick={() => {
                    setPlaybackRate(speed)
                    setShowSpeedMenu(false)
                  }}
                  className={`
                    w-full px-3 py-1.5 text-left text-sm font-mono
                    transition-colors duration-100
                    ${playbackRate === speed
                      ? 'bg-[#6366f1]/15 text-[#818cf8]'
                      : 'text-[#a1a1aa] hover:bg-[#1c1c1f] hover:text-white'
                    }
                  `}
                >
                  {speed}x
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Volume Control */}
        <div ref={volumeRef} className="relative flex items-center">
          <button
            onClick={toggleMute}
            onMouseEnter={() => setShowVolumeSlider(true)}
            disabled={!hasVideo}
            className="
              group p-2.5 rounded-md
              hover:bg-[#1f1f22] active:bg-[#252528]
              transition-all duration-150
              disabled:opacity-40 disabled:cursor-not-allowed
            "
            title={volume === 0 ? 'Unmute' : 'Mute'}
          >
            <VolumeIcon
              className="w-4 h-4 text-[#71717a] group-hover:text-[#e4e4e7] transition-colors"
              strokeWidth={2}
            />
          </button>

          {/* Volume slider dropdown */}
          {showVolumeSlider && (
            <div
              className="
                absolute bottom-full right-0 mb-2
                p-4 bg-[#141416] border border-[#2a2a2e]
                rounded-lg shadow-2xl shadow-black/50
                z-50
                animate-in fade-in slide-in-from-bottom-2 duration-150
              "
              onMouseLeave={() => {
                if (!isDraggingVolume) {
                  setShowVolumeSlider(false)
                }
              }}
            >
              <div className="flex flex-col items-center gap-3">
                <span
                  className="text-sm text-[#e4e4e7] font-mono tabular-nums font-medium"
                  style={{ fontFamily: 'var(--font-family-mono)' }}
                >
                  {Math.round(volume * 100)}%
                </span>

                {/* Custom styled range input */}
                <div className="relative w-28 h-2">
                  <div className="absolute inset-0 bg-[#1f1f23] rounded-full" />
                  <div
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#6366f1] to-[#818cf8] rounded-full"
                    style={{ width: `${volume * 100}%` }}
                  />
                  <input
                    ref={volumeSliderRef}
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={volume}
                    onChange={handleVolumeChange}
                    onMouseDown={() => setIsDraggingVolume(true)}
                    onMouseUp={() => setIsDraggingVolume(false)}
                    className="
                      absolute inset-0 w-full h-full opacity-0 cursor-pointer
                    "
                  />
                  {/* Custom thumb */}
                  <div
                    className="
                      absolute top-1/2 -translate-y-1/2 -translate-x-1/2
                      w-3.5 h-3.5 bg-white rounded-full
                      shadow-[0_0_8px_rgba(99,102,241,0.5)]
                      pointer-events-none
                      transition-transform duration-100
                      hover:scale-110
                    "
                    style={{ left: `${volume * 100}%` }}
                  />
                </div>

                {/* Volume presets */}
                <div className="flex items-center gap-1 mt-1">
                  {[0, 0.5, 1].map((preset) => (
                    <button
                      key={preset}
                      onClick={() => setVolume(preset)}
                      className={`
                        px-2 py-0.5 text-[10px] font-mono rounded
                        transition-colors duration-100
                        ${Math.abs(volume - preset) < 0.05
                          ? 'bg-[#6366f1]/20 text-[#818cf8]'
                          : 'text-[#52525a] hover:text-[#a1a1aa] hover:bg-[#1f1f23]'
                        }
                      `}
                    >
                      {preset * 100}%
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Separator */}
        <div className="w-px h-5 bg-[#1f1f23] mx-1" />

        {/* Fullscreen button */}
        {onFullscreen && (
          <button
            onClick={onFullscreen}
            disabled={!hasVideo}
            className="
              group p-2.5 rounded-md
              hover:bg-[#1f1f22] active:bg-[#252528]
              transition-all duration-150
              disabled:opacity-40 disabled:cursor-not-allowed
            "
            title="Fullscreen"
          >
            <Maximize2
              className="w-4 h-4 text-[#71717a] group-hover:text-[#e4e4e7] transition-colors"
              strokeWidth={2}
            />
          </button>
        )}

        {/* Keyboard shortcuts hint */}
        <div className="hidden xl:flex items-center gap-1 ml-3 text-[10px] text-[#3f3f46] font-mono">
          <kbd className="px-1.5 py-1 bg-[#141416] rounded border border-[#1f1f23] shadow-sm">J</kbd>
          <kbd className="px-1.5 py-1 bg-[#141416] rounded border border-[#1f1f23] shadow-sm">K</kbd>
          <kbd className="px-1.5 py-1 bg-[#141416] rounded border border-[#1f1f23] shadow-sm">L</kbd>
        </div>
      </div>
    </div>
  )
}
