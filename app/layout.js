/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';
import './globals.css';
import InspectProtection from '@/components/InspectProtection';
import { resolveUserRole, getUserProfile, saveUserProfile, performCompleteLogout, syncUserRolesFromSupabase } from '@/lib/accessControl';
import { 
  authenticateFallbackUser, 
  registerFallbackUser, 
  authenticateAdminFallback, 
  parseUserIdentifier, 
  getFallbackAuthSession,
  recordAuthTrace,
  ALLOWED_INSTITUTE_DOMAINS 
} from '@/lib/authFallback';
import { 
  ShieldCheck, Sparkles, Building2, Lock, AlertCircle, ArrowRight, User, Phone, 
  Briefcase, GraduationCap, LogIn, UserPlus, Shield, CheckCircle2, Key, ChevronDown, ChevronUp
} from 'lucide-react';

const IDLE_TIMEOUT_MS = 15 * 60 * 1000;

const SLIDE_IMAGES_COL_1 = [
  "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=700&auto=format&fit=crop&q=80"
];

const SLIDE_IMAGES_COL_2 = [
  "https://images.unsplash.com/photo-1511578314322-379afb476865?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1587825140708-dfaf72ae4b04?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1464366400600-7168b8af9bc3?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1505373877841-8d25f7d46678?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=700&auto=format&fit=crop&q=80"
];

const SLIDE_IMAGES_COL_3 = [
  "https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1519741497674-611481863552?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1501286353178-1ec881214838?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1497366216548-37526070297c?w=700&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1527529482837-4698179dc6ce?w=700&auto=format&fit=crop&q=80"
];

