import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { 
  User as FirebaseUser,
  signInWithEmailAndPassword,
  signOut,
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import { clearCompanyCachesOnLogout } from '../utils/storage';
import { shouldClearOnLogout } from '../services/dataSafety';
import { setSentryUser, clearSentryUser } from '../lib/sentry';
import { ensureViewerProfile, upsertEmailIndex } from '../services/userRoleSync';

export type UserRole = 'admin' | 'dispatcher' | 'driver' | 'accountant' | 'viewer';

export interface User {
  uid: string;
  email: string | null;
  displayName: string | null;
  role: UserRole;
  tenantId?: string;
  isPlatformAdmin?: boolean;
}

interface AuthContextType {
  user: User | null;
  firebaseUser: FirebaseUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Descendants of the selected company receive its own role, never a global profile role.
export function CompanyAuthScope({ children, tenantId, role }: {
  children: ReactNode;
  tenantId: string | null;
  role?: UserRole;
}) {
  const authState = useAuth();
  const { user } = authState;
  const scoped: User | null = user && {
    ...user,
    tenantId: tenantId || undefined,
    role: user.isPlatformAdmin ? 'admin' : role || 'viewer',
  };
  return <AuthContext.Provider value={{ ...authState, user: scoped }}>{children}</AuthContext.Provider>;
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    let revision = 0;
    const unsubscribe = onIdTokenChanged(auth, async current => {
      const tokenRevision = ++revision;
      if (!current) {
        setFirebaseUser(null);
        setUser(null);
        clearSentryUser();
        setIsLoading(false);
        return;
      }

      const token = await current.getIdTokenResult().catch(() => null);
      if (revision !== tokenRevision) return;
      const platform = token?.claims.isPlatformAdmin === true;
      const identity: User = {
        uid: current.uid, email: current.email, displayName: current.displayName,
        role: platform ? 'admin' : 'viewer', isPlatformAdmin: platform,
      };
      setFirebaseUser(current);
      setUser(identity);
      setIsLoading(false);
      setSentryUser({ id: identity.uid, email: identity.email || undefined, role: identity.role });

      // Profile and email indexing are optional for access. Neither can authorize the session.
      void ensureViewerProfile(current).catch(() => console.warn('Profile initialization unavailable.'));
      void upsertEmailIndex(current).catch(() => console.warn('Verified account index unavailable.'));
    });

    return () => { revision++; unsubscribe(); };
  }, []);

  const login = async (email: string, password: string): Promise<void> => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
      // Auth state change will update user automatically
    } catch (error: any) {
      console.error('Login error:', error);
      
      // Provide user-friendly error messages
      let errorMessage = 'Failed to sign in. Please check your email and password.';
      
      if (error.code === 'auth/user-not-found') {
        errorMessage = 'No account found with this email address.';
      } else if (error.code === 'auth/wrong-password') {
        errorMessage = 'Incorrect password. Please try again.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address.';
      } else if (error.code === 'auth/too-many-requests') {
        errorMessage = 'Too many failed login attempts. Please try again later.';
      } else if (error.code === 'auth/network-request-failed') {
        errorMessage = 'Network error. Please check your connection.';
      }
      
      throw new Error(errorMessage);
    }
  };

  const logout = async (): Promise<void> => {
    try {
      // Clear tenant selection from sessionStorage
      sessionStorage.removeItem('somtms_redirectAfterTenantSelect');
      clearCompanyCachesOnLogout();
      
      await signOut(auth);
      // Auth state change will clear user automatically
    } catch (error) {
      console.error('Logout error:', error);
      throw new Error('Failed to sign out. Please try again.');
    }
  };

  const register = async (
    email: string, 
    password: string, 
    displayName: string
  ): Promise<void> => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      
      // Update display name
      if (userCredential.user) {
        await updateProfile(userCredential.user, { displayName });
        
        await ensureViewerProfile(userCredential.user, displayName);
      }
    } catch (error: any) {
      console.error('Registration error:', error);
      
      let errorMessage = 'Failed to create account. Please try again.';
      
      if (error.code === 'auth/email-already-in-use') {
        errorMessage = 'An account with this email already exists.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address.';
      } else if (error.code === 'auth/weak-password') {
        errorMessage = 'Password is too weak. Please use at least 6 characters.';
      }
      
      throw new Error(errorMessage);
    }
  };

  const resetPassword = async (email: string): Promise<void> => {
    try {
      await sendPasswordResetEmail(auth, email);
    } catch (error: any) {
      console.error('Password reset error:', error);
      
      let errorMessage = 'Failed to send password reset email.';
      
      if (error.code === 'auth/user-not-found') {
        errorMessage = 'No account found with this email address.';
      } else if (error.code === 'auth/invalid-email') {
        errorMessage = 'Invalid email address.';
      }
      
      throw new Error(errorMessage);
    }
  };

  const isAuthenticated = !!user;

  return (
    <AuthContext.Provider value={{ 
      user, 
      firebaseUser,
      isAuthenticated, 
      isLoading,
      login, 
      logout,
      register,
      resetPassword,
    }}>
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

/** Signed-in user's role, or undefined outside an AuthProvider (does not throw). */
export const useOptionalRole = (): UserRole | undefined => useContext(AuthContext)?.user?.role;
