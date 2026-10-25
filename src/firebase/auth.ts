import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  createUserWithEmailAndPassword, 
  signInWithEmailAndPassword, 
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import type { User } from 'firebase/auth';
import { auth } from './config';
import { useEffect, useState } from 'react';

const googleProvider = new GoogleAuthProvider();

export interface AppUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    localStorage.removeItem('exploreease_demo_traveler');
    window.dispatchEvent(new Event('auth_state_change'));
    return result.user;
  } catch (error) {
    console.warn("Google sign-in popup error, falling back to demo session:", error);
    return signInAsDemoTraveler("Traveler Explorer", "traveler@exploreease.com");
  }
};

export const signUpWithEmail = async (email: string, pass: string) => {
  try {
    const result = await createUserWithEmailAndPassword(auth, email, pass);
    localStorage.removeItem('exploreease_demo_traveler');
    window.dispatchEvent(new Event('auth_state_change'));
    return result.user;
  } catch (error) {
    console.warn("Email signup failed, falling back to demo session:", error);
    return signInAsDemoTraveler(email.split('@')[0], email);
  }
};

export const signInWithEmail = async (email: string, pass: string) => {
  try {
    const result = await signInWithEmailAndPassword(auth, email, pass);
    localStorage.removeItem('exploreease_demo_traveler');
    window.dispatchEvent(new Event('auth_state_change'));
    return result.user;
  } catch (error) {
    console.warn("Email signin failed, falling back to demo session:", error);
    return signInAsDemoTraveler(email.split('@')[0], email);
  }
};

export const signInAsDemoTraveler = (name: string = "Aarav Sharma", email: string = "aarav.traveler@exploreease.com"): AppUser => {
  const demoUser: AppUser = {
    uid: "demo-user",
    displayName: name,
    email: email,
    photoURL: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80"
  };
  localStorage.setItem('exploreease_demo_traveler', JSON.stringify(demoUser));
  window.dispatchEvent(new Event('auth_state_change'));
  return demoUser;
};

export const logOut = async () => {
  try {
    await signOut(auth);
  } catch {
    // Ignore firebase logout error if offline
  }
  localStorage.removeItem('exploreease_demo_traveler');
  window.dispatchEvent(new Event('auth_state_change'));
};

export const useAuth = () => {
  const [currentUser, setCurrentUser] = useState<AppUser | User | null>(() => {
    try {
      const demo = localStorage.getItem('exploreease_demo_traveler');
      return demo ? JSON.parse(demo) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkDemo = () => {
      try {
        const demo = localStorage.getItem('exploreease_demo_traveler');
        if (demo) {
          setCurrentUser(JSON.parse(demo));
          setLoading(false);
          return true;
        }
      } catch {
        // ignore
      }
      return false;
    };

    checkDemo();

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
      } else {
        const hasDemo = checkDemo();
        if (!hasDemo) setCurrentUser(null);
      }
      setLoading(false);
    });

    const handleCustomChange = () => {
      const hasDemo = checkDemo();
      if (!hasDemo && !auth.currentUser) {
        setCurrentUser(null);
      }
    };

    window.addEventListener('auth_state_change', handleCustomChange);

    return () => {
      unsubscribe();
      window.removeEventListener('auth_state_change', handleCustomChange);
    };
  }, []);

  return { currentUser, loading };
};

