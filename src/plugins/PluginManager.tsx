import { Layers, Plus, Puzzle, X } from 'lucide-react'
import { useId, useState, type ReactNode } from 'react'
import { Toggle } from '../components/Toggle'
import { ModalDialog } from '../components/settings/ModalDialog'
import {
  SettingsCard,
  SettingsEmptyState,
  settingsCloseButtonClass,
} from '../components/settings/SettingsPrimitives'
import { pluginDescriptors, useEnabledPlugins } from './registry'
import type { HomepagePlugin } from './runtime'

type TabId = 'builtin' | 'external'

/**
 * Plugin manager: lists every registered plugin (built-in + external) with an
 * enable/disable toggle, split into two tabs Obsidian-style, plus instructions
 * for adding new plugins.
 * Plugins live in the repo under src/plugins/<id>/ — no runtime authoring.
 */
export function PluginManager({ onClose }: { onClose: () => void }) {
  const titleId = useId()
  const [activeTab, setActiveTab] = useState<TabId>('builtin')
  const { isEnabled, setEnabled } = useEnabledPlugins()

  const builtins = pluginDescriptors.filter((plugin) => plugin.builtin)
  const external = pluginDescriptors.filter((plugin) => !plugin.builtin)

  const tabs: Array<{ id: TabId; label: string; icon: ReactNode; count: number }> = [
    { id: 'builtin', label: '内置插件', icon: <Layers className="h-4 w-4" />, count: builtins.length },
    { id: 'external', label: '外置插件', icon: <Puzzle className="h-4 w-4" />, count: external.length },
  ]

  return (
    <ModalDialog onClose={onClose} labelledBy={titleId} panelClassName="flex-col">
      <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--panel-border)] px-6 py-4">
        <div className="min-w-0">
          <h3
            id={titleId}
            className="text-base font-semibold tracking-[-0.01em] text-[var(--panel-text)]"
          >
            插件管理器
          </h3>
          <p className="mt-0.5 text-xs leading-5 text-[var(--panel-text-muted)]">
            停用后从网格与添加面板隐藏，布局保留；重新启用即恢复。
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={settingsCloseButtonClass}
          aria-label="关闭插件管理器"
          title="关闭 (Esc)"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="shrink-0 px-6 pb-4 pt-4">
        <div
          className="flex gap-1 rounded-xl border border-[var(--panel-border)] bg-[var(--panel-card-muted-bg)] p-1"
          role="tablist"
          aria-label="插件分类"
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={[
                  'flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition',
                  active
                    ? 'bg-[var(--panel-active-bg)] text-[var(--panel-text)] shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-[var(--panel-border)]'
                    : 'text-[var(--panel-text-secondary)] hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]',
                ].join(' ')}
              >
                <span
                  className={
                    active ? 'text-[var(--panel-accent)]' : 'text-[var(--panel-text-muted)]'
                  }
                >
                  {tab.icon}
                </span>
                {tab.label}
                <span
                  className={[
                    'rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
                    active
                      ? 'bg-[var(--panel-accent-soft)] text-[var(--panel-accent)]'
                      : 'bg-[var(--panel-control-hover-bg)] text-[var(--panel-text-muted)]',
                  ].join(' ')}
                >
                  {tab.count}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6">
        {activeTab === 'builtin' ? (
          builtins.length > 0 ? (
            <PluginList plugins={builtins} isEnabled={isEnabled} onToggle={setEnabled} />
          ) : (
            <SettingsEmptyState text="暂无内置插件。" />
          )
        ) : (
          <>
            {external.length > 0 ? (
              <PluginList plugins={external} isEnabled={isEnabled} onToggle={setEnabled} />
            ) : (
              <SettingsEmptyState text="暂无外置插件。" />
            )}
            <HowToAdd />
          </>
        )}
      </div>
    </ModalDialog>
  )
}

interface PluginListProps {
  plugins: HomepagePlugin[]
  isEnabled: (id: string) => boolean
  onToggle: (id: string, enabled: boolean) => void
}

function PluginList({ plugins, isEnabled, onToggle }: PluginListProps) {
  return (
    <SettingsCard>
      {plugins.map((plugin) => (
        <PluginRow
          key={plugin.id}
          plugin={plugin}
          enabled={isEnabled(plugin.id)}
          onToggle={(enabled) => onToggle(plugin.id, enabled)}
        />
      ))}
    </SettingsCard>
  )
}

function PluginRow({
  plugin,
  enabled,
  onToggle,
}: {
  plugin: HomepagePlugin
  enabled: boolean
  onToggle: (enabled: boolean) => void
}) {
  const id = useId()
  const controlId = `${id}-toggle`
  const labelId = `${id}-label`

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3.5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <label
            id={labelId}
            htmlFor={controlId}
            className="cursor-pointer text-sm font-medium text-[var(--panel-text)]"
          >
            {plugin.name}
          </label>
          <span className="rounded-full border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-2 py-0.5 font-mono text-[10px] text-[var(--panel-text-muted)]">
            {plugin.id}
          </span>
        </div>
        {plugin.description && (
          <p className="mt-0.5 text-xs leading-5 text-[var(--panel-text-muted)]">
            {plugin.description}
          </p>
        )}
      </div>
      <Toggle
        id={controlId}
        ariaLabelledBy={labelId}
        checked={enabled}
        onChange={onToggle}
      />
    </div>
  )
}

const inlineCodeClass =
  'rounded border border-[var(--panel-border)] bg-[var(--panel-control-bg)] px-1.5 py-0.5 font-mono text-[11px] text-[var(--panel-text)]'

function HowToAdd() {
  return (
    <div className="mt-6 rounded-2xl border border-[var(--panel-border)] bg-[var(--panel-card-muted-bg)] p-4">
      <h4 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--panel-text-muted)]">
        <Plus className="h-3.5 w-3.5" />
        如何新增插件
      </h4>
      <ol className="mt-3 list-decimal space-y-1.5 pl-4 text-xs leading-5 text-[var(--panel-text-secondary)]">
        <li>
          复制 <code className={inlineCodeClass}>user-plugins/example/</code> 目录并重命名（如{' '}
          <code className={inlineCodeClass}>user-plugins/myplugin/</code>）。
        </li>
        <li>
          编辑 <code className={inlineCodeClass}>plugin.tsx</code>：改 widget 的 id / name /
          尺寸 / settings，并用 <code className={inlineCodeClass}>defineWidgetPlugin</code> 导出。
        </li>
        <li>
          重写组件文件。可用 API：<code className={inlineCodeClass}>WidgetCard</code>、
          <code className={inlineCodeClass}>useWidgetSettings</code>、props（widgetKey / preview / compact）。
        </li>
        <li>
          若请求远端接口，在 <code className={inlineCodeClass}>public/manifest.json</code> 的
          host_permissions 里加上对应域名（MV3 需要静态白名单）。
        </li>
        <li>
          重新 <code className={inlineCodeClass}>bun run build:extension</code>，插件会自动出现在这里。
        </li>
      </ol>
    </div>
  )
}
