import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('smart_tourism_token') || null);
  const [loading, setLoading] = useState(true);

  // Initialize auth state on load
  useEffect(() => {
    const fetchCurrentUser = async () => {
      if (token) {
        try {
          const res = await api.get('/auth/me');
          if (res.data.success) {
            setUser(res.data.user);
          }
        } catch (err) {
          console.error('Session verification failed:', err);
          logout();
        }
      }
      setLoading(false);
    };

    fetchCurrentUser();
  }, [token]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    if (res.data.success) {
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('smart_tourism_token', res.data.token);
      localStorage.setItem('smart_tourism_user', JSON.stringify(res.data.user));
    }
    return res.data;
  };

  const register = async (userData) => {
    const res = await api.post('/auth/register', userData);
    if (res.data.success) {
      setToken(res.data.token);
      setUser(res.data.user);
      localStorage.setItem('smart_tourism_token', res.data.token);
      localStorage.setItem('smart_tourism_user', JSON.stringify(res.data.user));
    }
    return res.data;
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('smart_tourism_token');
    localStorage.removeItem('smart_tourism_user');
  };

  const updateProfile = async (profileData) => {
    const res = await api.put('/users/profile', profileData);
    if (res.data.success) {
      setUser((prev) => ({
        ...prev,
        ...res.data.user,
      }));
    }
    return res.data;
  };

  // Toggle favorite for a destination ID
  const toggleFavorite = async (destinationId) => {
    if (!user) {
      return { success: false, requireAuth: true };
    }

    const isCurrentlyFavorited = user.favorites?.some(
      (fav) => (typeof fav === 'string' ? fav : fav._id) === destinationId
    );

    try {
      if (isCurrentlyFavorited) {
        const res = await api.delete(`/users/favorites/${destinationId}`);
        if (res.data.success) {
          setUser((prev) => ({
            ...prev,
            favorites: prev.favorites.filter(
              (f) => (typeof f === 'string' ? f : f._id) !== destinationId
            ),
          }));
          return { success: true, action: 'removed' };
        }
      } else {
        const res = await api.post(`/users/favorites/${destinationId}`);
        if (res.data.success) {
          setUser((prev) => ({
            ...prev,
            favorites: [...(prev.favorites || []), destinationId],
          }));
          return { success: true, action: 'added' };
        }
      }
    } catch (err) {
      console.error('Toggle favorite error:', err);
      return { success: false, message: err.response?.data?.message || 'Error updating favorite' };
    }
  };

  const isFavorite = (destinationId) => {
    if (!user || !user.favorites) return false;
    return user.favorites.some(
      (fav) => (typeof fav === 'string' ? fav : fav._id) === destinationId
    );
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'admin',
    login,
    register,
    logout,
    updateProfile,
    toggleFavorite,
    isFavorite,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
