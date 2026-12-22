import {
  Suspense,
  forwardRef,
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
} from 'react'
import { GripVertical, Maximize2, Plus, RotateCcw, X } from 'lucide-react'
import type { Layout, Layouts } from 'react-grid-layout'
import 'react-grid-layout/css/styles.css'
import 'react-resizable/css/styles.css'
import {
  DASHBOARD_SETTINGS_KEY,
  DEFAULT_DASHBOARD_SETTINGS,
  normalizeDashboardSettings,
  type DashboardSettings,
} from '../config/preferences'
import { useLazyComponent } from '../hooks/useLazyComponent'
import { useLocalStorage } from '../hooks/useLocalStorage'
import { useWidgets } from '../plugins/hooks'
import { canonicalKey, groupWidgets, resolveWidget, useEnabledPlugins } from '../plugins/registry'
import type { WidgetDescriptor } from '../plugins/types'
import { BREAKPOINTS, COLS, GRID_MARGIN, GRID_ROW_HEIGHT, breakpointForWidth, colWidthForWidth } from '../lib/grid'
import { ExpandedWidgetOverlay } from './ExpandedWidgetOverlay'
import { StaticWidgetGrid } from './StaticWidgetGrid'
import { ThemeSurface } from './ThemeSurface'
import { WidgetPreview } from './WidgetPreview'

interface Props {
  isEditing: boolean
}

/** Drag/resize lives behind this chunk; see `GridEditor`. */
const loadGridEditor = () =>
  import('./GridEditor').then((m) => ({ default: m.GridEditor }))

const LAYOUT_KEY = 'homepage-widget-layouts-v1'

const DEFAULT_LAYOUTS: Layouts = {
  lg: [
    { i: 'bookmarks', x: 0, y: 0, w: 2, h: 2, minW: 2, minH: 2 },
    { i: 'notes', x: 2, y: 0, w: 2, h: 2, minW: 1, minH: 2 },
    { i: 'heatmap', x: 0, y: 2, w: 4, h: 2, minW: 3, minH: 2 },
    { i: 'streak', x: 0, y: 4, w: 1, h: 1, minW: 1, minH: 1 },
    { i: 'kanban-compact', x: 1, y: 4, w: 2, h: 2, minW: 2, minH: 2 },
  ],
  md: [
    { i: 'bookmarks', x: 0, y: 0, w: 1, h: 2, minW: 1, minH: 2 },
    { i: 'notes', x: 1, y: 0, w: 1, h: 2, minW: 1, minH: 2 },
    { i: 'heatmap', x: 0, y: 2, w: 2, h: 2, minW: 2, minH: 2 },
    { i: 'streak', x: 0, y: 4, w: 1, h: 1, minW: 1, minH: 1 },
    { i: 'kanban-compact', x: 0, y: 5, w: 2, h: 2, minW: 2, minH: 2 },
  ],
  sm: [
    { i: 'bookmarks', x: 0, y: 0, w: 1, h: 2, minW: 1, minH: 2 },
    { i: 'notes', x: 0, y: 2, w: 1, h: 2, minW: 1, minH: 2 },
    { i: 'heatmap', x: 0, y: 4, w: 1, h: 2, minW: 1, minH: 2 },
    { i: 'streak', x: 0, y: 6, w: 1, h: 1, minW: 1, minH: 1 },
    { i: 'kanban-compact', x: 0, y: 7, w: 1, h: 2, minW: 1, minH: 2 },
  ],
}

function cloneLayouts(layouts: Layouts): Layouts {
  return Object.fromEntries(
    Object.entries(layouts).map(([key, items]) => [key, items.map((item) => ({ ...item }))]),
  )
}

/** Hoisted so the grid does not receive a fresh array identity every render. */
const GRID_MARGIN_PAIR: [number, number] = [GRID_MARGIN, GRID_MARGIN]

