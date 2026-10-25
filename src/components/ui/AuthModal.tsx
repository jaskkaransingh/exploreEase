import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Globe, Mail, User, ArrowRight } from 'lucide-react'
import { signInWithGoogle, signInWithEmail, signUpWithEmail, signInAsDemoTraveler } from '../../firebase/auth'

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const [authMode, setAuthMode] = useState<'options' | 'email_login' | 'email_signup'>('options')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [isLoading, setIsLoading] = useState(false)

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError('');
    try {
      await signInWithGoogle();
      onClose();
    } catch (err: any) {
      setError(err?.message || "Google sign-in failed.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoTraveler = () => {
    signInAsDemoTraveler("Aarav Sharma", "aarav.traveler@exploreease.com");
    onClose();
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      if (authMode === 'email_signup') {
        await signUpWithEmail(email, password);
      } else {
        await signInWithEmail(email, password);
      }
      onClose();
    } catch (err: any) {
      setError(err?.message || "Authentication failed. Try demo login.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-[#05080a]/90 backdrop-blur-xl z-[100]"
            onClick={onClose}
          />
          
          {/* Modal */}
          <div className="fixed inset-0 z-[101] flex items-center justify-center p-4 pointer-events-none">
            <motion.div 
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 20, scale: 0.95 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className="w-full max-w-md bg-[var(--color-brand-surface)] border border-[var(--color-brand-border)] rounded-3xl p-8 relative pointer-events-auto shadow-2xl"
            >
              <button 
                onClick={onClose}
                className="absolute top-6 right-6 text-[var(--color-brand-charcoal-light)] hover:text-[var(--color-brand-accent)] transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center mb-8 mt-2">
                <span className="text-[10px] font-bold tracking-[0.25em] uppercase text-[var(--color-brand-accent)] block mb-2">
                  ExploreEase Passport
                </span>
                <h2 className="text-3xl font-serif tracking-tight mb-2">
                  {authMode === 'options' ? 'Welcome Traveler' : authMode === 'email_signup' ? 'Create Account' : 'Sign In with Email'}
                </h2>
                <p className="text-[var(--color-brand-charcoal-light)] text-xs">
                  Save your custom itineraries, DNA insights, and favorite spots.
                </p>
              </div>

              {error && (
                <div className="mb-4 p-3 rounded-xl bg-red-50 text-red-600 text-xs font-medium border border-red-100 text-center">
                  {error}
                </div>
              )}

              {authMode === 'options' ? (
                <div className="flex flex-col gap-3.5">
                  <button 
                    onClick={handleDemoTraveler}
                    className="w-full py-4 px-6 bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] hover:bg-[var(--color-brand-accent)] rounded-full flex items-center justify-center gap-3 transition-colors shadow-md group"
                  >
                    <User className="w-4 h-4 text-[var(--color-brand-accent)] group-hover:text-white transition-colors" />
                    <span className="text-[11px] font-bold tracking-[0.1em] uppercase">1-Click Demo Traveler Login</span>
                  </button>

                  <button 
                    onClick={handleGoogleSignIn}
                    disabled={isLoading}
                    className="w-full py-3.5 px-6 bg-[var(--color-brand-background)] hover:bg-[#0a0f12] border border-[var(--color-brand-border)] rounded-full flex items-center justify-center gap-3 transition-colors group"
                  >
                    <Globe className="w-4 h-4 text-[var(--color-brand-charcoal-light)] group-hover:text-[var(--color-brand-charcoal)] transition-colors" />
                    <span className="text-[11px] font-bold tracking-[0.1em] uppercase">Continue with Google</span>
                  </button>
                  
                  <button 
                    onClick={() => setAuthMode('email_login')}
                    className="w-full py-3.5 px-6 bg-[var(--color-brand-background)] hover:bg-[#0a0f12] border border-[var(--color-brand-border)] rounded-full flex items-center justify-center gap-3 transition-colors group"
                  >
                    <Mail className="w-4 h-4 text-[var(--color-brand-charcoal-light)] group-hover:text-[var(--color-brand-charcoal)] transition-colors" />
                    <span className="text-[11px] font-bold tracking-[0.1em] uppercase">Continue with Email</span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleEmailSubmit} className="space-y-4">
                  {authMode === 'email_signup' && (
                    <div>
                      <input 
                        type="text" 
                        placeholder="Full Name" 
                        required
                        value={name} 
                        onChange={e => setName(e.target.value)} 
                        className="w-full px-4 py-3 rounded-xl bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] text-xs text-[var(--color-brand-charcoal)] outline-none focus:border-[var(--color-brand-charcoal)]"
                      />
                    </div>
                  )}

                  <div>
                    <input 
                      type="email" 
                      placeholder="Email address" 
                      required
                      value={email} 
                      onChange={e => setEmail(e.target.value)} 
                      className="w-full px-4 py-3 rounded-xl bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] text-xs text-[var(--color-brand-charcoal)] outline-none focus:border-[var(--color-brand-charcoal)]"
                    />
                  </div>

                  <div>
                    <input 
                      type="password" 
                      placeholder="Password" 
                      required
                      value={password} 
                      onChange={e => setPassword(e.target.value)} 
                      className="w-full px-4 py-3 rounded-xl bg-[var(--color-brand-background)] border border-[var(--color-brand-border)] text-xs text-[var(--color-brand-charcoal)] outline-none focus:border-[var(--color-brand-charcoal)]"
                    />
                  </div>

                  <button 
                    type="submit"
                    disabled={isLoading}
                    className="w-full py-3.5 bg-[var(--color-brand-charcoal)] text-[var(--color-brand-background)] hover:bg-[var(--color-brand-accent)] rounded-full text-[11px] font-bold tracking-[0.1em] uppercase transition-colors flex items-center justify-center gap-2"
                  >
                    {isLoading ? 'Processing...' : authMode === 'email_signup' ? 'Create Account' : 'Sign In'} <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex justify-between items-center text-[10px] text-[var(--color-brand-charcoal-light)] pt-2 font-medium">
                    <button 
                      type="button" 
                      onClick={() => setAuthMode('options')} 
                      className="hover:underline"
                    >
                      ← Other Options
                    </button>
                    <button 
                      type="button" 
                      onClick={() => setAuthMode(authMode === 'email_login' ? 'email_signup' : 'email_login')}
                      className="text-[var(--color-brand-accent)] font-bold hover:underline"
                    >
                      {authMode === 'email_login' ? "Need an account? Register" : "Already have account? Sign in"}
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-8 text-center">
                <p className="text-[10px] font-bold tracking-[0.1em] uppercase text-[var(--color-brand-charcoal-light)]/50">
                  By continuing, you agree to our travel terms.
                </p>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  )
}

