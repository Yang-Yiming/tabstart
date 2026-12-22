import { Check } from 'lucide-react'
import { useId, type ReactNode } from 'react'
import { Toggle } from '../Toggle'

export const settingsInputClass =
  'h-9 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-3 text-sm text-[var(--panel-text)] placeholder:text-[var(--panel-text-muted)] transition hover:border-[var(--panel-border-strong)] focus:border-[var(--panel-accent)]'

export const settingsSelectClass =
  'h-9 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-3 text-sm text-[var(--panel-text)] transition hover:border-[var(--panel-border-strong)] focus:border-[var(--panel-accent)]'

export const settingsTextareaClass =
  'w-full rounded-lg border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-3 py-2 font-mono text-xs leading-5 text-[var(--panel-text)] placeholder:text-[var(--panel-text-muted)] transition hover:border-[var(--panel-border-strong)] focus:border-[var(--panel-accent)]'

export const settingsButtonSecondaryClass =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-3 text-xs font-medium text-[var(--panel-text)] transition hover:border-[var(--panel-border-strong)] hover:bg-[var(--panel-control-hover-bg)] disabled:cursor-not-allowed disabled:opacity-40'

export const settingsButtonPrimaryClass =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--panel-accent-border)] bg-[var(--panel-accent-soft)] px-3 text-xs font-medium text-[var(--panel-accent)] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40'

export const settingsButtonGhostClass =
  'inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-3 text-xs font-medium text-[var(--panel-text-secondary)] transition hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)] disabled:cursor-not-allowed disabled:opacity-40'

export const settingsIconButtonClass =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--panel-text-muted)] transition hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)] disabled:cursor-not-allowed disabled:opacity-35'

export const settingsDangerIconButtonClass =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[var(--panel-text-muted)] transition hover:bg-[var(--panel-danger-soft)] hover:text-[var(--panel-danger)] disabled:cursor-not-allowed disabled:opacity-35'

export const settingsCloseButtonClass =
  'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[var(--panel-text-muted)] transition hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]'

interface SettingsSectionProps {
  title?: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
}

