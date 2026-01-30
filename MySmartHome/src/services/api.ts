import { CONFIG } from '../config';
import AsyncStorage from '@react-native-async-storage/async-storage';

const getHeaders = async (isMultipart = false) => {
  const token = await AsyncStorage.getItem('user_token');
  const headers: Record<string, string> = {
    // 'Content-Type': 'application/json', // Let fetch handle this for multipart
  };
  
  if (!isMultipart) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};

export const api = {
  get: async (endpoint: string) => {
    const headers = await getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}${endpoint}`, { headers });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw { response: { data: error, status: response.status } };
    }
    return { data: await response.json() };
  },
  post: async (endpoint: string, body?: any, options?: { headers?: any }) => {
    const isMultipart = options?.headers?.['Content-Type'] === 'multipart/form-data';
    const headers = await getHeaders(isMultipart);
    
    // Merge custom headers if any (except Content-Type which is handled)
    if (options?.headers) {
       // logic to merge if needed, but for now simple
    }

    const response = await fetch(`${CONFIG.API_BASE_URL}${endpoint}`, {
      method: 'POST',
      headers,
      body: isMultipart ? body : JSON.stringify(body),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw { response: { data: error, status: response.status } };
    }
    return { data: await response.json() };
  },
  put: async (endpoint: string, body?: any) => {
    const headers = await getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}${endpoint}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      throw { response: { data: error, status: response.status } };
    }
    return { data: await response.json() };
  },
  delete: async (endpoint: string) => {
    const headers = await getHeaders();
    const response = await fetch(`${CONFIG.API_BASE_URL}${endpoint}`, {
      method: 'DELETE',
      headers,
    });
    if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw { response: { data: error, status: response.status } };
    }
    return { data: await response.json() };
  },
  
  registerPushToken: async (token: string, userId: string, platform: string) => {
    try {
        const response = await fetch(`${CONFIG.API_BASE_URL}/notifications/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ token, user_id: userId, platform }),
        });
        return response.ok;
    } catch (e) {
        console.error("Error registering push token:", e);
        return false;
    }
  }
};

export interface SensorData {
  temperature: number;
  humidity: number;
  pm25: number;
  gasDetected: boolean;
  aqi: number;
  timestamp?: string;
}

export interface Device {
  device_id: string;
  station_id: string;
  name: string;
  icon: string;
  color: string;
  device_type: string;
  is_on: boolean;
  auto_control_enabled?: boolean;
  created_at: string;
  updated_at: string;
}

export interface DeviceCreate {
  station_id: string;
  name: string;
  icon: string;
  color: string;
  device_type: string;
}

export interface DeviceUpdate {
  name?: string;
  icon?: string;
  color?: string;
}


export const fetchSensorData = async (): Promise<SensorData | null> => {
  try {
    // Gọi API lấy dữ liệu mới nhất từ Station 01
    const response = await fetch(`${CONFIG.API_BASE_URL}/data/latest?station_id=station_01`);
    
    if (!response.ok) {
      throw new Error('Network response was not ok');
    }

    const responseJson = await response.json();
    const sensorData = responseJson.data;
    
    // Map dữ liệu từ Server về format của App
    // Server trả về: { status: "success", data: { temperature, humidity, ... } }
    return {
      temperature: sensorData.temperature,
      humidity: sensorData.humidity,
      pm25: sensorData.dust_density, // Map dust_density -> pm25
      gasDetected: sensorData.air_value > 300, // Giả sử air_value > 300 là có khí gas/khói
      aqi: sensorData.aqi || 0,
      timestamp: sensorData.timestamp,
    };
  } catch (error) {
    console.log('Error fetching data:', error);
    return null;
  }
};

export const connectWebSocket = (
  onMessage: (data: SensorData) => void, 
  onDeviceUpdate?: (data: { device_id: string, is_on: boolean }) => void
) => {
  const wsUrl = CONFIG.API_BASE_URL.replace('http', 'ws') + '/ws';
  let ws: WebSocket | null = null;
  let reconnectTimeout: NodeJS.Timeout;

  const connect = () => {
    try {
      ws = new WebSocket(wsUrl);

      ws.onopen = () => {
        console.log('WebSocket Connected');
      };

      ws.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          if (message.type === 'sensor_update' && message.data) {
            const serverData = message.data;
            const sensorData: SensorData = {
              temperature: serverData.temperature,
              humidity: serverData.humidity,
              pm25: serverData.dust_density,
              gasDetected: serverData.air_value > 300,
              aqi: serverData.aqi || 0,
            };
            onMessage(sensorData);
            onMessage(sensorData);
          } else if (message.type === 'device_update' && message.data) {
             try {
                onDeviceUpdate?.(message.data);
             } catch (callbackError) {
                console.error('Error in onDeviceUpdate callback:', callbackError);
             }
          }
        } catch (e) {
          console.error('Error parsing WebSocket message:', e);
        }
      };

      ws.onclose = () => {
        console.log('WebSocket Disconnected. Reconnecting in 5s...');
        reconnectTimeout = setTimeout(connect, 5000);
      };

      ws.onerror = (e) => {
        console.error('WebSocket Error:', e);
        ws?.close();
      };
    } catch (e) {
      console.error('WebSocket Connection Failed:', e);
      reconnectTimeout = setTimeout(connect, 5000);
    }
  };

  connect();

  return () => {
    if (ws) {
      ws.onclose = null; // Prevent reconnect on manual close
      ws.close();
    }
    clearTimeout(reconnectTimeout);
  };
};