/** Structural equality for normalized layouts: identical geometry → same object. */
function layoutsEqual(a: Layouts, b: Layouts): boolean {
  const breakpoints = new Set([...Object.keys(a), ...Object.keys(b)])
  for (const bp of breakpoints) {
    const left = a[bp] ?? []
    const right = b[bp] ?? []
    if (left.length !== right.length) return false
    for (let i = 0; i < left.length; i += 1) {
      const l = left[i]
      const r = right[i]
      if (
        l.i !== r.i ||
        l.x !== r.x ||
        l.y !== r.y ||
        l.w !== r.w ||
        l.h !== r.h ||
        l.minW !== r.minW ||
        l.minH !== r.minH
      ) {
        return false
      }
    }
  }
  return true
}

function withWidgetLimits(item: Layout, breakpoint: keyof typeof COLS, plugin?: WidgetDescriptor): Layout {
  const cols = COLS[breakpoint]
  const minW = Math.min(plugin?.minW ?? 1, cols)
  const w = Math.min(Math.max(item.w, minW), cols)

  return {
    ...item,
    i: canonicalKey(item.i),
    x: Math.min(item.x, Math.max(0, cols - w)),
    w,
    minW,
    minH: plugin?.minH ?? item.minH ?? 1,
  }
}

function nextY(layout: Layout[]) {
  return layout.reduce((max, item) => Math.max(max, item.y + item.h), 0)
}

/** Canonicalize + clamp a single breakpoint's items (no default fallback). */
function normalizeBreakpoint(items: Layout[], breakpoint: keyof typeof COLS): Layout[] {
  return items
    .map((item) => {
      const plugin = resolveWidget(item.i)
      return plugin ? withWidgetLimits(item, breakpoint, plugin) : null
    })
    .filter((item): item is Layout => item !== null)
}

function createLayoutItem(key: string, breakpoint: keyof typeof COLS, layout: Layout[]): Layout {
  const plugin = resolveWidget(key)
  const cols = COLS[breakpoint]
  const w = Math.min(plugin?.defaultW ?? 1, cols)
  return {
    i: key,
    x: 0,
    y: nextY(layout),
    w,
    h: plugin?.defaultH ?? 1,
    minW: Math.min(plugin?.minW ?? 1, cols),
    minH: plugin?.minH ?? 1,
  }
}

interface DashboardSlotProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onClick'> {
  widgetKey: string
  component: WidgetDescriptor['component']
  name: string
  compact: boolean
  canExpand: boolean
  showExpandButton: boolean
  isEditing: boolean
  onExpand: (key: string) => void
  onRemove: (key: string) => void
  /**
   * The grids inject the rest of their props by cloning this element:
   * geometry/class/ref for positioning, mouse handlers for dragging, and the
   * resize handles as children. They must all land on the slot's root element;
   * swallowing any of them makes the widget visible but non-interactive.
   */
}

/**
 * One widget slot, memoized so unrelated dashboard state (an app-level
 * background image resolving, a resize tick that only moves this slot) does not
 * re-render the widget body. Every prop is stable by identity: the component
 * comes from the build-time registry, and the callbacks are `useCallback`s.
 */
