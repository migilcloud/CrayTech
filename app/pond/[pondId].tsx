import { useLocalSearchParams, useRouter, useNavigation } from 'expo-router';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
  Platform,
  TextInput,
  Keyboard,
  ActivityIndicator,
} from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Picker } from '@react-native-picker/picker';
import { PondStore } from '../../utils/pondDataStore';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { Dimensions } from 'react-native';
import { useTheme } from '../../utils/ThemeContext'; // Import theme context
import { doc, getDoc, deleteDoc, updateDoc, setDoc} from 'firebase/firestore';
import { db, database } from '../../utils/firebaseConfig';
import { getDatabase, ref, set, onValue, remove, get, update } from 'firebase/database';

  // Toggle to true ONLY when debugging locally
const VERBOSE_LOGS = false;
const vLog = (...args: any[]) => {
  if (__DEV__ && VERBOSE_LOGS) console.log(...args);
};

export default function PondDetailScreen() {
  const { pondId } = useLocalSearchParams();
  const router = useRouter();
  const { isDarkMode } = useTheme(); // Use dark mode
  const navigation = useNavigation<any>();
  const [isNavigatingBack, setIsNavigatingBack] = useState(false);
  const [feedingTime1, setFeedingTime1] = useState<Date | null>(null);
  const [feedingTime2, setFeedingTime2] = useState<Date | null>(null);
  const [totalFeed, setTotalFeed] = useState<number | null>(null);
  const [release1, setRelease1] = useState<number | null>(null);
  const [release2, setRelease2] = useState<number | null>(null);
  const [soldInput, setSoldInput] = useState('');
  const [transferredInput, setTransferredInput] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [showEditDatePicker, setShowEditDatePicker] = useState(false);
  const [activeReport, setActiveReport] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [editedName, setEditedName] = useState('');
  const [editedBatchNumber, setEditedBatchNumber] = useState('');
  const [editedQuantity, setEditedQuantity] = useState('');
  const [editedPondType, setEditedPondType] = useState('');
  const [editedGender, setEditedGender] = useState('');
  const [editedStockingDate, setEditedStockingDate] = useState(new Date());
  const [pond, setPond] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [currentPH, setCurrentPH] = useState('--');
  const [currentAmmonia, setCurrentAmmonia] = useState('--');
  const [currentTemp, setCurrentTemp] = useState('--');
  const [draftTime1, setDraftTime1] = useState<Date | null>(null);
  const [draftTime2, setDraftTime2] = useState<Date | null>(null);
  const [dailySnaps, setDailySnaps] = useState<Record<string, { ph?: number; ammonia?: number; temp?: number }>>({});
  const [survivalEvents, setSurvivalEvents] = useState<Array<{ ts: number; sold?: number; transferred?: number; survivalRate?: number }>>([]);
  const [historyData, setHistoryData] = useState<Array<{ts:number; ph?:number; ammonia?:number; temp?:number}>>([]);
  const [wcIntervalDays, setWcIntervalDays] = useState<number | null>(null);
  const [wcNextDueMs, setWcNextDueMs] = useState<number | null>(null);
  const [wcRemainMs, setWcRemainMs] = useState<number>(0);
  const [activeLogView, setActiveLogView] = useState<'survival' | 'details'>('survival');
  const [pondLogs, setPondLogs] = useState<Array<{ ts: number; changes: string }>>([]);



      // Date → "YYYY-MM-DD"
    const toYMD = (d: Date | number) => {
      const x = typeof d === 'number' ? new Date(d) : d;
      const y = x.getFullYear();
      const m = String(x.getMonth() + 1).padStart(2, '0');
      const dd = String(x.getDate()).padStart(2, '0');
      return `${y}-${m}-${dd}`;
    };

    const normalize = (d: Date) =>
    new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), 0, 0);

  const handleBackPress = () => {
    if (isNavigatingBack) return;             // debounce
    setIsNavigatingBack(true);

  try {
    // Close transient UI that can crash when unmounting
    Keyboard.dismiss();
    if (showEditDatePicker) setShowEditDatePicker(false);

    // Small delay lets pickers close cleanly before unmount
    setTimeout(() => {
      try {
        if (typeof navigation?.canGoBack === 'function' && navigation.canGoBack()) {
          navigation.goBack();
        } else {
          // ✅ Fallback: go to your pond list (adjust if needed)
          router.replace('/(tabs)/dashboard');
        }
      } catch (err) {
        // Final safety net: take user home/root
        router.replace('/');
      } finally {
        // Re-enable after a moment in case user returns here
        setTimeout(() => setIsNavigatingBack(false), 300);
      }
    }, 60);
  } catch {
    setIsNavigatingBack(false);
  }
};

  // --- Listen to pondDetailsLogs in RTDB ---
useEffect(() => {
  if (!pondId) return;
  const logsRef = ref(database, `ponds/${pondId}/detailsLogs`);
  const unsub = onValue(logsRef, (snap) => {
    const raw = snap.val();
    if (!raw) { setPondLogs([]); return; }

    const logs: Array<{ ts: number; changes: string }> = [];
    Object.entries(raw).forEach(([id, val]: any) => {
      if (val && val.ts && val.changes) logs.push({ ts: val.ts, changes: val.changes });
    });
    logs.sort((a, b) => b.ts - a.ts);
    setPondLogs(logs);
  });
  return () => unsub();
}, [pondId]);

  useEffect(() => {
    if (!pondId) return;
    const wcRef = ref(database, `ponds/${pondId}/maintenance/waterChange`);
    const off = onValue(wcRef, (snap) => {
      const v = snap.val() || {};
      // intervalDays (number), lastUnix (sec), nextDueUnix (sec)
      if (typeof v.intervalDays === 'number') setWcIntervalDays(v.intervalDays);
      if (typeof v.nextDueUnix === 'number') {
        setWcNextDueMs(v.nextDueUnix * 1000); // sec -> ms
      } else {
        setWcNextDueMs(null);
      }
    });
    return () => off();
  }, [pondId]);

  useEffect(() => {
    const tick = () => {
      if (!wcNextDueMs) { setWcRemainMs(0); return; }
      setWcRemainMs(Math.max(0, wcNextDueMs - Date.now()));
    };
    tick(); // run immediately on mount/changes

    const id = setInterval(tick, 60 * 1000); // every minute
    return () => clearInterval(id);
  }, [wcNextDueMs]);

  useEffect(() => {
      if (!pondId) return;
      const dailyRef = ref(database, `ponds/${pondId}/reports/daily`);
      const off = onValue(dailyRef, (snap) => {
        const v = snap.val() || {};
        vLog('daily snapshots keys:', Object.keys(v));
        setDailySnaps(v);
      });
      return () => off();
    }, [pondId]);

