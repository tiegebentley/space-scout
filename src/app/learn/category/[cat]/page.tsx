"use client";
// One Learn category (3v3, 5v5, 7v7, Positions): its courses as tiles.
// Tap a course to see its lessons.
import { use } from "react";
import Link from "next/link";
import { BackButton } from "@/components/ui/BackButton";
import { CourseCard } from "@/components/lessons/CourseCard";
import { COURSES, COURSE_CATEGORIES } from "@/data/lessons";
import { useGameStore } from "@/stores/gameStore";
import { useAuth } from "@/lib/auth/AuthProvider";

export default function CategoryPage({ params }: { params: Promise<{ cat: string }> }) {
  const { cat } = use(params);
  const completed = useGameStore((s) => s.progress.completedLessons) ?? [];
  const { role } = useAuth();
  const group = COURSE_CATEGORIES.find((c) => c.id === cat);

  if (!group) {
    return (
      <main className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <p className="font-[Fredoka] font-bold text-xl text-[#16241c] mb-2">Category not found</p>
        <Link href="/learn" className="rounded-xl bg-[#2E6FE0] text-white font-bold px-5 py-2.5 text-sm">Back to Learn</Link>
      </main>
    );
  }
  const courses = COURSES.filter((c) => c.category === group.id);

  return (
    <main className="flex-1 flex flex-col items-center p-4">
      <div className="w-full max-w-2xl">
        <BackButton href="/learn" label="Learn" />
        <div className="flex items-center gap-2 mt-3 mb-1">
          <span className="text-3xl leading-none">{group.icon}</span>
          <h1 className="font-[Fredoka] font-bold text-3xl text-[#16241c]">{group.title}</h1>
        </div>
        <p className="text-sm font-bold text-[#5d6f63] mb-6">{group.blurb}</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {courses.map((course) => <CourseCard key={course.id} course={course} completed={completed} isMaster={role === "master"} />)}
        </div>
      </div>
    </main>
  );
}
