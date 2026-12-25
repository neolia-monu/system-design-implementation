"use client";

import { useEffect, useState } from "react";
import {
  BookMarked,
  Brain,
  CheckCircle2,
  Command,
  Github,
  LayoutGrid,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Table2,
  X,
} from "lucide-react";
import { ACCENT_STYLES, TOPIC_MAP, TOPICS } from "@/data/topics";
import { QUIZ_QUESTIONS } from "@/data/quiz";
import { LEARNING_RESOURCES } from "@/data/resources";
import { useMasteryProgress } from "@/hooks/useMasteryProgress";
import { CommandPalette } from "@/components/CommandPalette";
import { OverviewView } from "@/components/OverviewView";
import { ArchitectureMatrix } from "@/components/ArchitectureMatrix";
import { ResourcesView } from "@/components/ResourcesView";
import { QuizArena } from "@/components/QuizArena";
import { LabView } from "@/components/LabView";
import type { PendingScenario, ScenarioId, TextScale, TopicId, ViewId } from "@/types/portal";

const TEXT_SCALE_KEY = "sd-portal-text-scale";

const TEXT_SCALE_OPTIONS: { id: TextScale; label: string; title: string }[] = [
  { id: "md", label: "A", title: "Standard text size (16px)" },
  { id: "lg", label: "A+", title: "Large text size (17.5px)" },
  { id: "xl", label: "A++", title: "Extra large text size (19px)" },
];

