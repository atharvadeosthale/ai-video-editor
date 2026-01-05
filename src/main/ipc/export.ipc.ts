import { ipcMain, dialog, BrowserWindow } from 'electron'
import * as path from 'path'
import { IPC_CHANNELS, ExportOptions, CutDecision, VideoProject, ExportHighlightsOptions, Highlight } from '@shared/types'
import { exportService } from '../services/export.service'
import { ffmpegService } from '../services/ffmpeg.service'

/**
 * Video export file format filters
 */
const VIDEO_FILTERS = {
  mp4: { name: 'MP4 Video', extensions: ['mp4'] },
  mov: { name: 'QuickTime Movie', extensions: ['mov'] },
  webm: { name: 'WebM Video', extensions: ['webm'] }
}

/**
 * EDL file format filter
 */
const EDL_FILTER = { name: 'Edit Decision List', extensions: ['edl'] }

/**
 * Register all export-related IPC handlers
 */
export function registerExportHandlers(): void {
  // Open save dialog for export
  ipcMain.handle(
    IPC_CHANNELS.EXPORT_SAVE_DIALOG,
    async (
      _event,
      options: { defaultName?: string; filters?: { name: string; extensions: string[] }[] }
    ): Promise<string | null> => {
      const window = BrowserWindow.getFocusedWindow()

      const result = await dialog.showSaveDialog(window!, {
        title: 'Export',
        defaultPath: options.defaultName,
        filters: options.filters || [VIDEO_FILTERS.mp4]
      })

      if (result.canceled || !result.filePath) {
        return null
      }

      return result.filePath
    }
  )

  // Export video with cuts applied
  ipcMain.handle(
    IPC_CHANNELS.EXPORT_VIDEO,
    async (
      _event,
      options: ExportOptions & {
        inputPath: string
        cuts: CutDecision[]
      }
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const { inputPath, outputPath, cuts, videoFormat, quality } = options

        // Send initial progress
        exportService.sendProgress(0, 'Preparing export...', 'processing')

        // Validate input
        if (!inputPath) {
          throw new Error('No input video specified')
        }

        if (!outputPath) {
          throw new Error('No output path specified')
        }

        // Filter to only accepted cuts
        const acceptedCuts = cuts.filter((cut) => cut.status === 'accepted')

        // Export with progress updates
        await exportService.exportVideo(
          inputPath,
          outputPath,
          acceptedCuts,
          { videoFormat, quality },
          (percent) => {
            const message =
              percent < 50
                ? 'Processing segments...'
                : percent < 90
                  ? 'Encoding video...'
                  : 'Finalizing...'
            exportService.sendProgress(percent, message, 'processing')
          }
        )

        // Send completion
        exportService.sendProgress(100, 'Export complete!', 'complete')

        return { success: true }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Export failed'
        exportService.sendProgress(0, errorMessage, 'error')
        return { success: false, error: errorMessage }
      }
    }
  )

  // Export EDL file
  ipcMain.handle(
    IPC_CHANNELS.EXPORT_EDL,
    async (
      _event,
      options: ExportOptions & {
        project: VideoProject
      }
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const { outputPath, project } = options

        // Send initial progress
        exportService.sendProgress(0, 'Generating EDL...', 'processing')

        // Validate input
        if (!project) {
          throw new Error('No project data provided')
        }

        if (!outputPath) {
          throw new Error('No output path specified')
        }

        // Generate EDL content
        exportService.sendProgress(50, 'Writing EDL file...', 'processing')
        const edlContent = exportService.generateEDL(project)

        // Save EDL file
        await exportService.saveEDL(outputPath, edlContent)

        // Send completion
        exportService.sendProgress(100, 'EDL export complete!', 'complete')

        return { success: true }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'EDL export failed'
        exportService.sendProgress(0, errorMessage, 'error')
        return { success: false, error: errorMessage }
      }
    }
  )

  // Export highlights only (keeping only highlight segments)
  ipcMain.handle(
    IPC_CHANNELS.EXPORT_HIGHLIGHTS,
    async (
      _event,
      options: ExportHighlightsOptions
    ): Promise<{ success: boolean; error?: string }> => {
      try {
        const { inputPath, outputPath, highlights, videoFormat, quality } = options

        // Send initial progress
        exportService.sendProgress(0, 'Preparing highlights export...', 'processing')

        // Validate input
        if (!inputPath) {
          throw new Error('No input video specified')
        }

        if (!outputPath) {
          throw new Error('No output path specified')
        }

        if (!highlights || highlights.length === 0) {
          throw new Error('No highlights to export')
        }

        // Export with progress updates
        await exportService.exportHighlights(
          inputPath,
          outputPath,
          highlights,
          { videoFormat, quality },
          (percent) => {
            const message =
              percent < 50
                ? 'Processing highlight segments...'
                : percent < 90
                  ? 'Encoding highlights...'
                  : 'Finalizing...'
            exportService.sendProgress(percent, message, 'processing')
          }
        )

        // Send completion
        exportService.sendProgress(100, 'Highlights export complete!', 'complete')

        return { success: true }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Highlights export failed'
        exportService.sendProgress(0, errorMessage, 'error')
        return { success: false, error: errorMessage }
      }
    }
  )

  console.log('[IPC] Export handlers registered')
}

/**
 * Get video filter for specific format
 * @param format - Video format (mp4, mov, webm)
 * @returns Filter object for dialog
 */
export function getVideoFilter(format: 'mp4' | 'mov' | 'webm'): { name: string; extensions: string[] } {
  return VIDEO_FILTERS[format]
}

/**
 * Get EDL filter for dialog
 * @returns Filter object for dialog
 */
export function getEDLFilter(): { name: string; extensions: string[] } {
  return EDL_FILTER
}
