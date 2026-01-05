import { useState, useCallback, useMemo, useRef, useEffect } from 'react'
import {
  Flag,
  Plus,
  Trash2,
  Clock,
  Edit3,
  Check,
  X,
  ChevronDown,
  ChevronRight,
  GripVertical,
  BookOpen
} from 'lucide-react'
import type { Chapter } from '@shared/types'
import { useChaptersStore } from '@renderer/stores/chaptersStore'
import { useVideoStore } from '@renderer/stores/video.store'

function formatTimestamp(seconds: number): string {
  const hrs = Math.floor(seconds / 3600)
  const mins = Math.floor((seconds % 3600) / 60)
  const secs = Math.floor(seconds % 60)

  if (hrs > 0) {
    return `${hrs}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`
  }
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

interface ChapterItemProps {
  chapter: Chapter
  isActive: boolean
  onSeek: () => void
  onUpdate: (updates: Partial<Pick<Chapter, 'timestamp' | 'title'>>) => void
  onDelete: () => void
}

function ChapterItem({ chapter, isActive, onSeek, onUpdate, onDelete }: ChapterItemProps) {
  const [isEditing, setIsEditing] = useState(false)
  const [editTitle, setEditTitle] = useState(chapter.title)
  const [isHovered, setIsHovered] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [isEditing])

  const handleStartEdit = useCallback((e: React.MouseEvent) => {
    e.stopPropagation()
    setEditTitle(chapter.title)
    setIsEditing(true)
  }, [chapter.title])

  const handleSaveEdit = useCallback(() => {
    if (editTitle.trim() && editTitle !== chapter.title) {
      onUpdate({ title: editTitle.trim() })
    }
    setIsEditing(false)
  }, [editTitle, chapter.title, onUpdate])

  const handleCancelEdit = useCallback(() => {
    setEditTitle(chapter.title)
    setIsEditing(false)
  }, [chapter.title])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleSaveEdit()
      } else if (e.key === 'Escape') {
        handleCancelEdit()
      }
    },
    [handleSaveEdit, handleCancelEdit]
  )

  return (
    <div
      className={`
        group relative rounded-lg transition-all duration-200 cursor-pointer
        ${isActive
          ? 'bg-cyan-500/10 border border-cyan-500/30'
          : 'bg-[--color-surface-elevated]/50 border border-transparent hover:border-[--color-border]'
        }
      `}
      onClick={onSeek}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className="flex items-center gap-3 px-3 py-2.5">
        {/* Drag handle */}
        <div className="opacity-0 group-hover:opacity-40 transition-opacity cursor-grab">
          <GripVertical className="w-4 h-4 text-[--color-text-muted]" />
        </div>

        {/* Flag icon */}
        <div
          className={`
            flex items-center justify-center w-8 h-8 rounded-lg transition-colors duration-200
            ${isActive
              ? 'bg-cyan-500/20'
              : 'bg-[--color-surface]'
            }
          `}
        >
          <Flag
            className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-[--color-text-muted]'}`}
          />
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <input
                ref={inputRef}
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                onKeyDown={handleKeyDown}
                className="
                  flex-1 px-2 py-1 rounded bg-[--color-surface] border border-cyan-500/50
                  text-sm text-[--color-text-primary] placeholder-[--color-text-muted]
                  focus:outline-none focus:border-cyan-400
                "
                placeholder="Chapter title..."
              />
              <button
                onClick={handleSaveEdit}
                className="p-1 rounded hover:bg-cyan-500/20 text-cyan-400 transition-colors"
              >
                <Check className="w-4 h-4" />
              </button>
              <button
                onClick={handleCancelEdit}
                className="p-1 rounded hover:bg-red-500/20 text-red-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <p className={`
                text-sm font-medium truncate transition-colors
                ${isActive ? 'text-[--color-text-primary]' : 'text-[--color-text-secondary]'}
              `}>
                {chapter.title}
              </p>
              <div className="flex items-center gap-2 mt-0.5">
                <Clock className="w-3 h-3 text-[--color-text-muted]" />
                <span className={`
                  font-mono text-[11px]
                  ${isActive ? 'text-cyan-400' : 'text-[--color-text-muted]'}
                `}>
                  {formatTimestamp(chapter.timestamp)}
                </span>
              </div>
            </>
          )}
        </div>

        {/* Actions */}
        {!isEditing && (
          <div
            className={`
              flex items-center gap-1 transition-opacity duration-200
              ${isHovered ? 'opacity-100' : 'opacity-0'}
            `}
          >
            <button
              onClick={handleStartEdit}
              className="p-1.5 rounded hover:bg-[--color-surface] text-[--color-text-muted] hover:text-cyan-400 transition-colors"
              title="Edit title"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation()
                onDelete()
              }}
              className="p-1.5 rounded hover:bg-red-500/10 text-[--color-text-muted] hover:text-red-400 transition-colors"
              title="Delete chapter"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Active indicator line */}
      {isActive && (
        <div className="absolute left-0 top-2 bottom-2 w-0.5 bg-cyan-400 rounded-full" />
      )}
    </div>
  )
}

export function ChapterList() {
  const { chapters, addChapter, removeChapter, updateChapter } = useChaptersStore()
  const { currentTime, duration, setCurrentTime } = useVideoStore()

  const [isExpanded, setIsExpanded] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newTitle, setNewTitle] = useState('')
  const newTitleInputRef = useRef<HTMLInputElement>(null)

  // Find the current active chapter
  const activeChapterId = useMemo(() => {
    if (chapters.length === 0) return null
    // Find the chapter that starts at or before current time
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (chapters[i].timestamp <= currentTime) {
        return chapters[i].id
      }
    }
    return null
  }, [chapters, currentTime])

  // Total chapters duration coverage
  const chaptersCoverage = useMemo(() => {
    if (chapters.length === 0 || duration === 0) return 0
    // Calculate what percentage of the video is covered by chapters
    return Math.min(100, (chapters.length / Math.ceil(duration / 60)) * 100)
  }, [chapters, duration])

  useEffect(() => {
    if (showAddForm && newTitleInputRef.current) {
      newTitleInputRef.current.focus()
    }
  }, [showAddForm])

  const handleAddChapter = useCallback(() => {
    if (newTitle.trim()) {
      addChapter(currentTime, newTitle.trim())
      setNewTitle('')
      setShowAddForm(false)
    }
  }, [newTitle, currentTime, addChapter])

  const handleSeekToChapter = useCallback(
    (chapter: Chapter) => {
      setCurrentTime(chapter.timestamp)
    },
    [setCurrentTime]
  )

  // Empty state
  if (chapters.length === 0 && !showAddForm) {
    return (
      <div className="h-full flex flex-col">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[--color-border-subtle]">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500/10">
              <BookOpen className="w-4 h-4 text-cyan-400" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[--color-text-primary]">Chapters</h3>
              <p className="text-[10px] text-[--color-text-muted]">Organize your video</p>
            </div>
          </div>
        </div>

        {/* Empty state content */}
        <div className="flex-1 flex flex-col items-center justify-center px-4 py-12">
          <div
            className="
              w-20 h-20 rounded-2xl mb-6
              bg-gradient-to-br from-cyan-500/10 via-teal-500/10 to-emerald-500/10
              border border-[--color-border-subtle]
              flex items-center justify-center
            "
          >
            <Flag className="w-10 h-10 text-cyan-500/40" />
          </div>

          <h3 className="text-base font-semibold text-[--color-text-primary] mb-2">
            No chapters yet
          </h3>

          <p className="text-sm text-[--color-text-muted] text-center max-w-[220px] mb-6">
            Add chapters to help viewers navigate to specific sections of your video.
          </p>

          <button
            onClick={() => setShowAddForm(true)}
            className="
              flex items-center gap-2 px-4 py-2.5 rounded-lg
              bg-cyan-500/10 border border-cyan-500/30
              text-sm font-medium text-cyan-400
              hover:bg-cyan-500/20 hover:border-cyan-400/50
              transition-all duration-200
            "
          >
            <Plus className="w-4 h-4" />
            Add First Chapter
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[--color-border-subtle]">
        <div className="flex items-center justify-between mb-3">
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="flex items-center gap-2"
          >
            {isExpanded ? (
              <ChevronDown className="w-4 h-4 text-[--color-text-muted]" />
            ) : (
              <ChevronRight className="w-4 h-4 text-[--color-text-muted]" />
            )}
            <div className="flex items-center gap-2">
              <Flag className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium text-[--color-text-primary]">
                Chapters
              </span>
              <span className="px-1.5 py-0.5 rounded bg-cyan-500/15 text-[10px] font-semibold text-cyan-400">
                {chapters.length}
              </span>
            </div>
          </button>

          <button
            onClick={() => setShowAddForm(true)}
            className="
              flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg
              bg-[--color-surface-elevated] border border-[--color-border]
              text-[11px] font-medium text-[--color-text-secondary]
              hover:text-cyan-400 hover:border-cyan-500/30
              transition-all duration-200
            "
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
        </div>

        {/* Coverage indicator */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-[--color-text-muted]">Coverage</span>
            <span className="text-cyan-400 font-medium">{chapters.length} chapters</span>
          </div>
          <div className="h-1 bg-[--color-surface] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-cyan-500 to-teal-500 rounded-full transition-all duration-500"
              style={{ width: `${Math.min(chaptersCoverage, 100)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Add chapter form */}
      {showAddForm && (
        <div className="px-4 py-3 border-b border-[--color-border-subtle] bg-[--color-surface-elevated]/30">
          <div className="flex items-center gap-2 mb-2">
            <Flag className="w-4 h-4 text-cyan-400" />
            <span className="text-xs font-medium text-[--color-text-secondary]">
              New Chapter at {formatTimestamp(currentTime)}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={newTitleInputRef}
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddChapter()
                if (e.key === 'Escape') {
                  setShowAddForm(false)
                  setNewTitle('')
                }
              }}
              placeholder="Enter chapter title..."
              className="
                flex-1 px-3 py-2 rounded-lg
                bg-[--color-surface] border border-[--color-border]
                text-sm text-[--color-text-primary] placeholder-[--color-text-muted]
                focus:outline-none focus:border-cyan-500/50
              "
            />
            <button
              onClick={handleAddChapter}
              disabled={!newTitle.trim()}
              className="
                px-3 py-2 rounded-lg
                bg-cyan-500/20 border border-cyan-500/40
                text-sm font-medium text-cyan-400
                hover:bg-cyan-500/30 disabled:opacity-40 disabled:cursor-not-allowed
                transition-colors duration-200
              "
            >
              Add
            </button>
            <button
              onClick={() => {
                setShowAddForm(false)
                setNewTitle('')
              }}
              className="p-2 rounded-lg hover:bg-[--color-surface] text-[--color-text-muted] transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Chapter list */}
      {isExpanded && (
        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2">
          {chapters.map((chapter) => (
            <ChapterItem
              key={chapter.id}
              chapter={chapter}
              isActive={chapter.id === activeChapterId}
              onSeek={() => handleSeekToChapter(chapter)}
              onUpdate={(updates) => updateChapter(chapter.id, updates)}
              onDelete={() => removeChapter(chapter.id)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

// Compact version for sidebar
export function ChapterListCompact() {
  const { chapters, removeChapter } = useChaptersStore()
  const { currentTime, setCurrentTime } = useVideoStore()

  // Find the current active chapter
  const activeChapterId = useMemo(() => {
    if (chapters.length === 0) return null
    for (let i = chapters.length - 1; i >= 0; i--) {
      if (chapters[i].timestamp <= currentTime) {
        return chapters[i].id
      }
    }
    return null
  }, [chapters, currentTime])

  if (chapters.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-6 px-4">
        <div className="w-10 h-10 rounded-xl bg-[--color-surface-elevated] flex items-center justify-center mb-2">
          <Flag className="w-5 h-5 text-[--color-text-muted]/40" />
        </div>
        <p className="text-xs text-[--color-text-muted] text-center">No chapters</p>
      </div>
    )
  }

  return (
    <div className="space-y-1.5">
      {chapters.slice(0, 5).map((chapter) => (
        <button
          key={chapter.id}
          onClick={() => setCurrentTime(chapter.timestamp)}
          className={`
            w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-left
            transition-colors duration-150
            ${chapter.id === activeChapterId
              ? 'bg-cyan-500/10 border border-cyan-500/30'
              : 'hover:bg-[--color-surface-elevated]/50 border border-transparent'
            }
          `}
        >
          <Flag className={`w-3.5 h-3.5 flex-shrink-0 ${
            chapter.id === activeChapterId ? 'text-cyan-400' : 'text-[--color-text-muted]'
          }`} />
          <span className={`text-xs truncate flex-1 ${
            chapter.id === activeChapterId ? 'text-[--color-text-primary]' : 'text-[--color-text-secondary]'
          }`}>
            {chapter.title}
          </span>
          <span className={`font-mono text-[10px] ${
            chapter.id === activeChapterId ? 'text-cyan-400' : 'text-[--color-text-muted]'
          }`}>
            {formatTimestamp(chapter.timestamp)}
          </span>
        </button>
      ))}

      {chapters.length > 5 && (
        <div className="text-center py-1.5 text-[10px] text-[--color-text-muted]">
          +{chapters.length - 5} more chapters
        </div>
      )}
    </div>
  )
}
