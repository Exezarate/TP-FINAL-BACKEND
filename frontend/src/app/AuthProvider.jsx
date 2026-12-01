import { createContext, useContext, useEffect, useState } from 'react';
import { api, saveResource } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const interceptor = api.interceptors.response.use(undefined, (error) => {
      if (error.response?.status === 401 && error.config?.headers?.get('Authorization')) signOut();
      return Promise.reject(error);
    });
    return () => api.interceptors.response.eject(interceptor);
  }, []);

  function signOut() {
    delete api.defaults.headers.common.Authorization;
    setUser(null);
  }

  async function signIn(credentials) {
    const result = await saveResource('/auth/login', credentials);
    api.defaults.headers.common.Authorization = `Bearer ${result.token}`;
    setUser(result.user);
    return result.user;
  }

  return <AuthContext.Provider value={{ user, signIn, signOut }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
