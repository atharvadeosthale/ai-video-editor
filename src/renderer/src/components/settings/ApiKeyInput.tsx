/**
 * ApiKeyInput - Secure API Key Configuration
 *
 * A professional API key input component with password masking,
 * validation feedback, and external link to obtain credentials.
 * Designed with security and usability in mind.
 *
 * Features:
 * - Masked input with show/hide toggle
 * - Visual validation indicator
 * - Direct link to OpenRouter
 * - Save confirmation feedback
 */

import { useState, useCallback, useEffect, useRef } from 'react'
import {
  Eye,
  EyeOff,
  ExternalLink,
  Check,
  AlertCircle,
  Key,
  Shield,
  Loader2
} from 'lucide-react'
import { useSettingsStore } from '@renderer/stores/settings.store'

type ValidationState = 'idle' | 'validating' | 'valid' | 'invalid' | 'empty'

export function ApiKeyInput() {
  const { openRouterApiKey, setOpenRouterApiKey } = useSettingsStore()

  const [inputValue, setInputValue] = useState(openRouterApiKey)
  const [showKey, setShowKey] = useState(false)
  const [validationState, setValidationState] = useState<ValidationState>(
    openRouterApiKey ? 'valid' : 'empty'
  )
  const [isSaved, setIsSaved] = useState(false)
  const [isDirty, setIsDirty] = useState(false)

  const inputRef = useRef<HTMLInputElement>(null)
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Sync input value with store
  useEffect(() => {
    setInputValue(openRouterApiKey)
    setValidationState(openRouterApiKey ? 'valid' : 'empty')
  }, [openRouterApiKey])

  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [])

  const validateApiKey = useCallback((key: string): ValidationState => {
    if (!key || key.trim() === '') {
      return 'empty'
    }
    // OpenRouter API keys typically start with 'sk-or-' and are quite long
    // This is a basic client-side validation
    if (key.startsWith('sk-or-') && key.length > 20) {
      return 'valid'
    }
    // Also accept keys that look like they could be valid (generous validation)
    if (key.length > 30) {
      return 'valid'
    }
    return 'invalid'
  }, [])

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = e.target.value
      setInputValue(newValue)
      setIsDirty(newValue !== openRouterApiKey)
      setIsSaved(false)

      // Validate as user types
      if (newValue) {
        setValidationState(validateApiKey(newValue))
      } else {
        setValidationState('empty')
      }
    },
    [openRouterApiKey, validateApiKey]
  )

  const handleSave = useCallback(() => {
    if (!isDirty) return

    const validation = validateApiKey(inputValue)
    setValidationState(validation)

    if (validation === 'valid' || validation === 'empty') {
      setOpenRouterApiKey(inputValue)
      setIsSaved(true)
      setIsDirty(false)

      // Clear the saved indicator after a delay
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
      saveTimeoutRef.current = setTimeout(() => {
        setIsSaved(false)
      }, 2000)
    }
  }, [inputValue, isDirty, validateApiKey, setOpenRouterApiKey])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter') {
        handleSave()
      }
    },
    [handleSave]
  )

  const handleClear = useCallback(() => {
    setInputValue('')
    setIsDirty(openRouterApiKey !== '')
    setValidationState('empty')
    setIsSaved(false)
    inputRef.current?.focus()
  }, [openRouterApiKey])

  const openOpenRouter = useCallback(() => {
    // In Electron, we'd use shell.openExternal
    // For now, use window.open as fallback
    window.open('https://openrouter.ai/keys', '_blank')
  }, [])

  const getValidationIcon = () => {
    switch (validationState) {
      case 'validating':
        return <Loader2 className="w-4 h-4 text-[--color-text-muted] animate-spin" />
      case 'valid':
        return <Check className="w-4 h-4 text-emerald-400" />
      case 'invalid':
        return <AlertCircle className="w-4 h-4 text-red-400" />
      default:
        return <Key className="w-4 h-4 text-[--color-text-muted]" />
    }
  }

  const getValidationMessage = () => {
    switch (validationState) {
      case 'valid':
        return 'API key looks valid'
      case 'invalid':
        return 'API key format may be incorrect'
      case 'empty':
        return 'Enter your OpenRouter API key'
      default:
        return ''
    }
  }

  const getBorderColor = () => {
    if (isSaved) return 'border-emerald-500/50'
    switch (validationState) {
      case 'valid':
        return 'border-emerald-500/30'
      case 'invalid':
        return 'border-red-500/30'
      default:
        return 'border-[--color-border-subtle] focus-within:border-amber-500/50'
    }
  }

  return (
    <div className="space-y-4">
      {/* Input Container */}
      <div
        className={`
          relative rounded-xl
          bg-[--color-surface]/50
          border transition-all duration-200
          ${getBorderColor()}
        `}
        style={
          isSaved
            ? { boxShadow: '0 0 20px rgba(34, 197, 94, 0.1)' }
            : validationState === 'valid'
              ? { boxShadow: '0 0 20px rgba(34, 197, 94, 0.05)' }
              : undefined
        }
      >
        {/* Top section - Input */}
        <div className="flex items-center gap-3 p-4">
          {/* Validation icon */}
          <div
            className={`
              w-10 h-10 rounded-xl flex-shrink-0
              flex items-center justify-center
              transition-all duration-200
              ${
                validationState === 'valid'
                  ? 'bg-emerald-500/10 border border-emerald-500/20'
                  : validationState === 'invalid'
                    ? 'bg-red-500/10 border border-red-500/20'
                    : 'bg-[--color-surface-elevated] border border-[--color-border-subtle]'
              }
            `}
          >
            {getValidationIcon()}
          </div>

          {/* Input */}
          <div className="flex-1 min-w-0">
            <label className="block text-xs text-[--color-text-muted] mb-1.5">
              API Key
            </label>
            <div className="relative flex items-center">
              <input
                ref={inputRef}
                type={showKey ? 'text' : 'password'}
                value={inputValue}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder="sk-or-..."
                className="
                  w-full pr-10
                  bg-transparent
                  text-sm text-[--color-text-primary]
                  font-mono tracking-wide
                  placeholder:text-[--color-text-muted]
                  outline-none
                "
                autoComplete="off"
                spellCheck={false}
              />

              {/* Show/Hide toggle */}
              <button
                onClick={() => setShowKey(!showKey)}
                className="
                  absolute right-0 p-1.5 rounded-lg
                  text-[--color-text-muted]
                  hover:text-[--color-text-secondary]
                  hover:bg-white/5
                  transition-colors
                "
                title={showKey ? 'Hide API key' : 'Show API key'}
              >
                {showKey ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom section - Actions */}
        <div
          className="
            flex items-center justify-between
            px-4 py-3
            border-t border-[--color-border-subtle]
            bg-[--color-surface]/30
          "
        >
          {/* Validation message */}
          <div className="flex items-center gap-2">
            {isSaved ? (
              <span className="text-xs text-emerald-400 flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5" />
                Saved successfully
              </span>
            ) : (
              <span
                className={`text-xs ${
                  validationState === 'invalid'
                    ? 'text-red-300'
                    : validationState === 'valid'
                      ? 'text-emerald-300'
                      : 'text-[--color-text-muted]'
                }`}
              >
                {getValidationMessage()}
              </span>
            )}
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2">
            {inputValue && (
              <button
                onClick={handleClear}
                className="
                  px-3 py-1.5 rounded-lg
                  text-xs text-[--color-text-muted]
                  hover:text-[--color-text-secondary]
                  hover:bg-white/5
                  transition-colors
                "
              >
                Clear
              </button>
            )}

            <button
              onClick={handleSave}
              disabled={!isDirty || validationState === 'invalid'}
              className={`
                px-4 py-1.5 rounded-lg
                text-xs font-medium
                transition-all duration-200
                ${
                  isDirty && validationState !== 'invalid'
                    ? 'bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 border border-amber-500/30'
                    : 'bg-[--color-surface] text-[--color-text-muted] border border-[--color-border-subtle] cursor-not-allowed'
                }
              `}
            >
              {isSaved ? 'Saved' : 'Save'}
            </button>
          </div>
        </div>
      </div>

      {/* OpenRouter Link Card */}
      <button
        onClick={openOpenRouter}
        className="
          w-full p-4 rounded-xl
          bg-[--color-surface]/30
          border border-[--color-border-subtle]
          hover:border-[--color-border]
          hover:bg-[--color-surface]/50
          transition-all duration-200
          text-left group
        "
      >
        <div className="flex items-center gap-3">
          <div
            className="
              w-10 h-10 rounded-xl
              bg-gradient-to-br from-violet-500/10 to-blue-500/10
              border border-violet-500/20
              flex items-center justify-center
              group-hover:border-violet-500/30
              transition-colors
            "
          >
            <ExternalLink className="w-4.5 h-4.5 text-violet-400" />
          </div>

          <div className="flex-1 min-w-0">
            <div className="text-sm font-medium text-[--color-text-primary] group-hover:text-violet-200 transition-colors">
              Get an API Key
            </div>
            <div className="text-xs text-[--color-text-muted]">
              Create or manage your keys at openrouter.ai
            </div>
          </div>

          <div className="text-xs text-[--color-text-muted] opacity-0 group-hover:opacity-100 transition-opacity">
            Open
          </div>
        </div>
      </button>

      {/* Security note */}
      <div
        className="
          flex items-start gap-3 p-3 rounded-xl
          bg-[--color-surface]/20
          border border-[--color-border-subtle]
        "
      >
        <Shield className="w-4 h-4 text-[--color-text-muted] flex-shrink-0 mt-0.5" />
        <p className="text-[11px] text-[--color-text-muted] leading-relaxed">
          Your API key is stored locally on your device and is never sent to any servers
          other than OpenRouter. It is used only for AI-powered editing features.
        </p>
      </div>
    </div>
  )
}
