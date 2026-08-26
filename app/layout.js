/* eslint-disable jsx-a11y/alt-text */
/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @next/next/no-img-element */
'use client';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabaseClient';
import './globals.css';
import InspectProtection from '@/components/InspectProtection';
import { resolveUserRole, getUserProfile, saveUserProfile, performCompleteLogout } from '@/lib/accessControl';
import { ShieldCheck, Sparkles, Building2, Lock, AlertCircle, ArrowRight, User, Phone, Briefcase, GraduationCap } from 'lucide-react';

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
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      validateUserSession(session);
    });

    return () => {
      subscription.unsubscribe();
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
      // Check session storage first for quick session reload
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

          <div className="absolute inset-0 brick-grid-texture pointer-events-none opacity-40"></div>
          <div className="absolute inset-0 bg-radial from-transparent via-[#07080c]/70 to-[#07080c]/95 pointer-events-none backdrop-blur-[3px]"></div>
          
          <div className="absolute top-[-20%] left-[-10%] w-[550px] h-[550px] bg-gradient-to-br from-orange-600/35 via-amber-500/20 to-transparent rounded-full blur-[140px] pointer-events-none animate-pulse"></div>
          <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-gradient-to-tl from-indigo-600/35 via-purple-600/25 to-transparent rounded-full blur-[150px] pointer-events-none"></div>

          <div className="w-full max-w-[540px] bg-[#10121b]/90 backdrop-blur-3xl border border-white/15 rounded-[38px] shadow-[0_25px_80px_rgba(0,0,0,0.85)] p-6 sm:p-10 relative z-10 animate-fade-in-up max-h-[92vh] overflow-y-auto custom-scrollbar">
            
            <div className="flex justify-center mb-6">
              <div className="inline-flex items-center gap-2.5 px-4 py-2 rounded-2xl bg-white/[0.05] border border-white/10 shadow-inner backdrop-blur-md">
                <div className="w-2.5 h-2.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-400 animate-ping"></div>
                <span className="text-[11px] font-black tracking-[0.2em] text-orange-400 uppercase">
                  Vidyalankar Dnyanpeeth Trust
                </span>
              </div>
            </div>

            <div className="text-center space-y-2 mb-6">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white uppercase leading-tight bg-gradient-to-r from-white via-stone-100 to-stone-300 bg-clip-text text-transparent">
                Spatial Requisition Portal
              </h1>
              <p className="text-stone-300 text-xs font-medium leading-relaxed max-w-sm mx-auto">
                Centralized campus portal for venue scheduling, departmental coordination, and event requisitions across Vidyalankar Dnyanpeeth Trust.
              </p>
            </div>

            {authError && (
              <div className="mb-5 p-4 rounded-2xl bg-red-500/15 border border-red-500/30 text-red-200 text-xs font-medium flex items-start gap-2.5 leading-relaxed animate-fade-in">
                <AlertCircle size={18} className="shrink-0 text-red-400 mt-0.5" />
                <div className="flex-1">
                  <p className="font-bold text-red-300">Sign In Error</p>
                  <p className="text-[11px] mt-0.5 text-stone-200">{authError}</p>
                </div>
              </div>
            )}

            <div className="space-y-4">
              {/* PRIMARY: Microsoft Azure AD SSO */}
              <button 
                type="button" 
                onClick={handleMicrosoftLogin} 
                className="w-full py-4 px-6 rounded-2xl font-black text-xs uppercase tracking-widest text-white bg-gradient-to-r from-blue-600 via-indigo-600 to-blue-700 hover:from-blue-500 hover:via-indigo-500 hover:to-blue-600 transition-all duration-300 shadow-[0_10px_35px_rgba(37,99,235,0.4)] border border-blue-400/40 flex items-center justify-center gap-3 active:scale-[0.98] group cursor-pointer"
              >
                <svg className="w-5 h-5 shrink-0 group-hover:scale-110 transition-transform duration-300" viewBox="0 0 23 23">
                  <path fill="#f35325" d="M1 1h10v10H1z"/>
                  <path fill="#81bc06" d="M12 1h10v10H12z"/>
                  <path fill="#05a6f0" d="M1 12h10v10H1z"/>
                  <path fill="#ffba08" d="M12 12h10v10H12z"/>
                </svg>
                <span>Sign in with Microsoft 365</span>
              </button>

              <div className="flex items-center gap-3 my-3">
                <div className="h-px bg-white/10 flex-1"></div>
                <span className="text-[10px] font-bold tracking-widest text-stone-400 uppercase">Or Direct Institute Access</span>
                <div className="h-px bg-white/10 flex-1"></div>
              </div>

              {/* DIRECT INSTITUTE EMAIL LOGIN */}
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={directEmail}
                    onChange={(e) => setDirectEmail(e.target.value)}
                    placeholder="name@vsit.edu.in"
                    className="flex-1 bg-white/[0.06] border border-white/15 px-3.5 py-2.5 rounded-xl text-xs text-white placeholder:text-stone-500 focus:outline-none focus:border-orange-500 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => handleDirectInstituteLogin()}
                    className="px-4 py-2.5 bg-orange-600 hover:bg-orange-500 text-white font-bold text-xs rounded-xl border border-orange-400/30 transition-all cursor-pointer shadow-md"
                  >
                    Enter
                  </button>
                </div>
              </div>

              {/* 1-CLICK DEMO / TEST PROFILES */}
              <div className="pt-2">
                <p className="text-[10px] font-black uppercase tracking-wider text-stone-400 mb-2 text-center">
                  Quick Access Institute Profiles
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleDirectInstituteLogin('sujal.bhosle1@vsit.edu.in')}
                    className="p-2.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 border border-amber-500/30 text-left transition-all group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white group-hover:text-amber-400">Sujal Bhosle</span>
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Master Admin</span>
                    </div>
                    <p className="text-[10px] text-stone-400 truncate mt-0.5">sujal.bhosle1@vsit.edu.in</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDirectInstituteLogin('asif.rampurawala@vsit.edu.in')}
                    className="p-2.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 border border-amber-500/30 text-left transition-all group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white group-hover:text-amber-400">Dr. Asif R.</span>
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Master Admin</span>
                    </div>
                    <p className="text-[10px] text-stone-400 truncate mt-0.5">asif.rampurawala@vsit.edu.in</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDirectInstituteLogin('media.admin@vsit.edu.in')}
                    className="p-2.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 border border-white/10 text-left transition-all group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white group-hover:text-blue-400">Media Admin</span>
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">Moderator</span>
                    </div>
                    <p className="text-[10px] text-stone-400 truncate mt-0.5">media.admin@vsit.edu.in</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDirectInstituteLogin('faculty.demo@vsit.edu.in')}
                    className="p-2.5 rounded-xl bg-stone-900/80 hover:bg-stone-800 border border-white/10 text-left transition-all group cursor-pointer"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-white group-hover:text-emerald-400">Faculty Member</span>
                      <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Faculty</span>
                    </div>
                    <p className="text-[10px] text-stone-400 truncate mt-0.5">faculty.demo@vsit.edu.in</p>
                  </button>
                </div>
              </div>

              {/* AZURE OAUTH SETUP & TROUBLESHOOTING DRAWER */}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfigHelper(!showConfigHelper)}
                  className="text-[10px] text-stone-400 hover:text-stone-200 underline font-semibold flex items-center justify-center gap-1 w-full text-center cursor-pointer transition-colors"
                >
                  <span>{showConfigHelper ? "Hide Azure AD OAuth Setup Guide" : "Microsoft Azure SSO Setup & Troubleshooting"}</span>
                </button>

                {showConfigHelper && (
                  <div className="mt-3 p-4 rounded-2xl bg-black/70 border border-amber-500/30 text-[11px] text-stone-300 space-y-2.5 text-left animate-fade-in">
                    <p className="font-bold text-amber-400 flex items-center gap-1.5 text-xs">
                      <ShieldCheck size={15}/> Fix "Unable to exchange external code" (Azure + Supabase):
                    </p>
                    <ol className="list-decimal list-inside space-y-1.5 text-[11px] text-stone-200">
                      <li>
                        <b>Client Secret Value (Most Common Mistake):</b> In Azure Portal → <i>Certificates & secrets</i>, copy the <u>Value</u> column (e.g. <code className="text-amber-300 font-mono">abc12~...</code>), <b>NOT</b> the <i>Secret ID</i> UUID, into Supabase <b>Azure Secret</b>.
                      </li>
                      <li>
                        <b>Tenant URL:</b> In Supabase Azure settings, set <b>Azure Tenant URL</b> to <code className="text-orange-400 font-mono select-all bg-stone-900 px-1 py-0.5 rounded">https://login.microsoftonline.com/&lt;your-directory-tenant-id&gt;</code> (or <code className="text-orange-400 font-mono">https://login.microsoftonline.com/common</code>).
                      </li>
                      <li>
                        <b>Azure Redirect URI (Must be Web):</b> In Azure Portal → <i>App registrations</i> → <i>Authentication</i> → Ensure <code className="text-orange-400 font-mono select-all bg-stone-900 px-1 py-0.5 rounded">https://jfmgwjkdwclyieiyysfl.supabase.co/auth/v1/callback</code> is added under <b>Web</b> (NOT SPA).
                      </li>
                      <li>
                        <b>Supabase Allowed Redirects:</b> In Supabase → <i>Authentication</i> → <i>URL Configuration</i>, add <code className="text-emerald-400 font-mono">https://venue-booking-app-rose.vercel.app/**</code>.
                      </li>
                    </ol>
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/10 text-center">
                <p className="text-[11px] text-stone-400 font-semibold tracking-wider">
                  Made by <strong className="text-amber-400 font-bold">Vidyalankar School of Information Technology</strong> for <strong className="text-white font-bold">Vidyalankar Dnyanpeeth Trust</strong>
                </p>
              </div>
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