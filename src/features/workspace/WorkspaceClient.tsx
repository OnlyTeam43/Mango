"use client";

import React, { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { Menu, Search } from "lucide-react";
import { ComingSoonModal } from "@/components/ui/ComingSoonModal";
import { PillButton } from "@/components/ui/PillButton";
import { ThemeToggle } from "@/components/ui/ThemeToggle";
import { BRAND } from "@/config/brand";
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
import {
  loadPillarPlans,
  savePillarPlans,
} from "@/features/mango-space/pillarSeedData";
import {
  CRM_STORAGE_KEY,
  loadCrmRecords,
  saveCrmRecords,
  STARTER_CRM_RECORDS,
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
  CrmInteraction,
  CrmRecord,
  CrmStage,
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
    value === "mango-space" ||
    value === "directory" ||
    value === "notes" ||
    value === "calendar-files"
  ) {
    return value;
  }
  return "home";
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

  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [selectedCrmId, setSelectedCrmId] = useState<string | null>(null);
  const [manualSection, setManualSection] =
    useState<ActiveWorkspaceSection | null>(null);
  const activeSection = manualSection ?? initialSection;
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [upcomingModal, setUpcomingModal] = useState<UpcomingModule | null>(
    null
  );
  const [searchOpen, setSearchOpen] = useState(false);
  const [signInOpen, setSignInOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");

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

    void supabase.auth.getUser().then(({ data }) => {
      if (!mounted) return;
      const email = data.user?.email ?? null;
      setUserEmail(email);
      if (email) {
        void pullFromCloud();
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const email = session?.user?.email ?? null;
      setUserEmail(email);
      if (email) {
        void pullFromCloud();
      } else {
        setSyncStatus("local");
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [pullFromCloud]);

  const handleSignOut = async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    setUserEmail(null);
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
  };

  const updateScratchpad = (next: WorkspaceScratchpadState) => {
    saveScratchpadState(next);
    cachedScratchRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
  };

  const updateCrmRecords = (next: CrmRecord[]) => {
    saveCrmRecords(next);
    cachedCrmRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
  };

  const updateDocs = (next: WorkspaceDoc[]) => {
    saveWorkspaceDocs(next);
    cachedDocsRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
  };

  const updateCalendarEvents = (next: CalendarEvent[]) => {
    saveCalendarEvents(next);
    cachedCalRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
  };

  const updateSharedFiles = (next: SharedFileItem[]) => {
    saveSharedFiles(next);
    cachedFilesRaw = undefined;
    window.dispatchEvent(new Event(STORE_EVENT));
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
      ? "Mango Space · CRM"
      : activeSection === "directory"
      ? "Directory"
      : activeSection === "notes"
      ? "Notes & Docs"
      : "Calendar & Files";

  return (
    <div className="flex min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <WorkspaceSidebar
        activeSection={activeSection}
        onSelectSection={setManualSection}
        onSelectUpcoming={setUpcomingModal}
        onOpenSignIn={() => setSignInOpen(true)}
        desktopOpen={desktopSidebarOpen}
        mobileOpen={mobileDrawerOpen}
        onCloseMobile={() => setMobileDrawerOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Frosted Workspace Bar */}
        <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-glass)] backdrop-blur-2xl">
          <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex min-w-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="Open workspace menu"
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setDesktopSidebarOpen((prev) => !prev)}
                aria-label="Toggle workspace sidebar"
                className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition hover:border-[var(--border-strong)] lg:inline-flex"
              >
                <Menu className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[var(--text-primary)] sm:text-base">
                    {BRAND.name}
                  </span>
                  <span className="hidden rounded-full bg-[#FF9F0A]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#FF9F0A] sm:inline-flex">
                    {userEmail
                      ? syncStatus === "synced"
                        ? "Cloud Synced"
                        : syncStatus === "syncing"
                        ? "Syncing..."
                        : "Cloud"
                      : "Local"}
                  </span>
                </div>
                <p className="truncate text-xs text-[var(--text-secondary)] sm:text-sm">
                  {sectionLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 text-xs font-medium text-[var(--text-secondary)] transition hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="hidden rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] font-semibold md:inline">
                  ⌘K
                </kbd>
              </button>

              <div className="hidden sm:block">
                <ThemeToggle variant="compact" />
              </div>

              <PillButton
                variant="primary"
                size="sm"
                onClick={() => setSignInOpen(true)}
                className="h-10 px-4"
              >
                {userEmail ? "Account & MCP" : "Sign In / MCP"}
              </PillButton>
            </div>
          </div>
        </header>

        {/* Main Workspace Content */}
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          {!hydrated ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-40 animate-pulse rounded-[24px] border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                />
              ))}
            </div>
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
        syncStatus={syncStatus}
        onSyncCompleted={pullFromCloud}
        onPullCloud={pullFromCloud}
        onPushCloud={pushToCloud}
        onSignOut={handleSignOut}
      />
    </div>
  );
}
