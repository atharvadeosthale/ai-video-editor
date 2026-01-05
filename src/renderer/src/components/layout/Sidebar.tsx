import { useState } from 'react'
import {
  Sparkles,
  FileText,
  Scissors,
  ChevronLeft,
  ChevronRight,
  Clock
} from 'lucide-react'
import { TranscriptPanel } from '@renderer/components/transcript'
import { AIChat } from '@renderer/components/ai/AIChat'

type TabId = 'ai' | 'transcript' | 'cuts'

interface TabConfig {
  id: TabId
  label: string
  icon: React.ReactNode
  shortLabel: string
}

const tabs: TabConfig[] = [
  { id: 'ai', label: 'AI Assistant', icon: <Sparkles className="w-4 h-4" />, shortLabel: 'AI' },
  {
    id: 'transcript',
    label: 'Transcript',
    icon: <FileText className="w-4 h-4" />,
    shortLabel: 'Text'
  },
  { id: 'cuts', label: 'Cuts', icon: <Scissors className="w-4 h-4" />, shortLabel: 'Cuts' }
]

interface SidebarProps {
  isCollapsed: boolean
  onToggleCollapse: () => void
}

export function Sidebar({ isCollapsed, onToggleCollapse }: SidebarProps) {
  const [activeTab, setActiveTab] = useState<TabId>('ai')

  if (isCollapsed) {
    return (
      <div
        className="
          h-full w-12 flex flex-col
          bg-gradient-to-b from-[--color-surface] to-[--color-background]
          border-l border-[--color-border-subtle]
        "
      >
        {/* Expand Button */}
        <button
          onClick={onToggleCollapse}
          className="
            p-3 text-[--color-text-muted] hover:text-[--color-text-primary]
            hover:bg-white/5 transition-colors border-b border-[--color-border-subtle]
          "
          title="Expand sidebar"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        {/* Collapsed Tab Icons */}
        <div className="flex flex-col items-center py-2 gap-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id)
                onToggleCollapse()
              }}
              className={`
                p-2.5 rounded-lg transition-all duration-150
                ${
                  activeTab === tab.id
                    ? 'bg-amber-500/15 text-amber-400'
                    : 'text-[--color-text-muted] hover:text-[--color-text-primary] hover:bg-white/5'
                }
              `}
              title={tab.label}
            >
              {tab.icon}
            </button>
          ))}
        </div>
      </div>
    )
  }

  return (
    <div
      className="
        h-full flex flex-col
        bg-gradient-to-b from-[--color-surface] to-[--color-background]
        border-l border-[--color-border-subtle]
      "
      style={{
        boxShadow: 'inset 1px 0 0 rgba(255,255,255,0.02)'
      }}
    >
      {/* Tab Header */}
      <div className="flex items-center border-b border-[--color-border-subtle]">
        {/* Collapse Button */}
        <button
          onClick={onToggleCollapse}
          className="
            p-3 text-[--color-text-muted] hover:text-[--color-text-primary]
            hover:bg-white/5 transition-colors
            border-r border-[--color-border-subtle]
          "
          title="Collapse sidebar"
        >
          <ChevronRight className="w-4 h-4" />
        </button>

        {/* Tab Buttons */}
        <div className="flex-1 flex">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                flex-1 flex items-center justify-center gap-2 px-3 py-3
                text-sm font-medium transition-all duration-150
                border-b-2 -mb-px
                ${
                  activeTab === tab.id
                    ? 'text-amber-400 border-amber-500/70 bg-amber-500/5'
                    : 'text-[--color-text-muted] border-transparent hover:text-[--color-text-secondary] hover:bg-white/3'
                }
              `}
            >
              <span className={activeTab === tab.id ? 'text-amber-400' : ''}>{tab.icon}</span>
              <span className="hidden lg:inline">{tab.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'ai' && <AITabContent />}
        {activeTab === 'transcript' && <TranscriptTabContent />}
        {activeTab === 'cuts' && <CutsTabContent />}
      </div>
    </div>
  )
}

function AITabContent() {
  return <AIChat />
}

function TranscriptTabContent() {
  return <TranscriptPanel />
}

function CutsTabContent() {
  return (
    <div className="h-full flex flex-col">
      {/* Cuts Header */}
      <div className="p-4 border-b border-[--color-border-subtle]">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[--color-text-primary]">Suggested Cuts</h3>
          <div className="flex items-center gap-1.5 text-xs text-[--color-text-muted]">
            <Clock className="w-3.5 h-3.5" />
            <span>0 cuts</span>
          </div>
        </div>
      </div>

      {/* Cuts List */}
      <div className="flex-1 overflow-y-auto p-4">
        <div className="text-center py-12">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-[--color-surface-elevated] flex items-center justify-center">
            <Scissors className="w-8 h-8 text-[--color-text-muted]/50" />
          </div>
          <p className="text-sm text-[--color-text-muted] mb-2">No cuts suggested</p>
          <p className="text-xs text-[--color-text-muted]/70 max-w-[180px] mx-auto">
            AI will suggest cuts based on transcript analysis
          </p>
        </div>
      </div>

      {/* Actions */}
      <div className="p-3 border-t border-[--color-border-subtle]">
        <div className="flex gap-2">
          <button
            disabled
            className="
              flex-1 px-3 py-2 text-sm font-medium rounded-lg
              bg-[--color-surface-elevated] text-[--color-text-muted]
              cursor-not-allowed opacity-50
            "
          >
            Accept All
          </button>
          <button
            disabled
            className="
              flex-1 px-3 py-2 text-sm font-medium rounded-lg
              bg-[--color-surface-elevated] text-[--color-text-muted]
              cursor-not-allowed opacity-50
            "
          >
            Reject All
          </button>
        </div>
      </div>
    </div>
  )
}
