import { useState, useCallback } from 'react'
import { CheckCheck, XCircle, Trash2, AlertTriangle, X } from 'lucide-react'
import { useCutsStore } from '@renderer/stores/cuts.store'

interface BatchActionsProps {
  pendingCount: number
  acceptedCount: number
  rejectedCount: number
  totalTimeSaved: number
  compact?: boolean
}

// Format duration for display
function formatDuration(seconds: number): string {
  if (seconds < 1) {
    return `${Math.round(seconds * 1000)}ms`
  }
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`
  }
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  if (mins < 60) {
    return `${mins}m ${secs}s`
  }
  const hours = Math.floor(mins / 60)
  const remainingMins = mins % 60
  return `${hours}h ${remainingMins}m`
}

interface ConfirmDialogProps {
  isOpen: boolean
  title: string
  message: string
  confirmLabel: string
  confirmVariant: 'danger' | 'success' | 'warning'
  onConfirm: () => void
  onCancel: () => void
}

function ConfirmDialog({
  isOpen,
  title,
  message,
  confirmLabel,
  confirmVariant,
  onConfirm,
  onCancel
}: ConfirmDialogProps) {
  if (!isOpen) return null

  const variantStyles = {
    danger: {
      icon: 'bg-red-500/15 text-red-400',
      button: 'bg-red-500/20 hover:bg-red-500/30 text-red-400 border-red-500/30'
    },
    success: {
      icon: 'bg-emerald-500/15 text-emerald-400',
      button: 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border-emerald-500/30'
    },
    warning: {
      icon: 'bg-amber-500/15 text-amber-400',
      button: 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-400 border-amber-500/30'
    }
  }

  const style = variantStyles[confirmVariant]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
        onClick={onCancel}
      />

      {/* Dialog */}
      <div
        className="
          relative w-full max-w-sm mx-4 p-5 rounded-2xl
          bg-[--color-surface] border border-[--color-border]
          shadow-2xl shadow-black/50
        "
        style={{
          animation: 'dialogEnter 0.2s ease-out'
        }}
      >
        {/* Close button */}
        <button
          onClick={onCancel}
          className="
            absolute top-3 right-3 p-1.5 rounded-lg
            text-[--color-text-muted] hover:text-[--color-text-primary]
            hover:bg-white/5 transition-colors
          "
        >
          <X className="w-4 h-4" />
        </button>

        {/* Icon */}
        <div className={`w-12 h-12 rounded-xl ${style.icon} flex items-center justify-center mb-4`}>
          <AlertTriangle className="w-6 h-6" />
        </div>

        {/* Title */}
        <h3 className="text-base font-semibold text-[--color-text-primary] mb-2">
          {title}
        </h3>

        {/* Message */}
        <p className="text-sm text-[--color-text-secondary] mb-5 leading-relaxed">
          {message}
        </p>

        {/* Actions */}
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className="
              flex-1 px-4 py-2.5 rounded-xl
              bg-[--color-surface-elevated] border border-[--color-border]
              text-sm font-medium text-[--color-text-secondary]
              hover:text-[--color-text-primary] hover:bg-[--color-surface-elevated]/80
              transition-all duration-150
            "
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`
              flex-1 px-4 py-2.5 rounded-xl border
              text-sm font-medium
              transition-all duration-150
              ${style.button}
            `}
          >
            {confirmLabel}
          </button>
        </div>
      </div>

      <style>{`
        @keyframes dialogEnter {
          from {
            opacity: 0;
            transform: scale(0.95) translateY(10px);
          }
          to {
            opacity: 1;
            transform: scale(1) translateY(0);
          }
        }
      `}</style>
    </div>
  )
}

export function BatchActions({
  pendingCount,
  acceptedCount,
  rejectedCount,
  totalTimeSaved,
  compact = false
}: BatchActionsProps) {
  const { acceptAllPending, rejectAllPending, cuts, removeCut } = useCutsStore()

  const [confirmDialog, setConfirmDialog] = useState<{
    type: 'acceptAll' | 'rejectAll' | 'clearRejected' | null
  }>({ type: null })

  const handleAcceptAll = useCallback(() => {
    setConfirmDialog({ type: 'acceptAll' })
  }, [])

  const handleRejectAll = useCallback(() => {
    setConfirmDialog({ type: 'rejectAll' })
  }, [])

  const handleClearRejected = useCallback(() => {
    setConfirmDialog({ type: 'clearRejected' })
  }, [])

  const handleConfirm = useCallback(() => {
    switch (confirmDialog.type) {
      case 'acceptAll':
        acceptAllPending()
        break
      case 'rejectAll':
        rejectAllPending()
        break
      case 'clearRejected':
        // Remove all rejected cuts
        cuts.filter((c) => c.status === 'rejected').forEach((c) => removeCut(c.id))
        break
    }
    setConfirmDialog({ type: null })
  }, [confirmDialog.type, acceptAllPending, rejectAllPending, cuts, removeCut])

  const handleCancel = useCallback(() => {
    setConfirmDialog({ type: null })
  }, [])

  const dialogConfig = {
    acceptAll: {
      title: 'Accept All Pending Cuts',
      message: `This will accept ${pendingCount} pending cut${pendingCount !== 1 ? 's' : ''}, removing ${formatDuration(totalTimeSaved)} from your video. This can be undone individually.`,
      confirmLabel: 'Accept All',
      confirmVariant: 'success' as const
    },
    rejectAll: {
      title: 'Reject All Pending Cuts',
      message: `This will reject ${pendingCount} pending cut${pendingCount !== 1 ? 's' : ''}. These cuts will be kept for reference but won't affect your video.`,
      confirmLabel: 'Reject All',
      confirmVariant: 'warning' as const
    },
    clearRejected: {
      title: 'Clear Rejected Cuts',
      message: `This will permanently remove ${rejectedCount} rejected cut${rejectedCount !== 1 ? 's' : ''}. This action cannot be undone.`,
      confirmLabel: 'Clear All',
      confirmVariant: 'danger' as const
    }
  }

  if (compact) {
    return (
      <>
        <div className="flex items-center gap-2">
          {/* Accept All */}
          <button
            onClick={handleAcceptAll}
            disabled={pendingCount === 0}
            className={`
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              text-[10px] font-medium transition-all duration-150
              ${
                pendingCount > 0
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25'
                  : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-[--color-border] opacity-50 cursor-not-allowed'
              }
            `}
          >
            <CheckCheck className="w-3 h-3" />
            <span>Accept ({pendingCount})</span>
          </button>

          {/* Reject All */}
          <button
            onClick={handleRejectAll}
            disabled={pendingCount === 0}
            className={`
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              text-[10px] font-medium transition-all duration-150
              ${
                pendingCount > 0
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25'
                  : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-[--color-border] opacity-50 cursor-not-allowed'
              }
            `}
          >
            <XCircle className="w-3 h-3" />
            <span>Reject ({pendingCount})</span>
          </button>

          {/* Clear Rejected - only show if there are rejected */}
          {rejectedCount > 0 && (
            <button
              onClick={handleClearRejected}
              className="
                flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
                bg-red-500/10 text-red-400 border border-red-500/20
                text-[10px] font-medium
                hover:bg-red-500/20 transition-all duration-150
              "
            >
              <Trash2 className="w-3 h-3" />
              <span>Clear ({rejectedCount})</span>
            </button>
          )}
        </div>

        {/* Confirmation Dialog */}
        {confirmDialog.type && (
          <ConfirmDialog
            isOpen={true}
            {...dialogConfig[confirmDialog.type]}
            onConfirm={handleConfirm}
            onCancel={handleCancel}
          />
        )}
      </>
    )
  }

  return (
    <>
      <div className="space-y-3">
        {/* Primary actions row */}
        <div className="flex gap-2">
          {/* Accept All */}
          <button
            onClick={handleAcceptAll}
            disabled={pendingCount === 0}
            className={`
              flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
              text-sm font-medium transition-all duration-150
              ${
                pendingCount > 0
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 hover:border-emerald-400/50'
                  : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-[--color-border] opacity-50 cursor-not-allowed'
              }
            `}
          >
            <CheckCheck className="w-4 h-4" />
            <span>Accept All</span>
            {pendingCount > 0 && (
              <span
                className="
                  px-1.5 py-0.5 rounded text-[10px] font-semibold
                  bg-emerald-500/20 text-emerald-300
                "
              >
                {pendingCount}
              </span>
            )}
          </button>

          {/* Reject All */}
          <button
            onClick={handleRejectAll}
            disabled={pendingCount === 0}
            className={`
              flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl
              text-sm font-medium transition-all duration-150
              ${
                pendingCount > 0
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30 hover:bg-amber-500/25 hover:border-amber-400/50'
                  : 'bg-[--color-surface-elevated] text-[--color-text-muted] border border-[--color-border] opacity-50 cursor-not-allowed'
              }
            `}
          >
            <XCircle className="w-4 h-4" />
            <span>Reject All</span>
            {pendingCount > 0 && (
              <span
                className="
                  px-1.5 py-0.5 rounded text-[10px] font-semibold
                  bg-amber-500/20 text-amber-300
                "
              >
                {pendingCount}
              </span>
            )}
          </button>
        </div>

        {/* Secondary action - Clear Rejected */}
        {rejectedCount > 0 && (
          <button
            onClick={handleClearRejected}
            className="
              w-full flex items-center justify-center gap-2 px-4 py-2 rounded-xl
              bg-red-500/10 text-red-400 border border-red-500/20
              text-sm font-medium
              hover:bg-red-500/15 hover:border-red-500/30
              transition-all duration-150
            "
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear Rejected</span>
            <span
              className="
                px-1.5 py-0.5 rounded text-[10px] font-semibold
                bg-red-500/20 text-red-300
              "
            >
              {rejectedCount}
            </span>
          </button>
        )}
      </div>

      {/* Confirmation Dialog */}
      {confirmDialog.type && (
        <ConfirmDialog
          isOpen={true}
          {...dialogConfig[confirmDialog.type]}
          onConfirm={handleConfirm}
          onCancel={handleCancel}
        />
      )}
    </>
  )
}

