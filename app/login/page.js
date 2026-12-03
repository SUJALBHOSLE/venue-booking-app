"use client";

import { useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import Link from "next/link";
import { 
  ShieldCheck, 
  AlertCircle, 
  User, 
  Lock, 
  Shield, 
  ArrowRight, 
  CheckCircle2, 
  UserPlus,
  LogIn,
  ChevronDown,
  ChevronUp,
  Building2
} from "lucide-react";
import { 
  authenticateFallbackUser,
  registerFallbackUser,
  authenticateAdminFallback,
  parseUserIdentifier,
  getFallbackAuthSession,
  ALLOWED_INSTITUTE_DOMAINS
} from "@/lib/authFallback";
import { supabase } from "@/lib/supabaseClient";

export default function LoginPage() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const [authMode, setAuthMode] = useState('user'); // 'user' | 'admin'
  const [userAction, setUserAction] = useState('login'); // 'login' | 'register'

  // Form Fields
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminId, setAdminId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');

  // Status & Feedback
  const [errorMessage, setErrorMessage] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSsoSection, setShowSsoSection] = useState(false);

  useEffect(() => {
    setMounted(true);

    // Auto-detect existing active session
    const existing = getFallbackAuthSession();
    if (existing) {
      if (existing.role === 'admin') {
        router.replace('/admin');
      } else {
        router.replace('/');
      }
    }
  }, [router]);

  // Handle Standard User Login
  const handleUserLogin = (e) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!identifier.trim() || !password.trim()) {
      setErrorMessage('Please enter both your Username/Email and Password.');
      return;
    }

    setIsSubmitting(true);
    const result = authenticateFallbackUser(identifier, password);

    if (result.success && result.user) {
      setSuccessMessage(`Welcome back, ${result.user.fullName || result.user.name}! Redirecting to portal...`);
      setTimeout(() => {
        window.location.replace('/');
      }, 500);
    } else {
      setIsSubmitting(false);
      setErrorMessage(result.error || 'Authentication failed. Please verify credentials or register.');
    }
  };

  // Handle First-Time User Registration
  const handleUserRegister = (e) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!identifier.trim() || !password.trim()) {
      setErrorMessage('Please provide a Username and choose a Password.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please verify both password fields.');
      return;
    }

    if (password.length < 4) {
      setErrorMessage('Password must be at least 4 characters long.');
      return;
    }

    setIsSubmitting(true);
    const result = registerFallbackUser(identifier, password);

    if (result.success && result.user) {
      setSuccessMessage(`Account created for ${result.user.fullName}! Entering portal...`);
      setTimeout(() => {
        window.location.replace('/');
      }, 600);
    } else {
      setIsSubmitting(false);
      setErrorMessage(result.error || 'Registration failed. Please try again.');
    }
  };

  // Handle Admin Login
  const handleAdminLogin = (e) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!adminId.trim() || !adminPassword.trim()) {
      setErrorMessage('Please enter both Admin Identifier and Password.');
      return;
    }

    setIsSubmitting(true);
    const result = authenticateAdminFallback(adminId, adminPassword);

    if (result.success) {
      setSuccessMessage('Admin credentials verified. Redirecting to Admin Dashboard...');
      setTimeout(() => {
        window.location.replace('/admin');
      }, 500);
    } else {
      setIsSubmitting(false);
      setErrorMessage(result.error || 'Invalid Admin credentials. Access denied.');
    }
  };

  const handleMicrosoftLogin = async () => {
    try {
      const redirectUrl = typeof window !== 'undefined' ? `${window.location.origin}` : '';
      const { error } = await supabase.auth.signInWithOAuth({ 
        provider: 'azure', 
        options: { 
          scopes: 'email openid profile', 
          queryParams: { prompt: 'select_account' },
          redirectTo: redirectUrl
        } 
      });
      if (error) throw error;
    } catch (e) {
      setErrorMessage(e.message || "Failed to initiate Microsoft Authentication.");
    }
  };

  if (!mounted) return null;

  const currentParsed = identifier ? parseUserIdentifier(identifier) : null;

  return (
    <div className="min-h-screen bg-[#07080c] flex flex-col items-center justify-center p-4 sm:p-6 font-sans relative overflow-hidden text-stone-100">
      
      {/* Background Gradients & Brick Texture */}
      <div className="absolute inset-0 brick-grid-texture pointer-events-none opacity-20"></div>
      <div className="absolute top-[-25%] left-[-15%] w-[650px] h-[650px] bg-gradient-to-br from-orange-600/30 via-amber-500/20 to-transparent rounded-full blur-[150px] pointer-events-none animate-pulse"></div>
      <div className="absolute bottom-[-25%] right-[-15%] w-[650px] h-[650px] bg-gradient-to-tl from-indigo-600/30 via-purple-600/20 to-transparent rounded-full blur-[160px] pointer-events-none"></div>

      {/* Brand Header */}
      <div className="mb-6 text-center animate-in fade-in slide-in-from-top-4 duration-700 relative z-10">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/[0.06] border border-amber-500/30 shadow-inner backdrop-blur-md mb-3">
          <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 animate-ping"></div>
          <span className="text-[10px] font-black tracking-[0.2em] text-orange-400 uppercase">
            Vidyalankar Dnyanpeeth Trust
          </span>
        </div>
        <h1 className="text-3xl font-black text-transparent bg-clip-text bg-gradient-to-r from-white via-amber-100 to-orange-200 tracking-tight uppercase">
          Spatial Requisition Portal
        </h1>
        <p className="text-stone-400 text-xs mt-1 font-semibold uppercase tracking-wider">
          Isolated Fallback Authentication Active
        </p>
      </div>

      {/* Main Authentication Card */}
      <div className="w-full max-w-[480px] bg-[#10121b]/95 backdrop-blur-3xl rounded-[36px] shadow-[0_30px_90px_rgba(0,0,0,0.9)] p-6 sm:p-8 text-center relative z-10 border border-white/15 card-3d-elevated">
        
        {/* Top Switcher: User vs Admin */}
        <div className="flex items-center justify-between p-1 bg-white/[0.06] border border-white/10 rounded-2xl mb-5 backdrop-blur-sm">
          <button
            type="button"
            onClick={() => { setAuthMode('user'); setErrorMessage(null); setSuccessMessage(null); }}
            className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
              authMode === 'user' 
                ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg scale-[1.02]' 
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <User size={14} /> User Login
          </button>

          <button
            type="button"
            onClick={() => { setAuthMode('admin'); setErrorMessage(null); setSuccessMessage(null); }}
            className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
              authMode === 'admin' 
                ? 'bg-gradient-to-r from-stone-800 to-stone-900 text-amber-300 border border-amber-500/30 shadow-lg scale-[1.02]' 
                : 'text-stone-400 hover:text-stone-200'
            }`}
          >
            <Shield size={14} /> Admin Access
          </button>
        </div>

        {/* Headings */}
        <div className="mb-4 text-left">
          <h2 className="text-sm font-black text-white uppercase tracking-tight">
            {authMode === 'admin' 
              ? 'Admin Dashboard Portal' 
              : userAction === 'login' 
                ? 'Sign In to Venue Portal' 
                : 'Register Institutional Account'}
          </h2>
          <p className="text-[11px] font-semibold text-stone-400 mt-0.5">
            {authMode === 'admin'
              ? 'Authorized Campus & Media Lab Administrators Only'
              : userAction === 'login'
                ? 'Enter your registered username and password to proceed'
                : 'Set up your temporary credentials once for instant access'}
          </p>
        </div>

        {/* Alert Feedback Messages */}
        {errorMessage && (
          <div 
            role="alert" 
            aria-live="assertive" 
            className="mb-4 p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs font-semibold text-left flex items-start gap-2.5 shadow-sm animate-in fade-in"
          >
            <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <div className="flex-1 leading-relaxed">
              <span className="font-bold block mb-0.5 text-red-300">Authentication Notice</span>
              {errorMessage}
            </div>
          </div>
        )}

        {successMessage && (
          <div 
            role="alert" 
            className="mb-4 p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs font-semibold text-left flex items-start gap-2.5 shadow-sm animate-in fade-in"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400 mt-0.5" />
            <div className="flex-1 leading-relaxed font-bold">
              {successMessage}
            </div>
          </div>
        )}

        {/* FORM 1: ADMIN LOGIN */}
        {authMode === 'admin' ? (
          <form onSubmit={handleAdminLogin} className="space-y-3.5 text-left">
            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                Admin Identifier
              </label>
              <div className="relative">
                <Shield className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={adminId}
                  onChange={(e) => setAdminId(e.target.value)}
                  placeholder="e.g. VSIT MEDIA ADMIN or sujal.bhosle1@vsit.edu.in"
                  required
                  autoComplete="username"
                  className="w-full pl-10 pr-4 py-3 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-400 transition auth-input-3d"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                Admin Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter Admin Password"
                  required
                  autoComplete="current-password"
                  className="w-full pl-10 pr-4 py-3 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-amber-400 transition auth-input-3d"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-2 py-3.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:from-amber-400 hover:to-orange-500 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl disabled:opacity-50 cursor-pointer"
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <ShieldCheck size={16} /> Enter Admin Dashboard
                </>
              )}
            </button>
          </form>
        ) : (
          /* FORM 2: USER LOGIN / REGISTER */
          <div>
            <div className="flex border-b border-white/10 mb-4">
              <button
                type="button"
                onClick={() => { setUserAction('login'); setErrorMessage(null); }}
                className={`flex-1 pb-2.5 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  userAction === 'login'
                    ? 'border-b-2 border-orange-500 text-orange-400 font-black'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <LogIn size={13} /> Existing User Sign In
              </button>
              <button
                type="button"
                onClick={() => { setUserAction('register'); setErrorMessage(null); }}
                className={`flex-1 pb-2.5 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                  userAction === 'register'
                    ? 'border-b-2 border-orange-500 text-orange-400 font-black'
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <UserPlus size={13} /> New User Register
              </button>
            </div>

            {userAction === 'login' ? (
              <form onSubmit={handleUserLogin} className="space-y-3.5 text-left">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                    Username or Email
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. firstname.lastname or email"
                      required
                      autoComplete="username"
                      className="w-full pl-10 pr-4 py-3 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-orange-500 transition auth-input-3d"
                    />
                  </div>
                  <p className="text-[10px] text-stone-500 mt-1 font-medium">Format: firstname.lastname</p>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      required
                      autoComplete="current-password"
                      className="w-full pl-10 pr-4 py-3 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-orange-500 transition auth-input-3d"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2 py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      Sign In & Enter Portal <ArrowRight size={15} />
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleUserRegister} className="space-y-3 text-left">
                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                    Choose Username (firstname.lastname)
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="e.g. rohit.sharma"
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-orange-500 transition auth-input-3d"
                    />
                  </div>
                  {currentParsed?.cleanUsername && (
                    <p className="text-[10px] text-amber-400 mt-1 font-bold">
                      Account: {currentParsed.fullName} ({currentParsed.email})
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                    Create Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter personal password (min 4 chars)"
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-orange-500 transition auth-input-3d"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black uppercase tracking-wider text-stone-400 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-type personal password"
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-orange-500 transition auth-input-3d"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full mt-2 py-3.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white rounded-xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-xl disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <UserPlus size={15} /> Register & Sign In Directly
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Collapsible Microsoft SSO */}
        <div className="mt-4 pt-3 border-t border-white/10 text-left">
          <button
            type="button"
            onClick={() => setShowSsoSection(prev => !prev)}
            className="w-full flex items-center justify-between text-[11px] font-bold text-stone-400 hover:text-stone-200 transition py-1 cursor-pointer"
          >
            <span>Or use Microsoft 365 Azure SSO</span>
            {showSsoSection ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </button>

          {showSsoSection && (
            <div className="mt-3 animate-fade-in">
              <button 
                type="button" 
                onClick={handleMicrosoftLogin} 
                className="w-full py-3 px-4 rounded-xl font-black text-xs uppercase tracking-wider text-white bg-blue-600 hover:bg-blue-500 transition-all flex items-center justify-center gap-2.5 shadow-md border border-blue-400/30 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 23 23">
                  <path fill="#f35325" d="M1 1h10v10H1z"/>
                  <path fill="#81bc06" d="M12 1h10v10H12z"/>
                  <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                  <path fill="#ffba08" d="M12 12h10v10H12z"/>
                </svg>
                <span>Sign in with Microsoft 365</span>
              </button>
            </div>
          )}
        </div>

        {/* Authorized Domains Info */}
        <div className="mt-4 pt-3 border-t border-white/10 space-y-1.5 text-center">
          <p className="text-[9px] font-bold text-stone-400 uppercase tracking-widest">Authorized College Domains</p>
          <div className="flex flex-wrap justify-center gap-1">
            {ALLOWED_INSTITUTE_DOMAINS.map(d => (
              <span key={d} className="px-2 py-0.5 bg-white/5 text-[9px] font-bold text-stone-300 rounded-md border border-white/10">
                @{d}
              </span>
            ))}
          </div>
        </div>

        {/* Privacy Policy Agreement */}
        <p className="text-[10px] text-stone-500 mt-3 text-center leading-tight">
          By signing in, you agree to the Vidyalankar IT acceptable use policy. Session data remains sandboxed on your device.
        </p>

      </div>

      {/* Footer Branding */}
      <footer className="mt-6 text-center opacity-70 relative z-10">
        <div className="flex items-center justify-center gap-2 mb-1 text-stone-300">
          <ShieldCheck size={14} className="text-emerald-400"/> 
          <span className="text-[9px] font-black uppercase tracking-wider">Independent Isolated Auth Active</span>
        </div>
        <p className="text-stone-400 text-[10px] uppercase tracking-[0.2em] font-black">
          Made by <strong className="text-amber-400">VSIT</strong> for <strong className="text-white">Vidyalankar Dnyanpeeth Trust</strong>
        </p>
      </footer>
      
    </div>
  );
}
