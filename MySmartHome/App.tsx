import React, { useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import SmartHomeSimulationScreen from './SmartHomeSimulationScreen';
import DeviceManagementScreen from './DeviceManagementScreen';
import LoginScreen from './src/screens/LoginScreen';
import { AuthProvider, useAuth } from './src/context/AuthContext';

type Screen = 'Home' | 'DeviceManagement';

function AppContent() {
  const [currentScreen, setCurrentScreen] = useState<Screen>('Home');
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color="#007AFF" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  if (currentScreen === 'DeviceManagement') {
    return (
      <DeviceManagementScreen 
        onBack={() => setCurrentScreen('Home')}
        stationId="station_01"
      />
    );
  }

  return (
    <SmartHomeSimulationScreen 
      onNavigateToDeviceManagement={() => setCurrentScreen('DeviceManagement')}
    />
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
