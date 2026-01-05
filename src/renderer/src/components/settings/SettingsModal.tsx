/**
 * SettingsModal - Professional Settings Interface for AI Video Editor
 *
 * A refined, broadcast control-room inspired settings modal with
 * tab-based navigation and premium dark theme aesthetics.
 *
 * Design Philosophy:
 * - Cinematic depth with layered surfaces
 * - Precision typography with clear hierarchy
 * - Subtle amber accent reflecting the video editor theme
 * - Keyboard-focused navigation for professional workflows
 */

import { useState, useEffect, useCallback } from 'react'
import {
  X,
  Settings,
  Mic2,
  Sparkles,
  Download,
  Keyboard,
  Sun,
  Moon,
  Monitor,
  Command
} from 'lucide-react'
import { useSettingsStore } from '@renderer/stores/settings.store'
import { ModelSelector } from './ModelSelector'
import { ApiKeyInput } from './ApiKeyInput'

type TabId = 'general' | 'transcription' | 'ai' | 'export'

interface Tab {
  id: TabId
  label: string
  icon: React.ReactNode
  description: string
}

const TABS: Tab[] = [
  {
    id: 'general',
    label: 'General',
    icon: <Settings className="w-4 h-4" />,
    description: 'Theme and interface preferences'
  },
  {
    id: 'transcription',
    label: 'Transcription',
    icon: <Mic2 className="w-4 h-4" />,
    description: 'Whisper model configuration'
  },
  {
    id: 'ai',
    label: 'AI',
    icon: <Sparkles className="w-4 h-4" />,
    description: 'OpenRouter API settings'
  },
  {
    id: 'export',
    label: 'Export',
    icon: <Download className="w-4 h-4" />,
    description: 'Default export configuration'
  }
]

const KEYBOARD_SHORTCUTS = [
  { keys: ['Space'], action: 'Play / Pause' },
  { keys: ['J'], action: 'Rewind (press multiple times to speed up)' },
  { keys: ['K'], action: 'Pause' },
  { keys: ['L'], action: 'Fast forward (press multiple times to speed up)' },
  { keys: ['\u2190'], action: 'Previous frame' },
  { keys: ['\u2192'], action: 'Next frame' },
  { keys: ['Shift', '\u2190'], action: 'Jump 1 second back' },
  { keys: ['Shift', '\u2192'], action: 'Jump 1 second forward' },
  { keys: ['I'], action: 'Set in point' },
  { keys: ['O'], action: 'Set out point' },
  { keys: ['M'], action: 'Add marker' },
  { keys: ['C'], action: 'Create cut' },
  { keys: ['Home'], action: 'Go to start' },
  { keys: ['End'], action: 'Go to end' }
]

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState<TabId>('general')

  // Handle escape key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Prevent scroll on body when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.body.style.overflow = ''
    }
  }, [isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm animate-in fade-in duration-200"
        onClick={onClose}
      />

      {/* Modal Container */}
      <div
        className="
          relative w-full max-w-3xl max-h-[85vh]
          mx-4 overflow-hidden
          bg-[#0d0d0e] rounded-2xl
          border border-[--color-border]
          shadow-2xl shadow-black/80
          animate-in zoom-in-95 fade-in duration-200
        "
        style={{
          boxShadow: `
            0 0 0 1px rgba(255,255,255,0.03) inset,
            0 25px 50px -12px rgba(0, 0, 0, 0.8),
            0 0 100px rgba(0, 0, 0, 0.5)
          `
        }}
      >
        {/* Header */}
        <div
          className="
            flex items-center justify-between
            px-6 py-4
            border-b border-[--color-border-subtle]
            bg-gradient-to-b from-[#151517] to-[#0d0d0e]
          "
          style={{
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.03)'
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="
                w-10 h-10 rounded-xl
                bg-gradient-to-br from-zinc-800 to-zinc-900
                border border-zinc-700/50
                flex items-center justify-center
              "
              style={{
                boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 2px 8px rgba(0,0,0,0.3)'
              }}
            >
              <Settings className="w-5 h-5 text-zinc-300" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[--color-text-primary] tracking-tight">
                Settings
              </h2>
              <p className="text-xs text-[--color-text-muted]">
                Configure your editing environment
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="
              p-2 rounded-lg
              text-[--color-text-muted]
              hover:text-[--color-text-primary] hover:bg-white/5
              transition-colors duration-150
            "
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex h-[calc(85vh-80px)] max-h-[600px]">
          {/* Sidebar Navigation */}
          <nav
            className="
              w-52 flex-shrink-0
              border-r border-[--color-border-subtle]
              bg-[#0a0a0b]/50
              p-3
            "
          >
            <div className="space-y-1">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`
                    w-full flex items-center gap-3
                    px-3 py-2.5 rounded-xl
                    text-left text-sm
                    transition-all duration-150
                    ${
                      activeTab === tab.id
                        ? 'bg-gradient-to-r from-amber-500/10 to-orange-500/5 text-amber-200 border border-amber-500/20'
                        : 'text-[--color-text-secondary] hover:text-[--color-text-primary] hover:bg-white/5 border border-transparent'
                    }
                  `}
                  style={
                    activeTab === tab.id
                      ? { boxShadow: '0 0 20px rgba(251, 191, 36, 0.05)' }
                      : undefined
                  }
                >
                  <span
                    className={
                      activeTab === tab.id ? 'text-amber-400' : 'text-[--color-text-muted]'
                    }
                  >
                    {tab.icon}
                  </span>
                  <span className="font-medium">{tab.label}</span>
                </button>
              ))}
            </div>

            {/* Keyboard shortcut hint */}
            <div
              className="
                mt-6 p-3 rounded-xl
                bg-[--color-surface]/30
                border border-[--color-border-subtle]
              "
            >
              <div className="flex items-center gap-2 text-xs text-[--color-text-muted] mb-2">
                <Keyboard className="w-3.5 h-3.5" />
                <span>Quick tip</span>
              </div>
              <p className="text-[11px] text-[--color-text-muted] leading-relaxed">
                Press{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-[--color-surface] border border-[--color-border-subtle] font-mono text-[10px]">
                  Esc
                </kbd>{' '}
                to close this panel
              </p>
            </div>
          </nav>

          {/* Main Content */}
          <main className="flex-1 overflow-y-auto p-6">
            {activeTab === 'general' && <GeneralTab />}
            {activeTab === 'transcription' && <TranscriptionTab />}
            {activeTab === 'ai' && <AITab />}
            {activeTab === 'export' && <ExportTab />}
          </main>
        </div>
      </div>
    </div>
  )
}