// --- Listen to survivalHistory in RTDB ---
    useEffect(() => {
      if (!pondId) return;

      const survRef = ref(database, `ponds/${pondId}/survivalHistory`);
      const unsub = onValue(survRef, (snap) => {
        const raw = snap.val();
        if (!raw) {
          setSurvivalEvents([]);
          return;
        }

        const events: Array<{ ts: number; sold?: number; transferred?: number }> = [];

        Object.entries(raw).forEach(([id, val]: any) => {
          if (val) {
            const ts = val.ts ?? Date.now(); // ✅ read from inside record
            events.push({ ts, ...val });
          }
        });

        // sort oldest → newest
        events.sort((a, b) => b.ts - a.ts);
        setSurvivalEvents(events);
      });

      return () => unsub();
    }, [pondId]);


    useEffect(() => {
      if (!pondId) return;

      const telemetryRef = ref(database, `ponds/${pondId}/telemetry`);
      const unsubscribe = onValue(telemetryRef, (snapshot) => {
        const data = snapshot.val();
        if (data) {
          setCurrentTemp(
            typeof data.tempC === 'number' ? data.tempC.toFixed(1) : '--'
          );
          setCurrentPH(
            typeof data.ph === 'number' ? data.ph.toFixed(2) : '--'
          );
          setCurrentAmmonia(
            typeof data.ammonia === 'number' ? data.ammonia.toFixed(2) : '--'
          );
        } else {
          setCurrentTemp('--');
          setCurrentPH('--');
          setCurrentAmmonia('--');
        }
      });

      return () => unsubscribe();
    }, [pondId]);

    const SURV_HISTORY_PATH = `ponds/${pondId}/survivalHistory`;
    const SURV_CYCLE_PATH   = `ponds/${pondId}/survivalCycle`;

    const getNextEventKey = async () => {
      const survRef = ref(database, SURV_HISTORY_PATH);
      const snap = await get(survRef);
      const count = snap.exists() ? Object.keys(snap.val()).length : 0;
      return `S${count + 1}`;
    };

    useEffect(() => {
      const fetchPond = async () => {
        try {
          const docRef = doc(db, 'ponds', pondId as string);
          const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
          const data = docSnap.data();
          setPond({ id: docSnap.id, ...data });

          // 👇 hydrate saved schedule into state
          if (data.feedingTime1) setFeedingTime1(new Date(data.feedingTime1));
          if (data.feedingTime2) setFeedingTime2(new Date(data.feedingTime2));
          if (typeof data.totalFeed === 'number') setTotalFeed(data.totalFeed);
          if (typeof data.release1 === 'number') setRelease1(data.release1);
          if (typeof data.release2 === 'number') setRelease2(data.release2);
        } else {
          setPond(null);
        }
        } catch (err) {
          console.error('Error fetching pond:', err);
          setPond(null);
        } finally {
          setLoading(false);
        }
      };

      if (pondId) {
        fetchPond();
      }
    }, [pondId]);

    useEffect(() => {
      if (!pondId) return;

      const baseHistoryRef = ref(database, `ponds/${pondId}/telemetryHistory`);
      const unsub = onValue(baseHistoryRef, (snap) => {
        const raw = snap.val();
        vLog("history snapshot keys:", Object.keys(raw || {}));

        if (!raw) {
          setHistoryData([]);
          return;
        }

        const merged: Array<{ ts: number; ph?: number; ammonia?: number; temp?: number }> = [];

        const pushEntries = (sensorKey: "ph" | "ammonia" | "tempC") => {
          if (!raw[sensorKey]) return;
          Object.entries(raw[sensorKey]).forEach(([id, val]: any) => {
            const ts = val?.lastSent ? new Date(val.lastSent).getTime() : parseInt(id); 
            if (!ts || val?.status === undefined) return;

            const found = merged.find((m) => m.ts === ts);
            if (found) {
              found[sensorKey === "tempC" ? "temp" : sensorKey] = Number(val.status);
            } else {
              merged.push({
                ts,
                [sensorKey === "tempC" ? "temp" : sensorKey]: Number(val.status),
              });
            }
          });
        };

        pushEntries("ph");
        pushEntries("ammonia");
        pushEntries("tempC");

        merged.sort((a, b) => a.ts - b.ts);
        vLog("merged length:", merged.length);

        setHistoryData(merged);
      });

      return () => unsub();
    }, [pondId]);

    useEffect(() => {
      vLog("historyData len:", historyData.length);
    }, [historyData]);

        const avgOrU = (arr: number[]) =>
      arr.length ? +(arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(2) : undefined;

    const freezeFinishedDays = useCallback(async () => {
      if (!pondId || historyData.length === 0) return;

      const today = toYMD(new Date());

      // Collect live samples by finished day (exclude today)
      const byDay: Record<string, { ph: number[]; nh: number[]; t: number[] }> = {};
      for (const pt of historyData) {
        const k = toYMD(pt.ts);
        if (k === today) continue;
        if (!byDay[k]) byDay[k] = { ph: [], nh: [], t: [] };
        if (Number.isFinite(pt.ph)) byDay[k].ph.push(pt.ph as number);
        if (Number.isFinite(pt.ammonia)) byDay[k].nh.push(pt.ammonia as number);
        if (Number.isFinite(pt.temp)) byDay[k].t.push(pt.temp as number);
      }

      // ✅ carry-forward fallback
      let lastKnown = { ph: undefined as number | undefined, nh: undefined as number | undefined, t: undefined as number | undefined };

      for (const [k, arrs] of Object.entries(byDay)) {
        if (dailySnaps[k]) continue; // already frozen

        const payload: any = {};

        const p = avgOrU(arrs.ph);
        const n = avgOrU(arrs.nh);
        const t = avgOrU(arrs.t);

        // store last known values for continuity
        if (p !== undefined) lastKnown.ph = p;
        if (n !== undefined) lastKnown.nh = n;
        if (t !== undefined) lastKnown.t = t;

        // fallback to last known if undefined
        payload.ph = p !== undefined ? p : lastKnown.ph;
        payload.ammonia = n !== undefined ? n : lastKnown.nh;
        payload.temp = t !== undefined ? t : lastKnown.t;

        // only write if any field has value
        if (
          payload.ph !== undefined ||
          payload.ammonia !== undefined ||
          payload.temp !== undefined
        ) {
          vLog('freezing daily snapshot with fallback', k, payload);
          await set(ref(database, `ponds/${pondId}/reports/daily/${k}`), payload);
        }
      }
    }, [pondId, historyData, dailySnaps]);

    useEffect(() => {
      freezeFinishedDays();
    }, [freezeFinishedDays]);


    if (loading) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: isDarkMode ? '#121212' : '#fff' }}>
          <Ionicons name="fish" size={48} color={isDarkMode ? '#1E88E5' : '#FF6347'} style={{ marginBottom: 20 }} />
          <ActivityIndicator size="large" color={isDarkMode ? '#1E88E5' : '#FF6347'} />
          <Text style={{ marginTop: 12, fontSize: 16, color: isDarkMode ? '#fff' : '#333' }}>
            Loading pond details...
          </Text>
        </View>
      );
    }

    if (!pond) {
      return (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={{ color: isDarkMode ? '#fff' : '#000' }}>Pond not found.</Text>
          <TouchableOpacity onPress={handleBackPress} style={{ marginTop: 20 }}>
            <Text style={{ color: '#1E88E5' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // open dialogs with a starting value (saved value or "now")
    const openPicker1 = () => {
      DateTimePickerAndroid.open({
        mode: 'time',
        is24Hour: false,
        value: draftTime1 ?? feedingTime1 ?? new Date(),
        onChange: (event, selectedDate) => {
          if (event.type === 'set' && selectedDate) setDraftTime1(normalize(selectedDate));
        },
      });
    };

    const fmtCountdown = (ms: number) => {
      const totalHours = Math.max(0, Math.floor(ms / (1000 * 60 * 60)));
      const d = Math.floor(totalHours / 24);
      const h = totalHours % 24;
      return `${d}d ${h}h`;
    };

    const FIXED_SCALES = {
      pH:      { min: 6.0,  max: 9.0,  step: 0.5 },
      ammonia: { min: 0.0,  max: 1.0,  step: 0.2 },
      temp:    { min: 20.0, max: 40.0, step: 4   },
    };

    const openPicker2 = () => {
      DateTimePickerAndroid.open({
        mode: 'time',
        is24Hour: false,
        value: draftTime2 ?? feedingTime2 ?? new Date(),
        onChange: (event, selectedDate) => {
          if (event.type === 'set' && selectedDate) setDraftTime2(normalize(selectedDate)); // 👈 fix here
        },
      });
    };

  const handleDelete = () => {
    Alert.alert('Delete Pond', 'Are you sure you want to delete this pond?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            const id = pondId as string;

            // Firestore
            await deleteDoc(doc(db, 'ponds', id));

            // RTDB (remove both the pond tree and the id index)
            await Promise.all([
              remove(ref(database, `ponds/${id}`)),
              remove(ref(database, `pondIdIndex/${id}`)),
            ]);

            // Update local list & navigate back
            const updatedList = PondStore.getPondList().filter((p) => p.id !== id);
            PondStore.updatePondList(updatedList);
            router.replace('/(tabs)/dashboard');
          } catch (e) {
            console.error('Delete failed:', e);
            Alert.alert('Error', 'Failed to delete pond.');
          }
        },
      },
    ]);
  };

