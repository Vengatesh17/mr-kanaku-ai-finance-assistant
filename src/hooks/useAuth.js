import { useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';

/**
 * Custom hook to manage authenticated user session backed by MongoDB Atlas & JWT.
 */
export function useAuth() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => {
    return Boolean(localStorage.getItem('auth_token'));
  });

  const [userEmail, setUserEmail] = useState(() => {
    return localStorage.getItem('mr_kanaku_user_email') || '';
  });

  const [userName, setUserName] = useState(() => {
    return localStorage.getItem('mr_kanaku_user_name') || '';
  });

  const logout = useCallback(() => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('mr_kanaku_user_email');
    localStorage.removeItem('mr_kanaku_user_name');
    localStorage.removeItem('mr_kanaku_user_id');
    setIsAuthenticated(false);
    setUserEmail('');
    setUserName('');
  }, []);

  // Verify existing token against backend /api/auth/me on startup
  useEffect(() => {
    const token = localStorage.getItem('auth_token');
    if (!token) return;

    let cancelled = false;
    authService
      .getMe(token)
      .then((res) => {
        if (cancelled || !res?.user) return;
        const email = res.user.email || '';
        const name = res.user.name || '';
        const id = res.user.id || '';
        if (email) {
          localStorage.setItem('mr_kanaku_user_email', email);
          setUserEmail(email);
        }
        if (name) {
          localStorage.setItem('mr_kanaku_user_name', name);
          setUserName(name);
        }
        if (id) {
          localStorage.setItem('mr_kanaku_user_id', id);
        }
        setIsAuthenticated(true);
      })
      .catch((err) => {
        if (cancelled) return;
        // Clear stale/invalid/expired tokens (e.g. old local mock tokens)
        if (err?.status === 401 || err?.status === 404) {
          logout();
        }
      });

    return () => {
      cancelled = true;
    };
  }, [logout]);

  useEffect(() => {
    const handleStorageChange = () => {
      setIsAuthenticated(Boolean(localStorage.getItem('auth_token')));
      setUserEmail(localStorage.getItem('mr_kanaku_user_email') || '');
      setUserName(localStorage.getItem('mr_kanaku_user_name') || '');
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const login = (email, name = '', token = '', userId = '') => {
    const normalizedEmail =
      typeof email === 'string' ? email.trim().toLowerCase() : email?.email?.trim().toLowerCase() || '';

    if (token) {
      localStorage.setItem('auth_token', token);
    }
    if (normalizedEmail) {
      localStorage.setItem('mr_kanaku_user_email', normalizedEmail);
      setUserEmail(normalizedEmail);
    }
    if (name) {
      localStorage.setItem('mr_kanaku_user_name', name.trim());
      setUserName(name.trim());
    }
    if (userId) {
      localStorage.setItem('mr_kanaku_user_id', userId);
    }
    setIsAuthenticated(Boolean(token || localStorage.getItem('auth_token')));
  };

  return {
    isAuthenticated,
    userEmail,
    userName,
    login,
    logout
  };
}
