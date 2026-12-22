interface ToggleProps {
  checked: boolean
  onChange: (checked: boolean) => void
  id?: string
  ariaLabel?: string
  ariaLabelledBy?: string
  disabled?: boolean
}

export function Toggle({
  checked,
  onChange,
  id,
  ariaLabel,
  ariaLabelledBy,
  disabled = false,
}: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-labelledby={ariaLabelledBy}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="toggle-track relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        aria-hidden="true"
        className={[
          'toggle-thumb absolute left-0.5 top-0.5 h-4 w-4 rounded-full transition-transform',
          checked ? 'translate-x-4' : 'translate-x-0',
        ].join(' ')}
      />
    </button>
  )
}
