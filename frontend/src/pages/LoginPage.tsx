import React, { useState, useEffect } from 'react';
import { Mail, ArrowRight, ShieldCheck, Zap, Server, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSearchParams, useNavigate } from 'react-router-dom';

export const LoginPage: React.FC = () => {
  const { demoLogin, user } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [googleConfigured, setGoogleConfigured] = useState<boolean | null>(null);

  // Check if Google OAuth is configured on backend
  useEffect(() => {
    fetch('/api/auth/google')
      .then((res) => {
        if (res.status === 503) {
          setGoogleConfigured(false);
        } else {
          setGoogleConfigured(true);
        }
      })
      .catch(() => {
        // A CORS redirect to Google Accounts confirms it's configured and active
        setGoogleConfigured(true);
      });
  }, []);

  // If Google OAuth returned an error, show it
  useEffect(() => {
    const error = searchParams.get('error');
    if (error === 'oauth_failed') {
      setOauthError('Google sign-in failed. Please try again or use the demo login below.');
    }
  }, [searchParams]);

  // If already authenticated, redirect to dashboard
  useEffect(() => {
    if (user) {
      navigate('/dashboard', { replace: true });
    }
  }, [user, navigate]);

  const handleDemoLogin = async () => {
    setDemoLoading(true);
    try {
      await demoLogin();
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Glow Accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-10 w-72 h-72 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md z-10 text-center">
        {/* ReachInbox Logo */}
        <div className="mx-auto w-14 h-14 bg-gradient-to-tr from-blue-600 to-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-xl shadow-blue-500/20 mb-4">
          <Mail className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-extrabold text-white tracking-tight">ReachInbox</h1>
        <p className="mt-2 text-sm text-slate-400 font-medium">Enterprise Production Email Scheduler</p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md z-10">
        <div className="bg-slate-900/90 backdrop-blur-xl py-8 px-6 shadow-2xl rounded-2xl border border-slate-800 sm:px-10 space-y-6">
          <div className="text-center space-y-1">
            <h2 className="text-xl font-bold text-white">Welcome back</h2>
            <p className="text-xs text-slate-400">Sign in to manage your automated cold email campaigns</p>
          </div>

          {/* OAuth Error Message */}
          {oauthError && (
            <div className="flex items-start space-x-2 bg-red-500/10 text-red-400 text-xs px-3 py-2.5 rounded-lg border border-red-500/20">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{oauthError}</span>
            </div>
          )}

          {/* Google Configuration Notice */}
          {googleConfigured === false && (
            <div className="flex items-start space-x-2 bg-amber-500/10 text-amber-400 text-xs px-3 py-2.5 rounded-lg border border-amber-500/20">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0 text-amber-400" />
              <span>
                Google OAuth is not configured on this server. Please use the **Instant Demo Sign In** below, or configure your Google Credentials in `backend/.env`.
              </span>
            </div>
          )}

          {/* Continue with Google Button */}
          {googleConfigured === false ? (
            <div
              className="w-full flex items-center justify-center px-4 py-3 border border-slate-800 rounded-xl bg-slate-900 text-sm font-semibold text-slate-500 cursor-not-allowed opacity-50 select-none"
              title="Google OAuth is not configured"
            >
              <svg className="w-5 h-5 mr-3 flex-shrink-0 grayscale" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Google Sign In (Disabled)</span>
            </div>
          ) : (
            <a
              href="/api/auth/google"
              className="w-full flex items-center justify-center px-4 py-3 border border-slate-700 rounded-xl shadow-sm bg-slate-800 hover:bg-slate-700 text-sm font-semibold text-white hover:border-slate-600 transition-all group"
            >
              <svg className="w-5 h-5 mr-3 flex-shrink-0" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span>Continue with Google</span>
              <ArrowRight className="w-4 h-4 ml-auto text-slate-400 group-hover:translate-x-1 transition-transform" />
            </a>
          )}

          {/* Quick Demo Login */}
          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-800" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-slate-900 px-2 text-slate-500 font-semibold">Or preview quickly</span>
            </div>
          </div>

          <button
            onClick={handleDemoLogin}
            disabled={demoLoading}
            className="w-full flex items-center justify-center px-4 py-2.5 bg-blue-600/10 hover:bg-blue-600/20 text-blue-400 font-medium text-xs rounded-xl border border-blue-500/30 transition-colors disabled:opacity-50"
          >
            {demoLoading ? (
              <>
                <div className="w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full animate-spin mr-2" />
                <span>Signing in...</span>
              </>
            ) : (
              <>
                <Zap className="w-4 h-4 mr-2" />
                <span>Instant Demo Sign In</span>
              </>
            )}
          </button>

          {/* Feature Highlights */}
          <div className="pt-4 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-[11px] text-slate-400">
            <div className="flex items-center space-x-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>BullMQ Delayed Jobs</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <Server className="w-3.5 h-3.5 text-blue-400" />
              <span>Upstash Redis + Neon</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
