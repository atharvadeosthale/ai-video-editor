import { app } from 'electron'
import { spawn, ChildProcess } from 'child_process'
import { join, dirname } from 'path'
import {
  existsSync,
  mkdirSync,
  readdirSync,
  unlinkSync,
  statSync,
  createWriteStream,
  copyFileSync
} from 'fs'
import { v4 as uuidv4 } from 'uuid'
import { https } from 'follow-redirects'
import {
  TranscriptSegment,
  TranscriptWord,
  WhisperModelSize,
  FILLER_WORDS
} from '@shared/types'

export interface WhisperProgress {
  percent: number
  currentTime?: number
  totalTime?: number
}

export interface WhisperOptions {
  model: WhisperModelSize
  language?: string
  wordTimestamps: boolean
}

// nodejs-whisper returns this format with word_timestamps enabled
interface NodejsWhisperResult {
  start: string // Format: "00:00:14.310"
  end: string // Format: "00:00:16.480"
  speech: string
}

// Model sizes for display (approximate download sizes)
const MODEL_SIZES: Record<WhisperModelSize, string> = {
  tiny: '75 MB',
  base: '142 MB',
  small: '466 MB',
  medium: '1.5 GB',
  large: '2.9 GB'
}

// Model file patterns for detection
const MODEL_FILE_PATTERNS: Record<WhisperModelSize, string[]> = {
  tiny: ['ggml-tiny.bin', 'ggml-tiny.en.bin'],
  base: ['ggml-base.bin', 'ggml-base.en.bin'],
  small: ['ggml-small.bin', 'ggml-small.en.bin'],
  medium: ['ggml-medium.bin', 'ggml-medium.en.bin'],
  large: ['ggml-large.bin', 'ggml-large-v1.bin', 'ggml-large-v2.bin', 'ggml-large-v3.bin']
}

// Direct download URLs from Hugging Face (whisper.cpp GGML models)
const MODEL_DOWNLOAD_URLS: Record<string, string> = {
  'tiny': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.bin',
  'tiny.en': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-tiny.en.bin',
  'base': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.bin',
  'base.en': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base.en.bin',
  'small': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',
  'small.en': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.en.bin',
  'medium': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.bin',
  'medium.en': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-medium.en.bin',
  'large': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin',
  'large-v1': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v1.bin',
  'large-v2': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v2.bin',
  'large-v3': 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3.bin'
}

export class WhisperService {
  private modelsDir: string
  private currentProcess: ChildProcess | null = null
  private abortController: AbortController | null = null

  constructor() {
    // Set models directory in app data
    // Use a fallback for when app is not ready yet (during testing)
    try {
      this.modelsDir = join(app.getPath('userData'), 'whisper-models')
    } catch {
      // Fallback for when app is not ready
      this.modelsDir = join(process.cwd(), '.whisper-models')
    }

    // Ensure models directory exists
    if (!existsSync(this.modelsDir)) {
      mkdirSync(this.modelsDir, { recursive: true })
    }
  }

  /**
   * Get available models and their download status
   */
  async getModels(): Promise<
    Array<{
      name: WhisperModelSize
      size: string
      downloaded: boolean
    }>
  > {
    const models: WhisperModelSize[] = ['tiny', 'base', 'small', 'medium', 'large']

    return models.map((name) => ({
      name,
      size: MODEL_SIZES[name],
      downloaded: this.isModelDownloaded(name)
    }))
  }

  /**
   * Check if a specific model is downloaded
   */
  private isModelDownloaded(model: WhisperModelSize): boolean {
    const patterns = MODEL_FILE_PATTERNS[model]

    try {
      const files = readdirSync(this.modelsDir)
      return patterns.some((pattern) => files.includes(pattern))
    } catch {
      return false
    }
  }

  /**
   * Get the model name for whisper-node based on the model size
   */
  private getModelName(model: WhisperModelSize, language?: string): string {
    // Use English-specific model if language is English or not specified
    if (!language || language === 'en' || language === 'english') {
      return `${model}.en`
    }
    return model
  }

