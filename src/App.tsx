import { Check, Blocks, Pencil, Settings } from 'lucide-react'
import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Dashboard } from './components/Dashboard'
import { useActiveTheme } from './plugins/hooks'
import { Slot } from './plugins/Slot'
import { ThemeApplier } from './plugins/ThemeApplier'
import { migratePluginKeys } from './plugins/registry'
import {
  DEFAULT_FONT_FAMILY,
  FONT_FAMILY_KEY,
  normalizeFontFamily,
  type FontFamily,
} from './config/preferences'
import type { ThemeMode } from './config/theme'
import { useBackground } from './hooks/useBackground'
import type { BackgroundControls } from './hooks/useBackground'
import { useLazyComponent } from './hooks/useLazyComponent'
import { useStoredState } from './hooks/useLocalStorage'
import { applyFontFamily } from './lib/webFonts'

const loadSettingsPanel = () =>
  import('./components/SettingsPanel').then((m) => ({ default: m.SettingsPanel }))
const loadPluginManager = () =>
  import('./plugins/PluginManager').then((m) => ({ default: m.PluginManager }))

function ChromeIconButton({
  label,
  onClick,
  onPreload,
  children,
}: {
  label: string
  onClick: () => void
  onPreload?: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onPreload}
      onFocus={onPreload}
      className="chrome-button rounded-full border p-2.5 shadow-lg transition"
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}

type ActiveModal = 'settings' | 'plugins' | null

/** Overlay shown while a lazily-imported modal chunk is loading. */
function OverlayFallback({ onClose }: { onClose: () => void }) {
  return (
    <div className="settings-dialog fixed inset-0 z-50" role="dialog" aria-modal="true">
      <div className="settings-backdrop absolute inset-0 backdrop-blur-sm" onClick={onClose} />
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4 sm:p-6">
        <div className="chrome-panel settings-panel settings-surface pointer-events-auto h-[620px] w-[780px] max-h-[85vh] max-w-[92vw] overflow-hidden rounded-3xl border shadow-2xl" />
      </div>
    </div>
  )
}

function SettingsButton({
  open,
  onOpen,
  onClose,
  theme,
  onThemeChange,
  fontFamily,
  onFontFamilyChange,
  background,
}: {
  open: boolean
  onOpen: () => void
  onClose: () => void
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
  fontFamily: FontFamily
  onFontFamilyChange: (font: FontFamily) => void
  background: BackgroundControls
}) {
  const { component: SettingsPanelComponent, request: preload } = useLazyComponent(loadSettingsPanel)
  const handleOpen = useCallback(() => {
    preload()
    onOpen()
  }, [onOpen, preload])

  return (
    <>
      <ChromeIconButton label="Settings" onClick={handleOpen} onPreload={preload}>
        <Settings className="h-4 w-4" />
      </ChromeIconButton>
      {open &&
        (SettingsPanelComponent ? (
          <SettingsPanelComponent
            theme={theme}
            onThemeChange={onThemeChange}
            fontFamily={fontFamily}
            onFontFamilyChange={onFontFamilyChange}
            background={background}
            onClose={onClose}
          />
        ) : (
          <OverlayFallback onClose={onClose} />
        ))}
    </>
  )
}

function PluginsButton({
  open,
  onOpen,
  onClose,
}: {
  open: boolean
  onOpen: () => void
  onClose: () => void
}) {
  const { component: PluginManagerComponent, request: preload } = useLazyComponent(loadPluginManager)
  const handleOpen = useCallback(() => {
    preload()
    onOpen()
  }, [onOpen, preload])

  return (
    <>
      <ChromeIconButton label="Plugins" onClick={handleOpen} onPreload={preload}>
        <Blocks className="h-4 w-4" />
      </ChromeIconButton>
      {open &&
        (PluginManagerComponent ? (
          <PluginManagerComponent onClose={onClose} />
        ) : (
          <OverlayFallback onClose={onClose} />
        ))}
    </>
  )
}

