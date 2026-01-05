import { useEffect, useRef, useCallback, useState } from 'react'
import { Play, AlertCircle, Film } from 'lucide-react'
import { useVideo } from '@renderer/hooks/useVideo'
import { useVideoStore } from '@renderer/stores/video.store'

interface VideoPlayerProps {
  className?: string
}

export function VideoPlayer({ className = '' }: VideoPlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isHovering, setIsHovering] = useState(false)
  const [showPlayIndicator, setShowPlayIndicator] = useState(false)
  const playIndicatorTimeout = useRef<NodeJS.Timeout | null>(null)

  const {
    videoRef,
    isPlaying,
    filePath,
    togglePlayPause,
    handleTimeUpdate,
    handleVideoEnded,
    handleLoadedMetadata
  } = useVideo()

  const { isLoading, error, fileName } = useVideoStore()

  // Show play/pause indicator on toggle
  const handleClick = useCallback(() => {
    togglePlayPause()

    // Show the play/pause indicator briefly
    setShowPlayIndicator(true)
    if (playIndicatorTimeout.current) {
      clearTimeout(playIndicatorTimeout.current)
    }
    playIndicatorTimeout.current = setTimeout(() => {
      setShowPlayIndicator(false)
    }, 600)
  }, [togglePlayPause])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (playIndicatorTimeout.current) {
        clearTimeout(playIndicatorTimeout.current)
      }
    }
  }, [])

  // Handle double-click for fullscreen (future enhancement)
  const handleDoubleClick = useCallback(() => {
    if (containerRef.current) {
      if (document.fullscreenElement) {
        document.exitFullscreen()
      } else {
        containerRef.current.requestFullscreen()
      }
    }
  }, [])

  // No video loaded state
  if (!filePath) {
    return (
      <div
        className={`
          relative flex flex-col items-center justify-center
          bg-[#050506] overflow-hidden
          ${className}
        `}
      >
        {/* Subtle grid pattern background */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `
              linear-gradient(to right, #ffffff 1px, transparent 1px),
              linear-gradient(to bottom, #ffffff 1px, transparent 1px)
            `,
            backgroundSize: '40px 40px'
          }}
        />

        {/* Vignette overlay */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 0%, rgba(0,0,0,0.4) 100%)'
          }}
        />

        {/* Empty state content */}
        <div className="relative z-10 flex flex-col items-center gap-4 text-center px-8">
          <div className="relative">
            <div className="absolute inset-0 bg-[#6366f1]/10 blur-2xl rounded-full scale-150" />
            <div className="relative p-5 rounded-2xl bg-gradient-to-br from-[#1c1c1f] to-[#141416] border border-[#2a2a2e]/50 shadow-2xl">
              <Film className="w-10 h-10 text-[#52525a]" strokeWidth={1.5} />
            </div>
          </div>

          <div className="space-y-2 mt-2">
            <p className="text-[#71717a] text-sm font-medium tracking-wide">
              No video loaded
            </p>
            <p className="text-[#52525a] text-xs max-w-[200px]">
              Drag and drop a video file or use File &rarr; Open
            </p>
          </div>

          {/* Keyboard hint */}
          <div className="flex items-center gap-1.5 mt-4 text-[10px] text-[#3f3f46] font-mono">
            <kbd className="px-2 py-1 bg-[#18181b] rounded border border-[#27272a] shadow-sm">
              {navigator.platform.includes('Mac') ? 'Cmd' : 'Ctrl'}
            </kbd>
            <span>+</span>
            <kbd className="px-2 py-1 bg-[#18181b] rounded border border-[#27272a] shadow-sm">O</kbd>
          </div>
        </div>
      </div>
    )
  }

  // Loading state
  if (isLoading) {
    return (
      <div
        className={`
          relative flex items-center justify-center
          bg-[#050506] overflow-hidden
          ${className}
        `}
      >
        <div className="flex flex-col items-center gap-4">
          {/* Animated loading ring */}
          <div className="relative w-16 h-16">
            <div
              className="absolute inset-0 rounded-full border-2 border-[#2a2a2e]"
            />
            <div
              className="absolute inset-0 rounded-full border-2 border-transparent border-t-[#6366f1] animate-spin"
              style={{ animationDuration: '1s' }}
            />
            <div
              className="absolute inset-2 rounded-full border-2 border-transparent border-t-[#6366f1]/50 animate-spin"
              style={{ animationDuration: '1.5s', animationDirection: 'reverse' }}
            />
          </div>

          <div className="text-center space-y-1">
            <p className="text-[#a1a1aa] text-sm font-medium">Loading video</p>
            {fileName && (
              <p className="text-[#52525a] text-xs font-mono truncate max-w-[300px]">
                {fileName}
              </p>
            )}
          </div>
        </div>
      </div>
    )
  }

  // Error state
  if (error) {
    return (
      <div
        className={`
          relative flex items-center justify-center
          bg-[#050506] overflow-hidden
          ${className}
        `}
      >
        <div className="flex flex-col items-center gap-4 text-center px-8">
          <div className="p-4 rounded-xl bg-[#ef4444]/10 border border-[#ef4444]/20">
            <AlertCircle className="w-8 h-8 text-[#ef4444]" strokeWidth={1.5} />
          </div>

          <div className="space-y-2">
            <p className="text-[#fafafa] text-sm font-medium">Failed to load video</p>
            <p className="text-[#71717a] text-xs max-w-[300px]">{error}</p>
          </div>
        </div>
      </div>
    )
  }

  // Video player
  return (
    <div
      ref={containerRef}
      className={`
        relative flex items-center justify-center
        bg-[#030303] overflow-hidden cursor-pointer
        ${className}
      `}
      onMouseEnter={() => setIsHovering(true)}
      onMouseLeave={() => setIsHovering(false)}
      onClick={handleClick}
      onDoubleClick={handleDoubleClick}
    >
      {/* Subtle ambient glow behind video when playing */}
      <div
        className={`
          absolute inset-0 transition-opacity duration-700
          ${isPlaying ? 'opacity-100' : 'opacity-0'}
        `}
        style={{
          background: 'radial-gradient(ellipse at center, rgba(99, 102, 241, 0.03) 0%, transparent 70%)'
        }}
      />

      {/* Video element */}
      <video
        ref={videoRef}
        src={filePath ? `local-video://${encodeURIComponent(filePath)}` : undefined}
        className="max-w-full max-h-full w-auto h-auto object-contain"
        onTimeUpdate={handleTimeUpdate}
        onEnded={handleVideoEnded}
        onLoadedMetadata={handleLoadedMetadata}
        playsInline
        preload="auto"
      />

      {/* Play/Pause indicator overlay */}
      <div
        className={`
          absolute inset-0 flex items-center justify-center
          pointer-events-none transition-all duration-300
          ${showPlayIndicator ? 'opacity-100 scale-100' : 'opacity-0 scale-90'}
        `}
      >
        <div
          className={`
            p-6 rounded-full backdrop-blur-md
            ${isPlaying
              ? 'bg-[#6366f1]/20 shadow-[0_0_40px_rgba(99,102,241,0.3)]'
              : 'bg-black/40'
            }
          `}
        >
          {isPlaying ? (
            <svg
              className="w-12 h-12 text-white"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <rect x="6" y="4" width="4" height="16" rx="1" />
              <rect x="14" y="4" width="4" height="16" rx="1" />
            </svg>
          ) : (
            <Play className="w-12 h-12 text-white ml-1" fill="currentColor" />
          )}
        </div>
      </div>

      {/* Hover play button (when paused) */}
      <div
        className={`
          absolute inset-0 flex items-center justify-center
          pointer-events-none transition-opacity duration-200
          ${isHovering && !isPlaying && !showPlayIndicator ? 'opacity-100' : 'opacity-0'}
        `}
      >
        <div className="p-5 rounded-full bg-black/50 backdrop-blur-sm border border-white/10">
          <Play className="w-10 h-10 text-white/90 ml-1" fill="currentColor" />
        </div>
      </div>

      {/* Filmstrip corners - subtle professional detail */}
      <div className="absolute top-3 left-3 w-8 h-8 pointer-events-none opacity-20">
        <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-white/50 to-transparent" />
        <div className="absolute top-0 left-0 h-full w-px bg-gradient-to-b from-white/50 to-transparent" />
      </div>
      <div className="absolute top-3 right-3 w-8 h-8 pointer-events-none opacity-20">
        <div className="absolute top-0 right-0 w-full h-px bg-gradient-to-l from-white/50 to-transparent" />
        <div className="absolute top-0 right-0 h-full w-px bg-gradient-to-b from-white/50 to-transparent" />
      </div>
      <div className="absolute bottom-3 left-3 w-8 h-8 pointer-events-none opacity-20">
        <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-white/50 to-transparent" />
        <div className="absolute bottom-0 left-0 h-full w-px bg-gradient-to-t from-white/50 to-transparent" />
      </div>
      <div className="absolute bottom-3 right-3 w-8 h-8 pointer-events-none opacity-20">
        <div className="absolute bottom-0 right-0 w-full h-px bg-gradient-to-l from-white/50 to-transparent" />
        <div className="absolute bottom-0 right-0 h-full w-px bg-gradient-to-t from-white/50 to-transparent" />
      </div>

      {/* Video border glow when playing */}
      <div
        className={`
          absolute inset-0 pointer-events-none transition-opacity duration-500
          border border-[#6366f1]/0
          ${isPlaying ? 'border-[#6366f1]/10' : ''}
        `}
        style={{
          boxShadow: isPlaying
            ? 'inset 0 0 60px rgba(99, 102, 241, 0.05)'
            : 'none'
        }}
      />
    </div>
  )
}