// Floating action bar variant
export function BatchActionsFloating({
  pendingCount,
  acceptedCount,
  rejectedCount,
  totalTimeSaved
}: BatchActionsProps) {
  const { acceptAllPending, rejectAllPending } = useCutsStore()

  if (pendingCount === 0) return null

  return (
    <div
      className="
        fixed bottom-6 left-1/2 -translate-x-1/2 z-40
        flex items-center gap-3 px-4 py-3 rounded-2xl
        bg-[--color-surface]/95 backdrop-blur-xl
        border border-[--color-border]
        shadow-2xl shadow-black/40
      "
      style={{
        animation: 'floatIn 0.3s ease-out'
      }}
    >
      {/* Summary */}
      <div className="pr-3 border-r border-[--color-border-subtle]">
        <div className="text-xs text-[--color-text-muted]">Pending cuts</div>
        <div className="text-lg font-semibold text-[--color-text-primary]">{pendingCount}</div>
      </div>

      {/* Time saved */}
      <div className="pr-3 border-r border-[--color-border-subtle]">
        <div className="text-xs text-[--color-text-muted]">Time to cut</div>
        <div className="text-lg font-semibold text-amber-400">{formatDuration(totalTimeSaved)}</div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2">
        <button
          onClick={acceptAllPending}
          className="
            flex items-center gap-2 px-4 py-2 rounded-xl
            bg-emerald-500/20 text-emerald-400 border border-emerald-500/40
            text-sm font-medium
            hover:bg-emerald-500/30 transition-all duration-150
          "
        >
          <CheckCheck className="w-4 h-4" />
          <span>Accept All</span>
        </button>

        <button
          onClick={rejectAllPending}
          className="
            flex items-center gap-2 px-4 py-2 rounded-xl
            bg-[--color-surface-elevated] text-[--color-text-secondary] border border-[--color-border]
            text-sm font-medium
            hover:text-[--color-text-primary] hover:border-[--color-border-subtle]
            transition-all duration-150
          "
        >
          <XCircle className="w-4 h-4" />
          <span>Reject All</span>
        </button>
      </div>

      <style>{`
        @keyframes floatIn {
          from {
            opacity: 0;
            transform: translateX(-50%) translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateX(-50%) translateY(0);
          }
        }
      `}</style>
    </div>
  )
}
