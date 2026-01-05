import { useState, useRef, useCallback, useEffect, useMemo } from 'react'
import { ZoomIn, ZoomOut, Maximize2, RotateCcw } from 'lucide-react'
import { useVideoStore } from '@renderer/stores/video.store'
import { useCutsStore } from '@renderer/stores/cuts.store'
import { useChaptersStore } from '@renderer/stores/chaptersStore'
import { useHighlightsStore } from '@renderer/stores/highlightsStore'
import { TimeRuler } from './TimeRuler'
import { Waveform } from './Waveform'
import { CutMarkers } from './CutMarkers'
import { ChapterMarkers } from './ChapterMarkers'
import { HighlightMarkers } from './HighlightMarkers'

const ZOOM_LEVELS = [0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 12, 16]
const MIN_ZOOM = 0.5
const MAX_ZOOM = 16

function formatTimecode(seconds: number, fps: number = 30): string {
  if (!isFinite(seconds) || isNaN(seconds)) return '00:00:00:00'

  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const frames = Math.floor((seconds % 1) * fps)

  return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
}

export function Timeline() {
  const {
    filePath,
    currentTime,
    duration,
    isPlaying,
    metadata,
    setCurrentTime
  } = useVideoStore()

  const { cuts, selectedCutId, selectCut } = useCutsStore()
  const { chapters, addChapter } = useChaptersStore()
  const { highlights } = useHighlightsStore()

  const [zoom, setZoom] = useState(1)
  const [scrollLeft, setScrollLeft] = useState(0)
  const [isDraggingPlayhead, setIsDraggingPlayhead] = useState(false)
  const [containerWidth, setContainerWidth] = useState(0)

  const containerRef = useRef<HTMLDivElement>(null)
  const timelineRef = useRef<HTMLDivElement>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)

  const fps = metadata?.fps || 30

  // Audio URL derived from video file
  const audioUrl = useMemo(() => {
    if (!filePath) return null
    // Use custom protocol for local file access
    return `local-video://${encodeURIComponent(filePath)}`
  }, [filePath])

  // Update container width on resize
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth)
      }
    }

    updateWidth()

    const resizeObserver = new ResizeObserver(updateWidth)
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current)
    }

    return () => resizeObserver.disconnect()
  }, [])

  // Calculate playhead position
  const playheadPosition = useMemo(() => {
    if (!duration || !containerWidth) return 0
    const timelineWidth = containerWidth * zoom
    return (currentTime / duration) * timelineWidth - scrollLeft
  }, [currentTime, duration, containerWidth, zoom, scrollLeft])

  // Auto-scroll to keep playhead visible during playback
  useEffect(() => {
    if (!isPlaying || isDraggingPlayhead || !containerWidth) return

    const margin = containerWidth * 0.2 // 20% margin before auto-scroll
    const timelineWidth = containerWidth * zoom

    if (playheadPosition > containerWidth - margin) {
      // Scroll to keep playhead in view
      const newScrollLeft = (currentTime / duration) * timelineWidth - containerWidth * 0.5
      setScrollLeft(Math.max(0, Math.min(newScrollLeft, timelineWidth - containerWidth)))
    }
  }, [currentTime, isPlaying, isDraggingPlayhead, containerWidth, zoom, duration, playheadPosition])

  // Handle zoom
  const handleZoomIn = useCallback(() => {
    setZoom((prev) => {
      const currentIndex = ZOOM_LEVELS.findIndex((z) => z >= prev)
      const nextIndex = Math.min(currentIndex + 1, ZOOM_LEVELS.length - 1)
      return ZOOM_LEVELS[nextIndex]
    })
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => {
      const currentIndex = ZOOM_LEVELS.findIndex((z) => z >= prev)
      const prevIndex = Math.max(currentIndex - 1, 0)
      return ZOOM_LEVELS[prevIndex]
    })
  }, [])

  const handleZoomReset = useCallback(() => {
    setZoom(1)
    setScrollLeft(0)
  }, [])

  const handleZoomFit = useCallback(() => {
    // Fit entire timeline in view
    setZoom(1)
    setScrollLeft(0)
  }, [])

  // Handle scroll
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollLeft(e.currentTarget.scrollLeft)
  }, [])

  // Handle wheel zoom
  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault()
        const delta = e.deltaY > 0 ? -1 : 1
        setZoom((prev) => {
          const newZoom = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, prev + delta * 0.25))
          return newZoom
        })
      }
    },
    []
  )

  // Handle timeline click to seek
  const handleTimelineClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!duration || !containerWidth) return
      if (isDraggingPlayhead) return

      // Use scroll container rect + scrollLeft for accurate position
      const scrollContainer = scrollContainerRef.current
      if (!scrollContainer) return

      const rect = scrollContainer.getBoundingClientRect()
      const x = e.clientX - rect.left + scrollContainer.scrollLeft
      const timelineWidth = containerWidth * zoom
      const time = (x / timelineWidth) * duration

      setCurrentTime(Math.max(0, Math.min(time, duration)))
    },
    [duration, containerWidth, zoom, isDraggingPlayhead, setCurrentTime]
  )

  // Handle playhead drag
  const handlePlayheadMouseDown = useCallback(
    (e: React.MouseEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDraggingPlayhead(true)

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const scrollContainer = scrollContainerRef.current
        if (!scrollContainer || !duration || !containerWidth) return

        // Use scroll container rect + current scrollLeft for accurate position
        const rect = scrollContainer.getBoundingClientRect()
        const x = moveEvent.clientX - rect.left + scrollContainer.scrollLeft
        const timelineWidth = containerWidth * zoom
        const time = (x / timelineWidth) * duration

        setCurrentTime(Math.max(0, Math.min(time, duration)))
      }

      const handleMouseUp = () => {
        setIsDraggingPlayhead(false)
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
      }

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
    },
    [duration, containerWidth, zoom, setCurrentTime]
  )

  // Handle seeking to cut
  const handleSeekToCut = useCallback(
    (cut: { startTime: number }) => {
      setCurrentTime(cut.startTime)
    },
    [setCurrentTime]
  )

  // Handle seeking to chapter
  const handleSeekToChapter = useCallback(
    (chapter: { timestamp: number }) => {
      setCurrentTime(chapter.timestamp)
    },
    [setCurrentTime]
  )

  // Handle seeking to highlight
  const handleSeekToHighlight = useCallback(
    (highlight: { startTime: number }) => {
      setCurrentTime(highlight.startTime)
    },
    [setCurrentTime]
  )

  // Handle adding chapter at timestamp
  const handleAddChapter = useCallback(
    (timestamp: number) => {
      addChapter(timestamp, `Chapter ${chapters.length + 1}`)
    },
    [addChapter, chapters.length]
  )

  const timelineWidth = containerWidth * zoom

  return (
    <div
      ref={containerRef}
      className="flex flex-col bg-[#0d0d0f] border-t border-[#1a1a1c] select-none"
      onWheel={handleWheel}
    >
      {/* Timeline Header */}
      <div className="flex items-center justify-between px-3 py-2 bg-[#0a0a0b] border-b border-[#1a1a1c]">
        {/* Left: Current time display */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-3 py-1.5 bg-[#141416] rounded border border-[#1f1f23]">
            <span className="text-[10px] text-[#52525a] font-medium uppercase tracking-wider">TC</span>
            <span
              className="font-mono text-sm text-[#f97316] tabular-nums tracking-wide"
              style={{ fontFeatureSettings: '"tnum"' }}
            >
              {formatTimecode(currentTime, fps)}
            </span>
          </div>

          {/* Selected cut indicator */}
          {selectedCutId && (
            <div className="flex items-center gap-2 px-2 py-1 bg-amber-500/10 rounded border border-amber-500/30">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <span className="text-[10px] text-amber-400 font-medium uppercase tracking-wider">
                Cut Selected
              </span>
            </div>
          )}
        </div>

        {/* Center: Timeline label */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-[#52525a] font-semibold uppercase tracking-widest">
            Timeline
          </span>
          <span className="text-[10px] text-[#3b3b40] font-mono">
            {zoom.toFixed(1)}x
          </span>
        </div>

        {/* Right: Zoom controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={handleZoomOut}
            disabled={zoom <= MIN_ZOOM}
            className="group p-1.5 rounded hover:bg-[#1f1f22] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Zoom Out"
          >
            <ZoomOut className="w-4 h-4 text-[#71717a] group-hover:text-[#a1a1aa]" />
          </button>

          {/* Zoom slider */}
          <div className="relative w-24 h-5 mx-2">
            <input
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={0.25}
              value={zoom}
              onChange={(e) => setZoom(parseFloat(e.target.value))}
              className="
                absolute inset-0 w-full h-full appearance-none bg-transparent cursor-pointer z-10
                [&::-webkit-slider-runnable-track]:h-1
                [&::-webkit-slider-runnable-track]:bg-[#2a2a2e]
                [&::-webkit-slider-runnable-track]:rounded-full
                [&::-webkit-slider-thumb]:appearance-none
                [&::-webkit-slider-thumb]:w-3
                [&::-webkit-slider-thumb]:h-3
                [&::-webkit-slider-thumb]:rounded-full
                [&::-webkit-slider-thumb]:bg-[#71717a]
                [&::-webkit-slider-thumb]:-mt-1
                [&::-webkit-slider-thumb]:cursor-pointer
                [&::-webkit-slider-thumb]:transition-all
                hover:[&::-webkit-slider-thumb]:bg-[#a1a1aa]
                hover:[&::-webkit-slider-thumb]:scale-110
              "
            />
            {/* Track fill */}
            <div
              className="absolute top-1/2 left-0 h-1 bg-[#3b82f6]/50 rounded-full -translate-y-1/2 pointer-events-none"
              style={{ width: `${((zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100}%` }}
            />
          </div>

          <button
            onClick={handleZoomIn}
            disabled={zoom >= MAX_ZOOM}
            className="group p-1.5 rounded hover:bg-[#1f1f22] disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Zoom In"
          >
            <ZoomIn className="w-4 h-4 text-[#71717a] group-hover:text-[#a1a1aa]" />
          </button>

          <div className="w-px h-4 bg-[#2a2a2e] mx-1" />

          <button
            onClick={handleZoomFit}
            className="group p-1.5 rounded hover:bg-[#1f1f22] transition-colors"
            title="Fit to View"
          >
            <Maximize2 className="w-4 h-4 text-[#71717a] group-hover:text-[#a1a1aa]" />
          </button>

          <button
            onClick={handleZoomReset}
            className="group p-1.5 rounded hover:bg-[#1f1f22] transition-colors"
            title="Reset View"
          >
            <RotateCcw className="w-4 h-4 text-[#71717a] group-hover:text-[#a1a1aa]" />
          </button>
        </div>
      </div>

      {/* Time Ruler */}
      <TimeRuler
        duration={duration}
        zoom={zoom}
        scrollLeft={scrollLeft}
        width={containerWidth}
        fps={fps}
        onSeek={setCurrentTime}
      />

      {/* Main Timeline Area */}
      <div
        ref={scrollContainerRef}
        className="relative overflow-x-auto overflow-y-hidden"
        onScroll={handleScroll}
        style={{ scrollBehavior: isDraggingPlayhead ? 'auto' : 'smooth' }}
      >
        <div
          ref={timelineRef}
          className="relative"
          style={{ width: `${timelineWidth}px`, minWidth: '100%' }}
          onClick={handleTimelineClick}
        >
          {/* Waveform Track */}
          <div className="relative h-16 border-b border-[#1a1a1c]">
            {/* Track label */}
            <div className="absolute left-2 top-1 z-20 flex items-center gap-1.5 px-2 py-0.5 bg-[#0a0a0b]/80 rounded text-[9px] text-[#52525a] font-semibold uppercase tracking-wider backdrop-blur-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-blue-500" />
              Audio
            </div>

            <Waveform
              audioUrl={audioUrl}
              currentTime={currentTime}
              duration={duration}
              isPlaying={isPlaying}
              zoom={zoom}
              onSeek={setCurrentTime}
            />
          </div>

          {/* Cut Markers Track */}
          <div className="relative h-14 bg-[#0a0a0b]">
            {/* Track label */}
            <div className="absolute left-2 top-1 z-20 flex items-center gap-1.5 px-2 py-0.5 bg-[#0a0a0b]/80 rounded text-[9px] text-[#52525a] font-semibold uppercase tracking-wider backdrop-blur-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
              Cuts
              {cuts.length > 0 && (
                <span className="ml-1 text-[#71717a]">({cuts.length})</span>
              )}
            </div>

            {/* Grid pattern */}
            <div
              className="absolute inset-0 opacity-20"
              style={{
                backgroundImage: `
                  linear-gradient(to right, #1a1a1c 1px, transparent 1px),
                  linear-gradient(to bottom, transparent 0%, #0a0a0b 100%)
                `,
                backgroundSize: '40px 100%, 100% 100%'
              }}
            />

            <CutMarkers
              cuts={cuts}
              duration={duration}
              zoom={zoom}
              scrollLeft={scrollLeft}
              width={containerWidth}
              selectedCutId={selectedCutId}
              onSelectCut={selectCut}
              onSeekToCut={handleSeekToCut}
            />
          </div>

          {/* Chapter Markers Track */}
          <div className="relative h-10 bg-[#0a0a0b] border-t border-[#1a1a1c]">
            {/* Track label */}
            <div className="absolute left-2 top-1 z-20 flex items-center gap-1.5 px-2 py-0.5 bg-[#0a0a0b]/80 rounded text-[9px] text-[#52525a] font-semibold uppercase tracking-wider backdrop-blur-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-cyan-500" />
              Chapters
              {chapters.length > 0 && (
                <span className="ml-1 text-[#71717a]">({chapters.length})</span>
              )}
            </div>

            <ChapterMarkers
              chapters={chapters}
              duration={duration}
              zoom={zoom}
              scrollLeft={scrollLeft}
              width={containerWidth}
              currentTime={currentTime}
              onSeekToChapter={handleSeekToChapter}
              onAddChapter={handleAddChapter}
            />
          </div>

          {/* Highlight Markers Track */}
          <div className="relative h-10 bg-[#0a0a0b] border-t border-[#1a1a1c]">
            {/* Track label */}
            <div className="absolute left-2 top-1 z-20 flex items-center gap-1.5 px-2 py-0.5 bg-[#0a0a0b]/80 rounded text-[9px] text-[#52525a] font-semibold uppercase tracking-wider backdrop-blur-sm">
              <div className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              Highlights
              {highlights.length > 0 && (
                <span className="ml-1 text-[#71717a]">({highlights.length})</span>
              )}
            </div>

            <HighlightMarkers
              highlights={highlights}
              duration={duration}
              zoom={zoom}
              scrollLeft={scrollLeft}
              width={containerWidth}
              onSeekToHighlight={handleSeekToHighlight}
            />
          </div>

          {/* Playhead */}
          {duration > 0 && playheadPosition >= -2 && playheadPosition <= containerWidth + 2 && (
            <div
              className="absolute top-0 bottom-0 z-30 pointer-events-none"
              style={{ left: `${playheadPosition}px`, transform: 'translateX(-50%)' }}
            >
              {/* Playhead line */}
              <div
                className="absolute inset-y-0 w-0.5 bg-[#f97316]"
                style={{
                  boxShadow: '0 0 8px rgba(249, 115, 22, 0.6), 0 0 16px rgba(249, 115, 22, 0.3)'
                }}
              />

              {/* Playhead handle (top) */}
              <div
                className="absolute -top-0 left-1/2 -translate-x-1/2 w-3 h-5 cursor-ew-resize pointer-events-auto group"
                onMouseDown={handlePlayheadMouseDown}
              >
                {/* Handle shape */}
                <svg
                  viewBox="0 0 12 20"
                  className="w-full h-full drop-shadow-lg"
                  style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.5))' }}
                >
                  <path
                    d="M6 0L12 6V20H0V6L6 0Z"
                    fill="#f97316"
                    className="group-hover:fill-[#fb923c] transition-colors"
                  />
                  <path
                    d="M6 2L10 6V18H2V6L6 2Z"
                    fill="#ea580c"
                    className="group-hover:fill-[#f97316] transition-colors"
                  />
                  {/* Grip lines */}
                  <line x1="4" y1="9" x2="8" y2="9" stroke="#fbbf24" strokeWidth="0.5" opacity="0.7" />
                  <line x1="4" y1="11" x2="8" y2="11" stroke="#fbbf24" strokeWidth="0.5" opacity="0.7" />
                  <line x1="4" y1="13" x2="8" y2="13" stroke="#fbbf24" strokeWidth="0.5" opacity="0.7" />
                </svg>
              </div>

              {/* Timecode badge on playhead */}
              {isDraggingPlayhead && (
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 px-2 py-1 bg-[#f97316] rounded text-[10px] font-mono text-black font-semibold whitespace-nowrap shadow-lg">
                  {formatTimecode(currentTime, fps)}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Timeline Footer - Mini overview / cut summary */}
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#0a0a0b] border-t border-[#1a1a1c]">
        <div className="flex items-center gap-4 text-[10px]">
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-sm bg-amber-500/50 border border-amber-500/70" />
            <span className="text-[#71717a]">Pending</span>
            <span className="font-mono text-[#a1a1aa]">
              {cuts.filter((c) => c.status === 'pending').length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-sm bg-emerald-500/50 border border-emerald-500/70" />
            <span className="text-[#71717a]">Accepted</span>
            <span className="font-mono text-[#a1a1aa]">
              {cuts.filter((c) => c.status === 'accepted').length}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-2 h-2 rounded-sm bg-red-500/50 border border-red-500/70" />
            <span className="text-[#71717a]">Rejected</span>
            <span className="font-mono text-[#a1a1aa]">
              {cuts.filter((c) => c.status === 'rejected').length}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] text-[#52525a]">
          <span>Duration:</span>
          <span className="font-mono text-[#71717a]">{formatTimecode(duration, fps)}</span>
        </div>
      </div>
    </div>
  )
}
