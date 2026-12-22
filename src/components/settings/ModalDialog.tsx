import { Suspense, useEffect, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useMountReveal } from '../../hooks/useMountReveal'
import { ThemeSurface } from '../ThemeSurface'

interface ModalDialogProps {
  onClose: () => void
  labelledBy?: string
  ariaLabel?: string
  panelClassName?: string
  children: ReactNode
}

/**
 * Shared centered modal shell for Settings and Plugin Manager.
 *
 * Portaled to `document.body` so ancestor `backdrop-filter` layers cannot break
 * fixed positioning, locks body scroll while open, and respects
 * `event.defaultPrevented` on `Escape` so inline editors can cancel themselves
 * without dismissing the entire dialog.
 */
export function ModalDialog({
  onClose,
  labelledBy,
  ariaLabel,
  panelClassName,
  children,
}: ModalDialogProps) {
  const revealed = useMountReveal()

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.isComposing) {
        onClose()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [])

  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      className="settings-dialog fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : ariaLabel}
    >
      <div
        className={[
          'settings-backdrop absolute inset-0 backdrop-blur-sm transition-opacity duration-200 ease-out motion-reduce:transition-none',
          revealed ? 'opacity-100' : 'opacity-0',
        ].join(' ')}
        onClick={onClose}
      />

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 sm:p-6">
        <div
          className={[
            'pointer-events-auto h-[620px] w-[780px] max-h-[85vh] max-w-[92vw]',
            'transition-[opacity,transform] duration-200 ease-out motion-reduce:scale-100 motion-reduce:transition-none',
            revealed ? 'scale-100 opacity-100' : 'scale-[0.98] opacity-0',
          ].join(' ')}
        >
          <Suspense
            fallback={
              <div className="chrome-panel settings-panel settings-surface h-full w-full overflow-hidden rounded-3xl border shadow-2xl" />
            }
          >
            <ThemeSurface
              fallbackClassName="chrome-panel settings-panel"
              className={[
                'settings-surface flex h-full w-full overflow-hidden rounded-3xl border shadow-2xl',
                panelClassName,
              ]
                .filter(Boolean)
                .join(' ')}
            >
              {children}
            </ThemeSurface>
          </Suspense>
        </div>
      </div>
    </div>,
    document.body,
  )
}
