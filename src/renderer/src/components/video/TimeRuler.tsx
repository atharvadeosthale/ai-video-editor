import { useCallback, useMemo } from 'react'

interface TimeRulerProps {
  duration: number
  zoom: number
  scrollLeft: number
  width: number
  fps?: number
  onSeek?: (time: number) => void
}

function formatTimeLabel(seconds: number, showFrames: boolean = false, fps: number = 30): string {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)
  const frames = Math.floor((seconds % 1) * fps)

  if (hrs > 0) {
    return showFrames
      ? `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
      : `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return showFrames
    ? `${mins}:${secs.toString().padStart(2, '0')}:${frames.toString().padStart(2, '0')}`
    : `${mins}:${secs.toString().padStart(2, '0')}`
}

export function TimeRuler({
  duration,
  zoom,
  scrollLeft,
  width,
  fps = 30,
  onSeek
}: TimeRulerProps) {
  // Calculate tick intervals based on zoom level
  const { majorInterval, minorCount, showFrames } = useMemo(() => {
    const pixelsPerSecond = (width * zoom) / Math.max(duration, 1)

    // Determine appropriate interval based on zoom
    if (pixelsPerSecond > 200) {
      // Very zoomed in - show individual frames
      return { majorInterval: 1, minorCount: fps, showFrames: true }
    } else if (pixelsPerSecond > 100) {
      // Zoomed in - 1 second major, frame minor
      return { majorInterval: 1, minorCount: 10, showFrames: true }
    } else if (pixelsPerSecond > 50) {
      // 5 second major, 1 second minor
      return { majorInterval: 5, minorCount: 5, showFrames: false }
    } else if (pixelsPerSecond > 20) {
      // 10 second major, 2 second minor
      return { majorInterval: 10, minorCount: 5, showFrames: false }
    } else if (pixelsPerSecond > 10) {
      // 30 second major, 5 second minor
      return { majorInterval: 30, minorCount: 6, showFrames: false }
    } else if (pixelsPerSecond > 5) {
      // 1 minute major, 10 second minor
      return { majorInterval: 60, minorCount: 6, showFrames: false }
    } else if (pixelsPerSecond > 2) {
      // 5 minute major, 1 minute minor
      return { majorInterval: 300, minorCount: 5, showFrames: false }
    } else {
      // 10 minute major, 1 minute minor
      return { majorInterval: 600, minorCount: 10, showFrames: false }
    }
  }, [zoom, duration, width, fps])

  // Calculate visible range
  const visibleStart = scrollLeft / ((width * zoom) / duration)
  const visibleEnd = (scrollLeft + width) / ((width * zoom) / duration)

  // Generate ticks
  const ticks = useMemo(() => {
    const result: Array<{
      time: number
      position: number
      isMajor: boolean
      label?: string
    }> = []

    const minorInterval = majorInterval / minorCount
    const startTick = Math.floor(visibleStart / minorInterval) * minorInterval
    const endTick = Math.min(Math.ceil(visibleEnd / minorInterval) * minorInterval, duration)

    for (let time = startTick; time <= endTick; time += minorInterval) {
      if (time < 0) continue

      const position = (time / duration) * width * zoom - scrollLeft
      const isMajor = Math.abs(time % majorInterval) < 0.001 || time === 0

      result.push({
        time,
        position,
        isMajor,
        label: isMajor ? formatTimeLabel(time, showFrames, fps) : undefined
      })
    }

    return result
  }, [visibleStart, visibleEnd, majorInterval, minorCount, duration, width, zoom, scrollLeft, showFrames, fps])

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!onSeek) return

      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - rect.left + scrollLeft
      const time = (x / (width * zoom)) * duration

      onSeek(Math.max(0, Math.min(time, duration)))
    },
    [onSeek, scrollLeft, width, zoom, duration]
  )

  return (
    <div
      className="relative h-7 bg-[#0d0d0f] border-b border-[#1a1a1c] cursor-pointer select-none overflow-hidden"
      onClick={handleClick}
      style={{
        backgroundImage: `
          linear-gradient(to right, rgba(255,255,255,0.02) 1px, transparent 1px),
          linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.3) 100%)
        `,
        backgroundSize: '20px 100%, 100% 100%'
      }}
    >
      {/* Subtle top edge highlight */}
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#2a2a2e] to-transparent" />

      {/* Ticks container */}
      <div className="relative h-full">
        {ticks.map((tick, index) => (
          <div
            key={`${tick.time}-${index}`}
            className="absolute top-0 flex flex-col items-center"
            style={{ left: tick.position, transform: 'translateX(-50%)' }}
          >
            {/* Tick mark */}
            <div
              className={`
                ${tick.isMajor ? 'h-3 w-px bg-[#52525a]' : 'h-1.5 w-px bg-[#2a2a2e]'}
                mt-auto
              `}
              style={{ marginTop: tick.isMajor ? '0' : '12px' }}
            />

            {/* Time label for major ticks */}
            {tick.label && (
              <span
                className="absolute top-1 text-[10px] font-mono text-[#71717a] tracking-wider whitespace-nowrap"
                style={{
                  fontFeatureSettings: '"tnum"',
                  textShadow: '0 1px 2px rgba(0,0,0,0.8)'
                }}
              >
                {tick.label}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Bottom edge line */}
      <div className="absolute inset-x-0 bottom-0 h-px bg-[#1a1a1c]" />
    </div>
  )
}
