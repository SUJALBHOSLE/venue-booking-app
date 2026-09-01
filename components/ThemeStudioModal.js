"use client";
import React, { useState, useEffect, useRef } from 'react';
import { 
  Palette, Check, RotateCcw, Sparkles, X, Sliders, ShieldCheck, 
  Eye, CheckCircle2, Clock, AlertCircle, RefreshCw 
} from 'lucide-react';
import { PRESET_PALETTES, getSavedThemePalette, applyThemePaletteToDOM, saveThemePalette } from '@/lib/themeManager';

export default function ThemeStudioModal({ isOpen, onClose }) {
  const [activePalette, setActivePalette] = useState(PRESET_PALETTES[0]);
  const [savedPalette, setSavedPalette] = useState(PRESET_PALETTES[0]);
  const [isCustomMode, setIsCustomMode] = useState(false);
  const [customPalette, setCustomPalette] = useState({
    id: 'custom_' + Date.now(),
    name: 'Custom Signature Palette',
    description: 'User-configured custom aesthetic scheme',
    primary: '#f97316',
    secondary: '#f59e0b',
    accent: '#ef4444',
    glow: 'rgba(249, 115, 22, 0.4)',
    bgLight: '#fef3c7',
    bgDark: '#0c0a09',
    cardLight: '#ffffff',
    cardDark: '#1c1917',
    textLight: '#451a03',
    textDark: '#f5f5f4'
  });

  // 10-Second Rollback Timer States
  const [countdown, setCountdown] = useState(null);
  const [pendingPalette, setPendingPalette] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    const current = getSavedThemePalette();
    setActivePalette(current);
    setSavedPalette(current);
    applyThemePaletteToDOM(current);
  }, []);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      // Auto-revert triggered!
      handleRevertToSaved();
      return;
    }
    timerRef.current = setTimeout(() => {
      setCountdown(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [countdown]);

  if (!isOpen) return null;

  const handleSelectPreset = (palette) => {
    if (timerRef.current) clearTimeout(timerRef.current);
    applyThemePaletteToDOM(palette);
    setActivePalette(palette);
    setPendingPalette(palette);
    setCountdown(10); // Start 10-second countdown
  };

  const handleApplyCustom = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const updatedCustom = {
      ...customPalette,
      id: 'custom_' + Date.now(),
      glow: `${customPalette.primary}66`
    };
    applyThemePaletteToDOM(updatedCustom);
    setActivePalette(updatedCustom);
    setPendingPalette(updatedCustom);
    setCountdown(10);
  };

  const handleKeepTheme = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    const chosen = pendingPalette || activePalette;
    saveThemePalette(chosen);
    setSavedPalette(chosen);
    setPendingPalette(null);
    setCountdown(null);
  };

  const handleRevertToSaved = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    applyThemePaletteToDOM(savedPalette);
    setActivePalette(savedPalette);
    setPendingPalette(null);
    setCountdown(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      
      {/* 10-Second Live Preview & Auto-Revert Floating Banner */}
      {countdown !== null && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-xl px-4 animate-bounce-short">
          <div className="bg-gradient-to-r from-stone-900 via-stone-950 to-stone-900 border-2 border-amber-500 text-white p-4 rounded-2xl shadow-2xl flex items-center justify-between gap-4 backdrop-blur-xl">
            <div className="flex items-center gap-3">
              <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/40">
                <Clock className="animate-spin-slow" size={20} />
                <span className="absolute -bottom-1 -right-1 bg-amber-500 text-stone-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                  {countdown}s
                </span>
              </div>
              <div>
                <h4 className="text-sm font-black text-amber-400">Live Preview Active ({countdown}s left)</h4>
                <p className="text-[11px] text-stone-300">
                  Theme will auto-revert if not confirmed within {countdown} seconds.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button 
                onClick={handleKeepTheme}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-black flex items-center gap-1.5 shadow-lg transition-all transform hover:scale-105"
              >
                <Check size={14} /> Keep Theme
              </button>
              <button 
                onClick={handleRevertToSaved}
                className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-700 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
              >
                <RotateCcw size={14} /> Revert Now ({countdown}s)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Studio Dialog */}
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-stone-950 border border-stone-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-stone-100">
        
        {/* Header */}
        <div className="p-6 border-b border-stone-800 flex items-center justify-between bg-stone-900/60 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400">
              <Palette size={22} />
            </div>
            <div>
              <h3 className="text-lg font-black tracking-tight text-white flex items-center gap-2">
                UI Color Palette & 3D Theme Studio
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  Admin Real-Time
                </span>
              </h3>
              <p className="text-xs text-stone-400">
                Instantly test curated enterprise palettes or design a custom color scheme with a 10s safety revert timer.
              </p>
            </div>
          </div>

          <button 
            onClick={() => {
              if (countdown !== null) handleRevertToSaved();
              onClose();
            }}
            className="p-2 rounded-xl text-stone-400 hover:text-white hover:bg-stone-800 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Studio Content */}
        <div className="p-6 overflow-y-auto space-y-6 custom-scrollbar flex-1">
          
          {/* Mode Switcher */}
          <div className="flex items-center justify-between p-1 bg-stone-900 border border-stone-800 rounded-2xl">
            <button
              onClick={() => setIsCustomMode(false)}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
                !isCustomMode ? 'bg-amber-500 text-stone-950 shadow-md font-black' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Sparkles size={14} /> Curated Production Palettes
            </button>
            <button
              onClick={() => setIsCustomMode(true)}
              className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-2 ${
                isCustomMode ? 'bg-amber-500 text-stone-950 shadow-md font-black' : 'text-stone-400 hover:text-white'
              }`}
            >
              <Sliders size={14} /> Custom Palette Builder
            </button>
          </div>

          {!isCustomMode ? (
            /* Presets Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {PRESET_PALETTES.map((palette) => {
                const isSelected = activePalette.id === palette.id;
                const isCurrentSaved = savedPalette.id === palette.id;

                return (
                  <div
                    key={palette.id}
                    onClick={() => handleSelectPreset(palette)}
                    className={`relative p-5 rounded-2xl border transition-all cursor-pointer transform hover:-translate-y-1 ${
                      isSelected
                        ? 'border-amber-500 bg-stone-900/90 shadow-xl shadow-amber-500/10 ring-2 ring-amber-500/30'
                        : 'border-stone-800 bg-stone-900/40 hover:bg-stone-900/80 hover:border-stone-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <h4 className="text-sm font-black text-white flex items-center gap-2">
                          {palette.name}
                          {isCurrentSaved && (
                            <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                              Active Saved
                            </span>
                          )}
                        </h4>
                        <p className="text-xs text-stone-400 mt-0.5">{palette.description}</p>
                      </div>
                      {isSelected && (
                        <div className="w-6 h-6 rounded-full bg-amber-500 text-stone-950 flex items-center justify-center shrink-0">
                          <Check size={14} strokeWidth={3} />
                        </div>
                      )}
                    </div>

                    {/* Color Swatches */}
                    <div className="flex items-center gap-2 pt-2 border-t border-stone-800/80">
                      <div className="flex items-center gap-1.5 flex-1">
                        <span className="w-5 h-5 rounded-lg shadow-md border border-white/20" style={{ backgroundColor: palette.primary }} title="Primary" />
                        <span className="w-5 h-5 rounded-lg shadow-md border border-white/20" style={{ backgroundColor: palette.secondary }} title="Secondary" />
                        <span className="w-5 h-5 rounded-lg shadow-md border border-white/20" style={{ backgroundColor: palette.accent }} title="Accent" />
                        <span className="w-5 h-5 rounded-lg shadow-md border border-white/20" style={{ backgroundColor: palette.bgDark }} title="Dark BG" />
                        <span className="w-5 h-5 rounded-lg shadow-md border border-white/20" style={{ backgroundColor: palette.bgLight }} title="Light BG" />
                      </div>
                      <span className="text-[11px] font-mono text-stone-500 uppercase">
                        {palette.primary}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Custom Color Palette Builder */
            <div className="p-6 rounded-2xl border border-stone-800 bg-stone-900/50 space-y-6">
              <div>
                <h4 className="text-sm font-black text-white mb-1">Custom Brand Palette Configurator</h4>
                <p className="text-xs text-stone-400">
                  Define exact hex values for company brand assets, buttons, surface cards, and ambient 3D glows.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {/* Primary Color */}
                <div className="space-y-2 p-3 rounded-xl border border-stone-800 bg-stone-900/60">
                  <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                    Primary Accent
                    <span className="font-mono text-[11px] text-amber-400">{customPalette.primary}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPalette.primary}
                      onChange={(e) => setCustomPalette({ ...customPalette, primary: e.target.value })}
                      className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customPalette.primary}
                      onChange={(e) => setCustomPalette({ ...customPalette, primary: e.target.value })}
                      className="flex-1 text-xs font-mono px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                {/* Secondary Color */}
                <div className="space-y-2 p-3 rounded-xl border border-stone-800 bg-stone-900/60">
                  <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                    Secondary Shade
                    <span className="font-mono text-[11px] text-amber-400">{customPalette.secondary}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPalette.secondary}
                      onChange={(e) => setCustomPalette({ ...customPalette, secondary: e.target.value })}
                      className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customPalette.secondary}
                      onChange={(e) => setCustomPalette({ ...customPalette, secondary: e.target.value })}
                      className="flex-1 text-xs font-mono px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                {/* Accent Color */}
                <div className="space-y-2 p-3 rounded-xl border border-stone-800 bg-stone-900/60">
                  <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                    Highlight / Badges
                    <span className="font-mono text-[11px] text-amber-400">{customPalette.accent}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPalette.accent}
                      onChange={(e) => setCustomPalette({ ...customPalette, accent: e.target.value })}
                      className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customPalette.accent}
                      onChange={(e) => setCustomPalette({ ...customPalette, accent: e.target.value })}
                      className="flex-1 text-xs font-mono px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                {/* Dark Mode Background */}
                <div className="space-y-2 p-3 rounded-xl border border-stone-800 bg-stone-900/60">
                  <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                    Dark Canvas BG
                    <span className="font-mono text-[11px] text-amber-400">{customPalette.bgDark}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPalette.bgDark}
                      onChange={(e) => setCustomPalette({ ...customPalette, bgDark: e.target.value })}
                      className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customPalette.bgDark}
                      onChange={(e) => setCustomPalette({ ...customPalette, bgDark: e.target.value })}
                      className="flex-1 text-xs font-mono px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                {/* Light Mode Background */}
                <div className="space-y-2 p-3 rounded-xl border border-stone-800 bg-stone-900/60">
                  <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                    Light Canvas BG
                    <span className="font-mono text-[11px] text-amber-400">{customPalette.bgLight}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPalette.bgLight}
                      onChange={(e) => setCustomPalette({ ...customPalette, bgLight: e.target.value })}
                      className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customPalette.bgLight}
                      onChange={(e) => setCustomPalette({ ...customPalette, bgLight: e.target.value })}
                      className="flex-1 text-xs font-mono px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white"
                    />
                  </div>
                </div>

                {/* Card Surface */}
                <div className="space-y-2 p-3 rounded-xl border border-stone-800 bg-stone-900/60">
                  <label className="text-xs font-bold text-stone-300 flex items-center justify-between">
                    Surface Card
                    <span className="font-mono text-[11px] text-amber-400">{customPalette.cardDark}</span>
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={customPalette.cardDark}
                      onChange={(e) => setCustomPalette({ ...customPalette, cardDark: e.target.value })}
                      className="w-10 h-10 rounded-lg cursor-pointer bg-transparent border-0"
                    />
                    <input
                      type="text"
                      value={customPalette.cardDark}
                      onChange={(e) => setCustomPalette({ ...customPalette, cardDark: e.target.value })}
                      className="flex-1 text-xs font-mono px-3 py-2 bg-stone-950 border border-stone-700 rounded-lg text-white"
                    />
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <button
                  onClick={handleApplyCustom}
                  className="px-6 py-2.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-black rounded-xl text-xs flex items-center gap-2 shadow-lg transition-all"
                >
                  <Sparkles size={14} /> Preview Custom Palette (10s Test)
                </button>
              </div>
            </div>
          )}

          {/* Live Preview Mini Card */}
          <div className="p-5 rounded-2xl border border-stone-800 bg-stone-900/70">
            <h4 className="text-xs font-black uppercase tracking-wider text-stone-400 mb-3 flex items-center gap-1.5">
              <Eye size={14} className="text-amber-400" /> Real-Time 3D Card Preview
            </h4>
            <div className="p-4 rounded-xl border border-stone-700/80 bg-stone-950 shadow-3d flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-400 border border-amber-500/30">
                  Venue Booking #VDT-2026-991
                </span>
                <h5 className="text-base font-black text-white mt-1">Auditorium Main Hall Booking</h5>
                <p className="text-xs text-stone-400">Status: Approved by Dean Office & IT Allocated</p>
              </div>
              <button 
                className="px-4 py-2 rounded-xl text-xs font-black text-white shadow-lg flex items-center gap-1.5"
                style={{ backgroundColor: activePalette.primary }}
              >
                <ShieldCheck size={14} /> Primary Action
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-stone-800 bg-stone-900/60 flex items-center justify-between">
          <button
            onClick={handleRevertToSaved}
            className="px-4 py-2 rounded-xl text-xs font-bold text-stone-400 hover:text-white hover:bg-stone-800 flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw size={14} /> Reset to Default
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (countdown !== null) handleRevertToSaved();
                onClose();
              }}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors"
            >
              Close
            </button>
            <button
              onClick={() => {
                handleKeepTheme();
                onClose();
              }}
              className="px-5 py-2 rounded-xl text-xs font-black bg-emerald-600 hover:bg-emerald-500 text-white shadow-lg flex items-center gap-1.5 transition-all"
            >
              <CheckCircle2 size={15} /> Save & Apply Permanently
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