export function PortalShell() {
  const {
    progress,
    toggleTopicComplete,
    recordQuizAnswer,
    clearQuizAnswers,
    toggleResourceComplete,
    toggleResourceBookmark,
    resetAllProgress,
    exportProgressJson,
    importProgressJson,
  } = useMasteryProgress();

  const [view, setView] = useState<ViewId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pendingScenario, setPendingScenario] = useState<PendingScenario | null>(null);
  const [textScale, setTextScale] = useState<TextScale>("md");

  // Load persisted reading comfort text scale
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(TEXT_SCALE_KEY);
      if (saved === "md" || saved === "lg" || saved === "xl") {
        setTextScale(saved);
        document.documentElement.dataset.textScale = saved;
      } else {
        document.documentElement.dataset.textScale = "md";
      }
    } catch {
      document.documentElement.dataset.textScale = "md";
    }
  }, []);

  const applyTextScale = (next: TextScale) => {
    setTextScale(next);
    document.documentElement.dataset.textScale = next;
    try {
      window.localStorage.setItem(TEXT_SCALE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  // Global Ctrl+K / Cmd+K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const navigate = (next: ViewId) => {
    setView(next);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const launchScenario = (topicId: TopicId, scenario: ScenarioId) => {
    setPendingScenario({ topicId, scenario, nonce: Date.now() });
    navigate(topicId);
  };

  const completedTopicsCount = progress.completedTopics.length;
  const correctQuizCount = QUIZ_QUESTIONS.filter(
    (q) => progress.quizAnswers[q.id] === q.correctIndex
  ).length;
  const completedResourcesCount = progress.completedResources.length;
  const totalMasteryItems =
    TOPICS.length + QUIZ_QUESTIONS.length + LEARNING_RESOURCES.length;
  const masteryPct = totalMasteryItems
    ? Math.round(
        ((completedTopicsCount + correctQuizCount + completedResourcesCount) /
          totalMasteryItems) *
          100
      )
    : 0;

  const currentViewLabel =
    view === "overview"
      ? "Overview"
      : view === "matrix"
      ? "Architecture Matrix"
      : view === "library"
      ? "Study Library"
      : view === "quiz"
      ? "Quiz Arena"
      : `${TOPIC_MAP[view].num} · ${TOPIC_MAP[view].shortTitle}`;

  const sidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-4">
        <button
          type="button"
          onClick={() => navigate("overview")}
          className="flex min-w-0 items-center gap-3 text-left"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-500/35 bg-sky-500/15 font-mono text-sm font-bold text-sky-300">
            SD
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">System Design Labs</div>
              <div className="truncate font-mono text-xs text-slate-400">v1.2.0 · 7 Studios</div>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-800 lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-5 overflow-y-auto p-3">
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Workspace
            </div>
          )}
          {[
            { id: "overview" as ViewId, label: "Overview", icon: LayoutGrid },
            { id: "matrix" as ViewId, label: "Architecture Matrix", icon: Table2 },
            {
              id: "library" as ViewId,
              label: `Study Library (${completedResourcesCount}/${LEARNING_RESOURCES.length})`,
              icon: BookMarked,
            },
            {
              id: "quiz" as ViewId,
              label: `Quiz Arena (${correctQuizCount}/${QUIZ_QUESTIONS.length})`,
              icon: Brain,
            },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                title={item.label}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-sky-500/15 text-sky-100 ring-1 ring-sky-500/35"
                    : "text-slate-300 hover:bg-slate-800/65 hover:text-white"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-sky-400" : "text-slate-400"}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          {!collapsed && (
            <div className="px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Interactive Labs
            </div>
          )}
          {TOPICS.map((topic) => {
            const active = view === topic.id;
            const done = progress.completedTopics.includes(topic.id);
            const accent = ACCENT_STYLES[topic.accent];
            return (
              <button
                key={topic.id}
                type="button"
                onClick={() => navigate(topic.id)}
                title={`${topic.num} · ${topic.title}`}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? `${accent.softBg} text-white ring-1 ${accent.border}`
                    : "text-slate-300 hover:bg-slate-800/65 hover:text-white"
                }`}
              >
                <span
                  className={`inline-flex h-6 w-7 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-bold ${accent.badge}`}
                >
                  {topic.num}
                </span>
                {!collapsed && (
                  <>
                    <span className="flex-1 truncate text-left">{topic.shortTitle}</span>
                    {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sidebar Mastery Footer */}
      {!collapsed && (
        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-300">Overall Mastery</span>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">{masteryPct}%</span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all"
              style={{ width: `${masteryPct}%` }}
            />
          </div>
          <div className="mt-2 text-xs text-slate-400 tabular-nums">
            {completedTopicsCount}/{TOPICS.length} labs · {correctQuizCount}/{QUIZ_QUESTIONS.length} quiz · {completedResourcesCount}/{LEARNING_RESOURCES.length} resources
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside
        className={`sticky top-0 hidden h-screen shrink-0 border-r border-slate-800/80 bg-[#060911]/95 transition-all duration-200 lg:flex lg:flex-col ${
          sidebarCollapsed ? "w-[72px]" : "w-72"
        }`}
      >
        {sidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex bg-slate-950/75 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="h-full w-72 border-r border-slate-800 bg-[#060911] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-800/80 bg-[#060911]/90 px-4 backdrop-blur-md">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-800 bg-[#0d1322] p-2 text-slate-300 hover:border-slate-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden rounded-lg border border-slate-800 bg-[#0d1322] p-2 text-slate-300 hover:border-slate-700 hover:text-white lg:inline-flex"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <span className="truncate rounded-lg border border-slate-800 bg-[#0d1322] px-3 py-1.5 font-mono text-xs font-medium text-slate-200">
              {currentViewLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Live Text Size Comfort Toggle */}
            <div
              className="hidden sm:inline-flex items-center rounded-xl border border-slate-800 bg-[#0d1322] p-0.5"
              role="group"
              aria-label="Text size comfort"
            >
              {TEXT_SCALE_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyTextScale(opt.id)}
                  title={opt.title}
                  aria-pressed={textScale === opt.id}
                  className={`rounded-lg px-2 py-1 font-mono text-xs font-semibold transition-colors ${
                    textScale === opt.id
                      ? "bg-sky-500/20 text-sky-200"
                      : "text-slate-400 hover:text-slate-100"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0d1322] px-3 py-1.5 text-sm text-slate-300 transition-colors hover:border-sky-500/45 hover:text-white"
            >
              <Search className="h-4 w-4 text-sky-400" />
              <span className="hidden md:inline">Search labs, guides &amp; videos...</span>
              <span className="inline-flex items-center gap-0.5 rounded border border-slate-700 bg-[#060911] px-1.5 py-0.5 font-mono text-xs text-slate-300">
                <Command className="h-3 w-3" />K
              </span>
            </button>

            <div className="hidden xl:flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0d1322] px-3 py-1.5 font-mono text-xs">
              <span className="text-slate-400">Mastery</span>
              <span className="font-bold text-emerald-400 tabular-nums">{masteryPct}%</span>
            </div>

            <a
              href="https://github.com/neolia-monu/system-design-implementation"
              target="_blank"
              rel="noreferrer"
              aria-label="Open GitHub repository"
              title="GitHub repository"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d1322] px-3 py-1.5 text-sm text-slate-200 transition-colors hover:border-sky-500/45 hover:text-white"
            >
              <Github className="h-4 w-4" />
              <span className="hidden lg:inline">GitHub</span>
            </a>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-[1480px] flex-1 p-4 sm:p-6">
          {view === "overview" && (
            <OverviewView
              progress={progress}
              onNavigate={navigate}
              onLaunchScenario={launchScenario}
              onToggleComplete={toggleTopicComplete}
              onExportProgress={exportProgressJson}
              onImportProgress={importProgressJson}
              onResetProgress={resetAllProgress}
            />
          )}

          {view === "matrix" && (
            <div className="animate-fade-in">
              <ArchitectureMatrix
                completedTopics={progress.completedTopics}
                onOpenTopic={(id) => navigate(id)}
              />
            </div>
          )}

          {view === "library" && (
            <div className="animate-fade-in">
              <ResourcesView
                completedResources={progress.completedResources}
                bookmarkedResources={progress.bookmarkedResources}
                onToggleComplete={toggleResourceComplete}
                onToggleBookmark={toggleResourceBookmark}
                onOpenTopic={(id) => navigate(id)}
              />
            </div>
          )}

          {view === "quiz" && (
            <QuizArena
              answers={progress.quizAnswers}
              onAnswer={recordQuizAnswer}
              onClearAnswers={clearQuizAnswers}
            />
          )}

          {view !== "overview" &&
            view !== "matrix" &&
            view !== "library" &&
            view !== "quiz" && (
              <LabView
                topicId={view}
                completed={progress.completedTopics.includes(view)}
                onToggleComplete={toggleTopicComplete}
                completedResources={progress.completedResources}
                bookmarkedResources={progress.bookmarkedResources}
                onToggleResourceComplete={toggleResourceComplete}
                onToggleResourceBookmark={toggleResourceBookmark}
                pendingScenario={pendingScenario}
              />
            )}
        </main>
      </div>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        onNavigate={navigate}
        onLaunchScenario={launchScenario}
        onSetTextScale={applyTextScale}
        onExportProgress={exportProgressJson}
        onResetProgress={resetAllProgress}
      />
    </div>
  );
}