/**
 * General Settings Tab
 */
function GeneralTab() {
  const { theme, setTheme } = useSettingsStore()

  return (
    <div className="space-y-8">
      {/* Theme Section */}
      <section>
        <SectionHeader
          title="Appearance"
          description="Customize the visual appearance of the editor"
        />

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-xl bg-[--color-surface]/50 border border-[--color-border-subtle]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-[--color-surface-elevated] border border-[--color-border-subtle] flex items-center justify-center">
                {theme === 'dark' ? (
                  <Moon className="w-4 h-4 text-[--color-text-secondary]" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-400" />
                )}
              </div>
              <div>
                <div className="text-sm font-medium text-[--color-text-primary]">Theme</div>
                <div className="text-xs text-[--color-text-muted]">
                  Choose your preferred color scheme
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-lg bg-[--color-surface] border border-[--color-border-subtle]">
              <button
                onClick={() => setTheme('dark')}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium
                  transition-all duration-150
                  ${
                    theme === 'dark'
                      ? 'bg-[--color-surface-elevated] text-[--color-text-primary] shadow-sm'
                      : 'text-[--color-text-muted] hover:text-[--color-text-secondary]'
                  }
                `}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
              <button
                onClick={() => setTheme('light')}
                className={`
                  flex items-center gap-2 px-3 py-1.5 rounded-md text-xs font-medium
                  transition-all duration-150
                  ${
                    theme === 'light'
                      ? 'bg-[--color-surface-elevated] text-[--color-text-primary] shadow-sm'
                      : 'text-[--color-text-muted] hover:text-[--color-text-secondary]'
                  }
                `}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Keyboard Shortcuts Section */}
      <section>
        <SectionHeader
          title="Keyboard Shortcuts"
          description="Reference for available keyboard shortcuts"
        />

        <div
          className="
            rounded-xl overflow-hidden
            border border-[--color-border-subtle]
            bg-[--color-surface]/30
          "
        >
          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[--color-border-subtle] bg-[--color-surface]/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-[--color-text-muted] uppercase tracking-wider">
                    Shortcut
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[--color-text-muted] uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[--color-border-subtle]">
                {KEYBOARD_SHORTCUTS.map((shortcut, index) => (
                  <tr
                    key={index}
                    className="hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-1">
                        {shortcut.keys.map((key, keyIndex) => (
                          <span key={keyIndex} className="flex items-center gap-1">
                            {keyIndex > 0 && (
                              <span className="text-[--color-text-muted] text-xs">+</span>
                            )}
                            <kbd
                              className="
                                inline-flex items-center justify-center
                                min-w-[24px] h-6 px-2
                                rounded-md
                                bg-[--color-surface-elevated]
                                border border-[--color-border]
                                text-xs font-mono font-medium
                                text-[--color-text-secondary]
                              "
                              style={{
                                boxShadow: '0 1px 2px rgba(0,0,0,0.2), inset 0 1px 0 rgba(255,255,255,0.05)'
                              }}
                            >
                              {key}
                            </kbd>
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-2.5 text-sm text-[--color-text-secondary]">
                      {shortcut.action}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  )
}

/**
 * Transcription Settings Tab
 */
function TranscriptionTab() {
  return (
    <div className="space-y-8">
      <section>
        <SectionHeader
          title="Whisper Model"
          description="Select and download AI transcription models"
        />
        <ModelSelector />
      </section>
    </div>
  )
}

/**
 * AI Settings Tab
 */
function AITab() {
  return (
    <div className="space-y-8">
      <section>
        <SectionHeader
          title="OpenRouter API"
          description="Configure your AI provider credentials"
        />
        <ApiKeyInput />
      </section>

      {/* Info card */}
      <div
        className="
          p-4 rounded-xl
          bg-gradient-to-br from-amber-500/5 to-orange-500/5
          border border-amber-500/10
        "
      >
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500/10 flex items-center justify-center flex-shrink-0">
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-sm font-medium text-[--color-text-primary] mb-1">
              About AI Features
            </div>
            <p className="text-xs text-[--color-text-muted] leading-relaxed">
              AI features use OpenRouter to access various language models. The AI can analyze
              your video transcript, suggest cuts, identify filler words, and help structure
              your content. Your API key is stored locally and never shared.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Export Settings Tab
 */
function ExportTab() {
  const [defaultFormat, setDefaultFormat] = useState<'mp4' | 'mov' | 'webm'>('mp4')
  const [defaultQuality, setDefaultQuality] = useState<'high' | 'medium' | 'low'>('high')

  return (
    <div className="space-y-8">
      <section>
        <SectionHeader
          title="Default Export Settings"
          description="Configure default options for video export"
        />

        <div className="space-y-4">
          {/* Video Format */}
          <div className="p-4 rounded-xl bg-[--color-surface]/50 border border-[--color-border-subtle]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-medium text-[--color-text-primary]">Video Format</div>
                <div className="text-xs text-[--color-text-muted]">
                  Default output container format
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              {(['mp4', 'mov', 'webm'] as const).map((format) => (
                <button
                  key={format}
                  onClick={() => setDefaultFormat(format)}
                  className={`
                    px-4 py-2 rounded-lg text-sm font-medium uppercase
                    transition-all duration-150
                    ${
                      defaultFormat === format
                        ? 'bg-amber-500/10 text-amber-200 border border-amber-500/30'
                        : 'bg-[--color-surface] text-[--color-text-muted] border border-[--color-border-subtle] hover:text-[--color-text-secondary] hover:border-[--color-border]'
                    }
                  `}
                >
                  .{format}
                </button>
              ))}
            </div>
          </div>

          {/* Quality Preset */}
          <div className="p-4 rounded-xl bg-[--color-surface]/50 border border-[--color-border-subtle]">
            <div className="flex items-center justify-between mb-3">
              <div>
                <div className="text-sm font-medium text-[--color-text-primary]">Quality Preset</div>
                <div className="text-xs text-[--color-text-muted]">
                  Default encoding quality level
                </div>
              </div>
            </div>

            <div className="flex gap-2">
              {([
                { id: 'high', label: 'High', desc: 'Best quality' },
                { id: 'medium', label: 'Medium', desc: 'Balanced' },
                { id: 'low', label: 'Low', desc: 'Smaller file' }
              ] as const).map((quality) => (
                <button
                  key={quality.id}
                  onClick={() => setDefaultQuality(quality.id)}
                  className={`
                    flex-1 px-4 py-3 rounded-lg text-left
                    transition-all duration-150
                    ${
                      defaultQuality === quality.id
                        ? 'bg-amber-500/10 border border-amber-500/30'
                        : 'bg-[--color-surface] border border-[--color-border-subtle] hover:border-[--color-border]'
                    }
                  `}
                >
                  <div
                    className={`text-sm font-medium ${
                      defaultQuality === quality.id
                        ? 'text-amber-200'
                        : 'text-[--color-text-secondary]'
                    }`}
                  >
                    {quality.label}
                  </div>
                  <div className="text-xs text-[--color-text-muted]">{quality.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Info */}
          <p className="text-xs text-[--color-text-muted] leading-relaxed px-1">
            These settings will be used as defaults when exporting. You can override them
            in the export dialog for individual exports.
          </p>
        </div>
      </section>
    </div>
  )
}

/**
 * Section Header Component
 */
function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-4">
      <h3 className="text-sm font-semibold text-[--color-text-primary] tracking-tight">{title}</h3>
      <p className="text-xs text-[--color-text-muted] mt-0.5">{description}</p>
    </div>
  )
}
