import { useEffect, useRef, useCallback, useState } from 'react'
import WaveSurfer from 'wavesurfer.js'

interface WaveformProps {
  audioUrl: string | null
  currentTime: number
  duration: number
  isPlaying: boolean
  zoom: number
  onSeek?: (time: number) => void
  onReady?: (wavesurfer: WaveSurfer) => void
}

export function Waveform({
  audioUrl,
  currentTime,
  duration,
  isPlaying,
  zoom,
  onSeek,
  onReady
}: WaveformProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const wavesurferRef = useRef<WaveSurfer | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isWaveformReady, setIsWaveformReady] = useState(false)

  // Track if we're programmatically seeking to avoid feedback loops
  const isSeeking = useRef(false)

  // Initialize WaveSurfer
  useEffect(() => {
    if (!containerRef.current || !audioUrl) return

    setIsLoading(true)
    setError(null)
    setIsWaveformReady(false)

    // Destroy previous instance
    if (wavesurferRef.current) {
      wavesurferRef.current.destroy()
    }

    const wavesurfer = WaveSurfer.create({
      container: containerRef.current,
      waveColor: '#3b82f6',
      progressColor: '#60a5fa',
      cursorColor: 'transparent', // We use our own playhead
      barWidth: 2,
      barGap: 1,
      barRadius: 1,
      height: 64,
      normalize: true,
      interact: true,
      hideScrollbar: true,
      fillParent: true,
      minPxPerSec: 1,
      autoCenter: false,
      backend: 'WebAudio',
      mediaControls: false,
      // Custom gradient for waveform
      renderFunction: (channels, ctx) => {
        const { width, height } = ctx.canvas
        const scale = channels[0].length / width
        const step = Math.ceil(scale)

        ctx.clearRect(0, 0, width, height)

        // Create gradient
        const gradient = ctx.createLinearGradient(0, 0, 0, height)
        gradient.addColorStop(0, '#60a5fa')
        gradient.addColorStop(0.3, '#3b82f6')
        gradient.addColorStop(0.5, '#2563eb')
        gradient.addColorStop(0.7, '#3b82f6')
        gradient.addColorStop(1, '#60a5fa')

        ctx.fillStyle = gradient
        ctx.beginPath()

        // Draw mirrored waveform
        const centerY = height / 2

        for (let i = 0; i < width; i++) {
          let min = 1
          let max = -1

          for (let j = 0; j < step; j++) {
            const datum = channels[0][Math.floor(i * scale) + j]
            if (datum < min) min = datum
            if (datum > max) max = datum
          }

          // Draw bar with rounded appearance
          const barHeight = Math.max(2, (max - min) * centerY * 0.9)
          const x = i
          const y = centerY - barHeight / 2

          ctx.roundRect(x, y, 1.5, barHeight, 0.75)
        }

        ctx.fill()

        // Add subtle glow effect overlay
        const glowGradient = ctx.createLinearGradient(0, 0, 0, height)
        glowGradient.addColorStop(0, 'rgba(96, 165, 250, 0.1)')
        glowGradient.addColorStop(0.5, 'rgba(96, 165, 250, 0)')
        glowGradient.addColorStop(1, 'rgba(96, 165, 250, 0.1)')

        ctx.fillStyle = glowGradient
        ctx.fillRect(0, 0, width, height)
      }
    })

    wavesurferRef.current = wavesurfer

    // Event handlers
    wavesurfer.on('ready', () => {
      setIsLoading(false)
      setIsWaveformReady(true)
      if (onReady) {
        onReady(wavesurfer)
      }
    })

    wavesurfer.on('error', (err) => {
      setIsLoading(false)
      setError(err?.message || 'Failed to load audio')
    })

    wavesurfer.on('interaction', (newTime) => {
      if (onSeek && !isSeeking.current) {
        onSeek(newTime)
      }
    })

    wavesurfer.on('click', (relativeX) => {
      if (onSeek && wavesurferRef.current) {
        const newTime = relativeX * wavesurferRef.current.getDuration()
        onSeek(newTime)
      }
    })

    // Load audio
    wavesurfer.load(audioUrl)

    return () => {
      wavesurfer.destroy()
      wavesurferRef.current = null
    }
  }, [audioUrl])

  // Sync current time from video to waveform
  useEffect(() => {
    if (!wavesurferRef.current || !isWaveformReady || !duration) return

    isSeeking.current = true
    const progress = currentTime / duration
    wavesurferRef.current.seekTo(Math.min(Math.max(progress, 0), 1))

    // Reset seeking flag after a short delay
    requestAnimationFrame(() => {
      isSeeking.current = false
    })
  }, [currentTime, duration, isWaveformReady])

  // Handle zoom changes
  useEffect(() => {
    if (!wavesurferRef.current || !isWaveformReady) return

    // WaveSurfer zoom is in pixels per second
    const basePixelsPerSecond = 50
    wavesurferRef.current.zoom(basePixelsPerSecond * zoom)
  }, [zoom, isWaveformReady])

  return (
    <div className="relative w-full h-16 bg-[#0a0a0b]">
      {/* Background grid pattern */}
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage: `
            linear-gradient(to right, #1a1a1c 1px, transparent 1px),
            linear-gradient(to bottom, #1a1a1c 1px, transparent 1px)
          `,
          backgroundSize: '20px 16px'
        }}
      />

      {/* Center line */}
      <div className="absolute inset-x-0 top-1/2 h-px bg-[#2a2a2e] -translate-y-1/2" />

      {/* Waveform container */}
      <div
        ref={containerRef}
        className={`relative w-full h-full transition-opacity duration-300 ${
          isWaveformReady ? 'opacity-100' : 'opacity-0'
        }`}
      />

      {/* Loading state */}
      {isLoading && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0b]/80">
          <div className="flex items-center gap-3">
            {/* Animated loading bars */}
            <div className="flex items-center gap-1">
              {[...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="w-1 bg-blue-500/60 rounded-full animate-pulse"
                  style={{
                    height: `${12 + Math.random() * 20}px`,
                    animationDelay: `${i * 0.1}s`,
                    animationDuration: '0.8s'
                  }}
                />
              ))}
            </div>
            <span className="text-xs text-[#71717a] font-medium">Loading waveform...</span>
          </div>
        </div>
      )}

      {/* Error state */}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#0a0a0b]/80">
          <div className="flex items-center gap-2 text-red-400">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
              />
            </svg>
            <span className="text-xs font-medium">{error}</span>
          </div>
        </div>
      )}

      {/* Empty state when no audio */}
      {!audioUrl && !isLoading && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex items-center gap-2 text-[#52525a]">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3"
              />
            </svg>
            <span className="text-xs font-medium">No audio loaded</span>
          </div>
        </div>
      )}

      {/* Top edge shadow for depth */}
      <div className="absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-black/30 to-transparent pointer-events-none" />

      {/* Bottom edge shadow */}
      <div className="absolute inset-x-0 bottom-0 h-2 bg-gradient-to-t from-black/30 to-transparent pointer-events-none" />
    </div>
  )
}
