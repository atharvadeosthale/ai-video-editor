import { useState } from 'react'
import {
  Sparkles,
  FileText,
  Scissors,
  ChevronLeft,
  ChevronRight,
  Flag,
  Star
} from 'lucide-react'
import { TranscriptPanel } from '@renderer/components/transcript'
import { AIChat } from '@renderer/components/ai/AIChat'
import { CutList } from '@renderer/components/ai/CutList'
import { ChapterList } from '@renderer/components/ai/ChapterList'
import { HighlightList } from '@renderer/components/ai/HighlightList'

type TabId = 'ai' | 'transcript' | 'cuts' | 'chapters' | 'highlights'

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
  { id: 'cuts', label: 'Cuts', icon: <Scissors className="w-4 h-4" />, shortLabel: 'Cuts' },
  { id: 'chapters', label: 'Chapters', icon: <Flag className="w-4 h-4" />, shortLabel: 'Ch' },
  { id: 'highlights', label: 'Highlights', icon: <Star className="w-4 h-4" />, shortLabel: 'HL' }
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
                flex-1 flex items-center justify-center gap-1.5 px-2 py-3
                text-xs font-medium transition-all duration-150
                border-b-2 -mb-px
                ${
                  activeTab === tab.id
                    ? 'text-amber-400 border-amber-500/70 bg-amber-500/5'
                    : 'text-[--color-text-muted] border-transparent hover:text-[--color-text-secondary] hover:bg-white/3'
                }
              `}
            >
              <span className={activeTab === tab.id ? 'text-amber-400' : ''}>{tab.icon}</span>
              <span className="hidden xl:inline">{tab.shortLabel}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'ai' && <AIChat />}
        {activeTab === 'transcript' && <TranscriptPanel />}
        {activeTab === 'cuts' && <CutList />}
        {activeTab === 'chapters' && <ChapterList />}
        {activeTab === 'highlights' && <HighlightList />}
      </div>
    </div>
  )
}
