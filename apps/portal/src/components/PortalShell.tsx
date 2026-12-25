"use client";

import { useEffect, useState } from "react";
import {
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
import { useMasteryProgress } from "@/hooks/useMasteryProgress";
import { CommandPalette } from "@/components/CommandPalette";
import { OverviewView } from "@/components/OverviewView";
import { ArchitectureMatrix } from "@/components/ArchitectureMatrix";
import { QuizArena } from "@/components/QuizArena";
import { LabView } from "@/components/LabView";
import type { PendingScenario, ScenarioId, TopicId, ViewId } from "@/types/portal";

export function PortalShell() {
  const {
    progress,
    toggleTopicComplete,
    recordQuizAnswer,
    clearQuizAnswers,
    resetAllProgress,
    exportProgressJson,
    importProgressJson,
  } = useMasteryProgress();

  const [view, setView] = useState<ViewId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [pendingScenario, setPendingScenario] = useState<PendingScenario | null>(null);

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

  const completedCount = progress.completedTopics.length;
  const correctQuizCount = QUIZ_QUESTIONS.filter(
    (q) => progress.quizAnswers[q.id] === q.correctIndex
  ).length;
  const masteryPct = Math.round(
    ((completedCount + correctQuizCount) / (TOPICS.length + QUIZ_QUESTIONS.length)) * 100
  );

  const currentViewLabel =
    view === "overview"
      ? "Overview"
      : view === "matrix"
      ? "Architecture Matrix"
      : view === "quiz"
      ? "Quiz Arena"
      : `${TOPIC_MAP[view].num} · ${TOPIC_MAP[view].shortTitle}`;

  const sidebarContent = (collapsed: boolean) => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-14 items-center justify-between border-b border-slate-800/80 px-3.5">
        <button
          type="button"
          onClick={() => navigate("overview")}
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-sky-500/35 bg-sky-500/15 font-mono text-xs font-bold text-sky-300">
            SD
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-white">System Design Labs</div>
              <div className="truncate font-mono text-[10px] text-slate-500">v1.1.1 · 7 Studios</div>
            </div>
          )}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          aria-label="Close navigation drawer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 overflow-y-auto p-2.5 space-y-4">
        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              Workspace
            </div>
          )}
          {[
            { id: "overview" as ViewId, label: "Overview", icon: LayoutGrid },
            { id: "matrix" as ViewId, label: "Architecture Matrix", icon: Table2 },
            { id: "quiz" as ViewId, label: `Quiz Arena (${correctQuizCount}/21)`, icon: Brain },
          ].map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigate(item.id)}
                title={item.label}
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-sky-500/15 text-sky-200 ring-1 ring-sky-500/35"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                }`}
              >
                <Icon className={`h-4 w-4 shrink-0 ${active ? "text-sky-400" : "text-slate-500"}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </div>

        <div className="space-y-1">
          {!collapsed && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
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
                className={`flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium transition-colors ${
                  active
                    ? `${accent.softBg} text-white ring-1 ${accent.border}`
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100"
                }`}
              >
                <span
                  className={`inline-flex h-5 w-6 shrink-0 items-center justify-center rounded font-mono text-[10px] font-bold border ${accent.badge}`}
                >
                  {topic.num}
                </span>
                {!collapsed && (
                  <>
                    <span className="truncate flex-1 text-left">{topic.shortTitle}</span>
                    {done && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Sidebar Mastery Footer */}
      {!collapsed && (
        <div className="border-t border-slate-800/80 p-3.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-slate-400">Overall Mastery</span>
            <span className="font-mono font-bold text-emerald-400 tabular-nums">{masteryPct}%</span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all"
              style={{ width: `${masteryPct}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex lg:flex-col shrink-0 border-r border-slate-800/80 bg-[#060911]/95 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? "w-[68px]" : "w-64"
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
            className="h-full w-68 border-r border-slate-800 bg-[#060911] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {sidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Top Command Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-slate-800/80 bg-[#060911]/85 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-800 bg-[#0d1322] p-1.5 text-slate-300 hover:border-slate-700 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              className="hidden rounded-lg border border-slate-800 bg-[#0d1322] p-1.5 text-slate-400 hover:border-slate-700 hover:text-slate-100 lg:inline-flex"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <span className="truncate rounded-lg border border-slate-800 bg-[#0d1322] px-2.5 py-1 font-mono text-xs font-medium text-slate-200">
              {currentViewLabel}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0d1322] px-3 py-1.5 text-xs text-slate-400 transition-colors hover:border-sky-500/45 hover:text-slate-200"
            >
              <Search className="h-3.5 w-3.5 text-sky-400" />
              <span className="hidden sm:inline">Search labs & scenarios...</span>
              <span className="inline-flex items-center gap-0.5 rounded border border-slate-700 bg-[#060911] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                <Command className="h-2.5 w-2.5" />K
              </span>
            </button>

            <div className="hidden sm:flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0d1322] px-2.5 py-1.5 text-[11px] font-mono">
              <span className="text-slate-400">Mastery</span>
              <span className="font-bold text-emerald-400 tabular-nums">{masteryPct}%</span>
            </div>

            <a
              href="https://github.com/neolia-monu/system-design-implementation"
              target="_blank"
              rel="noreferrer"
              aria-label="Open GitHub repository"
              title="GitHub repository"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0d1322] px-2.5 py-1.5 text-xs text-slate-300 transition-colors hover:border-sky-500/45 hover:text-white"
            >
              <Github className="h-3.5 w-3.5" />
              <span className="hidden md:inline">GitHub</span>
            </a>
          </div>
        </header>

        {/* Active View */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6">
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

          {view === "quiz" && (
            <QuizArena
              answers={progress.quizAnswers}
              onAnswer={recordQuizAnswer}
              onClearAnswers={clearQuizAnswers}
            />
          )}

          {view !== "overview" && view !== "matrix" && view !== "quiz" && (
            <LabView
              topicId={view}
              completed={progress.completedTopics.includes(view)}
              onToggleComplete={toggleTopicComplete}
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
        onExportProgress={exportProgressJson}
        onResetProgress={resetAllProgress}
      />
    </div>
  );
}
