import { useState, useEffect } from 'react';

/**
 * Custom hook to manage user authentication state and credentials.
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

  useEffect(() => {
    const handleStorageChange = () => {
      setIsAuthenticated(Boolean(localStorage.getItem('auth_token')));
      setUserEmail(localStorage.getItem('mr_kanaku_user_email') || '');
      setUserName(localStorage.getItem('mr_kanaku_user_name') || '');
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const login = (email, name = '') => {
    localStorage.setItem('auth_token', 'token_' + Date.now());
    if (email) {
      localStorage.setItem('mr_kanaku_user_email', typeof email === 'string' ? email.trim() : email?.email?.trim() || '');
    }
    if (name) {
      localStorage.setItem('mr_kanaku_user_name', name.trim());
      setUserName(name.trim());
    }
    setUserEmail(email);
    setIsAuthenticated(true);
  };

  const logout = () => {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('mr_kanaku_user_email');
    localStorage.removeItem('mr_kanaku_user_name');
    setIsAuthenticated(false);
    setUserEmail('');
    setUserName('');
  };

  return {
    isAuthenticated,
    userEmail,
    userName,
    login,
    logout
  };
}
