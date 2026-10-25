import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';

type UserType = 'admin' | 'normal' | null;

interface AuthContextType {
  userType: UserType;
  loginAsAdmin: () => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [userType, setUserType] = useState<UserType>(null);

  useEffect(() => {
    // Check localStorage on mount
    const persisted = localStorage.getItem('userType');
    if (persisted === 'admin' || persisted === 'normal') {
      setUserType(persisted);
    } else {
      setUserType('normal'); // Default to normal user as per old app logic
    }
  }, []);

  const loginAsAdmin = () => {
    setUserType('admin');
    localStorage.setItem('userType', 'admin');
  };

  const logout = () => {
    setUserType('normal');
    localStorage.setItem('userType', 'normal');
  };

  return (
    <AuthContext.Provider value={{ userType, loginAsAdmin, logout }}>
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
