import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, FlatList, Alert, TouchableOpacity } from 'react-native';
import { useTheme } from '../../utils/ThemeContext';
import { Ionicons } from '@expo/vector-icons';

import { database } from '../../utils/firebaseConfig';
import {
  ref,
  query,
  orderByChild,
  limitToLast,
  remove,
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  off,
} from 'firebase/database';

import AsyncStorage from '@react-native-async-storage/async-storage';

// Replace with your actual pondId source if needed
const POND_ID = 'FnG68AEU5bdIMoBDXk5I';
const EVENTS_BASE = `/ponds/${POND_ID}/events`;
const EVENTS_COUNTER = `/ponds/${POND_ID}/eventsCounter`;

// where we store the frozen timestamps in local storage
const FREEZE_STORE_KEY = `notifFreeze:${POND_ID}`;

type EventItem = {
  id: string;
  message: string;
  createdAtMs: number; // UI-frozen time
  type?: string;
  topic?: string;
  severity?: string;
  source?: string;
};

// ---------- Timestamp normalizer (robust) ----------
const normalizeTsToMs = (raw: unknown): number => {
  let n = Number(raw);
  if (!isFinite(n) || n <= 0) return Date.now();

  // seconds → ms
  if (n < 1e11) n = n * 1000;
  // microseconds → ms
  else if (n > 1e14) n = Math.floor(n / 1000);

  // If it's absurdly far in the future, try recover from double-multiply; else clamp to now
  const now = Date.now();
  if (n - now > 365 * 24 * 3600 * 1000) {
    const maybeMs = Math.floor(n / 1000);
    if (maybeMs > 1e11 && Math.abs(maybeMs - now) < Math.abs(n - now)) {
      n = maybeMs;
    } else {
      n = now;
    }
  }
  return n;
};

// --- UI helpers ---
const topicToIcon = (t: string) => {
  const T = (t || '').toUpperCase();
  if (T.includes('AMMONIA')) return 'water';
  if (T.includes('PH')) return 'speedometer';
  if (T.includes('TEMP')) return 'thermometer';
  if (T.includes('FEED')) return 'fish';
  if (T.includes('WATER') || T.includes('DRAIN')) return 'refresh';
  if (T.includes('DOSING')) return 'beaker';
  return 'notifications';
};

const topicToAccent = (t: string) => {
  const T = (t || '').toUpperCase();
  if (T.includes('AMMONIA')) return '#D32F2F';   // red
  if (T.includes('PH'))      return '#F57C00';   // orange
  if (T.includes('TEMP'))    return '#1976D2';   // blue
  if (T.includes('FEED'))    return '#388E3C';   // green
  if (T.includes('WATER') || T.includes('DRAIN')) return '#00796B'; // teal
  if (T.includes('DOSING'))  return '#6A1B9A';   // purple
  return '#5E6B7A'; // neutral
};

const makeTitle = (topic?: string, message?: string) => {
  const t = (topic || '').toUpperCase();
  const m = (message || '').toLowerCase();

  if (t.includes('AMMONIA')) {
    if (m.includes('normalized')) return 'Ammonia normalized';
    if (m.includes('dose')) return 'Ammonia dosing';
    return 'Ammonia alert';
  }
  if (t.includes('PH')) {
    if (m.includes('started')) return 'pH dosing started';
    if (m.includes('complete')) return 'pH dosing complete';
    return 'pH adjustment';
  }
  if (t.includes('TEMP')) {
    if (m.includes('back to normal')) return 'Temperature normalized';
    if (m.includes('low')) return 'Temperature low';
    if (m.includes('high')) return 'Temperature high';
    return 'Temperature-based action';
  }
  if (t.includes('FEED')) {
    if (m.includes('completed')) return 'Feeding completed';
    if (m.includes('started')) return 'Feeding started';
    return 'Feeding';
  }
  if (t.includes('WATER') || t.includes('DRAIN')) {
    if (m.includes('completed')) return 'Water change completed';
    if (m.includes('started')) return 'Water change started';
    return 'Water change';
  }
  if (t.includes('DOSING')) return 'Dosing';

  // fallback: first phrase of message
  if (message && message.length > 0) {
    const first = message.split(/[\.\n]/)[0];
    return first.length > 64 ? first.slice(0, 61) + '…' : first;
  }
  return 'System event';
};

