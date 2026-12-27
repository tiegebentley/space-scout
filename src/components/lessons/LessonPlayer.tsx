"use client";
// Drives a Lesson's ordered steps: explanation cards, graded scenarios (with the
// lab learn loop — hints, 5 tries, reveal), and a final "play" step that preloads
// a space-scout match config and routes to /play. Tracks per-scenario correctness
// for a score, shows a finish summary with a % + Retry, and records completion
// (+ best score) in the store.
import { courseForLesson } from "@/data/lessons";
import { BackButton } from "@/components/ui/BackButton";
import { useMemo, useState, useCallback, useEffect, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { TapButton } from "@/components/ui/TapButton";
import { clsx } from "clsx";
import { ScenarioBoard, type ScenarioResult } from "./ScenarioBoard";
import { ScenarioView } from "./ScenarioView";
import { SsgView } from "@/components/ssg/SsgView";
import { useGameStore } from "@/stores/gameStore";
import { videoUrl, type Lesson } from "@/types/lessons";
import { useAuth } from "@/lib/auth/AuthProvider";

export function LessonPlayer({ lesson, progressId }: { lesson: Lesson; progressId?: string }) {
  // Progress is keyed by the id the COURSE lists (the route id). A saved edit of
  // a built-in has id "custom-of-<id>", and recording under that id meant the
  // course never showed the lesson as done.
  const pid = progressId ?? lesson.id;
  // Back returns to the lesson's course (or Learn for standalone lessons).
  const ownCourse = courseForLesson(pid);
  const backHref = ownCourse ? `/learn/course/${ownCourse.id}` : lesson.learnCategory ? `/learn?cat=${lesson.learnCategory}` : "/learn";
  const router = useRouter();
  const searchParams = useSearchParams();
  const setMatchConfig = useGameStore((s) => s.setMatchConfig);
  const recordLesson = useGameStore((s) => s.recordLesson);
  // When the game routes back here (?feedback=1), open straight into the
  // feedback summary. The score is read from the matchConfig.lessonReturn that
  // the play step stashed (this fresh mount has no in-memory results).
  const returningForFeedback = searchParams.get("feedback") === "1";
  const lessonReturn = useGameStore.getState().matchConfig?.lessonReturn;

  const [stepIdx, setStepIdx] = useState(0);
  const [resolved, setResolved] = useState(false); // current scenario can advance
  const [objectiveMet, setObjectiveMet] = useState(false); // live-scenario complete
  // correctness keyed by scenario id (so retrying a step doesn't double count)
  const [results, setResults] = useState<Record<string, boolean>>({});
  const [showSummary, setShowSummary] = useState(returningForFeedback);
  const [runId, setRunId] = useState(0); // bump to remount the board on retry
  // Video steps already watched (by step index), so going Back doesn't re-lock them.
  const [watched, setWatched] = useState<Record<number, boolean>>({});
  // Coaches/admins can skip videos (they've seen them; players must watch).
  const { can } = useAuth();
  const canSkipVideo = can("author:open");
  // Which version of a two-version video step is showing: 0 = main (AI Coach), 1 = alt.
  // The last choice is remembered so a player who prefers one sees it first next time.
  const [videoPick, setVideoPick] = useState<0 | 1>(() => {
    try { return typeof window !== "undefined" && localStorage.getItem("siq-video-pick") === "1" ? 1 : 0; } catch { return 0; }
  });
  // Natural shape of the video showing (vertical films are 9:16, the in-person
  // board recordings are near-square), so the player doesn't letterbox them.
  const [videoAspect, setVideoAspect] = useState<Record<string, string>>({});
  const pickVideo = (v: 0 | 1) => { setVideoPick(v); try { localStorage.setItem("siq-video-pick", String(v)); } catch {} };

  // Post-lesson feedback (rating + optional comment, emailed to the coach)
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [fbState, setFbState] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const step = lesson.steps[stepIdx];
  const total = lesson.steps.length;
  const scenarioCount = useMemo(() => lesson.steps.filter((s) => s.kind === "scenario" || (s.kind === "video" && !!s.decision)).length, [lesson]);
  // Freeze-and-decide on a real-game clip: per step, whether we're asking and what was picked.
  const [decide, setDecide] = useState<Record<number, { phase: "asking" | "answered"; picked: number }>>({});
  const clipRef = useRef<HTMLVideoElement | null>(null);

  const onResult = useCallback(
    (r: ScenarioResult) => {
      setResolved(r.solved);
      if (step.kind === "scenario") {
        setResults((prev) => ({ ...prev, [step.scenario.id]: r.correct }));
      }
    },
    [step]
  );

  const canAdvance =
    step.kind === "explain" ||
    (step.kind === "scenario" && resolved) ||
    (step.kind === "live-scenario" && objectiveMet) ||
    (step.kind === "small-sided" && objectiveMet) ||
    (step.kind === "video" && ((watched[stepIdx] && (!step.decision || decide[stepIdx]?.phase === "answered")) || canSkipVideo));

  const isLastStep = stepIdx >= total - 1;

  // Each step starts at the top of the page (not wherever the last one was scrolled to).
  useEffect(() => { window.scrollTo({ top: 0 }); }, [stepIdx]);

  const goNext = useCallback(() => {
    if (stepIdx >= total - 1) return;
    setResolved(false);
    setObjectiveMet(false);
    setStepIdx((i) => i + 1);
  }, [stepIdx, total]);

  const goBack = useCallback(() => {
    // On the first step, "Back" exits the lesson (was a dead/greyed button).
    if (stepIdx === 0) { router.push(backHref); return; }
    setResolved(false);
    setObjectiveMet(false);
    setStepIdx((i) => i - 1);
  }, [stepIdx, router]);

  // When returning from the game for feedback, the in-memory results are gone —
  // use the score the play step stashed in lessonReturn.
  const liveScore = useMemo(() => Object.values(results).filter(Boolean).length, [results]);
  const score = returningForFeedback && lessonReturn ? lessonReturn.score : liveScore;
  const pct =
    returningForFeedback && lessonReturn
      ? lessonReturn.pct
      : scenarioCount > 0
        ? Math.round((liveScore / scenarioCount) * 100)
        : 100;

  // Finishing a lesson WITHOUT a final play step used to dead-end: "Next" on
  // the last step was a no-op and completion was never recorded. Now the last
  // step's button becomes "Complete Lesson" → records the lesson and shows the
  // summary (which links back to the lessons list).
  const finishLesson = useCallback(() => {
    recordLesson(pid, pct);
    setShowSummary(true);
  }, [pid, pct, recordLesson]);

  const launchGame = useCallback(() => {
    if (step.kind !== "play") return;
    // Launch straight into the configured game (skip the /play setup screen).
    // Carry lesson context so the game's "Full time" screen can route back here
    // to the feedback summary — every completed lesson should be ratable.
    recordLesson(pid, pct);
    setMatchConfig({
      ...step.matchConfig,
      fromLesson: true,
      lessonReturn: { id: pid, title: lesson.title, score, total: scenarioCount, pct },
    });
    router.push("/play");
  }, [step, pid, lesson.title, score, scenarioCount, pct, recordLesson, setMatchConfig, router]);

  const retry = useCallback(() => {
    setResults({}); setDecide({});
    setResolved(false);
    setStepIdx(0);
    setShowSummary(false);
    setRunId((n) => n + 1);
    setRating(0);
    setComment("");
    setFbState("idle");
  }, []);

  const progressPct = useMemo(() => Math.round(((stepIdx + 1) / total) * 100), [stepIdx, total]);

  const submitFeedback = useCallback(async () => {
    if (rating < 1 || fbState === "sending") return;
    setFbState("sending");
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lessonId: lesson.id,
          lessonTitle: lesson.title,
          score,
          total: scenarioCount,
          pct,
          rating,
          comment: comment.trim(),
        }),
      });
      setFbState(res.ok ? "sent" : "error");
    } catch {
      setFbState("error");
    }
  }, [rating, fbState, lesson.id, lesson.title, score, scenarioCount, pct, comment]);

  // ----- Finish summary -----
  if (showSummary) {
    const low = pct < 60;
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-4">
        <div className="w-full max-w-md text-center bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-8">
          <h1 className="font-[Fredoka] font-bold text-2xl text-[#16241c] mb-1">{lesson.title}</h1>
          <p className="text-sm font-bold text-[#5d6f63]">Lesson complete!</p>
          <div className={clsx("font-[Fredoka] font-black my-4 leading-none", low ? "text-[#E0463B] text-5xl" : "text-[#2B8A4E] text-6xl")}>
            {pct}%
          </div>
          <p className="text-sm font-bold text-[#5d6f63] mb-6">
            You got {score} of {scenarioCount} scenarios right.
          </p>

          {/* Rating + feedback (emailed to the coach) */}
          <FeedbackBlock
            rating={rating}
            setRating={setRating}
            comment={comment}
            setComment={setComment}
            fbState={fbState}
            onSubmit={submitFeedback}
          />

          <div className="flex flex-col gap-2">
            <Link href={backHref} className="rounded-xl bg-[#2E6FE0] text-white font-extrabold text-sm py-3">Back to lessons</Link>
            <TapButton onTap={retry} className="rounded-xl bg-white border border-[rgba(20,60,35,.15)] text-[#33433a] font-bold text-sm py-3 cursor-pointer">
              Retry lesson
            </TapButton>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      {/* Wider while showing a scenario so the field + side panel sit side by side */}
      <div className={clsx("w-full", step.kind === "scenario" || step.kind === "live-scenario" ? "max-w-5xl" : "max-w-xl")} data-step={step.kind}>
        {/* Header + progress */}
        <div className="flex items-center justify-between mb-2">
          <BackButton href={backHref} label="Lessons" />
          <div className="flex items-center gap-3">
            {scenarioCount > 0 && (
              <span className="text-xs font-extrabold text-[#2B8A4E]">Score {score}/{scenarioCount}</span>
            )}
            <span className="text-xs font-extrabold tracking-wide text-[#5d6f63]">Step {stepIdx + 1} / {total}</span>
          </div>
        </div>
        <h1 className="font-[Fredoka] font-bold text-2xl text-[#16241c] mb-1">{lesson.title}</h1>
        <div className="w-full bg-[#e8f0e6] rounded-full h-2.5 overflow-hidden mb-5">
          <div className="h-full bg-gradient-to-r from-[#3f87ef] to-[#2E6FE0] rounded-full transition-all duration-300" style={{ width: `${progressPct}%` }} />
        </div>

        {step.kind === "explain" && (
          <div className="bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-6 mb-5">
            <h2 className="font-[Fredoka] font-semibold text-xl text-[#2E6FE0] mb-2">{step.title}</h2>
            <p className="text-[15px] leading-relaxed font-semibold text-[#33433a]">{step.body}</p>
          </div>
        )}

        {step.kind === "video" && (() => {
          const showAlt = !!step.alt && videoPick === 1;
          const dec = !showAlt ? step.decision : undefined;
          const ds = decide[stepIdx];
          const vsrc = showAlt ? step.alt!.src : step.src;
          const vposter = showAlt ? step.alt!.poster : step.poster;
          return (
          <div className="bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-4 mb-5">
            <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-1">{step.title}</h2>
            {step.body && <p className="text-sm font-semibold text-[#5d6f63] mb-3">{step.body}</p>}
            {step.alt && (
              <div role="tablist" aria-label="Choose a version" className="flex mx-auto mb-3 w-fit rounded-full bg-[#E3F5E8] p-1">
                {([[0, step.label || "AI Coach"], [1, step.alt.label || "Coach Marcus"]] as [0 | 1, string][]).map(([v, lbl]) => (
                  <button key={v} role="tab" aria-selected={videoPick === v} onClick={() => pickVideo(v)}
                    className={`px-4 h-8 rounded-full text-sm font-extrabold cursor-pointer transition-colors ${videoPick === v ? "bg-[#2B8A4E] text-white shadow" : "text-[#2B8A4E]"}`}>
                    {lbl}
                  </button>
                ))}
              </div>
            )}
            <video
              ref={clipRef}
              key={`${stepIdx}-${vsrc}`}
              src={videoUrl(vsrc)}
              poster={videoUrl(vposter)}
              controls
              playsInline
              preload="metadata"
              className="block mx-auto rounded-xl bg-black w-auto max-w-full"
              style={{ maxHeight: "68vh", aspectRatio: videoAspect[vsrc] ?? "9 / 16" }}
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth && v.videoHeight) setVideoAspect((a) => ({ ...a, [vsrc]: `${v.videoWidth} / ${v.videoHeight}` }));
              }}
              onPlay={(e) => { if (dec && decide[stepIdx]?.phase === "asking") e.currentTarget.pause(); }}
              onTimeUpdate={(e) => {
                const v = e.currentTarget;
                if (dec && !decide[stepIdx] && v.currentTime >= dec.pauseAt) {
                  v.pause(); v.currentTime = dec.pauseAt;
                  setDecide((d) => ({ ...d, [stepIdx]: { phase: "asking", picked: -1 } }));
                }
                if (!watched[stepIdx] && v.duration > 0 && v.currentTime >= v.duration * 0.9) setWatched((w) => ({ ...w, [stepIdx]: true }));
              }}
              onEnded={() => setWatched((w) => ({ ...w, [stepIdx]: true }))}
            />
            {dec && ds && (
              <div className="mt-3 rounded-xl border border-[rgba(20,60,35,.12)] bg-[#F3FAF5] p-3" data-testid="clip-decision">
                <p className="text-[11px] font-extrabold tracking-wide text-[#2B8A4E] mb-1">PAUSED: YOUR DECISION</p>
                <p className="text-sm font-bold text-[#16241c] mb-2">{dec.question}</p>
                <div className="flex flex-col gap-2">
                  {dec.choices.map((c, i) => {
                    const done = ds.phase === "answered"; const mine = ds.picked === i;
                    return (
                      <button key={i} disabled={done}
                        onClick={() => {
                          setDecide((d) => ({ ...d, [stepIdx]: { phase: "answered", picked: i } }));
                          setResults((prev) => (dec.id in prev ? prev : { ...prev, [dec.id]: c.correct }));
                        }}
                        className={`text-left px-3 py-2 rounded-lg text-sm font-semibold border transition-colors ${done ? (c.correct ? "bg-[#DFF3E6] border-[#2B8A4E] text-[#16241c]" : mine ? "bg-[#FDE8E4] border-[#C2410C] text-[#16241c]" : "bg-white border-[rgba(20,60,35,.1)] text-[#5d6f63]") : "bg-white border-[rgba(20,60,35,.15)] hover:border-[#2B8A4E] cursor-pointer"}`}>
                        {c.text}
                      </button>
                    );
                  })}
                </div>
                {ds.phase === "asking" && dec.nudge && <p className="mt-2 text-xs font-semibold text-[#5d6f63]">Hint: {dec.nudge}</p>}
                {ds.phase === "answered" && (
                  <>
                    <p className="mt-2 text-sm font-semibold text-[#33433a]">{dec.choices[ds.picked]?.correct ? "Good read. " : "Not quite. "}{dec.explanation}</p>
                    <button onClick={() => { clipRef.current?.play(); }} className="mt-2 px-4 h-9 rounded-full bg-[#2B8A4E] text-white text-sm font-extrabold cursor-pointer">Watch what happened ▶</button>
                  </>
                )}
              </div>
            )}
            {!watched[stepIdx] && canSkipVideo && (
              <p className="text-[11px] font-bold text-[#5d6f63] mt-2 text-center">Coach view: you can skip ahead. Players unlock Next by watching.</p>
            )}
          </div>
          );
        })()}

        {step.kind === "scenario" && (
          <div className="bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-4 mb-5">
            <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-1">{step.scenario.question}</h2>
            {step.scenario.instruction && (
              <p className="text-sm font-semibold text-[#5d6f63] mb-3">{step.scenario.instruction}</p>
            )}
            <ScenarioBoard key={`${step.scenario.id}-${runId}`} scenario={step.scenario} onResult={onResult} />
          </div>
        )}

        {step.kind === "live-scenario" && (
          <div className="bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-4 mb-5">
            <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-1">{step.title}</h2>
            {step.body && <p className="text-sm font-semibold text-[#5d6f63] mb-3">{step.body}</p>}
            <ScenarioView
              key={`${stepIdx}-${runId}`}
              matchConfig={{ ...step.matchConfig, scenarioSetup: step.scenarioSetup }}
              objective={step.objective}
              onComplete={() => setObjectiveMet(true)}
            />
          </div>
        )}

        {step.kind === "small-sided" && (
          <div className="bg-white rounded-2xl shadow-lg border border-[rgba(20,60,35,.08)] p-3 sm:p-4 mb-5">
            <h2 className="font-[Fredoka] font-semibold text-lg text-[#16241c] mb-1">{step.title}</h2>
            {step.body && <p className="text-sm font-semibold text-[#5d6f63] mb-3">{step.body}</p>}
            <SsgView
              key={`${stepIdx}-${runId}`}
              initial={step.config}
              goal={step.goal}
              embedded
              onGoalMet={() => setObjectiveMet(true)}
            />
          </div>
        )}

        {step.kind === "play" && (
          <div className="bg-gradient-to-b from-[#43c46e] to-[#2B8A4E] text-white rounded-2xl shadow-lg p-6 mb-5">
            <h2 className="font-[Fredoka] font-semibold text-2xl mb-2">{step.title}</h2>
            <p className="text-[15px] leading-relaxed font-semibold opacity-95 mb-5">{step.body}</p>
            <TapButton onTap={launchGame} className="w-full rounded-xl bg-white text-[#1F6E3D] font-[Fredoka] font-bold text-lg py-3 shadow-[0_4px_0_rgba(0,0,0,.15)] active:translate-y-[2px] transition-transform cursor-pointer">
              ▶ Start the live game
            </TapButton>
            {scenarioCount > 0 && (
              <TapButton onTap={finishLesson} className="w-full mt-2 rounded-xl bg-white/15 text-white font-bold text-sm py-2.5 cursor-pointer hover:bg-white/25">
                See my score
              </TapButton>
            )}
            {/* Rate the lesson right here — no need to play the game first. */}
            <div className="mt-4 rounded-xl bg-white p-4">
              <FeedbackBlock
                rating={rating}
                setRating={setRating}
                comment={comment}
                setComment={setComment}
                fbState={fbState}
                onSubmit={submitFeedback}
              />
            </div>
          </div>
        )}

        {/* Nav (not on play step) */}
        {step.kind !== "play" && (
          <div className="flex items-center gap-3">
            <TapButton onTap={goBack} className="rounded-xl px-4 py-2.5 text-sm font-bold bg-white border border-[rgba(20,60,35,.15)] text-[#33433a] cursor-pointer">
              {stepIdx === 0 ? "Exit" : "Back"}
            </TapButton>
            <TapButton
              onTap={isLastStep ? finishLesson : goNext}
              disabled={!canAdvance}
              className={clsx(
                "flex-1 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-default",
                isLastStep && canAdvance ? "bg-[#2B8A4E] hover:bg-[#247a43]" : "bg-[#2E6FE0] hover:bg-[#2961c9]"
              )}
            >
              {step.kind === "scenario" && !resolved ? "Answer to continue…"
                : step.kind === "live-scenario" && !objectiveMet ? "Complete the objective…"
                : step.kind === "small-sided" && !objectiveMet ? "Reach the goal to continue…"
                : step.kind === "video" && !canAdvance ? "Watch the video to continue…"
                : isLastStep ? "Complete Lesson ✓" : "Next"}
            </TapButton>
          </div>
        )}
      </div>
    </main>
  );
}

