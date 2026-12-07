'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getSuggestedBringQty,
  InventoryItem,
  ItemLevel,
  NewItemInput,
  SyncConfig,
  SyncStatus,
} from '@/types/inventory';
import {
  createStarterItems,
  DEFAULT_SYNC_CONFIG,
  deriveRoomId,
  generateId,
  loadLocalItems,
  loadSyncConfig,
  normalizeRoomCode,
  sanitizeItem,
  saveLocalItems,
  saveSyncConfig,
} from '@/lib/storage';
import { getSupabaseClient, resolveSupabaseCredentials } from '@/lib/supabase';

const TABLE_NAME = 'inventory_items';

export function useInventory() {
  const [items, setItems] = useState<InventoryItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [syncConfig, setSyncConfigState] = useState<SyncConfig>(DEFAULT_SYNC_CONFIG);
  const [activeRoomId, setActiveRoomId] = useState<string>('local');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('local');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(true);

  const itemsRef = useRef<InventoryItem[]>(items);
  itemsRef.current = items;

  const syncConfigRef = useRef<SyncConfig>(syncConfig);
  syncConfigRef.current = syncConfig;

  const activeRoomIdRef = useRef<string>(activeRoomId);
  activeRoomIdRef.current = activeRoomId;

  // Initial client hydration & URL ?room= deep-link support
  useEffect(() => {
    const localItems = loadLocalItems();
    const storedConfig = loadSyncConfig();

    // Support quick pairing links like https://your-app.vercel.app/?room=DORM-4821
    let initialConfig = storedConfig;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('room');
      if (roomParam) {
        const clean = normalizeRoomCode(roomParam);
        if (clean && clean !== storedConfig.roomCode) {
          initialConfig = { ...storedConfig, roomCode: clean };
          saveSyncConfig(initialConfig);
        }
      }
      setIsOnline(navigator.onLine);
    }

    setItems(localItems);
    setSyncConfigState(initialConfig);
    setHydrated(true);
  }, []);

  // Persist locally on every state update after hydration
  useEffect(() => {
    if (!hydrated) return;
    saveLocalItems(items);
  }, [items, hydrated]);

  // Listen for browser online/offline changes
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => {
      setIsOnline(false);
      setSyncStatus((prev) => (prev === 'local' ? 'local' : 'offline'));
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Derive active room ID whenever roomCode or PIN changes
  useEffect(() => {
    if (!hydrated) return;
    let cancelled = false;
    deriveRoomId(syncConfig.roomCode, syncConfig.pin).then((derived) => {
      if (!cancelled) {
        setActiveRoomId(derived);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [syncConfig.roomCode, syncConfig.pin, hydrated]);

  // Helper to push a single upsert to Supabase in background
  const pushUpsert = useCallback(async (item: InventoryItem) => {
    const client = getSupabaseClient(syncConfigRef.current);
    const roomId = activeRoomIdRef.current;
    if (!client || roomId === 'local' || !navigator.onLine) return;

    setSyncStatus('syncing');
    const { error } = await client
      .from(TABLE_NAME)
      .upsert({ ...item, room_id: roomId }, { onConflict: 'id' });

    if (error) {
      setSyncStatus('error');
      setSyncError(error.message);
    } else {
      setSyncStatus('synced');
      setSyncError(null);
      setLastSyncedAt(new Date().toISOString());
    }
  }, []);

  const pushBulkUpsert = useCallback(async (batch: InventoryItem[]) => {
    if (batch.length === 0) return;
    const client = getSupabaseClient(syncConfigRef.current);
    const roomId = activeRoomIdRef.current;
    if (!client || roomId === 'local' || !navigator.onLine) return;

    setSyncStatus('syncing');
    const payload = batch.map((item) => ({ ...item, room_id: roomId }));
    const { error } = await client
      .from(TABLE_NAME)
      .upsert(payload, { onConflict: 'id' });

    if (error) {
      setSyncStatus('error');
      setSyncError(error.message);
    } else {
      setSyncStatus('synced');
      setSyncError(null);
      setLastSyncedAt(new Date().toISOString());
    }
  }, []);

  const pushDelete = useCallback(async (ids: string[]) => {
    if (ids.length === 0) return;
    const client = getSupabaseClient(syncConfigRef.current);
    const roomId = activeRoomIdRef.current;
    if (!client || roomId === 'local' || !navigator.onLine) return;

    setSyncStatus('syncing');
    const { error } = await client
      .from(TABLE_NAME)
      .delete()
      .eq('room_id', roomId)
      .in('id', ids);

    if (error) {
      setSyncStatus('error');
      setSyncError(error.message);
    } else {
      setSyncStatus('synced');
      setSyncError(null);
      setLastSyncedAt(new Date().toISOString());
    }
  }, []);

  // Full pull & merge sync with Supabase
  const syncNow = useCallback(
    async (pushLocalIfRemoteEmpty = true) => {
      const config = syncConfigRef.current;
      const roomId = activeRoomIdRef.current;
      const creds = resolveSupabaseCredentials(config);

      if (!creds.url || !creds.anonKey || roomId === 'local') {
        setSyncStatus('local');
        setSyncError(null);
        return;
      }

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setSyncStatus('offline');
        return;
      }

      const client = getSupabaseClient(config);
      if (!client) {
        setSyncStatus('error');
        setSyncError('Invalid Supabase URL or Anon Key.');
        return;
      }

      setSyncStatus('connecting');
      setSyncError(null);

      try {
        const { data, error } = await client
          .from(TABLE_NAME)
          .select('*')
          .eq('room_id', roomId)
          .order('created_at', { ascending: false });

        if (error) {
          setSyncStatus('error');
          setSyncError(error.message);
          return;
        }

        const remoteItems = (data || [])
          .map((row) => sanitizeItem(row, roomId))
          .filter((i): i is InventoryItem => i !== null);

        // If connecting to a brand-new empty room while having local items, push them up
        const localItems = itemsRef.current;
        if (
          remoteItems.length === 0 &&
          localItems.length > 0 &&
          pushLocalIfRemoteEmpty
        ) {
          const migrated = localItems.map((item) => ({
            ...item,
            room_id: roomId,
            updated_at: new Date().toISOString(),
          }));
          setItems(migrated);
          const { error: uploadError } = await client
            .from(TABLE_NAME)
            .upsert(migrated, { onConflict: 'id' });
          if (uploadError) {
            setSyncStatus('error');
            setSyncError(uploadError.message);
            return;
          }
          setSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
          return;
        }

        // Otherwise merge remote items with any purely-local unsynced items from 'local' room
        const remoteMap = new Map(remoteItems.map((item) => [item.id, item]));
        const unsyncedLocal = localItems
          .filter((item) => item.room_id === 'local' && !remoteMap.has(item.id))
          .map((item) => ({ ...item, room_id: roomId }));

        if (unsyncedLocal.length > 0) {
          await client
            .from(TABLE_NAME)
            .upsert(unsyncedLocal, { onConflict: 'id' });
        }

        const merged = [...unsyncedLocal, ...remoteItems];
        setItems(merged);
        setSyncStatus('synced');
        setSyncError(null);
        setLastSyncedAt(new Date().toISOString());
      } catch (err) {
        setSyncStatus('error');
        setSyncError(
          err instanceof Error ? err.message : 'Failed to connect to Supabase.'
        );
      }
    },
    []
  );

  // Subscribe to Supabase Realtime when room + credentials are active and online
  useEffect(() => {
    if (!hydrated) return;

    const creds = resolveSupabaseCredentials(syncConfig);
    if (!creds.url || !creds.anonKey || activeRoomId === 'local') {
      setSyncStatus('local');
      setSyncError(null);
      return;
    }

    if (!isOnline) {
      setSyncStatus('offline');
      return;
    }

    const client = getSupabaseClient(syncConfig);
    if (!client) {
      setSyncStatus('error');
      setSyncError('Invalid Supabase credentials.');
      return;
    }

    syncNow(true);

    const channel = client
      .channel(`room:${activeRoomId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: TABLE_NAME,
          filter: `room_id=eq.${activeRoomId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const incoming = sanitizeItem(payload.new, activeRoomId);
            if (!incoming) return;
            setItems((prev) => {
              const idx = prev.findIndex((item) => item.id === incoming.id);
              if (idx === -1) {
                return [incoming, ...prev];
              }
              const next = [...prev];
              next[idx] = incoming;
              return next;
            });
            setLastSyncedAt(new Date().toISOString());
          } else if (payload.eventType === 'DELETE') {
            const deletedId = (payload.old as { id?: string })?.id;
            if (!deletedId) return;
            setItems((prev) => prev.filter((item) => item.id !== deletedId));
            setLastSyncedAt(new Date().toISOString());
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          setSyncStatus('synced');
        }
      });

    return () => {
      client.removeChannel(channel);
    };
  }, [hydrated, syncConfig, activeRoomId, isOnline, syncNow]);

  // Update sync configuration
  const updateSyncConfig = useCallback((nextConfig: SyncConfig) => {
    const cleaned: SyncConfig = {
      roomCode: normalizeRoomCode(nextConfig.roomCode),
      pin: nextConfig.pin.trim(),
      customSupabaseUrl: nextConfig.customSupabaseUrl.trim(),
      customSupabaseAnonKey: nextConfig.customSupabaseAnonKey.trim(),
    };
    saveSyncConfig(cleaned);
    setSyncConfigState(cleaned);
  }, []);

  // CRUD actions (optimistic local update + background Supabase sync)
  const addItem = useCallback(
    (input: NewItemInput) => {
      const now = new Date().toISOString();
      const newItem: InventoryItem = {
        id: generateId(),
        room_id: activeRoomIdRef.current,
        name: input.name.trim(),
        category: input.category,
        tracking_mode: input.tracking_mode,
        quantity: Math.max(0, Math.floor(input.quantity)),
        unit: input.unit.trim() || 'pcs',
        min_threshold: Math.max(0, Math.floor(input.min_threshold)),
        level: input.level,
        manual_bring: Boolean(input.manual_bring),
        is_one_off: Boolean(input.is_one_off),
        packed: false,
        bring_qty: Math.max(1, Math.floor(input.bring_qty || 1)),
        notes: (input.notes || '').trim(),
        created_at: now,
        updated_at: now,
      };
      setItems((prev) => [newItem, ...prev]);
      void pushUpsert(newItem);
      return newItem;
    },
    [pushUpsert]
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<InventoryItem>) => {
      const existing = itemsRef.current.find((item) => item.id === id);
      if (!existing) return;

      const updated: InventoryItem = {
        ...existing,
        ...patch,
        id: existing.id,
        room_id: activeRoomIdRef.current,
        updated_at: new Date().toISOString(),
      };
      const next = itemsRef.current.map((item) =>
        item.id === id ? updated : item
      );
      itemsRef.current = next;
      setItems(next);
      void pushUpsert(updated);
    },
    [pushUpsert]
  );

  const deleteItem = useCallback(
    (id: string) => {
      const next = itemsRef.current.filter((item) => item.id !== id);
      itemsRef.current = next;
      setItems(next);
      void pushDelete([id]);
    },
    [pushDelete]
  );

  const adjustQuantity = useCallback(
    (id: string, delta: number) => {
      const existing = itemsRef.current.find((item) => item.id === id);
      if (!existing) return;

      const nextQty = Math.max(0, existing.quantity + delta);
      const suggestedBring =
        existing.min_threshold > 0 && nextQty < existing.min_threshold
          ? Math.max(1, existing.min_threshold - nextQty + 1)
          : existing.bring_qty;
      const updated: InventoryItem = {
        ...existing,
        quantity: nextQty,
        bring_qty: suggestedBring,
        room_id: activeRoomIdRef.current,
        updated_at: new Date().toISOString(),
      };
      const next = itemsRef.current.map((item) =>
        item.id === id ? updated : item
      );
      itemsRef.current = next;
      setItems(next);
      void pushUpsert(updated);
    },
    [pushUpsert]
  );

  const setItemLevel = useCallback(
    (id: string, level: ItemLevel) => {
      updateItem(id, {
        level,
        // If user marks it back to Full directly, clear packed flag
        ...(level === 'full' ? { packed: false } : {}),
      });
    },
    [updateItem]
  );

  const toggleManualBring = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      updateItem(id, {
        manual_bring: !target.manual_bring,
        packed: !target.manual_bring ? target.packed : false,
      });
    },
    [updateItem]
  );

  const togglePacked = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((i) => i.id === id);
      if (!target) return;
      updateItem(id, {
        packed: !target.packed,
        bring_qty: getSuggestedBringQty(target),
      });
    },
    [updateItem]
  );

  const setBringQty = useCallback(
    (id: string, nextQty: number) => {
      updateItem(id, { bring_qty: Math.max(1, Math.floor(nextQty)) });
    },
    [updateItem]
  );

  const setAllBringPacked = useCallback(
    (ids: string[], packed: boolean) => {
      if (ids.length === 0) return;
      const idSet = new Set(ids);
      const changed: InventoryItem[] = [];
      const now = new Date().toISOString();

      const nextList = itemsRef.current.map((item) => {
        if (!idSet.has(item.id) || item.packed === packed) return item;
        const next: InventoryItem = {
          ...item,
          packed,
          bring_qty: getSuggestedBringQty(item),
          room_id: activeRoomIdRef.current,
          updated_at: now,
        };
        changed.push(next);
        return next;
      });

      if (changed.length > 0) {
        itemsRef.current = nextList;
        setItems(nextList);
        void pushBulkUpsert(changed);
      }
    },
    [pushBulkUpsert]
  );

  /**
   * One-Tap Restock:
   * - Level items -> set to 'full', clear manual_bring & packed
   * - Count items -> add bring_qty to quantity, clear manual_bring & packed
   * - One-off items -> remove from list once brought back to dorm
   */
  const restockPackedItems = useCallback(() => {
    const now = new Date().toISOString();
    const updatedBatch: InventoryItem[] = [];
    const deletedOneOffIds: string[] = [];
    const nextList: InventoryItem[] = [];

    for (const item of itemsRef.current) {
      if (!item.packed) {
        nextList.push(item);
        continue;
      }
      if (item.is_one_off) {
        deletedOneOffIds.push(item.id);
        continue;
      }
      const restocked: InventoryItem =
        item.tracking_mode === 'level'
          ? {
              ...item,
              level: 'full',
              manual_bring: false,
              packed: false,
              room_id: activeRoomIdRef.current,
              updated_at: now,
            }
          : {
              ...item,
              quantity: item.quantity + getSuggestedBringQty(item),
              manual_bring: false,
              packed: false,
              bring_qty: 1,
              room_id: activeRoomIdRef.current,
              updated_at: now,
            };
      updatedBatch.push(restocked);
      nextList.push(restocked);
    }

    itemsRef.current = nextList;
    setItems(nextList);

    if (updatedBatch.length > 0) {
      void pushBulkUpsert(updatedBatch);
    }
    if (deletedOneOffIds.length > 0) {
      void pushDelete(deletedOneOffIds);
    }

    return updatedBatch.length + deletedOneOffIds.length;
  }, [pushBulkUpsert, pushDelete]);

  const loadStarterPack = useCallback(() => {
    const starter = createStarterItems(activeRoomIdRef.current);
    setItems((prev) => [...starter, ...prev]);
    void pushBulkUpsert(starter);
  }, [pushBulkUpsert]);

  const importItems = useCallback(
    (imported: InventoryItem[], mode: 'merge' | 'replace') => {
      const roomId = activeRoomIdRef.current;
      const normalized = imported.map((item) => ({
        ...item,
        room_id: roomId,
        updated_at: new Date().toISOString(),
      }));

      if (mode === 'replace') {
        const oldIds = itemsRef.current.map((i) => i.id);
        setItems(normalized);
        if (oldIds.length > 0) {
          void pushDelete(oldIds);
        }
        void pushBulkUpsert(normalized);
      } else {
        setItems((prev) => {
          const map = new Map(prev.map((i) => [i.id, i]));
          for (const item of normalized) {
            map.set(item.id, item);
          }
          return Array.from(map.values());
        });
        void pushBulkUpsert(normalized);
      }
    },
    [pushBulkUpsert, pushDelete]
  );

  return {
    items,
    hydrated,
    syncConfig,
    activeRoomId,
    syncStatus,
    syncError,
    lastSyncedAt,
    isOnline,
    updateSyncConfig,
    syncNow,
    addItem,
    updateItem,
    deleteItem,
    adjustQuantity,
    setItemLevel,
    toggleManualBring,
    togglePacked,
    setBringQty,
    setAllBringPacked,
    restockPackedItems,
    loadStarterPack,
    importItems,
  };
}
