import { useState, useRef, useCallback, useEffect } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Maximize2,
  Upload,
  Film,
  Wand2
} from 'lucide-react'
import { TopBar } from './TopBar'
import { Sidebar } from './Sidebar'
import { useVideoStore } from '@renderer/stores/video.store'
import { ipc } from '@renderer/lib/ipc'

// Minimum sidebar width in pixels
const MIN_SIDEBAR_WIDTH = 280
const MAX_SIDEBAR_WIDTH = 500
const DEFAULT_SIDEBAR_WIDTH = 340

export function EditorLayout() {
  const { filePath, isLoading, loadVideo } = useVideoStore()

  const [sidebarWidth, setSidebarWidth] = useState(DEFAULT_SIDEBAR_WIDTH)
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [isResizing, setIsResizing] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Handle resize drag
  const handleResizeStart = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    setIsResizing(true)
  }, [])

  useEffect(() => {
    if (!isResizing) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!containerRef.current) return
      const containerRect = containerRef.current.getBoundingClientRect()
      const newWidth = containerRect.right - e.clientX
      setSidebarWidth(Math.min(MAX_SIDEBAR_WIDTH, Math.max(MIN_SIDEBAR_WIDTH, newWidth)))
    }

    const handleMouseUp = () => {
      setIsResizing(false)
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isResizing])

  const handleOpenVideo = async () => {
    try {
      const selectedPath = await ipc.video.openDialog()
      if (selectedPath) {
        await loadVideo(selectedPath)
      }
    } catch (error) {
      console.error('Failed to open video:', error)
    }
  }

  return (
    <div className="h-full w-full flex flex-col bg-[--color-background] overflow-hidden">
      {/* Top Bar */}
      <TopBar />

      {/* Main Content Area */}
      <div ref={containerRef} className="flex-1 flex overflow-hidden">
        {/* Left Panel - Preview & Timeline */}
        <div
          className="flex-1 flex flex-col min-w-0"
          style={{
            marginRight: isSidebarCollapsed ? 0 : undefined
          }}
        >
          {filePath ? (
            <VideoEditor />
          ) : (
            <WelcomeScreen onOpenVideo={handleOpenVideo} isLoading={isLoading} />
          )}
        </div>

        {/* Resize Handle */}
        {!isSidebarCollapsed && (
          <div
            onMouseDown={handleResizeStart}
            className={`
              w-1 cursor-col-resize flex-shrink-0
              bg-[--color-border-subtle] hover:bg-amber-500/50
              transition-colors duration-150
              ${isResizing ? 'bg-amber-500/70' : ''}
            `}
            style={{
              touchAction: 'none'
            }}
          />
        )}

        {/* Right Panel - Sidebar */}
        <div
          style={{
            width: isSidebarCollapsed ? 48 : sidebarWidth,
            transition: isResizing ? 'none' : 'width 200ms ease'
          }}
          className="flex-shrink-0"
        >
          <Sidebar
            isCollapsed={isSidebarCollapsed}
            onToggleCollapse={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
          />
        </div>
      </div>
    </div>
  )
}

