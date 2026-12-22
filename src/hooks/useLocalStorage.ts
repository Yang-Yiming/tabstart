import { useCallback, useEffect, useRef, useState } from 'react'
import { storageArea, type ChromeStorageChange } from '../lib/storage'

type SetStoredValue<T> = (value: T | ((prev: T) => T)) => void

interface StorageOptions {
  debounceMs?: number
}

const STORED_STATE_EVENT = 'tabstart:stored-state-change'

interface StoredStateEventDetail<T> {
  key: string
  value: T
  sender: symbol
}

function safeSerialize(value: unknown): string | null {
  try {
    return JSON.stringify(value) ?? 'undefined'
  } catch {
    return null
  }
}

function valuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) {
    return false
  }
  const serializedA = safeSerialize(a)
  const serializedB = safeSerialize(b)
  return serializedA !== null && serializedA === serializedB
}

/* ------------------------------------------------------------------ */
/* Extension cross-tab sync (`chrome.storage.onChanged`)               */
/* ------------------------------------------------------------------ */

type ChromeStorageSubscriber = (change: { removed: boolean; value: unknown }) => void

const chromeSubscribers = new Map<string, Set<ChromeStorageSubscriber>>()
const pendingLocalEchoes = new Map<string, string[]>()
let chromeListenerAttached = false

function getChromeStorageOnChanged() {
  if (typeof window === 'undefined') return undefined
  return window.chrome?.storage?.onChanged
}

function recordLocalWriteEcho(key: string, value: unknown) {
  if (!getChromeStorageOnChanged()) return
  const serialized = safeSerialize(value)
  if (serialized === null) return
  let echoes = pendingLocalEchoes.get(key)
  if (!echoes) {
    echoes = []
    pendingLocalEchoes.set(key, echoes)
  }
  echoes.push(serialized)
  window.setTimeout(() => {
    const list = pendingLocalEchoes.get(key)
    if (!list) return
    const idx = list.indexOf(serialized)
    if (idx !== -1) list.splice(idx, 1)
    if (list.length === 0) pendingLocalEchoes.delete(key)
  }, 5000)
}

function consumeLocalWriteEcho(key: string, value: unknown): boolean {
  const list = pendingLocalEchoes.get(key)
  if (!list || list.length === 0) return false
  const serialized = safeSerialize(value)
  if (serialized === null) return false
  const idx = list.indexOf(serialized)
  if (idx === -1) return false
  list.splice(idx, 1)
  if (list.length === 0) pendingLocalEchoes.delete(key)
  return true
}

function handleChromeStorageChanged(
  changes: Record<string, ChromeStorageChange>,
  areaName: string,
) {
  if (areaName !== 'local') return
  for (const [changedKey, change] of Object.entries(changes)) {
    if (consumeLocalWriteEcho(changedKey, change.newValue)) continue
    const subscribers = chromeSubscribers.get(changedKey)
    if (!subscribers || subscribers.size === 0) continue
    const removed = change.newValue === undefined
    for (const subscriber of subscribers) {
      subscriber({ removed, value: change.newValue })
    }
  }
}

function subscribeChromeStorageKey(key: string, subscriber: ChromeStorageSubscriber): () => void {
  const onChanged = getChromeStorageOnChanged()
  if (!onChanged) return () => {}

  let set = chromeSubscribers.get(key)
  if (!set) {
    set = new Set()
    chromeSubscribers.set(key, set)
  }
  set.add(subscriber)

  if (!chromeListenerAttached) {
    onChanged.addListener(handleChromeStorageChanged)
    chromeListenerAttached = true
  }

  return () => {
    const current = chromeSubscribers.get(key)
    if (current) {
      current.delete(subscriber)
      if (current.size === 0) chromeSubscribers.delete(key)
    }
    if (chromeSubscribers.size === 0 && chromeListenerAttached) {
      onChanged.removeListener(handleChromeStorageChanged)
      chromeListenerAttached = false
    }
  }
}