const DashboardSlot = memo(forwardRef<HTMLDivElement, DashboardSlotProps>(function DashboardSlot({
  widgetKey,
  component: WidgetComponent,
  name,
  compact,
  canExpand,
  showExpandButton,
  isEditing,
  onExpand,
  onRemove,
  className,
  style,
  children,
  ...gridProps
}, ref) {
  return (
    <div
      ref={ref}
      {...gridProps}
      className={['group/widget relative h-full', className].filter(Boolean).join(' ')}
      style={style}
      onClick={(event) => {
        if (isEditing || !canExpand || !(event.metaKey || event.ctrlKey)) return
        // Skip when the modifier-click lands on an interactive child
        // (tab, checkbox, link...) so their own handlers stay authoritative.
        const target = event.target as HTMLElement | null
        if (target?.closest('button, a, input, textarea, select, [role="button"], [contenteditable="true"]')) return
        onExpand(widgetKey)
      }}
    >
      <div className="h-full [&>*]:h-full">
        <Suspense fallback={<div className="h-full rounded-2xl bg-black/20 backdrop-blur-xl" />}>
          <WidgetComponent widgetKey={widgetKey} compact={compact} />
        </Suspense>
      </div>

      {!isEditing && canExpand && showExpandButton && (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation()
            onExpand(widgetKey)
          }}
          className="absolute -right-2 -top-2 z-20 rounded-full border border-white/15 bg-black/60 p-1.5 text-white/70 opacity-0 shadow-lg backdrop-blur-xl transition hover:bg-white/15 hover:text-white focus-visible:opacity-100 group-hover/widget:opacity-100"
          aria-label={`Expand ${name}`}
          title={`Expand ${name} (⌘/Ctrl + click)`}
        >
          <Maximize2 className="h-4 w-4" />
        </button>
      )}

      {isEditing && (
        <>
          <div
            className="drag-handle absolute left-2 top-2 z-20 cursor-grab rounded-full border border-white/10 bg-black/25 p-1.5 text-white/65 shadow-lg backdrop-blur-xl transition hover:bg-white/15 hover:text-white active:cursor-grabbing"
            aria-label="Move widget"
            title="Move widget"
            role="button"
            tabIndex={0}
          >
            <GripVertical className="h-4 w-4" />
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onRemove(widgetKey)
            }}
            className="absolute right-2 top-2 z-20 rounded-full border border-white/10 bg-black/25 p-1.5 text-white/65 shadow-lg backdrop-blur-xl transition hover:bg-red-500/20 hover:text-red-100"
            aria-label="Remove widget"
            title="Remove widget"
          >
            <X className="h-4 w-4" />
          </button>
        </>
      )}
      {children}
    </div>
  )
}))

