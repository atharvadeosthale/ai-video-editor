import { memo } from 'react'

interface FillerWordBadgeProps {
  word: string
  size?: 'sm' | 'md'
  showLabel?: boolean
}

/**
 * FillerWordBadge - A distinctive pill-shaped badge for marking filler words
 *
 * Uses a warm amber/orange color scheme to draw attention without being
 * overly disruptive to the reading flow.
 */
export const FillerWordBadge = memo(function FillerWordBadge({
  word,
  size = 'sm',
  showLabel = false
}: FillerWordBadgeProps) {
  const sizeClasses = {
    sm: 'px-1.5 py-0.5 text-[9px]',
    md: 'px-2 py-1 text-[10px]'
  }

  return (
    <span
      className={`
        inline-flex items-center gap-1 rounded-full
        font-semibold uppercase tracking-wider
        bg-gradient-to-r from-orange-500/20 to-amber-500/15
        text-orange-400 border border-orange-500/30
        ${sizeClasses[size]}
      `}
      style={{
        textShadow: '0 0 12px rgba(251, 146, 60, 0.3)'
      }}
    >
      {/* Small indicator dot */}
      <span
        className="w-1 h-1 rounded-full bg-orange-400"
        style={{
          boxShadow: '0 0 4px rgba(251, 146, 60, 0.6)'
        }}
      />
      {showLabel ? (
        <span className="flex items-center gap-1">
          <span className="opacity-60">filler:</span>
          <span>{word}</span>
        </span>
      ) : (
        <span>{word}</span>
      )}
    </span>
  )
})

/**
 * FillerWordIndicator - Inline dot indicator for filler words within text flow
 */
export const FillerWordIndicator = memo(function FillerWordIndicator() {
  return (
    <span
      className="inline-block w-1 h-1 mx-0.5 rounded-full bg-orange-400 align-middle"
      style={{
        boxShadow: '0 0 4px rgba(251, 146, 60, 0.5)'
      }}
    />
  )
})