function WelcomeScreen({
  onOpenVideo,
  isLoading
}: {
  onOpenVideo: () => void
  isLoading: boolean
}) {
  return (
    <div className="h-full flex flex-col items-center justify-center p-8">
      {/* Background Pattern */}
      <div
        className="absolute inset-0 opacity-[0.015]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)
          `,
          backgroundSize: '60px 60px'
        }}
      />

      {/* Decorative Gradient Orbs */}
      <div
        className="absolute top-1/4 left-1/4 w-96 h-96 rounded-full blur-[120px] opacity-20"
        style={{
          background: 'radial-gradient(circle, rgba(245,158,11,0.3) 0%, transparent 70%)'
        }}
      />
      <div
        className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full blur-[100px] opacity-15"
        style={{
          background: 'radial-gradient(circle, rgba(99,102,241,0.3) 0%, transparent 70%)'
        }}
      />

      {/* Content */}
      <div className="relative z-10 flex flex-col items-center max-w-md text-center">
        {/* Logo/Icon */}
        <div
          className="
            w-24 h-24 mb-8 rounded-3xl
            bg-gradient-to-br from-[--color-surface-elevated] to-[--color-surface]
            border border-[--color-border]
            flex items-center justify-center
            shadow-2xl shadow-black/30
          "
          style={{
            boxShadow: '0 0 60px rgba(245,158,11,0.1), 0 25px 50px -12px rgba(0,0,0,0.5)'
          }}
        >
          <Film className="w-12 h-12 text-amber-500/80" />
        </div>

        {/* Title */}
        <h1
          className="text-3xl font-bold text-[--color-text-primary] mb-3 tracking-tight"
          style={{
            fontFamily: '"SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif'
          }}
        >
          AI Video Editor
        </h1>

        {/* Subtitle */}
        <p className="text-[--color-text-secondary] mb-8 leading-relaxed">
          Edit videos with natural language. Import a video to get started with AI-powered
          transcript analysis and smart cuts.
        </p>

        {/* CTA Button */}
        <button
          onClick={onOpenVideo}
          disabled={isLoading}
          className="
            group relative flex items-center gap-3 px-8 py-4
            bg-gradient-to-r from-amber-600 to-amber-500
            hover:from-amber-500 hover:to-amber-400
            text-black font-semibold text-base rounded-xl
            transition-all duration-200
            shadow-lg shadow-amber-500/25 hover:shadow-amber-500/40
            disabled:opacity-50 disabled:cursor-not-allowed
          "
        >
          {isLoading ? (
            <>
              <div className="w-5 h-5 border-2 border-black/30 border-t-black rounded-full animate-spin" />
              <span>Loading...</span>
            </>
          ) : (
            <>
              <Upload className="w-5 h-5" />
              <span>Import Video</span>
            </>
          )}
        </button>

        {/* Supported Formats */}
        <p className="mt-6 text-xs text-[--color-text-muted]">
          Supports MP4, MOV, AVI, MKV, WebM
        </p>

        {/* Feature Pills */}
        <div className="flex flex-wrap justify-center gap-2 mt-8">
          {['AI Transcription', 'Smart Cuts', 'Filler Word Detection'].map((feature) => (
            <div
              key={feature}
              className="
                flex items-center gap-1.5 px-3 py-1.5
                bg-[--color-surface-elevated]/50 rounded-full
                border border-[--color-border-subtle]
                text-xs text-[--color-text-muted]
              "
            >
              <Wand2 className="w-3 h-3 text-amber-500/70" />
              {feature}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function VideoEditor() {
  const { filePath, isPlaying, currentTime, duration, setIsPlaying, setCurrentTime } =
    useVideoStore()
  const videoRef = useRef<HTMLVideoElement>(null)

  // Format time as MM:SS
  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60)
    const secs = Math.floor(seconds % 60)
    return `${mins}:${secs.toString().padStart(2, '0')}`
  }

  const handlePlayPause = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause()
      } else {
        videoRef.current.play()
      }
      setIsPlaying(!isPlaying)
    }
  }

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime)
    }
  }

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = parseFloat(e.target.value)
    if (videoRef.current) {
      videoRef.current.currentTime = time
      setCurrentTime(time)
    }
  }

  const handleSkip = (seconds: number) => {
    if (videoRef.current) {
      const newTime = Math.max(0, Math.min(duration, currentTime + seconds))
      videoRef.current.currentTime = newTime
      setCurrentTime(newTime)
    }
  }

  return (
    <div className="h-full flex flex-col">
      {/* Video Preview Area */}
      <div className="flex-1 flex items-center justify-center bg-black/50 relative overflow-hidden">
        {/* Video Grid Background */}
        <div
          className="absolute inset-0 opacity-[0.02]"
          style={{
            backgroundImage: `
              linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px),
              linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)
            `,
            backgroundSize: '20px 20px'
          }}
        />

        {/* Video Element */}
        <video
          ref={videoRef}
          src={filePath ? `local-video://${encodeURIComponent(filePath)}` : undefined}
          className="max-h-full max-w-full object-contain"
          onTimeUpdate={handleTimeUpdate}
          onEnded={() => setIsPlaying(false)}
        />

        {/* Vignette Effect */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at center, transparent 50%, rgba(0,0,0,0.4) 100%)'
          }}
        />
      </div>

      {/* Timeline & Controls */}
      <div
        className="
          bg-gradient-to-t from-[--color-surface] to-[--color-surface]/95
          border-t border-[--color-border-subtle]
        "
      >
        {/* Timeline Scrubber */}
        <div className="px-4 pt-3">
          <div className="relative h-2 group">
            {/* Track Background */}
            <div className="absolute inset-0 rounded-full bg-[--color-surface-elevated] overflow-hidden">
              {/* Progress Fill */}
              <div
                className="h-full bg-gradient-to-r from-amber-600 to-amber-500 rounded-full"
                style={{ width: `${(currentTime / Math.max(duration, 1)) * 100}%` }}
              />
            </div>

            {/* Input Range */}
            <input
              type="range"
              min={0}
              max={duration || 100}
              step={0.1}
              value={currentTime}
              onChange={handleSeek}
              className="
                absolute inset-0 w-full opacity-0 cursor-pointer
              "
            />

            {/* Playhead */}
            <div
              className="
                absolute top-1/2 -translate-y-1/2 -translate-x-1/2
                w-4 h-4 rounded-full
                bg-white shadow-lg shadow-black/30
                border-2 border-amber-500
                opacity-0 group-hover:opacity-100 transition-opacity
                pointer-events-none
              "
              style={{ left: `${(currentTime / Math.max(duration, 1)) * 100}%` }}
            />
          </div>

          {/* Time Display */}
          <div className="flex justify-between mt-1.5 text-xs font-mono text-[--color-text-muted]">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-center gap-2 py-3">
          {/* Skip Back */}
          <button
            onClick={() => handleSkip(-10)}
            className="
              p-2.5 rounded-lg
              text-[--color-text-muted] hover:text-[--color-text-primary]
              hover:bg-white/5 transition-colors
            "
            title="Skip back 10s"
          >
            <SkipBack className="w-5 h-5" />
          </button>

          {/* Play/Pause */}
          <button
            onClick={handlePlayPause}
            className="
              p-4 rounded-full
              bg-gradient-to-b from-white to-gray-200
              text-black shadow-lg shadow-black/20
              hover:from-gray-100 hover:to-gray-300
              transition-all duration-150
              active:scale-95
            "
          >
            {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-0.5" />}
          </button>

          {/* Skip Forward */}
          <button
            onClick={() => handleSkip(10)}
            className="
              p-2.5 rounded-lg
              text-[--color-text-muted] hover:text-[--color-text-primary]
              hover:bg-white/5 transition-colors
            "
            title="Skip forward 10s"
          >
            <SkipForward className="w-5 h-5" />
          </button>

          {/* Spacer */}
          <div className="w-8" />

          {/* Volume */}
          <button
            className="
              p-2 rounded-lg
              text-[--color-text-muted] hover:text-[--color-text-primary]
              hover:bg-white/5 transition-colors
            "
            title="Volume"
          >
            <Volume2 className="w-4.5 h-4.5" />
          </button>

          {/* Fullscreen */}
          <button
            className="
              p-2 rounded-lg
              text-[--color-text-muted] hover:text-[--color-text-primary]
              hover:bg-white/5 transition-colors
            "
            title="Fullscreen"
          >
            <Maximize2 className="w-4.5 h-4.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