  /**
   * Download a Whisper model directly from Hugging Face
   */
  async downloadModel(
    model: WhisperModelSize,
    onProgress: (percent: number) => void
  ): Promise<void> {
    const modelName = this.getModelName(model)
    const url = MODEL_DOWNLOAD_URLS[modelName]

    if (!url) {
      throw new Error(`Unknown model: ${modelName}`)
    }

    const fileName = `ggml-${modelName}.bin`
    const outputPath = join(this.modelsDir, fileName)

    console.log(`[Whisper] Downloading model: ${modelName}`)
    console.log(`[Whisper] URL: ${url}`)
    console.log(`[Whisper] Output: ${outputPath}`)

    onProgress(0)

    return new Promise((resolve, reject) => {
      const file = createWriteStream(outputPath)

      https.get(url, (response) => {
        // Handle redirects (follow-redirects handles this automatically)
        if (response.statusCode !== 200) {
          file.close()
          unlinkSync(outputPath)
          reject(new Error(`Failed to download: HTTP ${response.statusCode}`))
          return
        }

        const totalSize = parseInt(response.headers['content-length'] || '0', 10)
        let downloadedSize = 0

        response.on('data', (chunk: Buffer) => {
          downloadedSize += chunk.length
          if (totalSize > 0) {
            const percent = Math.round((downloadedSize / totalSize) * 100)
            onProgress(percent)
          }
        })

        response.pipe(file)

        file.on('finish', () => {
          file.close()
          console.log(`[Whisper] Model ${modelName} downloaded successfully`)
          onProgress(100)
          resolve()
        })

        file.on('error', (err) => {
          file.close()
          if (existsSync(outputPath)) {
            unlinkSync(outputPath)
          }
          reject(new Error(`Failed to write file: ${err.message}`))
        })
      }).on('error', (err) => {
        if (existsSync(outputPath)) {
          unlinkSync(outputPath)
        }
        reject(new Error(`Failed to download: ${err.message}`))
      })
    })
  }

