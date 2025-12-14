import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { PondStore } from '../../utils/pondDataStore';
import { useTheme } from '../../utils/ThemeContext';
import { auth, db, database } from '@/utils/firebaseConfig';
import { query, where, getDocs, collection, addDoc } from 'firebase/firestore';
import { useFocusEffect } from '@react-navigation/native';
import { ref, set, onValue } from 'firebase/database';

export default function DashboardScreen() {
  const [modalVisible, setModalVisible] = useState(false);
  const [pondList, setPondList] = useState<any[]>([]);
  const [pondName, setPondName] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [pondType, setPondType] = useState('');
  const [crayfishGender, setCrayfishGender] = useState('');
  const [crayfishQuantity, setCrayfishQuantity] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const router = useRouter();
  const { isDarkMode } = useTheme();
  const [actionMode, setActionMode] = useState<'water' | 'feed' | null>(null);
  const [selectedPonds, setSelectedPonds] = useState<string[]>([]);
  const [reservoirTemp, setReservoirTemp] = useState<number | null>(null); // 🔵 added

  // 🔵 Fetch reservoir temperature live from Firebase
  useEffect(() => {
    const tempRef = ref(database, 'ponds/FnG68AEU5bdIMoBDXk5I/reservoir/tempC');
    const unsubscribe = onValue(tempRef, (snapshot) => {
      const val = snapshot.val();
      if (typeof val === 'number') setReservoirTemp(val);
    });
    return () => unsubscribe();
  }, []);

  useFocusEffect(
    useCallback(() => {
      const fetchUserPonds = async () => {
        const user = auth.currentUser;
        if (!user) return;

        try {
          const q = query(collection(db, 'ponds'), where('userId', '==', user.uid));
          const querySnapshot = await getDocs(q);
          const ponds = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
          setPondList(ponds);
          PondStore.updatePondList(ponds);
        } catch (err) {
          console.error('Error fetching ponds:', err);
        }
      };

      fetchUserPonds();
    }, [])
  );

  const handleCreatePond = async () => {
    if (!pondName || !batchNumber || !pondType || !crayfishGender || !crayfishQuantity) {
      Alert.alert('Error', 'Please fill out all fields.');
      return;
    }

    const user = auth.currentUser;
    if (!user) {
      Alert.alert('Error', 'User not logged in.');
      return;
    }

    const createdAtMs = Date.now();
    const createdAtISO = new Date(createdAtMs).toISOString();

    const newPond = {
      pondName,
      batchNumber,
      pondType,
      crayfishGender,
      crayfishQuantity,
      stockingDate: selectedDate.toISOString(),
      userId: user.uid,
      createdAt: new Date(),
    };

    try {
      const docRef = await addDoc(collection(db, 'ponds'), newPond);
      const pondId = docRef.id;

      await Promise.all([
        set(ref(database, `ponds/${pondId}/meta`), {
          pondId,
          ownerUid: user.uid,
          pondName,
          pondType,
          crayfishGender,
          crayfishQuantity,
          batchNumber,
          stockingDate: selectedDate.toISOString(),
          createdAtMs,
          createdAtISO,
        }),
        set(ref(database, `pondIdIndex/${pondId}`), {
          pondId,
          pondName,
          createdAtMs,
          createdAtISO,
        }),
      ]);

      const created = { ...newPond, id: pondId };
      setPondList(prev => [...prev, created]);
      PondStore.updatePondList([...pondList, created]);

      setPondName('');
      setBatchNumber('');
      setPondType('');
      setCrayfishGender('');
      setCrayfishQuantity('');
      setSelectedDate(new Date());
      setModalVisible(false);
    } catch (error: any) {
      console.error('Failed to create pond:', error);
      Alert.alert('Error', error?.message ?? 'Failed to create pond.');
    }
  };

  const handleDateChange = (_event: any, date?: Date) => {
    if (date) setSelectedDate(date);
    setShowDatePicker(false);
  };

  return (
    <View style={[styles.container, { backgroundColor: isDarkMode ? '#222' : '#ff894b' }]}>
      <View style={styles.header}>
      <Text style={[styles.pageIndicator, { backgroundColor: isDarkMode ? '#333' : '#404344' }]}>
        My Ponds
      </Text>

      {/* 🔵 Compact Reservoir Temperature Card */}
      <View style={[
        styles.tempBox,
        {
          backgroundColor: isDarkMode ? '#333' : '#fff',
          borderColor: isDarkMode ? '#555' : '#ccc',
          borderWidth: 1.2,
        },
      ]}>
        <Ionicons name="thermometer-outline" size={18} color={isDarkMode ? '#fff' : '#ff4b4b'} />
        <Text style={[styles.tempLabel, { color: isDarkMode ? '#fff' : '#000' }]}>
          Reservoir Temperature:
        </Text>
        <Text
          style={{
            fontWeight: '700',
            marginLeft: 6,
            fontSize: 16,
            color:
              reservoirTemp === null
                ? (isDarkMode ? '#aaa' : '#555')
                : reservoirTemp < 24
                ? '#2196F3' // Blue for cool
                : reservoirTemp > 33
                ? '#E53935' // Red for hot
                : '#FF9800', // Orange normal
          }}
        >
          {reservoirTemp !== null ? `${reservoirTemp.toFixed(1)}°C` : '--°C'}
        </Text>
      </View>

        <TouchableOpacity style={styles.addButton} onPress={() => setModalVisible(true)}>
          <Ionicons name="add" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <View
        style={[
          styles.actionCard,
          { backgroundColor: isDarkMode ? '#1c1c1e' : '#fff' },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text
            style={[
              styles.manualLabel,
              {
                backgroundColor: isDarkMode ? '#333' : '#fff',
                color: isDarkMode ? '#ffcc80' : '#ff6f00',
                borderColor: isDarkMode ? '#555' : '#ccc',
              },
            ]}
          >
            ⚙️ Manual Buttons
          </Text>
          
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                setActionMode('water');
                setSelectedPonds([]);
              }}
            >
              <Text style={styles.actionText}>🚿 Water Change</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => {
                setActionMode('feed');
                setSelectedPonds([]);
              }}
            >
              <Text style={styles.actionText}>🍽 Distribute Feed</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>

      {actionMode && (
        <View style={{ marginBottom: 20 }}>
          <Text
            style={{
              fontSize: 16,
              fontWeight: 'bold',
              color: isDarkMode ? '#fff' : '#333',
              marginBottom: 10,
            }}
          >
            Select Ponds to {actionMode === 'water' ? 'Water Change' : 'Distribute Feed'}:
          </Text>

          {pondList.map((pond) => (
            <TouchableOpacity
              key={pond.id}
              onPress={() => {
                if (selectedPonds.includes(pond.id)) {
                  setSelectedPonds((prev) => prev.filter((id) => id !== pond.id));
                } else {
                  setSelectedPonds((prev) => [...prev, pond.id]);
                }
              }}
              style={{
                padding: 12,
                marginVertical: 6,
                backgroundColor: selectedPonds.includes(pond.id)
                  ? '#1E88E5'
                  : isDarkMode ? '#333' : '#f0f0f0',
                borderRadius: 10,
              }}
            >
              <Text
                style={{
                  color: selectedPonds.includes(pond.id) ? '#fff' : isDarkMode ? '#fff' : '#333',
                  fontWeight: '600',
                }}
              >
                {pond.pondName}
              </Text>
            </TouchableOpacity>
          ))}

          <View style={{ flexDirection: 'row', marginTop: 16, gap: 10 }}>
            <TouchableOpacity
              style={[styles.actionButton, { flex: 1 }]}
              onPress={() => {
                const selectedNames = pondList
                  .filter(pond => selectedPonds.includes(pond.id))
                  .map(pond => `• ${pond.pondName}`)
                  .join('\n');

                Alert.alert(
                  'Confirm Action',
                  `Apply ${actionMode === 'water' ? 'Water Change' : 'Distribute Feed'} to ${selectedPonds.length} pond(s)?\n\n${selectedNames}`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    {
                      text: 'Yes',
                      onPress: async () => {
                        try {
                          await Promise.all(
                            selectedPonds.map(async (pondId) => {
                              if (actionMode === 'water') {
                                await set(ref(database, `ponds/${pondId}/command/waterChange`), true);
                              } else {
                                const token = Date.now();
                                await set(ref(database, `ponds/${pondId}/feeding/feedNowToken`), token);
                              }
                            })
                          );

                          Alert.alert(
                            'Success',
                            actionMode === 'water'
                              ? 'Water change command sent to selected pond(s).'
                              : 'Distribute feed command sent to selected pond(s).'
                          );
                        } catch (err) {
                          console.error('Action error:', err);
                          Alert.alert('Error', 'Failed to send command.');
                        }

                        setActionMode(null);
                        setSelectedPonds([]);
                      }
                    },
                  ]
                );
              }}
            >
              <Text style={styles.actionText}>✔️ Continue</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.actionButton, { flex: 1, backgroundColor: '#888' }]}
              onPress={() => {
                setActionMode(null);
                setSelectedPonds([]);
              }}
            >
              <Text style={styles.actionText}>❌ Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      <ScrollView>
        {pondList.map((pond) => (
          <TouchableOpacity
            key={pond.id}
            style={[styles.pondCard, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}
            onPress={() => router.push({ pathname: "/pond/[pondId]", params: { pondId: pond.id } })}
          >
            <View style={styles.pondHeader}>
              <Text style={[styles.pondName, { color: isDarkMode ? '#fff' : '#333' }]}>{pond.pondName}</Text>
              <Text style={[styles.pondCategory, { color: '#1E88E5' }]}>Category: {pond.pondType}</Text>
            </View>
            <Text style={{ color: isDarkMode ? '#ccc' : '#000' }}>Batch #: {pond.batchNumber}</Text>
            <Text style={{ color: isDarkMode ? '#ccc' : '#000' }}>Gender: {pond.crayfishGender}</Text>
            <Text style={{ color: isDarkMode ? '#ccc' : '#000' }}>Quantity: {pond.crayfishQuantity}</Text>
            <Text style={{ color: isDarkMode ? '#ccc' : '#000' }}>
              Stocked: {new Date(pond.stockingDate).toDateString()}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: isDarkMode ? '#333' : '#fff' }]}>
            <ScrollView contentContainerStyle={{ paddingBottom: 20 }} showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalTitle, { color: isDarkMode ? '#fff' : '#333' }]}>Add Crayfish Pond</Text>

              <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>Pond Name</Text>
              <TextInput
                style={[styles.input, { backgroundColor: isDarkMode ? '#555' : '#f2f2f2', color: isDarkMode ? '#fff' : '#000' }]}
                placeholder="Pond Name"
                placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
                value={pondName}
                onChangeText={setPondName}
              />

              <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>Batch Number</Text>
              <TextInput
                style={[styles.input, { backgroundColor: isDarkMode ? '#555' : '#f2f2f2', color: isDarkMode ? '#fff' : '#000' }]}
                placeholder="Batch Number"
                placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
                value={batchNumber}
                onChangeText={setBatchNumber}
              />

              <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>Pond Type</Text>
              <View style={[styles.pickerWrapper, { backgroundColor: isDarkMode ? '#555' : '#f2f2f2' }]}>
                <Picker
                  selectedValue={pondType}
                  onValueChange={(value) => setPondType(value)}
                  style={styles.picker}
                >
                  <Picker.Item label="Select Pond Type" value="" />
                  <Picker.Item label="Grow-Out Pond" value="Grow-Out Pond" />
                  <Picker.Item label="Semi-Adult Pond" value="Semi-Adult Pond" />
                  <Picker.Item label="Breeder Pond" value="Breeder Pond" />
                </Picker>
              </View>

              <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>Crayfish Gender</Text>
              <View style={[styles.pickerWrapper, { backgroundColor: isDarkMode ? '#555' : '#f2f2f2' }]}>
                <Picker
                  selectedValue={crayfishGender}
                  onValueChange={(value) => setCrayfishGender(value)}
                  style={styles.picker}
                >
                  <Picker.Item label="Select Gender" value="" />
                  <Picker.Item label="Male" value="Male" />
                  <Picker.Item label="Female" value="Female" />
                  <Picker.Item label="Unnecessary" value="Unnecessary" />
                </Picker>
              </View>

              <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>Stocking Date</Text>
              <TouchableOpacity
                style={[styles.input, { backgroundColor: isDarkMode ? '#555' : '#f2f2f2' }]}
                onPress={() => setShowDatePicker(true)}
              >
                <Text style={{ color: isDarkMode ? '#fff' : '#000' }}>{selectedDate.toDateString()}</Text>
              </TouchableOpacity>

              {showDatePicker && (
                <DateTimePicker
                  value={selectedDate}
                  mode="date"
                  display="default"
                  onChange={handleDateChange}
                />
              )}

              <Text style={[styles.label, { color: isDarkMode ? '#ccc' : '#333' }]}>Quantity</Text>
              <TextInput
                style={[styles.input, { backgroundColor: isDarkMode ? '#555' : '#f2f2f2', color: isDarkMode ? '#fff' : '#000' }]}
                placeholder="Quantity"
                placeholderTextColor={isDarkMode ? '#aaa' : '#999'}
                keyboardType="numeric"
                value={crayfishQuantity}
                onChangeText={setCrayfishQuantity}
              />

              <TouchableOpacity style={styles.submitButton} onPress={handleCreatePond}>
                <Text style={styles.submitText}>Create Pond</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.cancelButton}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ff894b',
    paddingTop: 20,
    paddingHorizontal: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  pageIndicator: {
    backgroundColor: '#404344',
    color: '#fff',
    fontWeight: 'bold',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    fontSize: 14,
  },
  tempContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  tempBox: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 14,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 3,
  },
  tempLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 6,
  },
  addButton: {
    backgroundColor: '#1E88E5',
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 3,
  },
  actionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    padding: 10,
    borderRadius: 12,
    marginBottom: 20,
    elevation: 3,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  actionButton: {
    backgroundColor: '#1E88E5',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    flex: 1,
    marginHorizontal: 5,
    alignItems: 'center',
  },
  actionText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 14,
  },
  manualLabel: {
    alignSelf: 'center',
    fontSize: 15,
    fontWeight: '700',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
    letterSpacing: 0.5,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 3,
    elevation: 2,
  },
  pondCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 18,
    marginBottom: 15,
    elevation: 4,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
    borderLeftWidth: 5,
    borderTopWidth: 5,
    borderLeftColor: '#1E88E5',
    borderTopColor: '#1E88E5',
  },
  pondHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  pondName: {
    fontWeight: 'bold',
    fontSize: 18,
    color: '#333',
  },
  pondCategory: {
    fontStyle: 'italic',
    fontSize: 12,
    color: '#1E88E5',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    maxHeight: '90%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 15,
    color: '#333',
  },
  label: {
    fontSize: 14,
    marginTop: 10,
    marginBottom: 4,
    color: '#333',
  },
  input: {
    backgroundColor: '#f2f2f2',
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 15,
    fontSize: 15,
    color: '#000',
  },
  pickerWrapper: {
    backgroundColor: '#f2f2f2',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ccc',
    marginBottom: 10,
    justifyContent: 'center',
    minHeight: 42,
    paddingHorizontal: 10,
    overflow: 'hidden',
  },
  picker: {
    color: '#000',
    fontSize: 14,
    height: 50,
  },
  submitButton: {
    backgroundColor: '#FF6347',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  submitText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
   cancelButton: {
    marginTop: 13,
    alignItems: 'center',
  },
  cancelText: {
    color: '#666',
    fontSize: 14,
  },
});