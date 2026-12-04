'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { performCompleteLogout } from '@/lib/accessControl';
import { getFallbackAuthSession } from '@/lib/authFallback';
import { LogOut, UserCheck, LogIn } from 'lucide-react';

export default function LoginButton() {
  const [user, setUser] = useState(null);

  useEffect(() => {
    const checkUser = () => {
      if (typeof window === 'undefined') return;
      const session = getFallbackAuthSession();
      if (session?.email) {
        setUser({ email: session.email });
        return;
      }
      const email = window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail');
      setUser(email ? { email } : null);
    };

    checkUser();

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
      if (typeof window !== 'undefined') {
        window.removeEventListener('vdt-auth-change', handleCustomAuth);
      }
    };
  }, []);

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
    <Link
      href="/login"
      className="bg-orange-500 hover:bg-orange-600 text-white font-bold py-2 px-3.5 rounded-xl shadow-lg flex items-center gap-2 text-xs transition-all border border-orange-400/30 active:scale-95 cursor-pointer"
    >
      <LogIn size={14} />
      <span>Sign In</span>
    </Link>
  );
}
