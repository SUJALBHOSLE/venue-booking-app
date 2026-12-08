/* eslint-disable react-hooks/exhaustive-deps */
/* eslint-disable @next/next/no-img-element */
"use client";
import { useState, useRef, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { supabase } from '@/lib/supabaseClient';
import dynamic from 'next/dynamic';
import { 
  Mic, Zap, Video, CheckSquare, Square, User, Users, LayoutGrid, LogOut, 
  Utensils, Music, Monitor, Camera, Lightbulb, MapPin, CalendarClock, PenTool, 
  Calendar, Clock, ShieldCheck, CheckCircle2, XCircle, Download, Search, 
  Edit3, FileText, ChevronRight, Sparkles, Filter, Info, UserCheck, Award, ArrowRight, Building2,
  BarChart3, MessageSquare, Bot, Send, Plus, Trash2, Sliders, AlertTriangle, RefreshCw, Check, Upload,
  HelpCircle, ExternalLink, FileCheck, ClipboardList, Layers, Cpu, Wrench, Palette,
  Lock, ShieldAlert, KeyRound
} from 'lucide-react';
import moment from 'moment';
import { generateGatePass } from '@/utils/generatePDF';
import LoginButton from '@/components/LoginButton';
import ThemeToggle from '@/components/ThemeToggle';
import ThemeStudioModal from '@/components/ThemeStudioModal';
import ManualDownloadsModal from '@/components/ManualDownloadsModal';
import InteractiveCalendarWidget from '@/components/InteractiveCalendarWidget';
import StaffOnboardingModal from '@/components/StaffOnboardingModal';
import DepartmentTaskModal from '@/components/DepartmentTaskModal';
import { 
  getUserRolesRegistry, setUserRoleRights, removeUserRoleRights, resolveUserRole, 
  getAllUserProfiles, getUserProfile, adminUpdateUserProfile, performCompleteLogout,
  isMasterAdmin, canModifyRole, getDepartmentTasks, DEPARTMENTS, getUserDepartment,
  updateDepartmentTaskStatus, getNextGatePassNumber, ROLE_OPTIONS, normalizeAccessEmail,
  syncUserRolesFromSupabase
} from '@/lib/accessControl';
import {
  getFallbackAuthSession,
  fetchServerAuthSession,
  fetchAllowlistFromApi,
  addAllowlistEntriesApi,
  updateAllowlistEntryApi,
  toggleStrictAllowlistApi,
  removeAllowlistEntryApi,
  getLocalAllowlist,
  getLocalStrictAllowlist
} from '@/lib/authFallback';
import { getSavedThemePalette, applyThemePaletteToDOM } from '@/lib/themeManager';
import {
  normalizeBookingRecord,
  buildSupabaseBookingInsert,
  buildSupabaseBookingUpdate,
  sanitizeBookingForPublicCalendar,
  getUnifiedLocalBookings,
  saveUnifiedLocalBookings
} from '@/lib/bookingHelpers';

const SignatureCanvas = dynamic(() => import('react-signature-canvas'), { ssr: false });

const TIME_SLOTS = ["07:00 AM", "07:30 AM", "08:00 AM", "08:30 AM", "09:00 AM", "09:30 AM", "10:00 AM", "10:30 AM", "11:00 AM", "11:30 AM", "12:00 PM", "12:30 PM", "01:00 PM", "01:30 PM", "02:00 PM", "02:30 PM", "03:00 PM", "03:30 PM", "04:00 PM", "04:30 PM", "05:00 PM", "05:30 PM", "06:00 PM", "06:30 PM", "07:00 PM"];

const INSTITUTES = ["VDT", "VSIT", "VIT", "VPT", "VSB", "VCP", "VIIE"];

// Baseline Campus Venues Registry (dynamically merged with Supabase `venues` & Admin Venue Manager)
const INITIAL_VENUES_DATABASE = [
  { id: "v1", name: "Auditorium", capacity: 264, status: "Available", location: "Central Campus (Building A Ground Floor)", tech: ["Laser Projector", "Line Array Sound", "Stage Focus Lights", "LED Backdrop Wall", "Air Conditioned"] },
  { id: "v2", name: "M101", capacity: 102, status: "Available", location: "M Block 1st Floor", tech: ["HD Projector", "Smart Audio", "Whiteboard", "Air Conditioned"] },
  { id: "v3", name: "M413", capacity: 110, status: "Available", location: "M Block 4th Floor", tech: ["HD Projector", "Smart Audio", "Air Conditioned"] },
  { id: "v4", name: "M501", capacity: 95, status: "Available", location: "M Block 5th Floor", tech: ["Laser Projector", "Podium Mic", "Air Conditioned"] },
  { id: "v5", name: "B105", capacity: 77, status: "Available", location: "B Block 1st Floor", tech: ["HD Projector", "Whiteboard", "Air Conditioned"] },
  { id: "v6", name: "D305", capacity: 72, status: "Available", location: "D Block 3rd Floor", tech: ["HD Projector", "Mic System", "Air Conditioned"] },
  { id: "v7", name: "Y001", capacity: 63, status: "Available", location: "Y Block Ground Floor", tech: ["HD Projector", "Smart Audio", "Whiteboard"] },
  { id: "v8", name: "A302", capacity: 30, status: "Available", location: "A Block 3rd Floor", tech: ["HD Projector", "Smart Board", "Air Conditioned"] },
  { id: "v9", name: "Board Room (7th Floor)", capacity: 25, status: "Available", location: "Main Building 7th Floor", tech: ["Dual TV Displays", "Executive Conference Mic System", "Video Conferencing", "Air Conditioned"] },
  { id: "v10", name: "6th Floor Activity Area", capacity: 200, status: "Available", location: "Main Building 6th Floor", tech: ["PA System", "Mobile Projectors", "Flexible Stage Deck"] },
  { id: "v11", name: "Y Block Seminar Hall", capacity: 150, status: "Available", location: "Y Block 2nd Floor", tech: ["HD Projector", "Wireless Mics", "Stage Lights", "Air Conditioned"] },
  { id: "v12", name: "VP Seminar Hall", capacity: 180, status: "Available", location: "VP Building 1st Floor", tech: ["Laser Projector", "Dolby Audio", "Stage Lighting", "Air Conditioned"] },
  { id: "v13", name: "VIT Amphitheatre", capacity: 500, status: "Available", location: "Campus Central Amphitheatre", tech: ["Open Air Acoustic Setup", "High Power Focus Lights", "Mobile PA System"] },
  { id: "v14", name: "Playground 1", capacity: 1000, status: "Available", location: "Sports Complex Main Ground", tech: ["Full Sports Ground", "High Power Generator Hookups", "Flood Lights"] },
  { id: "v15", name: "Playground 2", capacity: 800, status: "Available", location: "Sports Complex Secondary Ground", tech: ["Secondary Sports Ground", "Flood Lights"] }
];

const REQUIREMENTS = [
  { id: 'sound', label: 'Sound System & Microphones', icon: <Mic size={14}/>, hasDetails: true, category: 'Audio' },
  { id: 'prayer', label: 'Play Prayer Song', icon: <Music size={14}/>, category: 'Audio' },
  { id: 'anthem', label: 'Play National Anthem', icon: <Music size={14}/>, category: 'Audio' },
  { id: 'audioRec', label: 'Audio Recording System', icon: <Mic size={14}/>, category: 'Audio' },
  { id: 'projector', label: 'HD Projector & Screen', icon: <Monitor size={14}/>, category: 'Visual' },
  { id: 'backdrop', label: 'Stage Backdrop / PPT Video Wall', icon: <Monitor size={14}/>, category: 'Visual' },
  { id: 'podium', label: 'Podium Setup & Branding', icon: <Monitor size={14}/>, category: 'Visual' },
  { id: 'videoRec', label: '4K Video Recording', icon: <Video size={14}/>, category: 'Media' },
  { id: 'liveStream', label: 'Live Streaming Setup', icon: <Video size={14}/>, category: 'Media' },
  { id: 'photography', label: 'Event Photography Coverage', icon: <Camera size={14}/>, category: 'Media' },
  { id: 'lamp', label: 'Inauguration Lamp', icon: <Zap size={14}/>, category: 'Stage' },
  { id: 'stage', label: 'Stage Design & VIP Chairs', icon: <LayoutGrid size={14}/>, hasDetails: true, category: 'Stage' },
  { id: 'lights', label: 'Special Stage Lighting / Focus Lights', icon: <Lightbulb size={14}/>, hasDetails: true, category: 'Stage' },
  { id: 'electrical', label: 'Additional Electrical 3-Phase Power', icon: <Zap size={14}/>, category: 'Electrical' },
  { id: 'standee', label: 'Display Standees & Direction Boards', icon: <LayoutGrid size={14}/>, category: 'Logistics' },
  { id: 'food', label: 'Catering & High Tea Arrangement', icon: <Utensils size={14}/>, hasDetails: true, category: 'Hospitality' }
];

const INITIAL_REQUIREMENTS_CATALOG = [
  {
    id: "cat-audio",
    title: "Audio & Sound Systems",
    color: "blue",
    description: "High-fidelity line array speakers, wireless lapel & handheld microphones, and digital audio mixers.",
    items: [
      "Wireless Handheld Mics (Up to 6)",
      "Collar & Headset Lapel Mics",
      "Podium Dedicated Gooseneck Mic",
      "Digital Audio Master Mixer",
      "Line-Array Surround Acoustic Speakers"
    ]
  },
  {
    id: "cat-visual",
    title: "Visual & Display Systems",
    color: "orange",
    description: "High-lumens laser projectors, LED backdrop screens, presentation clickers, and stage monitors.",
    items: [
      "1080p / 4K Laser Projectors",
      "Stage LED Backdrop Video Wall",
      "Wireless Presentation Clickers",
      "Stage Confidence Monitors",
      "HDMI / Wireless Cast Hookups"
    ]
  },
  {
    id: "cat-media",
    title: "Media & Live Streaming",
    color: "emerald",
    description: "Professional multi-cam video recording, YouTube / MS Teams live streaming, and official photography.",
    items: [
      "Multi-Cam 4K Video Setup",
      "Live Streaming to YouTube / MS Teams",
      "Official Event Photography",
      "Post-Event Edited Highlight Reel",
      "Studio Stage Focus Lighting"
    ]
  },
  {
    id: "cat-hospitality",
    title: "Catering & Protocol Setup",
    color: "amber",
    description: "Executive high-tea catering, VIP guest hospitality lounge, floral bouquets, and registration counters.",
    items: [
      "Inauguration Lamp & Stage Samai",
      "Faculty & VIP Dining Arrangement",
      "Registration Desk with Barcode Check-in",
      "Stage Memento & Certificate Tables",
      "Executive Drinking Water Stations"
    ]
  }
];

export default function RequisitionPortal() {
  const [activeTab, setActiveTab] = useState('landing-calendar'); // 'landing-calendar', 'book', 'requirements', 'analytics', 'chatbot', 'moderator', 'admin', 'my-bookings'
  const [userRole, setUserRole] = useState('faculty'); // 'faculty', 'moderator', 'admin'
  const [userRolesRegistry, setUserRolesRegistry] = useState(getUserRolesRegistry());
  const [userProfiles, setUserProfiles] = useState(getAllUserProfiles());
  const [adminEditingProfileModal, setAdminEditingProfileModal] = useState(null);
  const [newUserEmailInput, setNewUserEmailInput] = useState('');
  const [newUserNameInput, setNewUserNameInput] = useState('');
  const [newUserRoleInput, setNewUserRoleInput] = useState('moderator');

  // V-Office Authorized Allowlist & Post-Quantum Encryption Status State
  const [allowlistEntries, setAllowlistEntries] = useState([]);
  const [strictAllowlist, setStrictAllowlist] = useState(true);
  const [allowlistEmailInput, setAllowlistEmailInput] = useState('');
  const [allowlistNameInput, setAllowlistNameInput] = useState('');
  const [allowlistRoleInput, setAllowlistRoleInput] = useState('faculty');
  const [allowlistDeptInput, setAllowlistDeptInput] = useState('IT / CS');
  const [allowlistBulkInput, setAllowlistBulkInput] = useState('');
  const [allowlistBusy, setAllowlistBusy] = useState(false);
  const [allowlistFeedback, setAllowlistFeedback] = useState('');
  const [quantumStatus, setQuantumStatus] = useState(null);
  const [myBookingsShowAll, setMyBookingsShowAll] = useState(false);

  const [bookings, setBookings] = useState([]);
  const [venues, setVenues] = useState(INITIAL_VENUES_DATABASE);
  const [selectedVenues, setSelectedVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userSessionId, setUserSessionId] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [selectedEventModal, setSelectedEventModal] = useState(null);
  const [editingBooking, setEditingBooking] = useState(null);

  // Requirement Modification by Moderator/Admin State
  const [modRequirementModalOpen, setModRequirementModalOpen] = useState(false);
  const [targetBookingForReqEdit, setTargetBookingForReqEdit] = useState(null);
  const [modEditedRequirements, setModEditedRequirements] = useState({});
  const [modRequirementReason, setModRequirementReason] = useState('');

  // Filter States for Faculty History
  const [historyStatusFilter, setHistoryStatusFilter] = useState('ALL'); // 'ALL', 'pending', 'approved', 'rejected'
  
  // Rejection Reason Modal State
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [targetBookingToReject, setTargetBookingToReject] = useState(null);
  const [rejectionReasonInput, setRejectionReasonInput] = useState('');
  const [selectedPresetReason, setSelectedPresetReason] = useState('Schedule Conflict / Venue Pre-booked');

  // Filter States for Calendar
  const [calendarSearch, setCalendarSearch] = useState('');
  const [calendarInstituteFilter, setCalendarInstituteFilter] = useState('ALL');
  
  // Admin Venue Manager State
  const [adminSelectedVenueId, setAdminSelectedVenueId] = useState('v1');
  const [adminCapacityInput, setAdminCapacityInput] = useState(264);
  const [adminStatusInput, setAdminStatusInput] = useState("Available");
  const [adminLocationInput, setAdminLocationInput] = useState("Central Campus");
  const [adminImageUrlInput, setAdminImageUrlInput] = useState("");
  const [adminNewTechInput, setAdminNewTechInput] = useState('');

  // Admin New Venue Form States
  const [adminNewVenueName, setAdminNewVenueName] = useState('');
  const [adminNewVenueCapacity, setAdminNewVenueCapacity] = useState(60);
  const [adminNewVenueLocation, setAdminNewVenueLocation] = useState('');
  const [adminNewVenueImageUrl, setAdminNewVenueImageUrl] = useState('');
  const [adminNewVenueTechString, setAdminNewVenueTechString] = useState('HD Projector, Smart Audio, Air Conditioned');

  // Admin Tab & Requirements Catalog Manager State
  const [requirementsCatalog, setRequirementsCatalog] = useState(INITIAL_REQUIREMENTS_CATALOG);
  const [adminSelectedCatId, setAdminSelectedCatId] = useState('cat-audio');
  const [adminCatTitleInput, setAdminCatTitleInput] = useState('');
  const [adminCatDescInput, setAdminCatDescInput] = useState('');
  const [adminNewCatItemInput, setAdminNewCatItemInput] = useState('');

  // Theme State
  const [theme, setTheme] = useState('dark');

  // Help Guide Modal State
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Stage Layout Design & Event Flow Document States
  const [stageDesignDocBase64, setStageDesignDocBase64] = useState('');
  const [stageDesignDocName, setStageDesignDocName] = useState('');
  const [eventFlowDocBase64, setEventFlowDocBase64] = useState('');
  const [eventFlowDocName, setEventFlowDocName] = useState('');

  // Media Department vs Own Media Team & Media Lab Gate Pass States
  const [isOwnMediaTeam, setIsOwnMediaTeam] = useState(false);
  const [ownMediaTeamDetails, setOwnMediaTeamDetails] = useState('');
  const [mediaLabGatePassBase64, setMediaLabGatePassBase64] = useState('');
  const [mediaLabGatePassName, setMediaLabGatePassName] = useState('');

  // Classroom / Lab Details, Budget Doc, and Event Flex Banner States
  const [classroomLabDetails, setClassroomLabDetails] = useState('');
  const [budgetDocBase64, setBudgetDocBase64] = useState('');
  const [budgetDocName, setBudgetDocName] = useState('');
  const [eventFlexBase64, setEventFlexBase64] = useState('');
  const [eventFlexName, setEventFlexName] = useState('');

  // Clearance Authority Filter States
  const [clearanceSearch, setClearanceSearch] = useState('');
  const [clearanceInstituteFilter, setClearanceInstituteFilter] = useState('ALL');
  const [clearanceStatusFilter, setClearanceStatusFilter] = useState('ALL');

  // AI Chatbot State
  const [chatMessages, setChatMessages] = useState([
    { sender: 'bot', text: '👋 Hi there! I am your Vidyalankar Campus Assistant.\n\nI can help you book venues, find halls matching your guest count, check AV & projector tech, and guide you through the approval process.\n\nHow can I help you today?' }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(false);

  // Staff Department Onboarding & Department Task Modal States
  const [staffOnboardingOpen, setStaffOnboardingOpen] = useState(false);
  const [deptTaskModalOpen, setDeptTaskModalOpen] = useState(false);
  const [deptTaskModalMode, setDeptTaskModalMode] = useState('assign');
  const [selectedBookingForTask, setSelectedBookingForTask] = useState(null);
  const [selectedTaskForReview, setSelectedTaskForReview] = useState(null);
  const [departmentTasks, setDepartmentTasks] = useState([]);
  const [themeStudioOpen, setThemeStudioOpen] = useState(false);
  const [manualsModalOpen, setManualsModalOpen] = useState(false);

  // Signature Canvas & Input Refs
  const facultySigCanvas = useRef(null);
  const moderatorSigCanvas = useRef(null);
  const adminSigCanvas = useRef(null);
  const classroomLabInputRef = useRef(null);

  const { register, handleSubmit, watch, setValue, reset } = useForm({
    defaultValues: { durationType: 'single', institute: 'VSIT', coordinatorName: '' }
  });

  const durationType = watch("durationType");
  const isExternal = watch("isExternal");

  useEffect(() => {
    applyThemePaletteToDOM(getSavedThemePalette());
    setDepartmentTasks(getDepartmentTasks());
    setUserRolesRegistry(getUserRolesRegistry());
    setUserProfiles(getAllUserProfiles());

    const handleTasksUpdate = () => {
      setDepartmentTasks(getDepartmentTasks());
    };
    window.addEventListener('vdt-tasks-updated', handleTasksUpdate);

    const handleRolesUpdate = () => {
      const reg = getUserRolesRegistry();
      setUserRolesRegistry(reg);
      const email = (window.sessionStorage?.getItem('userEmail') || window.localStorage?.getItem('userEmail') || '').trim().toLowerCase();
      if (email) {
        const updatedRole = resolveUserRole(email);
        setUserRole(updatedRole);
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('userRole', updatedRole);
          window.localStorage.setItem('userRole', updatedRole);
        }
      }
    };
    window.addEventListener('vdt-roles-updated', handleRolesUpdate);

    const handleProfilesUpdate = () => {
      setUserProfiles(getAllUserProfiles());
    };
    window.addEventListener('vdt-profiles-updated', handleProfilesUpdate);

    const syncUserAuthSession = async () => {
      let email = '';
      let displayName = '';
      const localSess = getFallbackAuthSession();
      if (localSess?.email) {
        email = localSess.email.trim().toLowerCase();
        displayName = localSess.name || '';
      } else if (typeof window !== 'undefined') {
        email = (window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail') || '').trim().toLowerCase();
      }
      if (!email) {
        const srvUser = await fetchServerAuthSession();
        if (srvUser?.email) {
          email = srvUser.email.trim().toLowerCase();
          displayName = srvUser.fullName || '';
        }
      }

      if (email) {
        const role = resolveUserRole(email);
        setUserEmail(email);
        setUserSessionId(email);
        setUserRole(role);
        if (typeof window !== 'undefined') {
          window.sessionStorage.setItem('userEmail', email);
          window.sessionStorage.setItem('userRole', role);
          window.localStorage.setItem('userEmail', email);
          window.localStorage.setItem('userRole', role);
        }

        const profiles = getAllUserProfiles();
        setUserProfiles(profiles);
        const myProfile = profiles[email] || getUserProfile(email);
        if (myProfile) {
          if (myProfile.name) setValue('coordinatorName', myProfile.name);
          if (myProfile.institute) setValue('institute', myProfile.institute);
        } else if (displayName) {
          setValue('coordinatorName', displayName);
        }

        // Trigger staff department onboarding for backend staff on first sign-in
        const userDept = getUserDepartment(email);
        const isStaff = role !== 'faculty';
        if (isStaff && !userDept && !myProfile?.isStaffOnboarded) {
          setStaffOnboardingOpen(true);
        }
      } else {
        setUserEmail('');
        setUserSessionId('');
        setUserRole('faculty');
      }
    };

    syncUserAuthSession();
    syncUserRolesFromSupabase();

    const handleCustomAuth = (e) => {
      if (e.detail?.userEmail) {
        const email = e.detail.userEmail.trim().toLowerCase();
        const role = resolveUserRole(email);
        setUserEmail(email);
        setUserSessionId(email);
        setUserRole(role);
      }
    };
    window.addEventListener('vdt-auth-change', handleCustomAuth);

    fetchBookingsFromDatabase();
    fetchVenuesFromDatabase();

    // Load custom persisted venues from localStorage
    try {
      const savedVenues = localStorage.getItem('vdt_venues_db');
      if (savedVenues) {
        const parsed = JSON.parse(savedVenues);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setVenues(parsed);
        }
      }
    } catch(e) {}

    // Load custom persisted requirements catalog
    try {
      const savedCatalog = localStorage.getItem('vdt_requirements_catalog');
      if (savedCatalog) {
        const parsedCat = JSON.parse(savedCatalog);
        if (Array.isArray(parsedCat) && parsedCat.length > 0) {
          setRequirementsCatalog(parsedCat);
        }
      }
    } catch(e) {}

    const savedTheme = localStorage.getItem('theme') || 'dark';
    setTheme(savedTheme);
    if (typeof document !== 'undefined') {
      if (savedTheme === 'light') {
        document.documentElement.classList.add('light-mode');
        document.documentElement.classList.remove('dark-mode');
      } else {
        document.documentElement.classList.add('dark-mode');
        document.documentElement.classList.remove('light-mode');
      }
    }

    // Cross-tab and local storage real-time synchronization
    const handleStorageChange = (e) => {
      if (e.key === 'vdt_user_roles_registry') handleRolesUpdate();
      if (e.key === 'vdt_user_profiles_registry') handleProfilesUpdate();
      if (e.key === 'vdt_dept_tasks_registry') setDepartmentTasks(getDepartmentTasks());
      if (e.key === 'vdt_active_theme_palette') applyThemePaletteToDOM(getSavedThemePalette());
      if (e.key === 'vdt_bookings_db' && e.newValue) {
        try {
          const updated = JSON.parse(e.newValue);
          if (Array.isArray(updated)) setBookings(updated);
        } catch(err) {}
      }
    };
    window.addEventListener('storage', handleStorageChange);

    const handleLocalSync = () => {
      try {
        const stored = localStorage.getItem('vdt_bookings_db');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setBookings(parsed);
        }
      } catch(err) {}
    };
    window.addEventListener('vdt-booking-sync', handleLocalSync);

    return () => {
      window.removeEventListener('vdt-auth-change', handleCustomAuth);
      window.removeEventListener('vdt-tasks-updated', handleTasksUpdate);
      window.removeEventListener('vdt-roles-updated', handleRolesUpdate);
      window.removeEventListener('vdt-profiles-updated', handleProfilesUpdate);
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('vdt-booking-sync', handleLocalSync);
    };
  }, []);

  const saveBookingsList = (updated) => {
    const normalized = (Array.isArray(updated) ? updated : []).map(normalizeBookingRecord);
    setBookings(normalized);
    saveUnifiedLocalBookings(normalized);
  };

  const saveVenues = (newVenuesList) => {
    setVenues(newVenuesList);
    try {
      localStorage.setItem('vdt_venues_db', JSON.stringify(newVenuesList));
    } catch (e) {
      console.error("Error saving venues:", e);
    }
  };

  const saveRequirementsCatalog = (updatedCat) => {
    setRequirementsCatalog(updatedCat);
    try {
      localStorage.setItem('vdt_requirements_catalog', JSON.stringify(updatedCat));
    } catch(e) {
      console.error("Error saving requirements catalog:", e);
    }
  };

  // Direct venue image file uploader handler for existing venues
  const handleAdminVenueImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return alert("⚠️ Image exceeds 15MB limit.");
    const reader = new FileReader();
    reader.onload = (event) => {
      const base64 = event.target.result;
      setAdminImageUrlInput(base64);
      const updated = venues.map(v => v.id === adminSelectedVenueId ? { ...v, imageUrl: base64 } : v);
      saveVenues(updated);
      alert("✅ New venue image uploaded and applied across all portal cards!");
    };
    reader.readAsDataURL(file);
  };

  // Direct venue image file uploader handler for new venue creation
  const handleAdminNewVenueImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) return alert("⚠️ Image exceeds 15MB limit.");
    const reader = new FileReader();
    reader.onload = (event) => {
      setAdminNewVenueImageUrl(event.target.result);
    };
    reader.readAsDataURL(file);
  };

  // Stage Layout & Seating Design File Upload Handler
  const handleStageDesignUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return alert("Stage Design file exceeds 20MB limit.");
    setStageDesignDocName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => setStageDesignDocBase64(event.target.result);
    reader.readAsDataURL(file);
  };

  // Event Flow & Agenda Schedule File Upload Handler
  const handleEventFlowUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return alert("Event Flow file exceeds 20MB limit.");
    setEventFlowDocName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => setEventFlowDocBase64(event.target.result);
    reader.readAsDataURL(file);
  };

  // Media Lab Gate Pass PDF File Upload Handler
  const handleMediaLabGatePassUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) return alert("Media Lab Gate Pass file exceeds 20MB limit.");
    setMediaLabGatePassName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => setMediaLabGatePassBase64(event.target.result);
    reader.readAsDataURL(file);
  };

  const fetchVenuesFromDatabase = async () => {
    let localVenues = [];
    try {
      const saved = localStorage.getItem('vdt_venues_db');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) localVenues = parsed;
      }
    } catch {}

    const baseList = localVenues.length > 0 ? localVenues : INITIAL_VENUES_DATABASE;
    try {
      const { data, error } = await supabase.from('venues').select('*').order('id', { ascending: true });
      if (!error && Array.isArray(data) && data.length > 0) {
        const mergedMap = new Map();
        baseList.forEach(v => mergedMap.set(v.name.trim().toLowerCase(), v));
        data.forEach(row => {
          const key = (row.name || '').trim().toLowerCase();
          if (!key) return;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, {
              id: `sb-${row.id}`,
              dbId: row.id,
              name: row.name,
              capacity: row.capacity || 100,
              status: row.status || 'Available',
              location: row.location || 'Campus Premises',
              tech: Array.isArray(row.tech) ? row.tech : ['Projector', 'Audio System'],
              imageUrl: row.image_url || ''
            });
          } else {
            const existing = mergedMap.get(key);
            mergedMap.set(key, { ...existing, dbId: row.id });
          }
        });
        const merged = Array.from(mergedMap.values());
        setVenues(merged);
        saveVenues(merged);
        return;
      }
    } catch {}
    setVenues(baseList);
  };

  const fetchBookingsFromDatabase = async () => {
    setLoading(true);
    const localSaved = getUnifiedLocalBookings();

    try {
      const apiRes = await fetch('/api/bookings?scope=all', { method: 'GET', credentials: 'include' });
      const apiPayload = await apiRes.json().catch(() => ({}));
      const remoteRows = apiRes.ok && Array.isArray(apiPayload.bookings) ? apiPayload.bookings : [];

      if (remoteRows.length > 0) {
        const combinedMap = new Map();
        localSaved.forEach((b) => combinedMap.set(String(b.id), normalizeBookingRecord(b)));
        remoteRows.forEach((rawRow) => {
          const b = normalizeBookingRecord(rawRow);
          const localIdKey = b.items?._meta?.local_id ? String(b.items._meta.local_id) : null;
          if (localIdKey && combinedMap.has(localIdKey)) {
            combinedMap.delete(localIdKey);
          }
          combinedMap.set(String(b.id), b);
        });
        const merged = Array.from(combinedMap.values()).sort(
          (a, b) => new Date(b.created_at || b.start_time) - new Date(a.created_at || a.start_time)
        );
        setBookings(merged);
        saveUnifiedLocalBookings(merged);
      } else {
        // Direct read fallback (always sanitize non-owner records on client if unauthenticated/faculty)
        const { data, error } = await supabase.from('bookings').select('*').order('created_at', { ascending: false });
        if (!error && Array.isArray(data) && data.length > 0) {
          const currentEmail = (typeof window !== 'undefined' ? (window.sessionStorage.getItem('userEmail') || window.localStorage.getItem('userEmail') || '') : '').trim().toLowerCase();
          const currentRole = (typeof window !== 'undefined' ? (window.sessionStorage.getItem('userRole') || window.localStorage.getItem('userRole') || 'faculty') : 'faculty').toLowerCase();
          const combinedMap = new Map();
          localSaved.forEach((b) => combinedMap.set(String(b.id), normalizeBookingRecord(b)));
          data.forEach((rawRow) => {
            const safeRow = sanitizeBookingForPublicCalendar(rawRow, currentEmail, currentRole);
            const localIdKey = rawRow.items?._meta?.local_id ? String(rawRow.items._meta.local_id) : null;
            if (localIdKey && combinedMap.has(localIdKey)) {
              combinedMap.delete(localIdKey);
            }
            combinedMap.set(String(safeRow.id), safeRow);
          });
          const merged = Array.from(combinedMap.values()).sort(
            (a, b) => new Date(b.created_at || b.start_time) - new Date(a.created_at || a.start_time)
          );
          setBookings(merged);
          saveUnifiedLocalBookings(merged);
        } else {
          setBookings(localSaved);
        }
      }
    } catch (err) {
      console.warn('Using local bookings storage fallback:', err);
      setBookings(localSaved);
    }

    // Load PQC health & V-Office allowlist metadata in background
    try {
      setAllowlistEntries(getLocalAllowlist());
      setStrictAllowlist(getLocalStrictAllowlist());
      const [pqcRes, allowRes] = await Promise.all([
        fetch('/api/security/quantum-status').then((r) => r.json()).catch(() => null),
        fetchAllowlistFromApi().catch(() => null)
      ]);
      if (pqcRes) setQuantumStatus(pqcRes);
      if (allowRes && Array.isArray(allowRes.entries)) {
        setAllowlistEntries(allowRes.entries);
        setStrictAllowlist(allowRes.strictAllowlist);
      }
    } catch {}

    setLoading(false);
  };

  // --- DOUBLE BOOKING & CONFLICT DETECTION HELPER ---
  const getConflictBooking = (venueName, reqDate, reqStartTime, reqEndTime, currentBookingId = null) => {
    if (!venueName || !reqDate || !reqStartTime || !reqEndTime) return null;

    const reqStart = moment(`${reqDate} ${reqStartTime}`, "YYYY-MM-DD hh:mm A");
    const reqEnd = moment(`${reqDate} ${reqEndTime}`, "YYYY-MM-DD hh:mm A");

    if (!reqStart.isValid() || !reqEnd.isValid()) return null;

    const targetLower = venueName.trim().toLowerCase();

    return bookings.find(b => {
      if (b.status === 'rejected') return false;
      if (currentBookingId && b.id === currentBookingId) return false;

      const bookedVenues = [
        ...(b.venue || '').split(','),
        ...(b.classroom_lab_details ? b.classroom_lab_details.split(',') : [])
      ].map(v => v.trim().toLowerCase()).filter(Boolean);

      if (!bookedVenues.includes(targetLower)) return false;

      const bStart = moment(b.start_time);
      const bEnd = moment(b.end_time);
      
      if (!bStart.isValid() || !bEnd.isValid()) return false;
      return reqStart.isBefore(bEnd) && reqEnd.isAfter(bStart);
    });
  };

  const toggleVenue = (venueName) => {
    setSelectedVenues(prev => prev.includes(venueName) ? prev.filter(v => v !== venueName) : [...prev, venueName]);
  };

  const getYouTubeThumbnail = (url) => {
    if (!url) return '/logo.png';
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = url.match(regExp);
    if (match && match[2] && match[2].length === 11) {
      return `https://img.youtube.com/vi/${match[2]}/hqdefault.jpg`;
    }
    return '/logo.png';
  };

  const formatIST = (dateString, format = 'DD MMM YYYY, hh:mm A') => {
    if (!dateString) return 'N/A';
    return moment(dateString).utcOffset('+05:30').format(format);
  };

  const handleLogout = async () => {
    await performCompleteLogout();
  };

  // --- ACCESS CONTROL: ADMIN ROLE MANAGEMENT HANDLERS ---
  const handleAddUserRole = (e) => {
    e.preventDefault();
    const cleanEmail = normalizeAccessEmail(newUserEmailInput);
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return alert("⚠️ Please enter a valid Username or Institute email address (e.g. rohit.sharma or rohit.sharma@vsit.edu.in).");
    }
    if (newUserRoleInput === 'admin' && !isMasterAdmin(userEmail)) {
      return alert("⚠️ Master Admin privileges required to assign Administrator role rights.");
    }
    const updated = setUserRoleRights(cleanEmail, newUserRoleInput, newUserNameInput.trim());
    setUserRolesRegistry(updated);
    setNewUserEmailInput('');
    setNewUserNameInput('');
    alert(`✅ Successfully assigned ${newUserRoleInput.toUpperCase()} rights to ${cleanEmail}!`);
  };

  const handleUpdateRole = (email, newRole) => {
    if (!canModifyRole(userEmail, email)) {
      return alert("⚠️ Master Admin privileges required to modify this user's administrative rights.");
    }
    if (newRole === 'admin' && !isMasterAdmin(userEmail)) {
      return alert("⚠️ Master Admin privileges required to promote users to Administrator.");
    }
    const updated = setUserRoleRights(email, newRole);
    setUserRolesRegistry(updated);
    if (userEmail && userEmail.toLowerCase() === email.toLowerCase()) {
      setUserRole(newRole);
      localStorage.setItem('userRole', newRole);
    }
    alert(`✅ Updated access rights for ${email} to ${newRole.toUpperCase()}.`);
  };

  const handleRemoveRole = (email) => {
    if (!canModifyRole(userEmail, email)) {
      return alert("⚠️ Master Admin privileges required to revoke administrative rights.");
    }
    if (confirm(`Are you sure you want to revoke custom rights for ${email}? (They will default to Faculty role)`)) {
      const updated = removeUserRoleRights(email);
      setUserRolesRegistry(updated);
      alert(`Role rights revoked for ${email}.`);
    }
  };

  const handleAdminUpdateProfileSubmit = (e) => {
    e.preventDefault();
    if (!adminEditingProfileModal) return;
    const updated = adminUpdateUserProfile(adminEditingProfileModal.email, adminEditingProfileModal);
    setUserProfiles(updated);
    if (adminEditingProfileModal.role) {
      const updatedRoles = setUserRoleRights(adminEditingProfileModal.email, adminEditingProfileModal.role, adminEditingProfileModal.name);
      setUserRolesRegistry(updatedRoles);
    }
    alert(`✅ Successfully updated profile record for ${adminEditingProfileModal.email}!`);
    setAdminEditingProfileModal(null);
  };

  // --- NATURAL HUMAN-LIKE STEP-BY-STEP AI CHATBOT LOGIC (WITH TYPO TOLERANCE & LIVE CONTEXT) ---
  const handleSendChatMessage = (textToSend = chatInput) => {
    const query = (textToSend || '').trim();
    if (!query) return;

    const newMessages = [...chatMessages, { sender: 'user', text: query }];
    setChatMessages(newMessages);
    setChatInput('');

    setTimeout(() => {
      let reply = "";
      const raw = query.toLowerCase();
      // Remove symbols for resilient token matching
      const clean = raw.replace(/[^a-z0-9\s]/g, ' ');

      // Extract numbers in query for capacity checks
      const numberMatch = clean.match(/(\d+)/);
      const requestedCapacity = numberMatch ? parseInt(numberMatch[0]) : null;

      // Smart Fuzzy Matcher for Campus Venues
      const findFuzzyVenue = () => {
        if (/audi|audt|oditor|auditorim|audtoriu|auditorium/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('auditorium'));
        if (/y001|y01|y1|y\s*001/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('y001'));
        if (/a302|a32|a\s*302/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('a302'));
        if (/b105|b15|b\s*105/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('b105'));
        if (/d305|d35|d\s*305/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('d305'));
        if (/m101|m11|m\s*101/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('m101'));
        if (/m413|m431|m\s*413/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('m413'));
        if (/m501|m51|m\s*501/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('m501'));
        if (/board\s*room|boardroom/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('board room'));
        if (/6th\s*floor|activity\s*area/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('6th floor'));
        if (/amphi|amphitheatre|amphitheater/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('amphitheatre'));
        if (/playground|play\s*ground|sports\s*ground/.test(clean)) return venues.find(v => v.name.toLowerCase().includes('playground'));
        
        return venues.find(v => clean.includes(v.name.toLowerCase().replace(/[^a-z0-9]/g, '')));
      };

      const matchedVenue = findFuzzyVenue();

      // 1. Step-by-step guidance on how to book
      if (/how\s*to\s*book|guide|step|book\s*venue|how\s*do\s*i|booking\s*process|procidure|procedur|bookin/.test(clean)) {
        reply = `Hi there! I'd be glad to guide you through booking a venue on the portal:

1️⃣ **Step 1 — Go to the "Book Venue" Tab**: Click the Book Venue button in the top navigation bar.
2️⃣ **Step 2 — Enter Event Information**: Choose your institute (VSIT, VIT, VDT), activity title, date, and start/end time.
3️⃣ **Step 3 — Pick Your Desired Space**: Select from our campus venues (Auditorium, M101, M413, M501, B105, D305, Y001, A302). *Venues below your requested attendee count are automatically disabled to prevent overcrowding.*
4️⃣ **Step 4 — Add Logistics & Tech**: In the Requirements checklist, pick items like wireless mics, laser projector, podium, stage lamp, or catering. If you are broadcasting live, tick "Live Streaming Setup" and enter your YouTube broadcast link!
5️⃣ **Step 5 — Upload Budget & Flex**: Attach your financial budget document or event flex banner poster.
6️⃣ **Step 6 — Sign & Submit**: Draw your faculty signature and submit!

Your department moderator reviews the requisition first, then forwards it to the Admin for final stamping. You can track everything live in "My Requisitions"!`;
      }
      // 2. Real-time Live Schedule / Booking Conflict Check for Venue
      else if (matchedVenue && (/is\s*it\s*free|avail|avial|empty|book|schedul|occup|whos\s*using|status/.test(clean))) {
        const approvedBookingsForVenue = bookings.filter(b => b.status === 'approved' && b.venue?.toLowerCase().includes(matchedVenue.name.toLowerCase()));
        if (approvedBookingsForVenue.length > 0) {
          const eventsList = approvedBookingsForVenue.slice(0, 3).map(b => `• **${b.event_name}** by ${b.coordinator} on ${moment(b.start_time).format('D MMM, h:mm A')} - ${moment(b.end_time).format('h:mm A')}`).join('\n');
          reply = `Here is the current verified schedule for **${matchedVenue.name}** (${matchedVenue.capacity} seats):\n\n${eventsList}\n\nAll other time slots are currently open and available for booking!`;
        } else {
          reply = `Great news! **${matchedVenue.name}** (Capacity: **${matchedVenue.capacity} seats**) currently has no conflicting approved bookings and is **Available** for requisition.`;
        }
      }
      // 3. Capacity + Specific Venue Query (e.g. "Can 80 people fit in B105?")
      else if (matchedVenue && requestedCapacity !== null) {
        if (requestedCapacity <= matchedVenue.capacity) {
          reply = `Yes, definitely! **${matchedVenue.name}** has a verified seating capacity of **${matchedVenue.capacity} seats**, which is plenty of room for your group of **${requestedCapacity} people**.\n\n📍 **Location:** ${matchedVenue.location || 'Campus Building'}\n🛠️ **Tech Installed:** ${matchedVenue.tech.join(', ')}.\n\nWould you like to book it now? Head over to the "Book Venue" tab!`;
        } else {
          const suitableVenues = venues.filter(v => v.capacity >= requestedCapacity).sort((a,b) => a.capacity - b.capacity);
          const suitableList = suitableVenues.slice(0, 3).map(v => `• **${v.name}** (${v.capacity} seats) — ${v.location || 'Campus'}`).join('\n');
          reply = `Just a quick note — **${matchedVenue.name}** has a capacity of **${matchedVenue.capacity} seats**, which is slightly below your expected **${requestedCapacity} attendees**.\n\nFor **${requestedCapacity}+ guests**, I recommend:\n${suitableList || '• **Auditorium** (264 seats)\n• **VIT Amphitheatre** (500 seats)'}\n\nOur booking form automatically filters venues to protect against overcrowding!`;
        }
      }
      // 4. General Capacity search (e.g. "Which halls seat 100 people?", "capaciti 70")
      else if (requestedCapacity !== null && (/seat|capacit|capasit|peopl|person|student|hall|fit|hold|room/.test(clean))) {
        const fittingVenues = venues.filter(v => v.capacity >= requestedCapacity).sort((a,b) => a.capacity - b.capacity);
        if (fittingVenues.length > 0) {
          const options = fittingVenues.slice(0, 5).map(v => `• **${v.name}** (${v.capacity} seats) — ${v.tech.slice(0, 2).join(', ')}`).join('\n');
          reply = `Here are the best campus venues that comfortably fit **${requestedCapacity} or more people**:\n\n${options}\n\nYou can select any of these directly in the "Book Venue" tab.`;
        } else {
          reply = `For massive gatherings of **${requestedCapacity}+ guests**, we recommend our large open venues:\n\n• **Playground 1**: 1,000 capacity\n• **Playground 2**: 800 capacity\n• **VIT Amphitheatre**: 500 capacity\n• **Auditorium**: 264 capacity`;
        }
      }
      // 5. Specific Venue Info / Tech
      else if (matchedVenue) {
        reply = `**${matchedVenue.name}** Details:\n\n• **Seating Capacity:** ${matchedVenue.capacity} seats\n• **Status:** ${matchedVenue.status}\n• **Location:** ${matchedVenue.location || 'Campus Building'}\n• **Installed AV Tech:** ${matchedVenue.tech.join(', ')}\n\nWould you like to book this venue? Head to the "Book Venue" tab to reserve it!`;
      }
      // 6. Tech & AV Equipment questions
      else if (/ac|air\s*condition|laser|sound|mic|projector|stream|youtube|broadcas|flex|poster/.test(clean)) {
        reply = `Our auditoriums, seminar halls, and computer labs are equipped with high-definition laser projectors, line-array audio, wireless microphones, and air conditioning.\n\n• **Live Streaming:** Tick "Live Streaming Setup" on the booking form to link your scheduled YouTube stream.\n• **Event Flex:** You can upload your event banner poster in the booking form to showcase it on the public calendar!`;
      }
      // 7. Approval & Gate Pass questions
      else if (/approval|aprove|gate\s*pass|pdf|modrator|admin|seal|stamp/.test(clean)) {
        reply = `Here is how the approval & gate pass workflow operates:\n\n1. **Faculty Submission**: Coordinator submits booking with digital signature & budget doc.\n2. **Department Moderator**: Moderator verifies technical logistics, reviews requirements, signs, and forwards to Admin.\n3. **Admin Final Stamping**: Admin applies official date seal, transitioning status to Approved.\n4. **Gate Pass Download**: Instant stamped PDF Gate Pass with QR verification is available in "My Requisitions"!`;
      }
      // 8. Generic friendly fallback
      else {
        reply = `Hello! I am your Vidyalankar Campus Assistant. I'm here to help you find the right venue, check live seating capacities, check booking availability, and guide you through requisition submissions.\n\n**Common questions you can ask:**\n• *"Can 90 people fit in M501?"*\n• *"Which halls have seating for 100+ students?"*\n• *"Is the Auditorium booked tomorrow?"*\n• *"How does the moderator approval and gate pass work?"*\n\nHow can I help you today?`;
      }

      setChatMessages(prev => [...prev, { sender: 'bot', text: reply }]);
    }, 180);
  };

  // --- ADMIN VENUE & LOCATION MANAGER HANDLERS ---
  const handleUpdateAdminVenue = () => {
    const venueToUpdate = venues.find(v => v.id === adminSelectedVenueId);
    if (!venueToUpdate) return;

    const updated = venues.map(v => v.id === adminSelectedVenueId ? {
      ...v,
      capacity: parseInt(adminCapacityInput) || v.capacity,
      status: adminStatusInput,
      location: adminLocationInput || v.location,
      imageUrl: adminImageUrlInput || v.imageUrl
    } : v);

    saveVenues(updated);
    alert(`✅ Successfully updated ${venueToUpdate.name}! New Seating Capacity: ${adminCapacityInput} seats | Status: ${adminStatusInput}.`);
  };

  const handleCreateNewVenue = async (e) => {
    e.preventDefault();
    if (!adminNewVenueName.trim()) return alert("Please enter venue name or room/lab number.");
    
    const newId = `v-${Date.now()}`;
    const newVenue = {
      id: newId,
      name: adminNewVenueName.trim(),
      capacity: parseInt(adminNewVenueCapacity) || 60,
      location: adminNewVenueLocation.trim() || "Campus Building",
      status: "Available",
      imageUrl: adminNewVenueImageUrl.trim() || "",
      tech: adminNewVenueTechString.split(',').map(t => t.trim()).filter(Boolean)
    };
    
    const updated = [newVenue, ...venues];
    saveVenues(updated);
    try {
      await supabase.from('venues').insert({ name: newVenue.name });
    } catch {}
    setAdminNewVenueName('');
    setAdminNewVenueLocation('');
    setAdminNewVenueImageUrl('');
    alert(`✅ Successfully added new venue: ${newVenue.name} (${newVenue.capacity} seats)!`);
  };

  const handleDeleteVenue = async (venueId, venueName) => {
    if (confirm(`Are you sure you want to remove "${venueName}" from the campus venue registry?`)) {
      const updated = venues.filter(v => v.id !== venueId);
      saveVenues(updated);
      try {
        await supabase.from('venues').delete().eq('name', venueName);
      } catch {}
      alert(`🗑️ Removed ${venueName} from registry.`);
    }
  };

  const handleArchiveExpiredBookings = () => {
    if (confirm("Are you sure you want to archive expired past bookings? Active and upcoming requisitions will be preserved.")) {
      const cleaned = bookings.filter(b => moment(b.end_time || b.start_time).isAfter(moment().subtract(1, 'days')));
      saveBookingsList(cleaned);
      alert("Successfully archived expired records. The schedule is now clean.");
    }
  };

  const handleRefreshAllowlist = async () => {
    setAllowlistBusy(true);
    const res = await fetchAllowlistFromApi();
    setAllowlistEntries(res.entries || []);
    setStrictAllowlist(typeof res.strictAllowlist === 'boolean' ? res.strictAllowlist : true);
    setAllowlistBusy(false);
  };

  const handleAddAllowlistSingle = async (e) => {
    e.preventDefault();
    if (!allowlistEmailInput.trim()) return;
    setAllowlistBusy(true);
    const res = await addAllowlistEntriesApi({
      entries: [{
        email: allowlistEmailInput.trim().toLowerCase(),
        full_name: allowlistNameInput.trim(),
        role: allowlistRoleInput,
        department: allowlistDeptInput
      }],
      defaultRole: allowlistRoleInput,
      department: allowlistDeptInput
    });
    setAllowlistBusy(false);
    if (!res.success) {
      return setAllowlistFeedback(res.error || 'Could not add entry');
    }
    setAllowlistEmailInput('');
    setAllowlistNameInput('');
    setAllowlistFeedback(`Authorized ${res.count} institutional user(s) on V-Office Allowlist.`);
    await handleRefreshAllowlist();
  };

  const handleImportBulkAllowlist = async () => {
    const rawEmails = allowlistBulkInput
      .split(/[\s,;]+/)
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.includes('@'));
    if (rawEmails.length === 0) {
      return setAllowlistFeedback('Paste comma, space, or newline-separated institutional emails.');
    }
    setAllowlistBusy(true);
    const res = await addAllowlistEntriesApi({
      entries: rawEmails,
      defaultRole: allowlistRoleInput,
      department: allowlistDeptInput
    });
    setAllowlistBusy(false);
    setAllowlistBulkInput('');
    setAllowlistFeedback(`Imported ${res.count || rawEmails.length} email(s) into V-Office Allowlist.`);
    await handleRefreshAllowlist();
  };

  const handleToggleStrictMode = async () => {
    const nextVal = !strictAllowlist;
    setAllowlistBusy(true);
    await toggleStrictAllowlistApi(nextVal);
    setStrictAllowlist(nextVal);
    setAllowlistBusy(false);
    setAllowlistFeedback(nextVal ? 'Strict V-Office Allowlist ENFORCED (unlisted users blocked).' : 'Open Institutional Domain mode enabled.');
  };

  const handleAddTechToAdminVenue = () => {
    if (!adminNewTechInput.trim()) return;
    const updated = venues.map(v => v.id === adminSelectedVenueId ? {
      ...v,
      tech: [...(v.tech || []), adminNewTechInput.trim()]
    } : v);
    saveVenues(updated);
    setAdminNewTechInput('');
  };

  const handleRemoveTechFromAdminVenue = (techItem) => {
    const updated = venues.map(v => v.id === adminSelectedVenueId ? {
      ...v,
      tech: (v.tech || []).filter(t => t !== techItem)
    } : v);
    saveVenues(updated);
  };

  const handleBudgetFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      return alert("⚠️ File size exceeds 10MB limit. Please upload a smaller document.");
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setBudgetDocBase64(event.target.result);
      setBudgetDocName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleEventFlexUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      return alert("⚠️ Flex banner image size exceeds 15MB limit.");
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      setEventFlexBase64(event.target.result);
      setEventFlexName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveRequisitionEdit = async (e) => {
    e.preventDefault();
    if (!editingBooking) return;

    const isStaff = userRole === 'admin' || userRole === 'moderator';
    if (!isStaff && editingBooking.status !== 'pending') {
      return alert("Locked: Only pending applications (before Moderator or Admin approval/rejection) can be edited.");
    }

    const editDate = editingBooking.edit_date || moment(editingBooking.start_time).format('YYYY-MM-DD');
    const editStartStr = editingBooking.edit_start_time || moment(editingBooking.start_time).format('hh:mm A');
    const editEndStr = editingBooking.edit_end_time || moment(editingBooking.end_time).format('hh:mm A');
    const recomputedStart = moment(`${editDate} ${editStartStr}`, "YYYY-MM-DD hh:mm A");
    const recomputedEnd = moment(`${editDate} ${editEndStr}`, "YYYY-MM-DD hh:mm A");

    if (!recomputedStart.isValid() || !recomputedEnd.isValid() || !recomputedEnd.isAfter(recomputedStart)) {
      return alert("Please select a valid date and ensure End Time is strictly after Start Time.");
    }

    // Client-side pre-check for venue collisions
    const primaryVenues = (editingBooking.venue || '').split(',').map(v => v.trim()).filter(Boolean);
    for (const vName of primaryVenues) {
      const conflict = getConflictBooking(vName, editDate, editStartStr, editEndStr, editingBooking.id);
      if (conflict) {
        return alert(`Scheduling Conflict: ${vName} is already booked for "${conflict.event_name}" during ${editStartStr} - ${editEndStr}.`);
      }
    }

    const startIso = recomputedStart.toISOString();
    const endIso = recomputedEnd.toISOString();
    const normalizedEdit = normalizeBookingRecord({
      ...editingBooking,
      event_date: editDate,
      start_time: startIso,
      end_time: endIso
    });

    try {
      const apiRes = await fetch(`/api/bookings/${encodeURIComponent(normalizedEdit.id)}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          updates: {
            event_name: normalizedEdit.event_name,
            coordinator: normalizedEdit.coordinator,
            institute: normalizedEdit.institute,
            venue: normalizedEdit.venue,
            event_date: editDate,
            start_time: startIso,
            end_time: endIso,
            classroom_lab_details: normalizedEdit.classroom_lab_details || null,
            attendees: normalizedEdit.attendees,
            youtube_live_url: normalizedEdit.youtube_live_url || null
          },
          reason: editingBooking.edit_reason || 'Updated while in pending review phase',
          clientBooking: normalizedEdit
        })
      });
      const payload = await apiRes.json().catch(() => ({}));

      if (!apiRes.ok) {
        return alert(payload.error || 'Could not update requisition.');
      }

      const savedRecord = payload.booking ? normalizeBookingRecord(payload.booking) : normalizedEdit;
      const updated = bookings.map(b => b.id === normalizedEdit.id ? savedRecord : b);
      saveBookingsList(updated);
      alert(`Requisition #${savedRecord.id} (${savedRecord.event_name}) updated and re-sealed with ML-DSA-65 Quantum Signature!`);
      setEditingBooking(null);
    } catch (err) {
      console.error('Error updating requisition via API:', err);
      alert('Network error while updating requisition. Please try again.');
    }
  };

  // --- BULK EXPORTS FOR ADMIN & CLEARANCE AUTHORITY ---
  const handleBulkExportCSV = () => {
    if (bookings.length === 0) return alert("No bookings available to export.");
    const headers = ["ID", "Institute", "Event Name", "Coordinator", "Email", "Venue(s)", "Classroom/Lab Details", "Start Time", "End Time", "Attendees", "Status", "Budget Document", "Live Stream URL", "Created At"];
    const rows = bookings.map(b => [
      `"${b.id}"`,
      `"${b.institute || ''}"`,
      `"${(b.event_name || '').replace(/"/g, '""')}"`,
      `"${(b.coordinator || '').replace(/"/g, '""')}"`,
      `"${b.user_email || ''}"`,
      `"${(b.venue || '').replace(/"/g, '""')}"`,
      `"${(b.classroom_lab_details || 'N/A').replace(/"/g, '""')}"`,
      `"${b.start_time || ''}"`,
      `"${b.end_time || ''}"`,
      `"${(b.attendees || '').replace(/"/g, '""')}"`,
      `"${b.status || ''}"`,
      `"${b.budget_doc_name ? 'Yes (' + b.budget_doc_name + ')' : 'No'}"`,
      `"${b.youtube_live_url || ''}"`,
      `"${b.created_at || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `VDT_Master_Bookings_Report_${moment().format('YYYYMMDD_HHmm')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBulkExportPDF = async () => {
    if (bookings.length === 0) return alert("No bookings available to export.");
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');
      const doc = new jsPDF('landscape');
      const pageWidth = doc.internal.pageSize.getWidth();

      doc.setFillColor(249, 115, 22);
      doc.rect(0, 0, pageWidth, 24, 'F');
      doc.setFontSize(14);
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.text("VIDYALANKAR DNYANPEETH TRUST - MASTER VENUE BOOKING REGISTER", pageWidth / 2, 12, { align: "center" });
      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.text(`Official Requisition Audit Report | Exported on: ${moment().format('DD MMM YYYY, hh:mm A')}`, pageWidth / 2, 19, { align: "center" });

      const tableBody = bookings.map((b, idx) => [
        idx + 1,
        b.id,
        b.institute || 'VDT',
        b.event_name || 'N/A',
        b.venue || 'N/A',
        b.classroom_lab_details || 'N/A',
        b.start_time ? moment(b.start_time).format('DD/MM/YY hh:mm A') : 'N/A',
        b.coordinator || 'N/A',
        (b.status || 'pending').toUpperCase(),
        b.budget_doc_name ? `Yes (${b.budget_doc_name.slice(0, 15)})` : 'None'
      ]);

      autoTable(doc, {
        startY: 30,
        head: [['#', 'Requisition ID', 'Inst', 'Event Title', 'Venue(s)', 'Classroom/Lab', 'Schedule (IST)', 'Coordinator', 'Status', 'Budget Doc']],
        body: tableBody,
        theme: 'grid',
        headStyles: { fillColor: [249, 115, 22], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        bodyStyles: { fontSize: 7.5, textColor: [30, 41, 59] },
        styles: { cellPadding: 2 }
      });

      doc.save(`VDT_Master_Bookings_Register_${moment().format('YYYYMMDD')}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("⚠️ PDF generation error. Please try CSV export.");
    }
  };

  // --- SUBMIT DIRECT BOOKING REQUISITION ---
  const onSubmitBooking = async (data) => {
    const trimmedClassroomLab = classroomLabDetails.trim();
    const isClassroomLabCardSelected = selectedVenues.includes('Classroom / Lab');

    if (isClassroomLabCardSelected && !trimmedClassroomLab) {
      classroomLabInputRef.current?.focus();
      return alert("⚠️ You selected Classroom / Lab. Please enter the Classroom / Lab Name & Number (e.g., M-304 IT Computer Lab).");
    }

    // Build effective venues list: Classroom / Lab is treated as a valid venue
    const mappedVenues = selectedVenues
      .map(v => (v === 'Classroom / Lab' ? trimmedClassroomLab : v))
      .filter(Boolean);

    if (mappedVenues.length === 0 && trimmedClassroomLab) {
      mappedVenues.push(trimmedClassroomLab);
    }

    const effectiveVenues = Array.from(new Set(mappedVenues));

    if (effectiveVenues.length === 0) {
      return alert("⚠️ Please select at least one venue from the list or specify a Classroom / Lab name.");
    }
    
    // 1. Capacity Protection Check (applies to cataloged venues; custom Classroom/Lab is assumed valid)
    const totalReqAttendees = (parseInt(data.attendeesStudent) || 0) + (parseInt(data.attendeesOther) || 0);
    if (totalReqAttendees > 0) {
      for (const vName of effectiveVenues) {
        const venueObj = venues.find(v => v.name.toLowerCase() === vName.toLowerCase());
        if (venueObj && venueObj.capacity < totalReqAttendees) {
          return alert(`⚠️ Capacity Exceeded: ${venueObj.name} has a maximum seating capacity of ${venueObj.capacity} seats, but you requested ${totalReqAttendees} attendees. Please choose a larger venue or adjust attendee count.`);
        }
      }
    }

    // 2. Double Booking & Schedule Conflict Check (covers both cataloged venues and Classroom/Lab)
    for (const vName of effectiveVenues) {
      const conflict = getConflictBooking(vName, data.date, data.startTime, data.endTime);
      if (conflict) {
        return alert(`⚠️ Scheduling Conflict: ${vName} is already booked and confirmed for "${conflict.event_name}" (${conflict.coordinator}) during ${moment(conflict.start_time).format('h:mm A')} - ${moment(conflict.end_time).format('h:mm A')}. Double bookings are strictly prevented.`);
      }
    }

    if (facultySigCanvas.current && facultySigCanvas.current.isEmpty()) {
      return alert("⚠️ Please draw your Faculty Digital Signature before submitting.");
    }

    const facultySignature = facultySigCanvas.current ? facultySigCanvas.current.getTrimmedCanvas().toDataURL() : null;
    const startTimeISO = moment(`${data.date} ${data.startTime}`, "YYYY-MM-DD hh:mm A").toISOString();
    const endTimeISO = moment(`${durationType === 'multi' ? data.endDate : data.date} ${data.endTime}`, "YYYY-MM-DD hh:mm A").toISOString();

    const requirementsDetails = {};
    REQUIREMENTS.forEach(req => {
      if (data[`req_${req.id}`]) {
        requirementsDetails[req.label] = data[`details_${req.id}`] || "Required";
      }
    });

    const itemsPayload = {
      requirements: requirementsDetails,
      stage_design_doc_name: stageDesignDocName || null,
      stage_design_doc_url: stageDesignDocBase64 || null,
      event_flow_doc_name: eventFlowDocName || null,
      event_flow_doc_url: eventFlowDocBase64 || null,
      is_own_media_team: isOwnMediaTeam || false,
      own_media_team_details: ownMediaTeamDetails.trim() || null,
      media_lab_gate_pass_name: mediaLabGatePassName || null,
      media_lab_gate_pass_url: mediaLabGatePassBase64 || null,
      department_readiness: {
        it: { ready: false, tasks: { projector: false, pc: false, wifi: false, audio: false }, technician: 'IT Department Technician', notes: '' },
        fm: { ready: false, tasks: { stage: false, chairs: false, power: false, ac: false }, technician: 'FM Department Technician', notes: '' },
        media: { ready: false, tasks: { camera: false, photo: false, stream: false, pass: false }, technician: isOwnMediaTeam ? `Own Team: ${ownMediaTeamDetails.trim()}` : 'Media Department Technician', notes: '' }
      }
    };

    const newBooking = normalizeBookingRecord({
      id: `vdt-req-${Date.now().toString().slice(-6)}`,
      user_id: userSessionId,
      user_email: data.userEmail || userEmail,
      event_name: data.eventName,
      institute: data.institute,
      coordinator: data.coordinatorName,
      venue: effectiveVenues.join(', '),
      event_date: data.date,
      classroom_lab_details: trimmedClassroomLab || null,
      budget_doc_name: budgetDocName || null,
      budget_doc_url: budgetDocBase64 || null,
      event_flex_name: eventFlexName || null,
      event_flex_url: eventFlexBase64 || null,
      stage_design_doc_name: stageDesignDocName || null,
      stage_design_doc_url: stageDesignDocBase64 || null,
      event_flow_doc_name: eventFlowDocName || null,
      event_flow_doc_url: eventFlowDocBase64 || null,
      is_own_media_team: isOwnMediaTeam || false,
      own_media_team_details: ownMediaTeamDetails.trim() || null,
      media_lab_gate_pass_name: mediaLabGatePassName || null,
      media_lab_gate_pass_url: mediaLabGatePassBase64 || null,
      start_time: startTimeISO,
      end_time: endTimeISO,
      attendees: `${data.attendeesStudent || 0} Students / ${data.attendeesOther || 0} Others`,
      external_participants: data.isExternal ? (data.externalDetails || "Yes") : "No",
      youtube_live_url: data.youtube_live_url || null,
      items: itemsPayload,
      signature_url: facultySignature,
      status: 'pending',
      created_at: new Date().toISOString()
    });

    try {
      const apiRes = await fetch('/api/bookings', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newBooking)
      });
      const apiPayload = await apiRes.json().catch(() => ({}));

      if (apiRes.status === 409 || apiRes.status === 400 || apiRes.status === 403) {
        return alert(apiPayload.error || 'Booking validation failed.');
      }

      if (apiRes.status === 401) {
        return alert('Your authenticated session could not be verified on the server. Please sign out and sign in again via Portal Login.');
      }

      const persisted = apiPayload.booking ? normalizeBookingRecord(apiPayload.booking) : newBooking;
      const updatedBookings = [persisted, ...bookings];
      saveBookingsList(updatedBookings);
    } catch (e) {
      console.warn('API booking fallback used:', e);
      const updatedBookings = [newBooking, ...bookings];
      saveBookingsList(updatedBookings);
    }

    alert("Requisition Successfully Submitted and Quantum-Sealed! Your request has been forwarded to the Moderator and Admin for review.");
    reset();
    setSelectedVenues([]);
    setClassroomLabDetails('');
    setBudgetDocName('');
    setBudgetDocBase64('');
    setEventFlexName('');
    setEventFlexBase64('');
    setStageDesignDocName('');
    setStageDesignDocBase64('');
    setEventFlowDocName('');
    setEventFlowDocBase64('');
    setIsOwnMediaTeam(false);
    setOwnMediaTeamDetails('');
    setMediaLabGatePassName('');
    setMediaLabGatePassBase64('');
    if (facultySigCanvas.current) facultySigCanvas.current.clear();
    setActiveTab('my-bookings');
  };

  // --- MODERATOR & ADMIN REQUIREMENT EDIT MODAL HANDLERS ---
  const handleOpenReqEditModal = (booking) => {
    setTargetBookingForReqEdit(booking);
    setModEditedRequirements({ ...(booking.items?.requirements || {}) });
    setModRequirementReason(booking.modification_reason || '');
    setModRequirementModalOpen(true);
  };

  const handleSaveReqEditModal = async () => {
    if (!targetBookingForReqEdit) return;
    if (!modRequirementReason.trim()) {
      return alert("⚠️ Please provide a mandatory reason for modifying the faculty's requested requirements.");
    }

    const updatedBooking = {
      ...targetBookingForReqEdit,
      items: {
        ...targetBookingForReqEdit.items,
        requirements: modEditedRequirements
      },
      modification_reason: modRequirementReason.trim(),
      modified_by: userRole === 'admin' ? 'Admin Office' : 'Department Moderator',
      modified_at: new Date().toISOString()
    };

    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(updatedBooking))
        .eq('id', targetBookingForReqEdit.id);
    } catch (e) {
      console.log("Local state updated:", e);
    }

    const updated = bookings.map(b => b.id === targetBookingForReqEdit.id ? updatedBooking : b);
    saveBookingsList(updated);
    alert("✅ Logistics & Technical Requirements updated with recorded reason!");
    setModRequirementModalOpen(false);
    setTargetBookingForReqEdit(null);
  };

  // --- MODERATOR ACTION: FINAL APPROVAL & GATE PASS ISSUANCE ---
  const handleModeratorDirectFinalApprove = async (booking) => {
    if (moderatorSigCanvas.current && moderatorSigCanvas.current.isEmpty()) {
      return alert("⚠️ Please provide a Moderator Digital Signature to approve and seal this requisition.");
    }
    const moderatorSig = moderatorSigCanvas.current.getTrimmedCanvas().toDataURL();
    const modNotes = document.getElementById(`mod-notes-${booking.id}`)?.value || "Approved and sealed by Department Moderator.";
    const approvedAt = new Date().toISOString();

    const updatedBooking = normalizeBookingRecord({
      ...booking,
      status: 'approved',
      moderator_name: userEmail.split('@')[0] || "Moderator",
      moderator_signature_url: moderatorSig,
      moderator_notes: modNotes,
      moderator_approved_at: approvedAt,
      approved_at: approvedAt
    });

    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(updatedBooking))
        .eq('id', booking.id);
    } catch (e) {
      console.log("Local state updated:", e);
    }

    const updated = bookings.map(b => b.id === booking.id ? updatedBooking : b);
    saveBookingsList(updated);
    alert("🎉 Requisition Successfully Approved by Moderator! Official Gate Pass is now issued.");
    generateGatePass(updatedBooking);
  };

  // --- MODERATOR ACTION: TIER 1 APPROVE (FORWARD TO ADMIN) ---
  const handleModeratorApprove = async (booking) => {
    if (moderatorSigCanvas.current && moderatorSigCanvas.current.isEmpty()) {
      return alert("⚠️ Please provide a Moderator Digital Signature to approve.");
    }
    const moderatorSig = moderatorSigCanvas.current.getTrimmedCanvas().toDataURL();
    const modNotes = document.getElementById(`mod-notes-${booking.id}`)?.value || "Approved by Moderator after requirement verification.";

    const updatedBooking = normalizeBookingRecord({
      ...booking,
      status: 'pending_admin',
      moderator_name: userEmail.split('@')[0] || "Moderator",
      moderator_signature_url: moderatorSig,
      moderator_notes: modNotes,
      moderator_approved_at: new Date().toISOString()
    });

    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(updatedBooking))
        .eq('id', booking.id);
    } catch (e) {
      console.log("Local state updated:", e);
    }

    const updated = bookings.map(b => b.id === booking.id ? updatedBooking : b);
    saveBookingsList(updated);
    alert("🛡️ Moderator Tier-1 Approval Completed! Requisition forwarded to Admin for final stamping.");
  };

  // --- ADMIN ACTION: FINAL SIGNATURE & STAMP ---
  const handleAdminFinalApprove = async (booking) => {
    if (adminSigCanvas.current && adminSigCanvas.current.isEmpty()) {
      return alert("⚠️ Please provide an Admin Digital Signature to apply the Official Approval Stamp.");
    }
    const adminSig = adminSigCanvas.current.getTrimmedCanvas().toDataURL();
    const approvedAt = new Date().toISOString();
    const passNo = booking.pass_number || getNextGatePassNumber();

    const finalApprovedBooking = normalizeBookingRecord({
      ...booking,
      status: 'approved',
      pass_number: passNo,
      gate_pass_number: passNo,
      admin_signature_url: adminSig,
      approved_at: approvedAt
    });

    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(finalApprovedBooking))
        .eq('id', booking.id);
    } catch (e) {
      console.log("Local state updated:", e);
    }

    const updated = bookings.map(b => b.id === booking.id ? finalApprovedBooking : b);
    saveBookingsList(updated);
    alert("👑 Final Admin Approval & Official Date Stamp Applied! Status is now APPROVED.");
    generateGatePass(finalApprovedBooking);
  };

  const openRejectModal = (booking) => {
    setTargetBookingToReject(booking);
    setRejectionReasonInput('');
    setSelectedPresetReason('Schedule Conflict / Venue Pre-booked');
    setRejectModalOpen(true);
  };

  const handleConfirmReject = async () => {
    if (!targetBookingToReject) return;
    const finalReason = rejectionReasonInput.trim() || selectedPresetReason;
    const updatedBooking = normalizeBookingRecord({
      ...targetBookingToReject,
      status: 'rejected',
      rejection_reason: finalReason,
      rejected_by: userRole === 'admin' ? 'Admin Office' : 'Department Moderator',
      rejected_at: new Date().toISOString()
    });

    try {
      await supabase
        .from('bookings')
        .update(buildSupabaseBookingUpdate(updatedBooking))
        .eq('id', targetBookingToReject.id);
    } catch (e) {
      console.log("Local state updated:", e);
    }

    const updated = bookings.map(b => b.id === targetBookingToReject.id ? updatedBooking : b);
    saveBookingsList(updated);
    alert(`❌ Requisition #${targetBookingToReject.id} has been Rejected. Reason recorded.`);
    setRejectModalOpen(false);
    setTargetBookingToReject(null);
  };

  // --- DEPARTMENT READINESS CHECKLIST TOGGLE ---
  const handleToggleDepartmentTask = async (booking, deptKey, taskKey) => {
    const currentDept = booking.items?.department_readiness?.[deptKey] || { ready: false, tasks: {} };
    const currentTasks = currentDept.tasks || {};
    const updatedTasks = {
      ...currentTasks,
      [taskKey]: !currentTasks[taskKey]
    };
    const allChecked = Object.values(updatedTasks).length > 0 && Object.values(updatedTasks).every(Boolean);

    const updatedItems = {
      ...(booking.items || {}),
      department_readiness: {
        ...(booking.items?.department_readiness || {}),
        [deptKey]: {
          ...currentDept,
          tasks: updatedTasks,
          ready: allChecked,
          updated_at: new Date().toISOString()
        }
      }
    };

    const updatedBooking = normalizeBookingRecord({
      ...booking,
      items: updatedItems
    });

    try {
      await supabase.from('bookings').update(buildSupabaseBookingUpdate(updatedBooking)).eq('id', booking.id);
    } catch (e) {}

    const updated = bookings.map(b => b.id === booking.id ? updatedBooking : b);
    saveBookingsList(updated);
  };

  const handleSetDepartmentCleared = async (booking, deptKey, isCleared) => {
    const currentDept = booking.items?.department_readiness?.[deptKey] || {};
    const updatedItems = {
      ...(booking.items || {}),
      department_readiness: {
        ...(booking.items?.department_readiness || {}),
        [deptKey]: {
          ...currentDept,
          ready: isCleared,
          cleared_by: userEmail,
          updated_at: new Date().toISOString()
        }
      }
    };

    const updatedBooking = normalizeBookingRecord({
      ...booking,
      items: updatedItems
    });

    try {
      await supabase.from('bookings').update(buildSupabaseBookingUpdate(updatedBooking)).eq('id', booking.id);
    } catch (e) {}

    const updated = bookings.map(b => b.id === booking.id ? updatedBooking : b);
    saveBookingsList(updated);
    alert(`✅ ${deptKey.toUpperCase()} Department Readiness status updated for "${booking.event_name}"!`);
  };

  const handleRejectBooking = async (bookingId) => {
    const booking = bookings.find(b => b.id === bookingId);
    if (booking) {
      openRejectModal(booking);
    } else {
      setBookings(prev => prev.map(b => b.id === bookingId ? { ...b, status: 'rejected', rejection_reason: 'Request rejected by authority.' } : b));
    }
  };

  // Filter Bookings
  const approvedBookings = bookings.filter(b => b.status === 'approved');
  const pendingModeratorBookings = bookings.filter(b => b.status === 'pending');
  const pendingAdminBookings = bookings.filter(b => b.status === 'pending_admin');

  return (
    <div className={`min-h-screen font-sans pb-16 selection:bg-amber-500 selection:text-white transition-colors duration-300 ${theme === 'light' ? 'bg-gradient-to-br from-amber-100/90 via-amber-50 to-orange-100/80 text-amber-950' : 'bg-stone-900 text-stone-100'}`}>
      
      {/* --- TOP BRAND HEADER & NAVBAR --- */}
      <header className={`sticky top-0 z-50 transition-colors duration-300 shadow-2xl ${theme === 'light' ? 'bg-amber-200/95 backdrop-blur-xl border-b border-amber-300/80 text-amber-950 shadow-amber-500/10' : 'glass-nav text-stone-100'}`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
          
          {/* Logo & Company Title */}
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-br from-orange-500 to-amber-600 p-2.5 rounded-2xl shadow-lg shadow-orange-500/30 text-white shrink-0">
              <Building2 size={22} />
            </div>
            <div>
              <h1 className={`text-base sm:text-lg font-black uppercase tracking-tight flex items-center gap-2 transition-colors ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                Vidyalankar Dnyanpeeth Trust
              </h1>
              <div className="flex items-center gap-2 text-[10px] font-bold text-orange-600 uppercase tracking-widest">
                <span>V - Booking Requisition Portal</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
              </div>
            </div>
          </div>

          {/* User Role Badge, Dark Mode Toggle & Portal Account */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className={`hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors ${theme === 'light' ? 'bg-amber-100/90 border-amber-300 text-amber-950' : 'bg-stone-950/80 border-stone-800 text-stone-300'}`}>
              <span className={`text-[10px] uppercase tracking-wider ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>Role:</span>
              <span className={`px-2 py-0.5 rounded-lg text-[10px] uppercase tracking-widest ${
                isMasterAdmin(userEmail)
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black'
                  : userRole === 'admin' 
                  ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30' 
                  : userRole === 'moderator' 
                  ? 'bg-blue-500/20 text-blue-600 border border-blue-500/30' 
                  : 'bg-orange-500/20 text-orange-600 border border-orange-500/30'
              }`}>
                {isMasterAdmin(userEmail) ? '👑 MASTER ADMIN' : userRole.toUpperCase()}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              title="Portal Guidelines, Process Flow & FAQ Guide"
              className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                theme === 'light' 
                  ? 'bg-amber-100/90 border-amber-300 text-amber-950 hover:bg-amber-200' 
                  : 'bg-stone-900 border-stone-700 text-amber-400 hover:bg-stone-800'
              }`}
            >
              <HelpCircle size={16} className="text-orange-500 animate-pulse"/>
              <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider">Guide (?)</span>
            </button>

            {/* Official PDF Manuals Button */}
            <button
              onClick={() => setManualsModalOpen(true)}
              title="Download Graphic PDF Manuals for Each Access Tier & Developer"
              className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                theme === 'light' 
                  ? 'bg-amber-100/90 border-amber-300 text-amber-950 hover:bg-amber-200' 
                  : 'bg-stone-900 border-stone-700 text-emerald-400 hover:bg-stone-800'
              }`}
            >
              <FileCheck size={16} className="text-emerald-500" />
              <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider">PDF Manuals</span>
            </button>

            {/* Theme Studio Button */}
            <button
              onClick={() => setThemeStudioOpen(true)}
              title="UI Color Palette & 3D Theme Studio (10s Live Preview & Rollback)"
              className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                theme === 'light' 
                  ? 'bg-amber-100/90 border-amber-300 text-amber-950 hover:bg-amber-200' 
                  : 'bg-stone-900 border-stone-700 text-amber-400 hover:bg-stone-800'
              }`}
            >
              <Palette size={16} className="text-orange-500" />
              <span className="hidden sm:inline text-[11px] font-black uppercase tracking-wider">Theme Studio</span>
            </button>

            <ThemeToggle theme={theme} setTheme={setTheme} />
            <LoginButton />
          </div>
        </div>

        {/* --- NAVIGATION TABS BAR --- */}
        <div className={`border-t transition-colors overflow-x-auto hide-scrollbar ${theme === 'light' ? 'border-amber-300/80 bg-amber-100/95' : 'border-stone-800/80 bg-stone-950/90'}`}>
          <div className="max-w-7xl mx-auto px-4 flex items-center gap-1 sm:gap-2 py-1.5 text-xs font-bold">
            
            {/* 1. GENERAL PUBLIC LANDING CALENDAR */}
            <button 
              onClick={() => setActiveTab('landing-calendar')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'landing-calendar' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
            >
              <Calendar size={15}/> <span>Public Events Calendar</span>
            </button>

            {/* 2. DIRECT BOOK VENUE */}
            <button 
              onClick={() => setActiveTab('book')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'book' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
            >
              <PenTool size={15}/> <span>Book Venue</span>
            </button>

            {/* 3. SPECIFIC REQUIREMENTS */}
            <button 
              onClick={() => setActiveTab('requirements')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'requirements' ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
            >
              <CheckSquare size={15}/> <span>Specific Requirements</span>
            </button>

            {/* 4. ANALYTICS & DEMAND INSIGHTS */}
            <button 
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'analytics' ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
            >
              <BarChart3 size={15}/> <span>Demand Analytics</span>
            </button>

            {/* 5. AI VENUE ASSISTANT CHATBOT */}
            <button 
              onClick={() => setActiveTab('chatbot')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'chatbot' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
            >
              <Bot size={15}/> <span>AI Assistant</span>
            </button>

            {/* 6. MODERATOR REVIEW */}
            {(userRole === 'moderator' || userRole === 'admin') && (
              <button 
                onClick={() => setActiveTab('moderator')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'moderator' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <UserCheck size={15}/> 
                <span>Moderator Review</span>
                {pendingModeratorBookings.length > 0 && (
                  <span className="bg-red-500 text-white text-[10px] px-1.5 py-0.5 rounded-full font-black animate-pulse">
                    {pendingModeratorBookings.length}
                  </span>
                )}
              </button>
            )}

            {/* 7. IT DEPARTMENT TASKS */}
            {(userRole === 'it_technician' || userRole === 'admin') && (
              <button 
                onClick={() => setActiveTab('it-tasks')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'it-tasks' ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <Cpu size={15}/> 
                <span>IT Readiness Tasks</span>
              </button>
            )}

            {/* 8. FM FACILITIES & STAGE TASKS */}
            {(userRole === 'fm_technician' || userRole === 'admin') && (
              <button 
                onClick={() => setActiveTab('fm-tasks')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'fm-tasks' ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <Wrench size={15}/> 
                <span>FM Facilities & Stage</span>
              </button>
            )}

            {/* 9. MEDIA & STREAMING TASKS */}
            {/* 9. MEDIA & STREAMING TASKS */}
            {(userRole === 'media_technician' || userRole === 'admin') && (
              <button 
                onClick={() => setActiveTab('media-tasks')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'media-tasks' ? 'bg-purple-600 text-white shadow-lg shadow-purple-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <Video size={15}/> 
                <span>Media & Stream Tasks</span>
              </button>
            )}

            {/* 10. DEPARTMENT HEAD DISPATCH */}
            {(userRole === 'department_head' || userRole === 'admin') && (
              <button 
                onClick={() => setActiveTab('dept-head-dispatch')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'dept-head-dispatch' ? 'bg-teal-600 text-white shadow-lg shadow-teal-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <Building2 size={15}/> 
                <span>Dept Head Dispatch</span>
              </button>
            )}

            {/* 11. TECHNICIAN TASK EXECUTION */}
            {(userRole === 'technician' || userRole === 'admin') && (
              <button 
                onClick={() => setActiveTab('technician-tasks')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'technician-tasks' ? 'bg-cyan-600 text-white shadow-lg shadow-cyan-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <Wrench size={15}/> 
                <span>My Assigned Tasks</span>
                {departmentTasks.filter(t => t.status === 'assigned' || t.status === 'in_progress').length > 0 && (
                  <span className="bg-cyan-400 text-stone-950 text-[10px] px-1.5 py-0.5 rounded-full font-black">
                    {departmentTasks.filter(t => t.status === 'assigned' || t.status === 'in_progress').length}
                  </span>
                )}
              </button>
            )}

            {/* 12. EVENTS FLOW SCHEDULE */}
            {(userRole === 'events_incharge' || userRole === 'admin' || userRole === 'moderator') && (
              <button 
                onClick={() => setActiveTab('events-flow')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'events-flow' ? 'bg-fuchsia-600 text-white shadow-lg shadow-fuchsia-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <CalendarClock size={15}/> 
                <span>Event Flow & Schedules</span>
              </button>
            )}

            {/* 13. ADMIN CONSOLE & VENUE SPEC MANAGER */}
            {userRole === 'admin' && (
              <button 
                onClick={() => setActiveTab('admin')}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'admin' ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
              >
                <ShieldCheck size={15}/> 
                <span>Admin Console</span>
                {pendingAdminBookings.length > 0 && (
                  <span className="bg-amber-500 text-stone-950 text-[10px] px-1.5 py-0.5 rounded-full font-black animate-bounce">
                    {pendingAdminBookings.length}
                  </span>
                )}
              </button>
            )}

            {/* 14. MY REQUISITIONS */}
            <button 
              onClick={() => setActiveTab('my-bookings')}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl transition-all shrink-0 ${activeTab === 'my-bookings' ? 'bg-amber-500 text-white shadow-lg shadow-amber-500/30' : (theme === 'light' ? 'text-amber-950 hover:bg-amber-300/80' : 'text-stone-400 hover:text-white hover:bg-stone-900')}`}
            >
              <FileText size={15}/> <span>My Requisitions</span>
            </button>
          </div>
        </div>
      </header>

      {/* --- MAIN BODY CONTENT AREA --- */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6">
        
        {/* ====================================================================== */}
        {/* TAB 1: GENERAL PUBLIC LANDING EVENTS CALENDAR */}
        {/* ====================================================================== */}
        {activeTab === 'landing-calendar' && (
          <div className="animate-fade-in-up space-y-6 max-w-7xl mx-auto">
            
            {/* BENTO GRID ROW 1: Hero Banner + 🔴 Live Broadcasts Panel */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* 1. Hero Bento Card (2 Cols) */}
              <div className={`lg:col-span-2 rounded-3xl p-6 sm:p-10 shadow-3d relative overflow-hidden flex flex-col justify-between transition-colors border ${theme === 'light' ? 'bg-gradient-to-br from-amber-200 via-amber-100 to-orange-200 border-amber-300 text-amber-950' : 'bg-gradient-to-br from-stone-900 via-stone-900 to-orange-950/40 border-stone-800 text-white'}`}>
                <div className="space-y-4">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full shadow-md">
                      Vidyalankar Dnyanpeeth Trust
                    </span>
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${theme === 'light' ? 'bg-amber-300/60 border-amber-400 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}>
                      Central Requisition Portal
                    </span>
                  </div>

                  <h2 className={`text-2xl sm:text-4xl font-black uppercase tracking-tight leading-tight ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                    Campus Events & Live Broadcast Hub
                  </h2>

                  <p className={`text-xs sm:text-sm font-semibold leading-relaxed max-w-xl ${theme === 'light' ? 'text-amber-900/90' : 'text-stone-300'}`}>
                    View scheduled seminars, tech workshops, cultural summits, and watch pre-scheduled YouTube live broadcasts across VDT, VSIT, VIT, VPT, VSB, VCP, and VIIE campus venues.
                  </p>
                </div>

                {/* Quick Action Badges & Buttons */}
                <div className="mt-8 pt-6 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                    <span className="bg-amber-500/20 text-amber-600 px-3 py-1.5 rounded-xl border border-amber-500/30">32+ Campus Venues</span>
                    <span className="bg-emerald-500/20 text-emerald-600 px-3 py-1.5 rounded-xl border border-emerald-500/30">Digital Approval</span>
                    <span className="bg-blue-500/20 text-blue-600 px-3 py-1.5 rounded-xl border border-blue-500/30">Live YouTube Streams</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <button onClick={() => setActiveTab('book')} className="bg-gradient-to-r from-orange-500 to-amber-500 text-white font-black text-xs px-6 py-3.5 rounded-2xl hover:from-orange-600 hover:to-amber-600 transition-all shadow-xl flex items-center gap-2">
                      <PenTool size={16}/> Direct Book Venue
                    </button>
                  </div>
                </div>
              </div>

              {/* 2. 🔴 LIVE BROADCASTS & STREAMING PANEL (1 Col) */}
              <div className={`rounded-3xl p-6 shadow-xl border flex flex-col justify-between ${theme === 'light' ? 'bg-amber-100/90 border-amber-300 text-amber-950' : 'bg-stone-950/90 border-stone-800 text-white'}`}>
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className={`text-base font-black uppercase tracking-tight flex items-center gap-2 ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                      <Video className="text-red-500 animate-pulse" size={18}/> Live Broadcasts
                    </h3>
                    <span className="bg-red-500/20 text-red-500 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full border border-red-500/30 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span> 🔴 LIVE & UPCOMING
                    </span>
                  </div>

                  {/* List of Live / Pre-scheduled YouTube Streams */}
                  <div className="space-y-4 max-h-[340px] overflow-y-auto custom-scrollbar pr-1">
                    {bookings.filter(b => b.youtube_live_url || b.items?.requirements?.["Live Streaming Setup"] || b.items?.requirements?.["4K Video Recording"]).length > 0 ? (
                      bookings
                        .filter(b => b.youtube_live_url || b.items?.requirements?.["Live Streaming Setup"] || b.items?.requirements?.["4K Video Recording"])
                        .map(b => {
                          const thumb = getYouTubeThumbnail(b.youtube_live_url);
                          return (
                            <div key={b.id} className={`p-3 rounded-2xl border transition-all hover:scale-[1.02] ${theme === 'light' ? 'bg-amber-50/90 border-amber-300' : 'bg-stone-900/80 border-stone-800'}`}>
                              <div className="relative aspect-video rounded-xl overflow-hidden mb-2.5 group">
                                <img src={thumb} alt={b.event_name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                                <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                  <span className="bg-red-600 text-white p-2.5 rounded-full shadow-lg group-hover:scale-110 transition-transform">
                                    <Video size={16}/>
                                  </span>
                                </div>
                                <span className="absolute top-2 left-2 bg-red-600 text-white text-[9px] font-black px-2 py-0.5 rounded-md uppercase tracking-wider shadow">
                                  🔴 LIVE STREAM
                                </span>
                                <span className="absolute bottom-2 right-2 bg-stone-950/80 text-white text-[9px] font-bold px-2 py-0.5 rounded-md">
                                  {b.institute}
                                </span>
                              </div>

                              <h4 className={`text-xs font-black line-clamp-1 mb-1 ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>{b.event_name}</h4>
                              <p className="text-[10px] text-stone-400 font-semibold mb-2">{b.venue}</p>

                              <a 
                                href={b.youtube_live_url || "https://youtube.com"} 
                                target="_blank" 
                                rel="noopener noreferrer" 
                                className="w-full py-2 rounded-xl text-[11px] font-black text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 transition-all flex items-center justify-center gap-1.5 shadow-md"
                              >
                                Watch on YouTube ↗
                              </a>
                            </div>
                          );
                        })
                    ) : (
                      <div className="p-6 text-center text-xs text-stone-400 border border-dashed border-stone-700/60 rounded-2xl">
                        <Video size={24} className="mx-auto mb-2 opacity-50 text-stone-500"/>
                        No active streams right now. When live stream options are selected in venue requisitions, they will automatically broadcast here.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* BENTO GRID ROW 2: INTERACTIVE CALENDAR WIDGET (MATCHING IMAGE 2 REFERENCE UI) */}
            <InteractiveCalendarWidget 
              approvedBookings={approvedBookings} 
              theme={theme} 
              formatIST={formatIST} 
              getYouTubeThumbnail={getYouTubeThumbnail} 
            />

            {/* BENTO GRID ROW 3: Filterable Approved Campus Calendar & Events Agenda */}
            <div className={`rounded-3xl p-6 sm:p-8 shadow-xl border ${theme === 'light' ? 'bg-amber-100/90 border-amber-300' : 'bg-stone-950/90 border-stone-800'}`}>
              <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
                <div>
                  <h3 className={`text-xl font-black uppercase tracking-tight flex items-center gap-2 ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                    <Calendar className="text-orange-500" size={22}/> Public Approved Events Schedule
                  </h3>
                  <p className={`text-xs font-semibold ${theme === 'light' ? 'text-amber-900/80' : 'text-stone-400'}`}>Total Approved Events: <strong className={theme === 'light' ? 'text-amber-950' : 'text-white'}>{approvedBookings.length}</strong></p>
                </div>

                {/* Search & Institute Filter */}
                <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
                  <div className="relative flex-1 md:w-64">
                    <Search size={14} className="absolute left-3 top-3.5 text-stone-500" />
                    <input 
                      type="text" 
                      value={calendarSearch} 
                      onChange={(e) => setCalendarSearch(e.target.value)} 
                      placeholder="Search event or venue..." 
                      className={`w-full pl-9 pr-4 py-2.5 rounded-xl text-xs outline-none transition-colors border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950 focus:border-amber-500' : 'bg-stone-900 border-stone-800 text-white focus:border-orange-500'}`} 
                    />
                  </div>

                  <select 
                    value={calendarInstituteFilter} 
                    onChange={(e) => setCalendarInstituteFilter(e.target.value)} 
                    className={`px-3.5 py-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-800 text-stone-200'}`}
                  >
                    <option value="ALL">All Institutes</option>
                    {INSTITUTES.map(inst => <option key={inst} value={inst}>{inst}</option>)}
                  </select>
                </div>
              </div>

              {/* Events Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {approvedBookings
                  .filter(b => {
                    const matchesSearch = b.event_name?.toLowerCase().includes(calendarSearch.toLowerCase()) || b.venue?.toLowerCase().includes(calendarSearch.toLowerCase());
                    const matchesInst = calendarInstituteFilter === 'ALL' || b.institute === calendarInstituteFilter;
                    return matchesSearch && matchesInst;
                  })
                  .map((booking) => (
                    <div 
                      key={booking.id} 
                      onClick={() => setSelectedEventModal(booking)}
                      className={`p-5 rounded-3xl border transition-all hover:scale-[1.02] flex flex-col justify-between gap-4 cursor-pointer shadow-lg group ${theme === 'light' ? 'bg-amber-50/90 border-amber-300 shadow-amber-900/5' : 'bg-stone-900/80 border-stone-800 hover:border-orange-500/50'}`}
                    >
                      {/* Event Flex Poster Banner */}
                      {booking.event_flex_url ? (
                        <div className="h-36 w-full rounded-2xl overflow-hidden relative bg-stone-950 border border-stone-800">
                          <img src={booking.event_flex_url} alt={booking.event_name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                          <span className="absolute top-2 right-2 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-black text-orange-400 border border-orange-500/30">
                            {booking.institute}
                          </span>
                        </div>
                      ) : null}

                      <div className="space-y-2">
                        {!booking.event_flex_url && (
                          <div className="flex items-center justify-between">
                            <span className="bg-orange-500/20 text-orange-600 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border border-orange-500/30">
                              {booking.institute}
                            </span>
                            <span className="bg-emerald-500/20 text-emerald-600 text-[10px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg border border-emerald-500/30 flex items-center gap-1">
                              <CheckCircle2 size={12}/> Approved
                            </span>
                          </div>
                        )}

                        <h4 className={`text-base font-black leading-snug group-hover:text-orange-400 transition-colors ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>{booking.event_name}</h4>
                        <p className={`text-xs font-semibold flex items-center gap-1.5 ${theme === 'light' ? 'text-amber-900/80' : 'text-stone-400'}`}>
                          <MapPin size={14} className="text-orange-500 shrink-0"/> {booking.venue}
                          {booking.classroom_lab_details && <span className="text-amber-400 font-bold">({booking.classroom_lab_details})</span>}
                        </p>
                        <p className={`text-xs font-medium flex items-center gap-1.5 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                          <Clock size={14} className="text-amber-500 shrink-0"/> {formatIST(booking.start_time)}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-stone-800/80 flex items-center justify-between gap-2 text-xs">
                        <span className="text-[11px] text-stone-400 font-medium truncate">Coord: <strong className="text-stone-200">{booking.coordinator}</strong></span>
                        <span className="text-[11px] font-bold text-orange-400 flex items-center gap-1 shrink-0">Details <ChevronRight size={13}/></span>
                      </div>

                      {booking.youtube_live_url && (
                        <a 
                          href={booking.youtube_live_url} 
                          target="_blank" 
                          rel="noopener noreferrer" 
                          onClick={(e) => e.stopPropagation()}
                          className="w-full py-2.5 rounded-xl text-xs font-black text-white bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 transition-all flex items-center justify-center gap-2 shadow-md"
                        >
                          <Video size={14}/> Watch Pre-Scheduled YouTube Stream ↗
                        </a>
                      )}
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 2: DIRECT BOOKING FORM WITH SEATING CAPACITIES */}
        {/* ====================================================================== */}
        {activeTab === 'book' && (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            
            <div className="glass-orange rounded-3xl p-6 sm:p-8 text-stone-900 shadow-3d relative overflow-hidden">
              <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-amber-950 flex items-center gap-3">
                <Sparkles size={24} className="text-orange-600"/> Direct Venue Booking Requisition
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-amber-900 mt-1">
                Select from campus venues with displayed seating capacities & technical AV equipment. Requisitions are forwarded to Department Moderators for review and final administrative approval.
              </p>
            </div>

            <form onSubmit={handleSubmit(onSubmitBooking)} className="space-y-6">
              
              {/* Module 1: Core Details */}
              <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl">
                <h3 className="text-xs font-black uppercase tracking-widest text-orange-400 mb-6 flex items-center gap-2 border-b border-stone-800 pb-4">
                  <LayoutGrid size={16}/> 1. Event & Organization Details
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div>
                    <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-2 block">Institute / Unit</label>
                    <select {...register("institute")} className="w-full bg-stone-900 border border-stone-700 p-3.5 rounded-xl text-xs font-bold text-stone-100 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all">
                      {INSTITUTES.map(inst => (
                        <option key={inst} value={inst}>{inst} - Vidyalankar</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-2 block">Teacher / Faculty Coordinator</label>
                    <input {...register("coordinatorName", { required: true })} placeholder="Faculty Full Name" className="w-full bg-stone-900 border border-stone-700 p-3.5 rounded-xl text-xs font-bold text-stone-100 outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all" />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[11px] font-bold text-stone-400 uppercase tracking-wider mb-2 block">Activity Name / Event Title</label>
                    <input {...register("eventName", { required: true })} placeholder="e.g. National Level Seminar / Technical Workshop / Cultural Event" className="w-full bg-stone-900 border border-stone-700 p-4 rounded-2xl text-sm font-black text-white outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 transition-all" />
                  </div>
                </div>
              </div>

              {/* Module 2: Schedule & Audience */}
              <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl">
                <h3 className="text-xs font-black uppercase tracking-widest text-orange-400 mb-6 flex items-center gap-2 border-b border-stone-800 pb-4">
                  <CalendarClock size={16}/> 2. Schedule, Timing & Audience
                </h3>

                <div className="flex flex-wrap gap-4 mb-6">
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-300 cursor-pointer bg-stone-900 px-4 py-2.5 rounded-xl border border-stone-800">
                    <input type="radio" value="single" {...register("durationType")} className="accent-orange-500 w-4 h-4"/> Single Day Event
                  </label>
                  <label className="flex items-center gap-2 text-xs font-bold text-stone-300 cursor-pointer bg-stone-900 px-4 py-2.5 rounded-xl border border-stone-800">
                    <input type="radio" value="multi" {...register("durationType")} className="accent-orange-500 w-4 h-4"/> Multi Day Event
                  </label>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                  <div className={`${durationType === 'multi' ? 'col-span-2 md:col-span-1' : 'col-span-2'}`}>
                    <label className="text-[10px] font-bold text-stone-400 uppercase block mb-1">Start Date</label>
                    <input type="date" {...register("date", { required: true })} className="w-full bg-stone-900 border border-stone-700 p-3 rounded-xl text-xs font-bold text-stone-100 outline-none" />
                  </div>

                  {durationType === 'multi' && (
                    <div className="col-span-2 md:col-span-1">
                      <label className="text-[10px] font-bold text-stone-400 uppercase block mb-1">End Date</label>
                      <input type="date" {...register("endDate", { required: true })} className="w-full bg-stone-900 border border-stone-700 p-3 rounded-xl text-xs font-bold text-stone-100 outline-none" />
                    </div>
                  )}

                  <div className="col-span-1">
                    <label className="text-[10px] font-bold text-stone-400 uppercase block mb-1">
                      Start Time <span className="text-orange-400 font-extrabold">(Includes Prep / Setup Time)</span>
                    </label>
                    <select {...register("startTime", { required: true })} className="w-full bg-stone-900 border border-stone-700 p-3 rounded-xl text-xs font-bold text-stone-100 outline-none">
                      <option value="">Select Time</option>
                      {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                    <span className="text-[9px] text-stone-500 block mt-1">⚠️ Factor in sound check & stage prep.</span>
                  </div>

                  <div className="col-span-1">
                    <label className="text-[10px] font-bold text-stone-400 uppercase block mb-1">End Time</label>
                    <select {...register("endTime", { required: true })} className="w-full bg-stone-900 border border-stone-700 p-3 rounded-xl text-xs font-bold text-stone-100 outline-none">
                      <option value="">Select Time</option>
                      {TIME_SLOTS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-6 border-t border-stone-800">
                  <div className="flex gap-4">
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-stone-400 uppercase mb-2 flex items-center gap-1"><Users size={12}/> Student Attendees</label>
                      <input type="number" {...register("attendeesStudent")} placeholder="0" className="w-full bg-stone-900 border border-stone-700 p-3 rounded-xl text-xs font-bold text-stone-100 outline-none" />
                    </div>
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-stone-400 uppercase mb-2 flex items-center gap-1"><User size={12}/> Other Attendees</label>
                      <input type="number" {...register("attendeesOther")} placeholder="0" className="w-full bg-stone-900 border border-stone-700 p-3 rounded-xl text-xs font-bold text-stone-100 outline-none" />
                    </div>
                  </div>

                  <div className="bg-amber-950/30 p-4 rounded-2xl border border-amber-500/20">
                    <label className="flex items-start gap-3 cursor-pointer">
                      <input type="checkbox" {...register("isExternal")} className="w-4 h-4 accent-orange-500 rounded mt-0.5" />
                      <span className="text-xs font-bold text-amber-200 leading-tight">External speakers / Media / Guests involved?</span>
                    </label>
                    {isExternal && (
                      <input {...register("externalDetails")} placeholder="Specify organization or speaker names..." className="w-full mt-3 bg-stone-900 border border-amber-500/30 p-3 rounded-xl text-xs font-medium text-white outline-none" />
                    )}
                  </div>
                </div>
              </div>

              {/* Module 3: Venue Selector with Seating Capacities & Conflict Detection */}
              <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-800 pb-4 mb-6">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-widest text-orange-400 flex items-center gap-2">
                      <MapPin size={16}/> 3. Select Venue(s) & View Seating Capacity
                    </h3>
                    <p className="text-[11px] text-stone-400 mt-0.5">
                      {((parseInt(watch("attendeesStudent") || 0, 10) || 0) + (parseInt(watch("attendeesOther") || 0, 10) || 0)) > 0 ? (
                        <span className="text-amber-400 font-bold">
                          👥 Capacity Guard Active ({((parseInt(watch("attendeesStudent") || 0, 10) || 0) + (parseInt(watch("attendeesOther") || 0, 10) || 0))} attendees requested): Venues below this capacity are disabled.
                        </span>
                      ) : (
                        <span>Real-time availability and verified seating capacities.</span>
                      )}
                    </p>
                  </div>
                  <span className="text-[10px] font-bold text-stone-300 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-xl uppercase">
                    Selected: <strong className="text-orange-400">
                      {selectedVenues.filter(v => v !== 'Classroom / Lab').length + ((selectedVenues.includes('Classroom / Lab') || classroomLabDetails.trim()) ? 1 : 0)}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[420px] overflow-y-auto custom-scrollbar pr-2">
                  {/* Dedicated Selectable Classroom / Lab Venue Option */}
                  {(() => {
                    const trimmedRoom = classroomLabDetails.trim();
                    const isClassroomCardSelected = selectedVenues.includes('Classroom / Lab') || Boolean(trimmedRoom);
                    const roomConflict = trimmedRoom ? getConflictBooking(trimmedRoom, watch("date"), watch("startTime"), watch("endTime")) : null;

                    return (
                      <div
                        key="venue-classroom-lab"
                        onClick={() => {
                          if (roomConflict) {
                            alert(`🔒 ${trimmedRoom} is already booked for "${roomConflict.event_name}" (${roomConflict.coordinator}) during this slot.`);
                            return;
                          }
                          toggleVenue('Classroom / Lab');
                          setTimeout(() => classroomLabInputRef.current?.focus(), 60);
                        }}
                        className={`p-3.5 rounded-2xl text-xs font-bold flex flex-col justify-between border transition-all relative overflow-hidden group ${
                          roomConflict
                            ? 'bg-red-950/20 text-stone-400 border-red-500/40 opacity-70 cursor-not-allowed'
                            : isClassroomCardSelected
                              ? 'bg-orange-500/20 text-orange-300 border-orange-500 shadow-md shadow-orange-500/10 cursor-pointer'
                              : 'bg-stone-900 text-stone-300 border-stone-800 hover:border-orange-500/50 cursor-pointer'
                        }`}
                      >
                        <div className="h-24 w-full rounded-xl overflow-hidden mb-2.5 relative bg-gradient-to-br from-stone-900 via-orange-950/40 to-stone-950 border border-stone-800 flex flex-col items-center justify-center gap-1.5">
                          <Building2 size={28} className="text-orange-400 group-hover:scale-110 transition-transform" />
                          <span className="text-[10px] font-black uppercase tracking-wider text-stone-200">
                            {trimmedRoom || 'Any Campus Classroom / Lab'}
                          </span>
                          <span className="absolute top-1.5 right-1.5 bg-emerald-600/90 text-white px-2 py-0.5 rounded text-[10px] font-black shadow-md">
                            Flexible Venue
                          </span>
                        </div>

                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            {isClassroomCardSelected ? (
                              <CheckSquare size={16} className="text-orange-400 shrink-0"/>
                            ) : (
                              <Square size={16} className="text-stone-600 shrink-0"/>
                            )}
                            <span className="leading-tight text-white font-black">Classroom / Lab</span>
                          </div>
                        </div>

                        <div className="text-[10px] text-stone-400 font-medium pl-6">
                          <span>Specify exact room or lab number below to treat as venue</span>
                        </div>

                        {roomConflict && (
                          <div className="mt-2.5 p-1.5 rounded-lg bg-red-500/20 border border-red-500/30 text-[10px] text-red-300 font-bold flex items-center gap-1">
                            <XCircle size={12} className="shrink-0 text-red-400"/>
                            <span className="truncate">Booked: {roomConflict.event_name}</span>
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {venues.map(v => {
                    const totalReqAttendees = (parseInt(watch("attendeesStudent") || 0, 10) || 0) + (parseInt(watch("attendeesOther") || 0, 10) || 0);
                    const isUnderCapacity = totalReqAttendees > 0 && v.capacity < totalReqAttendees;
                    const conflictBooking = getConflictBooking(v.name, watch("date"), watch("startTime"), watch("endTime"));
                    const isSelected = selectedVenues.includes(v.name);
                    const isDisabled = isUnderCapacity || !!conflictBooking;

                    return (
                      <div 
                        key={v.id} 
                        onClick={() => {
                          if (conflictBooking) {
                            alert(`🔒 ${v.name} is already booked and approved for "${conflictBooking.event_name}" (${conflictBooking.coordinator}) during this slot.`);
                            return;
                          }
                          if (isUnderCapacity) {
                            alert(`⚠️ ${v.name} has a seating capacity of ${v.capacity}, which is below your requested ${totalReqAttendees} attendees.`);
                            return;
                          }
                          toggleVenue(v.name);
                        }} 
                        className={`p-3.5 rounded-2xl text-xs font-bold flex flex-col justify-between border transition-all relative overflow-hidden group ${
                          conflictBooking 
                            ? 'bg-red-950/20 text-stone-400 border-red-500/40 opacity-70 cursor-not-allowed'
                            : isUnderCapacity
                              ? 'bg-stone-900/40 text-stone-500 border-stone-800/80 opacity-50 cursor-not-allowed'
                              : isSelected 
                                ? 'bg-orange-500/20 text-orange-300 border-orange-500 shadow-md shadow-orange-500/10 cursor-pointer' 
                                : 'bg-stone-900 text-stone-300 border-stone-800 hover:border-stone-700 cursor-pointer'
                        }`}
                      >
                        {/* Venue Thumbnail Image Preview */}
                        {v.imageUrl && (
                          <div className="h-24 w-full rounded-xl overflow-hidden mb-2.5 relative bg-stone-950 border border-stone-800">
                            <img src={v.imageUrl} alt={v.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"/>
                            <span className="absolute bottom-1.5 left-1.5 bg-black/80 backdrop-blur-md px-2 py-0.5 rounded text-[9px] font-bold text-stone-300">
                              {v.location || 'Campus'}
                            </span>
                            <span className="absolute top-1.5 right-1.5 bg-orange-600/90 text-white px-2 py-0.5 rounded text-[10px] font-black shadow-md">
                              {v.capacity} Seats
                            </span>
                          </div>
                        )}

                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <div className="flex items-center gap-2">
                            {isSelected ? (
                              <CheckSquare size={16} className="text-orange-400 shrink-0"/>
                            ) : (
                              <Square size={16} className="text-stone-600 shrink-0"/>
                            )} 
                            <span className="leading-tight text-white font-black">{v.name}</span>
                          </div>
                          {!v.imageUrl && (
                            <span className="bg-stone-950 text-amber-400 border border-amber-500/30 px-2 py-0.5 rounded-md text-[10px] shrink-0 font-bold">
                              {v.capacity} seats
                            </span>
                          )}
                        </div>

                        <div className="text-[10px] text-stone-400 font-medium pl-6 space-y-0.5">
                          {!v.imageUrl && v.location && (
                            <span className="block text-stone-300 font-semibold">{v.location}</span>
                          )}
                          <span>Tech: {(v.tech || []).slice(0, 3).join(', ')}{(v.tech || []).length > 3 ? '...' : ''}</span>
                        </div>

                        {/* Status Badges */}
                        {conflictBooking && (
                          <div className="mt-2.5 p-1.5 rounded-lg bg-red-500/20 border border-red-500/30 text-[10px] text-red-300 font-bold flex items-center gap-1">
                            <XCircle size={12} className="shrink-0 text-red-400"/>
                            <span className="truncate">Booked: {conflictBooking.event_name}</span>
                          </div>
                        )}
                        {isUnderCapacity && !conflictBooking && (
                          <div className="mt-2.5 p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-400 font-bold flex items-center gap-1">
                            <AlertTriangle size={12} className="shrink-0"/>
                            <span>Under Capacity ({v.capacity} &lt; {totalReqAttendees})</span>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Classroom / Lab Specific Identification Input */}
                <div className={`mt-5 p-4 rounded-2xl border transition-colors ${
                  selectedVenues.includes('Classroom / Lab') || classroomLabDetails.trim()
                    ? 'bg-orange-950/20 border-orange-500/50'
                    : 'bg-stone-900 border-stone-800'
                }`}>
                  <label className="text-[11px] font-bold text-stone-300 uppercase tracking-wider mb-1.5 flex items-center gap-2">
                    <Building2 size={14} className="text-orange-400"/> Classroom / Lab Name & Number (Assumed as Venue)
                  </label>
                  <input 
                    ref={classroomLabInputRef}
                    type="text" 
                    value={classroomLabDetails} 
                    onChange={(e) => setClassroomLabDetails(e.target.value)} 
                    placeholder="e.g. M-304 IT Computer Lab, B-201 Seminar Classroom, or Lab 6" 
                    className="w-full bg-stone-950 border border-stone-700 p-3 rounded-xl text-xs font-semibold text-white outline-none focus:border-orange-500 transition-colors placeholder:text-stone-600"
                  />
                  {classroomLabDetails.trim() && (
                    <p className="text-[10px] text-emerald-400 font-bold mt-2 flex items-center gap-1.5">
                      <CheckCircle2 size={12} /> Treated as active venue: <span className="text-white">{classroomLabDetails.trim()}</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Module 4: Specific Logistics Requirements Checklist */}
              <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl">
                <h3 className="text-xs font-black uppercase tracking-widest text-orange-400 mb-6 flex items-center justify-between border-b border-stone-800 pb-4">
                  <span className="flex items-center gap-2"><CheckSquare size={16}/> 4. Specific Logistics Checklist</span>
                  <span className="text-[10px] text-stone-400 italic">Select specific audio, video, lighting & catering setup</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {REQUIREMENTS.filter(req => {
                    // Only show Inauguration Lamp when Auditorium is selected
                    if (req.id === 'lamp') {
                      return selectedVenues.some(v => v.toLowerCase().includes('auditorium'));
                    }
                    return true;
                  }).map((req) => {
                    const isChecked = watch(`req_${req.id}`);
                    return (
                      <div key={req.id} className={`p-3.5 rounded-2xl border transition-all ${isChecked ? 'bg-stone-900 border-orange-500 shadow-md' : 'bg-stone-900/40 border-stone-800 hover:border-stone-700'}`}>
                        <label className="flex items-center gap-3 cursor-pointer">
                          <input type="checkbox" {...register(`req_${req.id}`)} className="w-4 h-4 accent-orange-500 rounded shrink-0" />
                          <span className={`text-xs font-bold leading-tight ${isChecked ? 'text-white' : 'text-stone-300'}`}>{req.label}</span>
                          {req.icon && <span className={`ml-auto shrink-0 ${isChecked ? 'text-orange-400' : 'text-stone-600'}`}>{req.icon}</span>}
                        </label>

                        {req.hasDetails && isChecked && (
                          <input {...register(`details_${req.id}`)} placeholder="Specify details (e.g., number of VIP chairs, table arrangement)..." className="w-full mt-3 bg-stone-950 border border-orange-500/40 p-2.5 rounded-xl text-xs outline-none text-white placeholder-stone-500 focus:border-orange-400 transition-colors" />
                        )}

                        {(req.id === 'liveStream' || req.id === 'videoRec' || req.id === 'photography') && isChecked && (
                          <div className="mt-3 pt-2.5 border-t border-orange-500/30 space-y-2">
                            <div className="flex items-center justify-between">
                              <label className="text-[10px] font-black text-orange-400 uppercase tracking-widest flex items-center gap-1">
                                <Video size={12}/> Media Department Routing
                              </label>
                              <a 
                                href="https://mediahub-murex.vercel.app/" 
                                target="_blank" 
                                rel="noreferrer" 
                                className="text-[10px] text-amber-400 hover:text-white underline font-bold flex items-center gap-1"
                              >
                                <span>Media Hub Portal</span> <ExternalLink size={10}/>
                              </a>
                            </div>

                            {req.id === 'liveStream' && (
                              <input 
                                type="url" 
                                {...register("youtube_live_url")} 
                                placeholder="Pre-scheduled YouTube Link: https://youtube.com/..." 
                                className="w-full bg-stone-950 border border-orange-500/50 p-2 rounded-xl text-xs outline-none text-white placeholder-stone-500 focus:border-orange-400 transition-colors" 
                              />
                            )}

                            <label className="flex items-center gap-2 text-[11px] text-stone-300 font-semibold cursor-pointer pt-1">
                              <input 
                                type="checkbox" 
                                checked={isOwnMediaTeam} 
                                onChange={(e) => setIsOwnMediaTeam(e.target.checked)} 
                                className="w-3.5 h-3.5 accent-amber-500 rounded" 
                              />
                              <span>Bring Own / External Media Team</span>
                            </label>

                            {isOwnMediaTeam && (
                              <input 
                                type="text" 
                                value={ownMediaTeamDetails} 
                                onChange={(e) => setOwnMediaTeamDetails(e.target.value)} 
                                placeholder="Specify external team name, lead photographer & contact..." 
                                className="w-full bg-stone-950 border border-amber-500/50 p-2 rounded-xl text-xs outline-none text-white placeholder-stone-500" 
                              />
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {!selectedVenues.some(v => v.toLowerCase().includes('auditorium')) && (
                    <div className="col-span-full p-2.5 bg-stone-900/50 border border-stone-800 rounded-xl text-[10px] text-stone-400 italic">
                      💡 Note: <b>"Inauguration Lamp"</b> option automatically enables when Auditorium is selected above.
                    </div>
                  )}
                </div>

                {/* Conditional Stage Layout & Event Flow Uploaders */}
                {(watch("req_stage") || watch("req_standee") || watch("req_food") || isOwnMediaTeam) && (
                  <div className="mt-6 pt-5 border-t border-stone-800 grid grid-cols-1 md:grid-cols-2 gap-4 animate-fade-in">
                    <div className="p-4 rounded-2xl bg-stone-900/90 border border-amber-500/30 space-y-2">
                      <label className="text-xs font-bold text-amber-300 block uppercase tracking-wider flex items-center gap-1.5">
                        <Layers size={14} className="text-amber-400"/> Stage Design / Seating Layout Plan
                      </label>
                      <p className="text-[10px] text-stone-400">Upload stage diagram or chair/table placement layout (PDF / Image).</p>
                      <input 
                        type="file" 
                        accept=".pdf,.png,.jpg,.jpeg" 
                        onChange={handleStageDesignUpload} 
                        className="text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-600 file:text-white hover:file:bg-amber-700 cursor-pointer bg-stone-950 border border-stone-700 p-2 rounded-xl w-full"
                      />
                      {stageDesignDocName && (
                        <div className="flex items-center gap-2 text-xs text-amber-300 font-bold bg-amber-950/60 px-3 py-1.5 rounded-xl border border-amber-500/30">
                          <CheckCircle2 size={13}/>
                          <span className="truncate max-w-[200px]">{stageDesignDocName}</span>
                          <button type="button" onClick={() => { setStageDesignDocName(''); setStageDesignDocBase64(''); }} className="text-stone-400 hover:text-red-400 ml-auto text-xs">✕</button>
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-stone-900/90 border border-amber-500/30 space-y-2">
                      <label className="text-xs font-bold text-amber-300 block uppercase tracking-wider flex items-center gap-1.5">
                        <ClipboardList size={14} className="text-amber-400"/> Event Flow / Program Schedule
                      </label>
                      <p className="text-[10px] text-stone-400">Upload schedule itinerary for technician cueing (PDF / Doc).</p>
                      <input 
                        type="file" 
                        accept=".pdf,.doc,.docx" 
                        onChange={handleEventFlowUpload} 
                        className="text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-amber-600 file:text-white hover:file:bg-amber-700 cursor-pointer bg-stone-950 border border-stone-700 p-2 rounded-xl w-full"
                      />
                      {eventFlowDocName && (
                        <div className="flex items-center gap-2 text-xs text-amber-300 font-bold bg-amber-950/60 px-3 py-1.5 rounded-xl border border-amber-500/30">
                          <CheckCircle2 size={13}/>
                          <span className="truncate max-w-[200px]">{eventFlowDocName}</span>
                          <button type="button" onClick={() => { setEventFlowDocName(''); setEventFlowDocBase64(''); }} className="text-stone-400 hover:text-red-400 ml-auto text-xs">✕</button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Module 5: Budget Document, Event Flex & Media Lab Gate Pass */}
              <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
                <div>
                  <h3 className="text-xs font-black uppercase tracking-widest text-orange-400 mb-2 flex items-center gap-2 border-b border-stone-800 pb-3">
                    <FileText size={16}/> 5. Attached Documents & Event Flex Banner
                  </h3>
                  <p className="text-[11px] text-stone-400 mb-4">
                    Upload official financial budget documents, promotional Event Flex Poster, and Media Lab Gate Pass PDF.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {/* Budget Document Upload */}
                  <div className="p-4 rounded-2xl bg-stone-900/70 border border-stone-800 space-y-2.5">
                    <label className="text-xs font-bold text-stone-200 block uppercase tracking-wider flex items-center gap-1.5">
                      <FileText size={14} className="text-emerald-400"/> Budget Document
                    </label>
                    <input 
                      type="file" 
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg" 
                      onChange={handleBudgetFileUpload} 
                      className="text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer bg-stone-950 border border-stone-700 p-2 rounded-xl w-full"
                    />
                    {budgetDocName && (
                      <div className="flex items-center gap-2 text-xs text-emerald-400 font-bold bg-emerald-950/60 px-3 py-1.5 rounded-xl border border-emerald-500/30">
                        <CheckCircle2 size={13}/>
                        <span className="truncate max-w-[150px]">{budgetDocName}</span>
                        <button type="button" onClick={() => { setBudgetDocName(''); setBudgetDocBase64(''); }} className="text-stone-400 hover:text-red-400 ml-auto text-xs">✕</button>
                      </div>
                    )}
                  </div>

                  {/* Event Flex Poster Upload */}
                  <div className="p-4 rounded-2xl bg-stone-900/70 border border-stone-800 space-y-2.5">
                    <label className="text-xs font-bold text-stone-200 block uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles size={14} className="text-orange-400"/> Event Flex Banner
                    </label>
                    <input 
                      type="file" 
                      accept=".png,.jpg,.jpeg,.webp" 
                      onChange={handleEventFlexUpload} 
                      className="text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-orange-500 file:text-white hover:file:bg-orange-600 cursor-pointer bg-stone-950 border border-stone-700 p-2 rounded-xl w-full"
                    />
                    {eventFlexBase64 && (
                      <div className="flex items-center gap-3 bg-stone-950 p-2 rounded-xl border border-orange-500/40">
                        <img src={eventFlexBase64} alt="Flex Preview" className="h-8 w-12 object-cover rounded-lg"/>
                        <span className="text-[11px] text-stone-200 truncate flex-1 font-bold">{eventFlexName || 'Flex Poster'}</span>
                        <button type="button" onClick={() => { setEventFlexName(''); setEventFlexBase64(''); }} className="text-stone-400 hover:text-red-400 text-xs">✕</button>
                      </div>
                    )}
                  </div>

                  {/* Media Lab Gate Pass PDF Upload */}
                  <div className="p-4 rounded-2xl bg-stone-900/70 border border-stone-800 space-y-2.5">
                    <label className="text-xs font-bold text-stone-200 block uppercase tracking-wider flex items-center gap-1.5">
                      <FileCheck size={14} className="text-blue-400"/> Media Lab Gate Pass PDF
                    </label>
                    <input 
                      type="file" 
                      accept=".pdf" 
                      onChange={handleMediaLabGatePassUpload} 
                      className="text-xs text-stone-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer bg-stone-950 border border-stone-700 p-2 rounded-xl w-full"
                    />
                    {mediaLabGatePassName && (
                      <div className="flex items-center gap-2 text-xs text-blue-400 font-bold bg-blue-950/60 px-3 py-1.5 rounded-xl border border-blue-500/30">
                        <CheckCircle2 size={13}/>
                        <span className="truncate max-w-[150px]">{mediaLabGatePassName}</span>
                        <button type="button" onClick={() => { setMediaLabGatePassName(''); setMediaLabGatePassBase64(''); }} className="text-stone-400 hover:text-red-400 ml-auto text-xs">✕</button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Module 6: Faculty Signature Canvas */}
              <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 sm:p-8 shadow-xl">
                <h3 className="text-xs font-black uppercase tracking-widest text-orange-400 mb-4 flex items-center gap-2">
                  <PenTool size={16}/> 6. Faculty Applicant Digital Signature
                </h3>
                <p className="text-[11px] text-stone-400 mb-3">Draw your signature in the box below to authorize this venue booking requisition.</p>

                <div className="h-40 border-2 border-dashed border-stone-700 rounded-2xl relative bg-stone-900 overflow-hidden group hover:border-orange-500/50 transition-colors">
                  <SignatureCanvas ref={facultySigCanvas} penColor="#f97316" canvasProps={{className: 'w-full h-full absolute inset-0'}} />
                  <button type="button" onClick={() => facultySigCanvas.current?.clear()} className="absolute bottom-3 right-3 text-[10px] font-bold text-stone-400 bg-stone-800 px-3 py-1.5 rounded-lg border border-stone-700 hover:text-red-400 transition-colors">
                    Clear
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button type="submit" className="w-full py-5 rounded-2xl font-black text-white bg-gradient-to-r from-orange-500 via-amber-500 to-orange-600 hover:from-orange-600 hover:to-amber-600 shadow-2xl shadow-orange-500/30 hover:-translate-y-1 transition-all active:scale-[0.99] uppercase tracking-widest flex items-center justify-center gap-3 text-sm">
                <Zap size={20}/> Submit Venue Requisition
              </button>
            </form>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 3: SPECIFIC REQUIREMENTS CATALOG */}
        {/* ====================================================================== */}
        {activeTab === 'requirements' && (
          <div className="animate-fade-in-up space-y-6 max-w-6xl mx-auto">
            
            <div className="glass-orange rounded-3xl p-6 sm:p-8 text-stone-900 shadow-3d flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-amber-950 flex items-center gap-2">
                  <CheckSquare size={24} className="text-orange-600"/> Specific Technical & Logistics Requirements Catalog
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-amber-900 mt-1">
                  Explore equipment specs, sound setups, broadcasting tools, lighting, and catering packages available for campus venues.
                </p>
              </div>

              <button onClick={() => setActiveTab('book')} className="bg-stone-900 text-white font-bold text-xs px-5 py-3 rounded-2xl hover:bg-black transition-all shrink-0 flex items-center gap-2 shadow-lg">
                <span>Book Venue Now</span> <ArrowRight size={16}/>
              </button>
            </div>

            {/* Catalog Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {requirementsCatalog.map((cat) => (
                <div key={cat.id} className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl hover:border-orange-500/40 transition-all flex flex-col justify-between">
                  <div>
                    <div className={`p-3 rounded-2xl w-fit mb-4 border ${
                      cat.color === 'orange' ? 'bg-orange-500/20 text-orange-400 border-orange-500/30' :
                      cat.color === 'emerald' ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' :
                      cat.color === 'amber' ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' :
                      'bg-blue-500/20 text-blue-400 border-blue-500/30'
                    }`}>
                      {cat.color === 'orange' ? <Monitor size={24}/> :
                       cat.color === 'emerald' ? <Video size={24}/> :
                       cat.color === 'amber' ? <Utensils size={24}/> :
                       <Mic size={24}/>}
                    </div>
                    <h3 className="text-base font-black text-white uppercase tracking-wider mb-2">{cat.title}</h3>
                    <p className="text-xs text-stone-400 mb-4 leading-relaxed">
                      {cat.description}
                    </p>
                    <ul className="text-xs text-stone-300 space-y-2 border-t border-stone-800 pt-4">
                      {cat.items.map((item, idx) => (
                        <li key={idx} className="flex items-center gap-2">• {item}</li>
                      ))}
                    </ul>
                  </div>

                  {userRole === 'admin' && (
                    <div className="pt-4 mt-4 border-t border-stone-800/80">
                      <button 
                        onClick={() => {
                          setAdminSelectedCatId(cat.id);
                          setAdminCatTitleInput(cat.title);
                          setAdminCatDescInput(cat.description);
                          setActiveTab('admin');
                        }}
                        className="w-full py-2 bg-stone-900 hover:bg-stone-800 text-orange-400 border border-orange-500/30 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Edit3 size={12}/> Edit "{cat.title}" in Admin Console
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 4: ANALYTICS & DEMAND INSIGHTS DASHBOARD */}
        {/* ====================================================================== */}
        {activeTab === 'analytics' && (() => {
          // Dynamic Analytics Calculations for Real Production
          const totalReqs = bookings.length;
          const approvedCount = bookings.filter(b => b.status === 'approved').length;
          const pendingCount = bookings.filter(b => b.status === 'pending' || b.status === 'pending_admin').length;
          
          const dynamicApprovalRate = totalReqs > 0 
            ? ((approvedCount / totalReqs) * 100).toFixed(1) + '%' 
            : '0%';

          // Compute Venue Demand Rankings
          const venueFrequency = {};
          bookings.forEach(b => {
            if (b.venue) {
              const vList = b.venue.split(',').map(s => s.trim()).filter(Boolean);
              vList.forEach(vName => {
                venueFrequency[vName] = (venueFrequency[vName] || 0) + 1;
              });
            }
          });

          const dynamicVenueRankings = Object.keys(venueFrequency).map(vName => {
            const matched = venues.find(v => v.name.toLowerCase() === vName.toLowerCase());
            const count = venueFrequency[vName];
            const pct = totalReqs > 0 ? Math.round((count / totalReqs) * 100) : 0;
            return {
              name: vName,
              capacity: matched ? matched.capacity : 'N/A',
              count,
              percentage: pct
            };
          }).sort((a, b) => b.count - a.count);

          const topVenue = dynamicVenueRankings.length > 0 ? dynamicVenueRankings[0] : null;

          // Compute Peak Time Slot
          const slotFrequency = {};
          bookings.forEach(b => {
            if (b.start_time && b.end_time) {
              const sTime = moment(b.start_time).format('hh:mm A');
              const eTime = moment(b.end_time).format('hh:mm A');
              const slot = `${sTime} - ${eTime}`;
              slotFrequency[slot] = (slotFrequency[slot] || 0) + 1;
            }
          });
          const sortedSlots = Object.entries(slotFrequency).sort((a, b) => b[1] - a[1]);
          const peakSlot = sortedSlots.length > 0 ? sortedSlots[0][0] : 'No Data Yet';
          const peakSlotSub = sortedSlots.length > 0 ? `${sortedSlots[0][1]} requisitions in slot` : 'Awaiting booking trends';

          // Compute Logistics Equipment Demand
          const equipCounts = {};
          REQUIREMENTS.forEach(req => {
            equipCounts[req.label] = 0;
          });

          bookings.forEach(b => {
            if (b.items?.requirements && typeof b.items.requirements === 'object') {
              Object.keys(b.items.requirements).forEach(k => {
                equipCounts[k] = (equipCounts[k] || 0) + 1;
              });
            } else if (b.items && typeof b.items === 'object') {
              Object.keys(b.items).forEach(k => {
                if (equipCounts[k] !== undefined) {
                  equipCounts[k] = (equipCounts[k] || 0) + 1;
                }
              });
            }
          });

          const dynamicEquipRankings = Object.entries(equipCounts)
            .filter(([_, count]) => count > 0)
            .map(([label, count]) => ({
              label,
              count,
              percentage: totalReqs > 0 ? Math.round((count / totalReqs) * 100) : 0
            }))
            .sort((a, b) => b.count - a.count);

          const rankingColors = [
            { text: 'text-orange-400', bg: 'bg-orange-500', pill: 'bg-orange-500/20' },
            { text: 'text-blue-400', bg: 'bg-blue-500', pill: 'bg-blue-500/20' },
            { text: 'text-amber-400', bg: 'bg-amber-500', pill: 'bg-amber-500/20' },
            { text: 'text-emerald-400', bg: 'bg-emerald-500', pill: 'bg-emerald-500/20' },
            { text: 'text-purple-400', bg: 'bg-purple-500', pill: 'bg-purple-500/20' },
            { text: 'text-rose-400', bg: 'bg-rose-500', pill: 'bg-rose-500/20' }
          ];

          return (
            <div className="animate-fade-in-up space-y-6 max-w-6xl mx-auto">
              
              <div className="glass-orange rounded-3xl p-6 sm:p-8 text-stone-900 shadow-3d flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                  <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-amber-950 flex items-center gap-2">
                    <BarChart3 size={24} className="text-orange-600"/> Venue Usage & Demand Analytics Dashboard
                  </h2>
                  <p className="text-xs sm:text-sm font-semibold text-amber-900 mt-1">
                    Real-time production analytics on venue popularity, peak booking hours, demand ratios, and logistics equipment frequency across Vidyalankar Dnyanpeeth Trust.
                  </p>
                </div>
                {totalReqs > 0 && (
                  <div className="bg-amber-950/10 backdrop-blur-md px-4 py-2 rounded-2xl border border-amber-950/20 text-xs font-bold text-amber-950">
                    Live Data: {totalReqs} Active Requisition{totalReqs > 1 ? 's' : ''}
                  </div>
                )}
              </div>

              {/* Metrics KPI Overview */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-stone-950/80 border border-stone-800 p-5 rounded-3xl shadow-xl">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Total Requisitions</span>
                  <span className="text-2xl sm:text-3xl font-black text-white">{totalReqs}</span>
                  <span className="text-[10px] text-emerald-400 font-bold block mt-1">
                    {totalReqs > 0 ? `${approvedCount} approved, ${pendingCount} pending` : 'No requisitions placed yet'}
                  </span>
                </div>

                <div className="bg-stone-950/80 border border-stone-800 p-5 rounded-3xl shadow-xl">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Approval Rate</span>
                  <span className="text-2xl sm:text-3xl font-black text-emerald-400">{dynamicApprovalRate}</span>
                  <span className="text-[10px] text-stone-400 font-bold block mt-1">
                    {totalReqs > 0 ? 'Active campus moderation' : 'Awaiting initial requisitions'}
                  </span>
                </div>

                <div className="bg-stone-950/80 border border-stone-800 p-5 rounded-3xl shadow-xl">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Highest Demand Venue</span>
                  <span className="text-lg font-black text-orange-400 truncate block">
                    {topVenue ? topVenue.name : 'None Recorded'}
                  </span>
                  <span className="text-[10px] text-amber-400 font-bold block mt-1">
                    {topVenue ? `${topVenue.count} bookings (${topVenue.capacity} seats)` : '0 bookings recorded'}
                  </span>
                </div>

                <div className="bg-stone-950/80 border border-stone-800 p-5 rounded-3xl shadow-xl">
                  <span className="text-[10px] font-bold text-stone-400 uppercase tracking-widest block mb-1">Peak Time Slot</span>
                  <span className="text-lg font-black text-blue-400 block truncate">{peakSlot}</span>
                  <span className="text-[10px] text-stone-400 font-bold block mt-1">{peakSlotSub}</span>
                </div>
              </div>

              {/* Visual Charts & Rankings */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                
                {/* Venue Demand Ranking */}
                <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center justify-between border-b border-stone-800 pb-3">
                    <span>Most Demanded Venues</span>
                    <span className="text-[10px] text-orange-400 font-bold">BY BOOKING FREQUENCY</span>
                  </h3>

                  {dynamicVenueRankings.length === 0 ? (
                    <div className="py-12 px-4 text-center space-y-2">
                      <BarChart3 className="mx-auto text-stone-600 mb-2" size={36} />
                      <p className="text-xs font-bold text-stone-300 uppercase tracking-wider">No Venue Demand Data</p>
                      <p className="text-[11px] text-stone-500 max-w-sm mx-auto leading-relaxed">
                        Venue demand percentages and ranking metrics will automatically generate in real-time as requisitions are submitted.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs">
                      {dynamicVenueRankings.slice(0, 6).map((vItem, idx) => {
                        const col = rankingColors[idx % rankingColors.length];
                        return (
                          <div key={vItem.name}>
                            <div className="flex justify-between font-bold text-stone-200 mb-1">
                              <span>{idx + 1}. {vItem.name} {vItem.capacity !== 'N/A' && `(${vItem.capacity} Seats)`}</span>
                              <span className={col.text}>{vItem.percentage}% Demand ({vItem.count})</span>
                            </div>
                            <div className="h-2.5 bg-stone-900 rounded-full overflow-hidden">
                              <div 
                                className={`h-full ${col.bg} rounded-full transition-all duration-500`} 
                                style={{ width: `${Math.max(vItem.percentage, 4)}%` }}
                              ></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Equipment Demand Frequency */}
                <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center justify-between border-b border-stone-800 pb-3">
                    <span>Logistics Equipment Demand</span>
                    <span className="text-[10px] text-blue-400 font-bold">REQUISITION CHECKLIST</span>
                  </h3>

                  {dynamicEquipRankings.length === 0 ? (
                    <div className="py-12 px-4 text-center space-y-2">
                      <LayoutGrid className="mx-auto text-stone-600 mb-2" size={36} />
                      <p className="text-xs font-bold text-stone-300 uppercase tracking-wider">No Logistics Requisitions</p>
                      <p className="text-[11px] text-stone-500 max-w-sm mx-auto leading-relaxed">
                        Equipment frequency metrics will dynamically calculate from incoming requisition requirements checklist.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3 text-xs">
                      {dynamicEquipRankings.slice(0, 6).map((eq, idx) => {
                        const col = rankingColors[idx % rankingColors.length];
                        return (
                          <div key={eq.label} className="flex items-center justify-between p-3 bg-stone-900 rounded-2xl border border-stone-800">
                            <span className="font-bold text-stone-200 truncate pr-2">{eq.label}</span>
                            <span className={`${col.pill} ${col.text} px-3 py-1 rounded-xl text-xs font-black shrink-0`}>
                              {eq.percentage}% ({eq.count} req{eq.count > 1 ? 's' : ''})
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}

        {/* ====================================================================== */}
        {/* TAB 5: VDT AI VENUE ASSISTANT CHATBOT */}
        {/* ====================================================================== */}
        {activeTab === 'chatbot' && (
          <div className="animate-fade-in-up space-y-6 max-w-4xl mx-auto">
            
            <div className="glass-orange rounded-3xl p-6 sm:p-8 text-stone-900 shadow-3d flex items-center justify-between gap-4">
              <div>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight text-amber-950 flex items-center gap-2">
                  <Bot size={24} className="text-purple-700"/> VDT AI Campus Venue Assistant
                </h2>
                <p className="text-xs sm:text-sm font-semibold text-amber-900 mt-1">
                  Ask capacity questions like <em>"Can 200 people seat in auditorium?"</em> or inquiry technical AV specs for any venue.
                </p>
              </div>
            </div>

            {/* Quick Suggestion Chips */}
            <div className="flex flex-wrap gap-2">
              <button 
                onClick={() => handleSendChatMessage("Can 200 people seat in auditorium?")} 
                className="bg-stone-950 border border-purple-500/30 text-purple-300 hover:bg-purple-900/30 text-xs px-3.5 py-2 rounded-xl font-bold transition-all"
              >
                💡 "Can 200 people seat in auditorium?"
              </button>
              <button 
                onClick={() => handleSendChatMessage("Which venues have seating for 150+ people?")} 
                className="bg-stone-950 border border-purple-500/30 text-purple-300 hover:bg-purple-900/30 text-xs px-3.5 py-2 rounded-xl font-bold transition-all"
              >
                💡 "Which venues have seating for 150+ people?"
              </button>
              <button 
                onClick={() => handleSendChatMessage("What tech is in Board Room 7th Floor?")} 
                className="bg-stone-950 border border-purple-500/30 text-purple-300 hover:bg-purple-900/30 text-xs px-3.5 py-2 rounded-xl font-bold transition-all"
              >
                💡 "What tech is in Board Room 7th Floor?"
              </button>
            </div>

            {/* Chat Box Container */}
            <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-2xl flex flex-col h-[480px]">
              
              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto custom-scrollbar space-y-4 pr-2">
                {chatMessages.map((msg, index) => (
                  <div key={index} className={`flex gap-3 ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
                    {msg.sender === 'bot' && (
                      <div className="w-8 h-8 rounded-full bg-purple-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                        <Bot size={16}/>
                      </div>
                    )}
                    <div className={`p-4 rounded-2xl max-w-lg text-xs leading-relaxed font-medium whitespace-pre-line ${msg.sender === 'user' ? 'bg-orange-500 text-white rounded-br-none' : 'bg-stone-900 text-stone-200 border border-stone-800 rounded-bl-none'}`}>
                      {msg.text}
                    </div>
                  </div>
                ))}
              </div>

              {/* Chat Input Bar */}
              <div className="mt-4 pt-4 border-t border-stone-800 flex items-center gap-3">
                <input 
                  type="text" 
                  value={chatInput} 
                  onChange={(e) => setChatInput(e.target.value)} 
                  onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()} 
                  placeholder="Ask a question e.g. 'Can 200 people seat in auditorium?'..." 
                  className="flex-1 bg-stone-900 border border-stone-700 px-4 py-3 rounded-2xl text-xs text-white outline-none focus:border-purple-500 transition-colors" 
                />
                <button 
                  onClick={() => handleSendChatMessage()} 
                  className="bg-purple-600 hover:bg-purple-700 text-white font-bold px-5 py-3 rounded-2xl text-xs flex items-center gap-2 shadow-lg shadow-purple-600/30 transition-all"
                >
                  <span>Send</span> <Send size={14}/>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 6: MODERATOR REVIEW PORTAL */}
        {/* ====================================================================== */}
        {activeTab === 'moderator' && (userRole === 'moderator' || userRole === 'admin') && (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            <div className="bg-blue-950/40 border border-blue-500/30 rounded-3xl p-6 text-stone-100 shadow-xl">
              <h2 className="text-xl font-black uppercase tracking-tight text-blue-300 flex items-center gap-2">
                <UserCheck size={22} className="text-blue-400"/> Department Moderator Review & Verification Portal
              </h2>
              <p className="text-xs text-blue-200/80 mt-1">
                Moderators review faculty venue requisitions, verify technical logistics, inspect attached budget documents, draw Moderator Digital Signatures, and forward to Admin.
              </p>
            </div>

            <div className="space-y-4">
              {pendingModeratorBookings.map((b) => (
                <div key={b.id} className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl space-y-6">
                  
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-800 pb-4">
                    <div>
                      <span className="bg-orange-500/20 text-orange-400 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                        {b.institute} - Pending Moderator Review
                      </span>
                      <h3 className="text-lg font-black text-white">{b.event_name}</h3>
                      <p className="text-xs text-stone-400 mt-0.5">Faculty Coordinator: <strong className="text-stone-200">{b.coordinator}</strong> ({b.user_email})</p>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button 
                        onClick={() => handleOpenReqEditModal(b)} 
                        className={`flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl transition-all border ${theme === 'light' ? 'bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200' : 'bg-amber-500/20 text-amber-400 border-amber-500/30 hover:bg-amber-500/30'}`}
                      >
                        <Sliders size={14}/> Modify Logistics Requirements
                      </button>

                      <button 
                        onClick={() => setEditingBooking({ ...b })} 
                        className={`flex items-center gap-1.5 text-xs font-bold px-3.5 py-2 rounded-xl transition-all border ${theme === 'light' ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100' : 'bg-stone-800 text-stone-200 border-stone-700 hover:bg-stone-700'}`}
                      >
                        <Edit3 size={14}/> Edit Requisition Details
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                    <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-amber-50/90 border-amber-200 text-amber-950' : 'bg-stone-900/60 border-stone-800 text-white'}`}>
                      <span className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>Allocated Venues</span>
                      <span className="font-bold">{b.venue}</span>
                    </div>

                    {b.classroom_lab_details && (
                      <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-amber-50/90 border-amber-200 text-amber-950' : 'bg-stone-900/60 border-stone-800 text-white'}`}>
                        <span className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>Classroom / Lab Spec</span>
                        <span className="font-bold text-orange-400">{b.classroom_lab_details}</span>
                      </div>
                    )}

                    <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-amber-50/90 border-amber-200 text-amber-950' : 'bg-stone-900/60 border-stone-800 text-white'}`}>
                      <span className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>Timing (IST)</span>
                      <span className="font-bold">{moment(b.start_time).format('D MMM YYYY, h:mm A')} - {moment(b.end_time).format('h:mm A')}</span>
                    </div>
                  </div>

                  {/* Attached Budget Document */}
                  {b.budget_doc_url && (
                    <div className="p-3.5 rounded-2xl border flex items-center justify-between gap-2 bg-emerald-950/30 border-emerald-500/30 text-xs">
                      <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                        <FileText size={15}/> Attached Event Budget: <strong>{b.budget_doc_name || 'Document'}</strong>
                      </span>
                      <a href={b.budget_doc_url} download={b.budget_doc_name || 'Budget_Document'} className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-md">
                        <Download size={13}/> Download & Review
                      </a>
                    </div>
                  )}

                  {b.modification_reason && (
                    <div className={`p-3.5 rounded-2xl border text-xs ${theme === 'light' ? 'bg-amber-100/90 border-amber-300 text-amber-950' : 'bg-amber-950/30 border-amber-500/30 text-amber-200'}`}>
                      <strong className="text-orange-500 font-bold">Requirement Modification Note:</strong> {b.modification_reason} (by {b.modified_by || 'Moderator'})
                    </div>
                  )}

                  <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-amber-50/70 border-amber-200' : 'bg-stone-900/40 border-stone-800'}`}>
                    <span className={`text-[10px] font-bold uppercase block mb-2 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Requested Logistics</span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {b.items?.requirements ? Object.entries(b.items.requirements).map(([k, v]) => (
                        <div key={k} className={`flex items-center gap-2 p-2 rounded-xl border ${theme === 'light' ? 'bg-white border-amber-200 text-amber-950' : 'bg-stone-900 border-stone-800 text-stone-300'}`}>
                          <CheckCircle2 size={12} className="text-blue-500 shrink-0"/>
                          <span><strong>{k}:</strong> {v}</span>
                        </div>
                      )) : <p className="text-stone-500">Standard venue setup</p>}
                    </div>
                  </div>

                  {b.signature_url && (
                    <div className={`p-3.5 rounded-2xl border flex items-center gap-4 ${theme === 'light' ? 'bg-amber-50 border-amber-200' : 'bg-stone-900/60 border-stone-800'}`}>
                      <span className={`text-[10px] font-bold uppercase ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Faculty Signature:</span>
                      <img src={b.signature_url} alt="Faculty Sig" className="h-10 w-auto bg-white/80 p-1 rounded-lg border border-amber-300"/>
                    </div>
                  )}

                  <div className={`border p-5 rounded-2xl space-y-4 ${theme === 'light' ? 'bg-amber-50/90 border-blue-300' : 'bg-blue-950/20 border-blue-500/20'}`}>
                    <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center gap-2 ${theme === 'light' ? 'text-blue-900' : 'text-blue-300'}`}>
                      <PenTool size={14}/> Moderator Signature & Review Remarks
                    </h4>

                    <input 
                      id={`mod-notes-${b.id}`} 
                      placeholder="Add moderator remarks / review notes..." 
                      className={`w-full p-3 rounded-xl text-xs outline-none border transition-colors ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950 focus:border-blue-500' : 'bg-stone-900 border-stone-700 text-white focus:border-blue-500'}`} 
                    />

                    <div className="h-28 border-2 border-dashed border-blue-500/40 rounded-xl relative bg-stone-900 overflow-hidden">
                      <SignatureCanvas ref={moderatorSigCanvas} penColor="#3b82f6" canvasProps={{className: 'w-full h-full absolute inset-0'}} />
                      <button type="button" onClick={() => moderatorSigCanvas.current?.clear()} className="absolute bottom-2 right-2 text-[9px] font-bold text-stone-400 bg-stone-800 px-2.5 py-1 rounded-md border border-stone-700">Clear</button>
                    </div>

                    <div className="flex flex-wrap gap-3 justify-end pt-2">
                      <button onClick={() => handleRejectBooking(b.id)} className="px-4 py-2.5 rounded-xl text-xs font-bold text-red-500 bg-red-500/10 border border-red-500/30 hover:bg-red-500/20">
                        Reject
                      </button>

                      <button onClick={() => handleModeratorApprove(b)} className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 shadow-md flex items-center gap-2">
                        <UserCheck size={16}/> Endorse & Forward to Admin
                      </button>

                      <button onClick={() => handleModeratorDirectFinalApprove(b)} className="px-6 py-2.5 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/30 flex items-center gap-2">
                        <CheckCircle2 size={16}/> Final Approve & Issue Gate Pass
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {pendingModeratorBookings.length === 0 && (
                <div className={`text-center py-20 rounded-3xl border border-dashed ${theme === 'light' ? 'bg-amber-100/60 border-amber-300 text-amber-900/60' : 'bg-stone-950/60 border-stone-800 text-stone-400'}`}>
                  <UserCheck size={36} className="mx-auto mb-3 opacity-60 text-blue-500"/>
                  <p className="font-bold text-sm">No pending moderator requisitions.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 7: ADMIN CONSOLE & ACCESS CONTROL / ROLE MANAGER */}
        {/* ====================================================================== */}
        {activeTab === 'admin' && userRole === 'admin' && (
          <div className="animate-fade-in-up space-y-8 max-w-5xl mx-auto">
            
            {/* Section 0: BULK DOWNLOAD & REQUISITION AUDIT EXPORT SUITE */}
            <div className={`rounded-3xl p-6 shadow-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${theme === 'light' ? 'bg-gradient-to-r from-amber-200/90 via-orange-100 to-amber-100 border-amber-300' : 'bg-stone-950/90 border-stone-800'}`}>
              <div>
                <h3 className={`text-base font-black uppercase tracking-tight flex items-center gap-2 ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                  <Download size={18} className="text-orange-500"/> Bulk Requisition Exports & Master Register
                </h3>
                <p className={`text-xs mt-0.5 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                  Export all booking data, logistics specs, budget documents, and approval histories in one click.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button 
                  onClick={handleBulkExportCSV}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <FileText size={14}/> <span>Bulk Export CSV</span>
                </button>
                <button 
                  onClick={handleBulkExportPDF}
                  className="px-4 py-2.5 bg-orange-600 hover:bg-orange-700 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <Download size={14}/> <span>Master PDF Register</span>
                </button>
              </div>
            </div>

            {/* Section 0.5: V-OFFICE AUTHORIZED ALLOWLIST & POST-QUANTUM CRYPTOGRAPHY GUARD */}
            <div className={`rounded-3xl p-6 sm:p-8 shadow-xl border space-y-6 ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950/90 border-stone-800 text-white'}`}>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div className="flex items-center gap-3">
                  <span className="bg-gradient-to-br from-emerald-600 to-cyan-600 text-white p-2.5 rounded-2xl shadow-md">
                    <KeyRound size={20}/>
                  </span>
                  <div>
                    <h3 className={`text-lg font-black uppercase tracking-tight ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                      V-Office Authorized Portal Allowlist &amp; Post-Quantum Security
                    </h3>
                    <p className={`text-xs ${theme === 'light' ? 'text-amber-900/75' : 'text-stone-400'}`}>
                      Whitelist institutional accounts like V-Office to block unlisted users. All sessions &amp; bookings are sealed with NIST ML-KEM-768 + ML-DSA-65.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={handleToggleStrictMode}
                    disabled={allowlistBusy}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider border transition-all flex items-center gap-2 cursor-pointer ${
                      strictAllowlist
                        ? 'bg-emerald-600/20 text-emerald-400 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                    }`}
                  >
                    <Lock size={14}/>
                    {strictAllowlist ? 'Strict V-Office Allowlist: ON' : 'Open Domain Mode: ON'}
                  </button>
                  <button
                    type="button"
                    onClick={handleRefreshAllowlist}
                    disabled={allowlistBusy}
                    className="px-3 py-2 rounded-xl text-xs font-bold border border-stone-700 bg-stone-900 text-stone-200 hover:bg-stone-800 cursor-pointer flex items-center gap-1.5"
                  >
                    <RefreshCw size={13}/> Sync
                  </button>
                </div>
              </div>

              {quantumStatus && (
                <div className={`p-3.5 rounded-2xl border text-xs flex flex-wrap items-center justify-between gap-2 ${theme === 'light' ? 'bg-white border-emerald-300 text-emerald-950' : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'}`}>
                  <div className="flex items-center gap-2 font-bold">
                    <ShieldCheck size={16} className="text-emerald-400 shrink-0"/>
                    <span>
                      Active Cryptography: {quantumStatus.standards?.kem} + {quantumStatus.standards?.signature} + {quantumStatus.standards?.symmetric}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] opacity-80">
                    KEM: {quantumStatus.keyFingerprints?.kem} &bull; DSA: {quantumStatus.keyFingerprints?.dsa}
                  </span>
                </div>
              )}

              {allowlistFeedback && (
                <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-xs font-bold text-amber-300">
                  {allowlistFeedback}
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <form onSubmit={handleAddAllowlistSingle} className={`p-4 rounded-2xl border space-y-3 ${theme === 'light' ? 'bg-white border-amber-200' : 'bg-stone-900/80 border-stone-800'}`}>
                  <h4 className="text-xs font-black uppercase tracking-wider">Authorize Individual Institutional User</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="email"
                      value={allowlistEmailInput}
                      onChange={(e) => setAllowlistEmailInput(e.target.value)}
                      placeholder="name@vsit.edu.in"
                      required
                      className={`p-2.5 rounded-xl text-xs font-semibold border outline-none ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                    <input
                      type="text"
                      value={allowlistNameInput}
                      onChange={(e) => setAllowlistNameInput(e.target.value)}
                      placeholder="Full Name"
                      className={`p-2.5 rounded-xl text-xs font-semibold border outline-none ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                    <select
                      value={allowlistRoleInput}
                      onChange={(e) => setAllowlistRoleInput(e.target.value)}
                      className={`p-2.5 rounded-xl text-xs font-bold border outline-none ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    >
                      {ROLE_OPTIONS.filter(opt => opt.value !== 'admin' || isMasterAdmin(userEmail)).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={allowlistDeptInput}
                      onChange={(e) => setAllowlistDeptInput(e.target.value)}
                      placeholder="Department (e.g. B.Sc IT)"
                      className={`p-2.5 rounded-xl text-xs font-semibold border outline-none ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={allowlistBusy}
                    className="w-full py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                  >
                    Authorize Account in V-Office Allowlist
                  </button>
                </form>

                <div className={`p-4 rounded-2xl border space-y-3 ${theme === 'light' ? 'bg-white border-amber-200' : 'bg-stone-900/80 border-stone-800'}`}>
                  <h4 className="text-xs font-black uppercase tracking-wider">Bulk Roster Import (Comma / Newline Emails)</h4>
                  <textarea
                    rows={3}
                    value={allowlistBulkInput}
                    onChange={(e) => setAllowlistBulkInput(e.target.value)}
                    placeholder="faculty1@vsit.edu.in, hod.cs@vsit.edu.in"
                    className={`w-full p-2.5 rounded-xl text-xs font-mono border outline-none ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                  />
                  <button
                    type="button"
                    onClick={handleImportBulkAllowlist}
                    disabled={allowlistBusy}
                    className="w-full py-2.5 bg-stone-800 hover:bg-stone-700 text-white font-black text-xs uppercase tracking-wider rounded-xl cursor-pointer"
                  >
                    Import Allowlist Batch
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto max-h-72 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={`border-b ${theme === 'light' ? 'border-amber-300/80 text-amber-950' : 'border-stone-800 text-stone-400'}`}>
                      <th className="pb-2.5 font-black uppercase">Authorized User</th>
                      <th className="pb-2.5 font-black uppercase">Department / Role</th>
                      <th className="pb-2.5 font-black uppercase">Access State</th>
                      <th className="pb-2.5 font-black uppercase text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${theme === 'light' ? 'divide-amber-200' : 'divide-stone-800/80'}`}>
                    {allowlistEntries.map((entry) => {
                      const entryEmail = (entry.email || '').toLowerCase();
                      const isSuspended = entry.status === 'suspended';
                      return (
                        <tr key={entryEmail} className="hover:bg-amber-500/5">
                          <td className="py-2.5">
                            <div className="font-bold">{entry.full_name || entryEmail}</div>
                            <div className="text-[10px] text-stone-500 font-mono">{entryEmail}</div>
                          </td>
                          <td className="py-2.5">
                            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-lg bg-stone-800 text-stone-200">
                              {(entry.role || 'faculty').toUpperCase()}
                            </span>
                            {entry.department && <span className="ml-2 text-[10px] text-stone-400">{entry.department}</span>}
                          </td>
                          <td className="py-2.5">
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-lg ${isSuspended ? 'bg-red-500/20 text-red-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                              {isSuspended ? 'SUSPENDED' : 'AUTHORIZED'}
                            </span>
                          </td>
                          <td className="py-2.5 text-right space-x-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await updateAllowlistEntryApi({ email: entryEmail, status: isSuspended ? 'active' : 'suspended' });
                                await handleRefreshAllowlist();
                              }}
                              className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-stone-800 hover:bg-stone-700 text-white cursor-pointer"
                            >
                              {isSuspended ? 'Activate' : 'Suspend'}
                            </button>
                            {!isMasterAdmin(entryEmail) && entryEmail !== userEmail?.toLowerCase() && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await removeAllowlistEntryApi(entryEmail);
                                  await handleRefreshAllowlist();
                                }}
                                className="px-2 py-1 rounded-lg text-[10px] font-bold text-red-400 hover:bg-red-500/10 cursor-pointer"
                              >
                                Remove
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {allowlistEntries.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-6 text-center text-xs text-stone-500">
                          No entries listed yet. Add institutional emails above or toggle Strict Allowlist.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Section 1: USER ACCESS CONTROL & RIGHTS MANAGEMENT */}
            <div className={`rounded-3xl p-6 sm:p-8 shadow-xl border ${theme === 'light' ? 'bg-gradient-to-br from-amber-100/90 via-amber-50 to-orange-100/80 border-amber-300 text-amber-950' : 'bg-stone-950/90 border-stone-800 text-white'}`}>
              <div className="border-b border-amber-500/20 pb-4 mb-6">
                <div className="flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-2">
                    <span className="bg-gradient-to-r from-emerald-600 to-teal-600 text-white p-2 rounded-xl shadow-md">
                      <ShieldCheck size={20} />
                    </span>
                    <div>
                      <h3 className={`text-lg font-black uppercase tracking-tight ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                        User Access Control & Rights Management
                      </h3>
                      <p className={`text-xs font-semibold ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                        Manage department moderators, administrators, and faculty booking permissions.
                      </p>
                    </div>
                  </div>

                  {isMasterAdmin(userEmail) && (
                    <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] font-black uppercase tracking-wider px-3 py-1 rounded-xl flex items-center gap-1.5 shadow-sm">
                      👑 Master Admin Superuser Active
                    </span>
                  )}
                </div>
              </div>

              {/* Add New Outlook User Form */}
              <form onSubmit={handleAddUserRole} className={`p-5 rounded-2xl border mb-6 ${theme === 'light' ? 'bg-white/90 border-amber-200 shadow-sm' : 'bg-stone-900/80 border-stone-800'}`}>
                <h4 className={`text-xs font-black uppercase tracking-wider mb-3 ${theme === 'light' ? 'text-amber-950' : 'text-stone-200'}`}>
                  Grant / Assign New Role Rights
                </h4>
                
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Institute Email / Username</label>
                    <input 
                      type="text" 
                      value={newUserEmailInput} 
                      onChange={(e) => setNewUserEmailInput(e.target.value)} 
                      placeholder="e.g. user@vsit.edu.in or firstname.lastname" 
                      className={`w-full p-2.5 rounded-xl text-xs outline-none border font-semibold ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950 focus:border-amber-500' : 'bg-stone-950 border-stone-700 text-white focus:border-orange-500'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Full Name / Designation</label>
                    <input 
                      type="text" 
                      value={newUserNameInput} 
                      onChange={(e) => setNewUserNameInput(e.target.value)} 
                      placeholder="e.g. Faculty Member / Coordinator" 
                      className={`w-full p-2.5 rounded-xl text-xs outline-none border font-semibold ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950 focus:border-amber-500' : 'bg-stone-950 border-stone-700 text-white focus:border-orange-500'}`}
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Assigned Role / Department</label>
                    <select 
                      value={newUserRoleInput} 
                      onChange={(e) => setNewUserRoleInput(e.target.value)} 
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    >
                      {ROLE_OPTIONS.filter(opt => opt.value !== 'admin' || isMasterAdmin(userEmail)).map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <button 
                  type="submit" 
                  className="mt-3 w-full py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Plus size={16}/> Grant Role / Department Rights to User
                </button>
              </form>

              {/* Registered Users Table */}
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className={`border-b ${theme === 'light' ? 'border-amber-300/80 text-amber-950' : 'border-stone-800 text-stone-400'}`}>
                      <th className="pb-3 font-black uppercase tracking-wider">User / Outlook ID</th>
                      <th className="pb-3 font-black uppercase tracking-wider">Role Status</th>
                      <th className="pb-3 font-black uppercase tracking-wider text-right">Assign Department / Role</th>
                    </tr>
                  </thead>
                  <tbody className={`divide-y ${theme === 'light' ? 'divide-amber-200' : 'divide-stone-800/80'}`}>
                    {Object.entries(userRolesRegistry).map(([email, user]) => {
                      const isTargetMaster = isMasterAdmin(email);
                      const canEditTarget = canModifyRole(userEmail, email);

                      return (
                        <tr key={email} className="hover:bg-amber-500/5 transition-colors">
                          <td className="py-3">
                            <div className="flex items-center gap-2">
                              <span className={`font-bold block ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>{user.name || email}</span>
                              {isTargetMaster && (
                                <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">Master</span>
                              )}
                            </div>
                            <span className={`text-[10px] ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>{email}</span>
                          </td>
                          <td className="py-3">
                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider border ${
                              isTargetMaster
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 font-black'
                                : user.role === 'admin' 
                                ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                                : user.role === 'moderator' 
                                ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30' 
                                : user.role === 'department_head'
                                ? 'bg-teal-500/20 text-teal-400 border border-teal-500/30'
                                : user.role === 'technician'
                                ? 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                                : user.role === 'it_technician'
                                ? 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/30'
                                : user.role === 'fm_technician'
                                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                                : user.role === 'media_technician'
                                ? 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
                                : user.role === 'events_incharge'
                                ? 'bg-pink-500/20 text-pink-400 border border-pink-500/30'
                                : 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                            }`}>
                              {isTargetMaster ? '👑 MASTER ADMIN' :
                               user.role === 'it_technician' ? '💻 IT TECHNICIAN' :
                               user.role === 'fm_technician' ? '⚡ FM TECHNICIAN' :
                               user.role === 'media_technician' ? '🎥 MEDIA TECHNICIAN' :
                               user.role === 'department_head' ? '🏛️ DEPT HEAD' :
                               user.role === 'events_incharge' ? '🎪 EVENTS INCHARGE' :
                               (user.role || 'faculty').toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            {canEditTarget ? (
                              <div className="flex items-center justify-end gap-1.5 flex-wrap">
                                <select 
                                  value={user.role || 'faculty'} 
                                  onChange={(e) => handleUpdateRole(email, e.target.value)}
                                  className={`text-[10px] font-bold p-1 rounded-lg border outline-none cursor-pointer ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                                >
                                  {ROLE_OPTIONS.filter(opt => opt.value !== 'admin' || isMasterAdmin(userEmail)).map(opt => (
                                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                                  ))}
                                </select>
                                {!isTargetMaster && (
                                  <button onClick={() => handleRemoveRole(email)} className="text-[10px] font-bold p-1 text-red-500 hover:bg-red-500/10 rounded-lg cursor-pointer" title="Revoke Role Rights">
                                    <Trash2 size={13}/>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <span className="text-[10px] text-stone-500 italic">Protected (Master Admin Only)</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Active User Profiles Registry (Admin Protected) */}
              <div className="mt-8 pt-6 border-t border-amber-500/20">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h4 className={`text-sm font-black uppercase tracking-wider ${theme === 'light' ? 'text-amber-950' : 'text-stone-200'}`}>
                      Verified User Records & Campus Profiles
                    </h4>
                    <p className={`text-[11px] ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                      User details locked upon first login. Only Admins can modify department, designation, and contact records.
                    </p>
                  </div>
                  <span className="bg-emerald-500/20 text-emerald-600 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-xl">
                    Admin Protected
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className={`border-b ${theme === 'light' ? 'border-amber-300/80 text-amber-950' : 'border-stone-800 text-stone-400'}`}>
                        <th className="pb-3 font-black uppercase tracking-wider">Faculty / User</th>
                        <th className="pb-3 font-black uppercase tracking-wider">Institute & Dept</th>
                        <th className="pb-3 font-black uppercase tracking-wider">Contact & ID</th>
                        <th className="pb-3 font-black uppercase tracking-wider text-right">Admin Action</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y ${theme === 'light' ? 'divide-amber-200' : 'divide-stone-800/80'}`}>
                      {Object.entries(userProfiles).length > 0 ? (
                        Object.entries(userProfiles).map(([email, prof]) => (
                          <tr key={email} className="hover:bg-amber-500/5 transition-colors">
                            <td className="py-3">
                              <span className={`font-bold block ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>{prof.name || email}</span>
                              <span className={`text-[10px] ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>{email}</span>
                            </td>
                            <td className="py-3">
                              <span className="font-bold text-orange-500">{prof.institute || 'VSIT'}</span>
                              <span className={`block text-[10px] ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>{prof.department || 'N/A'}</span>
                            </td>
                            <td className="py-3">
                              <span className={`font-semibold block ${theme === 'light' ? 'text-amber-950' : 'text-stone-300'}`}>{prof.contact || 'N/A'}</span>
                              <span className={`text-[10px] font-mono ${theme === 'light' ? 'text-amber-900/60' : 'text-stone-500'}`}>{prof.employeeId || 'N/A'}</span>
                            </td>
                            <td className="py-3 text-right">
                              <button 
                                onClick={() => setAdminEditingProfileModal({ ...prof, email })}
                                className="text-[11px] font-bold px-3 py-1.5 bg-orange-500/10 text-orange-500 border border-orange-500/30 rounded-xl hover:bg-orange-500/20 transition-all inline-flex items-center gap-1"
                              >
                                <Edit3 size={12}/> Edit Details
                              </button>
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={4} className="py-4 text-center text-stone-500 font-semibold">
                            No submitted user profiles yet. Profiles will appear automatically when users log in.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>

            {/* Section 2: Final Approval Stamping Console */}
            <div className={`border rounded-3xl p-6 shadow-xl ${theme === 'light' ? 'bg-amber-100/90 border-emerald-400 text-amber-950' : 'bg-emerald-950/40 border-emerald-500/30 text-stone-100'}`}>
              <h2 className={`text-xl font-black uppercase tracking-tight flex items-center gap-2 ${theme === 'light' ? 'text-emerald-950' : 'text-emerald-300'}`}>
                <ShieldCheck size={22} className="text-emerald-500"/> Admin Final Stamping & Seal Console
              </h2>
              <p className={`text-xs mt-1 ${theme === 'light' ? 'text-emerald-900/80' : 'text-emerald-200/80'}`}>
                Final approval console for Vidyalankar Dnyanpeeth Trust. Review moderator notes, inspect budget documents, apply Admin Digital Signatures, and affix the Official Date Stamp.
              </p>
            </div>

            <div className="space-y-4">
              {pendingAdminBookings.map((b) => (
                <div key={b.id} className={`border rounded-3xl p-6 shadow-xl space-y-6 ${theme === 'light' ? 'bg-amber-50/90 border-amber-300' : 'bg-stone-950/80 border-stone-800'}`}>
                  
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-amber-500/20 pb-4">
                    <div>
                      <span className="bg-amber-500/20 text-amber-600 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                        {b.institute} - Pending Final Admin Seal
                      </span>
                      <h3 className={`text-lg font-black ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>{b.event_name}</h3>
                      <p className={`text-xs mt-0.5 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                        Faculty: <strong>{b.coordinator}</strong> | Venue: <strong className="text-orange-500">{b.venue}</strong>
                        {b.classroom_lab_details && <span className="ml-2">| Class/Lab: <strong className="text-amber-400">{b.classroom_lab_details}</strong></span>}
                      </p>
                    </div>

                    <span className="bg-blue-500/20 text-blue-600 border border-blue-500/30 px-3 py-1 rounded-xl text-xs font-bold flex items-center gap-1.5">
                      <UserCheck size={14}/> Verified by Moderator ({b.moderator_name})
                    </span>
                  </div>

                  {/* Attached Budget Document */}
                  {b.budget_doc_url && (
                    <div className="p-3.5 rounded-2xl border flex items-center justify-between gap-2 bg-emerald-950/30 border-emerald-500/30 text-xs">
                      <span className="text-emerald-300 font-bold flex items-center gap-1.5">
                        <FileText size={15}/> Attached Event Budget: <strong>{b.budget_doc_name || 'Document'}</strong>
                      </span>
                      <a href={b.budget_doc_url} download={b.budget_doc_name || 'Budget_Document'} className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-1 shadow-md">
                        <Download size={13}/> Download & Review
                      </a>
                    </div>
                  )}

                  {b.moderator_notes && (
                    <div className={`p-4 rounded-2xl text-xs border ${theme === 'light' ? 'bg-blue-50 border-blue-200 text-blue-950' : 'bg-blue-950/30 border-blue-500/20 text-blue-200'}`}>
                      <strong>Moderator Remarks:</strong> {b.moderator_notes}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {b.signature_url && (
                      <div className={`p-3 rounded-2xl border ${theme === 'light' ? 'bg-white border-amber-200' : 'bg-stone-900/60 border-stone-800'}`}>
                        <span className={`text-[10px] font-bold uppercase block mb-2 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>1. Faculty Signature</span>
                        <img src={b.signature_url} alt="Faculty Sig" className="h-10 w-auto bg-white/80 p-1 rounded-lg border border-amber-300"/>
                      </div>
                    )}

                    {b.moderator_signature_url && (
                      <div className={`p-3 rounded-2xl border ${theme === 'light' ? 'bg-white border-amber-200' : 'bg-stone-900/60 border-stone-800'}`}>
                        <span className={`text-[10px] font-bold uppercase block mb-2 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>2. Moderator Signature</span>
                        <img src={b.moderator_signature_url} alt="Moderator Sig" className="h-10 w-auto bg-white/80 p-1 rounded-lg border border-amber-300"/>
                      </div>
                    )}
                  </div>

                  <div className={`border p-5 rounded-2xl space-y-4 ${theme === 'light' ? 'bg-emerald-50 border-emerald-300' : 'bg-emerald-950/20 border-emerald-500/20'}`}>
                    <h4 className={`text-xs font-bold uppercase tracking-wider flex items-center justify-between ${theme === 'light' ? 'text-emerald-950' : 'text-emerald-300'}`}>
                      <span className="flex items-center gap-2"><PenTool size={14}/> 3. Admin Approval Signature & Official Stamp</span>
                      <span className="text-[10px] text-emerald-600 font-bold bg-emerald-500/20 px-2 py-0.5 rounded-md">LIVE STAMPING ACTIVE</span>
                    </h4>

                    <div className="h-28 border-2 border-dashed border-emerald-500/40 rounded-xl relative bg-stone-900 overflow-hidden">
                      <SignatureCanvas ref={adminSigCanvas} penColor="#10b981" canvasProps={{className: 'w-full h-full absolute inset-0'}} />
                      <button type="button" onClick={() => adminSigCanvas.current?.clear()} className="absolute bottom-2 right-2 text-[9px] font-bold text-stone-400 bg-stone-800 px-2.5 py-1 rounded-md border border-stone-700">Clear</button>
                    </div>

                    <div className="flex gap-3 justify-end pt-2">
                      <button onClick={() => handleRejectBooking(b.id)} className="px-5 py-2.5 rounded-xl text-xs font-bold text-red-500 bg-red-500/10 border border-red-500/30 hover:bg-red-500/20">
                        Reject
                      </button>

                      <button onClick={() => handleAdminFinalApprove(b)} className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-emerald-600 hover:bg-emerald-700 shadow-xl shadow-emerald-600/30 flex items-center gap-2">
                        <Award size={16}/> Final Approve & Apply Date Stamp
                      </button>
                    </div>
                  </div>
                </div>
              ))}

              {pendingAdminBookings.length === 0 && (
                <div className={`text-center py-10 rounded-3xl border border-dashed ${theme === 'light' ? 'bg-amber-100/60 border-amber-300 text-amber-900/60' : 'bg-stone-950/60 border-stone-800 text-stone-400'}`}>
                  <ShieldCheck size={32} className="mx-auto mb-2 opacity-60 text-emerald-500"/>
                  <p className="font-bold text-xs">No requisitions awaiting admin final approval.</p>
                </div>
              )}
            </div>

            {/* Section 3: ADMIN VENUE CAPACITY, LOCATION IMAGES & REGISTRY MANAGER */}
            <div className={`border rounded-3xl p-6 sm:p-8 shadow-xl space-y-8 ${theme === 'light' ? 'bg-amber-100/90 border-amber-300' : 'bg-stone-950/80 border-stone-800'}`}>
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div>
                  <h3 className={`text-base font-black uppercase tracking-tight flex items-center gap-2 ${theme === 'light' ? 'text-amber-950' : 'text-amber-400'}`}>
                    <Sliders size={20}/> Admin Control: Campus Venues, Labs & Location Images Manager
                  </h3>
                  <p className={`text-xs mt-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                    Add new classrooms or labs, update seating capacities, edit location photos, configure AV equipment, or remove venues.
                  </p>
                </div>

                <button 
                  onClick={handleArchiveExpiredBookings}
                  className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-stone-200 border border-stone-700 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-md"
                >
                  <RefreshCw size={13}/> <span>Archive Expired Records (Real-time Sync)</span>
                </button>
              </div>

              {/* Form A: ADD NEW VENUE / CLASSROOM / LAB */}
              <form onSubmit={handleCreateNewVenue} className={`p-5 rounded-2xl border ${theme === 'light' ? 'bg-white border-amber-200 shadow-sm' : 'bg-stone-900/80 border-stone-800'}`}>
                <h4 className={`text-xs font-black uppercase tracking-wider mb-4 flex items-center gap-2 ${theme === 'light' ? 'text-amber-950' : 'text-stone-200'}`}>
                  <Plus size={15} className="text-emerald-500"/> Add New Campus Venue / Classroom / Lab
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Venue / Room / Lab Name</label>
                    <input 
                      type="text" 
                      value={adminNewVenueName} 
                      onChange={(e) => setAdminNewVenueName(e.target.value)} 
                      placeholder="e.g. Lab 304 Cloud Computing" 
                      className={`w-full p-2.5 rounded-xl text-xs outline-none border font-semibold ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Seating Capacity</label>
                    <input 
                      type="number" 
                      value={adminNewVenueCapacity} 
                      onChange={(e) => setAdminNewVenueCapacity(e.target.value)} 
                      className={`w-full p-2.5 rounded-xl text-xs outline-none border font-semibold ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Building & Floor Location</label>
                    <input 
                      type="text" 
                      value={adminNewVenueLocation} 
                      onChange={(e) => setAdminNewVenueLocation(e.target.value)} 
                      placeholder="e.g. M Block 3rd Floor" 
                      className={`w-full p-2.5 rounded-xl text-xs outline-none border font-semibold ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>

                  {/* Photo Upload / URL for New Venue */}
                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Venue Photo (Upload or URL)</label>
                    <div className="flex gap-2">
                      <label className="px-3 py-2 bg-stone-800 hover:bg-stone-700 text-stone-200 border border-stone-600 rounded-xl text-[10px] font-bold cursor-pointer shrink-0 flex items-center gap-1">
                        <Upload size={12}/> File
                        <input type="file" accept="image/*" onChange={handleAdminNewVenueImageUpload} className="hidden" />
                      </label>
                      <input 
                        type="url" 
                        value={adminNewVenueImageUrl} 
                        onChange={(e) => setAdminNewVenueImageUrl(e.target.value)} 
                        placeholder="https://..." 
                        className={`flex-1 p-2 rounded-xl text-xs outline-none border font-semibold truncate ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-3">
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Installed AV Tech Specs (Comma-separated)</label>
                    <input 
                      type="text" 
                      value={adminNewVenueTechString} 
                      onChange={(e) => setAdminNewVenueTechString(e.target.value)} 
                      placeholder="HD Projector, Smart Audio, Laser Pointer, AC" 
                      className={`w-full p-2.5 rounded-xl text-xs outline-none border font-semibold ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>

                  <div className="flex items-end">
                    <button 
                      type="submit" 
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Plus size={15}/> Add Venue to Registry
                    </button>
                  </div>
                </div>
              </form>

              {/* Form B: EDIT / REMOVE EXISTING VENUES & DIRECT IMAGE REPLACEMENT */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Select Venue to Edit */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className={`text-[11px] font-bold uppercase ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Select Venue to Edit or Replace Photo</label>
                    <button 
                      type="button" 
                      onClick={() => {
                        const target = venues.find(v => v.id === adminSelectedVenueId);
                        if (target) handleDeleteVenue(target.id, target.name);
                      }}
                      className="text-[10px] text-red-400 hover:text-red-300 font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 size={12}/> Delete Venue
                    </button>
                  </div>

                  <select 
                    value={adminSelectedVenueId} 
                    onChange={(e) => {
                      setAdminSelectedVenueId(e.target.value);
                      const target = venues.find(v => v.id === e.target.value);
                      if (target) {
                        setAdminCapacityInput(target.capacity);
                        setAdminStatusInput(target.status);
                        setAdminLocationInput(target.location || '');
                        setAdminImageUrlInput(target.imageUrl || '');
                      }
                    }} 
                    className={`w-full p-3 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                  >
                    {venues.map(v => (
                      <option key={v.id} value={v.id}>{v.name} ({v.capacity} seats) — {v.location || 'Campus'}</option>
                    ))}
                  </select>

                  {/* Seating Capacity & Status Inputs */}
                  <div className="grid grid-cols-2 gap-3 mt-4">
                    <div>
                      <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Seating Capacity</label>
                      <input 
                        type="number" 
                        value={adminCapacityInput} 
                        onChange={(e) => setAdminCapacityInput(e.target.value)} 
                        className={`w-full p-3 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`} 
                      />
                    </div>

                    <div>
                      <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Venue Status</label>
                      <select 
                        value={adminStatusInput} 
                        onChange={(e) => setAdminStatusInput(e.target.value)} 
                        className={`w-full p-3 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                      >
                        <option value="Available">Available</option>
                        <option value="Under Maintenance">Under Maintenance</option>
                        <option value="High Demand">High Demand</option>
                      </select>
                    </div>
                  </div>

                  {/* Location & Image Inputs with Direct File Upload */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                    <div>
                      <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Building & Floor</label>
                      <input 
                        type="text" 
                        value={adminLocationInput} 
                        onChange={(e) => setAdminLocationInput(e.target.value)} 
                        className={`w-full p-2.5 rounded-xl text-xs font-semibold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`} 
                      />
                    </div>

                    <div>
                      <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Upload New Photo File</label>
                      <label className="w-full py-2.5 px-3 bg-stone-800 hover:bg-stone-700 text-orange-400 border border-orange-500/40 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer shadow-sm">
                        <Upload size={14}/> <span>Choose New Image</span>
                        <input type="file" accept="image/*" onChange={handleAdminVenueImageUpload} className="hidden" />
                      </label>
                    </div>
                  </div>

                  <div className="mt-3">
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Or Image URL Link</label>
                    <input 
                      type="url" 
                      value={adminImageUrlInput} 
                      onChange={(e) => setAdminImageUrlInput(e.target.value)} 
                      placeholder="https://example.edu/venue-photo.jpg" 
                      className={`w-full p-2.5 rounded-xl text-xs font-semibold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`} 
                    />
                  </div>

                  <button 
                    onClick={handleUpdateAdminVenue} 
                    className="mt-4 w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check size={16}/> Save Capacity, Location & Photo Updates
                  </button>
                </div>

                {/* Tech Equipment Specs & Venue Photo Preview */}
                <div className="bg-stone-900/60 p-5 rounded-2xl border border-stone-800 space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-bold text-stone-400 uppercase block">Current Venue Photo & Tech Specs</label>
                    {venues.find(v => v.id === adminSelectedVenueId)?.imageUrl && (
                      <span className="text-[10px] text-emerald-400 font-bold flex items-center gap-1">
                        <CheckCircle2 size={11}/> Photo Active
                      </span>
                    )}
                  </div>

                  {/* Selected Venue Image Thumbnail Preview */}
                  {venues.find(v => v.id === adminSelectedVenueId)?.imageUrl ? (
                    <div className="h-32 w-full rounded-2xl overflow-hidden border border-stone-700 relative shadow-md">
                      <img src={venues.find(v => v.id === adminSelectedVenueId)?.imageUrl} alt="Venue Preview" className="w-full h-full object-cover"/>
                      <span className="absolute bottom-2 left-2 bg-black/80 backdrop-blur-md px-2.5 py-1 rounded-lg text-[10px] font-black text-amber-400">
                        {venues.find(v => v.id === adminSelectedVenueId)?.name}
                      </span>
                    </div>
                  ) : (
                    <div className="h-32 w-full rounded-2xl border border-dashed border-stone-700 flex flex-col items-center justify-center text-stone-500 text-xs gap-1">
                      <Camera size={20}/>
                      <span>No image set. Upload a photo file above.</span>
                    </div>
                  )}
                  
                  <div className="flex flex-wrap gap-2 max-h-24 overflow-y-auto custom-scrollbar">
                    {venues.find(v => v.id === adminSelectedVenueId)?.tech.map((t, idx) => (
                      <span key={idx} className="bg-stone-950 border border-stone-700 text-stone-200 text-xs px-3 py-1 rounded-xl flex items-center gap-2 font-bold">
                        {t}
                        <button type="button" onClick={() => handleRemoveTechFromAdminVenue(t)} className="text-red-400 hover:text-red-300 cursor-pointer">
                          <Trash2 size={12}/>
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-1">
                    <input 
                      type="text" 
                      value={adminNewTechInput} 
                      onChange={(e) => setAdminNewTechInput(e.target.value)} 
                      placeholder="Add new tech (e.g. 4K Laser Projector)..." 
                      className="flex-1 bg-stone-950 border border-stone-700 px-3 py-2.5 rounded-xl text-xs text-white outline-none" 
                    />
                    <button onClick={handleAddTechToAdminVenue} className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1 cursor-pointer">
                      <Plus size={14}/> Add
                    </button>
                  </div>
                </div>

              </div>
            </div>

            {/* Section 4: ADMIN TAB DETAILS & SPECIFIC REQUIREMENTS CATALOG MANAGER */}
            <div className={`border rounded-3xl p-6 sm:p-8 shadow-xl space-y-6 ${theme === 'light' ? 'bg-amber-100/90 border-amber-300' : 'bg-stone-950/80 border-stone-800'}`}>
              <div className="border-b border-amber-500/20 pb-4">
                <h3 className={`text-base font-black uppercase tracking-tight flex items-center gap-2 ${theme === 'light' ? 'text-amber-950' : 'text-amber-400'}`}>
                  <Sliders size={20}/> Admin Control: Specific Requirements Catalog & Tab Details Editor
                </h3>
                <p className={`text-xs mt-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                  Customize the categories, equipment specifications, and descriptions shown in Tab 3 (Specific Requirements Catalog).
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* Select & Edit Category Details */}
                <div className="space-y-4">
                  <div>
                    <label className={`text-[11px] font-bold uppercase block mb-1.5 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Select Tab Category to Edit</label>
                    <select 
                      value={adminSelectedCatId} 
                      onChange={(e) => {
                        setAdminSelectedCatId(e.target.value);
                        const target = requirementsCatalog.find(c => c.id === e.target.value);
                        if (target) {
                          setAdminCatTitleInput(target.title);
                          setAdminCatDescInput(target.description);
                        }
                      }}
                      className={`w-full p-3 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                    >
                      {requirementsCatalog.map(cat => (
                        <option key={cat.id} value={cat.id}>{cat.title} ({cat.items.length} items)</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Category Title</label>
                    <input 
                      type="text" 
                      value={adminCatTitleInput || requirementsCatalog.find(c => c.id === adminSelectedCatId)?.title || ''} 
                      onChange={(e) => setAdminCatTitleInput(e.target.value)} 
                      className={`w-full p-3 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Category Description / Subtitle</label>
                    <textarea 
                      rows={3}
                      value={adminCatDescInput || requirementsCatalog.find(c => c.id === adminSelectedCatId)?.description || ''} 
                      onChange={(e) => setAdminCatDescInput(e.target.value)} 
                      className={`w-full p-3 rounded-xl text-xs font-medium outline-none border custom-scrollbar ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                    />
                  </div>

                  <button 
                    onClick={() => {
                      const updated = requirementsCatalog.map(c => c.id === adminSelectedCatId ? {
                        ...c,
                        title: adminCatTitleInput.trim() || c.title,
                        description: adminCatDescInput.trim() || c.description
                      } : c);
                      saveRequirementsCatalog(updated);
                      alert("✅ Category details saved and updated across Tab 3!");
                    }} 
                    className="w-full py-3 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Check size={16}/> Save Category Title & Description
                  </button>
                </div>

                {/* Items & Equipment Specs for this Category */}
                <div className="bg-stone-900/60 p-5 rounded-2xl border border-stone-800 space-y-4">
                  <label className="text-[11px] font-bold text-stone-400 uppercase block">Equipment & Specification Items</label>
                  
                  <div className="flex flex-col gap-2 max-h-48 overflow-y-auto custom-scrollbar">
                    {requirementsCatalog.find(c => c.id === adminSelectedCatId)?.items.map((item, idx) => (
                      <div key={idx} className="bg-stone-950 border border-stone-800 p-2.5 rounded-xl text-xs text-stone-200 flex items-center justify-between gap-2 font-medium">
                        <span>• {item}</span>
                        <button 
                          type="button" 
                          onClick={() => {
                            const updated = requirementsCatalog.map(c => c.id === adminSelectedCatId ? {
                              ...c,
                              items: c.items.filter((_, i) => i !== idx)
                            } : c);
                            saveRequirementsCatalog(updated);
                          }} 
                          className="text-red-400 hover:text-red-300 shrink-0 cursor-pointer"
                        >
                          <Trash2 size={13}/>
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex gap-2 pt-2 border-t border-stone-800">
                    <input 
                      type="text" 
                      value={adminNewCatItemInput} 
                      onChange={(e) => setAdminNewCatItemInput(e.target.value)} 
                      placeholder="Add new equipment (e.g. Wireless Clicker)..." 
                      className="flex-1 bg-stone-950 border border-stone-700 px-3 py-2.5 rounded-xl text-xs text-white outline-none" 
                    />
                    <button 
                      onClick={() => {
                        if (!adminNewCatItemInput.trim()) return;
                        const updated = requirementsCatalog.map(c => c.id === adminSelectedCatId ? {
                          ...c,
                          items: [...c.items, adminNewCatItemInput.trim()]
                        } : c);
                        saveRequirementsCatalog(updated);
                        setAdminNewCatItemInput('');
                      }} 
                      className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-4 py-2.5 rounded-xl flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={14}/> Add
                    </button>
                  </div>
                </div>

              </div>
            </div>

          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 8: MY REQUISITIONS HISTORY */}
        {/* ====================================================================== */}
        {activeTab === 'my-bookings' && (() => {
          const isStaffViewer = userRole === 'admin' || userRole === 'moderator';
          const scopedBookings = bookings.filter(b => {
            if (isStaffViewer && myBookingsShowAll) return true;
            if (!userEmail) return false;
            return (b.user_email || '').toLowerCase() === userEmail.toLowerCase();
          });
          const filteredScoped = scopedBookings.filter(b => {
            if (historyStatusFilter === 'ALL') return true;
            if (historyStatusFilter === 'pending') return b.status === 'pending' || b.status === 'pending_admin';
            return b.status === historyStatusFilter;
          });
          return (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            
            <div className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h2 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
                  <FileText className="text-orange-400" size={22}/> My Venue Requisitions & Status Portal
                </h2>
                <p className="text-xs text-stone-400 mt-1">
                  Track status across 3 approval stages, edit applications while in Pending phase, and download stamped Gate Passes.
                </p>
                {isStaffViewer && (
                  <button
                    type="button"
                    onClick={() => setMyBookingsShowAll(v => !v)}
                    className="mt-2 px-3 py-1 rounded-xl text-[11px] font-bold bg-stone-900 border border-stone-700 text-amber-300 hover:bg-stone-800 cursor-pointer"
                  >
                    {myBookingsShowAll ? 'Showing All Campus Requisitions (Switch to Mine)' : 'Showing My Requisitions Only (Switch to All Campus)'}
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 bg-stone-900 p-1.5 rounded-2xl border border-stone-800 self-stretch sm:self-auto overflow-x-auto">
                {[
                  { id: 'ALL', label: 'All Requests', count: scopedBookings.length },
                  { id: 'pending', label: 'Pending', count: scopedBookings.filter(b => b.status === 'pending' || b.status === 'pending_admin').length },
                  { id: 'approved', label: 'Approved', count: scopedBookings.filter(b => b.status === 'approved').length },
                  { id: 'rejected', label: 'Rejected', count: scopedBookings.filter(b => b.status === 'rejected').length }
                ].map(tab => (
                  <button
                    key={tab.id}
                    onClick={() => setHistoryStatusFilter(tab.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 shrink-0 ${
                      historyStatusFilter === tab.id
                        ? tab.id === 'approved' 
                          ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/20'
                          : tab.id === 'rejected'
                            ? 'bg-red-500 text-white shadow-lg shadow-red-500/20'
                            : tab.id === 'pending'
                              ? 'bg-amber-500 text-stone-950 shadow-lg shadow-amber-500/20'
                              : 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                        : 'text-stone-400 hover:text-white hover:bg-stone-800'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-black/30 text-white">{tab.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {filteredScoped.map((b) => {
                const isOwnRecord = Boolean(userEmail && b.user_email?.toLowerCase() === userEmail.toLowerCase());
                const canEditPending = b.status === 'pending' && (isOwnRecord || isStaffViewer);
                return (
                <div key={b.id} className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl hover:border-stone-700 transition-all space-y-4">
                  
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span className="bg-orange-500/20 text-orange-400 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider">
                          {b.institute} - Form #{b.id}
                        </span>
                        <span className="text-[10px] text-stone-400 font-bold bg-stone-900 border border-stone-800 px-3 py-1 rounded-xl">
                          <Calendar size={12} className="inline mr-1 text-orange-400" />
                          {moment(b.start_time).format('D MMM YYYY')} ({moment(b.start_time).format('h:mm A')} - {moment(b.end_time).format('h:mm A')})
                        </span>
                        {b._pqc_seal && (
                          <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/30 px-2.5 py-1 rounded-xl flex items-center gap-1">
                            <ShieldCheck size={11}/> ML-DSA-65 Sealed
                          </span>
                        )}
                      </div>
                      <h3 className="text-base sm:text-lg font-black text-white">{b.event_name}</h3>
                      <p className="text-xs text-stone-400 mt-1">
                        Venue: <span className="text-stone-200 font-bold">{b.venue}</span> 
                        {b.classroom_lab_details && <span className="ml-2">| Classroom/Lab: <strong className="text-amber-400 font-bold">{b.classroom_lab_details}</strong></span>}
                        | Coordinator: <span className="text-stone-300 font-bold">{b.coordinator}</span>
                      </p>
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        {canEditPending ? (
                          <button
                            type="button"
                            onClick={() => setEditingBooking({
                              ...b,
                              edit_date: moment(b.start_time).format('YYYY-MM-DD'),
                              edit_start_time: moment(b.start_time).format('hh:mm A'),
                              edit_end_time: moment(b.end_time).format('hh:mm A'),
                              edit_reason: ''
                            })}
                            className="px-3.5 py-1.5 rounded-xl text-[11px] font-black uppercase tracking-wider bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/40 flex items-center gap-1.5 cursor-pointer"
                          >
                            <Edit3 size={12}/> Edit Pending Application
                          </button>
                        ) : (
                          <span className="px-3 py-1 rounded-xl text-[10px] font-bold bg-stone-900 border border-stone-800 text-stone-400 flex items-center gap-1">
                            <Lock size={11}/> {b.status === 'pending' ? 'View Only' : 'Locked After Review'}
                          </span>
                        )}
                      </div>
                      {/* Attached Documents Badges */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {b.budget_doc_url && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-[11px] text-emerald-300 font-semibold">
                            <FileText size={12}/>
                            <span>Budget: <strong>{b.budget_doc_name || 'Document'}</strong></span>
                            <a href={b.budget_doc_url} download={b.budget_doc_name || 'Budget_Doc'} className="ml-1 text-emerald-400 hover:text-white underline font-bold">Download</a>
                          </div>
                        )}
                        {b.stage_design_doc_url && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-950/40 border border-amber-500/30 text-[11px] text-amber-300 font-semibold">
                            <Layers size={12}/>
                            <span>Stage Layout: <strong>{b.stage_design_doc_name || 'Diagram'}</strong></span>
                            <a href={b.stage_design_doc_url} download={b.stage_design_doc_name || 'Stage_Design'} className="ml-1 text-amber-400 hover:text-white underline font-bold">Download</a>
                          </div>
                        )}
                        {b.event_flow_doc_url && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-blue-950/40 border border-blue-500/30 text-[11px] text-blue-300 font-semibold">
                            <ClipboardList size={12}/>
                            <span>Event Flow: <strong>{b.event_flow_doc_name || 'Schedule'}</strong></span>
                            <a href={b.event_flow_doc_url} download={b.event_flow_doc_name || 'Event_Flow'} className="ml-1 text-blue-400 hover:text-white underline font-bold">Download</a>
                          </div>
                        )}
                        {b.media_lab_gate_pass_url && (
                          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-purple-950/40 border border-purple-500/30 text-[11px] text-purple-300 font-semibold">
                            <FileCheck size={12}/>
                            <span>Media Lab Pass: <strong>{b.media_lab_gate_pass_name || 'Pass.pdf'}</strong></span>
                            <a href={b.media_lab_gate_pass_url} download={b.media_lab_gate_pass_name || 'Media_GatePass'} className="ml-1 text-purple-400 hover:text-white underline font-bold">Download</a>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 ${
                      b.status === 'approved' 
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' 
                        : b.status === 'pending_admin' 
                          ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' 
                          : b.status === 'rejected' 
                            ? 'bg-red-500/20 text-red-400 border border-red-500/30' 
                            : 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                    }`}>
                      {b.status === 'approved' && <CheckCircle2 size={14}/>}
                      {b.status === 'pending_admin' && <Clock size={14}/>}
                      {b.status === 'pending' && <Clock size={14}/>}
                      {b.status === 'rejected' && <XCircle size={14}/>}
                      <span>
                        {b.status === 'approved' 
                          ? 'APPROVED & CONFIRMED' 
                          : b.status === 'pending_admin' 
                            ? 'MODERATOR APPROVED (AWAITING ADMIN)' 
                            : b.status === 'rejected' 
                              ? 'REJECTED' 
                              : 'SUBMITTED (PENDING MODERATOR)'}
                      </span>
                    </div>
                  </div>

                  {/* Modern Animated Event Progression Bar */}
                  <div className="bg-stone-900/90 p-4 rounded-2xl border border-stone-800 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-stone-300 uppercase tracking-wider flex items-center gap-1.5">
                        <Sparkles size={13} className="text-orange-400"/> Event Approval & Readiness Progression
                      </span>
                      <span className={`font-black text-xs ${
                        b.status === 'approved' ? 'text-emerald-400' :
                        b.status === 'pending_admin' ? 'text-amber-400' :
                        b.status === 'rejected' ? 'text-red-400' :
                        'text-orange-400'
                      }`}>
                        {b.status === 'approved' ? '100% (Fully Approved & Stamped)' :
                         b.status === 'pending_admin' ? '60% (Moderator Verified & Awaiting Admin)' :
                         b.status === 'rejected' ? '0% (Requisition Rejected)' :
                         '25% (Requisition Submitted)'}
                      </span>
                    </div>

                    {/* Progress Track */}
                    <div className="w-full h-3 bg-stone-950 rounded-full overflow-hidden border border-stone-800 p-0.5 relative">
                      <div 
                        className={`h-full rounded-full transition-all duration-1000 ${
                          b.status === 'approved' ? 'bg-gradient-to-r from-emerald-500 to-green-400 shadow-lg shadow-emerald-500/50' :
                          b.status === 'pending_admin' ? 'bg-gradient-to-r from-amber-500 to-orange-400 shadow-lg shadow-amber-500/50' :
                          b.status === 'rejected' ? 'bg-gradient-to-r from-red-600 to-rose-500' :
                          'bg-gradient-to-r from-orange-500 to-amber-500 shadow-lg shadow-orange-500/50 animate-pulse'
                        }`}
                        style={{
                          width: b.status === 'approved' ? '100%' :
                                 b.status === 'pending_admin' ? '60%' :
                                 b.status === 'rejected' ? '100%' : '25%'
                        }}
                      />
                    </div>
                  </div>

                  {/* Multi-Tier Approval Stage Tracker */}
                  <div className="bg-stone-900/60 p-4 rounded-2xl border border-stone-800">
                    <span className="text-[10px] font-bold text-stone-400 uppercase block mb-3">Multi-Tier Approval Stage Tracker</span>
                    
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-center text-[10px] font-bold">
                      <div className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 p-2.5 rounded-xl flex sm:flex-col items-center justify-center gap-1.5">
                        <CheckCircle2 size={14} className="shrink-0"/>
                        <span>1. Form Submitted</span>
                      </div>

                      <div className={`p-2.5 rounded-xl border flex sm:flex-col items-center justify-center gap-1.5 ${
                        b.status === 'rejected' && b.rejected_by?.toLowerCase().includes('moderator')
                          ? 'bg-red-500/20 text-red-400 border-red-500/30'
                          : b.status === 'pending_admin' || b.status === 'approved' 
                            ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                            : b.status === 'pending'
                              ? 'bg-amber-500/20 text-amber-400 border-amber-500/30 animate-pulse'
                              : 'bg-stone-900 text-stone-500 border-stone-800'
                      }`}>
                        {b.status === 'rejected' && b.rejected_by?.toLowerCase().includes('moderator') ? (
                          <XCircle size={14} className="shrink-0"/>
                        ) : b.status === 'pending_admin' || b.status === 'approved' ? (
                          <CheckCircle2 size={14} className="shrink-0"/>
                        ) : (
                          <Clock size={14} className="shrink-0"/>
                        )}
                        <span>
                          2. Moderator Review {b.status === 'rejected' && b.rejected_by?.toLowerCase().includes('moderator') ? '(Rejected)' : ''}
                        </span>
                      </div>

                      <div className={`p-2.5 rounded-xl border flex sm:flex-col items-center justify-center gap-1.5 ${
                        b.status === 'approved' 
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' 
                          : b.status === 'rejected' && !b.rejected_by?.toLowerCase().includes('moderator')
                            ? 'bg-red-500/20 text-red-400 border-red-500/30'
                            : b.status === 'pending_admin'
                              ? 'bg-amber-500/20 text-amber-400 border-amber-500/30 animate-pulse'
                              : 'bg-stone-900 text-stone-500 border-stone-800'
                      }`}>
                        {b.status === 'approved' ? (
                          <Award size={14} className="shrink-0"/>
                        ) : b.status === 'rejected' && !b.rejected_by?.toLowerCase().includes('moderator') ? (
                          <XCircle size={14} className="shrink-0"/>
                        ) : (
                          <Clock size={14} className="shrink-0"/>
                        )}
                        <span>
                          3. Admin Date Stamp {b.status === 'rejected' && !b.rejected_by?.toLowerCase().includes('moderator') ? '(Rejected)' : ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* REJECTION REASON CALLOUT BOX */}
                  {b.status === 'rejected' && (
                    <div className="bg-red-950/40 border border-red-500/40 rounded-2xl p-4 flex items-start gap-3 shadow-lg shadow-red-950/20 animate-fade-in-up">
                      <div className="bg-red-500/20 text-red-400 p-2.5 rounded-xl shrink-0 mt-0.5 border border-red-500/30">
                        <AlertTriangle size={20} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-xs font-black text-red-300 uppercase tracking-wide flex items-center gap-2">
                          Requisition Rejected
                          {b.rejected_by && <span className="text-[10px] text-red-400 font-mono font-normal">({b.rejected_by})</span>}
                        </h4>
                        <p className="text-xs text-red-200 font-medium leading-relaxed">
                          <strong className="text-white font-bold">Reason for Rejection: </strong>
                          {b.rejection_reason || "Venue pre-booked or schedule conflict during requested slot."}
                        </p>
                        {b.rejected_at && (
                          <p className="text-[10px] text-red-400/80 font-mono">
                            Timestamp: {moment(b.rejected_at).format('D MMM YYYY, h:mm A')}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {/* DOWNLOAD GATE PASS FOR APPROVED */}
                  {b.status === 'approved' && (
                    <div className="flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-stone-800">
                      <span className="text-[10px] text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1">
                        <CheckCircle2 size={12}/> Official Gate Pass Generated & Ready
                      </span>
                      <button 
                        onClick={() => generateGatePass(b)} 
                        className="bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-black text-xs px-5 py-3 rounded-2xl hover:shadow-lg shadow-orange-500/20 flex items-center gap-2 transition-all"
                      >
                        <Download size={16}/> Download Stamped Gate Pass PDF
                      </button>
                    </div>
                  )}
                </div>
              );})}

              {filteredScoped.length === 0 && (
                <div className="text-center py-16 bg-stone-950/60 rounded-3xl border border-dashed border-stone-800">
                  <FileText size={36} className="mx-auto text-stone-600 mb-3" />
                  <p className="text-stone-300 font-bold text-sm">No requisitions found in this category.</p>
                  <p className="text-stone-500 text-xs mt-1">Select another filter tab or submit a new venue booking request.</p>
                </div>
              )}
            </div>
          </div>
          );
        })()}

        {/* ====================================================================== */}
        {/* TAB 9: IT DEPARTMENT READINESS & AV TASKS */}
        {/* ====================================================================== */}
        {activeTab === 'it-tasks' && (userRole === 'it_technician' || userRole === 'admin') && (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            <div className="bg-indigo-950/40 border border-indigo-500/30 rounded-3xl p-6 text-stone-100 shadow-xl">
              <h2 className="text-xl font-black uppercase tracking-tight text-indigo-300 flex items-center gap-2">
                <Cpu size={22} className="text-indigo-400"/> IT Department Readiness & AV Operations Portal
              </h2>
              <p className="text-xs text-indigo-200/80 mt-1">
                Technicians review approved venue requisitions requiring presentation PCs, laser projectors, Wi-Fi connectivity, clickers, and AV mixer connections.
              </p>
            </div>

            <div className="space-y-4">
              {bookings.filter(b => b.status === 'approved' || b.status === 'pending_admin' || b.status === 'pending').map(b => {
                const itDept = b.items?.department_readiness?.it || { ready: false, tasks: {} };
                const itTasks = itDept.tasks || {};

                return (
                  <div key={b.id} className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-800 pb-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="bg-indigo-500/20 text-indigo-400 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider">
                            {b.institute} &bull; Form #{b.id}
                          </span>
                          <span className="text-[10px] text-stone-400 font-bold bg-stone-900 border border-stone-800 px-3 py-1 rounded-xl">
                            {moment(b.start_time).format('D MMM YYYY, h:mm A')} - {moment(b.end_time).format('h:mm A')}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-white">{b.event_name}</h3>
                        <p className="text-xs text-stone-400 mt-0.5">
                          Venue: <strong className="text-white">{b.venue}</strong>
                          {b.classroom_lab_details && <span className="ml-2 text-amber-400 font-bold">({b.classroom_lab_details})</span>}
                          &bull; Coordinator: <span className="text-stone-300 font-bold">{b.coordinator}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                          itDept.ready ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse'
                        }`}>
                          {itDept.ready ? <CheckCircle2 size={14}/> : <Clock size={14}/>}
                          <span>{itDept.ready ? 'IT READINESS CLEARED' : 'PENDING IT SETUP'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Interactive Task Checklist */}
                    <div className="bg-stone-900/60 p-4 rounded-2xl border border-stone-800 space-y-3">
                      <span className="text-[11px] font-bold text-indigo-300 uppercase tracking-wider block">IT Equipment Checklist</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {[
                          { key: 'projector', label: 'HD Laser Projector & Video Wall Calibrated' },
                          { key: 'pc', label: 'Presentation PC & Wireless Clicker Stationed' },
                          { key: 'wifi', label: 'High-Speed Campus Wi-Fi / LAN Network Active' },
                          { key: 'audio', label: 'Podium Microphone & Audio Mixer Connected' }
                        ].map(task => (
                          <label key={task.key} className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-950 border border-stone-800 hover:border-indigo-500/50 cursor-pointer transition-colors">
                            <input 
                              type="checkbox" 
                              checked={!!itTasks[task.key]} 
                              onChange={() => handleToggleDepartmentTask(b, 'it', task.key)}
                              className="w-4 h-4 accent-indigo-500 rounded cursor-pointer"
                            />
                            <span className={`font-semibold ${itTasks[task.key] ? 'text-white line-through opacity-80' : 'text-stone-300'}`}>
                              {task.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-[10px] text-stone-500 italic">
                        Assigned: {itDept.technician || 'IT Department Technician'}
                      </span>
                      <button
                        onClick={() => handleSetDepartmentCleared(b, 'it', !itDept.ready)}
                        className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-md ${
                          itDept.ready 
                            ? 'bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700' 
                            : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-indigo-600/30'
                        }`}
                      >
                        <Check size={14}/>
                        <span>{itDept.ready ? 'Revoke IT Clearance' : 'Mark IT Readiness Cleared'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {bookings.length === 0 && (
                <div className="text-center py-16 bg-stone-950/60 rounded-3xl border border-dashed border-stone-800">
                  <Cpu size={36} className="mx-auto text-stone-600 mb-3" />
                  <p className="text-stone-300 font-bold text-sm">No bookings requiring IT readiness at this time.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 10: FM FACILITIES, STAGE & SEATING TASKS */}
        {/* ====================================================================== */}
        {activeTab === 'fm-tasks' && (userRole === 'fm_technician' || userRole === 'admin') && (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            <div className="bg-amber-950/40 border border-amber-500/30 rounded-3xl p-6 text-stone-100 shadow-xl">
              <h2 className="text-xl font-black uppercase tracking-tight text-amber-300 flex items-center gap-2">
                <Wrench size={22} className="text-amber-400"/> Facilities Management (FM) & Stage Operations Portal
              </h2>
              <p className="text-xs text-amber-200/80 mt-1">
                FM technicians inspect stage setup, seating layouts, podiums, VIP chairs, 3-phase heavy power, air conditioning, and venue cleanliness.
              </p>
            </div>

            <div className="space-y-4">
              {bookings.filter(b => b.status === 'approved' || b.status === 'pending_admin' || b.status === 'pending').map(b => {
                const fmDept = b.items?.department_readiness?.fm || { ready: false, tasks: {} };
                const fmTasks = fmDept.tasks || {};

                return (
                  <div key={b.id} className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-800 pb-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="bg-amber-500/20 text-amber-400 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider">
                            {b.institute} &bull; Form #{b.id}
                          </span>
                          <span className="text-[10px] text-stone-400 font-bold bg-stone-900 border border-stone-800 px-3 py-1 rounded-xl">
                            {moment(b.start_time).format('D MMM YYYY, h:mm A')} - {moment(b.end_time).format('h:mm A')}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-white">{b.event_name}</h3>
                        <p className="text-xs text-stone-400 mt-0.5">
                          Venue: <strong className="text-white">{b.venue}</strong>
                          {b.classroom_lab_details && <span className="ml-2 text-amber-400 font-bold">({b.classroom_lab_details})</span>}
                          &bull; Attendees: <span className="text-stone-300 font-bold">{b.attendees}</span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                          fmDept.ready ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse'
                        }`}>
                          {fmDept.ready ? <CheckCircle2 size={14}/> : <Clock size={14}/>}
                          <span>{fmDept.ready ? 'FM READINESS CLEARED' : 'PENDING FM SETUP'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Attached Stage Layout Plan if available */}
                    {b.stage_design_doc_url && (
                      <div className="p-3 rounded-2xl bg-amber-950/40 border border-amber-500/30 flex items-center justify-between gap-2 text-xs">
                        <span className="text-amber-300 font-bold flex items-center gap-1.5 truncate">
                          <Layers size={14}/> Faculty Stage Layout Plan: <strong>{b.stage_design_doc_name || 'Diagram'}</strong>
                        </span>
                        <a href={b.stage_design_doc_url} download={b.stage_design_doc_name || 'Stage_Design'} className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-xl text-xs font-bold shrink-0">
                          Download Plan
                        </a>
                      </div>
                    )}

                    {/* Interactive Task Checklist */}
                    <div className="bg-stone-900/60 p-4 rounded-2xl border border-stone-800 space-y-3">
                      <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider block">FM Logistics Checklist</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {[
                          { key: 'stage', label: 'Stage, Backdrop & Standees Erected' },
                          { key: 'chairs', label: 'VIP Chairs & Banquet Tables Arranged' },
                          { key: 'power', label: '3-Phase Heavy Power Connection Live' },
                          { key: 'ac', label: 'Air Conditioning & Hall Cleanliness Verified' }
                        ].map(task => (
                          <label key={task.key} className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-950 border border-stone-800 hover:border-amber-500/50 cursor-pointer transition-colors">
                            <input 
                              type="checkbox" 
                              checked={!!fmTasks[task.key]} 
                              onChange={() => handleToggleDepartmentTask(b, 'fm', task.key)}
                              className="w-4 h-4 accent-amber-500 rounded cursor-pointer"
                            />
                            <span className={`font-semibold ${fmTasks[task.key] ? 'text-white line-through opacity-80' : 'text-stone-300'}`}>
                              {task.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-[10px] text-stone-500 italic">
                        Assigned: {fmDept.technician || 'FM Department Technician'}
                      </span>
                      <button
                        onClick={() => handleSetDepartmentCleared(b, 'fm', !fmDept.ready)}
                        className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-md ${
                          fmDept.ready 
                            ? 'bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700' 
                            : 'bg-amber-600 hover:bg-amber-700 text-white shadow-amber-600/30'
                        }`}
                      >
                        <Check size={14}/>
                        <span>{fmDept.ready ? 'Revoke FM Clearance' : 'Mark FM Readiness Cleared'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {bookings.length === 0 && (
                <div className="text-center py-16 bg-stone-950/60 rounded-3xl border border-dashed border-stone-800">
                  <Wrench size={36} className="mx-auto text-stone-600 mb-3" />
                  <p className="text-stone-300 font-bold text-sm">No bookings requiring FM readiness at this time.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB 11: MEDIA, BROADCAST & LAB PASS TASKS */}
        {/* ====================================================================== */}
        {activeTab === 'media-tasks' && (userRole === 'media_technician' || userRole === 'admin') && (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            <div className="bg-purple-950/40 border border-purple-500/30 rounded-3xl p-6 text-stone-100 shadow-xl">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight text-purple-300 flex items-center gap-2">
                    <Video size={22} className="text-purple-400"/> Media Department & Live Broadcast Portal
                  </h2>
                  <p className="text-xs text-purple-200/80 mt-1">
                    Media technicians manage 4K camera gear, assign photographers, verify stream keys, and validate Media Lab Gate Passes.
                  </p>
                </div>

                <a 
                  href="https://mediahub-murex.vercel.app/" 
                  target="_blank" 
                  rel="noreferrer" 
                  className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shrink-0"
                >
                  <span>Open Media Hub</span> <ExternalLink size={12}/>
                </a>
              </div>
            </div>

            <div className="space-y-4">
              {bookings.filter(b => b.status === 'approved' || b.status === 'pending_admin' || b.status === 'pending').map(b => {
                const mediaDept = b.items?.department_readiness?.media || { ready: false, tasks: {} };
                const mediaTasks = mediaDept.tasks || {};

                return (
                  <div key={b.id} className="bg-stone-950/80 border border-stone-800 rounded-3xl p-6 shadow-xl space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-800 pb-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="bg-purple-500/20 text-purple-400 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider">
                            {b.institute} &bull; Form #{b.id}
                          </span>
                          <span className="text-[10px] text-stone-400 font-bold bg-stone-900 border border-stone-800 px-3 py-1 rounded-xl">
                            {moment(b.start_time).format('D MMM YYYY, h:mm A')} - {moment(b.end_time).format('h:mm A')}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-black text-white">{b.event_name}</h3>
                        <p className="text-xs text-stone-400 mt-0.5">
                          Venue: <strong className="text-white">{b.venue}</strong> &bull; Coordinator: <span className="text-stone-300 font-bold">{b.coordinator}</span>
                        </p>
                        {b.is_own_media_team && (
                          <span className="mt-1.5 inline-block text-[11px] font-bold text-amber-400 bg-amber-950/40 px-2.5 py-0.5 rounded-lg border border-amber-500/30">
                            External Media Team: {b.own_media_team_details || 'Brought by Faculty'}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 ${
                          mediaDept.ready ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30 animate-pulse'
                        }`}>
                          {mediaDept.ready ? <CheckCircle2 size={14}/> : <Clock size={14}/>}
                          <span>{mediaDept.ready ? 'MEDIA READINESS CLEARED' : 'PENDING MEDIA SETUP'}</span>
                        </span>
                      </div>
                    </div>

                    {/* Attached Media Lab Gate Pass if available */}
                    {b.media_lab_gate_pass_url && (
                      <div className="p-3 rounded-2xl bg-purple-950/40 border border-purple-500/30 flex items-center justify-between gap-2 text-xs">
                        <span className="text-purple-300 font-bold flex items-center gap-1.5 truncate">
                          <FileCheck size={14}/> Media Lab Gate Pass PDF: <strong>{b.media_lab_gate_pass_name || 'GatePass.pdf'}</strong>
                        </span>
                        <a href={b.media_lab_gate_pass_url} download={b.media_lab_gate_pass_name || 'Media_GatePass'} className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-xs font-bold shrink-0">
                          Download Gate Pass
                        </a>
                      </div>
                    )}

                    {/* Interactive Task Checklist */}
                    <div className="bg-stone-900/60 p-4 rounded-2xl border border-stone-800 space-y-3">
                      <span className="text-[11px] font-bold text-purple-300 uppercase tracking-wider block">Media & Broadcast Checklist</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        {[
                          { key: 'camera', label: '4K Video Cameras & Tripods Positioned' },
                          { key: 'photo', label: 'Official Department Photographer Assigned' },
                          { key: 'stream', label: 'YouTube / Teams Stream Key & Broadcast Verified' },
                          { key: 'pass', label: 'Media Lab Gate Pass Validated' }
                        ].map(task => (
                          <label key={task.key} className="flex items-center gap-2.5 p-3 rounded-xl bg-stone-950 border border-stone-800 hover:border-purple-500/50 cursor-pointer transition-colors">
                            <input 
                              type="checkbox" 
                              checked={!!mediaTasks[task.key]} 
                              onChange={() => handleToggleDepartmentTask(b, 'media', task.key)}
                              className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
                            />
                            <span className={`font-semibold ${mediaTasks[task.key] ? 'text-white line-through opacity-80' : 'text-stone-300'}`}>
                              {task.label}
                            </span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-[10px] text-stone-500 italic">
                        Assigned: {mediaDept.technician || 'Media Department Technician'}
                      </span>
                      <button
                        onClick={() => handleSetDepartmentCleared(b, 'media', !mediaDept.ready)}
                        className={`px-5 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 cursor-pointer shadow-md ${
                          mediaDept.ready 
                            ? 'bg-stone-800 hover:bg-stone-700 text-stone-300 border border-stone-700' 
                            : 'bg-purple-600 hover:bg-purple-700 text-white shadow-purple-600/30'
                        }`}
                      >
                        <Check size={14}/>
                        <span>{mediaDept.ready ? 'Revoke Media Clearance' : 'Mark Media Readiness Cleared'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}

              {bookings.length === 0 && (
                <div className="text-center py-16 bg-stone-950/60 rounded-3xl border border-dashed border-stone-800">
                  <Video size={36} className="mx-auto text-stone-600 mb-3" />
                  <p className="text-stone-300 font-bold text-sm">No bookings requiring media readiness at this time.</p>
                </div>
              )}
            </div>
          </div>
        )}
        {rejectModalOpen && targetBookingToReject && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-in-up">
            <div className="bg-stone-950 border border-red-500/40 w-full max-w-lg rounded-3xl p-6 shadow-2xl space-y-5">
              
              <div className="flex justify-between items-start border-b border-stone-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="bg-red-500/20 text-red-400 p-2.5 rounded-2xl border border-red-500/30">
                    <AlertTriangle size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-black text-white uppercase tracking-tight">Reject Requisition Request</h3>
                    <p className="text-xs text-stone-400">Form #{targetBookingToReject.id} &bull; {targetBookingToReject.event_name}</p>
                  </div>
                </div>
                <button 
                  onClick={() => setRejectModalOpen(false)}
                  className="text-stone-400 hover:text-white bg-stone-900 p-2 rounded-xl border border-stone-800"
                >
                  <XCircle size={18} />
                </button>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-stone-300 uppercase tracking-wider block mb-2">
                    Select Quick Rejection Reason:
                  </label>
                  <select 
                    value={selectedPresetReason} 
                    onChange={(e) => setSelectedPresetReason(e.target.value)}
                    className="w-full bg-stone-900 border border-stone-700 rounded-xl p-3 text-xs text-white outline-none focus:border-red-500"
                  >
                    <option value="Schedule Conflict / Venue Pre-booked">Schedule Conflict / Venue Pre-booked</option>
                    <option value="Incomplete Logistics Details / Missing Requirements">Incomplete Logistics Details / Missing Requirements</option>
                    <option value="Audio/Visual Equipment Support Unavailable">Audio/Visual Equipment Support Unavailable</option>
                    <option value="Holiday / Institution Closed on Requested Date">Holiday / Institution Closed on Requested Date</option>
                    <option value="Custom Reason">Custom Reason / Additional Remarks</option>
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-stone-300 uppercase tracking-wider block mb-2">
                    Detailed Reason & Remarks for Faculty:
                  </label>
                  <textarea 
                    rows={4}
                    value={rejectionReasonInput}
                    onChange={(e) => setRejectionReasonInput(e.target.value)}
                    placeholder={`e.g. ${selectedPresetReason}... Provide additional context for the faculty member.`}
                    className="w-full bg-stone-900 border border-stone-700 rounded-xl p-3 text-xs text-white outline-none focus:border-red-500 custom-scrollbar"
                  />
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-3 border-t border-stone-800">
                <button 
                  type="button" 
                  onClick={() => setRejectModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold text-stone-400 hover:text-white bg-stone-900 border border-stone-800"
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  onClick={handleConfirmReject}
                  className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-red-600 hover:bg-red-700 shadow-xl shadow-red-600/30 flex items-center gap-2"
                >
                  <XCircle size={16} /> Confirm Rejection
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* FLOATING AI CHATBOT BUTTON */}
        {/* ====================================================================== */}
        <div className="fixed bottom-6 right-6 z-50">
          <button 
            onClick={() => setActiveTab('chatbot')} 
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white p-4 rounded-full shadow-2xl shadow-purple-600/40 flex items-center gap-2 font-bold text-xs group hover:scale-105 transition-all"
          >
            <Bot size={22} className="animate-bounce"/>
            <span className="hidden sm:inline">Ask AI Assistant</span>
          </button>
        </div>

        {/* ====================================================================== */}
        {/* REQUIREMENT MODIFICATION MODAL (MODERATOR & ADMIN LOGISTICS EDITOR) */}
        {/* ====================================================================== */}
        {modRequirementModalOpen && targetBookingForReqEdit && (
          <div className="fixed inset-0 z-100 bg-stone-950/80 backdrop-blur-md flex items-center justify-center p-4">
            <div className={`border rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-6 animate-fade-in-up ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-800 text-white'}`}>
              
              <div className="flex items-start justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div>
                  <span className="bg-amber-500/20 text-amber-600 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                    {targetBookingForReqEdit.institute} - Requisition #{targetBookingForReqEdit.id}
                  </span>
                  <h3 className={`text-xl font-black ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                    Modify Logistics & Technical Requirements
                  </h3>
                  <p className={`text-xs mt-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                    Adjust microphones, projector, lighting, or catering. Recorded reasons will be sealed onto the Gate Pass.
                  </p>
                </div>

                <button onClick={() => setModRequirementModalOpen(false)} className={`p-2 rounded-xl border ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}>
                  ✕
                </button>
              </div>

              {/* Requirement Items Checklist Editor */}
              <div className="space-y-3 max-h-60 overflow-y-auto custom-scrollbar pr-1">
                {[
                  "Collar Microphone", "Handheld Wireless Mics", "Laser Projector & Screen",
                  "Stage Focus & Ambient Lighting", "Traditional Stage Lamp", "VIP High Tea & Refreshments",
                  "4K Video Recording", "Live Streaming Setup", "LED Video Backdrop Wall"
                ].map(item => {
                  const currentVal = modEditedRequirements[item];
                  const isChecked = !!currentVal;
                  return (
                    <div key={item} className={`flex items-center justify-between p-3 rounded-xl border ${theme === 'light' ? 'bg-white border-amber-200' : 'bg-stone-950 border-stone-800'}`}>
                      <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={isChecked} 
                          onChange={(e) => {
                            const updated = { ...modEditedRequirements };
                            if (e.target.checked) {
                              updated[item] = "Allocated & Verified by Moderator";
                            } else {
                              delete updated[item];
                            }
                            setModEditedRequirements(updated);
                          }}
                          className="w-4 h-4 rounded text-orange-500"
                        />
                        <span>{item}</span>
                      </label>

                      {isChecked && (
                        <input 
                          type="text" 
                          value={currentVal === true ? "Allocated" : currentVal}
                          onChange={(e) => {
                            setModEditedRequirements({ ...modEditedRequirements, [item]: e.target.value });
                          }}
                          placeholder="Specification / Quantity"
                          className={`text-xs px-2.5 py-1 rounded-lg border outline-none font-semibold w-44 ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-700 text-white'}`}
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Mandatory Reason Input */}
              <div className="space-y-1.5">
                <label className={`text-xs font-black uppercase tracking-wider block ${theme === 'light' ? 'text-amber-950' : 'text-stone-300'}`}>
                  Reason for Requirement Modification (Mandatory):
                </label>
                <textarea 
                  rows={3}
                  value={modRequirementReason}
                  onChange={(e) => setModRequirementReason(e.target.value)}
                  placeholder="e.g. Adjusted wireless microphones from 2 to 4 as per expected audience size; verified laser projector availability."
                  className={`w-full p-3 rounded-xl text-xs outline-none border custom-scrollbar font-medium ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950 focus:border-amber-500' : 'bg-stone-950 border-stone-700 text-white focus:border-orange-500'}`}
                  required
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-amber-500/20">
                <button 
                  type="button" 
                  onClick={() => setModRequirementModalOpen(false)}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950 hover:bg-amber-300' : 'bg-stone-800 border-stone-700 text-stone-300'}`}
                >
                  Cancel
                </button>
                <button 
                  type="button" 
                  onClick={handleSaveReqEditModal}
                  className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-lg shadow-orange-500/20 flex items-center gap-2"
                >
                  <Check size={16}/> Save & Record Modifications
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* ADMIN USER PROFILE RECORD EDIT MODAL */}
        {/* ====================================================================== */}
        {adminEditingProfileModal && (
          <div className="fixed inset-0 z-100 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className={`border rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl space-y-6 animate-fade-in-up ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-800 text-white'}`}>
              
              <div className="flex items-start justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div>
                  <span className="bg-orange-500/20 text-orange-600 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                    Admin Profile Record Editor
                  </span>
                  <h3 className={`text-xl font-black ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                    Modify Verified Profile Details
                  </h3>
                  <p className={`text-xs mt-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>
                    Update department, designation, contact, or assigned role for {adminEditingProfileModal.email}.
                  </p>
                </div>

                <button onClick={() => setAdminEditingProfileModal(null)} className={`p-2 rounded-xl border ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}>
                  ✕
                </button>
              </div>

              <form onSubmit={handleAdminUpdateProfileSubmit} className="space-y-4">
                <div>
                  <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Full Name</label>
                  <input 
                    type="text" 
                    value={adminEditingProfileModal.name || ''} 
                    onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, name: e.target.value })}
                    className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Contact Mobile</label>
                    <input 
                      type="tel" 
                      value={adminEditingProfileModal.contact || ''} 
                      onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, contact: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Institute</label>
                    <select 
                      value={adminEditingProfileModal.institute || 'VSIT'} 
                      onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, institute: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    >
                      {['VSIT', 'VIT', 'VDT', 'VPT', 'VSB', 'VCP', 'VIIE'].map(inst => (
                        <option key={inst} value={inst}>{inst}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Department</label>
                    <input 
                      type="text" 
                      value={adminEditingProfileModal.department || ''} 
                      onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, department: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Employee ID</label>
                    <input 
                      type="text" 
                      value={adminEditingProfileModal.employeeId || ''} 
                      onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, employeeId: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>
                </div>

                <div>
                  <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Assigned Role</label>
                  <select 
                    value={adminEditingProfileModal.role || 'faculty'} 
                    onChange={(e) => setAdminEditingProfileModal({ ...adminEditingProfileModal, role: e.target.value })}
                    className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                  >
                    <option value="admin">Admin (Full System Control)</option>
                    <option value="moderator">Moderator (Review & Approve)</option>
                    <option value="faculty">Faculty (Standard Requisition)</option>
                  </select>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-amber-500/20">
                  <button 
                    type="button" 
                    onClick={() => setAdminEditingProfileModal(null)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold border ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-lg shadow-orange-500/20 flex items-center gap-2"
                  >
                    <Check size={16}/> Save & Lock Changes
                  </button>
                </div>
              </form>

            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* REQUISITION EDIT MODAL (FOR FACULTY / MODERATOR / ADMIN) */}
        {/* ====================================================================== */}
        {editingBooking && (
          <div className="fixed inset-0 z-100 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className={`border rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-fade-in-up max-h-[90vh] overflow-y-auto custom-scrollbar ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-800 text-white'}`}>
              
              <div className="flex items-start justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div>
                  <span className="bg-orange-500/20 text-orange-600 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                    Requisition Editor &bull; #{editingBooking.id}
                  </span>
                  <h3 className={`text-xl font-black ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>
                    Edit Requisition Details
                  </h3>
                </div>

                <button onClick={() => setEditingBooking(null)} className={`p-2 rounded-xl border cursor-pointer ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}>
                  ✕
                </button>
              </div>

              <form onSubmit={handleSaveRequisitionEdit} className="space-y-4">
                <div className={`p-3 rounded-2xl border text-xs flex items-center justify-between gap-2 ${
                  editingBooking.status === 'pending'
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                    : 'bg-blue-500/10 border-blue-500/30 text-blue-300'
                }`}>
                  <span className="font-bold flex items-center gap-1.5">
                    <ShieldCheck size={14}/>
                    {editingBooking.status === 'pending'
                      ? 'Pending Phase — Applicant can edit freely prior to Moderator/Admin review.'
                      : `Review Phase (${editingBooking.status}) — Staff Override Mode active.`}
                  </span>
                  <span className="text-[10px] font-mono">Re-sealed with ML-DSA-65</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Activity / Event Name</label>
                    <input 
                      type="text" 
                      value={editingBooking.event_name || ''} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, event_name: e.target.value })}
                      className={`w-full p-3 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Event Date</label>
                    <input
                      type="date"
                      value={editingBooking.edit_date ?? moment(editingBooking.start_time).format('YYYY-MM-DD')}
                      onChange={(e) => setEditingBooking({ ...editingBooking, edit_date: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Start Time</label>
                      <select
                        value={editingBooking.edit_start_time ?? moment(editingBooking.start_time).format('hh:mm A')}
                        onChange={(e) => setEditingBooking({ ...editingBooking, edit_start_time: e.target.value })}
                        className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      >
                        {TIME_SLOTS.map(slot => <option key={slot} value={slot}>{slot}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>End Time</label>
                      <select
                        value={editingBooking.edit_end_time ?? moment(editingBooking.end_time).format('hh:mm A')}
                        onChange={(e) => setEditingBooking({ ...editingBooking, edit_end_time: e.target.value })}
                        className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      >
                        {TIME_SLOTS.map(slot => <option key={slot} value={slot}>{slot}</option>)}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Coordinator Name</label>
                    <input 
                      type="text" 
                      value={editingBooking.coordinator || ''} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, coordinator: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Institute</label>
                    <select 
                      value={editingBooking.institute || 'VSIT'} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, institute: e.target.value })}
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    >
                      {['VSIT', 'VIT', 'VDT', 'VPT', 'VSB', 'VCP', 'VIIE'].map(inst => (
                        <option key={inst} value={inst}>{inst}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Booked Venue(s)</label>
                    <input 
                      type="text" 
                      value={editingBooking.venue || ''} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, venue: e.target.value })}
                      placeholder="Auditorium, M101..." 
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                      required
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Classroom / Lab Details</label>
                    <input 
                      type="text" 
                      value={editingBooking.classroom_lab_details || ''} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, classroom_lab_details: e.target.value })}
                      placeholder="e.g. M-304 IT Computer Lab" 
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Attendees Breakdown</label>
                    <input 
                      type="text" 
                      value={editingBooking.attendees || ''} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, attendees: e.target.value })}
                      placeholder="100 Students / 5 Others" 
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>

                  <div>
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>YouTube Live Stream URL</label>
                    <input 
                      type="url" 
                      value={editingBooking.youtube_live_url || ''} 
                      onChange={(e) => setEditingBooking({ ...editingBooking, youtube_live_url: e.target.value })}
                      placeholder="https://youtube.com/watch?v=..." 
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={`text-[10px] font-bold uppercase block mb-1 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Reason / Summary of Changes</label>
                    <input
                      type="text"
                      value={editingBooking.edit_reason || ''}
                      onChange={(e) => setEditingBooking({ ...editingBooking, edit_reason: e.target.value })}
                      placeholder="e.g. Updated expected count and time window prior to moderator review"
                      className={`w-full p-2.5 rounded-xl text-xs font-bold outline-none border ${theme === 'light' ? 'bg-white border-amber-300 text-amber-950' : 'bg-stone-950 border-stone-700 text-white'}`}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-3 border-t border-amber-500/20">
                  <button 
                    type="button" 
                    onClick={() => setEditingBooking(null)}
                    className={`px-4 py-2.5 rounded-xl text-xs font-bold border cursor-pointer ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit" 
                    className="px-6 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider text-white bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 shadow-lg shadow-orange-500/20 flex items-center gap-2 cursor-pointer"
                  >
                    <Check size={16}/> Save Requisition Changes
                  </button>
                </div>
              </form>

            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* EVENT DETAILS MODAL (CALENDAR POPOVER & EVENT FLEX VIEWER) */}
        {/* ====================================================================== */}
        {selectedEventModal && (
          <div className="fixed inset-0 z-100 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className={`border rounded-3xl p-6 sm:p-8 max-w-xl w-full shadow-2xl space-y-5 animate-fade-in-up max-h-[90vh] overflow-y-auto custom-scrollbar ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-800 text-white'}`}>
              
              {/* Event Flex Poster Preview Banner */}
              {selectedEventModal.event_flex_url && (
                <div className="h-48 w-full rounded-2xl overflow-hidden relative bg-stone-950 border border-stone-700 shadow-md">
                  <img src={selectedEventModal.event_flex_url} alt="Event Flex Banner" className="w-full h-full object-cover"/>
                  <span className="absolute top-2.5 left-2.5 bg-black/80 backdrop-blur-md px-3 py-1 rounded-xl text-xs font-black text-orange-400 border border-orange-500/30 flex items-center gap-1.5">
                    <Sparkles size={12}/> Event Flex Poster
                  </span>
                </div>
              )}

              <div className="flex items-start justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div>
                  <span className="bg-orange-500/20 text-orange-600 border border-orange-500/30 px-3 py-1 rounded-xl text-[10px] font-black uppercase tracking-wider mb-2 inline-block">
                    {selectedEventModal.institute} &bull; Approved Requisition
                  </span>
                  <h3 className={`text-xl font-black ${theme === 'light' ? 'text-amber-950' : 'text-white'}`}>{selectedEventModal.event_name}</h3>
                </div>

                <button onClick={() => setSelectedEventModal(null)} className={`p-2 rounded-xl border cursor-pointer ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}>
                  ✕
                </button>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2">
                  <MapPin size={15} className="text-orange-500 shrink-0"/>
                  <span><strong>Venue:</strong> {selectedEventModal.venue}</span>
                  {selectedEventModal.classroom_lab_details && (
                    <span className="text-amber-500 font-bold">({selectedEventModal.classroom_lab_details})</span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Clock size={15} className="text-amber-500 shrink-0"/>
                  <span><strong>Schedule (IST):</strong> {moment(selectedEventModal.start_time).format('D MMM YYYY, h:mm A')} - {moment(selectedEventModal.end_time).format('h:mm A')}</span>
                </div>

                <div className="flex items-center gap-2">
                  <User size={15} className="text-blue-500 shrink-0"/>
                  <span><strong>Coordinator:</strong> {selectedEventModal.coordinator} ({selectedEventModal.user_email})</span>
                </div>

                <div className="flex items-center gap-2">
                  <Users size={15} className="text-emerald-500 shrink-0"/>
                  <span><strong>Audience:</strong> {selectedEventModal.attendees}</span>
                </div>
              </div>

              {/* Attached Documents in Event Details */}
              <div className="space-y-2">
                {selectedEventModal.budget_doc_url && (
                  <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-500/30 flex items-center justify-between gap-2 text-xs">
                    <span className="text-emerald-400 font-bold flex items-center gap-1.5 truncate">
                      <FileText size={14}/> Budget Sheet: {selectedEventModal.budget_doc_name || 'Document'}
                    </span>
                    <a href={selectedEventModal.budget_doc_url} download={selectedEventModal.budget_doc_name || 'Budget_Document'} className="px-3 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg text-xs font-bold shrink-0">
                      Download
                    </a>
                  </div>
                )}

                {selectedEventModal.stage_design_doc_url && (
                  <div className="p-3 rounded-2xl bg-amber-950/20 border border-amber-500/30 flex items-center justify-between gap-2 text-xs">
                    <span className="text-amber-400 font-bold flex items-center gap-1.5 truncate">
                      <Layers size={14}/> Stage Design: {selectedEventModal.stage_design_doc_name || 'Layout Diagram'}
                    </span>
                    <a href={selectedEventModal.stage_design_doc_url} download={selectedEventModal.stage_design_doc_name || 'Stage_Design'} className="px-3 py-1 bg-amber-600 hover:bg-amber-500 text-white rounded-lg text-xs font-bold shrink-0">
                      Download
                    </a>
                  </div>
                )}

                {selectedEventModal.event_flow_doc_url && (
                  <div className="p-3 rounded-2xl bg-blue-950/20 border border-blue-500/30 flex items-center justify-between gap-2 text-xs">
                    <span className="text-blue-400 font-bold flex items-center gap-1.5 truncate">
                      <ClipboardList size={14}/> Event Flow Itinerary: {selectedEventModal.event_flow_doc_name || 'Schedule'}
                    </span>
                    <a href={selectedEventModal.event_flow_doc_url} download={selectedEventModal.event_flow_doc_name || 'Event_Flow'} className="px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-bold shrink-0">
                      Download
                    </a>
                  </div>
                )}

                {selectedEventModal.media_lab_gate_pass_url && (
                  <div className="p-3 rounded-2xl bg-purple-950/20 border border-purple-500/30 flex items-center justify-between gap-2 text-xs">
                    <span className="text-purple-400 font-bold flex items-center gap-1.5 truncate">
                      <FileCheck size={14}/> Media Lab Pass: {selectedEventModal.media_lab_gate_pass_name || 'Pass.pdf'}
                    </span>
                    <a href={selectedEventModal.media_lab_gate_pass_url} download={selectedEventModal.media_lab_gate_pass_name || 'Media_GatePass'} className="px-3 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-lg text-xs font-bold shrink-0">
                      Download
                    </a>
                  </div>
                )}
              </div>

              {selectedEventModal.items?.requirements && (
                <div className={`p-4 rounded-2xl border ${theme === 'light' ? 'bg-white border-amber-200' : 'bg-stone-950 border-stone-800'}`}>
                  <span className={`text-[10px] font-bold uppercase block mb-2 ${theme === 'light' ? 'text-amber-900/70' : 'text-stone-400'}`}>Verified Logistics Checklist</span>
                  <ul className="text-xs space-y-1">
                    {Object.entries(selectedEventModal.items.requirements).map(([k, v]) => (
                      <li key={k}>• <strong>{k}:</strong> {v}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-amber-500/20">
                <button onClick={() => generateGatePass(selectedEventModal)} className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs px-5 py-3 rounded-2xl flex items-center gap-2 shadow-lg shadow-orange-500/30 cursor-pointer">
                  <Download size={16}/> Download PDF Gate Pass
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB: DEPARTMENT HEAD TASK DISPATCH */}
        {/* ====================================================================== */}
        {activeTab === 'dept-head-dispatch' && (userRole === 'department_head' || userRole === 'admin') && (
          <div className="animate-fade-in-up space-y-6 max-w-6xl mx-auto">
            <div className="bg-gradient-to-r from-teal-950/80 to-slate-900 border border-teal-500/30 rounded-3xl p-6 sm:p-8 text-white shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="bg-teal-500/20 text-teal-300 border border-teal-500/30 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                  Department Head (HOD) Portal
                </span>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight mt-2 flex items-center gap-2.5">
                  <Building2 size={24} className="text-teal-400"/> Technical & Operations Task Dispatch
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  Review upcoming venue requisitions requiring department resources and assign specialized setup tasks directly to registered technicians.
                </p>
              </div>

              <div className="flex items-center gap-3 self-stretch sm:self-auto">
                <div className="bg-slate-900/90 border border-teal-500/20 px-4 py-2.5 rounded-2xl text-center">
                  <span className="text-[10px] font-black uppercase text-slate-400 block">Total Active Tasks</span>
                  <span className="text-lg font-black text-teal-400">{departmentTasks.length}</span>
                </div>
              </div>
            </div>

            {/* Bookings Requiring Department Action */}
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Sparkles size={14} className="text-teal-400"/> Approved & Upcoming Requisitions For Dispatch
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {bookings.map((booking) => {
                  const bookingTasks = departmentTasks.filter(t => t.bookingId === booking.id);
                  return (
                    <div key={booking.id} className="bg-slate-900 border border-slate-800 hover:border-teal-500/40 rounded-2xl p-5 shadow-lg transition-all space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="text-[10px] font-bold uppercase text-teal-400 bg-teal-950/60 border border-teal-800/60 px-2.5 py-0.5 rounded-md">
                            {booking.institute || 'VDT'} • Pass #{booking.pass_number || booking.id?.slice(0, 8)}
                          </span>
                          <h4 className="text-sm font-bold text-white mt-1.5 leading-snug">{booking.event_name}</h4>
                          <p className="text-xs text-slate-400 mt-0.5">{booking.venue} • {booking.start_time ? moment(booking.start_time).format('D MMM, h:mm A') : 'Scheduled'}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedBookingForTask(booking);
                            setDeptTaskModalMode('assign');
                            setDeptTaskModalOpen(true);
                          }}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-teal-600 hover:bg-teal-500 shadow-md shadow-teal-950/50 shrink-0 flex items-center gap-1.5"
                        >
                          <Send size={11}/> Assign Task
                        </button>
                      </div>

                      {/* Dispatched Tasks for this booking */}
                      {bookingTasks.length > 0 && (
                        <div className="pt-2 border-t border-slate-800 space-y-1.5">
                          <span className="text-[10px] font-bold uppercase text-slate-500">Assigned Tasks:</span>
                          {bookingTasks.map(t => (
                            <div 
                              key={t.id}
                              onClick={() => {
                                setSelectedTaskForReview(t);
                                setDeptTaskModalMode('review');
                                setDeptTaskModalOpen(true);
                              }}
                              className="p-2 bg-slate-950/60 border border-slate-800/80 hover:border-teal-500/30 rounded-lg text-xs flex items-center justify-between cursor-pointer"
                            >
                              <span className="text-slate-300 font-medium truncate max-w-[200px]">{t.taskTitle}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300' :
                                t.status === 'rejected' ? 'bg-rose-500/20 text-rose-300' :
                                t.status === 'modification_requested' ? 'bg-amber-500/20 text-amber-300' :
                                'bg-blue-500/20 text-blue-300'
                              }`}>
                                {t.status.replace('_', ' ')}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB: TECHNICIAN TASK EXECUTION PORTAL */}
        {/* ====================================================================== */}
        {activeTab === 'technician-tasks' && (userRole === 'technician' || userRole === 'admin') && (
          <div className="animate-fade-in-up space-y-6 max-w-5xl mx-auto">
            <div className="bg-gradient-to-r from-cyan-950/80 to-slate-900 border border-cyan-500/30 rounded-3xl p-6 sm:p-8 text-white shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                  Technician Operations Desk
                </span>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight mt-2 flex items-center gap-2.5">
                  <Wrench size={24} className="text-cyan-400"/> Assigned Logistics & Setup Tasks
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  View tasks assigned by your Department Head. If a task cannot be executed as scheduled, use <strong>Modify Task</strong> or <strong>Reject Task</strong> to request updates.
                </p>
              </div>
            </div>

            {/* Task List */}
            <div className="space-y-4">
              {departmentTasks.length === 0 ? (
                <div className="text-center py-20 bg-slate-900/60 rounded-3xl border border-dashed border-slate-800 text-slate-400">
                  <Wrench size={36} className="mx-auto text-slate-600 mb-3" />
                  <p className="font-bold text-sm">No tasks assigned at this moment.</p>
                </div>
              ) : (
                departmentTasks.map((t) => (
                  <div key={t.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          t.status === 'completed' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                          t.status === 'rejected' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                          t.status === 'modification_requested' ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                          'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                        }`}>
                          {t.status.replace('_', ' ')}
                        </span>
                        <h4 className="text-base font-bold text-white mt-1">{t.taskTitle}</h4>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedTaskForReview(t);
                            setDeptTaskModalMode('technician_action');
                            setDeptTaskModalOpen(true);
                          }}
                          className="px-4 py-2 rounded-xl text-xs font-bold text-cyan-300 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 shadow-sm"
                        >
                          Execute / Modify / Reject Task →
                        </button>
                      </div>
                    </div>

                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800/80 text-xs space-y-1 text-slate-300">
                      <p><strong className="text-slate-400">Target Event:</strong> {t.eventName} ({t.venue})</p>
                      <p><strong className="text-slate-400">Assigned By:</strong> {t.assignedBy}</p>
                      {t.taskDescription && <p><strong className="text-slate-400">Instructions:</strong> {t.taskDescription}</p>}
                      {t.rejectionReason && <p className="text-rose-400 font-bold"><strong>Rejection Reason:</strong> {t.rejectionReason}</p>}
                      {t.modificationNotes && <p className="text-amber-400 font-bold"><strong>Modification Notes:</strong> {t.modificationNotes}</p>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* TAB: EVENTS FLOW & TIMELINE SCHEDULE FOR EVENTS TEAM */}
        {/* ====================================================================== */}
        {activeTab === 'events-flow' && (userRole === 'events_incharge' || userRole === 'admin' || userRole === 'moderator') && (
          <div className="animate-fade-in-up space-y-6 max-w-6xl mx-auto">
            <div className="bg-gradient-to-r from-fuchsia-950/80 to-slate-900 border border-fuchsia-500/30 rounded-3xl p-6 sm:p-8 text-white shadow-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <span className="bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest">
                  Events Management Desk
                </span>
                <h2 className="text-xl sm:text-2xl font-black uppercase tracking-tight mt-2 flex items-center gap-2.5">
                  <CalendarClock size={24} className="text-fuchsia-400"/> Approved Event Flow & Stage Timelines
                </h2>
                <p className="text-xs text-slate-300 mt-1 max-w-2xl leading-relaxed">
                  Access complete post-approval schedule timelines, VIP guest flows, stage handovers, and certified Gate Passes.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {bookings.filter(b => b.status === 'approved').map((b) => (
                <div key={b.id} className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-emerald-400 bg-emerald-950/60 border border-emerald-800/60 px-2.5 py-0.5 rounded-md">
                        APPROVED GATE PASS #{b.pass_number || b.id?.slice(0, 8)}
                      </span>
                      <h4 className="text-base font-bold text-white mt-1">{b.event_name}</h4>
                      <p className="text-xs text-slate-400">{b.venue} • Coordinator: {b.coordinator}</p>
                    </div>

                    <button
                      onClick={() => generateGatePass(b)}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 shadow-md flex items-center gap-1.5"
                    >
                      <Download size={13}/> Download Gate Pass PDF
                    </button>
                  </div>

                  {/* Stage Timeline */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                      <span className="text-[10px] font-bold text-fuchsia-400 uppercase block">1. Setup & Handover</span>
                      <p className="text-slate-300 mt-0.5">T-60 min: Stage inspection & AV checklist verification</p>
                    </div>
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                      <span className="text-[10px] font-bold text-fuchsia-400 uppercase block">2. Main Proceedings</span>
                      <p className="text-slate-300 mt-0.5">{moment(b.start_time).format('h:mm A')} - {moment(b.end_time).format('h:mm A')}</p>
                    </div>
                    <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800">
                      <span className="text-[10px] font-bold text-fuchsia-400 uppercase block">3. Auditorium Clearance</span>
                      <p className="text-slate-300 mt-0.5">Post-Event: Equipment tally & venue restoration</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* FIRST TIME STAFF DEPARTMENT ONBOARDING MODAL */}
        {/* ====================================================================== */}
        <StaffOnboardingModal
          isOpen={staffOnboardingOpen}
          userEmail={userEmail}
          userName={userEmail ? userEmail.split('@')[0] : 'Staff Member'}
          onComplete={({ department, role }) => {
            setStaffOnboardingOpen(false);
            setUserRole(role);
            setUserRolesRegistry(getUserRolesRegistry());
            alert(`✅ Department configured as ${department}. Welcome to your role portal!`);
          }}
          onCancel={() => setStaffOnboardingOpen(false)}
        />

        {/* ====================================================================== */}
        {/* DEPARTMENT TASK DISPATCH & REVIEW MODAL */}
        {/* ====================================================================== */}
        <DepartmentTaskModal
          isOpen={deptTaskModalOpen}
          mode={deptTaskModalMode}
          booking={selectedBookingForTask}
          task={selectedTaskForReview}
          currentUser={{ email: userEmail, role: userRole, department: getUserDepartment(userEmail) }}
          onClose={() => setDeptTaskModalOpen(false)}
          onTaskUpdated={() => setDepartmentTasks(getDepartmentTasks())}
        />

        {/* ====================================================================== */}
        {/* COMPREHENSIVE PORTAL USER GUIDE & FAQ MODAL */}
        {/* ====================================================================== */}
        {showGuideModal && (
          <div className="fixed inset-0 z-100 bg-stone-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div className={`border rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl space-y-6 animate-fade-in-up max-h-[90vh] overflow-y-auto custom-scrollbar ${theme === 'light' ? 'bg-amber-50 border-amber-300 text-amber-950' : 'bg-stone-900 border-stone-800 text-white'}`}>
              
              <div className="flex items-start justify-between gap-4 border-b border-amber-500/20 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-3 rounded-2xl bg-orange-500/20 text-orange-500 border border-orange-500/30">
                    <HelpCircle size={24}/>
                  </div>
                  <div>
                    <h3 className="text-xl font-black uppercase tracking-tight text-amber-950 dark:text-white">Portal Requisition & Operations Guide</h3>
                    <p className="text-xs text-amber-900/70 dark:text-stone-400">Vidyalankar Dnyanpeeth Trust &bull; Official Booking Manual</p>
                  </div>
                </div>

                <button 
                  onClick={() => setShowGuideModal(false)} 
                  className={`p-2 rounded-xl border cursor-pointer ${theme === 'light' ? 'bg-amber-200/80 border-amber-300 text-amber-950' : 'bg-stone-800 border-stone-700 text-stone-300'}`}
                >
                  ✕
                </button>
              </div>

              {/* Step by Step Booking Process */}
              <div className="space-y-4 text-xs">
                <div className="p-4 rounded-2xl bg-orange-500/10 border border-orange-500/20 space-y-2">
                  <h4 className="font-black text-orange-600 dark:text-orange-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Sparkles size={14}/> 1. Requisition & Approval Lifecycle
                  </h4>
                  <ul className="space-y-1.5 text-stone-700 dark:text-stone-300">
                    <li>• <strong>Step 1 (Submission):</strong> Faculty selects institute, date, start/end time (including preparation), venue, and requirements.</li>
                    <li>• <strong>Step 2 (Moderator Verification):</strong> Department Moderator reviews booking logistics, checks conflicts, and authorizes.</li>
                    <li>• <strong>Step 3 (Admin Stamping & Department Clearance):</strong> Central Admin applies digital date stamp. IT, Facilities Management (FM), and Media departments coordinate backend readiness.</li>
                    <li>• <strong>Step 4 (Stamped Gate Pass):</strong> Automatically generated and formatted as <code className="bg-black/20 px-1 py-0.5 rounded font-mono">V-BOOKING-[event]-[date]-[index].pdf</code>.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/20 space-y-2">
                  <h4 className="font-black text-blue-600 dark:text-blue-400 uppercase tracking-wider flex items-center gap-1.5">
                    <Wrench size={14}/> 2. Department Allocation & Logistics
                  </h4>
                  <ul className="space-y-1.5 text-stone-700 dark:text-stone-300">
                    <li>• <strong>IT Department:</strong> Laser projectors, presentation computers, Wi-Fi LAN access, podium clickers, and AV mixer connections.</li>
                    <li>• <strong>Facilities Management (FM):</strong> Sound systems, wireless mics, stage design, VIP chairs, electrical 3-phase power, and cleanliness.</li>
                    <li>• <strong>Media Department:</strong> 4K video recording, official photography, and live streaming. Or choose <em>"Bring Own Media Team"</em> for external vendors.</li>
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/20 space-y-2">
                  <h4 className="font-black text-purple-600 dark:text-purple-400 uppercase tracking-wider flex items-center justify-between">
                    <span className="flex items-center gap-1.5"><Video size={14}/> 3. Media Hub & Lab Passes</span>
                    <a href="https://mediahub-murex.vercel.app/" target="_blank" rel="noreferrer" className="text-purple-400 underline flex items-center gap-1 font-bold">
                      Open Media Hub <ExternalLink size={11}/>
                    </a>
                  </h4>
                  <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
                    Media lab equipment bookings and photography authorizations can be scheduled directly at <a href="https://mediahub-murex.vercel.app/" target="_blank" rel="noreferrer" className="text-amber-500 font-bold underline">mediahub-murex.vercel.app</a>. Once issued, upload your Media Lab Gate Pass PDF into your requisition for instant administrative clearance.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 space-y-2">
                  <h4 className="font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                    <ShieldCheck size={14}/> 4. Seating Capacities & Anti-Conflict Logic
                  </h4>
                  <p className="text-stone-700 dark:text-stone-300 leading-relaxed">
                    Venues with seating capacity lower than your requested attendees are automatically disabled to prevent overcrowding. Double bookings for the same time and venue are strictly blocked.
                  </p>
                </div>
              </div>

              <div className="flex justify-end pt-2 border-t border-amber-500/20">
                <button 
                  onClick={() => setShowGuideModal(false)}
                  className="px-6 py-2.5 bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-bold text-xs uppercase tracking-wider rounded-xl shadow-md cursor-pointer"
                >
                  Got It, Close Guide
                </button>
              </div>

            </div>
          </div>
        )}

        {/* ====================================================================== */}
        {/* THEME & COLOR PALETTE STUDIO MODAL WITH 10S AUTO-ROLLBACK */}
        {/* ====================================================================== */}
        <ThemeStudioModal
          isOpen={themeStudioOpen}
          onClose={() => setThemeStudioOpen(false)}
        />

        {/* ====================================================================== */}
        {/* OFFICIAL ROLE-BASED GRAPHICAL PDF MANUALS MODAL */}
        {/* ====================================================================== */}
        <ManualDownloadsModal
          isOpen={manualsModalOpen}
          onClose={() => setManualsModalOpen(false)}
        />

      </main>

      {/* --- FOOTER CREDITS --- */}
      <footer className="mt-16 border-t border-stone-800 py-8 text-center text-xs text-stone-500">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Building2 size={16} className="text-orange-500"/>
            <span className="font-bold text-stone-400 uppercase tracking-wider">Vidyalankar Dnyanpeeth Trust</span>
          </div>

          <p className="text-[11px] text-stone-400 font-medium">
            Made by <strong className="text-amber-400 font-bold">Vidyalankar School of Information Technology</strong> for <strong className="text-white font-bold">Vidyalankar Dnyanpeeth Trust</strong>
          </p>

          <span className="text-[10px] text-stone-500 uppercase tracking-widest font-mono">
            &copy; {new Date().getFullYear()} VSIT &bull; VDT
          </span>
        </div>
      </footer>
    </div>
  );
}