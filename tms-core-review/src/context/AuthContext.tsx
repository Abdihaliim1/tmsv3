import React, { createContext, useContext, useState, ReactNode } from 'react';

export type UserRole = 'admin' | 'dispatcher' | 'driver' | 'accountant' | 'viewer';

interface User {
  username: string;
  name: string;
  role: UserRole;
}

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Archived source snapshot. The retired shared login and session restore are disabled.
const STORAGE_KEY = 'tms_auth_user';

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const login = async (_username: string, _password: string): Promise<boolean> => false;

  const logout = () => {
    try {
      // Clear localStorage first
      localStorage.removeItem(STORAGE_KEY);
      
      // Clear state - this will trigger re-render and show Login page
      setUser(null);
      setIsAuthenticated(false);
    } catch (error) {
      console.error('Error during logout:', error);
      // Force clear even if there's an error
      setUser(null);
      setIsAuthenticated(false);
      localStorage.removeItem(STORAGE_KEY);
    }
  };

  return (
    <AuthContext.Provider value={{ user, isAuthenticated, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

