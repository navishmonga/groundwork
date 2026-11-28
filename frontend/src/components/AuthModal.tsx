import React, { useState } from 'react';
import { useAuth } from '../lib/AuthContext';
import { api } from '../lib/api';
import { X, Lock, Mail, User, Sparkles } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose }) => {
  const { login, signup } = useAuth();
  const [isSignUp, setIsSignUp] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const toggleMode = (signUp: boolean) => {
    setIsSignUp(signUp);
    setName('');
    setEmail('');
    setPassword('');
    setError(null);
  };

  if (!isOpen) return null;


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (isSignUp) {
        await signup(name, email, password);
      } else {
        await login(email, password);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemo = async () => {
    setLoading(true);
    setError(null);
    try {
      await login('demo@groundwork.ai', 'DemoPassword123!');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Demo login failed');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = () => {
    window.location.href = api.getGoogleAuthUrl();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-white rounded-[32px] border border-border-light w-full max-w-md p-7 relative shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-text-muted hover:text-text-main p-1.5 rounded-full hover:bg-gray-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-accent-lime text-text-main font-heading font-extrabold text-2xl mx-auto flex items-center justify-center mb-3 shadow-sm">
            G
          </div>
          <h2 className="text-2xl font-heading font-extrabold text-text-main tracking-tight">
            {isSignUp ? 'Create Account' : 'Welcome Back'}
          </h2>
          <p className="text-xs text-text-muted mt-1 font-medium">
            {isSignUp
              ? 'Sets up your private workspace and document assistant'
              : 'Sign in to access your workspaces and knowledge base'}
          </p>
        </div>

        {/* Google OAuth Button */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full mb-3 py-3 px-4 rounded-full bg-white border border-border-light text-text-main font-heading font-bold text-xs flex items-center justify-center gap-3 hover:bg-gray-50 hover:border-text-main/30 transition-all shadow-sm active:scale-95"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        {/* Quick Demo Login Pill */}
        <button
          type="button"
          onClick={handleQuickDemo}
          disabled={loading}
          className="w-full mb-4 py-3 px-4 rounded-full bg-accent-lime/20 border border-accent-lime text-text-main font-heading font-bold text-xs flex items-center justify-center gap-2 hover:bg-accent-lime/30 transition-all shadow-sm"
        >
          <Sparkles className="w-4 h-4 fill-text-main text-text-main" />
          <span>Quick Demo Login (Pre-seeded workspace)</span>
        </button>

        <div className="relative flex py-2 items-center mb-4">
          <div className="flex-grow border-t border-border-light"></div>
          <span className="flex-shrink mx-3 text-[10px] uppercase font-extrabold text-text-muted">Or with email</span>
          <div className="flex-grow border-t border-border-light"></div>
        </div>

        {error && (
          <div className="mb-4 text-xs font-semibold text-status-warning bg-red-50 p-3 rounded-2xl border border-status-warning/20">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {isSignUp && (
            <div>
              <label className="block text-xs font-bold text-text-main mb-1">Your Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-text-muted absolute left-4 top-3.5" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Lucas Bennett"
                  className="w-full bg-bg-canvas text-text-main text-xs font-medium rounded-full pl-11 pr-4 py-3 border border-border-light focus:outline-none focus:ring-2 focus:ring-accent-lime"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-text-main mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-text-muted absolute left-4 top-3.5" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="bennet02@gmail.com"
                className="w-full bg-bg-canvas text-text-main text-xs font-medium rounded-full pl-11 pr-4 py-3 border border-border-light focus:outline-none focus:ring-2 focus:ring-accent-lime"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-text-main mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-text-muted absolute left-4 top-3.5" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-bg-canvas text-text-main text-xs font-medium rounded-full pl-11 pr-4 py-3 border border-border-light focus:outline-none focus:ring-2 focus:ring-accent-lime"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full mt-3 py-3.5 rounded-full bg-text-main hover:bg-black text-white font-heading font-bold text-xs uppercase tracking-wider transition-transform active:scale-95 disabled:opacity-50 shadow-md"
          >
            {loading ? 'Authenticating...' : isSignUp ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div className="mt-5 text-center text-xs text-text-muted font-medium">
          {isSignUp ? (
            <span>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => toggleMode(false)}
                className="text-text-main font-bold hover:underline"
              >
                Sign In
              </button>
            </span>
          ) : (
            <span>
              Need a new workspace?{' '}
              <button
                type="button"
                onClick={() => toggleMode(true)}
                className="text-text-main font-bold hover:underline"
              >
                Sign Up
              </button>
            </span>
          )}
        </div>

      </div>
    </div>
  );
};
