import {
  ChevronRight,
  Clock3,
  Folder,
  Globe,
  Image,
  LayoutGrid,
  Link,
  Maximize2,
  Monitor,
  Moon,
  Palette,
  Plus,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SunMoon,
  Type,
  Upload,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import {
  CLOCK_LOCALE_OPTIONS,
  CLOCK_SETTINGS_KEY,
  DASHBOARD_SETTINGS_KEY,
  DEFAULT_CLOCK_SETTINGS,
  DEFAULT_DASHBOARD_SETTINGS,
  DEFAULT_SEARCH_SETTINGS,
  FONT_FAMILY_OPTIONS,
  formatShortcut,
  normalizeClockSettings,
  normalizeDashboardSettings,
  normalizeSearchSettings,
  SEARCH_SETTINGS_KEY,
  shortcutEquals,
  type ClockSettings,
  type DashboardSettings,
  type FontFamily,
  type SearchEngineItem,
  type SearchEngineShortcut,
  type SearchSettings,
} from '../config/preferences'
import {
  DEFAULT_SEARCH_ENGINE,
  SEARCH_ENGINE_ORDER,
  SEARCH_ENGINES,
  SEARCH_ENGINE_STORAGE_KEY,
  type SearchEngineKey,
} from '../config/search'
import type { ThemeMode } from '../config/theme'
import type { BackgroundControls } from '../hooks/useBackground'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { useActiveTheme, useWidgets } from '../plugins/hooks'
import { groupWidgets, useEnabledPlugins } from '../plugins/registry'
import type { WidgetSettingsSchema } from '../plugins/types'
import { useWidgetSettings } from '../plugins/widgetSettings'
import { SettingField } from './SettingField'
import { ModalDialog } from './settings/ModalDialog'
import {
  SettingsCard,
  SettingsEmptyState,
  SettingsOptionCard,
  SettingsRow,
  SettingsSection,
  SettingsToggleRow,
  settingsButtonGhostClass,
  settingsButtonPrimaryClass,
  settingsButtonSecondaryClass,
  settingsCloseButtonClass,
  settingsDangerIconButtonClass,
  settingsInputClass,
  settingsSelectClass,
} from './settings/SettingsPrimitives'

interface SettingsPanelProps {
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
  fontFamily: FontFamily
  onFontFamilyChange: (font: FontFamily) => void
  background: BackgroundControls
  onClose: () => void
}

interface Category {
  id: 'general' | 'appearance' | 'widgets'
  name: string
  icon: ReactNode
}

interface SettingsEntry {
  key: string
  groupName: string
  label: string
  schema: WidgetSettingsSchema | null
}

interface SidebarGroup {
  groupName: string
  entries: SettingsEntry[]
}

const themeOptions: Array<{
  value: ThemeMode
  label: string
  description: string
  icon: ReactNode
}> = [
  { value: 'light', label: '明亮', description: '始终使用明亮外观', icon: <Sun className="h-4 w-4" /> },
  { value: 'dark', label: '黑暗', description: '始终使用黑暗外观', icon: <Moon className="h-4 w-4" /> },
  { value: 'system', label: '跟随系统', description: '自动匹配系统设置', icon: <Monitor className="h-4 w-4" /> },
]

const categories: Category[] = [
  { id: 'general', name: 'General', icon: <SlidersHorizontal className="h-4 w-4" /> },
  { id: 'appearance', name: 'Appearance', icon: <Palette className="h-4 w-4" /> },
  { id: 'widgets', name: 'Widgets', icon: <LayoutGrid className="h-4 w-4" /> },
]

export function SettingsPanel({
  theme,
  onThemeChange,
  fontFamily,
  onFontFamilyChange,
  background,
  onClose,
}: SettingsPanelProps) {
  const titleId = useId()
  const [active, setActive] = useState<'general' | 'appearance' | 'widgets'>('general')
  const [widgetsOpen, setWidgetsOpen] = useState(false)
  const [activeWidgetKey, setActiveWidgetKey] = useState<string | null>(null)

  const { isEnabled } = useEnabledPlugins()
  const widgets = useWidgets()

  const sidebarGroups = useMemo<SidebarGroup[]>(() => {
    const withSettings = widgets.filter(
      (widget) => isEnabled(widget.id) && (widget.settings || widget.settingsComponent),
    )
    return groupWidgets(withSettings).map((group) => ({
      groupName: group.name,
      entries: group.plugins.map((widget) => ({
        key: widget.id,
        groupName: group.name,
        label: widget.name,
        schema: widget.settings ?? null,
      })),
    }))
  }, [isEnabled, widgets])

  const activeEntry = useMemo(
    () =>
      sidebarGroups
        .flatMap((group) => group.entries)
        .find((entry) => entry.key === activeWidgetKey) ?? null,
    [sidebarGroups, activeWidgetKey],
  )

  const selectCategory = (id: 'general' | 'appearance' | 'widgets') => {
    if (id === 'widgets') {
      if (active === 'widgets') {
        if (sidebarGroups.length > 0) {
          setWidgetsOpen((open) => !open)
        }
      } else {
        setActive('widgets')
        setWidgetsOpen(sidebarGroups.length > 0)
      }
    } else {
      setActive(id)
      setWidgetsOpen(false)
    }
  }

  useEffect(() => {
    if (active === 'widgets' && !activeEntry && sidebarGroups.length > 0) {
      setActiveWidgetKey(sidebarGroups[0].entries[0].key)
    }
  }, [active, activeEntry, sidebarGroups])

  const headerTitle =
    active === 'general'
      ? 'General'
      : active === 'appearance'
        ? 'Appearance'
        : (activeEntry?.label ?? 'Widgets')

  return (
    <ModalDialog onClose={onClose} labelledBy={titleId}>
      <aside
        className="w-48 shrink-0 overflow-y-auto border-r border-[var(--panel-border)] bg-[var(--panel-sidebar-bg)] p-4"
        aria-label="设置分类"
      >
        <h2
          id={titleId}
          className="mb-3 px-2.5 pt-0.5 text-sm font-semibold text-[var(--panel-text)]"
        >
          Settings
        </h2>
        <nav className="flex flex-col gap-1">
          {categories.map((category) => {
            const isCategoryActive = active === category.id
            const isWidgets = category.id === 'widgets'
            const hasWidgetEntries = sidebarGroups.length > 0

            return (
              <div key={category.id} className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => selectCategory(category.id)}
                  aria-current={isCategoryActive ? 'page' : undefined}
                  aria-expanded={isWidgets && hasWidgetEntries ? widgetsOpen : undefined}
                  className={[
                    'flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm font-medium transition',
                    isCategoryActive
                      ? 'bg-[var(--panel-active-bg)] text-[var(--panel-text)] shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-[var(--panel-border)]'
                      : 'text-[var(--panel-text-secondary)] hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]',
                  ].join(' ')}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className={
                        isCategoryActive
                          ? 'text-[var(--panel-accent)]'
                          : 'text-[var(--panel-text-muted)]'
                      }
                    >
                      {category.icon}
                    </span>
                    <span className="truncate">{category.name}</span>
                  </span>
                  {isWidgets && hasWidgetEntries && (
                    <ChevronRight
                      aria-hidden="true"
                      className={[
                        'h-3.5 w-3.5 shrink-0 text-[var(--panel-text-muted)] transition-transform duration-150',
                        widgetsOpen ? 'rotate-90' : '',
                      ].join(' ')}
                    />
                  )}
                </button>

                {isWidgets && widgetsOpen && hasWidgetEntries && (
                  <div className="ml-3.5 flex flex-col gap-0.5 border-l border-[var(--panel-border)] pl-2.5">
                    {sidebarGroups.map((group) =>
                      group.entries.length === 1 ? (
                        <SidebarWidgetButton
                          key={group.entries[0].key}
                          label={group.entries[0].label}
                          selected={
                            active === 'widgets' && activeEntry?.key === group.entries[0].key
                          }
                          onClick={() => {
                            setActive('widgets')
                            setActiveWidgetKey(group.entries[0].key)
                          }}
                        />
                      ) : (
                        <div key={group.groupName} className="mt-1.5 flex flex-col gap-0.5 first:mt-0">
                          <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium text-[var(--panel-text-muted)]">
                            <Folder className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{group.groupName}</span>
                          </div>
                          {group.entries.map((entry) => (
                            <SidebarWidgetButton
                              key={entry.key}
                              label={entry.label}
                              selected={active === 'widgets' && activeEntry?.key === entry.key}
                              onClick={() => {
                                setActive('widgets')
                                setActiveWidgetKey(entry.key)
                              }}
                            />
                          ))}
                        </div>
                      ),
                    )}
                  </div>
                )}
              </div>
            )
          })}
        </nav>
      </aside>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--panel-border)] px-6 py-4">
          <h3 className="truncate text-base font-semibold tracking-[-0.01em] text-[var(--panel-text)]">
            {headerTitle}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className={settingsCloseButtonClass}
            aria-label="关闭设置"
            title="关闭 (Esc)"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {active === 'general' ? (
            <GeneralSection />
          ) : active === 'appearance' ? (
            <AppearanceSection
              theme={theme}
              onThemeChange={onThemeChange}
              fontFamily={fontFamily}
              onFontFamilyChange={onFontFamilyChange}
              background={background}
            />
          ) : activeEntry ? (
            <WidgetSettingsSection key={activeEntry.key} entry={activeEntry} />
          ) : (
            <SettingsEmptyState text="没有可配置的 widget。" />
          )}
        </div>
      </div>
    </ModalDialog>
  )
}

