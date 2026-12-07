import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, getStoredSession, setStoredSession } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [authError, setAuthError] = useState('');

  const checkSession = useCallback(async () => {
    const token = getStoredSession();
    if (!token) {
      setUser(null);
      setChecking(false);
      return;
    }

    setChecking(true);
    try {
      const data = await apiRequest('auth.me');
      setUser(data.user);
      setAuthError('');
    } catch (err) {
      setUser(null);
      setAuthError(err.message);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  useEffect(() => {
    function handleSessionEnd(event) {
      setUser(null);
      setAuthError(event.detail);
    }
    window.addEventListener('bangkom:sesi-berakhir', handleSessionEnd);
    return () => window.removeEventListener('bangkom:sesi-berakhir', handleSessionEnd);
  }, []);

  const loginWithGoogle = useCallback(async (idToken) => {
    setAuthError('');
    const data = await apiRequest('auth.login', { idToken }, { skipSession: true });
    setStoredSession(data.session);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(() => {
    setStoredSession('');
    setUser(null);
    setAuthError('');
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        checking,
        authError,
        setAuthError,
        loginWithGoogle,
        logout,
        refreshUser: checkSession
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth harus dipakai di dalam AuthProvider.');
  }
  return ctx;
}