export default function NotificationPage() {
  const { isDarkMode } = useTheme();
  const [items, setItems] = useState<EventItem[]>([]);
  const freezeRef = useRef<Record<string, number>>({}); // id -> frozen createdAtMs

  // load frozen timestamps once
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(FREEZE_STORE_KEY);
        if (raw) freezeRef.current = JSON.parse(raw);
      } catch (e) {
        console.warn('[Notif] Failed to load frozen timestamps', e);
      }
    })();
  }, []);

  const persistFreezeMap = async () => {
    try {
      await AsyncStorage.setItem(FREEZE_STORE_KEY, JSON.stringify(freezeRef.current));
    } catch (e) {
      console.warn('[Notif] Failed to save frozen timestamps', e);
    }
  };

  // Keep a Map for quick lookup when updating/removing
  const listMapRef = useRef<Map<string, EventItem>>(new Map());

    useEffect(() => {
      let loaded = false;

      // Step 1: load frozen timestamps before listening
      const loadFreeze = async () => {
        try {
          const raw = await AsyncStorage.getItem(FREEZE_STORE_KEY);
          if (raw) freezeRef.current = JSON.parse(raw);
          loaded = true;
          startListening(); // ✅ start Firebase listeners only after freeze map loaded
        } catch (e) {
          console.warn('[Notif] Failed to load frozen timestamps', e);
          loaded = true;
          startListening();
        }
      };

      loadFreeze();

      // Step 2: define Firebase listeners AFTER freeze map loaded
      const startListening = () => {
        const qRef = query(ref(database, EVENTS_BASE), orderByChild('ts'), limitToLast(200));

        const handleAdded = (snap: any) => {
          if (!loaded) return; // just in case
          const id = String(snap.key ?? '');
          const v = snap.val();
          if (!v || typeof v !== 'object') return;

          // accept multiple timestamp field names
          const rawTs = v.ts ?? v.createdAt ?? v.time ?? v.date;
          const normalized = normalizeTsToMs(rawTs);
          let frozen = freezeRef.current[id];

          if (!frozen) {
            // ✅ Use normalized if valid, otherwise fallback to Firebase push key time
            if (normalized && isFinite(normalized)) frozen = normalized;
            else {
              // Extract approximate time from Firebase push ID (first 8 chars are timestamp)
              try {
                const pushTime = parseInt(id.substring(0, 8), 16);
                frozen = pushTime ? pushTime * 1000 : Date.now();
              } catch {
                frozen = Date.now();
              }
            }
            freezeRef.current[id] = frozen;
            persistFreezeMap();
          }

          const item: EventItem = {
            id,
            message: typeof v.message === 'string' ? v.message : JSON.stringify(v),
            createdAtMs: frozen,
            type: v.type,
            topic: v.topic,
            severity: v.severity,
            source: v.source,
          };

          listMapRef.current.set(id, item);
          const next = Array.from(listMapRef.current.values()).sort(
            (a, b) => b.createdAtMs - a.createdAtMs
          );
          setItems(next);
        };

        const handleChanged = (snap: any) => {
          const id = String(snap.key ?? '');
          const v = snap.val();
          if (!v || typeof v !== 'object') return;

          const existing = listMapRef.current.get(id);
          const rawTs = v.ts ?? v.createdAt ?? v.time ?? v.date ?? Date.now();

          const item: EventItem = {
            id,
            message: typeof v.message === 'string' ? v.message : JSON.stringify(v),
            createdAtMs: existing?.createdAtMs ?? freezeRef.current[id] ?? normalizeTsToMs(rawTs),
            type: v.type,
            topic: v.topic,
            severity: v.severity,
            source: v.source,
          };

          listMapRef.current.set(id, item);
          const next = Array.from(listMapRef.current.values()).sort(
            (a, b) => b.createdAtMs - a.createdAtMs
          );
          setItems(next);
        };

        const handleRemoved = (snap: any) => {
          const id = String(snap.key ?? '');
          listMapRef.current.delete(id);
          delete freezeRef.current[id];
          persistFreezeMap();

          const next = Array.from(listMapRef.current.values()).sort(
            (a, b) => b.createdAtMs - a.createdAtMs
          );
          setItems(next);
        };

        const a = onChildAdded(qRef, handleAdded);
        const c = onChildChanged(qRef, handleChanged);
        const r = onChildRemoved(qRef, handleRemoved);

        return () => {
          off(qRef, 'child_added', a);
          off(qRef, 'child_changed', c);
          off(qRef, 'child_removed', r);
        };
      };

      // cleanup if unmounted
      return () => {
        listMapRef.current.clear();
      };
    }, []);

  const confirmDelete = (it: EventItem) => {
    Alert.alert(
      'Delete notification',
      'Are you sure you want to delete this notification?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await remove(ref(database, `/ponds/${POND_ID}/events/${it.id}`));
              // also drop from frozen map so it doesn’t linger
              delete freezeRef.current[it.id];
              await persistFreezeMap();
            } catch (e) {
              console.warn('Failed to delete event:', e);
              Alert.alert('Error', 'Failed to delete the notification. Please try again.');
            }
          },
        },
      ]
    );
  };

  const confirmDeleteAll = () => {
    if (items.length === 0) return;

    Alert.alert(
      'Delete all notifications',
      'This will permanently remove all notifications for this pond. Continue?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete all',
          style: 'destructive',
          onPress: async () => {
            try {
              // Delete the entire events node
              await remove(ref(database, EVENTS_BASE));
              // Optional: reset the counter
              await remove(ref(database, EVENTS_COUNTER));
              // Clear local caches
              listMapRef.current.clear();
              freezeRef.current = {};
              await persistFreezeMap();
              setItems([]);
            } catch (e) {
              console.warn('Failed to delete all events:', e);
              Alert.alert('Error', 'Failed to delete all notifications. Please try again.');
            }
          },
        },
      ],
    );
  };

  const renderItem = ({ item }: { item: EventItem }) => {
    const topicOrMsg = item.topic || item.message || '';
    const accent = topicToAccent(topicOrMsg);
    const icon = topicToIcon(topicOrMsg);
    const title = makeTitle(item.topic, item.message);

    // ✅ show only the frozen timestamp as PH local time (no “x ago”)
    const dateStr = new Date(item.createdAtMs || 0).toLocaleString('en-PH', {
      timeZone: 'Asia/Manila',
    });

    return (
      <View
        style={[
          styles.cardWrapper,
          { borderLeftColor: accent, backgroundColor: isDarkMode ? '#2A2A2A' : '#FFFFFF' },
        ]}
      >
        <View style={[styles.iconWrap, { backgroundColor: `${accent}22` }]}>
          <Ionicons name={icon as any} size={20} color={accent} />
        </View>

        <View style={{ flex: 1 }}>
          <View style={styles.headerRow}>
            <Text style={[styles.title, { color: isDarkMode ? '#fff' : '#0F172A' }]}>
              {title}
            </Text>
            <TouchableOpacity onPress={() => confirmDelete(item)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="trash-outline" size={18} color={isDarkMode ? '#ff8a80' : '#cc0000'} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.message, { color: isDarkMode ? '#C7CED9' : '#475569' }]}>
            {item.message}
          </Text>

          <View style={styles.footerRow}>
            <View style={[styles.timePill, { backgroundColor: isDarkMode ? '#3A3A3A' : '#F1F5F9' }]}>
              <Ionicons name="time-outline" size={12} color={isDarkMode ? '#CBD5E1' : '#64748B' } />
              <Text style={[styles.timeText, { color: isDarkMode ? '#CBD5E1' : '#64748B' }]}>
                {dateStr}
              </Text>
            </View>
            {item.source ? (
              <Text style={[styles.sourceText, { color: isDarkMode ? '#AAB3BE' : '#6B7280' }]}>
                {item.source}
              </Text>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isDarkMode ? '#1F1F1F' : '#ff894b' },
      ]}
    >
      <View style={styles.topBar}>
        <Text style={[styles.header, { color: '#fff' }]}>Notification Logs</Text>
        <TouchableOpacity
          onPress={confirmDeleteAll}
          disabled={items.length === 0}
          style={[
            styles.clearAllBtn,
            { opacity: items.length === 0 ? 0.5 : 1 },
          ]}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Ionicons name="trash-bin-outline" size={16} color="#fff" />
          <Text style={styles.clearAllText}>Clear all</Text>
        </TouchableOpacity>
      </View>
      {items.length === 0 ? (
        <Text style={[styles.empty, { color: isDarkMode ? '#aaa' : '#333' }]}>
          No notifications yet.
        </Text>
      ) : (
        <FlatList
          data={items}
          renderItem={renderItem}
          keyExtractor={(x) => x.id}
          contentContainerStyle={{ paddingBottom: 24 }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  header: { fontSize: 22, fontWeight: 'bold', marginBottom: 20 },
  cardWrapper: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    borderRadius: 14,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 1,
    borderLeftWidth: 4,
    gap: 12,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  clearAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clearAllText: { color: '#fff', fontWeight: '600', fontSize: 13 },

  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 16, fontWeight: '700' },
  message: { fontSize: 14, marginTop: 6, lineHeight: 20 },
  footerRow: { marginTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  timeText: { fontSize: 12 },
  sourceText: { fontSize: 12 },
  empty: { fontSize: 16, textAlign: 'center', marginTop: 40 },
});
