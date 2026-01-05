import { app } from 'electron'
import { join } from 'path'
import { existsSync, mkdirSync, readFileSync } from 'fs'
import { v4 as uuidv4 } from 'uuid'
import {
  TranscriptSegment,
  TranscriptWord,
  WhisperModelSize,
  FILLER_WORDS
} from '@shared/types'

/**
 * Read a WAV file and return audio data as Float32Array
 * WAV files are expected to be 16kHz mono (as produced by FFmpeg)
 */
function readWavFile(filePath: string): Float32Array {
  const buffer = readFileSync(filePath)

  // Parse WAV header
  // WAV format: RIFF header (12 bytes) + fmt chunk + data chunk
  const dataView = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)

  // Verify RIFF header
  const riff = String.fromCharCode(buffer[0], buffer[1], buffer[2], buffer[3])
  if (riff !== 'RIFF') {
    throw new Error('Invalid WAV file: missing RIFF header')
  }

  const wave = String.fromCharCode(buffer[8], buffer[9], buffer[10], buffer[11])
  if (wave !== 'WAVE') {
    throw new Error('Invalid WAV file: missing WAVE format')
  }

  // Find fmt chunk
  let offset = 12
  let numChannels = 1
  let sampleRate = 16000
  let bitsPerSample = 16

  while (offset < buffer.length - 8) {
    const chunkId = String.fromCharCode(
      buffer[offset],
      buffer[offset + 1],
      buffer[offset + 2],
      buffer[offset + 3]
    )
    const chunkSize = dataView.getUint32(offset + 4, true)

    if (chunkId === 'fmt ') {
      // Audio format (1 = PCM)
      const audioFormat = dataView.getUint16(offset + 8, true)
      if (audioFormat !== 1) {
        throw new Error(`Unsupported audio format: ${audioFormat} (expected PCM)`)
      }
      numChannels = dataView.getUint16(offset + 10, true)
      sampleRate = dataView.getUint32(offset + 12, true)
      bitsPerSample = dataView.getUint16(offset + 22, true)
    } else if (chunkId === 'data') {
      // Found data chunk
      const dataStart = offset + 8
      const dataLength = chunkSize

      // Convert PCM data to Float32Array
      const bytesPerSample = bitsPerSample / 8
      const numSamples = dataLength / bytesPerSample / numChannels

      const audioData = new Float32Array(numSamples)

      for (let i = 0; i < numSamples; i++) {
        let sample = 0

        // Read sample (handle mono/stereo, 16/32 bit)
        if (bitsPerSample === 16) {
          // Average channels if stereo
          for (let ch = 0; ch < numChannels; ch++) {
            const sampleOffset = dataStart + (i * numChannels + ch) * 2
            sample += dataView.getInt16(sampleOffset, true)
          }
          sample /= numChannels
          // Normalize to [-1, 1]
          audioData[i] = sample / 32768
        } else if (bitsPerSample === 32) {
          for (let ch = 0; ch < numChannels; ch++) {
            const sampleOffset = dataStart + (i * numChannels + ch) * 4
            sample += dataView.getInt32(sampleOffset, true)
          }
          sample /= numChannels
          audioData[i] = sample / 2147483648
        } else {
          throw new Error(`Unsupported bits per sample: ${bitsPerSample}`)
        }
      }

      console.log(
        `[Whisper] Loaded audio: ${numSamples} samples, ${sampleRate}Hz, ${numChannels} channel(s), ${bitsPerSample} bit`
      )

      return audioData
    }

    offset += 8 + chunkSize
    // Chunks are word-aligned
    if (chunkSize % 2 !== 0) {
      offset += 1
    }
  }

  throw new Error('Invalid WAV file: no data chunk found')
}

export interface WhisperProgress {
  percent: number
  stage?: 'loading_model' | 'transcribing'
  currentTime?: number
  totalTime?: number
}

export interface WhisperOptions {
  model: WhisperModelSize
  language?: string
  wordTimestamps: boolean
}

