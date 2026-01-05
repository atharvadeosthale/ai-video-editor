import { useEffect, useState } from 'react'
import { Check, X, Loader2 } from 'lucide-react'
import { ipc } from '@renderer/lib/ipc'

interface ExportProgressProps {
  onComplete: () => void
  onClose: () => void
}

export function ExportProgress({ onComplete, onClose }: ExportProgressProps) {
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<'processing' | 'complete' | 'error'>('processing')
  const [message, setMessage] = useState('Preparing export...')

  useEffect(() => {
    const removeListener = ipc.export.onProgress((data) => {
      setProgress(data.progress)
      setMessage(data.message)
      if (data.status === 'complete') {
        setStatus('complete')
        setTimeout(onComplete, 1500)
      } else if (data.status === 'error') {
        setStatus('error')
      }
    })

    return () => removeListener()
  }, [onComplete])

  return (
    <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="bg-[#1c1c1f] border border-[#2a2a2e] rounded-xl p-6 w-80 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-medium text-[#fafafa]">
            {status === 'complete' ? 'Export Complete' : status === 'error' ? 'Export Failed' : 'Exporting...'}
          </h3>
          {status !== 'processing' && (
            <button
              onClick={onClose}
              className="p-1 rounded hover:bg-white/10 text-[#71717a] hover:text-[#fafafa] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Progress */}
        <div className="space-y-3">
          {status === 'processing' && (
            <>
              <div className="h-2 bg-[#27272a] rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-300"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#71717a]">{message}</span>
                <span className="text-[#a1a1aa] font-mono">{Math.round(progress)}%</span>
              </div>
            </>
          )}

          {status === 'complete' && (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="w-12 h-12 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <Check className="w-6 h-6 text-emerald-400" />
              </div>
              <p className="text-sm text-[#a1a1aa]">Your video has been exported successfully</p>
            </div>
          )}

          {status === 'error' && (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="w-12 h-12 rounded-full bg-red-500/20 flex items-center justify-center">
                <X className="w-6 h-6 text-red-400" />
              </div>
              <p className="text-sm text-[#a1a1aa]">{message}</p>
            </div>
          )}
        </div>

        {/* Cancel button during processing */}
        {status === 'processing' && (
          <button
            onClick={onClose}
            className="mt-4 w-full py-2 text-sm text-[#71717a] hover:text-[#fafafa] transition-colors"
          >
            Cancel
          </button>
        )}
      </div>
    </div>
  )
}
