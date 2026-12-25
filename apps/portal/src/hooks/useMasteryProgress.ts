"use client";

import { useCallback, useEffect, useState } from "react";
import type { MasteryProgress, TopicId } from "@/types/portal";
import { TOPICS } from "@/data/topics";

const STORAGE_KEY = "sd-labs-portal-mastery-v1";

const DEFAULT_PROGRESS: MasteryProgress = {
  version: 1,
  completedTopics: [],
  quizAnswers: {},
  completedResources: [],
  bookmarkedResources: [],
  updatedAt: new Date().toISOString(),
};

const VALID_TOPICS = new Set<string>(TOPICS.map((t) => t.id));

function uniqueStrings(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.filter((item): item is string => typeof item === "string" && item.trim().length > 0)));
}

function parseImportedProgress(raw: unknown): MasteryProgress | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  const rawTopics = Array.isArray(candidate.completedTopics)
    ? candidate.completedTopics.filter((t): t is TopicId => typeof t === "string" && VALID_TOPICS.has(t))
    : [];
  const rawAnswers: Record<string, number> = {};
  if (candidate.quizAnswers && typeof candidate.quizAnswers === "object") {
    for (const [k, v] of Object.entries(candidate.quizAnswers as Record<string, unknown>)) {
      if (typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 3) {
        rawAnswers[k] = v;
      }
    }
  }
  return {
    version: 1,
    completedTopics: Array.from(new Set(rawTopics)),
    quizAnswers: rawAnswers,
    completedResources: uniqueStrings(candidate.completedResources),
    bookmarkedResources: uniqueStrings(candidate.bookmarkedResources),
    updatedAt: typeof candidate.updatedAt === "string" ? candidate.updatedAt : new Date().toISOString(),
  };
}

export function useMasteryProgress() {
  const [progress, setProgress] = useState<MasteryProgress>(DEFAULT_PROGRESS);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = parseImportedProgress(JSON.parse(saved));
        if (parsed) setProgress(parsed);
      }
    } catch {
      // Ignore corrupt localStorage payloads
    } finally {
      setHydrated(true);
    }
  }, []);

  const persist = useCallback((next: MasteryProgress) => {
    setProgress(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
  }, []);

  const toggleTopicComplete = useCallback(
    (topicId: TopicId) => {
      const exists = progress.completedTopics.includes(topicId);
      const completedTopics = exists
        ? progress.completedTopics.filter((id) => id !== topicId)
        : [...progress.completedTopics, topicId];
      persist({ ...progress, completedTopics, updatedAt: new Date().toISOString() });
    },
    [progress, persist]
  );

  const recordQuizAnswer = useCallback(
    (questionId: string, optionIndex: number) => {
      persist({
        ...progress,
        quizAnswers: { ...progress.quizAnswers, [questionId]: optionIndex },
        updatedAt: new Date().toISOString(),
      });
    },
    [progress, persist]
  );

  const clearQuizAnswers = useCallback(
    (questionIds?: string[]) => {
      if (!questionIds) {
        persist({ ...progress, quizAnswers: {}, updatedAt: new Date().toISOString() });
        return;
      }
      const nextAnswers = { ...progress.quizAnswers };
      for (const id of questionIds) {
        delete nextAnswers[id];
      }
      persist({ ...progress, quizAnswers: nextAnswers, updatedAt: new Date().toISOString() });
    },
    [progress, persist]
  );

  const toggleResourceComplete = useCallback(
    (resourceId: string) => {
      const exists = progress.completedResources.includes(resourceId);
      const completedResources = exists
        ? progress.completedResources.filter((id) => id !== resourceId)
        : [...progress.completedResources, resourceId];
      persist({ ...progress, completedResources, updatedAt: new Date().toISOString() });
    },
    [progress, persist]
  );

  const toggleResourceBookmark = useCallback(
    (resourceId: string) => {
      const exists = progress.bookmarkedResources.includes(resourceId);
      const bookmarkedResources = exists
        ? progress.bookmarkedResources.filter((id) => id !== resourceId)
        : [...progress.bookmarkedResources, resourceId];
      persist({ ...progress, bookmarkedResources, updatedAt: new Date().toISOString() });
    },
    [progress, persist]
  );

  const resetAllProgress = useCallback(() => {
    persist({
      version: 1,
      completedTopics: [],
      quizAnswers: {},
      completedResources: [],
      bookmarkedResources: [],
      updatedAt: new Date().toISOString(),
    });
  }, [persist]);

  const exportProgressJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(progress, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `system-design-labs-mastery-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [progress]);

  const importProgressJson = useCallback(
    (text: string): { ok: boolean; error?: string } => {
      try {
        const parsed = parseImportedProgress(JSON.parse(text));
        if (!parsed) {
          return { ok: false, error: "Invalid mastery progress JSON format." };
        }
        persist({ ...parsed, updatedAt: new Date().toISOString() });
        return { ok: true };
      } catch {
        return { ok: false, error: "Could not parse JSON file." };
      }
    },
    [persist]
  );

  return {
    progress,
    hydrated,
    toggleTopicComplete,
    recordQuizAnswer,
    clearQuizAnswers,
    toggleResourceComplete,
    toggleResourceBookmark,
    resetAllProgress,
    exportProgressJson,
    importProgressJson,
  };
}