export function SettingsSection({
  title,
  description,
  icon,
  action,
  children,
  className,
}: SettingsSectionProps) {
  const hasHeader = Boolean(title || description || action)

  return (
    <section className={className}>
      {hasHeader && (
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <div className="flex items-center gap-2">
                {icon && <span className="shrink-0 text-[var(--panel-text-muted)]">{icon}</span>}
                <h4 className="text-sm font-semibold text-[var(--panel-text)]">{title}</h4>
              </div>
            )}
            {description && (
              <p
                className={[
                  title ? 'mt-1' : '',
                  'text-xs leading-5 text-[var(--panel-text-muted)]',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {description}
              </p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

interface SettingsCardProps {
  children: ReactNode
  divided?: boolean
  className?: string
}

export function SettingsCard({ children, divided = true, className }: SettingsCardProps) {
  return (
    <div
      className={[
        'rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-card-bg)]',
        divided ? 'divide-y divide-[var(--panel-border)]' : 'p-4',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  )
}

export interface SettingsRowControlIds {
  controlId: string
  labelId: string
}

interface SettingsRowProps {
  label: string
  description?: string
  layout?: 'inline' | 'stacked'
  headerAction?: ReactNode
  htmlFor?: string
  children: ReactNode | ((ids: SettingsRowControlIds) => ReactNode)
  className?: string
}

export function SettingsRow({
  label,
  description,
  layout = 'inline',
  headerAction,
  htmlFor,
  children,
  className,
}: SettingsRowProps) {
  const generatedId = useId()
  const controlId = htmlFor ?? `${generatedId}-control`
  const labelId = `${generatedId}-label`
  const isLabelBound = typeof children === 'function' || htmlFor !== undefined
  const content = typeof children === 'function' ? children({ controlId, labelId }) : children

  const titleNode = isLabelBound ? (
    <label
      id={labelId}
      htmlFor={controlId}
      className="block cursor-pointer text-sm font-medium text-[var(--panel-text)]"
    >
      {label}
    </label>
  ) : (
    <div id={labelId} className="text-sm font-medium text-[var(--panel-text)]">
      {label}
    </div>
  )

  if (layout === 'stacked') {
    return (
      <div className={['flex flex-col gap-3 px-4 py-3.5', className].filter(Boolean).join(' ')}>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {titleNode}
            {description && (
              <p className="mt-0.5 text-xs leading-5 text-[var(--panel-text-muted)]">
                {description}
              </p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
        <div>{content}</div>
      </div>
    )
  }

  return (
    <div
      className={['flex items-center justify-between gap-6 px-4 py-3.5', className]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="min-w-0 flex-1">
        {titleNode}
        {description && (
          <p className="mt-0.5 text-xs leading-5 text-[var(--panel-text-muted)]">{description}</p>
        )}
      </div>
      <div className="shrink-0">{content}</div>
    </div>
  )
}

interface SettingsToggleRowProps {
  label: string
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
  disabled?: boolean
}

export function SettingsToggleRow({
  label,
  description,
  checked,
  onChange,
  disabled,
}: SettingsToggleRowProps) {
  return (
    <SettingsRow label={label} description={description}>
      {({ controlId, labelId }) => (
        <Toggle
          id={controlId}
          ariaLabelledBy={labelId}
          checked={checked}
          onChange={onChange}
          disabled={disabled}
        />
      )}
    </SettingsRow>
  )
}

interface SettingsOptionCardProps {
  title: string
  description?: string
  icon?: ReactNode
  selected: boolean
  onClick: () => void
  role?: 'radio' | 'button'
  pressed?: boolean
  align?: 'left' | 'center'
  surface?: 'card' | 'control'
  className?: string
}

export function SettingsOptionCard({
  title,
  description,
  icon,
  selected,
  onClick,
  role = 'radio',
  pressed,
  align = 'left',
  surface = 'card',
  className,
}: SettingsOptionCardProps) {
  const interactiveProps =
    role === 'radio'
      ? { role: 'radio' as const, 'aria-checked': selected }
      : pressed !== undefined
        ? { 'aria-pressed': pressed }
        : {}

  const idleSurfaceClass =
    surface === 'control' ? 'bg-[var(--panel-control-bg)]' : 'bg-[var(--panel-card-bg)]'

  const stateClass = selected
    ? 'border-[var(--panel-accent-border)] bg-[var(--panel-accent-soft)] text-[var(--panel-text)]'
    : `border-[var(--panel-border)] ${idleSurfaceClass} text-[var(--panel-text)] hover:border-[var(--panel-border-strong)] hover:bg-[var(--panel-control-hover-bg)]`

  if (align === 'center') {
    return (
      <button
        type="button"
        onClick={onClick}
        {...interactiveProps}
        className={[
          'flex min-h-20 flex-col items-center justify-center gap-1.5 rounded-2xl border p-3 text-center transition',
          stateClass,
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        {icon && (
          <span className={selected ? 'text-[var(--panel-accent)]' : 'text-[var(--panel-text-muted)]'}>
            {icon}
          </span>
        )}
        <span className="text-xs font-medium">{title}</span>
      </button>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      {...interactiveProps}
      className={[
        'flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition',
        stateClass,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {icon ? (
        <>
          <div className="flex w-full items-center justify-between gap-2">
            <span
              className={
                selected ? 'text-[var(--panel-accent)]' : 'text-[var(--panel-text-muted)]'
              }
            >
              {icon}
            </span>
            {selected && (
              <Check className="h-3.5 w-3.5 shrink-0 text-[var(--panel-accent)]" aria-hidden="true" />
            )}
          </div>
          <div>
            <span className="block text-sm font-medium text-[var(--panel-text)]">{title}</span>
            {description && (
              <span className="mt-0.5 block text-xs leading-4 text-[var(--panel-text-muted)]">
                {description}
              </span>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-sm font-medium text-[var(--panel-text)]">{title}</span>
            {selected && (
              <Check className="h-3.5 w-3.5 shrink-0 text-[var(--panel-accent)]" aria-hidden="true" />
            )}
          </div>
          {description && (
            <span className="block text-xs leading-4 text-[var(--panel-text-muted)]">
              {description}
            </span>
          )}
        </>
      )}
    </button>
  )
}

export function SettingsEmptyState({ text, className }: { text: string; className?: string }) {
  return (
    <div
      className={[
        'rounded-2xl border border-dashed border-[var(--panel-border-dashed)] bg-[var(--panel-card-bg)] px-6 py-8 text-center text-xs leading-5 text-[var(--panel-text-muted)]',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {text}
    </div>
  )
}
