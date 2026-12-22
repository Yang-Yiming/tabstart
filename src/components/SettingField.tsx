import { useState } from 'react'
import type { WidgetSettingField } from '../plugins/types'
import {
  SettingsRow,
  SettingsToggleRow,
  settingsInputClass,
  settingsSelectClass,
  settingsTextareaClass,
} from './settings/SettingsPrimitives'
import {
  commitNumberBlur,
  parseNumberChange,
  sanitizeStoredNumber,
} from './settings/numberInput'

interface SettingFieldProps {
  field: WidgetSettingField
  value: unknown
  onChange: (value: boolean | string | number) => void
}

function NumberSettingInput({
  id,
  value,
  fallback,
  min,
  max,
  step,
  onChange,
}: {
  id: string
  value: unknown
  fallback: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
}) {
  const bounds = { min, max }
  const committed = sanitizeStoredNumber(value, fallback, bounds)
  const [draft, setDraft] = useState<string | null>(null)

  const displayValue = draft ?? String(committed)

  return (
    <input
      id={id}
      type="number"
      value={displayValue}
      min={min}
      max={max}
      step={step}
      onChange={(event) => {
        const raw = event.target.value
        setDraft(raw)
        const parsed = parseNumberChange(raw, bounds)
        if (parsed !== null) {
          onChange(parsed)
        }
      }}
      onBlur={() => {
        if (draft === null) return
        const resolved = commitNumberBlur(draft, committed, bounds)
        setDraft(null)
        if (resolved !== committed) {
          onChange(resolved)
        }
      }}
      className={`${settingsInputClass} w-24 text-right font-mono tabular-nums`}
    />
  )
}

export function SettingField({ field, value, onChange }: SettingFieldProps) {
  if (field.type === 'boolean') {
    return (
      <SettingsToggleRow
        label={field.label}
        description={field.description}
        checked={Boolean(value)}
        onChange={onChange}
      />
    )
  }

  return (
    <SettingsRow
      label={field.label}
      description={field.description}
      layout={field.type === 'json' ? 'stacked' : 'inline'}
    >
      {({ controlId }) => {
        if (field.type === 'select') {
          return (
            <select
              id={controlId}
              value={String(value ?? field.default)}
              onChange={(event) => onChange(event.target.value)}
              className={`${settingsSelectClass} min-w-[140px] max-w-[220px]`}
            >
              {field.options.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )
        }

        if (field.type === 'number') {
          return (
            <NumberSettingInput
              id={controlId}
              value={value}
              fallback={field.default}
              min={field.min}
              max={field.max}
              step={field.step}
              onChange={onChange}
            />
          )
        }

        if (field.type === 'text') {
          return (
            <input
              id={controlId}
              type="text"
              value={String(value ?? field.default)}
              onChange={(event) => onChange(event.target.value)}
              className={`${settingsInputClass} w-52 max-w-full`}
            />
          )
        }

        if (field.type === 'password') {
          return (
            <input
              id={controlId}
              type="password"
              value={String(value ?? field.default)}
              onChange={(event) => onChange(event.target.value)}
              className={`${settingsInputClass} w-52 max-w-full`}
              autoComplete="off"
              spellCheck={false}
            />
          )
        }

        return (
          <textarea
            id={controlId}
            value={String(value ?? field.default)}
            onChange={(event) => onChange(event.target.value)}
            rows={field.rows ?? 5}
            spellCheck={false}
            className={`${settingsTextareaClass} resize-y`}
          />
        )
      }}
    </SettingsRow>
  )
}