  /**
   * Transcribe audio file with word-level timestamps using nodejs-whisper
   */
  async transcribe(
    audioPath: string,
    options: WhisperOptions,
    onProgress: (progress: WhisperProgress) => void
  ): Promise<TranscriptSegment[]> {
    // Validate audio file exists
    if (!existsSync(audioPath)) {
      throw new Error(`Audio file not found: ${audioPath}`)
    }

    // Check file is a WAV file (nodejs-whisper works best with WAV)
    if (!audioPath.toLowerCase().endsWith('.wav')) {
      throw new Error('Audio file must be in WAV format. Use FFmpeg to convert first.')
    }

    // Create abort controller for cancellation
    this.abortController = new AbortController()

    try {
      const modelName = this.getModelName(options.model, options.language)

      console.log(`[Whisper] Starting transcription with model: ${modelName}`)
      console.log(`[Whisper] Audio file: ${audioPath}`)
      console.log(`[Whisper] Word timestamps: ${options.wordTimestamps}`)
      console.log(`[Whisper] Models directory: ${this.modelsDir}`)

      // Initial progress
      onProgress({ percent: 0 })

      // Pre-download the model if not already present (avoids nodejs-whisper auto-download issues in Electron)
      const modelFileName = `ggml-${modelName}.bin`
      const ourModelPath = join(this.modelsDir, modelFileName)

      if (!this.isModelDownloaded(options.model)) {
        console.log(`[Whisper] Model ${modelName} not found, downloading...`)
        await this.downloadModel(options.model, (percent) => {
          // Scale download progress to 0-20%
          onProgress({ percent: Math.round(percent * 0.2) })
        })
        console.log(`[Whisper] Model ${modelName} downloaded successfully`)
      }

      // nodejs-whisper expects models in its own cpp/whisper.cpp/models directory
      // We need to copy our model there to avoid the auto-download which fails in Electron
      const nodeWhisperModelsDir = join(
        dirname(require.resolve('nodejs-whisper/package.json')),
        'cpp',
        'whisper.cpp',
        'models'
      )

      // Ensure the nodejs-whisper models directory exists
      if (!existsSync(nodeWhisperModelsDir)) {
        mkdirSync(nodeWhisperModelsDir, { recursive: true })
      }

      const targetModelPath = join(nodeWhisperModelsDir, modelFileName)

      // Copy the model if it doesn't exist in nodejs-whisper's directory
      if (!existsSync(targetModelPath) && existsSync(ourModelPath)) {
        console.log(`[Whisper] Copying model to nodejs-whisper directory: ${targetModelPath}`)
        copyFileSync(ourModelPath, targetModelPath)
      }

      // Dynamic import of nodejs-whisper
      const { nodewhisper } = await import('nodejs-whisper')

      // Start a progress simulation since nodejs-whisper doesn't provide real-time progress
      const progressInterval = this.startProgressSimulation(audioPath, onProgress)

      try {
        // Check for cancellation before starting
        if (this.abortController.signal.aborted) {
          throw new Error('Transcription cancelled')
        }

        console.log(`[Whisper] Using model file: ${targetModelPath}`)

        // Call nodejs-whisper WITHOUT autoDownloadModelName to avoid the Electron issue
        const result = await nodewhisper(audioPath, {
          modelName: modelName,
          // Do NOT set autoDownloadModelName - it uses shelljs.exec which fails in Electron
          removeWavFileAfterTranscription: false, // We handle cleanup ourselves
          withCuda: false, // CPU mode for broader compatibility
          whisperOptions: {
            outputInText: false,
            outputInVtt: false,
            outputInSrt: false,
            outputInCsv: false,
            outputInJson: true, // We need JSON for parsing
            outputInJsonFull: true, // Full JSON includes word timestamps
            outputInLrc: false,
            translateToEnglish: false,
            language: options.language || 'auto',
            wordTimestamps: options.wordTimestamps
          }
        })

        // Clear progress simulation
        clearInterval(progressInterval)
        onProgress({ percent: 100 })

        console.log(`[Whisper] Transcription complete.`)

        // Parse the result - nodejs-whisper returns various formats based on options
        const segments = this.parseNodejsWhisperResult(result)

        // Mark filler words
        return this.markFillerWords(segments)
      } finally {
        clearInterval(progressInterval)
      }
    } catch (error) {
      if (this.abortController?.signal.aborted) {
        throw new Error('Transcription cancelled')
      }
      console.error('[Whisper] Transcription error:', error)
      throw error
    } finally {
      this.abortController = null
      this.currentProcess = null
    }
  }

  /**
   * Parse the result from nodejs-whisper into our TranscriptSegment format
   * nodejs-whisper can return different formats based on configuration
   */
  private parseNodejsWhisperResult(result: unknown): TranscriptSegment[] {
    // Handle different result formats from nodejs-whisper
    if (!result) {
      console.log('[Whisper] Empty result from nodejs-whisper')
      return []
    }

    // If result is an array of word-level items
    if (Array.isArray(result)) {
      console.log(`[Whisper] Parsing array result with ${result.length} items`)
      return this.convertToSegments(result as NodejsWhisperResult[])
    }

    // If result is an object with transcription property
    if (typeof result === 'object' && result !== null) {
      const resultObj = result as Record<string, unknown>

      // Check for common property names
      if ('transcription' in resultObj && Array.isArray(resultObj.transcription)) {
        console.log(`[Whisper] Parsing transcription array with ${resultObj.transcription.length} items`)
        return this.convertToSegments(resultObj.transcription as NodejsWhisperResult[])
      }

      if ('segments' in resultObj && Array.isArray(resultObj.segments)) {
        console.log(`[Whisper] Parsing segments array with ${resultObj.segments.length} items`)
        return this.parseSegmentsFormat(resultObj.segments)
      }

      if ('text' in resultObj && typeof resultObj.text === 'string') {
        // Just plain text, create a single segment
        console.log('[Whisper] Parsing plain text result')
        return [
          {
            id: this.generateSegmentId(),
            start: 0,
            end: 0,
            text: resultObj.text,
            words: []
          }
        ]
      }
    }

    // If result is a string (plain text transcription)
    if (typeof result === 'string') {
      console.log('[Whisper] Parsing string result')
      return [
        {
          id: this.generateSegmentId(),
          start: 0,
          end: 0,
          text: result,
          words: []
        }
      ]
    }

    console.warn('[Whisper] Unknown result format:', typeof result)
    return []
  }

