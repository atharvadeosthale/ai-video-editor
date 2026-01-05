import ffmpegInstaller from '@ffmpeg-installer/ffmpeg'
import ffprobeInstaller from '@ffprobe-installer/ffprobe'

/**
 * Get the path to the FFmpeg binary.
 * Handles asar unpacking for production builds.
 */
export function getFFmpegPath(): string {
  const basePath = ffmpegInstaller.path

  if (process.env.NODE_ENV === 'development') {
    return basePath
  }

  // In production, binaries are unpacked from asar
  return basePath.replace('app.asar', 'app.asar.unpacked')
}

/**
 * Get the path to the FFprobe binary.
 * Handles asar unpacking for production builds.
 */
export function getFFprobePath(): string {
  const basePath = ffprobeInstaller.path

  if (process.env.NODE_ENV === 'development') {
    return basePath
  }

  // In production, binaries are unpacked from asar
  return basePath.replace('app.asar', 'app.asar.unpacked')
}
