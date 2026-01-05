import { useState, useRef, useEffect } from 'react'
import { Film, FolderOpen, Download, Settings, ChevronDown, Clapperboard } from 'lucide-react'
import { useVideoStore } from '@renderer/stores/video.store'
import { ipc } from '@renderer/lib/ipc'
import { SettingsModal } from '@renderer/components/settings'

interface MenuItemProps {
  icon?: React.ReactNode
  label: string
  shortcut?: string
  onClick?: () => void
  disabled?: boolean
}

function MenuItem({ icon, label, shortcut, onClick, disabled }: MenuItemProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`
        w-full flex items-center gap-3 px-3 py-2 text-left text-sm
        transition-colors duration-100
        ${
          disabled
            ? 'text-[--color-text-muted] cursor-not-allowed'
            : 'text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-white/5'
        }
      `}
    >
      {icon && <span className="w-4 h-4 opacity-70">{icon}</span>}
      <span className="flex-1">{label}</span>
      {shortcut && (
        <span className="text-xs text-[--color-text-muted] font-mono tracking-wide">
          {shortcut}
        </span>
      )}
    </button>
  )
}

interface DropdownMenuProps {
  trigger: React.ReactNode
  children: React.ReactNode
  isOpen: boolean
  onToggle: () => void
  onClose: () => void
}

function DropdownMenu({ trigger, children, isOpen, onToggle, onClose }: DropdownMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose()
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
    return undefined
  }, [isOpen, onClose])

  return (
    <div ref={menuRef} className="relative">
      <button
        onClick={onToggle}
        className={`
          flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium
          rounded transition-all duration-150 no-drag
          ${
            isOpen
              ? 'bg-white/10 text-[--color-text-primary]'
              : 'text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-white/5'
          }
        `}
      >
        {trigger}
        <ChevronDown
          className={`w-3.5 h-3.5 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {isOpen && (
        <div
          className="
            absolute top-full left-0 mt-1 min-w-[200px]
            bg-[--color-surface-elevated] border border-[--color-border]
            rounded-lg shadow-2xl shadow-black/50
            py-1 z-50 overflow-hidden
            animate-in fade-in slide-in-from-top-1 duration-150
          "
          style={{
            backdropFilter: 'blur(20px)',
            background: 'linear-gradient(to bottom, rgba(28,28,31,0.98), rgba(20,20,22,0.98))'
          }}
        >
          {children}
        </div>
      )}
    </div>
  )
}

export function TopBar() {
  const [activeMenu, setActiveMenu] = useState<string | null>(null)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const { fileName, filePath, loadVideo } = useVideoStore()

  const handleOpenVideo = async () => {
    console.log('[TopBar] Opening video dialog...')
    try {
      const selectedPath = await ipc.video.openDialog()
      console.log('[TopBar] Selected path:', selectedPath)
      if (selectedPath) {
        console.log('[TopBar] Loading video...')
        await loadVideo(selectedPath)
        console.log('[TopBar] Video loaded successfully')
      } else {
        console.log('[TopBar] No file selected')
      }
    } catch (error) {
      console.error('[TopBar] Failed to open video:', error)
    }
    setActiveMenu(null)
  }

  const handleExport = async () => {
    if (!filePath) return
    try {
      // Export functionality will be implemented
      console.log('Export video')
    } catch (error) {
      console.error('Failed to export:', error)
    }
    setActiveMenu(null)
  }

  const projectName = fileName || 'Untitled Project'

  return (
    <div
      className="
        h-12 flex items-center justify-between
        bg-gradient-to-b from-[#1a1a1d] to-[#141416]
        border-b border-[--color-border-subtle]
        drag-region select-none
      "
      style={{
        boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)'
      }}
    >
      {/* Left Section - Traffic Light Space + File Menu */}
      <div className="flex items-center">
        {/* macOS Traffic Light Spacing */}
        <div className="w-20 h-full" />

        {/* File Menu */}
        <DropdownMenu
          trigger={
            <>
              <Film className="w-4 h-4" />
              <span>File</span>
            </>
          }
          isOpen={activeMenu === 'file'}
          onToggle={() => setActiveMenu(activeMenu === 'file' ? null : 'file')}
          onClose={() => setActiveMenu(null)}
        >
          <MenuItem
            icon={<FolderOpen className="w-4 h-4" />}
            label="Open Video"
            shortcut="Cmd+O"
            onClick={handleOpenVideo}
          />
          <div className="h-px bg-[--color-border] my-1 mx-2" />
          <MenuItem
            icon={<Download className="w-4 h-4" />}
            label="Export"
            shortcut="Cmd+E"
            onClick={handleExport}
            disabled={!filePath}
          />
        </DropdownMenu>
      </div>

      {/* Center Section - Project Title */}
      <div className="absolute left-1/2 -translate-x-1/2 flex items-center gap-2.5">
        <div
          className="
            flex items-center gap-2 px-4 py-1.5
            bg-[--color-surface]/50 rounded-full
            border border-[--color-border-subtle]
          "
        >
          <Clapperboard className="w-4 h-4 text-amber-500/80" />
          <span className="text-sm font-medium text-[--color-text-primary] tracking-tight">
            {projectName}
          </span>
          {filePath && (
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/80" title="Saved" />
          )}
        </div>
      </div>

      {/* Right Section - Settings */}
      <div className="flex items-center pr-4">
        <button
          onClick={() => setIsSettingsOpen(true)}
          className="
            p-2 rounded-lg no-drag
            text-[--color-text-muted] hover:text-[--color-text-primary]
            hover:bg-white/5 transition-all duration-150
          "
          title="Settings"
        >
          <Settings className="w-4.5 h-4.5" />
        </button>
      </div>

      {/* Settings Modal */}
      <SettingsModal isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </div>
  )
}