function SidebarWidgetButton({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={selected ? 'page' : undefined}
      className={[
        'flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs font-medium transition',
        selected
          ? 'bg-[var(--panel-active-bg)] text-[var(--panel-text)] ring-1 ring-[var(--panel-border)]'
          : 'text-[var(--panel-text-secondary)] hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]',
      ].join(' ')}
    >
      <span
        aria-hidden="true"
        className={[
          'h-1.5 w-1.5 shrink-0 rounded-full transition-colors',
          selected ? 'bg-[var(--panel-accent)]' : 'bg-[var(--panel-border-strong)]',
        ].join(' ')}
      />
      <span className="truncate">{label}</span>
    </button>
  )
}

function GeneralSection() {
  return (
    <div className="space-y-6">
      <DashboardSection />
      <ClockSection />
      <SearchSection />
    </div>
  )
}

function DashboardSection() {
  const [rawSettings, setSettings] = useLocalStorage<DashboardSettings>(
    DASHBOARD_SETTINGS_KEY,
    DEFAULT_DASHBOARD_SETTINGS,
  )
  const settings = normalizeDashboardSettings(rawSettings)

  const update = (patch: Partial<DashboardSettings>) => {
    setSettings((prev) => ({
      ...DEFAULT_DASHBOARD_SETTINGS,
      ...normalizeDashboardSettings(prev),
      ...patch,
    }))
  }

  return (
    <SettingsSection
      title="仪表盘"
      description="主页网格与 widget 交互方式。"
      icon={<Maximize2 className="h-4 w-4" />}
    >
      <SettingsCard>
        <SettingsToggleRow
          label="放大角标按钮"
          description="悬停 widget 卡片时显示放大角标；关闭后仍可按住 ⌘/Ctrl 并点击卡片来放大。"
          checked={settings.showExpandButton}
          onChange={(value) => update({ showExpandButton: value })}
        />
      </SettingsCard>
    </SettingsSection>
  )
}

