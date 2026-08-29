import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, SlackStatus } from '../types';
import { authApi, slackApi } from '../services/api';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  slackStatus: SlackStatus | null;
  logout: () => Promise<void>;
  demoLogin: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshSlackStatus: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [slackStatus, setSlackStatus] = useState<SlackStatus | null>(null);

  const fetchSlackStatus = useCallback(async () => {
    try {
      const status = await slackApi.getStatus();
      setSlackStatus(status);
    } catch {
      setSlackStatus(null);
    }
  }, []);

  const fetchUser = useCallback(async () => {
    try {
      const data = await authApi.getMe();
      if (data.success && data.user) {
        setUser(data.user);
        fetchSlackStatus();
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, [fetchSlackStatus]);

  const logout = async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error('Logout error:', err);
    } finally {
      setUser(null);
      setSlackStatus(null);
    }
  };

  const demoLogin = async () => {
    setLoading(true);
    try {
      const data = await authApi.demoLogin();
      if (data.success && data.user) {
        setUser(data.user);
        fetchSlackStatus();
      }
    } catch (err) {
      console.error('Demo login error:', err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch user on mount — picks up Google OAuth session after redirect
  useEffect(() => {
    fetchUser();
  }, [fetchUser]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        slackStatus,
        logout,
        demoLogin,
        refreshUser: fetchUser,
        refreshSlackStatus: fetchSlackStatus,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
