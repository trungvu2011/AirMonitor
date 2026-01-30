import React, { createContext, useContext, useState, useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { usePushNotifications } from '../hooks/usePushNotifications';
import { api } from '../services/api';
import { Platform } from 'react-native';

interface AuthContextType {
  isAuthenticated: boolean;
  token: string | null;
  login: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const { expoPushToken } = usePushNotifications();

  useEffect(() => {
    loadToken();
  }, []);

  // Register token when authenticated and token is available
  useEffect(() => {
    if (isAuthenticated && expoPushToken) {
        // Need a way to get user_id. For now, using a placeholder or decoding token if possible.
        // Assuming user_id is stored or can be derived. 
        // For simplicity in this demo, sending "user_01" or storing user_id in AsyncStorage
        const register = async () => {
             // In a real app, user_id should come from the auth token or user profile
             const userId = "user_01"; // Placeholder
             await api.registerPushToken(expoPushToken, userId, Platform.OS);
             console.log("Push Token Registered with Backend");
        };
        register();
    }
  }, [isAuthenticated, expoPushToken]);

  const loadToken = async () => {
    try {
      const storedToken = await AsyncStorage.getItem('user_token');
      if (storedToken) {
        setToken(storedToken);
        setIsAuthenticated(true);
      }
    } catch (e) {
      console.error('Failed to load token', e);
    } finally {
      setLoading(false);
    }
  };

  const login = async (newToken: string) => {
    try {
      await AsyncStorage.setItem('user_token', newToken);
      setToken(newToken);
      setIsAuthenticated(true);
    } catch (e) {
      console.error('Failed to save token', e);
    }
  };

  const logout = async () => {
    try {
      await AsyncStorage.removeItem('user_token');
      setToken(null);
      setIsAuthenticated(false);
    } catch (e) {
      console.error('Failed to remove token', e);
    }
  };

  return (
    <AuthContext.Provider value={{ isAuthenticated, token, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
