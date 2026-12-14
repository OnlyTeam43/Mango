"use client";

import React, { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Bot, Crown, Lock, Menu, Search, ShieldCheck } from "lucide-react";
import { ComingSoonModal } from "@/components/ui/ComingSoonModal";
import { GlassCard } from "@/components/ui/GlassCard";
import { MangoLogo } from "@/components/ui/MangoLogo";
import { PillButton } from "@/components/ui/PillButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";
import { ProUpgradePaywall } from "@/features/billing/ProUpgradePaywall";
import { CalendarFilesView } from "@/features/calendar-files/CalendarFilesView";
import {
  CALENDAR_STORAGE_KEY,
  FILES_STORAGE_KEY,
  loadCalendarEvents,
  loadSharedFiles,
  saveCalendarEvents,
  saveSharedFiles,
  STARTER_CALENDAR_EVENTS,
  STARTER_SHARED_FILES,
} from "@/features/calendar-files/seedData";
import { DirectoryView } from "@/features/directory/DirectoryView";
import {
  DIRECTORY_STORAGE_KEY,
  loadDirectoryEntries,
  loadScratchpadState,
  saveDirectoryEntries,
  saveScratchpadState,
  SCRATCHPAD_STORAGE_KEY,
  STARTER_DIRECTORY_ENTRIES,
  STARTER_SCRATCHPAD_STATE,
} from "@/features/directory/seedData";
import { MangoSpaceView } from "@/features/mango-space/MangoSpaceView";
import { CrmPlatformView } from "@/features/crm/CrmPlatformView";
import { CrmBotView } from "@/features/crm/CrmBotView";
import {
  loadPillarPlans,
  savePillarPlans,
} from "@/features/mango-space/pillarSeedData";
import {
  AUTOMATIONS_STORAGE_KEY,
  CRM_STORAGE_KEY,
  loadCrmAutomations,
  loadCrmRecords,
  loadCrmTeamMembers,
  saveCrmAutomations,
  saveCrmRecords,
  saveCrmTeamMembers,
  STARTER_AUTOMATIONS,
  STARTER_CRM_RECORDS,
  STARTER_TEAM_MEMBERS,
  TEAM_STORAGE_KEY,
} from "@/features/mango-space/seedData";
import { NotesDocsView } from "@/features/notes/NotesDocsView";
import {
  DOCS_STORAGE_KEY,
  loadWorkspaceDocs,
  saveWorkspaceDocs,
  STARTER_DOCS,
} from "@/features/notes/seedData";
import {
  createSupabaseBrowserClient,
  isSupabaseConfigured,
} from "@/lib/supabase/client";
import { generateId } from "@/lib/utils";
import type {
  CalendarEvent,
  CrmAutomationRule,
  CrmInteraction,
  CrmRecord,
  CrmStage,
  CrmTeamMember,
  DirectoryEntry,
  SharedFileItem,
  UpcomingModule,
  WorkspaceDoc,
  WorkspaceScratchpadState,
} from "@/types/workspace";
import { HomeBentoView } from "./HomeBentoView";
import {
  WorkspaceAuthIntegrationsModal,
  type SyncStatus,
} from "./WorkspaceAuthIntegrationsModal";
import { WorkspaceSearchModal } from "./WorkspaceSearchModal";
import {
  WorkspaceSidebar,
  type ActiveWorkspaceSection,
} from "./WorkspaceSidebar";

const STORE_EVENT = "mango-workspace-store";
const emptySubscribe = () => () => {};

let cachedDirRaw: string | null | undefined;
let cachedDirVal: DirectoryEntry[] = STARTER_DIRECTORY_ENTRIES;

function getDirectorySnapshot(): DirectoryEntry[] {
  const raw = window.localStorage.getItem(DIRECTORY_STORAGE_KEY);
  if (raw !== cachedDirRaw) {
    cachedDirRaw = raw;
    cachedDirVal = loadDirectoryEntries();
  }
  return cachedDirVal;
}

let cachedScratchRaw: string | null | undefined;
let cachedScratchVal: WorkspaceScratchpadState = STARTER_SCRATCHPAD_STATE;

function getScratchpadSnapshot(): WorkspaceScratchpadState {
  const raw = window.localStorage.getItem(SCRATCHPAD_STORAGE_KEY);
  if (raw !== cachedScratchRaw) {
    cachedScratchRaw = raw;
    cachedScratchVal = loadScratchpadState();
  }
  return cachedScratchVal;
}

