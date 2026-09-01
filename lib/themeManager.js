// Theme and Color Palette Management Engine with 10s Live Preview & Rollback

export const PRESET_PALETTES = [
  {
    id: 'solar_amber',
    name: 'Solar Amber & Gold (Classic)',
    description: 'Energetic warm amber with deep radiant gold and warm accents',
    primary: '#f97316',
    secondary: '#f59e0b',
    accent: '#ef4444',
    glow: 'rgba(245, 158, 11, 0.4)',
    bgLight: '#fef3c7',
    bgDark: '#0c0a09',
    cardLight: '#ffffff',
    cardDark: '#1c1917',
    textLight: '#451a03',
    textDark: '#f5f5f4'
  },
  {
    id: 'emerald_horizon',
    name: 'Emerald Horizon & Mint',
    description: 'Lush emerald green with titanium mint and gold highlights',
    primary: '#10b981',
    secondary: '#059669',
    accent: '#14b8a6',
    glow: 'rgba(16, 185, 129, 0.4)',
    bgLight: '#ecfdf5',
    bgDark: '#022c22',
    cardLight: '#ffffff',
    cardDark: '#064e3b',
    textLight: '#064e3b',
    textDark: '#ecfdf5'
  },
  {
    id: 'electric_indigo',
    name: 'Electric Indigo & Neon Violet',
    description: 'Futuristic high-tech violet and vibrant royal indigo',
    primary: '#6366f1',
    secondary: '#8b5cf6',
    accent: '#06b6d4',
    glow: 'rgba(99, 102, 241, 0.4)',
    bgLight: '#eef2ff',
    bgDark: '#090d16',
    cardLight: '#ffffff',
    cardDark: '#1e1b4b',
    textLight: '#1e1b4b',
    textDark: '#eef2ff'
  },
  {
    id: 'crimson_titanium',
    name: 'Crimson Titanium & Ruby',
    description: 'Bold ruby crimson with metallic titanium and rose accents',
    primary: '#e11d48',
    secondary: '#be123c',
    accent: '#f43f5e',
    glow: 'rgba(225, 29, 72, 0.4)',
    bgLight: '#fff1f2',
    bgDark: '#19060b',
    cardLight: '#ffffff',
    cardDark: '#2d0c15',
    textLight: '#881337',
    textDark: '#fff1f2'
  },
  {
    id: 'oceanic_azure',
    name: 'Oceanic Azure & Sapphire',
    description: 'Calm deep sea sapphire with crystal azure and cyan accents',
    primary: '#0284c7',
    secondary: '#2563eb',
    accent: '#38bdf8',
    glow: 'rgba(2, 132, 199, 0.4)',
    bgLight: '#f0f9ff',
    bgDark: '#030712',
    cardLight: '#ffffff',
    cardDark: '#0f172a',
    textLight: '#0c4a6e',
    textDark: '#f0f9ff'
  },
  {
    id: 'obsidian_gold',
    name: 'Obsidian Luxe & Champagne',
    description: 'Sleek luxury black with champagne gold and metallic trim',
    primary: '#d97706',
    secondary: '#b45309',
    accent: '#fbbf24',
    glow: 'rgba(217, 119, 6, 0.35)',
    bgLight: '#fafaf9',
    bgDark: '#09090b',
    cardLight: '#ffffff',
    cardDark: '#18181b',
    textLight: '#1c1917',
    textDark: '#fafaf9'
  }
];

const THEME_PALETTE_STORAGE_KEY = 'vdt_active_theme_palette';

export const getSavedThemePalette = () => {
  if (typeof window === 'undefined') return PRESET_PALETTES[0];
  try {
    const saved = localStorage.getItem(THEME_PALETTE_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
  } catch (e) {
    console.error("Error reading theme palette:", e);
  }
  return PRESET_PALETTES[0];
};

export const applyThemePaletteToDOM = (palette) => {
  if (typeof document === 'undefined' || !palette) return;
  const root = document.documentElement;
  
  // Set CSS Custom Properties
  root.style.setProperty('--brand-orange', palette.primary);
  root.style.setProperty('--brand-golden', palette.secondary);
  root.style.setProperty('--brand-primary', palette.primary);
  root.style.setProperty('--brand-secondary', palette.secondary);
  root.style.setProperty('--brand-accent', palette.accent);
  root.style.setProperty('--brand-glow', palette.glow || 'rgba(245, 158, 11, 0.4)');
  root.style.setProperty('--brand-bg-light', palette.bgLight);
  root.style.setProperty('--brand-bg-dark', palette.bgDark);
  root.style.setProperty('--brand-card-light', palette.cardLight);
  root.style.setProperty('--brand-card-dark', palette.cardDark);

  window.dispatchEvent(new CustomEvent('vdt-theme-palette-applied', { detail: { palette } }));
};

export const saveThemePalette = (palette) => {
  if (typeof window === 'undefined' || !palette) return;
  try {
    localStorage.setItem(THEME_PALETTE_STORAGE_KEY, JSON.stringify(palette));
    applyThemePaletteToDOM(palette);
  } catch (e) {
    console.error("Error saving theme palette:", e);
  }
};
