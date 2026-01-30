import React, { useState, useEffect } from 'react';
import { View, Text, Modal, TouchableOpacity, Switch, ScrollView, TextInput, StyleSheet, Alert } from 'react-native';
import { X } from 'lucide-react-native';
import { Device, AutomationRule, AutomationRuleCreate, AutomationThreshold, fetchAutomationRule, createOrUpdateAutomationRule, deleteAutomationRule } from '../services/api';

interface AutomationSettingsModalProps {
  visible: boolean;
  device: Device;
  stationId: string;
  onClose: () => void;
  onSave: () => void;
}

const SENSOR_OPTIONS = [
  { value: 'temperature', label: 'Nhiệt độ (°C)' },
  { value: 'humidity', label: 'Độ ẩm (%)' },
  { value: 'aqi', label: 'Chỉ số AQI' },
  { value: 'dust_density', label: 'Bụi PM2.5 (µg/m³)' },
  { value: 'air_value', label: 'Chất lượng không khí' },
];

const OPERATOR_OPTIONS = [
  { value: 'greater_than', label: '>' },
  { value: 'less_than', label: '<' },
];

export const AutomationSettingsModal: React.FC<AutomationSettingsModalProps> = ({
  visible,
  device,
  stationId,
  onClose,
  onSave,
}) => {
  const [loading, setLoading] = useState(false);
  const [enabled, setEnabled] = useState(false);
  
  // Turn ON threshold
  const [hasOnThreshold, setHasOnThreshold] = useState(false);
  const [onSensorType, setOnSensorType] = useState<string>('temperature');
  const [onOperator, setOnOperator] = useState<string>('greater_than');
  const [onValue, setOnValue] = useState('');
  
  // Turn OFF threshold
  const [hasOffThreshold, setHasOffThreshold] = useState(false);
  const [offSensorType, setOffSensorType] = useState<string>('temperature');
  const [offOperator, setOffOperator] = useState<string>('less_than');
  const [offValue, setOffValue] = useState('');

  useEffect(() => {
    if (visible) {
      loadAutomationRule();
    }
  }, [visible, device.device_id]);

  const loadAutomationRule = async () => {
    setLoading(true);
    try {
      const rule = await fetchAutomationRule(device.device_id);
      
      if (rule) {
        setEnabled(rule.enabled);
        
        if (rule.turn_on_threshold) {
          setHasOnThreshold(true);
          setOnSensorType(rule.turn_on_threshold.sensor_type);
          setOnOperator(rule.turn_on_threshold.operator);
          setOnValue(rule.turn_on_threshold.value.toString());
        } else {
          setHasOnThreshold(false);
          setOnValue('');
        }
        
        if (rule.turn_off_threshold) {
          setHasOffThreshold(true);
          setOffSensorType(rule.turn_off_threshold.sensor_type);
          setOffOperator(rule.turn_off_threshold.operator);
          setOffValue(rule.turn_off_threshold.value.toString());
        } else {
          setHasOffThreshold(false);
          setOffValue('');
        }
      } else {
        // No rule exists, set defaults
        setEnabled(false);
        setHasOnThreshold(false);
        setHasOffThreshold(false);
        setOnValue('');
        setOffValue('');
      }
    } catch (error) {
      console.error('Error loading automation rule:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    // Validation
    if (!hasOnThreshold && !hasOffThreshold) {
      Alert.alert('Lỗi', 'Vui lòng thiết lập ít nhất một ngưỡng (Bật hoặc Tắt)');
      return;
    }

    if (hasOnThreshold && !onValue) {
      Alert.alert('Lỗi', 'Vui lòng nhập giá trị ngưỡng Bật');
      return;
    }

    if (hasOffThreshold && !offValue) {
      Alert.alert('Lỗi', 'Vui lòng nhập giá trị ngưỡng Tắt');
      return;
    }

    setLoading(true);
    try {
      const ruleData: AutomationRuleCreate = {
        device_id: device.device_id,
        station_id: stationId,
        enabled,
        turn_on_threshold: hasOnThreshold ? {
          sensor_type: onSensorType as any,
          operator: onOperator as any,
          value: parseFloat(onValue),
        } : undefined,
        turn_off_threshold: hasOffThreshold ? {
          sensor_type: offSensorType as any,
          operator: offOperator as any,
          value: parseFloat(offValue),
        } : undefined,
      };

      const result = await createOrUpdateAutomationRule(ruleData);
      
      if (result) {
        Alert.alert('Thành công', 'Đã lưu cài đặt tự động hóa');
        onSave();
        onClose();
      } else {
        Alert.alert('Lỗi', 'Không thể lưu cài đặt');
      }
    } catch (error) {
      console.error('Error saving automation rule:', error);
      Alert.alert('Lỗi', 'Có lỗi xảy ra khi lưu cài đặt');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    Alert.alert(
      'Xác nhận xóa',
      'Bạn có chắc muốn xóa quy tắc tự động hóa?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            setLoading(true);
            try {
              const success = await deleteAutomationRule(device.device_id);
              if (success) {
                Alert.alert('Thành công', 'Đã xóa quy tắc tự động hóa');
                onSave();
                onClose();
              } else {
                Alert.alert('Lỗi', 'Không thể xóa quy tắc');
              }
            } catch (error) {
              console.error('Error deleting automation rule:', error);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>Tự Động Hóa</Text>
            <Text style={styles.deviceName}>{device.name}</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <X size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Enable/Disable Switch */}
            <View style={styles.section}>
              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>Bật tự động hóa</Text>
                <Switch value={enabled} onValueChange={setEnabled} />
              </View>
            </View>

            {/* Turn ON Threshold */}
            <View style={styles.section}>
              <View style={styles.switchRow}>
                <Text style={styles.sectionTitle}>Tự động BẬT</Text>
                <Switch value={hasOnThreshold} onValueChange={setHasOnThreshold} />
              </View>
              
              {hasOnThreshold && (
                <View style={styles.thresholdConfig}>
                  <Text style={styles.label}>Khi</Text>
                  <View style={styles.pickerContainer}>
                    {SENSOR_OPTIONS.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.pickerOption,
                          onSensorType === option.value && styles.pickerOptionSelected,
                        ]}
                        onPress={() => setOnSensorType(option.value)}
                      >
                        <Text
                          style={[
                            styles.pickerOptionText,
                            onSensorType === option.value && styles.pickerOptionTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>Điều kiện</Text>
                  <View style={styles.operatorRow}>
                    {OPERATOR_OPTIONS.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.operatorButton,
                          onOperator === option.value && styles.operatorButtonSelected,
                        ]}
                        onPress={() => setOnOperator(option.value)}
                      >
                        <Text
                          style={[
                            styles.operatorButtonText,
                            onOperator === option.value && styles.operatorButtonTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>Giá trị</Text>
                  <TextInput
                    style={styles.input}
                    value={onValue}
                    onChangeText={setOnValue}
                    placeholder="Nhập giá trị..."
                    keyboardType="numeric"
                    placeholderTextColor="#9ca3af"
                  />
                </View>
              )}
            </View>

            {/* Turn OFF Threshold */}
            <View style={styles.section}>
              <View style={styles.switchRow}>
                <Text style={styles.sectionTitle}>Tự động TẮT</Text>
                <Switch value={hasOffThreshold} onValueChange={setHasOffThreshold} />
              </View>
              
              {hasOffThreshold && (
                <View style={styles.thresholdConfig}>
                  <Text style={styles.label}>Khi</Text>
                  <View style={styles.pickerContainer}>
                    {SENSOR_OPTIONS.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.pickerOption,
                          offSensorType === option.value && styles.pickerOptionSelected,
                        ]}
                        onPress={() => setOffSensorType(option.value)}
                      >
                        <Text
                          style={[
                            styles.pickerOptionText,
                            offSensorType === option.value && styles.pickerOptionTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>Điều kiện</Text>
                  <View style={styles.operatorRow}>
                    {OPERATOR_OPTIONS.map((option) => (
                      <TouchableOpacity
                        key={option.value}
                        style={[
                          styles.operatorButton,
                          offOperator === option.value && styles.operatorButtonSelected,
                        ]}
                        onPress={() => setOffOperator(option.value)}
                      >
                        <Text
                          style={[
                            styles.operatorButtonText,
                            offOperator === option.value && styles.operatorButtonTextSelected,
                          ]}
                        >
                          {option.label}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>

                  <Text style={styles.label}>Giá trị</Text>
                  <TextInput
                    style={styles.input}
                    value={offValue}
                    onChangeText={setOffValue}
                    placeholder="Nhập giá trị..."
                    keyboardType="numeric"
                    placeholderTextColor="#9ca3af"
                  />
                </View>
              )}
            </View>

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={styles.deleteButton}
                onPress={handleDelete}
                disabled={loading}
              >
                <Text style={styles.deleteButtonText}>Xóa</Text>
              </TouchableOpacity>
              
              <TouchableOpacity
                style={styles.saveButton}
                onPress={handleSave}
                disabled={loading}
              >
                <Text style={styles.saveButtonText}>
                  {loading ? 'Đang lưu...' : 'Lưu'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    maxHeight: '90%',
  },
  header: {
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  deviceName: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  closeButton: {
    position: 'absolute',
    right: 0,
    top: 0,
  },
  section: {
    marginBottom: 24,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  thresholdConfig: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    marginBottom: 8,
    marginTop: 12,
  },
  pickerContainer: {
    gap: 8,
  },
  pickerOption: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
  },
  pickerOptionSelected: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  pickerOptionText: {
    fontSize: 14,
    color: '#374151',
  },
  pickerOptionTextSelected: {
    color: '#ffffff',
    fontWeight: '600',
  },
  operatorRow: {
    flexDirection: 'row',
    gap: 12,
  },
  operatorButton: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  operatorButtonSelected: {
    backgroundColor: '#3b82f6',
    borderColor: '#3b82f6',
  },
  operatorButtonText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#374151',
  },
  operatorButtonTextSelected: {
    color: '#ffffff',
  },
  input: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#1f2937',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  deleteButton: {
    flex: 1,
    backgroundColor: '#ef4444',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  saveButton: {
    flex: 2,
    backgroundColor: '#3b82f6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonText: {
    color: '#ffffff',
    fontWeight: 'bold',
    fontSize: 16,
  },
});
