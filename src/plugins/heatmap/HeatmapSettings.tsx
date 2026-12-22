import { useState } from 'react'
import { Check, Flame, Minus, Pencil, Plus, Trash2, X } from 'lucide-react'
import {
  SettingsCard,
  SettingsEmptyState,
  SettingsSection,
  settingsButtonGhostClass,
  settingsButtonPrimaryClass,
  settingsDangerIconButtonClass,
  settingsIconButtonClass,
  settingsInputClass,
} from '../../components/settings/SettingsPrimitives'
import { useActivityStore } from '../_shared/activity'

/**
 * Settings UI for the Heatmap widget, rendered inside Settings → Widgets.
 * Manages topics and their per-topic daily goals from the shared activity
 * store, so changes apply to every Heatmap/Streak widget instantly.
 */
export function HeatmapSettings() {
  const [store, setStore] = useActivityStore()
  const [adding, setAdding] = useState(false)
  const [newTopic, setNewTopic] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [justAdded, setJustAdded] = useState<string | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [editError, setEditError] = useState<string | null>(null)

  const setGoal = (topic: string, value: number) => {
    const safeValue = Number.isFinite(value) ? Math.max(0, value) : 0
    setStore((prev) => ({
      ...prev,
      goals: { ...prev.goals, [topic]: safeValue },
    }))
  }

  const cancelAdding = () => {
    setAdding(false)
    setNewTopic('')
    setAddError(null)
  }

  const addTopic = () => {
    const name = newTopic.trim()
    if (!name) return
    if (store.topics.includes(name)) {
      setAddError('该主题名称已存在。')
      return
    }
    setStore((prev) => ({ ...prev, topics: [...prev.topics, name] }))
    cancelAdding()
    setJustAdded(name)
    window.setTimeout(() => setJustAdded(null), 600)
  }

  const startEditing = (topic: string) => {
    setEditing(topic)
    setEditValue(topic)
    setEditError(null)
    cancelAdding()
  }

  const cancelEditing = () => {
    setEditing(null)
    setEditValue('')
    setEditError(null)
  }

  const renameTopic = (oldName: string) => {
    const name = editValue.trim()
    if (!name || name === oldName) {
      cancelEditing()
      return
    }
    if (store.topics.includes(name)) {
      setEditError('该主题名称已存在。')
      return
    }
    setStore((prev) => {
      const topics = prev.topics.map((t) => (t === oldName ? name : t))
      const data = { ...prev.data }
      const goals = { ...prev.goals }
      if (data[oldName] !== undefined) {
        data[name] = data[oldName]
        delete data[oldName]
      }
      if (goals[oldName] !== undefined) {
        goals[name] = goals[oldName]
        delete goals[oldName]
      }
      return { topics, data, goals }
    })
    setJustAdded(name)
    window.setTimeout(() => setJustAdded(null), 600)
    cancelEditing()
  }

  const removeTopic = (topic: string) => {
    if (!window.confirm(`确定删除主题「${topic}」吗？`)) return
    setStore((prev) => {
      const topics = prev.topics.filter((t) => t !== topic)
      const data = { ...prev.data }
      const goals = { ...prev.goals }
      delete data[topic]
      delete goals[topic]
      return { topics, data, goals }
    })
  }

  return (
    <SettingsSection
      title="活动主题"
      description="管理活动主题，并为每个主题设置每日目标。"
      icon={<Flame className="h-4 w-4" />}
    >
      <div className="space-y-3">
        {store.topics.length > 0 ? (
          <SettingsCard>
            {store.topics.map((topic) => (
              <div
                key={topic}
                className={[
                  'px-4 py-3 transition-colors first:rounded-t-2xl last:rounded-b-2xl',
                  justAdded === topic ? 'bg-[var(--panel-accent-soft)]' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
              >
                {editing === topic ? (
                  <div className="space-y-1.5">
                    <div className="flex w-full items-center gap-2">
                      <input
                        type="text"
                        value={editValue}
                        onChange={(e) => {
                          setEditValue(e.target.value)
                          if (editError) setEditError(null)
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault()
                            renameTopic(topic)
                          } else if (e.key === 'Escape') {
                            e.preventDefault()
                            e.stopPropagation()
                            cancelEditing()
                          }
                        }}
                        autoFocus
                        className={`${settingsInputClass} min-w-0 flex-1`}
                        aria-label={`重命名 ${topic}`}
                      />
                      <button
                        type="button"
                        onClick={() => renameTopic(topic)}
                        disabled={!editValue.trim()}
                        className={settingsIconButtonClass}
                        aria-label="确认重命名"
                        title="确认重命名"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={cancelEditing}
                        className={settingsIconButtonClass}
                        aria-label="取消重命名"
                        title="取消"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>
                    {editError && (
                      <p className="text-xs text-[var(--panel-warning)]">{editError}</p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-medium text-[var(--panel-text)]">
                      {topic}
                    </span>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <div className="flex items-center gap-0.5 rounded-full border border-[var(--panel-border)] bg-[var(--panel-control-bg)] p-0.5">
                        <button
                          type="button"
                          onClick={() => setGoal(topic, (store.goals[topic] ?? 0) - 1)}
                          className="grid h-6 w-6 place-items-center rounded-full text-[var(--panel-text-muted)] transition hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]"
                          aria-label={`减少 ${topic} 每日目标`}
                          title="减少每日目标"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min={0}
                          value={store.goals[topic] || ''}
                          placeholder="--"
                          onChange={(e) => {
                            const parsed = Number(e.target.value)
                            setGoal(topic, Number.isFinite(parsed) ? parsed : 0)
                          }}
                          className="w-10 bg-transparent text-center font-mono text-xs tabular-nums text-[var(--panel-text)] placeholder:text-[var(--panel-text-muted)] [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                          aria-label={`${topic} 每日目标`}
                        />
                        <button
                          type="button"
                          onClick={() => setGoal(topic, (store.goals[topic] ?? 0) + 1)}
                          className="grid h-6 w-6 place-items-center rounded-full text-[var(--panel-text-muted)] transition hover:bg-[var(--panel-control-hover-bg)] hover:text-[var(--panel-text)]"
                          aria-label={`增加 ${topic} 每日目标`}
                          title="增加每日目标"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => startEditing(topic)}
                        className={settingsIconButtonClass}
                        aria-label={`重命名 ${topic}`}
                        title={`重命名 ${topic}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => removeTopic(topic)}
                        className={settingsDangerIconButtonClass}
                        aria-label={`删除 ${topic}`}
                        title={`删除 ${topic}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </SettingsCard>
        ) : (
          <SettingsEmptyState text="还没有主题，先添加一个吧。" />
        )}

        {adding ? (
          <div className="flex flex-col gap-2.5 rounded-2xl border border-dashed border-[var(--panel-border-dashed)] bg-[var(--panel-card-muted-bg)] p-3.5">
            <input
              type="text"
              value={newTopic}
              onChange={(e) => {
                setNewTopic(e.target.value)
                if (addError) setAddError(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  addTopic()
                } else if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  cancelAdding()
                }
              }}
              placeholder="新主题名称..."
              aria-label="新主题名称"
              autoFocus
              className={settingsInputClass}
            />
            {addError && <p className="text-xs text-[var(--panel-warning)]">{addError}</p>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={cancelAdding}
                className={`${settingsButtonGhostClass} flex-1`}
              >
                <X className="h-3.5 w-3.5" />
                取消
              </button>
              <button
                type="button"
                onClick={addTopic}
                disabled={!newTopic.trim()}
                className={`${settingsButtonPrimaryClass} flex-1`}
              >
                <Check className="h-3.5 w-3.5" />
                添加主题
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setAdding(true)
              cancelEditing()
            }}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--panel-border-dashed)] bg-transparent text-xs font-medium text-[var(--panel-text-secondary)] transition hover:border-[var(--panel-border-strong)] hover:bg-[var(--panel-card-bg)] hover:text-[var(--panel-text)]"
          >
            <Plus className="h-4 w-4" />
            添加主题
          </button>
        )}
      </div>
    </SettingsSection>
  )
}