let cachedCrmRaw: string | null | undefined;
let cachedCrmVal: CrmRecord[] = STARTER_CRM_RECORDS;

function getCrmSnapshot(): CrmRecord[] {
  const raw = window.localStorage.getItem(CRM_STORAGE_KEY);
  if (raw !== cachedCrmRaw) {
    cachedCrmRaw = raw;
    cachedCrmVal = loadCrmRecords();
  }
  return cachedCrmVal;
}

let cachedTeamRaw: string | null | undefined;
let cachedTeamVal: CrmTeamMember[] = STARTER_TEAM_MEMBERS;

function getTeamSnapshot(): CrmTeamMember[] {
  const raw = window.localStorage.getItem(TEAM_STORAGE_KEY);
  if (raw !== cachedTeamRaw) {
    cachedTeamRaw = raw;
    cachedTeamVal = loadCrmTeamMembers();
  }
  return cachedTeamVal;
}

let cachedAutoRaw: string | null | undefined;
let cachedAutoVal: CrmAutomationRule[] = STARTER_AUTOMATIONS;

function getAutoSnapshot(): CrmAutomationRule[] {
  const raw = window.localStorage.getItem(AUTOMATIONS_STORAGE_KEY);
  if (raw !== cachedAutoRaw) {
    cachedAutoRaw = raw;
    cachedAutoVal = loadCrmAutomations();
  }
  return cachedAutoVal;
}

function persistTeamSnapshot(next: CrmTeamMember[]): void {
  saveCrmTeamMembers(next);
  cachedTeamRaw = undefined;
  window.dispatchEvent(new Event(STORE_EVENT));
}

function persistAutoSnapshot(next: CrmAutomationRule[]): void {
  saveCrmAutomations(next);
  cachedAutoRaw = undefined;
  window.dispatchEvent(new Event(STORE_EVENT));
}

let cachedDocsRaw: string | null | undefined;
let cachedDocsVal: WorkspaceDoc[] = STARTER_DOCS;

function getDocsSnapshot(): WorkspaceDoc[] {
  const raw = window.localStorage.getItem(DOCS_STORAGE_KEY);
  if (raw !== cachedDocsRaw) {
    cachedDocsRaw = raw;
    cachedDocsVal = loadWorkspaceDocs();
  }
  return cachedDocsVal;
}

let cachedCalRaw: string | null | undefined;
let cachedCalVal: CalendarEvent[] = STARTER_CALENDAR_EVENTS;

function getCalendarSnapshot(): CalendarEvent[] {
  const raw = window.localStorage.getItem(CALENDAR_STORAGE_KEY);
  if (raw !== cachedCalRaw) {
    cachedCalRaw = raw;
    cachedCalVal = loadCalendarEvents();
  }
  return cachedCalVal;
}

let cachedFilesRaw: string | null | undefined;
let cachedFilesVal: SharedFileItem[] = STARTER_SHARED_FILES;

function getFilesSnapshot(): SharedFileItem[] {
  const raw = window.localStorage.getItem(FILES_STORAGE_KEY);
  if (raw !== cachedFilesRaw) {
    cachedFilesRaw = raw;
    cachedFilesVal = loadSharedFiles();
  }
  return cachedFilesVal;
}

function subscribeStore(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(STORE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(STORE_EVENT, callback);
  };
}

function parseSectionParam(value: string | null): ActiveWorkspaceSection {
  if (
    value === "home" ||
    value === "directory" ||
    value === "notes" ||
    value === "crm" ||
    value === "bot" ||
    value === "calendar-files"
  ) {
    return value;
  }
  return "mango-space";
}

