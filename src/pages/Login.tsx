import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, ArrowRight, User } from 'lucide-react';
import { motion } from 'framer-motion';
import { useAuth } from '../contexts/AuthContext';
import { userApi } from '../services/api';

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { loginAsAdmin } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');

    try {
      const response = await userApi.login({
        userName: email,
        password: password,
      });

      if (response && response.userType === 'admin') {
        loginAsAdmin();
        navigate('/tours');
      } else {
        setError('Invalid credentials or not an admin.');
      }
    } catch (err) {
      setError('Failed to login. Please ensure the backend is running.');
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center pt-24 pb-12 px-6">
      <motion.div 
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-[var(--color-brand-surface)] p-8 md:p-12 rounded-3xl border border-[var(--color-brand-border)] shadow-xl"
      >
        <div className="flex justify-center mb-8">
          <div className="w-16 h-16 rounded-full bg-[var(--color-brand-background)] flex items-center justify-center shadow-inner">
            <Lock className="w-6 h-6 text-[var(--color-brand-charcoal)]" />
          </div>
        </div>

        <div className="text-center mb-10">
          <span className="text-[10px] font-bold tracking-[0.3em] uppercase text-[var(--color-brand-accent)] block mb-4">
            Restricted Access
          </span>
          <h2 className="text-3xl font-serif text-[var(--color-brand-charcoal)]">
            Admin Login
          </h2>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 text-red-600 text-sm font-medium border border-red-100">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">
              Email
            </label>
            <div className="relative">
              <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-brand-charcoal-light)]" />
              <input 
                type="email" 
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-xl bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] focus:border-[var(--color-brand-charcoal)] focus:outline-none transition-colors text-sm font-medium text-[var(--color-brand-charcoal)]"
                placeholder="admin@example.com"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)] block mb-2">
              Password
            </label>
            <div className="relative">
              <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-brand-charcoal-light)]" />
              <input 
                type="password" 
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-12 pr-4 py-4 rounded-xl bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] focus:border-[var(--color-brand-charcoal)] focus:outline-none transition-colors text-sm font-medium text-[var(--color-brand-charcoal)]"
                placeholder="••••••••"
              />
            </div>
          </div>

          <button 
            type="submit"
            disabled={isLoading}
            className="w-full flex items-center justify-center gap-2 py-4 rounded-xl bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] text-[11px] font-bold tracking-[0.15em] uppercase hover:bg-[var(--color-brand-accent)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed mt-8 shadow-md"
          >
            {isLoading ? 'Signing In...' : 'Sign In'} <ArrowRight className="w-4 h-4" />
          </button>

          <div className="relative flex py-2 items-center">
            <div className="flex-grow border-t border-[var(--color-brand-border)]"></div>
            <span className="flex-shrink mx-4 text-[10px] font-bold tracking-[0.2em] uppercase text-[var(--color-brand-charcoal-light)]">Or Quick Access</span>
            <div className="flex-grow border-t border-[var(--color-brand-border)]"></div>
          </div>

          <button 
            type="button"
            onClick={() => {
              setEmail('admin@exploreease.com');
              setPassword('admin123');
              loginAsAdmin();
              navigate('/tours');
            }}
            className="w-full py-3.5 rounded-xl border border-[var(--color-brand-accent)] text-[var(--color-brand-accent)] hover:bg-[var(--color-brand-accent)] hover:text-white text-[11px] font-bold tracking-[0.15em] uppercase transition-colors"
          >
            1-Click Demo Admin Login
          </button>

          <p className="text-center text-[10px] text-[var(--color-brand-charcoal-light)] font-mono">
            Demo: admin@exploreease.com / admin123
          </p>
        </form>
      </motion.div>
    </div>
  );
};

export default Login;
