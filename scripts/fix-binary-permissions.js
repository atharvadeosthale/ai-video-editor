#!/usr/bin/env node

/**
 * Fix binary permissions for FFmpeg and FFprobe after install.
 * These binaries need execute permissions to work properly.
 */

const fs = require('fs')
const path = require('path')

// Skip on Windows - permissions work differently
if (process.platform === 'win32') {
  console.log('[fix-binary-permissions] Skipping on Windows')
  process.exit(0)
}

function fixPermissions(moduleName, binaryName) {
  try {
    const modulePath = require.resolve(moduleName)
    const binaryPath = path.join(path.dirname(modulePath), binaryName)

    if (fs.existsSync(binaryPath)) {
      fs.chmodSync(binaryPath, 0o755)
      console.log(`[fix-binary-permissions] Fixed: ${binaryPath}`)
    } else {
      console.log(`[fix-binary-permissions] Binary not found: ${binaryPath}`)
    }
  } catch (err) {
    console.log(`[fix-binary-permissions] Could not resolve ${moduleName}: ${err.message}`)
  }
}

// Fix FFmpeg
try {
  const ffmpegInstaller = require('@ffmpeg-installer/ffmpeg')
  if (ffmpegInstaller.path && fs.existsSync(ffmpegInstaller.path)) {
    fs.chmodSync(ffmpegInstaller.path, 0o755)
    console.log(`[fix-binary-permissions] Fixed FFmpeg: ${ffmpegInstaller.path}`)
  }
} catch (err) {
  console.log(`[fix-binary-permissions] FFmpeg: ${err.message}`)
}

// Fix FFprobe
try {
  const ffprobeInstaller = require('@ffprobe-installer/ffprobe')
  if (ffprobeInstaller.path && fs.existsSync(ffprobeInstaller.path)) {
    fs.chmodSync(ffprobeInstaller.path, 0o755)
    console.log(`[fix-binary-permissions] Fixed FFprobe: ${ffprobeInstaller.path}`)
  }
} catch (err) {
  console.log(`[fix-binary-permissions] FFprobe: ${err.message}`)
}

console.log('[fix-binary-permissions] Done')
