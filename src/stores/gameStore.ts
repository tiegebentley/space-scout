"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { PlayerProgress, SkillRatings, CompletedDrill, Achievement, GameMode, MatchConfig, WingerBounds, RulePreset } from "@/types/game";
import type { Lesson } from "@/types/lessons";
import { XP_TABLE, LEVEL_NAMES, WINGER_X_BOUNDS } from "@/engine/constants";
import * as sync from "@/lib/sync";

interface GameStore {
  // navigation / mode
  currentMode: GameMode | null;
  matchConfig: MatchConfig;
  setMode: (mode: GameMode | null) => void;
  setMatchConfig: (config: Partial<MatchConfig>) => void;

  // player progress (persisted)
  progress: PlayerProgress;
  addXp: (amount: number) => void;
  recordDrill: (drill: CompletedDrill) => void;
  recordMatch: () => void;
  recordLesson: (lessonId: string, scorePct?: number) => void;
  updateSkill: (skill: keyof SkillRatings, delta: number) => void;
  unlockAchievement: (achievement: Achievement) => void;

  // winger zones
  wingerBounds: WingerBounds;
  setWingerBounds: (bounds: WingerBounds) => void;

  // custom rule presets
  customPresets: RulePreset[];
  savePreset: (preset: RulePreset) => void;
  deletePreset: (id: string) => void;

  // custom lessons authored in /author (persisted locally + synced to Supabase)
  customLessons: Lesson[];
  // ids of lessons published into the shared program (master only). Published
  // lessons resolve as program content for everyone, not "your lessons".
  publishedIds: string[];
  saveCustomLesson: (lesson: Lesson, opts?: { publish?: boolean }) => void;
  deleteCustomLesson: (id: string) => void;
  // Load server content into the store on login, merging any local-only items up.
  hydrateContent: () => Promise<void>;
  // Clear all per-user content (on sign-out) so the next user on this browser
  // starts clean and never sees the previous user's lessons/progress/presets.
  resetUserContent: () => void;

  // audio
  soundEnabled: boolean;
  toggleSound: () => void;
}

function calcLevel(totalXp: number): { level: number; xp: number; xpToNext: number } {
  let level = 0;
  for (let i = 0; i < XP_TABLE.length; i++) {
    if (totalXp >= XP_TABLE[i]) level = i;
    else break;
  }
  const current = XP_TABLE[level] || 0;
  const next = XP_TABLE[level + 1] || XP_TABLE[XP_TABLE.length - 1] + 5000;
  return { level, xp: totalXp - current, xpToNext: next - current };
}

// Merge two progress snapshots without losing anything: completions are unioned,
// best scores kept, counters take the max. Used when signing in so a completion
// recorded on this device but not yet saved to the server isn't wiped by the
// (older) server copy.
export function mergeProgress(a: PlayerProgress, b: PlayerProgress): PlayerProgress {
  const base = (b.totalXp ?? 0) > (a.totalXp ?? 0) ? b : a;
  const scores: Record<string, number> = { ...(a.lessonScores ?? {}) };
  for (const [k, v] of Object.entries(b.lessonScores ?? {})) scores[k] = Math.max(scores[k] ?? 0, v);
  const longer = <T,>(x: T[] = [], y: T[] = []) => (x.length >= y.length ? x : y);
  const dates: Record<string, { first: string; last: string }> = { ...(a.lessonDates ?? {}) };
  for (const [k, v] of Object.entries(b.lessonDates ?? {})) {
    const c = dates[k];
    dates[k] = c ? { first: c.first < v.first ? c.first : v.first, last: c.last > v.last ? c.last : v.last } : v;
  }
  return {
    ...base,
    completedLessons: Array.from(new Set([...(a.completedLessons ?? []), ...(b.completedLessons ?? [])])),
    lessonScores: scores,
    lessonDates: dates,
    achievements: Array.from(new Set([...(a.achievements ?? []), ...(b.achievements ?? [])])),
    drillsCompleted: longer(a.drillsCompleted, b.drillsCompleted),
    matchesPlayed: Math.max(a.matchesPlayed ?? 0, b.matchesPlayed ?? 0),
  };
}

const DEFAULT_PROGRESS: PlayerProgress = {
  level: 0,
  xp: 0,
  xpToNext: XP_TABLE[1],
  totalXp: 0,
  skills: {
    passing: 20,
    movement: 20,
    defending: 20,
    shooting: 20,
    positioning: 20,
    gameReading: 20,
  },
  drillsCompleted: [],
  matchesPlayed: 0,
  achievements: [],
  completedLessons: [],
  lessonScores: {},
};

