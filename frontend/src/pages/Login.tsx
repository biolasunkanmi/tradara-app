import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import API from '../services/api';

interface LoginProps {
  onLoginSuccess: (newToken: string) => void;
}

export const Login: React.FC<LoginProps> = ({ onLoginSuccess }) => {
  const navigate = useNavigate();

  // State Hooks
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const { data } = await API.post('/auth/login', { email, password });
      
      if (data?.token) {
        // Use the prop passed from App.tsx to update global state
        onLoginSuccess(data.token); 
        navigate('/'); 
      }
    } catch (error: unknown) {
      const message =
        typeof error === 'object' && error !== null && 'response' in error &&
        typeof error.response === 'object' && error.response !== null && 'data' in error.response &&
        typeof error.response.data === 'object' && error.response.data !== null && 'message' in error.response.data &&
        typeof error.response.data.message === 'string'
          ? error.response.data.message
          : 'Login failed. Check your credentials.';

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-page text-text-primary px-4">
      <div className="w-full max-w-md p-8 sm:p-10 bg-surface border border-border rounded-[2rem] shadow-xl">
        <div className="text-center mb-10">
          <div className="inline-flex p-4 bg-brand-navy rounded-2xl text-white mb-4">
            <LogIn size={28} />
          </div>
          <h2 className="text-4xl font-black text-text-primary tracking-tighter">Welcome Back</h2>
          <p className="text-text-secondary mt-2 font-medium">Log in to manage your campus deals</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Email Input */}
          <div className="relative">
            <Mail className="absolute left-4 top-4 text-slate-500" size={20} />
            <input 
              type="email" 
              aria-label="Email address"
              placeholder="Enter your Email" 
              className="w-full bg-surface-muted border border-border rounded-2xl py-4 pl-12 pr-6 text-text-primary placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          {/* Password Input with Show/Hide Toggle */}
          <div className="relative">
            <Lock className="absolute left-4 top-4 text-slate-500" size={20} />
            <input 
              type={showPassword ? "text" : "password"} 
              aria-label="Password"
              placeholder="Password" 
              className="w-full bg-surface-muted border border-border rounded-2xl py-4 pl-12 pr-12 text-text-primary placeholder:text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button 
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-4 top-4 min-h-11 min-w-11 flex items-center justify-center text-text-muted hover:text-brand rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400"
            >
              {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
            </button>
          </div>

          {/* Remember Me & Forgot Password */}
          <div className="flex items-center justify-between px-2">
            <label className="flex items-center gap-2 text-text-secondary text-sm cursor-pointer">
              <input 
                type="checkbox" 
                checked={rememberMe}
                onChange={() => setRememberMe(!rememberMe)}
                className="rounded border-border bg-surface text-blue-700 focus:ring-2 focus:ring-cyan-400"
              />
              Remember me
            </label>
            <Link to="/forgot-password" className="text-brand text-sm font-bold hover:text-blue-800 dark:hover:text-blue-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-cyan-400 rounded">
              Forgot?
            </Link>
          </div>

          {error && (
            <div role="alert" className="bg-error/5 border border-error/30 text-error p-3 rounded-xl text-sm font-bold text-center">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={loading}
            className={`w-full bg-blue-700 hover:bg-blue-800 text-white py-4 rounded-2xl font-black text-lg transition-colors shadow-md shadow-blue-900/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 ${loading ? 'opacity-50 cursor-not-allowed' : ''}`}
          >
            {loading ? 'Authenticating...' : 'Sign In'}
          </button>
        </form>

        <div className="mt-8 text-center">
          <p className="text-text-secondary">
            New to the campus?{' '}
            <Link to="/register" className="text-brand-navy dark:text-blue-200 font-black hover:text-brand transition-colors">
              Join the community
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};