function ClockSection() {
  const [rawSettings, setSettings] = useLocalStorage<ClockSettings>(
    CLOCK_SETTINGS_KEY,
    DEFAULT_CLOCK_SETTINGS,
  )
  const settings = normalizeClockSettings(rawSettings)

  const update = (patch: Partial<ClockSettings>) => {
    setSettings((prev) => ({
      ...DEFAULT_CLOCK_SETTINGS,
      ...normalizeClockSettings(prev),
      ...patch,
    }))
  }

  return (
    <SettingsSection
      title="时钟"
      description="个性化主页顶部的时间显示。"
      icon={<Clock3 className="h-4 w-4" />}
    >
      <SettingsCard>
        <SettingsToggleRow
          label="12 小时制"
          description="关闭时使用 24 小时制显示时间。"
          checked={settings.hour12}
          onChange={(value) => update({ hour12: value })}
        />
        <SettingsToggleRow
          label="显示秒数"
          description="在时间中显示秒。"
          checked={settings.showSeconds}
          onChange={(value) => update({ showSeconds: value })}
        />
        <SettingsToggleRow
          label="显示日期"
          description="在时间下方显示日期与星期。"
          checked={settings.showDate}
          onChange={(value) => update({ showDate: value })}
        />
        <SettingsRow label="语言 / 地区" description="控制日期和时间的格式化方式。">
          {({ controlId }) => (
            <select
              id={controlId}
              value={settings.locale}
              onChange={(event) => update({ locale: event.target.value })}
              className={`${settingsSelectClass} min-w-[140px]`}
            >
              {CLOCK_LOCALE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  )
}

function SearchSection() {
  const [engineKey, setEngineKey] = useLocalStorage<string>(
    SEARCH_ENGINE_STORAGE_KEY,
    DEFAULT_SEARCH_ENGINE,
  )
  const [rawSettings, setSettings] = useLocalStorage<SearchSettings>(
    SEARCH_SETTINGS_KEY,
    DEFAULT_SEARCH_SETTINGS,
  )
  const settings = useMemo(() => normalizeSearchSettings(rawSettings), [rawSettings])
  const engines = settings.engines
  const [recordingKey, setRecordingKey] = useState<string | null>(null)
  const [shortcutError, setShortcutError] = useState<string | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [newEngineName, setNewEngineName] = useState('')
  const [newEngineUrl, setNewEngineUrl] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [presetId, setPresetId] = useState<SearchEngineKey | ''>('')

  const currentEngine = engines.some((item) => item.id === engineKey)
    ? engineKey
    : (engines[0]?.id ?? DEFAULT_SEARCH_ENGINE)

  const missingBuiltins = useMemo(
    () => SEARCH_ENGINE_ORDER.filter((id) => !engines.some((item) => item.id === id)),
    [engines],
  )

  const updateEngines = (next: SearchEngineItem[]) => {
    setSettings((prev) => {
      const normalized = normalizeSearchSettings(prev)
      return { ...normalized, engines: next }
    })
  }

  const addShortcut = useCallback(
    (id: string, shortcut: SearchEngineShortcut) => {
      setSettings((prev) => {
        const normalized = normalizeSearchSettings(prev)
        const existing = normalized.shortcuts[id] ?? []
        if (existing.some((item) => shortcutEquals(item, shortcut))) return prev
        return {
          ...normalized,
          shortcuts: {
            ...normalized.shortcuts,
            [id]: [...existing, shortcut],
          },
        }
      })
    },
    [setSettings],
  )

  const removeShortcut = useCallback(
    (id: string, shortcut: SearchEngineShortcut) => {
      setSettings((prev) => {
        const normalized = normalizeSearchSettings(prev)
        return {
          ...normalized,
          shortcuts: {
            ...normalized.shortcuts,
            [id]: (normalized.shortcuts[id] ?? []).filter(
              (item) => !shortcutEquals(item, shortcut),
            ),
          },
        }
      })
    },
    [setSettings],
  )

  const addCustomEngine = () => {
    const name = newEngineName.trim()
    const url = newEngineUrl.trim()
    if (!name || !url) {
      setAddError('请输入搜索引擎名称和 URL。')
      return
    }
    if (!/^https?:\/\//i.test(url)) {
      setAddError('URL 需要以 http:// 或 https:// 开头。')
      return
    }

    const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    const item: SearchEngineItem = { id, name, url, builtin: false }

    setSettings((prev) => {
      const normalized = normalizeSearchSettings(prev)
      return {
        ...normalized,
        engines: [...normalized.engines, item],
        shortcuts: {
          ...normalized.shortcuts,
          [id]: [],
        },
      }
    })

    setNewEngineName('')
    setNewEngineUrl('')
    setAddError(null)
    setAddOpen(false)
  }

  const addPresetEngine = () => {
    const id = presetId || missingBuiltins[0]
    if (!id) return

    setSettings((prev) => {
      const normalized = normalizeSearchSettings(prev)
      if (normalized.engines.some((item) => item.id === id)) return prev
      return {
        ...normalized,
        engines: [
          ...normalized.engines,
          {
            id,
            name: SEARCH_ENGINES[id].name,
            url: SEARCH_ENGINES[id].url,
            builtin: true,
          },
        ],
      }
    })

    setPresetId(missingBuiltins.filter((builtinId) => builtinId !== id)[0] ?? '')
  }

  const deleteEngine = (id: string) => {
    if (engines.length <= 1) return
    const remaining = engines.filter((item) => item.id !== id)

    if (currentEngine === id) {
      setEngineKey(remaining[0]?.id ?? DEFAULT_SEARCH_ENGINE)
    }

    updateEngines(remaining)
  }

  useEffect(() => {
    if (!recordingKey) return

    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault()
      e.stopPropagation()

      if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'Delete') {
        setRecordingKey(null)
        setShortcutError(null)
        return
      }

      if (
        e.key === 'Meta' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'Shift' ||
        e.key === 'CapsLock'
      ) {
        return
      }

      const shortcut: SearchEngineShortcut = {
        key: e.key.length === 1 ? e.key.toLowerCase() : e.key,
        mod: e.metaKey || e.ctrlKey,
        alt: e.altKey,
        shift: e.shiftKey,
      }

      if (!shortcut.mod && !shortcut.alt && !shortcut.shift) {
        setShortcutError('快捷键需要包含 ⌘/Ctrl、Alt 或 Shift。')
        return
      }

      if (shortcut.mod && !shortcut.alt && !shortcut.shift && shortcut.key.toLowerCase() === 'k') {
        setShortcutError('⌘K / Ctrl+K 已保留用于聚焦搜索栏。')
        return
      }

      const duplicate = settings.engines.find((item) => {
        const existing = settings.shortcuts[item.id] ?? []
        return existing.some((bound) => shortcutEquals(bound, shortcut))
      })

      if (duplicate) {
        setShortcutError(
          duplicate.id === recordingKey
            ? '该引擎已绑定此快捷键。'
            : `快捷键已被 ${duplicate.name} 使用。`,
        )
        return
      }

      addShortcut(recordingKey, shortcut)
      setRecordingKey(null)
      setShortcutError(null)
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => window.removeEventListener('keydown', onKeyDown, true)
  }, [addShortcut, recordingKey, settings.engines, settings.shortcuts])

  const handleAddKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter' && newEngineName.trim() && newEngineUrl.trim()) {
      event.preventDefault()
      addCustomEngine()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      event.stopPropagation()
      setAddOpen(false)
      setAddError(null)
    }
  }

  return (
    <SettingsSection
      title="搜索栏"
      description="管理搜索引擎列表、默认搜索引擎和快捷键。"
      icon={<Search className="h-4 w-4" />}
    >
      <SettingsCard>
        <SettingsRow label="默认搜索引擎" description="按回车键或 ⌘K 后使用的搜索引擎。">
          {({ controlId }) => (
            <select
              id={controlId}
              value={currentEngine}
              onChange={(event) => setEngineKey(event.target.value)}
              className={`${settingsSelectClass} min-w-[140px]`}
            >
              {engines.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          )}
        </SettingsRow>

        <SettingsRow
          layout="stacked"
          label="搜索引擎列表"
          description="点击快捷键按钮绑定组合键，删除不需要的引擎。"
          headerAction={
            <button
              type="button"
              onClick={() => {
                if (addOpen) {
                  setAddOpen(false)
                  setAddError(null)
                } else {
                  setAddOpen(true)
                  setAddError(null)
                  setPresetId(missingBuiltins[0] ?? '')
                }
              }}
              className={`${settingsButtonSecondaryClass} h-8 px-2.5`}
            >
              <Plus className="h-3.5 w-3.5" />
              {addOpen ? '收起' : '添加'}
            </button>
          }
        >
          <div className="space-y-3">
            {addOpen && (
              <div className="rounded-xl border border-dashed border-[var(--panel-border-dashed)] bg-[var(--panel-card-muted-bg)] p-3">
                {missingBuiltins.length > 0 && (
                  <div className="mb-2.5 flex items-center gap-2">
                    <select
                      value={presetId || missingBuiltins[0] || ''}
                      onChange={(event) => setPresetId(event.target.value as SearchEngineKey | '')}
                      aria-label="选择内置搜索引擎"
                      className={`${settingsSelectClass} min-w-0 flex-1`}
                    >
                      {missingBuiltins.map((id) => (
                        <option key={id} value={id}>
                          {SEARCH_ENGINES[id].name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={addPresetEngine}
                      className={`${settingsButtonSecondaryClass} shrink-0`}
                    >
                      添加内置
                    </button>
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <input
                    type="text"
                    value={newEngineName}
                    onChange={(event) => {
                      setNewEngineName(event.target.value)
                      if (addError) setAddError(null)
                    }}
                    onKeyDown={handleAddKeyDown}
                    placeholder="名称，例如 Baidu"
                    aria-label="搜索引擎名称"
                    className={settingsInputClass}
                  />
                  <input
                    type="text"
                    value={newEngineUrl}
                    onChange={(event) => {
                      setNewEngineUrl(event.target.value)
                      if (addError) setAddError(null)
                    }}
                    onKeyDown={handleAddKeyDown}
                    placeholder="搜索 URL，例如 https://www.baidu.com/s?wd="
                    aria-label="搜索引擎 URL"
                    className={settingsInputClass}
                  />
                  <button
                    type="button"
                    onClick={addCustomEngine}
                    disabled={!newEngineName.trim() || !newEngineUrl.trim()}
                    className={settingsButtonPrimaryClass}
                  >
                    添加自定义引擎
                  </button>
                </div>

                {addError && (
                  <p className="mt-2 text-xs text-[var(--panel-warning)]">{addError}</p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2">
              {engines.map((item) => {
                const shortcuts = settings.shortcuts[item.id] ?? []
                const recording = recordingKey === item.id
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-[var(--panel-border)] bg-[var(--panel-card-muted-bg)] px-3.5 py-3"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--panel-border)] bg-[var(--panel-control-bg)] text-sm font-semibold text-[var(--panel-text)]">
                        {item.name.trim().charAt(0).toUpperCase() || '?'}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-[var(--panel-text)]">
                            {item.name}
                          </span>
                          {item.builtin && (
                            <span className="shrink-0 rounded-full border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-2 py-0.5 text-[10px] font-medium text-[var(--panel-text-muted)]">
                              内置
                            </span>
                          )}
                        </div>
                        <div className="truncate text-xs text-[var(--panel-text-muted)]">
                          {item.url}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteEngine(item.id)}
                        disabled={engines.length <= 1}
                        className={settingsDangerIconButtonClass}
                        aria-label={`删除 ${item.name}`}
                        title={engines.length <= 1 ? '至少保留一个搜索引擎' : `删除 ${item.name}`}
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                      {shortcuts.map((shortcut) => (
                        <span
                          key={`${shortcut.key}-${shortcut.mod}-${shortcut.alt}-${shortcut.shift}`}
                          className="inline-flex items-center gap-1 rounded-full border border-[var(--panel-border)] bg-[var(--panel-control-bg)] py-1 pl-2.5 pr-1.5 font-mono text-xs text-[var(--panel-text)]"
                        >
                          {formatShortcut(shortcut)}
                          <button
                            type="button"
                            onClick={() => removeShortcut(item.id, shortcut)}
                            className="rounded-full p-0.5 text-[var(--panel-text-muted)] transition hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]"
                            aria-label={`移除 ${item.name} 的快捷键 ${formatShortcut(shortcut)}`}
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                      <button
                        type="button"
                        onClick={() => {
                          if (recording) {
                            setRecordingKey(null)
                            setShortcutError(null)
                          } else {
                            setRecordingKey(item.id)
                            setShortcutError(null)
                          }
                        }}
                        className={[
                          'rounded-full border px-2.5 py-1 text-xs font-medium transition',
                          recording
                            ? 'border-[var(--panel-accent-border)] bg-[var(--panel-accent-soft)] text-[var(--panel-accent)]'
                            : 'border-dashed border-[var(--panel-border-dashed)] bg-transparent text-[var(--panel-text-secondary)] hover:border-[var(--panel-border-strong)] hover:text-[var(--panel-text)]',
                        ].join(' ')}
                      >
                        {recording
                          ? '按下组合键...'
                          : shortcuts.length === 0
                            ? '绑定快捷键'
                            : '添加快捷键'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>

            {shortcutError && (
              <p className="text-xs text-[var(--panel-warning)]">{shortcutError}</p>
            )}
          </div>
        </SettingsRow>
      </SettingsCard>
    </SettingsSection>
  )
}

function AppearanceSection({
  theme,
  onThemeChange,
  fontFamily,
  onFontFamilyChange,
  background,
}: {
  theme: ThemeMode
  onThemeChange: (theme: ThemeMode) => void
  fontFamily: FontFamily
  onFontFamilyChange: (font: FontFamily) => void
  background: BackgroundControls
}) {
  const { themes, activeThemeId, setActiveThemeId } = useActiveTheme()
  const activeTheme = themes.find((item) => item.id === activeThemeId)

  return (
    <div className="space-y-6">
      <SettingsSection
        title="字体"
        description="界面使用的字体系列。系统字体无需联网，加载更快。"
        icon={<Type className="h-4 w-4" />}
      >
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="字体">
          {FONT_FAMILY_OPTIONS.map((option) => (
            <SettingsOptionCard
              key={option.value}
              title={option.label}
              description={option.description}
              selected={fontFamily === option.value}
              onClick={() => onFontFamilyChange(option.value)}
            />
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        title="主题"
        description="选择界面的明暗外观。"
        icon={<SunMoon className="h-4 w-4" />}
      >
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="主题">
          {themeOptions.map((option) => (
            <SettingsOptionCard
              key={option.value}
              title={option.label}
              description={option.description}
              icon={option.icon}
              selected={theme === option.value}
              onClick={() => onThemeChange(option.value)}
              className="min-h-24"
            />
          ))}
        </div>
      </SettingsSection>

      <SettingsSection
        title="插件主题"
        description="选择由插件注册的整页视觉主题。"
        icon={<Sparkles className="h-4 w-4" />}
      >
        <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="插件主题">
          <SettingsOptionCard
            title="Default"
            description="项目默认玻璃风格"
            selected={activeThemeId === 'default'}
            onClick={() => setActiveThemeId('default')}
          />

          {themes.map((item) => (
            <SettingsOptionCard
              key={item.id}
              title={item.name}
              description={item.description}
              selected={activeThemeId === item.id}
              onClick={() => setActiveThemeId(item.id)}
            />
          ))}
        </div>
      </SettingsSection>

      <WallpaperSection
        background={background}
        disabled={activeTheme?.supportsWallpaper === false}
      />
    </div>
  )
}

function WallpaperSection({
  background,
  disabled,
}: {
  background: BackgroundControls
  disabled: boolean
}) {
  const { backgroundSrc, fileInputRef, handleFileChange, applyUrl, applyBing } = background
  const [urlOpen, setUrlOpen] = useState(false)
  const [urlValue, setUrlValue] = useState('')

  const applyUrlInput = () => {
    if (!urlValue.trim()) return
    applyUrl(urlValue)
    setUrlValue('')
    setUrlOpen(false)
  }

  return (
    <SettingsSection
      title="壁纸"
      description={
        disabled
          ? '当前平面主题不使用壁纸；切换到其他主题后可继续编辑。'
          : '选择启动页的背景图片。'
      }
      icon={<Image className="h-4 w-4" />}
    >
      {!disabled && (
        <SettingsCard divided={false} className="space-y-3">
          <div className="h-28 overflow-hidden rounded-xl border border-[var(--panel-border)] bg-[var(--panel-card-muted-bg)]">
            {backgroundSrc ? (
              <div
                className="h-full w-full bg-cover bg-center"
                style={{ backgroundImage: `url(${backgroundSrc})` }}
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[var(--panel-text-muted)]">
                当前没有背景图片
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <SettingsOptionCard
              role="button"
              align="center"
              surface="control"
              title="本地图片"
              icon={<Upload className="h-4 w-4" />}
              selected={false}
              onClick={() => fileInputRef.current?.click()}
              className="rounded-xl"
            />
            <SettingsOptionCard
              role="button"
              align="center"
              surface="control"
              title="在线链接"
              icon={<Link className="h-4 w-4" />}
              selected={urlOpen}
              pressed={urlOpen}
              onClick={() => {
                setUrlOpen((value) => !value)
                setUrlValue('')
              }}
              className="rounded-xl"
            />
            <SettingsOptionCard
              role="button"
              align="center"
              surface="control"
              title="Bing 每日图像"
              icon={<Globe className="h-4 w-4" />}
              selected={false}
              onClick={() => applyBing()}
              className="rounded-xl"
            />
          </div>

          {urlOpen && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-dashed border-[var(--panel-border-dashed)] bg-[var(--panel-card-muted-bg)] p-3">
              <input
                type="text"
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && urlValue.trim()) {
                    e.preventDefault()
                    applyUrlInput()
                  } else if (e.key === 'Escape') {
                    e.preventDefault()
                    e.stopPropagation()
                    setUrlOpen(false)
                    setUrlValue('')
                  }
                }}
                placeholder="输入图片 URL..."
                aria-label="壁纸图片链接"
                autoFocus
                className={settingsInputClass}
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setUrlOpen(false)
                    setUrlValue('')
                  }}
                  className={`${settingsButtonGhostClass} flex-1`}
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={applyUrlInput}
                  disabled={!urlValue.trim()}
                  className={`${settingsButtonPrimaryClass} flex-1`}
                >
                  应用
                </button>
              </div>
            </div>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFileChange}
          />
        </SettingsCard>
      )}
    </SettingsSection>
  )
}

function WidgetSettingsSection({ entry }: { entry: SettingsEntry }) {
  const { settings, setSetting } = useWidgetSettings(entry.key)
  const widgets = useWidgets()
  const widget = widgets.find((item) => item.id === entry.key)

  if (widget?.settingsComponent) {
    const SettingsComponent = widget.settingsComponent
    return <SettingsComponent />
  }

  const schema = entry.schema
  if (!schema) {
    return <SettingsEmptyState text="没有可配置的选项。" />
  }

  const visibleFields = schema.fields.filter((field) => !field.showWhen || field.showWhen(settings))
  const showSchemaTitle =
    schema.title.trim().toLowerCase() !== entry.label.trim().toLowerCase()

  return (
    <SettingsSection
      title={showSchemaTitle ? schema.title : undefined}
      description={schema.description}
    >
      {visibleFields.length > 0 ? (
        <SettingsCard>
          {visibleFields.map((field) => (
            <SettingField
              key={field.key}
              field={field}
              value={settings[field.key]}
              onChange={(value) => setSetting(field.key, value)}
            />
          ))}
        </SettingsCard>
      ) : (
        <SettingsEmptyState text="当前没有可配置的选项。" />
      )}
    </SettingsSection>
  )
}