const SurvivalEvents = ({
  events,
}: {
  events: Array<{ ts: number; sold?: number; transferred?: number; survivalRate?: number }>;
}) => {
  return (
    <View style={{ marginTop: 20, paddingHorizontal: 10 }}>
      <Text style={{ fontWeight: "bold", fontSize: 16, marginBottom: 8 }}>
        Survival Events
      </Text>

      {events.length === 0 ? (
        <Text style={{ fontStyle: "italic", color: "#888" }}>No events yet.</Text>
      ) : (
        <ScrollView
          style={{ maxHeight: 180 }}
          nestedScrollEnabled={true}
          keyboardShouldPersistTaps="handled"
        >
          {events.map((ev, idx) => {
            const dateStr = new Date(ev.ts).toDateString();
            const isTransfer = !!ev.transferred;
            const isSold = !!ev.sold;
            const survivalRate =
              ev.survivalRate !== undefined ? `${ev.survivalRate}%` : "--";

            return (
              <View
                key={idx}
                style={{
                  backgroundColor: isTransfer
                    ? "rgba(76, 175, 80, 0.1)"
                    : "rgba(33, 150, 243, 0.1)",
                  borderLeftWidth: 4,
                  borderLeftColor: isTransfer ? "#4CAF50" : "#2196F3",
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 8,
                }}
              >
                <Text style={{ fontWeight: "600", fontSize: 13, color: "#333" }}>
                  {dateStr}
                </Text>

                {isSold && (
                  <Text style={{ color: "#1565C0", marginTop: 2 }}>
                    🦞 Sold {ev.sold}
                  </Text>
                )}
                {isTransfer && (
                  <Text style={{ color: "#2E7D32", marginTop: 2 }}>
                    🔁 Transferred {ev.transferred} — Survival Rate:{" "}
                    <Text style={{ fontWeight: "bold" }}>{survivalRate}</Text>
                  </Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
};

const PondDetailsLogs = ({
  logs,
}: {
  logs: Array<{ ts: number; changes: string }>;
}) => {
  return (
    <View style={{ marginTop: 20, paddingHorizontal: 10 }}>
      <Text style={{ fontWeight: "bold", fontSize: 16, marginBottom: 8 }}>
        Pond Details Logs
      </Text>
      {logs.length === 0 ? (
        <Text style={{ fontStyle: "italic", color: "#888" }}>No edit logs yet.</Text>
      ) : (
        <ScrollView
          style={{ maxHeight: 180 }}
          nestedScrollEnabled={true}
          keyboardShouldPersistTaps="handled"
        >
          {logs.map((log, idx) => (
            <View
              key={idx}
              style={{
                backgroundColor: "rgba(255, 152, 0, 0.1)",
                borderLeftWidth: 4,
                borderLeftColor: "#FF9800",
                borderRadius: 8,
                padding: 10,
                marginBottom: 8,
              }}
            >
              <Text style={{ fontWeight: "600", fontSize: 13, color: "#333" }}>
                {new Date(log.ts).toLocaleString()}
              </Text>
              <Text style={{ color: "#E65100", marginTop: 2 }}>
                ✏️ {log.changes}
              </Text>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
};

    const handleSaveSchedule = async () => {
      // use drafts if present; otherwise fall back to the last saved values
      const time1 = draftTime1 ?? feedingTime1;
      const time2 = draftTime2 ?? feedingTime2;

      if (!time1 || !time2) {
        Alert.alert('Incomplete', 'Please select both feeding times.');
        return;
      }

      const qty = parseInt(pond.crayfishQuantity);
      if (isNaN(qty) || qty <= 0) {
        Alert.alert('Invalid Quantity', 'Crayfish quantity must be greater than 0.');
        return;
      }

      let baseGrams = 0;
      switch (pond.pondType) {
        case 'Grow-Out Pond':   baseGrams = 0.1; break;
        case 'Semi-Adult Pond': baseGrams = 0.2; break;
        case 'Breeder Pond':    baseGrams = 0.3; break;
        default:                baseGrams = 0.1;
      }

      const stockingDate = new Date(pond.stockingDate);
      const daysPassed = (Date.now() - stockingDate.getTime()) / (1000 * 60 * 60 * 24);
      if (daysPassed >= 30) baseGrams += 0.1;

      const totalAmount = Math.round(baseGrams * qty);
      const releaseOne  = Math.round(totalAmount / 2);
      const releaseTwo  = Math.round(totalAmount / 2);

      try {
        // 1) Update UI state
        setFeedingTime1(time1);
        setFeedingTime2(time2);
        setTotalFeed(totalAmount);
        setRelease1(releaseOne);
        setRelease2(releaseTwo);

        // 2) Save to Firestore (for UI)
        await updateDoc(doc(db, 'ponds', pond.id), {
          feedingTime1: time1.toISOString(),
          feedingTime2: time2.toISOString(),
          totalFeed: totalAmount,
          release1: releaseOne,
          release2: releaseTwo,
        });

        // 3) 🔽 Mirror to RTDB (this is what the ESPs read)
        const h1 = time1.getHours();
        const m1 = time1.getMinutes();
        const h2 = time2.getHours();
        const m2 = time2.getMinutes();

        // ESPs use a single grams path; feed half each release (1..50 clamp).
        const gramsPerRelease = Math.max(1, Math.min(50, releaseOne || 0));

        await update(ref(database, `ponds/${pond.id}/feeding`), {
          release1Hour: h1,
          release1Minute: m1,
          release2Hour: h2,
          release2Minute: m2,
          grams: gramsPerRelease,
          scheduleToken: Date.now(),
        });

        // 4) Clear drafts
        setDraftTime1(null);
        setDraftTime2(null);

        Alert.alert('Saved', 'Feeding schedule updated successfully.');
      } catch (error) {
        console.error('Error saving schedule:', error);
        Alert.alert('Error', 'Failed to save feeding schedule.');
      }
    };

    const formatTime = (date: Date | null) => {
      if (!date) return '--:--';
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const formattedHours = hours % 12 || 12;
      const ampm = hours >= 12 ? 'PM' : 'AM';
      return `${formattedHours}:${minutes.toString().padStart(2, '0')} ${ampm}`;
    };

    const handleSold = async () => {
      const sold = parseInt(soldInput);
      const currentQty = parseInt(pond.crayfishQuantity);

      if (isNaN(sold) || sold <= 0 || sold > currentQty) {
        Alert.alert("Invalid Input", "Please enter a valid number for Sold.");
        return;
      }

      const preQty = currentQty;
      const newQty = currentQty - sold;

      try {
        // --- Cycle state ---
        const cycleRef = ref(database, SURV_CYCLE_PATH);
        const cycleSnap = await get(cycleRef);
        let cycle = cycleSnap.exists() ? cycleSnap.val() : {};
        let startQty = cycle.startQty ?? 0;
        let soldAccum = cycle.soldAccum ?? 0;

        if (!startQty || startQty <= 0) startQty = preQty; // first event of cycle
        soldAccum += sold;

        await update(cycleRef, { startQty, soldAccum });

        // Firestore update
        const docRef = doc(db, "ponds", pond.id);
        await updateDoc(docRef, { crayfishQuantity: newQty.toString() });

        // RTDB log event
        const newKey = await getNextEventKey();
        await set(ref(database, `${SURV_HISTORY_PATH}/${newKey}`), {
          ts: Date.now(),
          sold,
        });

        // Local update
        const updatedPond = { ...pond, crayfishQuantity: newQty.toString() };
        setPond(updatedPond);
        PondStore.updatePondList(
          PondStore.getPondList().map((p) => (p.id === pond.id ? updatedPond : p))
        );

        setSoldInput("");
        Alert.alert("Success", `Marked ${sold} as sold.`);
      } catch (error) {
        console.error("Error updating sold quantity:", error);
        Alert.alert("Error", "Failed to update sold quantity.");
      }
    };

    const handleTransferred = async () => {
      const transferred = parseInt(transferredInput);
      const currentQty = parseInt(pond.crayfishQuantity);

      if (isNaN(transferred) || transferred <= 0 || transferred > currentQty) {
        Alert.alert("Invalid Input", "Please enter a valid number for Transferred.");
        return;
      }

      try {
        // --- Get cycle state ---
        const cycleRef = ref(database, SURV_CYCLE_PATH);
        const cycleSnap = await get(cycleRef);
        let cycle = cycleSnap.exists() ? cycleSnap.val() : {};
        let startQty = cycle.startQty ?? 0;
        let soldAccum = cycle.soldAccum ?? 0;

        if (!startQty || startQty <= 0) startQty = currentQty;

        // ✅ SR = (soldAccum + transferred) / startQty * 100
        let sr = 0;
        if (startQty > 0) {
          sr = ((soldAccum + transferred) / startQty) * 100;
          sr = Math.min(100, Math.max(0, sr));
        }
        const srRounded = Math.round(sr);

        // --- Firestore update (reset to 0) ---
        const docRef = doc(db, "ponds", pond.id);
        await updateDoc(docRef, { crayfishQuantity: "0" });

        // --- RTDB log event ---
        const newKey = await getNextEventKey();
        await set(ref(database, `${SURV_HISTORY_PATH}/${newKey}`), {
          ts: Date.now(),
          transferred,
          survivalRate: srRounded,
        });

        // --- Reset survival cycle ---
        await set(cycleRef, null);

        // --- Local update (reset to 0) ---
        const updatedPond = { ...pond, crayfishQuantity: "0" };
        setPond(updatedPond);
        PondStore.updatePondList(
          PondStore.getPondList().map((p) => (p.id === pond.id ? updatedPond : p))
        );

        setTransferredInput("");
        Alert.alert(
          "Success",
          `Marked ${transferred} as transferred (SR: ${srRounded}%). Pond reset to 0 for restocking.`
        );
      } catch (error) {
        console.error("Error updating transferred quantity:", error);
        Alert.alert("Error", "Failed to update transferred quantity.");
      }
    };

    const startOfWeek = (d: Date, weekStartsOn = 0) => {
    const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); // local midnight
    const diff = (x.getDay() - weekStartsOn + 7) % 7;
    return new Date(x.getFullYear(), x.getMonth(), x.getDate() - diff);
  };

      // ---- Time helpers ----
    const MS_DAY = 24 * 60 * 60 * 1000;
    const clampToDayStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

    // Ranges: 7 days, 4 weeks, 12 months
    const getCycleRange = (mode: 'daily' | 'weekly' | 'monthly') => {
      const now = clampToDayStart(new Date());

      if (mode === 'daily') {
        const start = new Date(now.getTime() - 6 * MS_DAY);          // last 7 days incl. today
        const end   = new Date(now.getTime() + MS_DAY - 1);
        return { start, end };
      }

      if (mode === 'weekly') {
        const thisWeekStart = startOfWeek(now, 0); // 0=Sun; use 1 for Mon
        const start = new Date(thisWeekStart.getTime() - 4 * 7 * MS_DAY); // 4 full weeks before
        const end   = new Date(thisWeekStart.getTime() + 7 * MS_DAY - 1); // end of current week
        return { start, end };
      }

      // monthly: last 12 months (including current month)
      const start = new Date(now.getFullYear(), now.getMonth() - 11, 1);
      const end   = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
      return { start, end };
    };

    const avg = (nums: Array<number | undefined>) => {
      const vals = nums.filter((n): n is number => typeof n === 'number' && !isNaN(n));
      if (!vals.length) return NaN; // so we can filter “empty” buckets
      return vals.reduce((a, b) => a + b, 0) / vals.length;
    };

    // ✅ You were missing this helper
    const monthShort = (d: Date) =>
    new Intl.DateTimeFormat('en', { month: 'short' }).format(d);

    // Build a stable Y-axis from finished buckets (exclude the last/current bucket)
    const getStableScale = (
      key: 'pH' | 'ammonia' | 'temp',
      data: { pH: number; ammonia: number; temp: number }[],
      freezeLast = true
    ) => {
      const arr = (freezeLast && data.length > 1) ? data.slice(0, -1) : data;

      const vals = arr
        .map(d => key === 'pH' ? d.pH : key === 'ammonia' ? d.ammonia : d.temp)
        .filter((v): v is number => Number.isFinite(v));

      // sensible defaults if we only have the current bucket or no history yet
      if (vals.length === 0) {
        if (key === 'pH')      return { min: 5.5, max: 9.0, step: 0.7 };
        if (key === 'ammonia') return { min: 0.0, max: 1.0, step: 0.2 };
        return { min: 20, max: 40, step: 4 }; // temp
      }

      if (key === 'ammonia') {
        let max = Math.max(...vals, 0.1);
        max = Math.ceil((max + 0.2) * 10) / 10; // round nicely to 0.1
        const min = 0.0;
        const step = (max - min) / 5;
        return { min, max, step: step || 0.2 };
      }

      if (key === 'pH') {
        let max = Math.max(...vals);
        let min = Math.min(...vals);
        max = Math.min(14, Math.ceil((max + 0.5)));
        min = Math.max(0, Math.floor((min - 0.5)));
        const step = (max - min) / 5 || 1;
        return { min, max, step };
      }

      // temp
      {
        let max = Math.max(...vals);
        let min = Math.min(...vals);
        max = Math.ceil((max + 2) / 5) * 5;
        min = Math.floor((min - 2) / 5) * 5;
        const step = (max - min) / 5 || 2;
        return { min, max, step };
      }
    };

    // ---- Builders ----

    // Daily: last 7 days
    const buildDaily = () => {
      const { start } = getCycleRange('daily'); // 6 days ago → today
      const days = 7;
      const fmt = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
      const today = toYMD(new Date());

      const rows: Array<{ label: string; pH: number; ammonia: number; temp: number }> = [];

      for (let i = 0; i < days; i++) {
        const d = new Date(start.getTime() + i * MS_DAY);
        const ymd = toYMD(d);

        let p: number | undefined;
        let n: number | undefined;
        let t: number | undefined;

        if (ymd === today) {
          // Live today: average from raw samples
          const items = historyData.filter((pt) => toYMD(pt.ts) === ymd);
          p = avg(items.map((x) => x.ph));
          n = avg(items.map((x) => x.ammonia));
          t = avg(items.map((x) => x.temp));
        } else {
          // Frozen day: prefer snapshot; fallback to raw if snapshot missing (freezer will fill)
          const snap = dailySnaps[ymd];
          if (snap) {
            p = typeof snap.ph === 'number' ? snap.ph : undefined;
            n = typeof snap.ammonia === 'number' ? snap.ammonia : undefined;
            t = typeof snap.temp === 'number' ? snap.temp : undefined;
          } else {
            const items = historyData.filter((pt) => toYMD(pt.ts) === ymd);
            p = avg(items.map((x) => x.ph));
            n = avg(items.map((x) => x.ammonia));
            t = avg(items.map((x) => x.temp));
          }
        }

        rows.push({
          label: ymd === today ? `${fmt.format(d)} (Live)` : fmt.format(d),
          // Casting ‘as any’ avoids TS complaining about possibly undefined here; we filter below.
          pH: p as any,
          ammonia: n as any,
          temp: t as any,
        });
      }

      // Keep a day if ANY metric exists, so a single missing metric won't hide the whole day.
      return rows.filter(
        (r) => Number.isFinite(r.pH) || Number.isFinite(r.ammonia) || Number.isFinite(r.temp)
      );
    };

    // Weekly: last 4 weeks
    const buildWeekly = () => {
      const { start, end } = getCycleRange('weekly');
      const totalDays = Math.max(1, Math.floor((end.getTime() - start.getTime()) / MS_DAY) + 1);
      const weeks = Math.min(5, Math.ceil(totalDays / 7));

      const dateFmt = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });

      // create week buckets
      const buckets = Array.from({ length: weeks }, (_, i) => {
        const weekStart = new Date(start.getTime() + i * 7 * MS_DAY);
        return { label: `Wk of ${dateFmt.format(weekStart)}`, items: [] as typeof historyData };
      });

      // distribute points into buckets
      historyData.forEach((pt) => {
        if (pt.ts < start.getTime() || pt.ts > end.getTime()) return;
        const dayIdx = Math.floor((pt.ts - start.getTime()) / MS_DAY);
        const wIdx = Math.floor(dayIdx / 7);
        if (wIdx >= 0 && wIdx < buckets.length) buckets[wIdx].items.push(pt);
      });

      // always return all buckets, filling missing data with 0
      const series = buckets.map(b => {
        const p = avg(b.items.map(x => x.ph));
        const n = avg(b.items.map(x => x.ammonia));
        const t = avg(b.items.map(x => x.temp));
        return {
          label: b.label,
          pH: Number.isFinite(p) ? p : 0,
          ammonia: Number.isFinite(n) ? n : 0,
          temp: Number.isFinite(t) ? t : 0,
        };
      });

      return series;
    };

    // Monthly: last 12 months
    const buildMonthly = () => {
      const { start, end } = getCycleRange('monthly');
      const months: Array<{ mStart: Date; mEnd: Date; label: string; items: typeof historyData }> = [];

      let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
      while (cursor <= end) {
        const next = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
        const mStart = cursor < start ? start : cursor;
        const mEnd = (next.getTime() - 1) < end.getTime() ? new Date(next.getTime() - 1) : end;
        months.push({ mStart, mEnd, label: monthShort(cursor), items: [] });
        cursor = next;
      }

      // bucket points
      historyData.forEach((pt) => {
        months.forEach((m) => {
          if (pt.ts >= m.mStart.getTime() && pt.ts <= m.mEnd.getTime()) m.items.push(pt);
        });
      });

      const now = Date.now();
      const series = months.map(m => ({
        label: m.label,
        pH:      avg(m.items.map(x => x.ph)),
        ammonia: avg(m.items.map(x => x.ammonia)),
        temp:    avg(m.items.map(x => x.temp)),
        live:    now >= m.mStart.getTime() && now <= m.mEnd.getTime(), // <- this month
      }));

      // keep the month if ANY metric exists
      return series.filter(s =>
        Number.isFinite(s.pH) || Number.isFinite(s.ammonia) || Number.isFinite(s.temp)
      );
    };

    const renderChart = (
      key: 'pH' | 'ammonia' | 'temp',
      color: string,
      maxValue: number,
      minValue: number,
      step: number,
      labels: string[],
      data: { pH: number; ammonia: number; temp: number }[],
      mode: 'daily' | 'weekly' | 'monthly'
    ) => {
      const PER = {
        pH:      { daily:{gridLineOffset:3, yAxisMarginTop:-11}, weekly:{gridLineOffset:3, yAxisMarginTop:-9},  monthly:{gridLineOffset:3, yAxisMarginTop:-9} },
        ammonia: { daily:{gridLineOffset:11, yAxisMarginTop:-9},  weekly:{gridLineOffset:11, yAxisMarginTop:-9},  monthly:{gridLineOffset:11, yAxisMarginTop:-9} },
        temp:    { daily:{gridLineOffset:6, yAxisMarginTop:-11}, weekly:{gridLineOffset:6, yAxisMarginTop:-11}, monthly:{gridLineOffset:6, yAxisMarginTop:-11} },
      }[key][mode];

      const { gridLineOffset, yAxisMarginTop } = PER;

      // ---- keep the outer chart (axes + grid) constant
      const CHART_OUTER_HEIGHT = 200;

      // ---- only vary the inner bar area per parameter
      const BAR_AREA: Record<'pH' | 'ammonia' | 'temp', number> = {
        pH: 220,        // tweak these 3 numbers only
        ammonia: 178,
        temp: 210,
      };

      // paddings inside the chart area
      const TOP_PAD = 10;
      const BOTTOM_PAD = 10;
      const BAR_ZONE_HEIGHT = BAR_AREA[key];
      const CHART_HEIGHT = CHART_OUTER_HEIGHT;

      const barPadBottom = BOTTOM_PAD;
      const labelMarginTop = -3;
      const yAxisMarginRight = -20;
      const barWidth = 25;
      const barSpacing = 16;

      // stable scale steps
      const scaleSteps: number[] = [];
      for (let v = maxValue; v >= minValue; v -= step) scaleSteps.push(parseFloat(v.toFixed(2)));
      if (!scaleSteps.includes(0)) {
        scaleSteps.push(0);
        scaleSteps.sort((a, b) => b - a);
      }

      return (
        <View style={{ marginBottom: 30 }}>
          <Text style={{ fontWeight: 'bold', marginLeft: 10, marginBottom: 5 }}>
            {key === 'pH' ? 'pH Level' : key === 'ammonia' ? 'Ammonia' : 'Temperature'}
          </Text>

          <View style={{ flexDirection: 'row' }}>
            {/* Y-Axis Labels (fixed height) */}
            <View
              style={{
                width: 40,
                height: CHART_HEIGHT,
                justifyContent: 'space-between',
                marginTop: yAxisMarginTop,
                marginRight: yAxisMarginRight,
              }}
            >
              {scaleSteps.map((val, idx) => (
                <View
                  key={idx}
                  style={{
                    height: CHART_HEIGHT / scaleSteps.length,
                    justifyContent: 'center',
                  }}
                >
                  <Text style={{ fontSize: 10 }}>{val}</Text>
                </View>
              ))}
            </View>

            {/* Chart Area (grid fixed) */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View>
                {/* Grid Lines (fixed height) */}
                <View
                  style={{
                    position: 'absolute',
                    width: '100%',
                    height: CHART_HEIGHT,
                  }}
                >
                  {scaleSteps.map((val, idx) => {
                    const yPos = (idx * CHART_HEIGHT) / scaleSteps.length + gridLineOffset;
                    return (
                      <View
                        key={idx}
                        style={{
                          position: 'absolute',
                          top: yPos,
                          left: 0,
                          right: 0,
                          height: 1,
                          backgroundColor: val === 0 ? 'rgba(0,0,0,0.6)' : 'rgba(0,0,0,0.1)',
                        }}
                      />
                    );
                  })}
                </View>

                {/* Bars (drawn inside BAR_ZONE_HEIGHT, bottom-aligned) */}
                <View style={{ flexDirection: 'row', paddingLeft: 4 }}>
                  {data.map((item, idx) => {
                    let value = 0;
                    if (key === 'pH') value = item.pH;
                    if (key === 'ammonia') value = item.ammonia;
                    if (key === 'temp') value = item.temp;
                    if (!Number.isFinite(value)) value = 0;

                    const scaleRange = maxValue - minValue || 1;
                    const normalized = (value - minValue) / scaleRange;          // 0..1
                    const barHeight = Math.max(0, Math.min(normalized * BAR_ZONE_HEIGHT, BAR_ZONE_HEIGHT));

                    return (
                      <View
                        key={idx}
                        style={{
                          alignItems: 'center',
                          marginHorizontal: barSpacing / 2,
                        }}
                      >
                        <View
                          style={{
                            height: CHART_HEIGHT,
                            justifyContent: 'flex-end',
                            alignItems: 'center',
                            paddingTop: TOP_PAD,
                            paddingBottom: barPadBottom,
                          }}
                        >
                          <View
                            style={{
                              height: barHeight,
                              width: barWidth,
                              backgroundColor: color,
                              borderRadius: 4,
                            }}
                          />
                          {value > 0 ? (
                            <Text style={{ fontSize: 10, color: '#666' }}>{value.toFixed(2)}</Text>
                          ) : null}
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* X Labels */}
                <View style={{ flexDirection: 'row', marginTop: labelMarginTop, marginLeft: 2 }}>
                  {labels.map((label, idx) => (
                    <View key={idx} style={{ width: barWidth + barSpacing, alignItems: 'center' }}>
                      <Text style={{ fontSize: 10 }}>{label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      );
    };

  // ==== Daily ====
    const DailyGroupedBars = () => {
      const daily = buildDaily();
      const labels = daily.map((d) => d.label);
      const data = daily.map((d) => ({ pH: d.pH, ammonia: d.ammonia, temp: d.temp }));

      if (!data.length) return <Text style={{ margin: 10 }}>No data yet.</Text>;

      const sPH   = FIXED_SCALES.pH;
      const sNH3  = FIXED_SCALES.ammonia;
      const sTemp = FIXED_SCALES.temp;

      return (
        <View>
          {renderChart('pH', '#4CAF50', sPH.max, sPH.min, sPH.step, labels, data, 'daily')}
          {renderChart('ammonia', '#2196F3', sNH3.max, sNH3.min, sNH3.step, labels, data, 'daily')}
          {renderChart('temp', '#FF5722', sTemp.max, sTemp.min, sTemp.step, labels, data, 'daily')}
        </View>
      );
    };

    // ==== Weekly ====
    const WeeklyGroupedBars = () => {
      const weekly = buildWeekly();
      const labels = weekly.map((w, i) => (i === weekly.length - 1 ? `${w.label} (Live)` : w.label));
      const data = weekly.map((w) => ({ pH: w.pH, ammonia: w.ammonia, temp: w.temp }));

      if (!data.length) return <Text style={{ margin: 10 }}>No data yet.</Text>;

      const sPH   = FIXED_SCALES.pH;
      const sNH3  = FIXED_SCALES.ammonia;
      const sTemp = FIXED_SCALES.temp;

      return (
        <View>
          {renderChart('pH', '#4CAF50', sPH.max, sPH.min, sPH.step, labels, data, 'weekly')}
          {renderChart('ammonia', '#2196F3', sNH3.max, sNH3.min, sNH3.step, labels, data, 'weekly')}
          {renderChart('temp', '#FF5722', sTemp.max, sTemp.min, sTemp.step, labels, data, 'weekly')}
        </View>
      );
    };

    // ==== Monthly ====
    const MonthlyGroupedBars = () => {
      const monthly = buildMonthly();
      const labels = monthly.map((m) => (m.live ? `${m.label} (Live)` : m.label));
      const data = monthly.map((m) => ({ pH: m.pH, ammonia: m.ammonia, temp: m.temp }));

      if (!data.length) return <Text style={{ margin: 10 }}>No data yet.</Text>;

      const sPH   = FIXED_SCALES.pH;
      const sNH3  = FIXED_SCALES.ammonia;
      const sTemp = FIXED_SCALES.temp;

      return (
        <View>
          {renderChart('pH', '#4CAF50', sPH.max, sPH.min, sPH.step, labels, data, 'monthly')}
          {renderChart('ammonia', '#2196F3', sNH3.max, sNH3.min, sNH3.step, labels, data, 'monthly')}
          {renderChart('temp', '#FF5722', sTemp.max, sTemp.min, sTemp.step, labels, data, 'monthly')}
        </View>
      );
    };

    const handleCancelEdit = () => {
      // Reset edit fields to the last saved pond values
      setEditedName(pond.pondName ?? '');
      setEditedBatchNumber(pond.batchNumber ?? '');
      setEditedQuantity(pond.crayfishQuantity ?? '');
      setEditedPondType(pond.pondType ?? 'Grow-Out Pond');
      setEditedGender(pond.crayfishGender ?? '');
      setEditedStockingDate(new Date(pond.stockingDate ?? Date.now()));

      setShowEditDatePicker(false);
      setIsEditing(false);
    };


    const handleFullyDrain = async () => {
      try {
        const commandRef = ref(database, `ponds/${pondId}/command/fullyDrain`);
        await set(commandRef, true);
        Alert.alert("Success", "Water change command sent.");
      } catch (error) {
        console.error("Failed to send fullyDrain command:", error);
        Alert.alert("Error", "Failed to send water change command.");
      }
    };
    // --- Survival Rate ---
    let survivalRate: number | null = null;
    if (pond && pond.crayfishQuantity) {
      const initial = parseInt(pond.crayfishQuantity) || 0;

      const totalSold = survivalEvents.reduce((sum, e) => sum + (e.sold || 0), 0);
      const totalTransferred = survivalEvents.reduce((sum, e) => sum + (e.transferred || 0), 0);

      if (initial > 0) {
        const survivors = initial - (totalSold + totalTransferred);
        survivalRate = (survivors / initial) * 100;
      }
    }


  return (
    <ScrollView
      style={[styles.container, { backgroundColor: isDarkMode ? '#121212' : '#ff894b' }]}
      contentContainerStyle={{ paddingBottom: 70 }}
      keyboardShouldPersistTaps="handled"
      nestedScrollEnabled={true}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.pageIndicator, { backgroundColor: isDarkMode ? '#333' : '#404344' }]}>
          Pond Details
        </Text>

        {/* Countdown pill */}
        <View style={[
          styles.wcPill,
          { backgroundColor: isDarkMode ? '#2a2a2a' : '#ffffff', borderColor: isDarkMode ? '#3d3d3d' : '#e5e5e5' }
        ]}>
          <Text style={[styles.wcPillLabel, { color: isDarkMode ? '#bbb' : '#666' }]}>
            Water change in
          </Text>
          <Text style={[styles.wcPillValue, { color: isDarkMode ? '#fff' : '#111' }]}>
            {wcNextDueMs ? fmtCountdown(wcRemainMs) : '—'}
          </Text>
          {!!wcIntervalDays && (
            <Text style={[styles.wcPillSub, { color: isDarkMode ? '#888' : '#999' }]}>
              every {wcIntervalDays}d
            </Text>
          )}
        </View>
        <TouchableOpacity
          onPress={handleBackPress}
          disabled={isNavigatingBack}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[styles.roundBackButton, { backgroundColor: isDarkMode ? '#1E88E5' : '#1E88E5', opacity: isNavigatingBack ? 0.6 : 1 }]}>
          <Ionicons name="arrow-back" size={20} color="#fff" />
        </TouchableOpacity>
      </View>

      <View style={[styles.pondCard, { backgroundColor: isDarkMode ? '#1E1E1E' : '#fff' }]}>
        {isEditing ? (
          <>
            <TextInput
              style={[styles.input, { backgroundColor: isDarkMode ? '#2C2C2C' : '#f2f2f2', color: isDarkMode ? '#fff' : '#000' }]}
              value={editedName}
              onChangeText={setEditedName}
              placeholder="Pond Name"
              placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
            />
            <TextInput
              style={[styles.input, { backgroundColor: isDarkMode ? '#2C2C2C' : '#f2f2f2', color: isDarkMode ? '#fff' : '#000' }]}
              value={editedBatchNumber}
              onChangeText={setEditedBatchNumber}
              placeholder="Batch Number"
              placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
            />
            <TextInput
              style={[styles.input, { backgroundColor: isDarkMode ? '#2C2C2C' : '#f2f2f2', color: isDarkMode ? '#fff' : '#000' }]}
              value={editedQuantity}
              onChangeText={setEditedQuantity}
              placeholder="Quantity"
              keyboardType="numeric"
              placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
            />
            <View style={[styles.pickerWrapper, { backgroundColor: isDarkMode ? '#2C2C2C' : '#f2f2f2' }]}>
              <Picker
                selectedValue={editedGender}
                onValueChange={(value) => setEditedGender(value)}
                style={[styles.picker, { color: isDarkMode ? '#fff' : '#000' }]}
              >
                <Picker.Item label="Select Gender" value="" />
                <Picker.Item label="Male" value="Male" />
                <Picker.Item label="Female" value="Female" />
                <Picker.Item label="Unnecessary" value="Unnecessary" />
              </Picker>
            </View>
            <View style={[styles.pickerWrapper, { backgroundColor: isDarkMode ? '#2C2C2C' : '#f2f2f2' }]}>
              <Picker
                selectedValue={editedPondType}
                onValueChange={(value) => setEditedPondType(value)}
                style={[styles.picker, { color: isDarkMode ? '#fff' : '#000' }]}
              >
                <Picker.Item label="Grow-Out Pond" value="Grow-Out Pond" />
                <Picker.Item label="Semi-Adult Pond" value="Semi-Adult Pond" />
                <Picker.Item label="Breeder Pond" value="Breeder Pond" />
              </Picker>
            </View>
            <TouchableOpacity
              style={[styles.input, { backgroundColor: isDarkMode ? '#2C2C2C' : '#f2f2f2' }]}
              onPress={() => setShowEditDatePicker(true)}
            >
              <Text style={{ color: isDarkMode ? '#fff' : '#000' }}>{editedStockingDate.toDateString()}</Text>
            </TouchableOpacity>
            {showEditDatePicker && (
              <DateTimePicker
                value={editedStockingDate}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={(e, date) => {
                  setShowEditDatePicker(false);
                  if (date) setEditedStockingDate(date);
                }}
              />
            )}
            <View style={styles.actionRow}>
              <TouchableOpacity
                onPress={handleCancelEdit}
                style={[
                  styles.cancelButton,
                  isDarkMode && { backgroundColor: 'transparent', borderColor: '#757575' },
                ]}
              >
                <Text style={[styles.cancelText, isDarkMode && { color: '#fff' }]}>✖ Cancel</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    'Save Changes',
                    'Are you sure you want to save these changes?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Save',
                        style: 'default',
                        onPress: async () => {
                          try {
                            const docRef = doc(db, 'ponds', pond.id);
                            await updateDoc(docRef, {
                              pondName: editedName,
                              batchNumber: editedBatchNumber,
                              crayfishQuantity: editedQuantity,
                              pondType: editedPondType,
                              stockingDate: editedStockingDate.toISOString(),
                              crayfishGender: editedGender,
                            });

                            const updated = {
                              ...pond,
                              pondName: editedName,
                              batchNumber: editedBatchNumber,
                              crayfishQuantity: editedQuantity,
                              pondType: editedPondType,
                              stockingDate: editedStockingDate.toISOString(),
                              crayfishGender: editedGender,
                            };

                            setPond(updated);
                            PondStore.updatePondList(
                              PondStore.getPondList().map((p) => (p.id === pond.id ? updated : p))
                            );

                            // 🔽 Log the changes to Realtime Database (for Pond Details Logs)
                              const changesSummary = `Updated: ${
                                [
                                  editedName !== pond.pondName ? 'Name' : '',
                                  editedBatchNumber !== pond.batchNumber ? 'Batch #' : '',
                                  editedQuantity !== pond.crayfishQuantity ? 'Quantity' : '',
                                  editedPondType !== pond.pondType ? 'Pond Type' : '',
                                  editedGender !== pond.crayfishGender ? 'Gender' : '',
                                  editedStockingDate.toISOString() !== pond.stockingDate ? 'Stocking Date' : '',
                                ]
                                  .filter(Boolean)
                                  .join(', ')
                              }`;

                              if (changesSummary.trim() !== 'Updated:') {
                                const logKey = `L${Date.now()}`;
                                await set(ref(database, `ponds/${pond.id}/detailsLogs/${logKey}`), {
                                  ts: Date.now(),
                                  changes: changesSummary,
                                });
                              }

                            setIsEditing(false);
                            Alert.alert('Success', 'Pond details updated.');
                          } catch (error) {
                            console.error('Error updating pond:', error);
                            Alert.alert('Update Failed', 'Could not update pond details.');
                          }
                        }
                      },
                    ]
                  );
                }}
                style={[
                  styles.saveButton,        // keep existing color
                  styles.editSaveButton,    // compact layout for this row
                  isDarkMode && { backgroundColor: '#1565C0' },
                ]}
              >
                <Text style={styles.editSaveText}>💾 Save</Text>
              </TouchableOpacity>
            </View>
            </>
            ) : (
            <>
              <View style={styles.pondCardHeader}>
                <Text style={[styles.pondName, isDarkMode && { color: '#fff' }]}>{pond.pondName}</Text>
                <Text style={[styles.pondCategory, isDarkMode && { color: '#ccc' }]}>{pond.pondType}</Text>
              </View>
              <View style={styles.pondDetailRow}>
                <Text style={[styles.pondLabel, isDarkMode && { color: '#aaa' }]}>Batch #</Text>
                <Text style={[styles.pondValue, isDarkMode && { color: '#fff' }]}>{pond.batchNumber}</Text>
              </View>
              <View style={styles.pondDetailRow}>
                <Text style={[styles.pondLabel, isDarkMode && { color: '#aaa' }]}>Crayfish Gender</Text>
                <Text style={[styles.pondValue, isDarkMode && { color: '#fff' }]}>{pond.crayfishGender}</Text>
              </View>
              <View style={styles.pondDetailRow}>
                <Text style={[styles.pondLabel, isDarkMode && { color: '#aaa' }]}>Quantity</Text>
                <Text style={[styles.pondValue, isDarkMode && { color: '#fff' }]}>{pond.crayfishQuantity}</Text>
              </View>
              <View style={styles.pondDetailRow}>
                <Text style={[styles.pondLabel, isDarkMode && { color: '#aaa' }]}>Stocking Date</Text>
                <Text style={{ color: isDarkMode ? '#ccc' : '#000' }}>
                  {new Date(pond.stockingDate).toDateString()}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setEditedName(pond.pondName ?? '');
                  setEditedBatchNumber(pond.batchNumber ?? '');
                  setEditedQuantity(pond.crayfishQuantity ?? '');
                  setEditedPondType(pond.pondType ?? 'Grow-Out Pond');
                  setEditedGender(pond.crayfishGender ?? '');
                  setEditedStockingDate(new Date(pond.stockingDate ?? Date.now()));
                  setIsEditing(true);
                }}
                style={[styles.saveButton, isDarkMode && { backgroundColor: '#1565C0' }]}
              >
                <Text style={[styles.deleteText, isDarkMode && { color: '#fff' }]}>✏️ Edit</Text>
              </TouchableOpacity>
            </>
            )}
            </View>

            <View style={styles.monitorGrid}>
              <View style={[styles.monitorCard, isDarkMode && { backgroundColor: '#333' }]}>
                <Text style={[styles.monitorLabel, isDarkMode && { color: '#fff' }]}>Temperature</Text>
                <Ionicons name="thermometer-outline" size={20} color={isDarkMode ? "#fff" : "#444"} />
                <Text style={[styles.monitorPlaceholder, isDarkMode && { color: '#fff' }]}>
                  {currentTemp} °C
                </Text>
                <Text style={[styles.monitorStatus, isDarkMode && { color: '#bbb' }]}>Status</Text>
              </View>
              <View style={[styles.monitorCard, isDarkMode && { backgroundColor: '#333' }]}>
                <Text style={[styles.monitorLabel, isDarkMode && { color: '#fff' }]}>pH Level</Text>
                <MaterialCommunityIcons name="beaker-outline" size={20} color={isDarkMode ? "#fff" : "#444"} />
                <Text style={[styles.monitorPlaceholder, isDarkMode && { color: '#fff' }]}>
                  {currentPH} pH
                </Text>
                <Text style={[styles.monitorStatus, isDarkMode && { color: '#bbb' }]}>Status</Text>
              </View>
              <View style={styles.rowWithButton}>
                <View style={[styles.monitorCard, isDarkMode && { backgroundColor: '#333' }]}>
                  <Text style={[styles.monitorLabel, isDarkMode && { color: '#fff' }]}>Ammonia</Text>
                  <Ionicons name="water-outline" size={20} color={isDarkMode ? "#fff" : "#444"} />
                  <Text style={[styles.monitorPlaceholder, isDarkMode && { color: '#fff' }]}>
                    {currentAmmonia} ppm
                  </Text>
                  <Text style={[styles.monitorStatus, isDarkMode && { color: '#bbb' }]}>Status</Text>
                </View>
                <TouchableOpacity
                  style={[styles.drainButton, isDarkMode && { backgroundColor: '#D32F2F' }]}
                  onPress={() => {
                    Alert.alert(
                      'Confirm Drain',
                      'Are you sure you want to fully drain the pond? This action cannot be undone.',
                      [
                        { text: 'Cancel', style: 'cancel' },
                        {
                          text: 'Drain',
                          style: 'destructive',
                          onPress: () => {
                            handleFullyDrain();
                          },
                        },
                      ]
                    );
                  }}
                >
                  <Text style={styles.drainButtonText}>Fully Drain</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={[styles.pondCard, { backgroundColor: isDarkMode ? '#222' : '#fff' }]}>
              <Text style={[styles.pondName, { color: isDarkMode ? '#fff' : '#333' }]}>Feeding Schedule</Text>

              <View style={styles.feedingRow}>
                <View style={styles.shortInputBox}>
                  <Text style={[styles.pondLabel, { color: isDarkMode ? '#ccc' : '#444' }]}>1st Release</Text>
                  <TouchableOpacity
                    onPress={openPicker1}
                    style={[styles.inputBox, { backgroundColor: isDarkMode ? '#333' : '#f0f0f0' }]}
                  >
                    <Text style={[styles.pondValue, { color: isDarkMode ? '#fff' : '#000' }]}>
                      {formatTime(draftTime1 ?? feedingTime1)}
                    </Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.shortInputBox}>
                  <Text style={[styles.pondLabel, { color: isDarkMode ? '#ccc' : '#444' }]}>2nd Release</Text>
                  <TouchableOpacity
                    onPress={openPicker2}
                    style={[styles.inputBox, { backgroundColor: isDarkMode ? '#333' : '#f0f0f0' }]}
                  >
                    <Text style={[styles.pondValue, { color: isDarkMode ? '#fff' : '#000' }]}>
                      {formatTime(draftTime2 ?? feedingTime2)}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <TouchableOpacity
                onPress={() => {
                  Alert.alert(
                    'Save Feeding Schedule',
                    'Are you sure you want to save this feeding schedule?',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Save', onPress: handleSaveSchedule },
                    ]
                  );
                }}
                style={[styles.saveButton, isDarkMode && { backgroundColor: '#1565C0' }]}
              >
                <Text style={[styles.deleteText, { color: '#fff' }]}>💾 Save Schedule</Text>
              </TouchableOpacity>

              {totalFeed && (
                <View style={{ marginTop: 15 }}>
                {totalFeed != null && feedingTime1 && feedingTime2 ? (
                  <>
                    <Text style={[styles.pondValue, { color: isDarkMode ? '#fff' : '#000' }]}>
                      1st Release: {release1} grams @ {formatTime(feedingTime1)}
                    </Text>
                    <Text style={[styles.pondValue, { color: isDarkMode ? '#fff' : '#000' }]}>
                      2nd Release: {release2} grams @ {formatTime(feedingTime2)}
                    </Text>
                  </>
                ) : (
                  <Text style={{ color: isDarkMode ? '#aaa' : '#777' }}>
                    No saved feeding schedule yet.
                  </Text>
                )}
              </View>
              )}
            </View>

        <View style={[styles.pondCard, { backgroundColor: isDarkMode ? '#222' : '#fff' }]}>
          <Text style={[styles.pondName, { color: isDarkMode ? '#fff' : '#333' }]}>Survival Input</Text>

          <View style={styles.feedingRow}>
            <View style={styles.shortInputBox}>
              <Text style={[styles.pondLabel, { color: isDarkMode ? '#ccc' : '#444' }]}>Sold</Text>
              <TextInput
                style={[styles.inputBox, { backgroundColor: isDarkMode ? '#333' : '#f0f0f0', color: isDarkMode ? '#fff' : '#000' }]}
                keyboardType="numeric"
                value={soldInput}
                onChangeText={setSoldInput}
                placeholder="0"
                placeholderTextColor={isDarkMode ? '#777' : '#999'}
              />
            </View>

            <View style={styles.shortInputBox}>
              <Text style={[styles.pondLabel, { color: isDarkMode ? '#ccc' : '#444' }]}>Transferred</Text>
              <TextInput
                style={[styles.inputBox, { backgroundColor: isDarkMode ? '#333' : '#f0f0f0', color: isDarkMode ? '#fff' : '#000' }]}
                keyboardType="numeric"
                value={transferredInput}
                onChangeText={setTransferredInput}
                placeholder="0"
                placeholderTextColor={isDarkMode ? '#777' : '#999'}
              />
            </View>
          </View>

          <View style={styles.feedingRow}>
            <TouchableOpacity
              style={[styles.saveButton, isDarkMode && { backgroundColor: '#1565C0' },]}
              onPress={() => {
                Alert.alert(
                  'Confirm Sold',
                  'Are you sure you want to mark these crayfish as sold?',
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Confirm',
                      onPress: handleSold,
                    },
                  ]
                );
              }}
            >
              <Text style={[styles.deleteText, { color: isDarkMode ? '#fff' : '#fff' }]}>➖ Sold</Text>
            </TouchableOpacity>

          <TouchableOpacity
            style={[styles.saveButton, isDarkMode && { backgroundColor: '#1565C0' },]}
            onPress={() => {
              Alert.alert(
                'Confirm Transfer',
                'Are you sure you want to transfer these crayfish?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  {
                    text: 'Confirm',
                    onPress: handleTransferred,
                  },
                ]
              );
            }}
          >
            <Text style={[styles.deleteText, { color: isDarkMode ? '#fff' : '#fff' }]}>➖ Transfer</Text>
              </TouchableOpacity>
              </View>
          </View>
      <View style={[styles.reportsCard, { backgroundColor: isDarkMode ? '#1e1e1e' : '#fff' }]}>
        <Text style={[styles.pondName, { color: isDarkMode ? '#fff' : '#000' }]}>Reports</Text>

        {/* Switch Buttons */}
        <View style={styles.switchRow}>
          <TouchableOpacity
            style={[
              styles.switchButton,
              { backgroundColor: isDarkMode ? '#333' : '#f2f2f2' },
              activeReport === 'daily' && { backgroundColor: isDarkMode ? '#555' : '#FF6347' }
            ]}
            onPress={() => setActiveReport('daily')}
          >
            <Text style={[
              styles.switchText,
              { color: activeReport === 'daily' ? '#fff' : isDarkMode ? '#ccc' : '#000' }
            ]}>Daily</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.switchButton,
              { backgroundColor: isDarkMode ? '#333' : '#f2f2f2' },
              activeReport === 'weekly' && { backgroundColor: isDarkMode ? '#555' : '#FF6347' }
            ]}
            onPress={() => setActiveReport('weekly')}
          >
            <Text style={[
              styles.switchText,
              { color: activeReport === 'weekly' ? '#fff' : isDarkMode ? '#ccc' : '#000' }
            ]}>Weekly</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.switchButton,
              { backgroundColor: isDarkMode ? '#333' : '#f2f2f2' },
              activeReport === 'monthly' && { backgroundColor: isDarkMode ? '#555' : '#FF6347' }
            ]}
            onPress={() => setActiveReport('monthly')}
          >
            <Text style={[
              styles.switchText,
              { color: activeReport === 'monthly' ? '#fff' : isDarkMode ? '#ccc' : '#000' }
            ]}>Monthly</Text>
          </TouchableOpacity>
        </View>

        {/* Switchable Interfaces */}
        <View style={styles.reportContent}>
          {activeReport === 'daily' && <DailyGroupedBars />}
          {activeReport === 'weekly' && <WeeklyGroupedBars />}
          {activeReport === 'monthly' && <MonthlyGroupedBars />}
          {/* Logs Toggle */}
<View style={{ flexDirection: 'row', justifyContent: 'space-between', marginVertical: 10 }}>
  <TouchableOpacity
    onPress={() => setActiveLogView('survival')}
    style={{
      flex: 1,
      backgroundColor: activeLogView === 'survival' ? '#1E88E5' : isDarkMode ? '#333' : '#f2f2f2',
      padding: 10,
      borderRadius: 8,
      alignItems: 'center',
      marginRight: 5,
    }}
  >
    <Text style={{ color: activeLogView === 'survival' ? '#fff' : isDarkMode ? '#ccc' : '#000', fontWeight: 'bold' }}>
      Survival Events
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    onPress={() => setActiveLogView('details')}
    style={{
      flex: 1,
      backgroundColor: activeLogView === 'details' ? '#1E88E5' : isDarkMode ? '#333' : '#f2f2f2',
      padding: 10,
      borderRadius: 8,
      alignItems: 'center',
      marginLeft: 5,
    }}
  >
    <Text style={{ color: activeLogView === 'details' ? '#fff' : isDarkMode ? '#ccc' : '#000', fontWeight: 'bold' }}>
      Pond Logs
    </Text>
  </TouchableOpacity>
</View>

{/* Render selected log */}
{activeLogView === 'survival' ? (
  <SurvivalEvents events={survivalEvents} />
) : (
  <PondDetailsLogs logs={pondLogs} />
)}

            {survivalRate !== null &&
              Date.now() - new Date(pond.stockingDate).getTime() >= 60 * 24 * 60 * 60 * 1000 && (
                <Text style={{ marginTop: 10, fontWeight: 'bold' }}>
                  Survival Rate: {survivalRate.toFixed(1)}%
                </Text>
              )
            }
        </View>
      </View>

      <TouchableOpacity
        onPress={handleDelete}
        style={[
          styles.deleteButton,
          { backgroundColor: isDarkMode ? '#660000' : '#ff0000' }
        ]}
      >
        <Text style={[styles.deleteText, { color: isDarkMode ? '#fff' : '#fff' }]}>
          🗑 Delete Pond
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FF6347',
    paddingTop: 30,
    paddingHorizontal: 20,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    marginTop: 20,
  },
  pageIndicator: {
    color: '#fff',
    fontWeight: 'bold',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    fontSize: 16,
    backgroundColor: '#ff894b', // main CrayTech accent
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
    elevation: 3,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
    wcPill: {
    flexDirection: 'column',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    marginLeft: 8,
    minWidth: 110,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wcPillLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 2,
  },
  wcPillValue: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.3,
    textAlign: 'center', 
  },
  wcPillSub: {
    fontSize: 10,
    marginTop: 2,
    textAlign: 'center', 
  },
  roundBackButton: {
    backgroundColor: '#1E88E5',
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pondCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 10,
    paddingHorizontal: 20,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  pondCardHeader: {
    marginBottom: 12,
  },
  pondName: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  pondCategory: {
    fontSize: 14,
    color: '#777',
    marginTop: 2,
  },
  pondDetailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  pondLabel: {
    fontSize: 14,
    color: '#666',
  },
  pondValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000',
  },
  input: {
    backgroundColor: '#f2f2f2',
    borderRadius: 8,
    padding: 15,
    marginVertical: 6,
  },
  pickerWrapper: {
    backgroundColor: '#f2f2f2',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ccc',
    marginBottom: 10,
  },
  picker: {
    height: 50,
    width: '100%',
  },
  monitorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  monitorCard: {
    backgroundColor: '#fff',
    width: '48%',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    elevation: 2,
  },
  monitorLabel: {
    fontWeight: 'bold',
    fontSize: 14,
    marginBottom: 4,
  },
  monitorPlaceholder: {
    fontSize: 22,
    fontWeight: 'bold',
    marginVertical: 4,
    color: '#444',
  },
  monitorStatus: {
    fontSize: 12,
    color: '#888',
  },
  rowWithButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'stretch',
    width: '100%',
    marginBottom: 12,
  },
  drainButton: {
    backgroundColor: '#1E88E5',
    paddingVertical: 33,
    paddingHorizontal: 33,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    marginTop: 20,  
    alignSelf: 'flex-start',
  },
  drainButtonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 15,
  },
  feedingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  shortInputBox: {
    width: '48%',
  },
  inputBox: {
    backgroundColor: '#f2f2f2',
    borderRadius: 8,
    padding: 10,
    marginTop: 4,
  },
  saveButton: {
    backgroundColor: '#1E88E5',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
    marginTop: 20,
  },
  reportsCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingVertical: 20,
    paddingHorizontal: 20,
    marginBottom: 20,
    minHeight: 400,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },

  reportPlaceholder: {
    marginTop: 20,
    fontSize: 14,
    color: '#888',
    fontStyle: 'italic',
    textAlign: 'center',
  },
  switchRow: {
  flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 20,
  },

  switchButton: {
    flex: 1,
    paddingVertical: 10,
    backgroundColor: '#e0e0e0',
    borderRadius: 8,
    marginHorizontal: 4,
    alignItems: 'center',
  },

  activeSwitch: {
    backgroundColor: '#1E88E5',
  },

  switchText: {
    color: '#fff',
    fontWeight: 'bold',
  },

  reportContent: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  deleteButton: {
    marginTop: 10,
    backgroundColor: '#FF3B30',
    padding: 15,
    borderRadius: 10,
  },
  deleteText: {
    color: '#fff',
    fontWeight: 'bold',
    textAlign: 'center',
  },
cancelButton: {
  flex: 1,
  height: 44,
  backgroundColor: '#f1521dff',
  borderRadius: 10,
  alignItems: 'center',
  justifyContent: 'center',
  borderWidth: 1,
  borderColor: '#bdbdbd',
},
cancelText: {
  color: '#fff',
  fontWeight: 'bold',
},
actionRow: {
  flexDirection: 'row',
  columnGap: 10,
  marginTop: 10,
},

editSaveButton: {
  flex: 1,
  height: 44,
  borderRadius: 10,
  alignItems: 'center',
  justifyContent: 'center',
  marginTop: 0,
  paddingVertical: 0,
},

editSaveText: {
  color: '#fff',
  fontWeight: '700',
},
});
