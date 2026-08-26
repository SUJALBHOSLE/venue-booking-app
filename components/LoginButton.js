'use client';
import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabaseClient';
import { performCompleteLogout } from '@/lib/accessControl';
import { LogOut, UserCheck } from 'lucide-react';

export default function LoginButton() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const checkUser = () => {
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session?.user) {
          setUser(session.user);
        } else if (typeof window !== 'undefined') {
          const email = window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail');
          if (email) {
            setUser({ email });
          } else {
            setUser(null);
          }
        }
      });
    };

    checkUser();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
      } else {
        checkUser();
      }
    });

    const handleCustomAuth = (e) => {
      if (e.detail?.userEmail) {
        setUser({ email: e.detail.userEmail });
      } else {
        setUser(null);
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('vdt-auth-change', handleCustomAuth);
    }

    return () => {
      subscription.unsubscribe();
      if (typeof window !== 'undefined') {
        window.removeEventListener('vdt-auth-change', handleCustomAuth);
      }
    };
  }, []);

  const handleAzureLogin = async () => {
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'azure',
        options: {
          scopes: 'email openid profile User.Read',
          queryParams: {
            prompt: 'select_account',
          },
          redirectTo: typeof window !== 'undefined' ? window.location.origin : '', 
        },
      });
      if (error) alert("Azure Login Error: " + error.message);
    } catch (err) {
      console.error("Login failed:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    await performCompleteLogout();
  };

  if (user) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-xl text-xs font-bold text-stone-200">
          <UserCheck size={14} className="text-emerald-400" />
          <span className="truncate max-w-[140px] sm:max-w-[200px]">{user.email}</span>
        </div>
        <button 
          onClick={handleLogout}
          className="flex items-center gap-1 text-xs font-bold bg-stone-800 hover:bg-stone-700 text-stone-300 px-3 py-1.5 rounded-xl border border-stone-700 transition-all cursor-pointer"
        >
          <LogOut size={14} />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    );
  }

  return (
    <button 
      onClick={handleAzureLogin}
      disabled={loading}
      className="bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-3.5 rounded-xl shadow-lg flex items-center gap-2 text-xs transition-all border border-blue-500/30 active:scale-95 disabled:opacity-50 cursor-pointer"
    >
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 23 23">
        <path fill="#f35325" d="M1 1h10v10H1z"/>
        <path fill="#81bc06" d="M12 1h10v10H12z"/>
        <path fill="#05a6f0" d="M1 12h10v10H1z"/>
        <path fill="#ffba08" d="M12 12h10v10H12z"/>
      </svg>
      <span>{loading ? "Redirecting..." : "Sign in with Azure AD"}</span>
    </button>
  );
}