  /**
   * Parse segments format (from outputInJsonFull)
   */
  private parseSegmentsFormat(segments: unknown[]): TranscriptSegment[] {
    return segments.map((seg) => {
      const segment = seg as Record<string, unknown>

      // Parse words if available
      const words: TranscriptWord[] = []
      if (Array.isArray(segment.words)) {
        for (const w of segment.words) {
          const word = w as Record<string, unknown>
          words.push({
            word: String(word.word || word.text || '').trim(),
            start: this.parseTimeValue(word.start),
            end: this.parseTimeValue(word.end),
            confidence: typeof word.confidence === 'number' ? word.confidence : 1.0,
            isFiller: false
          })
        }
      }

      const text = String(segment.text || '')

      return {
        id: this.generateSegmentId(),
        start: this.parseTimeValue(segment.start),
        end: this.parseTimeValue(segment.end),
        text: text.trim(),
        words
      }
    })
  }

  /**
   * Parse time value from various formats (seconds number or timestamp string)
   */
  private parseTimeValue(value: unknown): number {
    if (typeof value === 'number') {
      return value
    }
    if (typeof value === 'string') {
      return this.parseTimestamp(value)
    }
    return 0
  }

  /**
   * Start a progress simulation for better UX
   * Since whisper-node doesn't provide real-time progress, we simulate it based on file size
   */
  private startProgressSimulation(
    audioPath: string,
    onProgress: (progress: WhisperProgress) => void
  ): NodeJS.Timeout {
    let currentPercent = 0

    // Get audio file size to estimate duration
    const stats = statSync(audioPath)
    const fileSizeMB = stats.size / (1024 * 1024)

    // Estimate processing time based on file size (rough estimate: ~10 seconds per MB)
    const estimatedSeconds = Math.max(5, fileSizeMB * 10)

    // Update progress every 500ms
    const incrementPerUpdate = 90 / ((estimatedSeconds * 1000) / 500)

    return setInterval(() => {
      if (currentPercent < 90) {
        currentPercent = Math.min(90, currentPercent + incrementPerUpdate)
        onProgress({
          percent: Math.round(currentPercent)
        })
      }
    }, 500)
  }

  /**
   * Convert nodejs-whisper word-level output to our TranscriptSegment format
   */
  private convertToSegments(transcript: NodejsWhisperResult[]): TranscriptSegment[] {
    if (!transcript || transcript.length === 0) {
      return []
    }

    // Group words into segments (sentences/phrases)
    // nodejs-whisper returns individual words with timestamps when word_timestamps is enabled
    const segments: TranscriptSegment[] = []
    let wordBuffer: TranscriptWord[] = []

    for (const item of transcript) {
      const startSeconds = this.parseTimestamp(item.start)
      const endSeconds = this.parseTimestamp(item.end)
      const word = item.speech.trim()

      if (!word) continue

      const transcriptWord: TranscriptWord = {
        word,
        start: startSeconds,
        end: endSeconds,
        confidence: 1.0, // whisper-node doesn't provide confidence
        isFiller: false
      }

      wordBuffer.push(transcriptWord)

      // Check if this word ends a sentence (punctuation at the end)
      const endsWithPunctuation = /[.!?]$/.test(word)

      // Create a new segment when we hit punctuation or have accumulated enough words
      if (endsWithPunctuation || wordBuffer.length >= 20) {
        const segmentStart = wordBuffer[0].start
        const segmentEnd = wordBuffer[wordBuffer.length - 1].end
        const segmentText = wordBuffer.map((w) => w.word).join(' ')

        segments.push({
          id: this.generateSegmentId(),
          start: segmentStart,
          end: segmentEnd,
          text: segmentText,
          words: [...wordBuffer]
        })

        wordBuffer = []
      }
    }

    // Don't forget remaining words
    if (wordBuffer.length > 0) {
      const segmentStart = wordBuffer[0].start
      const segmentEnd = wordBuffer[wordBuffer.length - 1].end
      const segmentText = wordBuffer.map((w) => w.word).join(' ')

      segments.push({
        id: this.generateSegmentId(),
        start: segmentStart,
        end: segmentEnd,
        text: segmentText,
        words: [...wordBuffer]
      })
    }

    return segments
  }