// Star rating + optional comment, emailed to the coach. Shared by the finish
// summary and the final "play" step (so a lesson is ratable before/without
// playing the game). Once sent, it collapses to a thank-you.
function FeedbackBlock({
  rating,
  setRating,
  comment,
  setComment,
  fbState,
  onSubmit,
}: {
  rating: number;
  setRating: (n: number) => void;
  comment: string;
  setComment: (s: string) => void;
  fbState: "idle" | "sending" | "sent" | "error";
  onSubmit: () => void;
}) {
  if (fbState === "sent") {
    return (
      <div className="rounded-xl bg-[#eaf6ee] border border-[#bfe3cb] p-4 text-sm font-bold text-[#2B8A4E] text-center">
        Thanks for the feedback! 🙌
      </div>
    );
  }
  return (
    <div className="text-left">
      <p className="text-sm font-extrabold text-[#16241c] mb-2 text-center">How was this lesson?</p>
      <div className="flex items-center justify-center gap-1.5 mb-3">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setRating(n)}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            className={clsx(
              "text-3xl leading-none transition-transform active:scale-90 cursor-pointer",
              n <= rating ? "text-[#E0A500]" : "text-[#d6ded8] hover:text-[#f0cf66]"
            )}
          >
            ★
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        placeholder="Anything you'd tell your coach? (optional)"
        rows={3}
        maxLength={1000}
        className="w-full rounded-xl border border-[rgba(20,60,35,.15)] p-3 text-sm font-semibold text-[#33433a] placeholder:text-[#9aa79f] focus:outline-none focus:border-[#2E6FE0] resize-none"
      />
      {fbState === "error" && (
        <p className="text-xs font-bold text-[#E0463B] mt-1.5">Couldn’t send — please try again.</p>
      )}
      <TapButton
        onTap={onSubmit}
        disabled={rating < 1 || fbState === "sending"}
        className="w-full mt-2 rounded-xl bg-[#2B8A4E] text-white font-extrabold text-sm py-2.5 cursor-pointer transition-colors hover:bg-[#247a43] disabled:opacity-40 disabled:cursor-default"
      >
        {fbState === "sending" ? "Sending…" : "Send feedback"}
      </TapButton>
    </div>
  );
}
