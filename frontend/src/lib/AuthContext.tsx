import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User, Workspace } from './types';
import { api } from './api';

interface AuthContextType {
  user: User | null;
  workspace: Workspace | null;
  workspaces: Workspace[];
  isAuthenticated: boolean;
  isLoading: boolean;
  authError: string | null;
  clearAuthError: () => void;
  login: (email: string, pass: string) => Promise<void>;
  signup: (name: string, email: string, pass: string) => Promise<void>;
  logout: () => void;
  switchWorkspace: (workspaceId: string) => Promise<void>;
  refreshWorkspace: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const clearAuthError = () => setAuthError(null);

  const initAuth = async () => {
    setIsLoading(true);

    const urlParams = new URLSearchParams(window.location.search);
    const oauthCode = urlParams.get('auth_code');
    const legacyToken = urlParams.get('token');
    const legacyRefresh = urlParams.get('refresh');
    const incomingError = urlParams.get('auth_error');

    // BUG-10: Non-blocking inline error handling instead of blocking alert()
    if (incomingError) {
      console.error('Google OAuth Error:', incomingError);
      setAuthError(`Google Sign-In failed: ${incomingError.replace(/_/g, ' ')}`);
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    // SEC-02: Exchange single-use authorization code for tokens safely
    if (oauthCode) {
      try {
        const tokenRes = await api.exchangeOAuthCode(oauthCode);
        localStorage.setItem('groundwork_token', tokenRes.access_token);
        if (tokenRes.refresh_token) {
          localStorage.setItem('groundwork_refresh_token', tokenRes.refresh_token);
        }
      } catch (err: any) {
        console.error('OAuth code exchange failed:', err);
        setAuthError(err.message || 'OAuth verification failed');
      } finally {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } else if (legacyToken) {
      // Legacy fallback
      localStorage.setItem('groundwork_token', legacyToken);
      if (legacyRefresh) {
        localStorage.setItem('groundwork_refresh_token', legacyRefresh);
      }
      window.history.replaceState({}, document.title, window.location.pathname);
    }

    const token = localStorage.getItem('groundwork_token');
    
    if (!token) {
      setUser(null);
      setWorkspace(null);
      setWorkspaces([]);
      setIsLoading(false);
      return;
    }

    try {
      const me = await api.getMe();
      setUser(me);
      const wsList = await api.listWorkspaces();
      setWorkspaces(wsList);
      if (wsList.length > 0) {
        setWorkspace(wsList[0]);
      }
    } catch (e) {
      console.error('Session expired or invalid:', e);
      localStorage.removeItem('groundwork_token');
      localStorage.removeItem('groundwork_refresh_token');
      setUser(null);
      setWorkspace(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    initAuth();
  }, []);

  // P3-01: Persist refresh token alongside access token
  const login = async (email: string, pass: string) => {
    const res = await api.login(email, pass);
    localStorage.setItem('groundwork_token', res.access_token);
    if (res.refresh_token) {
      localStorage.setItem('groundwork_refresh_token', res.refresh_token);
    }
    setUser(res.user);
    const wsList = await api.listWorkspaces();
    setWorkspaces(wsList);
    if (wsList.length > 0) setWorkspace(wsList[0]);
  };

  const signup = async (name: string, email: string, pass: string) => {
    const res = await api.signup(name, email, pass);
    localStorage.setItem('groundwork_token', res.access_token);
    if (res.refresh_token) {
      localStorage.setItem('groundwork_refresh_token', res.refresh_token);
    }
    setUser(res.user);
    const wsList = await api.listWorkspaces();
    setWorkspaces(wsList);
    if (wsList.length > 0) setWorkspace(wsList[0]);
  };

  const logout = () => {
    localStorage.removeItem('groundwork_token');
    localStorage.removeItem('groundwork_refresh_token');
    setUser(null);
    setWorkspace(null);
    setWorkspaces([]);
  };

  const switchWorkspace = async (workspaceId: string) => {
    const target = workspaces.find((w) => w.id === workspaceId);
    if (target) {
      setWorkspace(target);
    } else {
      const ws = await api.getMyWorkspace(workspaceId);
      setWorkspace(ws);
    }
  };

  const refreshWorkspace = async () => {
    if (workspace) {
      const ws = await api.getMyWorkspace(workspace.id);
      setWorkspace(ws);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        workspace,
        workspaces,
        isAuthenticated: !!user,
        isLoading,
        authError,
        clearAuthError,
        login,
        signup,
        logout,
        switchWorkspace,
        refreshWorkspace,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