  /**
   * Parse timestamp string to seconds
   * Format: "00:00:14.310" -> 14.31
   */
  private parseTimestamp(timestamp: string): number {
    if (!timestamp) return 0

    // Handle different timestamp formats
    const parts = timestamp.split(':')

    if (parts.length === 3) {
      // HH:MM:SS.mmm format
      const hours = parseFloat(parts[0]) || 0
      const minutes = parseFloat(parts[1]) || 0
      const seconds = parseFloat(parts[2]) || 0
      return hours * 3600 + minutes * 60 + seconds
    } else if (parts.length === 2) {
      // MM:SS.mmm format
      const minutes = parseFloat(parts[0]) || 0
      const seconds = parseFloat(parts[1]) || 0
      return minutes * 60 + seconds
    } else {
      // Just seconds
      return parseFloat(timestamp) || 0
    }
  }

  /**
   * Cancel current transcription
   */
  cancel(): void {
    console.log('[Whisper] Cancel requested')

    // Abort via controller
    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
      console.log('[Whisper] Abort controller signaled')
    }

    // Kill child process if running
    if (this.currentProcess) {
      try {
        this.currentProcess.kill('SIGTERM')
      } catch {
        // Process may have already exited
      }
      this.currentProcess = null
      console.log('[Whisper] Child process killed')
    }
  }

  /**
   * Detect and mark filler words in transcript segments
   */
  private markFillerWords(segments: TranscriptSegment[]): TranscriptSegment[] {
    // Create a set of filler words for faster lookup (lowercase)
    const fillerSet = new Set(FILLER_WORDS.map((w) => w.toLowerCase()))

    return segments.map((segment) => ({
      ...segment,
      words: segment.words.map((word) => {
        // Clean the word for comparison (remove punctuation, lowercase)
        const cleanWord = word.word.toLowerCase().replace(/[.,!?;:'"]/g, '').trim()

        // Check single-word fillers
        const isSingleWordFiller = fillerSet.has(cleanWord)

        // Check multi-word fillers (like "you know", "i mean", "kind of", "sort of")
        // This is handled at the segment level for better accuracy
        const isMultiWordFiller = this.isPartOfMultiWordFiller(word, segment.words)

        return {
          ...word,
          isFiller: isSingleWordFiller || isMultiWordFiller
        }
      })
    }))
  }

  /**
   * Check if a word is part of a multi-word filler phrase
   */
  private isPartOfMultiWordFiller(word: TranscriptWord, allWords: TranscriptWord[]): boolean {
    const multiWordFillers = ['you know', 'i mean', 'kind of', 'sort of']
    const wordIndex = allWords.indexOf(word)

    for (const filler of multiWordFillers) {
      const fillerWords = filler.split(' ')
      const fillerLength = fillerWords.length

      // Check if this word could be the start of a multi-word filler
      for (let startOffset = 0; startOffset < fillerLength; startOffset++) {
        const checkStartIndex = wordIndex - startOffset

        if (checkStartIndex >= 0 && checkStartIndex + fillerLength <= allWords.length) {
          const candidatePhrase = allWords
            .slice(checkStartIndex, checkStartIndex + fillerLength)
            .map((w) => w.word.toLowerCase().replace(/[.,!?;:'"]/g, '').trim())
            .join(' ')

          if (candidatePhrase === filler) {
            return true
          }
        }
      }
    }

    return false
  }

  /**
   * Generate a unique ID for segments
   */
  private generateSegmentId(): string {
    return uuidv4()
  }

  /**
   * Clean up a temporary audio file
   */
  cleanupTempFile(filePath: string): void {
    try {
      if (existsSync(filePath)) {
        unlinkSync(filePath)
        console.log(`[Whisper] Cleaned up temp file: ${filePath}`)
      }
    } catch (error) {
      console.error(`[Whisper] Failed to cleanup temp file: ${filePath}`, error)
    }
  }
}

// Export singleton instance
export const whisperService = new WhisperService()