export default function App() {
  const [theme, setTheme] = useStoredState<ThemeMode>('homepage-theme', 'system')
  const [fontFamily, setFontFamily, fontHydrated] = useStoredState<FontFamily>(
    FONT_FAMILY_KEY,
    DEFAULT_FONT_FAMILY,
  )
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const dark = theme === 'dark' || (theme === 'system' && systemDark)

  const { activeTheme, activeThemeId, activeThemeHydrated } = useActiveTheme()
  const wallpaperEnabled =
    activeThemeHydrated &&
    (activeThemeId === 'default' || (activeTheme !== null && activeTheme.supportsWallpaper !== false))
  const background = useBackground(wallpaperEnabled)
  const { bg, backgroundSrc } = background

  const [isEditing, setIsEditing] = useState(false)
  const [activeModal, setActiveModal] = useState<ActiveModal>(null)
  const closeModal = useCallback(() => setActiveModal(null), [])
  const openSettings = useCallback(() => setActiveModal('settings'), [])
  const openPlugins = useCallback(() => setActiveModal('plugins'), [])

  useEffect(() => {
    // `webFonts.ts` already applied the stored value at boot. This effect only
    // has to react to later changes — and it must wait for hydration, because
    // before that `fontFamily` is still the default and applying it would
    // overwrite the value boot just resolved (visible as a flash of the system
    // stack for an Inter user).
    if (!fontHydrated) return
    // A storage/extension failure must not surface as an unhandled rejection.
    void applyFontFamily(normalizeFontFamily(fontFamily)).catch(() => {})
  }, [fontFamily, fontHydrated])

  useEffect(() => {
    // One-time rewrite of legacy widget keys (e.g. gauge:deepseek-balance) to plugin ids.
    migratePluginKeys().catch(() => {})
  }, [])

  useEffect(() => {
    const root = window.document.documentElement
    if (dark) {
      root.classList.add('dark')
    } else {
      root.classList.remove('dark')
    }
  }, [dark])

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event: MediaQueryListEvent) => setSystemDark(event.matches)
    setSystemDark(media.matches)
    media.addEventListener('change', handleChange)
    return () => media.removeEventListener('change', handleChange)
  }, [])

  return (
    <>
      {wallpaperEnabled && (
        <>
          <div
            className="app-wallpaper fixed inset-0 bg-cover bg-center bg-no-repeat"
            style={{
              backgroundColor: '#121826',
              backgroundImage: backgroundSrc ? `url(${backgroundSrc})` : undefined,
            }}
          />
          <div
            className="app-wallpaper-overlay pointer-events-none fixed inset-0"
            style={{
              background: `radial-gradient(ellipse at 50% 0%, rgba(0,0,0,${Math.max(0.1, bg.overlay - 0.15)}) 0%, rgba(0,0,0,${bg.overlay}) 70%)`,
            }}
          />
        </>
      )}

      <ThemeApplier />
      <div className="relative">
        <div className="app-toolbar absolute right-5 top-5 z-50 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsEditing((value) => !value)}
            aria-pressed={isEditing}
            className={[
              'chrome-button rounded-full border p-2.5 shadow-lg transition',
              isEditing
                ? 'chrome-button-active border-white/25'
                : 'text-white/80',
            ].join(' ')}
            aria-label={isEditing ? 'Done editing' : 'Edit widgets'}
            title={isEditing ? 'Done' : 'Edit widgets'}
          >
            {isEditing ? <Check className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          </button>

          <SettingsButton
            open={activeModal === 'settings'}
            onOpen={openSettings}
            onClose={closeModal}
            theme={theme}
            onThemeChange={setTheme}
            fontFamily={fontFamily}
            onFontFamilyChange={setFontFamily}
            background={background}
          />
          <PluginsButton
            open={activeModal === 'plugins'}
            onOpen={openPlugins}
            onClose={closeModal}
          />
        </div>

        <div className="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-24">
          <div className="w-full max-w-5xl">
            <div className="mx-auto mb-4 max-w-3xl">
              <Slot name="hero.clock" />
            </div>
            <div className="mx-auto mb-10 max-w-2xl">
              <Slot name="hero.search" />
            </div>
            <Dashboard isEditing={isEditing} />
          </div>
        </div>
      </div>
    </>
  )
}
