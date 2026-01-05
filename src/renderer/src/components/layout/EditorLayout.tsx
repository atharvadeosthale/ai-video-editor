import { useState, useRef, useCallback, useEffect } from 'react'
import { Upload, Film, Wand2 } from 'lucide-react'
import { TopBar } from './TopBar'
import { Sidebar } from './Sidebar'
import { VideoPlayer } from '@renderer/components/video/VideoPlayer'
import { Timeline } from '@renderer/components/video/Timeline'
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
  return (
    <div className="h-full flex flex-col">
      {/* Video Player - Professional transport controls, cut skipping */}
      <VideoPlayer className="flex-1" />

      {/* Timeline - Waveform, cuts, chapters, highlights */}
      <Timeline />
    </div>
  )
}