export function WorkspaceClient() {
  const searchParams = useSearchParams();
  const initialSection = parseSectionParam(searchParams.get("section"));

  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const entries = useSyncExternalStore(
    subscribeStore,
    getDirectorySnapshot,
    () => STARTER_DIRECTORY_ENTRIES
  );
  const scratchpad = useSyncExternalStore(
    subscribeStore,
    getScratchpadSnapshot,
    () => STARTER_SCRATCHPAD_STATE
  );
  const crmRecords = useSyncExternalStore(
    subscribeStore,
    getCrmSnapshot,
    () => STARTER_CRM_RECORDS
  );
  const docs = useSyncExternalStore(
    subscribeStore,
    getDocsSnapshot,
    () => STARTER_DOCS
  );
  const calendarEvents = useSyncExternalStore(
    subscribeStore,
    getCalendarSnapshot,
    () => STARTER_CALENDAR_EVENTS
  );
  const sharedFiles = useSyncExternalStore(
    subscribeStore,
    getFilesSnapshot,
    () => STARTER_SHARED_FILES
  );
  const teamMembers = useSyncExternalStore(
    subscribeStore,
    getTeamSnapshot,
    () => STARTER_TEAM_MEMBERS
  );
  const automations = useSyncExternalStore(
    subscribeStore,
    getAutoSnapshot,
    () => STARTER_AUTOMATIONS
  );

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [selectedCrmId, setSelectedCrmId] = useState<string | null>(null);
  const [manualSection, setManualSection] =
    useState<ActiveWorkspaceSection | null>(null);
  const activeSection = manualSection ?? initialSection;
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [botBubbleEnabled, setBotBubbleEnabled] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [upcomingModal, setUpcomingModal] = useState<UpcomingModule | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authResolved, setAuthResolved] = useState(() => !isSupabaseConfigured());
  const [isPro, setIsPro] = useState(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const autoPushTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refreshBillingStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/billing/status");
      if (!res.ok) return;
      const data = await res.json();
      setIsPro(Boolean(data.isPro));
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const pullFromCloud = useCallback(async () => {
    setSyncStatus("syncing");
    try {
      const res = await fetch("/api/sync");
      if (!res.ok) {
        setSyncStatus("error");
        return;
      }
      const data = await res.json();
      if (data.migrationRequired) {
        setSyncStatus("migration-required");
        return;
      }
      if (Array.isArray(data.crmRecords) && data.crmRecords.length > 0) {
        saveCrmRecords(data.crmRecords);
        cachedCrmRaw = undefined;
      }
      if (Array.isArray(data.docs) && data.docs.length > 0) {
        saveWorkspaceDocs(data.docs);
        cachedDocsRaw = undefined;
      }
      if (Array.isArray(data.plans) && data.plans.length > 0) {
        savePillarPlans(data.plans);
      }
      if (
        Array.isArray(data.calendarEvents) &&
        data.calendarEvents.length > 0
      ) {
        saveCalendarEvents(data.calendarEvents);
        cachedCalRaw = undefined;
      }
      if (Array.isArray(data.sharedFiles) && data.sharedFiles.length > 0) {
        saveSharedFiles(data.sharedFiles);
        cachedFilesRaw = undefined;
      }
      if (Array.isArray(data.teamMembers) && data.teamMembers.length > 0) {
        saveCrmTeamMembers(data.teamMembers);
        cachedTeamRaw = undefined;
      }
      if (Array.isArray(data.automations) && data.automations.length > 0) {
        saveCrmAutomations(data.automations);
        cachedAutoRaw = undefined;
      }
      window.dispatchEvent(new Event(STORE_EVENT));
      setSyncStatus("synced");
    } catch {
      setSyncStatus("error");
    }
  }, []);

  const pushToCloud = useCallback(async () => {
    setSyncStatus("syncing");
    try {
      const res = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          crmRecords: loadCrmRecords(),
          docs: loadWorkspaceDocs(),
          plans: loadPillarPlans(),
          calendarEvents: loadCalendarEvents(),
          sharedFiles: loadSharedFiles(),
          teamMembers: loadCrmTeamMembers(),
          automations: loadCrmAutomations(),
        }),
      });
      const data = await res.json();
      if (data.migrationRequired) {
        setSyncStatus("migration-required");
        return;
      }
      setSyncStatus(res.ok ? "synced" : "error");
    } catch {
      setSyncStatus("error");
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    let mounted = true;

    const initAuth = async () => {
      // Accept OAuth session tokens passed back from Android deep-link (mangoleads://auth)
      const search = new URLSearchParams(window.location.search);
      const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const at = search.get("mobile_at") ?? hashParams.get("mobile_at");
      const rt = search.get("mobile_rt") ?? hashParams.get("mobile_rt");

      if (at && rt) {
        search.delete("mobile_at");
        search.delete("mobile_rt");
        search.delete("ts");
        const cleanQs = search.toString();
        window.history.replaceState(
          null,
          "",
          `${window.location.pathname}${cleanQs ? `?${cleanQs}` : ""}`
        );
        const { data: sessionData } = await supabase.auth.setSession({
          access_token: at,
          refresh_token: rt,
        });
        if (!mounted) return;
        const setEmail = sessionData.user?.email ?? sessionData.session?.user?.email ?? null;
        if (setEmail) {
          setUserEmail(setEmail);
          setAuthResolved(true);
          void pullFromCloud();
          void refreshBillingStatus();
          return;
        }
      }

      const { data } = await supabase.auth.getUser();
      if (!mounted) return;
      const email = data.user?.email ?? null;
      setUserEmail(email);
      setAuthResolved(true);
      if (email) {
        void pullFromCloud();
        void refreshBillingStatus();
      } else {
        setIsPro(false);
      }
    };

    void initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email ?? null;
      setUserEmail(email);
      setAuthResolved(true);
      if (email) {
        void pullFromCloud();
        void refreshBillingStatus();
      } else {
        setSyncStatus("local");
        setIsPro(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [pullFromCloud, refreshBillingStatus]);

  const scheduleAutoSync = useCallback(() => {
    if (!userEmail) return;
    if (autoPushTimerRef.current) clearTimeout(autoPushTimerRef.current);
    autoPushTimerRef.current = setTimeout(() => {
      void pushToCloud();
    }, 1200);
  }, [pushToCloud, userEmail]);

  const handleDirectGoogleSignIn = async () => {
    if (!isSupabaseConfigured()) {
      setSignInOpen(true);
      return;
    }
    const isAndroid =
      typeof navigator !== "undefined" &&
      navigator.userAgent.includes("MangoLeadsAndroid");

    if (isAndroid) {
      // Hand off to Chrome /auth/mobile-login so Chrome owns PKCE verifier + returns via mangoleads://auth
      window.location.replace(`${window.location.origin}/auth/mobile-login`);
      return;
    }

    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setSignInOpen(true);
      }
    } catch {
      setSignInOpen(true);
    }
  };

  const handleSignOut = async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    setUserEmail(null);
    setIsPro(false);
    setSyncStatus("local");
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const updateEntries = (next: DirectoryEntry[]) => {
    saveDirectoryEntries(next);
    cachedDirRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
    scheduleAutoSync();
  };

  const updateScratchpad = (next: WorkspaceScratchpadState) => {
    saveScratchpadState(next);
    cachedScratchRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
    scheduleAutoSync();
  };

  const updateCrmRecords = (next: CrmRecord[]) => {
    saveCrmRecords(next);
    cachedCrmRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
    scheduleAutoSync();
  };

  const updateDocs = (next: WorkspaceDoc[]) => {
    saveWorkspaceDocs(next);
    cachedDocsRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
    scheduleAutoSync();
  };

  const updateCalendarEvents = (next: CalendarEvent[]) => {
    saveCalendarEvents(next);
    cachedCalRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
    scheduleAutoSync();
  };

  const updateSharedFiles = (next: SharedFileItem[]) => {
    saveSharedFiles(next);
    cachedFilesRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
    scheduleAutoSync();
  };

  const handleUpsertEntry = (entry: DirectoryEntry) => {
    const exists = entries.some((e) => e.id === entry.id);
    const next = exists
      ? entries.map((e) => (e.id === entry.id ? entry : e))
      : [entry, ...entries];
    updateEntries(next);
    setSelectedEntryId(entry.id);
  };

  const handleDeleteEntry = (id: string) => {
    updateEntries(entries.filter((e) => e.id !== id));
  };

  const handleTogglePin = (id: string) => {
    updateEntries(
      entries.map((entry) => {
        if (entry.id !== id) return entry;
        if (entry.type === "person") {
          return { ...entry, isFavorite: !entry.isFavorite };
        }
        return { ...entry, pinned: !entry.pinned };
      })
    );
  };

  const handleUpsertCrm = (record: CrmRecord) => {
    const exists = crmRecords.some((r) => r.id === record.id);
    const next = exists
      ? crmRecords.map((r) => (r.id === record.id ? record : r))
      : [record, ...crmRecords];
    updateCrmRecords(next);
    setSelectedCrmId(record.id);
  };

  const handleDeleteCrm = (id: string) => {
    updateCrmRecords(crmRecords.filter((r) => r.id !== id));
  };

  const handleToggleCrmPin = (id: string) => {
    updateCrmRecords(
      crmRecords.map((r) => (r.id === id ? { ...r, pinned: !r.pinned } : r))
    );
  };

  const handleChangeCrmStage = (id: string, stage: CrmStage) => {
    updateCrmRecords(
      crmRecords.map((r) =>
        r.id === id
          ? { ...r, stage, updatedAt: new Date().toISOString() }
          : r
      )
    );
  };

  const handleAddCrmInteraction = (
    id: string,
    channel: CrmInteraction["channel"],
    note: string
  ) => {
    const now = new Date().toISOString();
    updateCrmRecords(
      crmRecords.map((r) =>
        r.id === id
          ? {
              ...r,
              updatedAt: now,
              interactions: [
                {
                  id: generateId("int"),
                  channel,
                  note,
                  createdAt: now,
                },
                ...r.interactions,
              ],
            }
          : r
      )
    );
  };

  const sectionLabel =
    activeSection === "home"
      ? "Home Bento"
      : activeSection === "mango-space"
      ? "Mango Space"
      : activeSection === "crm"
      ? "CRM"
      : activeSection === "bot"
      ? "Bot"
      : activeSection === "directory"
      ? "Directory"
      : activeSection === "notes"
      ? "Notes & Docs"
      : "Calendar & Files";

  const requiresPro =
    activeSection === "home" ||
    activeSection === "directory" ||
    activeSection === "calendar-files";

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <WorkspaceSidebar
        activeSection={activeSection}
        onSelectSection={setManualSection}
        isPro={isPro}
        userEmail={userEmail}
        onOpenUpgrade={() => setManualSection("directory")}
        onOpenSignIn={() => setSignInOpen(true)}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Clean Commercial Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="flex h-14 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open workspace menu"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] lg:hidden"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setDesktopSidebarOpen((prev) => !prev)}
                aria-label="Toggle workspace sidebar"
                className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] lg:inline-flex"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex min-w-0 items-center gap-2 text-sm">
                <span className="truncate font-semibold text-[var(--text-primary)]">
                  {BRAND.name}
                </span>
                <span className="text-[var(--text-secondary)]">/</span>
                <span className="truncate text-[var(--text-secondary)]">
                  {sectionLabel}
                </span>
                {isPro && (
                  <span className="hidden items-center gap-1 rounded-md bg-[#FF9F0A]/15 px-2 py-0.5 text-[10px] font-semibold text-[#FF9F0A] sm:inline-flex">
                    <Crown className="h-3 w-3" aria-hidden="true" />
                    Pro
                  </span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {userEmail && (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                >
                  <Search className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Search</span>
                  <kbd className="hidden rounded bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-semibold md:inline">
                    ⌘K
                  </kbd>
                </button>
              )}

              <div className="hidden sm:block">
                <ThemeToggle variant="compact" />
              </div>

              <button
                type="button"
                onClick={() => setSignInOpen(true)}
                className="inline-flex h-9 items-center rounded-lg bg-[#1D1D1F] px-3.5 text-xs font-semibold text-[#F5F5F7] transition hover:opacity-90 dark:bg-[#F5F5F7] dark:text-[#0B0B0F]"
              >
                {userEmail ? "Settings" : "Sign In"}
              </button>
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {!hydrated || !authResolved ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              ))}
            </div>
          ) : !userEmail ? (
            <div className="mx-auto max-w-lg py-8">
              <GlassCard
                variant="elevated"
                radius="xl"
                padding="lg"
                className="space-y-5 text-center"
              >
                <div className="mx-auto flex justify-center">
                  <MangoLogo size="md" />
                </div>
                <div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#30D158]/15 px-3 py-1 text-[11px] font-semibold text-[#248A3D] dark:text-[#30D158]">
                    <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Free Plan Included After Sign-In
                  </span>
                  <h2 className="mt-3 text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
                    Sign in to access Mango Space &amp; Notes
                  </h2>
                  <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                    Get free cloud access to Mango Space CRM and Notes &amp; Docs, or upgrade anytime for ₹199/mo to unlock Home Bento, Directory, Calendar &amp; Files.
                  </p>
                </div>

                <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
                  <PillButton
                    variant="mango"
                    size="md"
                    onClick={() => void handleDirectGoogleSignIn()}
                  >
                    Continue with Google
                  </PillButton>
                  <PillButton
                    variant="outline"
                    size="md"
                    onClick={() => setSignInOpen(true)}
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    Email / Sign In
                  </PillButton>
                </div>
              </GlassCard>
            </div>
          ) : requiresPro && !isPro ? (
            <ProUpgradePaywall
              featureName={sectionLabel}
              userEmail={userEmail}
              onOpenSignIn={() => setSignInOpen(true)}
              onUpgraded={refreshBillingStatus}
            />
          ) : activeSection === "mango-space" ? (
            <MangoSpaceView
              records={crmRecords}
              selectedId={selectedCrmId}
              onSelectId={setSelectedCrmId}
              onUpsertRecord={handleUpsertCrm}
              onDeleteRecord={handleDeleteCrm}
              onTogglePin={handleToggleCrmPin}
              onChangeStage={handleChangeCrmStage}
              onAddInteraction={handleAddCrmInteraction}
              onResetStarters={() => {
                updateCrmRecords(STARTER_CRM_RECORDS);
                setSelectedCrmId(null);
              }}
              teamMembers={teamMembers}
              automations={automations}
              onChangeTeam={(next) => {
                persistTeamSnapshot(next);
                scheduleAutoSync();
              }}
              onChangeAutomations={(next) => {
                persistAutoSnapshot(next);
                scheduleAutoSync();
              }}
            />
          ) : activeSection === "directory" ? (
            <DirectoryView
              entries={entries}
              selectedId={selectedEntryId}
              onSelectId={setSelectedEntryId}
              onUpsertEntry={handleUpsertEntry}
              onDeleteEntry={handleDeleteEntry}
              onTogglePin={handleTogglePin}
              onResetStarters={() => {
                updateEntries(STARTER_DIRECTORY_ENTRIES);
                setSelectedEntryId(null);
              }}
            />
          ) : activeSection === "notes" ? (
            <NotesDocsView docs={docs} onChangeDocs={updateDocs} />
          ) : activeSection === "crm" ? (
            <CrmPlatformView />
          ) : activeSection === "bot" ? (
            <CrmBotView
              botBubbleEnabled={botBubbleEnabled}
              onToggleBotBubble={setBotBubbleEnabled}
            />
          ) : activeSection === "calendar-files" ? (
            <CalendarFilesView
              events={calendarEvents}
              files={sharedFiles}
              crmRecords={crmRecords}
              onChangeEvents={updateCalendarEvents}
              onChangeFiles={updateSharedFiles}
            />
          ) : (
            <HomeBentoView
              entries={entries}
              scratchpad={scratchpad}
              onChangeScratchpad={updateScratchpad}
              onOpenDirectory={() => setManualSection("directory")}
              onSelectUpcoming={setUpcomingModal}
            />
          )}
        </main>
      </div>

      <ComingSoonModal
        module={upcomingModal}
        open={Boolean(upcomingModal)}
        onClose={() => setUpcomingModal(null)}
        onSelectModule={setUpcomingModal}
      />

      <WorkspaceSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        isPro={isPro}
        entries={entries}
        crmRecords={crmRecords}
        docs={docs}
        onSelectEntry={(id) => {
          setManualSection("directory");
          setSelectedEntryId(id);
        }}
        onSelectCrmRecord={(id) => {
          setManualSection("mango-space");
          setSelectedCrmId(id);
        }}
        onSelectDoc={() => setManualSection("notes")}
        onSelectUpcoming={setUpcomingModal}
      />

      <WorkspaceAuthIntegrationsModal
        open={signInOpen}
        onClose={() => setSignInOpen(false)}
        userEmail={userEmail}
        isPro={isPro}
        syncStatus={syncStatus}
        onSyncCompleted={pullFromCloud}
        onPullCloud={pullFromCloud}
        onPushCloud={pushToCloud}
        onSignOut={handleSignOut}
      />

      {userEmail && botBubbleEnabled && typeof navigator !== "undefined" && !navigator.userAgent.includes("MangoLeadsAndroid") && (
        <button
          type="button"
          onClick={() =>
            setManualSection(activeSection === "bot" ? "crm" : "bot")
          }
          title="MangoLeads Bot Copilot"
          className="fixed right-5 bottom-5 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-gradient-to-r from-[#FF9F0A] via-[#FF6B4A] to-[#FF375F] px-4 text-xs font-semibold text-white shadow-[0_12px_28px_-8px_rgba(255,107,74,0.65)] transition hover:scale-105"
        >
          <Bot className="h-4 w-4" aria-hidden="true" />
          <span>Bot</span>
        </button>
      )}
    </div>
  );
}