// ==================== Device Management API ====================

export const fetchDevices = async (stationId: string): Promise<Device[]> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/devices?station_id=${stationId}`);
    
    if (!response.ok) {
      throw new Error('Failed to fetch devices');
    }

    const devices = await response.json();
    return devices;
  } catch (error) {
    console.error('Error fetching devices:', error);
    return [];
  }
};

export const createDevice = async (deviceData: DeviceCreate): Promise<Device | null> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/devices`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(deviceData),
    });

    if (!response.ok) {
      throw new Error('Failed to create device');
    }

    const device = await response.json();
    return device;
  } catch (error) {
    console.error('Error creating device:', error);
    return null;
  }
};

export const updateDevice = async (deviceId: string, updateData: DeviceUpdate): Promise<Device | null> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/devices/${deviceId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(updateData),
    });

    if (!response.ok) {
      throw new Error('Failed to update device');
    }

    const device = await response.json();
    return device;
  } catch (error) {
    console.error('Error updating device:', error);
    return null;
  }
};

export const deleteDevice = async (deviceId: string): Promise<boolean> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/devices/${deviceId}`, {
      method: 'DELETE',
    });

    return response.ok;
  } catch (error) {
    console.error('Error deleting device:', error);
    return false;
  }
};

export const toggleDevice = async (deviceId: string, isOn: boolean): Promise<Device | null> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/devices/${deviceId}/toggle`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ is_on: isOn }),
    });

    if (!response.ok) {
      throw new Error('Failed to toggle device');
    }

    const device = await response.json();
    return device;
  } catch (error) {
    console.error('Error toggling device:', error);
    return null;
  }
};

// ==================== Automation Rules API ====================

export interface AutomationThreshold {
  sensor_type: 'temperature' | 'humidity' | 'air_value' | 'dust_density' | 'aqi';
  operator: 'greater_than' | 'less_than';
  value: number;
}

export interface AutomationRule {
  rule_id: string;
  device_id: string;
  station_id: string;
  enabled: boolean;
  turn_on_threshold?: AutomationThreshold;
  turn_off_threshold?: AutomationThreshold;
  created_at: string;
  updated_at: string;
}

export interface AutomationRuleCreate {
  device_id: string;
  station_id: string;
  enabled: boolean;
  turn_on_threshold?: AutomationThreshold;
  turn_off_threshold?: AutomationThreshold;
}

export const fetchAutomationRule = async (deviceId: string): Promise<AutomationRule | null> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/automation/rules?device_id=${deviceId}`);
    
    if (!response.ok) {
      if (response.status === 404) {
        return null; // No rule exists for this device
      }
      throw new Error('Failed to fetch automation rule');
    }

    const rules = await response.json();
    return rules.length > 0 ? rules[0] : null;
  } catch (error) {
    console.error('Error fetching automation rule:', error);
    return null;
  }
};

export const createOrUpdateAutomationRule = async (ruleData: AutomationRuleCreate): Promise<AutomationRule | null> => {
  try {
    // Check if rule already exists
    const existingRule = await fetchAutomationRule(ruleData.device_id);
    
    if (existingRule) {
      // Update existing rule
      const response = await fetch(`${CONFIG.API_BASE_URL}/automation/rules/${ruleData.device_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          enabled: ruleData.enabled,
          turn_on_threshold: ruleData.turn_on_threshold,
          turn_off_threshold: ruleData.turn_off_threshold,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update automation rule');
      }

      return await response.json();
    } else {
      // Create new rule
      const response = await fetch(`${CONFIG.API_BASE_URL}/automation/rules`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(ruleData),
      });

      if (!response.ok) {
        throw new Error('Failed to create automation rule');
      }

      return await response.json();
    }
  } catch (error) {
    console.error('Error creating/updating automation rule:', error);
    return null;
  }
};

export const deleteAutomationRule = async (deviceId: string): Promise<boolean> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/automation/rules/${deviceId}`, {
      method: 'DELETE',
    });

    return response.ok;
  } catch (error) {
    console.error('Error deleting automation rule:', error);
    return false;
  }
};

export const toggleAutomationRule = async (deviceId: string, enabled: boolean): Promise<boolean> => {
  try {
    const response = await fetch(`${CONFIG.API_BASE_URL}/automation/rules/${deviceId}/toggle?enabled=${enabled}`, {
      method: 'PUT',
    });

    return response.ok;
  } catch (error) {
    console.error('Error toggling automation rule', error);
    return false;
  }
};
