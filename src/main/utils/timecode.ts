/**
 * Timecode utilities for video editing
 */

/**
 * Convert seconds to SMPTE timecode format (HH:MM:SS:FF)
 * @param seconds - Time in seconds
 * @param fps - Frames per second
 * @returns SMPTE timecode string
 */
export function secondsToTimecode(seconds: number, fps: number): string {
  if (seconds < 0 || !isFinite(seconds)) {
    return '00:00:00:00'
  }

  const totalFrames = Math.floor(seconds * fps)
  const frames = totalFrames % fps
  const totalSeconds = Math.floor(seconds)
  const secs = totalSeconds % 60
  const totalMinutes = Math.floor(totalSeconds / 60)
  const mins = totalMinutes % 60
  const hours = Math.floor(totalMinutes / 60)

  return [
    hours.toString().padStart(2, '0'),
    mins.toString().padStart(2, '0'),
    secs.toString().padStart(2, '0'),
    frames.toString().padStart(2, '0')
  ].join(':')
}

/**
 * Convert seconds to EDL timecode format (HH:MM:SS:FF)
 * EDL uses the same format as SMPTE but with different handling for drop-frame
 * For simplicity, this implementation uses non-drop-frame format
 * @param seconds - Time in seconds
 * @param fps - Frames per second
 * @returns EDL timecode string
 */
export function secondsToEDLTimecode(seconds: number, fps: number): string {
  // EDL format is the same as SMPTE for non-drop-frame
  return secondsToTimecode(seconds, fps)
}

/**
 * Convert SMPTE timecode to seconds
 * @param timecode - Timecode in HH:MM:SS:FF format
 * @param fps - Frames per second
 * @returns Time in seconds
 */
export function timecodeToSeconds(timecode: string, fps: number): number {
  const parts = timecode.split(':')

  if (parts.length !== 4) {
    throw new Error(`Invalid timecode format: ${timecode}. Expected HH:MM:SS:FF`)
  }

  const [hours, minutes, seconds, frames] = parts.map((p) => parseInt(p, 10))

  if (
    isNaN(hours) ||
    isNaN(minutes) ||
    isNaN(seconds) ||
    isNaN(frames) ||
    hours < 0 ||
    minutes < 0 ||
    minutes >= 60 ||
    seconds < 0 ||
    seconds >= 60 ||
    frames < 0 ||
    frames >= fps
  ) {
    throw new Error(`Invalid timecode values: ${timecode}`)
  }

  return hours * 3600 + minutes * 60 + seconds + frames / fps
}

/**
 * Format seconds as human-readable display time
 * Returns MM:SS for times under an hour, HH:MM:SS for longer times
 * @param seconds - Time in seconds
 * @returns Formatted time string
 */
export function formatTime(seconds: number): string {
  if (seconds < 0 || !isFinite(seconds)) {
    return '00:00'
  }

  const totalSeconds = Math.floor(seconds)
  const secs = totalSeconds % 60
  const totalMinutes = Math.floor(totalSeconds / 60)
  const mins = totalMinutes % 60
  const hours = Math.floor(totalMinutes / 60)

  if (hours > 0) {
    return [
      hours.toString().padStart(2, '0'),
      mins.toString().padStart(2, '0'),
      secs.toString().padStart(2, '0')
    ].join(':')
  }

  return [mins.toString().padStart(2, '0'), secs.toString().padStart(2, '0')].join(':')
}

/**
 * Format seconds with milliseconds precision
 * @param seconds - Time in seconds
 * @returns Formatted time string with milliseconds (HH:MM:SS.mmm or MM:SS.mmm)
 */
export function formatTimeWithMs(seconds: number): string {
  if (seconds < 0 || !isFinite(seconds)) {
    return '00:00.000'
  }

  const ms = Math.floor((seconds % 1) * 1000)
  const baseTime = formatTime(seconds)

  return `${baseTime}.${ms.toString().padStart(3, '0')}`
}

/**
 * Parse a time string to seconds
 * Supports formats: SS, MM:SS, HH:MM:SS, HH:MM:SS.mmm
 * @param timeString - Time string to parse
 * @returns Time in seconds
 */
export function parseTimeString(timeString: string): number {
  const trimmed = timeString.trim()

  // Check for milliseconds
  const [mainPart, msPart] = trimmed.split('.')
  const ms = msPart ? parseInt(msPart.padEnd(3, '0').slice(0, 3), 10) / 1000 : 0

  const parts = mainPart.split(':').map((p) => parseInt(p, 10))

  if (parts.some(isNaN)) {
    throw new Error(`Invalid time string: ${timeString}`)
  }

  let totalSeconds = 0

  if (parts.length === 1) {
    // Just seconds
    totalSeconds = parts[0]
  } else if (parts.length === 2) {
    // MM:SS
    totalSeconds = parts[0] * 60 + parts[1]
  } else if (parts.length === 3) {
    // HH:MM:SS
    totalSeconds = parts[0] * 3600 + parts[1] * 60 + parts[2]
  } else {
    throw new Error(`Invalid time string format: ${timeString}`)
  }

  return totalSeconds + ms
}