// Map our model sizes to Hugging Face model names
// Using Xenova models which are optimized for Transformers.js and support word timestamps
const MODEL_MAP: Record<WhisperModelSize, string> = {
  tiny: 'Xenova/whisper-tiny',
  base: 'Xenova/whisper-base',
  small: 'Xenova/whisper-small',
  medium: 'Xenova/whisper-medium',
  large: 'Xenova/whisper-large-v3'
}

// Model sizes for display (approximate download sizes)
const MODEL_SIZES: Record<WhisperModelSize, string> = {
  tiny: '~40 MB',
  base: '~80 MB',
  small: '~250 MB',
  medium: '~800 MB',
  large: '~1.5 GB'
}

export class WhisperService {
  private modelsDir: string
  private abortController: AbortController | null = null
  private pipeline: unknown = null
  private currentModel: string | null = null

  constructor() {
    // Set models directory in app data
    try {
      this.modelsDir = join(app.getPath('userData'), 'transformers-models')
    } catch {
      // Fallback for when app is not ready
      this.modelsDir = join(process.cwd(), '.transformers-models')
    }

    // Ensure models directory exists
    if (!existsSync(this.modelsDir)) {
      mkdirSync(this.modelsDir, { recursive: true })
    }

    // Set environment variable for Transformers.js cache
    process.env.HF_HOME = this.modelsDir
    process.env.TRANSFORMERS_CACHE = this.modelsDir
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
      downloaded: false // Transformers.js handles caching automatically
    }))
  }

  /**
   * Download a Whisper model (pre-load it)
   */
  async downloadModel(
    model: WhisperModelSize,
    onProgress: (percent: number) => void
  ): Promise<void> {
    const modelId = MODEL_MAP[model]

    console.log(`[Whisper] Pre-loading model: ${modelId}`)
    onProgress(0)

    try {
      const { pipeline, env } = await import('@huggingface/transformers')

      // Configure environment
      env.cacheDir = this.modelsDir
      env.allowLocalModels = true

      // Load the model (this downloads it if not cached)
      await pipeline('automatic-speech-recognition', modelId, {
        progress_callback: (progress: { progress?: number; status?: string }) => {
          if (progress.progress !== undefined) {
            onProgress(Math.round(progress.progress))
          }
        }
      })

      onProgress(100)
      console.log(`[Whisper] Model ${modelId} loaded successfully`)
    } catch (error) {
      console.error(`[Whisper] Error loading model:`, error)
      throw error
    }
  }

  /**
   * Transcribe audio file with word-level timestamps using Transformers.js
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

    // Create abort controller for cancellation
    this.abortController = new AbortController()

    const modelId = MODEL_MAP[options.model]

    console.log(`[Whisper] Starting transcription with model: ${modelId}`)
    console.log(`[Whisper] Audio file: ${audioPath}`)
    console.log(`[Whisper] Word timestamps: ${options.wordTimestamps}`)

    try {
      const { pipeline, env } = await import('@huggingface/transformers')

      // Configure environment
      env.cacheDir = this.modelsDir
      env.allowLocalModels = true

      // Report model loading progress
      onProgress({ percent: 0, stage: 'loading_model' })

      // Load or reuse the pipeline
      if (!this.pipeline || this.currentModel !== modelId) {
        console.log(`[Whisper] Loading model: ${modelId}`)

        this.pipeline = await pipeline('automatic-speech-recognition', modelId, {
          progress_callback: (progress: { progress?: number; status?: string }) => {
            if (progress.progress !== undefined) {
              // Scale model loading to 0-30%
              onProgress({
                percent: Math.round(progress.progress * 0.3),
                stage: 'loading_model'
              })
            }
          }
        })
        this.currentModel = modelId
        console.log(`[Whisper] Model loaded successfully`)
      } else {
        console.log(`[Whisper] Reusing cached pipeline for: ${modelId}`)
        onProgress({ percent: 30, stage: 'loading_model' })
      }

      // Check for cancellation
      if (this.abortController.signal.aborted) {
        throw new Error('Transcription cancelled')
      }

      onProgress({ percent: 35, stage: 'transcribing' })

      // Run transcription
      console.log(`[Whisper] Starting transcription...`)

      // Load audio data from WAV file (required for Node.js since AudioContext is not available)
      console.log(`[Whisper] Loading audio file: ${audioPath}`)
      const audioData = readWavFile(audioPath)

      const transcriber = this.pipeline as (
        audio: Float32Array,
        options?: Record<string, unknown>
      ) => Promise<TranscriberOutput>

      interface TranscriberChunk {
        text: string
        timestamp: [number, number]
      }

      interface TranscriberOutput {
        text: string
        chunks?: TranscriberChunk[]
      }

      // Build transcription options
      // Xenova models are multilingual and support language/task parameters
      const transcribeOptions: Record<string, unknown> = {
        return_timestamps: options.wordTimestamps ? 'word' : true,
        chunk_length_s: 30,
        stride_length_s: 5,
        language: options.language || 'english',
        task: 'transcribe'
      }

      // Pass audio data directly to the pipeline
      const result: TranscriberOutput = await transcriber(audioData, transcribeOptions)

      // Check for cancellation
      if (this.abortController.signal.aborted) {
        throw new Error('Transcription cancelled')
      }

      onProgress({ percent: 90, stage: 'transcribing' })

      console.log(`[Whisper] Transcription complete`)

      // Parse the result into segments
      const segments = this.parseTransformersResult(result)

      // Mark filler words
      const markedSegments = this.markFillerWords(segments)

      onProgress({ percent: 100, stage: 'transcribing' })

      return markedSegments
    } catch (error) {
      if (this.abortController?.signal.aborted) {
        throw new Error('Transcription cancelled')
      }
      console.error('[Whisper] Transcription error:', error)
      throw error
    } finally {
      this.abortController = null
    }
  }

  /**
   * Parse Transformers.js result into our TranscriptSegment format
   */
  private parseTransformersResult(result: {
    text: string
    chunks?: Array<{ text: string; timestamp: [number, number] }>
  }): TranscriptSegment[] {
    if (!result.chunks || result.chunks.length === 0) {
      // No timestamps, return single segment
      return [
        {
          id: this.generateSegmentId(),
          start: 0,
          end: 0,
          text: result.text.trim(),
          words: []
        }
      ]
    }

    // Group chunks into segments (sentences)
    const segments: TranscriptSegment[] = []
    let currentWords: TranscriptWord[] = []

    for (const chunk of result.chunks) {
      const word = chunk.text.trim()
      if (!word) continue

      const [start, end] = chunk.timestamp

      currentWords.push({
        word,
        start: start ?? 0,
        end: end ?? start ?? 0,
        confidence: 1.0,
        isFiller: false
      })

      // Check if this word ends a sentence
      const endsWithPunctuation = /[.!?]$/.test(word)

      if (endsWithPunctuation || currentWords.length >= 20) {
        if (currentWords.length > 0) {
          segments.push({
            id: this.generateSegmentId(),
            start: currentWords[0].start,
            end: currentWords[currentWords.length - 1].end,
            text: currentWords.map((w) => w.word).join(' '),
            words: [...currentWords]
          })
          currentWords = []
        }
      }
    }

    // Don't forget remaining words
    if (currentWords.length > 0) {
      segments.push({
        id: this.generateSegmentId(),
        start: currentWords[0].start,
        end: currentWords[currentWords.length - 1].end,
        text: currentWords.map((w) => w.word).join(' '),
        words: [...currentWords]
      })
    }

    return segments
  }

  /**
   * Cancel current transcription
   */
  cancel(): void {
    console.log('[Whisper] Cancel requested')

    if (this.abortController) {
      this.abortController.abort()
      this.abortController = null
      console.log('[Whisper] Abort controller signaled')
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

        // Check multi-word fillers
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
   * Clean up resources
   */
  cleanup(): void {
    this.pipeline = null
    this.currentModel = null
  }
}

// Export singleton instance
export const whisperService = new WhisperService()