export function Dashboard({ isEditing }: Props) {
  const [layouts, setLayouts] = useLocalStorage<Layouts>(LAYOUT_KEY, DEFAULT_LAYOUTS, {
    debounceMs: 350,
  })
  const [addPanelOpen, setAddPanelOpen] = useState(false)
  const [expandedKey, setExpandedKey] = useState<string | null>(null)
  const [rawDashboardSettings] = useLocalStorage<DashboardSettings>(
    DASHBOARD_SETTINGS_KEY,
    DEFAULT_DASHBOARD_SETTINGS,
  )
  const showExpandButton = normalizeDashboardSettings(rawDashboardSettings).showExpandButton
  const { isEnabled } = useEnabledPlugins()
  const widgets = useWidgets()

  const gridRef = useRef<HTMLDivElement>(null)
  const [gridWidth, setGridWidth] = useState(0)

  /**
   * Measured before first paint so widgets land at their final size straight
   * away. Both grids derive their column width from this single measurement:
   * previously react-grid-layout's `WidthProvider` measured separately and
   * started from its 1280 px default, so every load laid the widgets out for
   * 1280 and then snapped them to the real width.
   */
  useLayoutEffect(() => {
    const el = gridRef.current
    if (!el) return
    const measure = () => {
      const width = el.getBoundingClientRect().width
      if (width > 0) setGridWidth((prev) => (prev === width ? prev : width))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  const { component: GridEditor, request: warmGridEditor } = useLazyComponent(loadGridEditor)
  useEffect(() => {
    if (isEditing) warmGridEditor()
  }, [isEditing, warmGridEditor])

  /** Real grid geometry so add-widget previews match live widget proportions. */
  const previewColWidth = colWidthForWidth(gridWidth)

  /** Target descriptor rendered in the expanded panel for `expandedKey`, if any. */
  const expandedWidget = useMemo(() => {
    if (!expandedKey) return null
    const source = resolveWidget(expandedKey)
    if (!source) return null
    if (source.expandedComponent) return { component: source.expandedComponent, name: source.name }
    const target = source.expandTo ? resolveWidget(source.expandTo) : undefined
    return target ? { component: target.component, name: target.name } : null
  }, [expandedKey])

  const closeExpanded = useCallback(() => setExpandedKey(null), [])
  const handleExpand = useCallback((key: string) => setExpandedKey(key), [])

  /**
   * Canonicalize + clamp every stored layout item. Keeps disabled plugins so
   * their positions survive a disable/re-enable cycle.
   */
  const normalizeLayouts = useCallback(
    (input: Layouts | null | undefined) => {
      const breakpoints = Object.keys(COLS) as Array<keyof typeof COLS>
      const sources = breakpoints.map((breakpoint) => {
        const stored = input?.[breakpoint]
        const source = Array.isArray(stored) ? stored : (DEFAULT_LAYOUTS[breakpoint] ?? [])
        return { breakpoint, source }
      })
      // Self-heal a layout object corrupted by the previous empty-children mount:
      // an empty breakpoint next to a non-empty one is never produced by the UI,
      // so fall back to defaults only for the empty breakpoint.
      const hasEmpty = sources.some(({ source }) => source.length === 0)
      const hasNonEmpty = sources.some(({ source }) => source.length > 0)
      return sources.reduce<Layouts>((result, { breakpoint, source }) => {
        const effectiveSource = hasEmpty && hasNonEmpty && source.length === 0
          ? (DEFAULT_LAYOUTS[breakpoint] ?? [])
          : source
        result[breakpoint] = normalizeBreakpoint(effectiveSource, breakpoint)
        return result
      }, {})
    },
    [],
  )

  const normalizedLayouts = useMemo(() => normalizeLayouts(layouts), [layouts, normalizeLayouts])

  /** Layouts actually rendered: disabled plugins hidden, their items preserved. */
  const displayLayouts = useMemo(
    () =>
      Object.fromEntries(
        Object.entries(normalizedLayouts).map(([bp, items]) => [bp, items.filter((item) => isEnabled(item.i))]),
      ) as Layouts,
    [normalizedLayouts, isEnabled],
  )

  const activeKeys = useMemo(
    () => new Set((displayLayouts.lg ?? []).map((item) => item.i)),
    [displayLayouts],
  )

  const handleLayoutChange = useCallback(
    (_currentLayout: Layout[], allLayouts: Layouts) => {
      setLayouts((prev) => {
        const previous = normalizeLayouts(prev)
        const merged: Layouts = {}
        for (const bp of Object.keys(COLS) as Array<keyof typeof COLS>) {
          const incoming = allLayouts[bp] ?? []
          const preserved = normalizeBreakpoint((previous[bp] ?? []).filter((item) => !isEnabled(item.i)), bp)
          merged[bp] = normalizeBreakpoint([...incoming, ...preserved], bp)
        }
        // RGL fires `onLayoutChange` on drag/resize stop even when nothing
        // moved; returning the previous reference skips the re-render and the
        // debounced re-serialization in that case.
        return layoutsEqual(merged, previous) ? prev : merged
      })
    },
    [isEnabled, normalizeLayouts, setLayouts],
  )

  const handleRemove = useCallback(
    (key: string) => {
      setLayouts((prev) => {
        const next = cloneLayouts(normalizeLayouts(prev))
        for (const bp of Object.keys(COLS)) {
          next[bp] = (next[bp] ?? []).filter((item) => item.i !== key)
        }
        return next
      })
    },
    [normalizeLayouts, setLayouts],
  )

  const handleAdd = useCallback(
    (key: string) => {
      setLayouts((prev) => {
        const next = cloneLayouts(normalizeLayouts(prev))
        for (const bp of Object.keys(COLS) as Array<keyof typeof COLS>) {
          const layout = next[bp] ?? []
          if (!layout.some((item) => item.i === key)) {
            next[bp] = [...layout, createLayoutItem(key, bp, layout)]
          }
        }
        return next
      })
    },
    [normalizeLayouts, setLayouts],
  )

  const handleReset = useCallback(() => {
    setLayouts(cloneLayouts(DEFAULT_LAYOUTS))
    setAddPanelOpen(false)
  }, [setLayouts])

  const availableGroups = useMemo(() => {
    const available = widgets.filter((widget) => isEnabled(widget.id) && !activeKeys.has(widget.id))
    return groupWidgets(available)
  }, [activeKeys, isEnabled, widgets])

  const activeBreakpoint = breakpointForWidth(gridWidth)

  const renderedWidgets = useMemo(() => {
    const activeLayout = displayLayouts[activeBreakpoint] ?? []
    const activeByKey = new Map(activeLayout.map((item) => [item.i, item]))

    return (displayLayouts.lg ?? []).map((item) => {
      const plugin = resolveWidget(item.i)
      if (!plugin) return null
      const canExpand = Boolean(plugin.expandedComponent || (plugin.expandTo && resolveWidget(plugin.expandTo)))
      const activeItem = activeByKey.get(item.i) ?? item

      return (
        <DashboardSlot
          key={item.i}
          widgetKey={item.i}
          component={plugin.component}
          name={plugin.name}
          compact={activeItem.h === 1}
          canExpand={canExpand}
          showExpandButton={showExpandButton}
          isEditing={isEditing}
          onExpand={handleExpand}
          onRemove={handleRemove}
        />
      )
    })
  }, [activeBreakpoint, displayLayouts, handleExpand, handleRemove, isEditing, showExpandButton])

  return (
    <div
      ref={gridRef}
      className={[
        'dashboard-grid relative',
        isEditing ? 'is-editing' : '',
        expandedKey ? 'dashboard-grid--obscured' : '',
      ].join(' ')}
    >
      {isEditing && GridEditor ? (
        <GridEditor
          layouts={displayLayouts}
          width={gridWidth}
          cols={COLS}
          breakpoints={BREAKPOINTS}
          rowHeight={GRID_ROW_HEIGHT}
          margin={GRID_MARGIN_PAIR}
          isDraggable
          isResizable
          draggableHandle=".drag-handle"
          draggableCancel="input,textarea,button,select,a"
          onLayoutChange={handleLayoutChange}
        >
          {renderedWidgets}
        </GridEditor>
      ) : (
        <StaticWidgetGrid
          layout={displayLayouts[activeBreakpoint] ?? []}
          containerWidth={gridWidth}
        >
          {renderedWidgets}
        </StaticWidgetGrid>
      )}

      {expandedWidget && expandedKey && (
        <ExpandedWidgetOverlay
          key={expandedKey}
          component={expandedWidget.component}
          name={expandedWidget.name}
          widgetKey={expandedKey}
          onClose={closeExpanded}
        />
      )}

      {isEditing && (
        <div className="mt-5 flex flex-col items-center gap-3">
          {addPanelOpen ? (
            <ThemeSurface
              fallbackClassName="border border-white/10 bg-black/35 backdrop-blur-2xl"
              className="relative w-full max-w-3xl rounded-3xl p-5 shadow-2xl"
            >
              <div className="mb-4 flex items-center justify-between gap-3">
                <span className="text-sm font-semibold text-white/85">Add a Widget</span>
                <button
                  type="button"
                  onClick={() => setAddPanelOpen(false)}
                  className="shrink-0 rounded-full p-1.5 text-white/55 transition hover:bg-white/10 hover:text-white"
                  aria-label="Close widget picker"
                  title="Close"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {availableGroups.length === 0 ? (
                <p className="py-6 text-center text-sm text-white/45">All widgets are on the page.</p>
              ) : (
                <div className="flex max-h-[60vh] flex-col gap-6 overflow-y-auto pr-1">
                  {availableGroups.map((group) => (
                    <div key={group.name} className="flex flex-col gap-3">
                      <span className="text-xs font-medium uppercase tracking-[0.16em] text-white/40">
                        {group.name}
                      </span>
                      <div className="flex flex-wrap items-end gap-5">
                        {group.plugins.map((plugin) => (
                          <WidgetPreview
                            key={plugin.id}
                            plugin={plugin}
                            colWidth={previewColWidth}
                            onClick={() => handleAdd(plugin.id)}
                          />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ThemeSurface>
          ) : (
            <button
              type="button"
              onClick={() => setAddPanelOpen(true)}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-black/25 px-4 py-2 text-sm text-white/70 shadow-lg backdrop-blur-xl transition hover:bg-white/10 hover:text-white"
            >
              <Plus className="h-4 w-4" />
              Add Widget
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-white/55 shadow-lg backdrop-blur-xl transition hover:bg-white/10 hover:text-white"
          >
            <RotateCcw className="h-4 w-4" />
            Reset
          </button>
        </div>
      )}
    </div>
  )
}