export default function RootLayout({ children }) {
  const [session, setSession] = useState(null);
  const [userRole, setUserRole] = useState(null); 
  const [userEmail, setUserEmail] = useState('');
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const [needsProfileOnboarding, setNeedsProfileOnboarding] = useState(false);
  
  const [profileName, setProfileName] = useState('');
  const [profileContact, setProfileContact] = useState('');
  const [profileInstitute, setProfileInstitute] = useState('VSIT');
  const [profileDepartment, setProfileDepartment] = useState('Information Technology');
  const [profileEmployeeId, setProfileEmployeeId] = useState('');

  const idleTimerRef = useRef(null);
  const ALLOWED_DOMAINS = ['vdt.edu.in', 'vsit.edu.in', 'vit.edu.in', 'vpt.edu.in', 'vcp.edu.in', 'vdt.org'];

  const [directEmail, setDirectEmail] = useState('');
  const [showConfigHelper, setShowConfigHelper] = useState(false);

  // Fallback Media Hub Authentication Form State
  const [authMode, setAuthMode] = useState('user'); // 'user' | 'admin'
  const [userAction, setUserAction] = useState('login'); // 'login' | 'register'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [adminId, setAdminId] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSsoSection, setShowSsoSection] = useState(false);

  useEffect(() => {
    // 1. Capture OAuth Error parameters returned in URL search or hash
    if (typeof window !== 'undefined') {
      const urlParams = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash);
      const rawErr = urlParams.get('error_description') || hashParams.get('error_description') || urlParams.get('error') || hashParams.get('error');
      if (rawErr) {
        let decodedErr = rawErr;
        try {
          decodedErr = decodeURIComponent(decodeURIComponent(rawErr.replace(/\+/g, ' ')));
        } catch {
          try {
            decodedErr = decodeURIComponent(rawErr.replace(/\+/g, ' '));
          } catch {
            decodedErr = rawErr;
          }
        }

        if (decodedErr.includes('Unable to exchange external code')) {
          setAuthError(`Microsoft Azure SSO Error: "Unable to exchange external code". This happens when the Azure Client Secret or Tenant URL in Supabase is incorrect.`);
          setShowConfigHelper(true);
        } else {
          setAuthError(`Microsoft Authentication Issue: ${decodedErr}`);
        }
        // Clean URL to prevent error sticking on refresh
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    }

    checkAuth();
    syncUserRolesFromSupabase();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      validateUserSession(session);
    });

    const handleAuthEvent = (e) => {
      if (e.detail?.userEmail) {
        const cleanEmail = e.detail.userEmail.trim().toLowerCase();
        const effectiveRole = resolveUserRole(cleanEmail);
        setUserEmail(cleanEmail);
        setUserRole(effectiveRole);
        setSession({ user: { email: cleanEmail } });
        setLoading(false);
      } else {
        setUserEmail('');
        setUserRole(null);
        setSession(null);
      }
    };

    const handleRolesUpdated = () => {
      if (typeof window !== 'undefined') {
        const activeEmail = (window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail') || '').trim().toLowerCase();
        if (activeEmail) {
          setUserRole(resolveUserRole(activeEmail));
        }
      }
    };

    window.addEventListener('vdt-auth-change', handleAuthEvent);
    window.addEventListener('vdt-roles-updated', handleRolesUpdated);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('vdt-auth-change', handleAuthEvent);
      window.removeEventListener('vdt-roles-updated', handleRolesUpdated);
      clearIdleTimer();
    };
  }, []);

  useEffect(() => {
    if (session || userRole) {
      resetIdleTimer();
      const events = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll', 'click'];
      const handleUserActivity = () => resetIdleTimer();

      events.forEach(event => window.addEventListener(event, handleUserActivity));
      return () => {
        events.forEach(event => window.removeEventListener(event, handleUserActivity));
        clearIdleTimer();
      };
    }
  }, [session, userRole]);

  const clearIdleTimer = () => {
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }
  };

  const resetIdleTimer = () => {
    clearIdleTimer();
    idleTimerRef.current = setTimeout(() => {
      handleIdleLogout();
    }, IDLE_TIMEOUT_MS);
  };

  const handleIdleLogout = async () => {
    alert("⚠️ Security Notice: Session closed after 15 minutes of inactivity.");
    await performCompleteLogout();
  };

  const checkAuth = async () => {
    setLoading(true);
    try {
      // Check fallback and session storage first for quick session reload
      if (typeof window !== 'undefined') {
        const fallbackSession = getFallbackAuthSession();
        if (fallbackSession && fallbackSession.email) {
          const cleanEmail = fallbackSession.email.trim().toLowerCase();
          const role = resolveUserRole(cleanEmail);
          setUserRole(role);
          setUserEmail(cleanEmail);
          setSession({ user: { email: cleanEmail } });
          setLoading(false);
          return;
        }

        const cachedRole = window.sessionStorage.getItem('userRole') || window.localStorage.getItem('userRole');
        const cachedEmail = window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail');
        if (cachedRole && cachedEmail) {
          const cleanEmail = cachedEmail.trim().toLowerCase();
          setUserRole(resolveUserRole(cleanEmail));
          setUserEmail(cleanEmail);
          setSession({ user: { email: cleanEmail } });
          setLoading(false);
          return;
        }
      }

      const { data: { session } } = await supabase.auth.getSession();
      validateUserSession(session);
    } catch (e) {
      validateUserSession(null);
    }
  };

  const validateUserSession = async (session) => {
    if (session?.user?.email) {
      const email = session.user.email.trim().toLowerCase();
      const emailDomain = email.split('@')[1] || '';
      const isAllowed = ALLOWED_DOMAINS.includes(emailDomain) || ALLOWED_DOMAINS.some(d => email.endsWith(d));

      if (isAllowed) {
        setAuthError('');
        const role = resolveUserRole(email);
        setSession(session);
        setUserRole(role);
        setUserEmail(email);
        
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('userRole', role);
          window.sessionStorage.setItem('userEmail', email);
          if (!window.sessionStorage.getItem('vdt_sso_traced_' + email)) {
            window.sessionStorage.setItem('vdt_sso_traced_' + email, '1');
            recordAuthTrace({
              eventType: 'SSO_LOGIN',
              username: email.split('@')[0],
              email,
              fullName: session.user.user_metadata?.full_name || session.user.user_metadata?.name || email.split('@')[0],
              role,
              authMethod: 'microsoft_azure_sso',
              status: 'success',
              details: 'Authenticated via Microsoft 365 Azure SSO'
            });
          }
          window.dispatchEvent(new CustomEvent('vdt-auth-change', { detail: { userEmail: email, userRole: role } }));
        }

        const existingProfile = getUserProfile(email);
        if (!existingProfile || !existingProfile.isCompleted) {
          setProfileName(session.user.user_metadata?.full_name || session.user.user_metadata?.name || email.split('@')[0]);
          setNeedsProfileOnboarding(true);
        }
      } else {
        // Safe domain rejection without full reload wiping the state
        setAuthError(`Access Denied: ${email} is not an authorized institute email address. Please sign in with an official Vidyalankar account (@vsit.edu.in, @vit.edu.in, @vdt.edu.in, etc.).`);
        try {
          await supabase.auth.signOut({ scope: 'local' });
        } catch (err) {
          console.warn(err);
        }
        setSession(null);
        setUserRole(null);
        setUserEmail('');
        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem('userRole');
          window.sessionStorage.removeItem('userEmail');
          window.localStorage.removeItem('userRole');
          window.localStorage.removeItem('userEmail');
        }
      }
    } else {
      // If no supabase session, retain role if set via direct institute sign-in
      if (typeof window !== 'undefined') {
        const cachedRole = window.sessionStorage.getItem('userRole') || window.localStorage.getItem('userRole');
        const cachedEmail = window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail');
        if (cachedRole && cachedEmail) {
          setUserRole(cachedRole);
          setUserEmail(cachedEmail);
          setLoading(false);
          return;
        }
      }
      setSession(null);
      setUserRole(null);
      setUserEmail('');
    }
    setLoading(false);
  };

  const handleMicrosoftLogin = async () => {
    setLoading(true);
    setAuthError('');
    try {
      const redirectUrl = typeof window !== 'undefined' ? `${window.location.origin}` : '';
      const { error } = await supabase.auth.signInWithOAuth({ 
        provider: 'azure', 
        options: { 
          scopes: 'email openid profile', 
          queryParams: {
            prompt: 'select_account',
          },
          redirectTo: redirectUrl
        } 
      });
      if (error) throw error;
    } catch (e) {
      setAuthError(e.message || "Failed to initiate Microsoft Authentication. Please ensure Azure provider is active in Supabase.");
      setLoading(false);
    }
  };

  const handleDirectInstituteLogin = (emailToLogin) => {
    const targetEmail = (emailToLogin || directEmail).trim().toLowerCase();
    if (!targetEmail) {
      setAuthError("Please enter a valid institute email address.");
      return;
    }

    const emailDomain = targetEmail.split('@')[1] || '';
    const isAllowed = ALLOWED_DOMAINS.includes(emailDomain) || ALLOWED_DOMAINS.some(d => targetEmail.endsWith(d));

    if (!isAllowed) {
      setAuthError(`Invalid domain: @${emailDomain || 'unknown'}. Must end with one of: ${ALLOWED_DOMAINS.join(', ')}`);
      return;
    }

    setAuthError('');
    const role = resolveUserRole(targetEmail);
    setUserRole(role);
    setUserEmail(targetEmail);

    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem('userRole', role);
      window.sessionStorage.setItem('userEmail', targetEmail);
      window.localStorage.setItem('userRole', role);
      window.localStorage.setItem('userEmail', targetEmail);
      window.dispatchEvent(new CustomEvent('vdt-auth-change', { detail: { userEmail: targetEmail, userRole: role } }));
    }

    const existingProfile = getUserProfile(targetEmail);
    if (!existingProfile || !existingProfile.isCompleted) {
      setProfileName(targetEmail.split('@')[0].replace('.', ' ').toUpperCase());
      setNeedsProfileOnboarding(true);
    }
  };

  // Fallback Authentication Actions (Media Hub Architecture)
  const handleFallbackUserLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!identifier.trim() || !password.trim()) {
      setAuthError('Please enter both your Username/Email and Password.');
      return;
    }

    setIsSubmitting(true);
    const result = authenticateFallbackUser(identifier, password);

    if (result.success && result.user) {
      setAuthSuccess(`Welcome back, ${result.user.fullName || result.user.name}! Logging you in...`);
      setTimeout(() => {
        setUserRole(resolveUserRole(result.user.email));
        setUserEmail(result.user.email);
        setSession({ user: { email: result.user.email } });
        setIsSubmitting(false);
      }, 500);
    } else {
      setIsSubmitting(false);
      setAuthError(result.error || 'Authentication failed. Please verify credentials or register.');
    }
  };

  const handleFallbackUserRegister = (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!identifier.trim() || !password.trim()) {
      setAuthError('Please provide a Username and choose a Password.');
      return;
    }

    if (password !== confirmPassword) {
      setAuthError('Passwords do not match. Please verify both password fields.');
      return;
    }

    if (password.length < 4) {
      setAuthError('Password must be at least 4 characters long.');
      return;
    }

    setIsSubmitting(true);
    const result = registerFallbackUser(identifier, password);

    if (result.success && result.user) {
      setAuthSuccess(`Account created for ${result.user.fullName}! Entering portal...`);
      setTimeout(() => {
        setUserRole(resolveUserRole(result.user.email));
        setUserEmail(result.user.email);
        setSession({ user: { email: result.user.email } });
        setIsSubmitting(false);
      }, 500);
    } else {
      setIsSubmitting(false);
      setAuthError(result.error || 'Registration failed. Please try again.');
    }
  };

  const handleFallbackAdminLogin = (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthSuccess('');

    if (!adminId.trim() || !adminPassword.trim()) {
      setAuthError('Please enter both Admin Identifier and Password.');
      return;
    }

    setIsSubmitting(true);
    const result = authenticateAdminFallback(adminId, adminPassword);

    if (result.success && result.user) {
      setAuthSuccess('Admin credentials verified. Unlocking Administrator Portal...');
      setTimeout(() => {
        setUserRole('admin');
        setUserEmail(result.user.email);
        setSession({ user: { email: result.user.email } });
        setIsSubmitting(false);
      }, 500);
    } else {
      setIsSubmitting(false);
      setAuthError(result.error || 'Invalid Admin credentials. Access denied.');
    }
  };

  const handleSaveProfileOnboarding = (e) => {
    e.preventDefault();
    if (!profileName.trim() || !profileContact.trim()) {
      return alert("⚠️ Please fill in all required profile details.");
    }

    const saved = saveUserProfile(userEmail, {
      name: profileName.trim(),
      contact: profileContact.trim(),
      institute: profileInstitute,
      department: profileDepartment,
      employeeId: profileEmployeeId.trim() || 'VDT-FACULTY',
      role: userRole || 'faculty'
    });

    if (saved) {
      setNeedsProfileOnboarding(false);
      alert("✅ Profile successfully registered! Details are now locked.");
    }
  };

  // --- CONTINUOUS PHOTO SLIDE WITH BRICK GRID LOGIN SCREEN ---
  if (!loading && !session && !userRole) {
    return (
      <html lang="en" suppressHydrationWarning>
        <head>
          <title>Vidyalankar Dnyanpeeth Trust | Spatial Requisition Portal</title>
          <link rel="manifest" href="/manifest.json" />
          <meta name="theme-color" content="#f97316" />
          <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
        </head>
        <body className="min-h-screen bg-[#07080c] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans text-stone-100 selection:bg-orange-500 selection:text-white">
          <InspectProtection />
          
          <div className="absolute inset-0 overflow-hidden pointer-events-none opacity-35 scale-105">
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 h-[200vh] -translate-y-24">
              
              <div className="flex flex-col gap-4 animate-slide-up-slow">
                {[...SLIDE_IMAGES_COL_1, ...SLIDE_IMAGES_COL_1].map((src, i) => (
                  <div key={`c1-${i}`} className="w-full h-64 sm:h-80 rounded-3xl overflow-hidden border border-white/10 shadow-2xl shrink-0 bg-stone-900">
                    <img src={src} alt="Campus Hall" className="w-full h-full object-cover grayscale-[20%] hover:grayscale-0 transition-all duration-700 hover:scale-105" />
                  </div>
                ))}
              </div>

              <div className="flex flex-col gap-4 animate-slide-down-slow">
                {[...SLIDE_IMAGES_COL_2, ...SLIDE_IMAGES_COL_2].map((src, i) => (
                  <div key={`c2-${i}`} className="w-full h-64 sm:h-80 rounded-3xl overflow-hidden border border-white/10 shadow-2xl shrink-0 bg-stone-900">
                    <img src={src} alt="Campus Event" className="w-full h-full object-cover grayscale-[20%] hover:grayscale-0 transition-all duration-700 hover:scale-105" />
                  </div>
                ))}
              </div>

              <div className="hidden md:flex flex-col gap-4 animate-slide-up-fast">
                {[...SLIDE_IMAGES_COL_3, ...SLIDE_IMAGES_COL_3].map((src, i) => (
                  <div key={`c3-${i}`} className="w-full h-64 sm:h-80 rounded-3xl overflow-hidden border border-white/10 shadow-2xl shrink-0 bg-stone-900">
                    <img src={src} alt="Campus Auditorium" className="w-full h-full object-cover grayscale-[20%] hover:grayscale-0 transition-all duration-700 hover:scale-105" />
                  </div>
                ))}
              </div>

            </div>
          </div>

          <div className="absolute inset-0 brick-grid-texture pointer-events-none opacity-30"></div>
          <div className="absolute inset-0 bg-radial from-transparent via-[#07080c]/80 to-[#07080c]/95 pointer-events-none backdrop-blur-[2px]"></div>
          
          <div className="absolute top-[-25%] left-[-15%] w-[650px] h-[650px] bg-gradient-to-br from-orange-600/30 via-amber-500/20 to-transparent rounded-full blur-[150px] pointer-events-none animate-pulse"></div>
          <div className="absolute bottom-[-25%] right-[-15%] w-[650px] h-[650px] bg-gradient-to-tl from-indigo-600/30 via-purple-600/20 to-transparent rounded-full blur-[160px] pointer-events-none"></div>

          <div className="w-full max-w-[500px] bg-[#10121b]/95 backdrop-blur-3xl border border-white/15 rounded-[36px] shadow-[0_30px_90px_rgba(0,0,0,0.9)] p-6 sm:p-9 relative z-10 animate-fade-in-up card-3d-elevated">
            
            {/* Trust Emblem Badge */}
            <div className="flex justify-center mb-5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-white/[0.06] border border-amber-500/30 shadow-inner backdrop-blur-md animate-float">
                <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 animate-ping"></div>
                <span className="text-[10px] font-black tracking-[0.2em] text-orange-400 uppercase">
                  Vidyalankar Dnyanpeeth Trust
                </span>
              </div>
            </div>

            {/* Portal Title & Narrative */}
            <div className="text-center space-y-2 mb-6">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase leading-tight bg-gradient-to-r from-white via-amber-100 to-orange-200 bg-clip-text text-transparent">
                Spatial Requisition Portal
              </h1>
              <p className="text-stone-300 text-[11px] font-medium leading-relaxed max-w-sm mx-auto">
                Official centralized campus portal for venue requisitions, department moderation, and event operations.
              </p>
            </div>

            {/* Top Switcher: User vs Admin */}
            <div className="flex items-center justify-between p-1 bg-white/[0.06] border border-white/10 rounded-2xl mb-5 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => { setAuthMode('user'); setAuthError(''); setAuthSuccess(''); }}
                className={`flex-1 py-2.5 text-xs font-black uppercase tracking-wider rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer ${
                  authMode === 'user' 
                    ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-lg scale-[1.02]' 
                    : 'text-stone-400 hover:text-stone-200'
                }`}
              >
                <User size={14} /> User Portal
              </button>

              <button
                type="button"
                onClick={() => { setAuthMode('admin'); setAuthError(''); setAuthSuccess(''); }}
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
                  ? 'Administrator Access Portal' 
                  : userAction === 'login' 
                    ? 'Sign In to Venue Portal' 
                    : 'Register Institutional Account'}
              </h2>
              <p className="text-[11px] font-medium text-stone-400 mt-0.5">
                {authMode === 'admin'
                  ? 'Authorized Venue & Media Lab Administrators'
                  : userAction === 'login'
                    ? 'Enter your institutional username/email and password to proceed'
                    : 'Set up temporary credentials once for instant offline-resilient access'}
              </p>
            </div>

            {/* Error & Success Feedback Banners */}
            {authError && (
              <div 
                role="alert" 
                aria-live="assertive" 
                className="mb-4 p-3.5 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs font-medium flex items-start gap-2.5 leading-relaxed animate-fade-in text-left"
              >
                <AlertCircle size={17} className="shrink-0 text-red-400 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold text-red-300 block mb-0.5">Authentication Notice</span>
                  <p className="text-[11px] text-stone-200">{authError}</p>
                </div>
              </div>
            )}

            {authSuccess && (
              <div 
                role="alert" 
                className="mb-4 p-3.5 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-200 text-xs font-semibold flex items-start gap-2.5 animate-fade-in text-left"
              >
                <CheckCircle2 size={17} className="shrink-0 text-emerald-400 mt-0.5" />
                <div className="flex-1 font-bold">
                  {authSuccess}
                </div>
              </div>
            )}

            {/* Mode 1: ADMIN ACCESS FORM */}
            {authMode === 'admin' ? (
              <form onSubmit={handleFallbackAdminLogin} className="space-y-3.5 text-left">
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
                  <p className="text-[10px] text-stone-500 mt-1 font-medium">Compatible with Media Hub admin credentials</p>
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
              /* Mode 2: USER ACCESS (LOGIN / REGISTER) */
              <div>
                <div className="flex border-b border-white/10 mb-4">
                  <button
                    type="button"
                    onClick={() => { setUserAction('login'); setAuthError(''); }}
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
                    onClick={() => { setUserAction('register'); setAuthError(''); }}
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
                  <form onSubmit={handleFallbackUserLogin} className="space-y-3.5 text-left">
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
                      <p className="text-[10px] text-stone-500 mt-1 font-medium">Format: firstname.lastname or official institutional email</p>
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
                  <form onSubmit={handleFallbackUserRegister} className="space-y-3 text-left">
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
                          placeholder="e.g. rahul.sharma"
                          required
                          className="w-full pl-10 pr-4 py-2.5 bg-[#181a26] border border-white/10 rounded-xl text-xs font-semibold text-white focus:outline-none focus:border-orange-500 transition auth-input-3d"
                        />
                      </div>
                      {identifier.trim() && (
                        <p className="text-[10px] text-amber-400 mt-1 font-bold">
                          Account: {parseUserIdentifier(identifier).fullName} ({parseUserIdentifier(identifier).email})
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
                          placeholder="Choose password (min 4 chars)"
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
                          placeholder="Re-type password"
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

            {/* Collapsible Single Sign-On Option (Microsoft Azure) */}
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

            {/* Authorized College Domains */}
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

            {/* Privacy Notice */}
            <p className="text-[10px] text-stone-500 mt-3 text-center leading-tight">
              By authenticating, you agree to the Vidyalankar IT acceptable usage guidelines. Local credentials remain sandboxed on your device.
            </p>

            {/* Footer Branding */}
            <div className="mt-3 pt-3 border-t border-white/10 text-center space-y-1">
              <div className="flex items-center justify-center gap-1.5 text-stone-400">
                <ShieldCheck size={13} className="text-emerald-400" />
                <span className="text-[9px] font-black uppercase tracking-wider">Independent Isolated Auth Active</span>
              </div>
              <p className="text-[10px] text-stone-400 font-semibold">
                Made by <strong className="text-amber-400 font-bold">Vidyalankar School of Information Technology</strong> for <strong className="text-white font-bold">Vidyalankar Dnyanpeeth Trust</strong>
              </p>
            </div>

          </div>

        </body>
      </html>
    );
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <title>Vidyalankar Dnyanpeeth Trust | Venue Booking Portal</title>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#f97316" />
        <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover" />
      </head>
      <body className="bg-amber-50/40 text-stone-900 font-sans min-h-screen">
        <InspectProtection />
        
        {loading && (
          <div className="fixed inset-0 bg-[#07080c]/90 backdrop-blur-md z-100 flex flex-col items-center justify-center gap-4 text-orange-400">
            <div className="h-12 w-12 rounded-full border-4 border-orange-500/20 border-t-orange-500 animate-spin"></div>
            <p className="text-xs font-bold uppercase tracking-widest text-stone-200">Connecting Vidyalankar Portal...</p>
          </div>
        )}

        {needsProfileOnboarding && (
          <div className="fixed inset-0 z-100 bg-[#07080c]/85 backdrop-blur-2xl flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-[#12131c] border border-white/10 rounded-[36px] shadow-2xl p-8 sm:p-10 space-y-6 animate-fade-in-up text-white">
              
              <div className="border-b border-white/10 pb-4">
                <span className="bg-orange-500/20 text-orange-400 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full border border-orange-500/30 inline-block mb-2">
                  First-Time Account Setup
                </span>
                <h3 className="text-2xl font-black uppercase tracking-tight">
                  Complete Your Profile
                </h3>
                <p className="text-xs text-stone-400 mt-1">
                  Please provide your contact and department details to finalize your account records. Once submitted, these details are locked and can only be altered by an Admin.
                </p>
              </div>

              <form onSubmit={handleSaveProfileOnboarding} className="space-y-4">
                <div>
                  <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5 flex items-center gap-1.5">
                    <User size={13} className="text-orange-400"/> Full Name
                  </label>
                  <input 
                    type="text" 
                    value={profileName} 
                    onChange={(e) => setProfileName(e.target.value)} 
                    placeholder="e.g. Dr. Faculty Name" 
                    className="w-full bg-[#1b1d2a] border border-white/10 p-3.5 rounded-2xl text-xs font-bold text-white outline-none focus:border-orange-500 transition-colors"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5 flex items-center gap-1.5">
                      <Phone size={13} className="text-emerald-400"/> Contact Mobile
                    </label>
                    <input 
                      type="tel" 
                      value={profileContact} 
                      onChange={(e) => setProfileContact(e.target.value)} 
                      placeholder="+91 98765 43210" 
                      className="w-full bg-[#1b1d2a] border border-white/10 p-3.5 rounded-2xl text-xs font-bold text-white outline-none focus:border-orange-500 transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5 flex items-center gap-1.5">
                      <GraduationCap size={13} className="text-blue-400"/> Institute
                    </label>
                    <select 
                      value={profileInstitute} 
                      onChange={(e) => setProfileInstitute(e.target.value)} 
                      className="w-full bg-[#1b1d2a] border border-white/10 p-3.5 rounded-2xl text-xs font-bold text-white outline-none focus:border-orange-500"
                    >
                      {['VSIT', 'VIT', 'VDT', 'VPT', 'VSB', 'VCP', 'VIIE'].map(inst => (
                        <option key={inst} value={inst}>{inst}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5 flex items-center gap-1.5">
                      <Briefcase size={13} className="text-purple-400"/> Department
                    </label>
                    <input 
                      type="text" 
                      value={profileDepartment} 
                      onChange={(e) => setProfileDepartment(e.target.value)} 
                      placeholder="e.g. Information Technology" 
                      className="w-full bg-[#1b1d2a] border border-white/10 p-3.5 rounded-2xl text-xs font-bold text-white outline-none focus:border-orange-500 transition-colors"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase tracking-wider text-stone-400 block mb-1.5">
                      Employee / Faculty ID
                    </label>
                    <input 
                      type="text" 
                      value={profileEmployeeId} 
                      onChange={(e) => setProfileEmployeeId(e.target.value)} 
                      placeholder="e.g. EMP-2026-042" 
                      className="w-full bg-[#1b1d2a] border border-white/10 p-3.5 rounded-2xl text-xs font-bold text-white outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <button 
                  type="submit" 
                  className="w-full py-4 mt-2 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-wider rounded-2xl transition-all shadow-xl shadow-orange-500/25 flex items-center justify-center gap-2"
                >
                  <span>Save & Confirm Verified Profile</span> <ArrowRight size={16}/>
                </button>
              </form>

            </div>
          </div>
        )}

        {children}
      </body>
    </html>
  );
}