export function useStoredState<T>(
  key: string,
  initialValue: T,
  options: StorageOptions = {},
): [T, SetStoredValue<T>, boolean] {
  const [stored, setStored] = useState<T>(initialValue)
  const [hydrated, setHydrated] = useState(false)
  const [instanceId] = useState(() => Symbol('stored-state'))
  const initialValueRef = useRef(initialValue)
  const changedBeforeHydrateRef = useRef(false)
  const writeTimerRef = useRef<number | null>(null)
  const latestRef = useRef(initialValue)
  const hasPendingWriteRef = useRef(false)

  useEffect(() => {
    initialValueRef.current = initialValue
  }, [initialValue])

  const clearPendingWrite = useCallback(() => {
    if (writeTimerRef.current !== null) {
      window.clearTimeout(writeTimerRef.current)
      writeTimerRef.current = null
    }
    hasPendingWriteRef.current = false
  }, [])

  const writeNow = useCallback(
    (value: T) => {
      writeTimerRef.current = null
      hasPendingWriteRef.current = false
      recordLocalWriteEcho(key, value)
      storageArea.set(key, value).catch(() => {})
    },
    [key],
  )

  const flushPendingWrite = useCallback(() => {
    if (writeTimerRef.current !== null) {
      window.clearTimeout(writeTimerRef.current)
      writeTimerRef.current = null
    }
    if (hasPendingWriteRef.current) {
      writeNow(latestRef.current)
    }
  }, [writeNow])

  const applyExternalValue = useCallback(
    (nextValue: T) => {
      if (valuesEqual(nextValue, latestRef.current)) return
      clearPendingWrite()
      changedBeforeHydrateRef.current = true
      latestRef.current = nextValue
      setStored(nextValue)
    },
    [clearPendingWrite],
  )

  useEffect(() => {
    let cancelled = false
    changedBeforeHydrateRef.current = false
    try {
      storageArea.get<T>(key).then((value) => {
        if (cancelled) return
        if (value !== undefined && !changedBeforeHydrateRef.current) {
          latestRef.current = value
          setStored(value)
        }
        setHydrated(true)
      }).catch(() => {
        if (!cancelled) setHydrated(true)
      })
    } catch {
      setHydrated(true)
    }
    return () => {
      cancelled = true
    }
  }, [key])

  useEffect(() => {
    const onPageHide = () => flushPendingWrite()
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPendingWrite()
    }
    window.addEventListener('pagehide', onPageHide)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('pagehide', onPageHide)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      flushPendingWrite()
    }
  }, [flushPendingWrite])

  useEffect(() => {
    const syncFromPeer = (event: Event) => {
      const { key: changedKey, value, sender } = (event as CustomEvent<StoredStateEventDetail<T>>).detail
      if (changedKey !== key || sender === instanceId || value === latestRef.current) return
      clearPendingWrite()
      changedBeforeHydrateRef.current = true
      latestRef.current = value
      setStored(value)
    }

    const syncFromWindowStorage = (event: StorageEvent) => {
      if (event.storageArea && event.storageArea !== window.localStorage) return
      if (event.key !== null && event.key !== key) return

      let nextValue: T
      if (event.key === null || event.newValue === null) {
        nextValue = initialValueRef.current
      } else {
        try {
          nextValue = JSON.parse(event.newValue) as T
        } catch {
          nextValue = event.newValue as T
        }
      }
      applyExternalValue(nextValue)
    }

    window.addEventListener(STORED_STATE_EVENT, syncFromPeer)
    window.addEventListener('storage', syncFromWindowStorage)
    const unsubscribeChrome = subscribeChromeStorageKey(key, ({ removed, value }) => {
      applyExternalValue(removed ? initialValueRef.current : (value as T))
    })

    return () => {
      window.removeEventListener(STORED_STATE_EVENT, syncFromPeer)
      window.removeEventListener('storage', syncFromWindowStorage)
      unsubscribeChrome()
    }
  }, [applyExternalValue, clearPendingWrite, instanceId, key])

  const persist = useCallback(
    (value: T) => {
      if (writeTimerRef.current !== null) {
        window.clearTimeout(writeTimerRef.current)
      }

      if (options.debounceMs && options.debounceMs > 0) {
        hasPendingWriteRef.current = true
        writeTimerRef.current = window.setTimeout(() => writeNow(value), options.debounceMs)
        return
      }

      writeNow(value)
    },
    [options.debounceMs, writeNow],
  )

  const setValue = useCallback<SetStoredValue<T>>(
    (value) => {
      changedBeforeHydrateRef.current = !hydrated
      setStored((prev) => {
        const next = typeof value === 'function' ? (value as (prev: T) => T)(prev) : value
        // A no-op update (same reference, e.g. a filter/map that matched
        // nothing) must not re-serialize storage or wake peer subscribers.
        if (next === prev) return prev
        latestRef.current = next
        persist(next)
        window.queueMicrotask(() => {
          window.dispatchEvent(
            new CustomEvent<StoredStateEventDetail<T>>(STORED_STATE_EVENT, {
              detail: { key, value: next, sender: instanceId },
            }),
          )
        })
        return next
      })
    },
    [hydrated, instanceId, key, persist],
  )

  return [stored, setValue, hydrated]
}

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  options?: StorageOptions,
): [T, SetStoredValue<T>] {
  const [stored, setStored] = useStoredState(key, initialValue, options)
  return [stored, setStored]
}
