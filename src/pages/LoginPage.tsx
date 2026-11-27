import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Camera, Lock, Eye, EyeOff, ShieldCheck, Cloud } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToasts, renderToasts } from '../components/ui';

const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, isSupabaseAuth } = useAuth();
  const { toasts, toast } = useToasts();

  const [password, setPassword] = useState('');
  const [email, setEmail] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const result = await login(password, isSupabaseAuth ? email : undefined);
    setLoading(false);
    if (result.success) {
      toast('Welcome to LATIF STUDIO KRK', 'success');
      navigate('/');
    } else {
      toast(result.error || 'Login failed', 'error');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-4 relative overflow-hidden">
      {/* Decorative */}
      <div className="absolute inset-0 opacity-[0.07]">
        <div className="absolute top-10 left-10 w-72 h-72 rounded-full bg-navy-300 blur-3xl" />
        <div className="absolute bottom-10 right-10 w-96 h-96 rounded-full bg-photo-500 blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-navy-500 to-navy-800 flex items-center justify-center mx-auto mb-4 shadow-premium ring-1 ring-white/10">
            <Camera size={26} className="text-white" />
          </div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight">
            LATIF STUDIO KRK
          </h1>
          <p className="text-platinum-300 text-sm font-semibold uppercase tracking-widest mt-1">
            Shifts &amp; Production
          </p>
          <p className="text-silver-400 text-xs mt-3">
            Kot Radha Kishen, Pakistan
          </p>
        </div>

        <div className="card p-6 sm:p-7 shadow-premium">
          <div className="flex items-center gap-2 mb-5">
            <ShieldCheck size={18} className="text-navy-500" />
            <h2 className="font-bold text-platinum-900 dark:text-white">Administrator Access</h2>
          </div>

          {isSupabaseAuth && (
            <div className="mb-4">
              <label className="label">Email</label>
              <input
                type="email"
                className="input"
                placeholder="admin@latifstudio.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={!email}
              />
            </div>
          )}

          <div className="mb-5">
            <label className="label">Password</label>
            <div className="relative">
              <input
                type={showPass ? 'text' : 'password'}
                className="input pr-11"
                placeholder="Enter admin password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPass((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-platinum-400 hover:text-platinum-700"
              >
                {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="text-[11px] text-platinum-400 mt-2 flex items-center gap-1">
              <Lock size={11} />
              {isSupabaseAuth
                ? 'Supabase authentication enabled.'
                : 'Default passcode: latif2026 (change in Settings).'}
            </p>
          </div>

          <button
            type="submit"
            onClick={handleSubmit}
            disabled={loading || !password}
            className="btn-primary w-full py-3"
          >
            {loading ? 'Signing in…' : 'Sign in to Dashboard'}
          </button>

          {isSupabaseAuth && (
            <div className="mt-4 pt-4 border-t border-platinum-200 dark:border-navy-800 flex items-center justify-between text-xs">
              <span className="text-platinum-400 flex items-center gap-1.5">
                <Cloud size={13} /> Cloud backup
              </span>
              <button className="text-navy-600 font-semibold hover:underline">
                Forgot password?
              </button>
            </div>
          )}
        </div>

        <p className="text-center text-silver-500 text-[11px] mt-6">
          Owner: Muhammad Latif &nbsp;·&nbsp; Manager: Faheem Latif
        </p>
      </div>
      {renderToasts(toasts)}
    </div>
  );
};

export default LoginPage;