export const useGameStore = create<GameStore>()(
  persist(
    (set, get) => ({
      currentMode: null,
      matchConfig: {
        duration: 180000,
        format: "5v5",
        speed: 38,
        aiDifficulty: "medium",
        buildoutLines: false,
        offside: true,
        offsideLine: true,
      },
      setMode: (mode) => set({ currentMode: mode }),
      setMatchConfig: (config) =>
        set((s) => ({ matchConfig: { ...s.matchConfig, ...config } })),

      progress: DEFAULT_PROGRESS,

      addXp: (amount) =>
        set((s) => {
          const totalXp = s.progress.totalXp + amount;
          const { level, xp, xpToNext } = calcLevel(totalXp);
          return {
            progress: { ...s.progress, totalXp, level, xp, xpToNext },
          };
        }),

      recordDrill: (drill) =>
        set((s) => ({
          progress: {
            ...s.progress,
            drillsCompleted: [...s.progress.drillsCompleted, drill],
          },
        })),

      recordMatch: () =>
        set((s) => ({
          progress: {
            ...s.progress,
            matchesPlayed: s.progress.matchesPlayed + 1,
          },
        })),

      recordLesson: (lessonId, scorePct) => {
        set((s) => {
          const done = s.progress.completedLessons ?? [];
          const scores = { ...(s.progress.lessonScores ?? {}) };
          if (scorePct != null) {
            scores[lessonId] = Math.max(scores[lessonId] ?? 0, scorePct); // keep best
          }
          const now = new Date().toISOString();
          const prevDate = (s.progress.lessonDates ?? {})[lessonId];
          return {
            progress: {
              ...s.progress,
              completedLessons: done.includes(lessonId) ? done : [...done, lessonId],
              lessonScores: scores,
              lessonDates: { ...(s.progress.lessonDates ?? {}), [lessonId]: { first: prevDate?.first ?? now, last: now } },
            },
          };
        });
        // Save a completion to the server RIGHT AWAY (not just via the debounced
        // background sync) so closing the app straight after finishing a lesson
        // can't lose it. No-op when signed out.
        void sync.saveProgress(get().progress);
      },

      updateSkill: (skill, delta) =>
        set((s) => ({
          progress: {
            ...s.progress,
            skills: {
              ...s.progress.skills,
              [skill]: Math.min(99, Math.max(1, s.progress.skills[skill] + delta)),
            },
          },
        })),

      unlockAchievement: (achievement) =>
        set((s) => {
          if (s.progress.achievements.some((a) => a.id === achievement.id)) return s;
          return {
            progress: {
              ...s.progress,
              achievements: [...s.progress.achievements, achievement],
            },
          };
        }),

      wingerBounds: { lw: { ...WINGER_X_BOUNDS.lw }, rw: { ...WINGER_X_BOUNDS.rw } },
      setWingerBounds: (bounds) => set({ wingerBounds: bounds }),

      customPresets: [],
      savePreset: (preset) => {
        void sync.upsertPreset({ id: preset.id, name: preset.name ?? "Preset", data: preset });
        set((s) => ({
          customPresets: [
            ...s.customPresets.filter((p) => p.id !== preset.id),
            preset,
          ],
        }));
      },
      deletePreset: (id) => {
        void sync.deletePreset(id);
        set((s) => ({
          customPresets: s.customPresets.filter((p) => p.id !== id),
        }));
      },

      customLessons: [],
      publishedIds: [],
      saveCustomLesson: (lesson, opts) =>
        set((s) => {
          const publish = opts?.publish ?? s.publishedIds.includes(lesson.id);
          // Write through to Supabase (RLS gates who may publish / edit what).
          void sync.upsertLesson(lesson, publish);
          return {
            customLessons: [
              ...s.customLessons.filter((l) => l.id !== lesson.id),
              lesson,
            ],
            publishedIds: publish
              ? Array.from(new Set([...s.publishedIds, lesson.id]))
              : s.publishedIds.filter((id) => id !== lesson.id),
          };
        }),
      deleteCustomLesson: (id) => {
        void sync.deleteLesson(id);
        set((s) => ({
          customLessons: s.customLessons.filter((l) => l.id !== id),
          publishedIds: s.publishedIds.filter((p) => p !== id),
        }));
      },
      hydrateContent: async () => {
        const [remoteLessons, remoteProgress, remotePresets] = await Promise.all([
          sync.fetchLessons(),
          sync.fetchProgress(),
          sync.fetchPresets(),
        ]);
        set((s) => {
          // Merge: server wins on conflicts; local-only lessons get pushed up.
          const serverIds = new Set(remoteLessons.map((r) => r.lesson.id));
          const localOnly = s.customLessons.filter((l) => !serverIds.has(l.id));
          localOnly.forEach((l) => void sync.upsertLesson(l, false)); // migrate up
          const merged = [...remoteLessons.map((r) => r.lesson), ...localOnly];
          const published = remoteLessons.filter((r) => r.isPublished).map((r) => r.lesson.id);
          // Progress: merge server + local (nothing completed on this device is
          // lost), then push the merged result up.
          const mergedProgress = remoteProgress ? mergeProgress(s.progress, remoteProgress) : s.progress;
          void sync.saveProgress(mergedProgress);
          const presets = remotePresets.length
            ? remotePresets.map((p) => p.data as RulePreset)
            : s.customPresets;
          return {
            customLessons: merged,
            publishedIds: Array.from(new Set([...s.publishedIds, ...published])),
            progress: mergedProgress,
            customPresets: presets,
          };
        });
      },
      resetUserContent: () =>
        set({
          customLessons: [],
          publishedIds: [],
          customPresets: [],
          progress: DEFAULT_PROGRESS,
        }),

      soundEnabled: true,
      toggleSound: () => set((s) => ({ soundEnabled: !s.soundEnabled })),
    }),
    {
      name: "space-scout-progress",
      partialize: (state) => ({
        progress: state.progress,
        soundEnabled: state.soundEnabled,
        wingerBounds: state.wingerBounds,
        customPresets: state.customPresets,
        customLessons: state.customLessons,
      }),
    }
  )
);

export { LEVEL_NAMES };
