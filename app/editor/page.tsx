"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useStore } from "@/lib/store";
import { EditorLayout } from "@/components/editor/editor-layout";

export default function EditorPage() {
  const router = useRouter();
  const videoUrl = useStore((s) => s.videoUrl);
  const words = useStore((s) => s.words);

  useEffect(() => {
    // Redirect to home if no video is loaded
    if (!videoUrl) {
      router.replace("/");
    }
  }, [videoUrl, router]);

  if (!videoUrl) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-[var(--muted-foreground)] text-sm">Redirecting...</p>
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-white/20 border-t-white rounded-full animate-spin mx-auto" />
          <p className="text-[var(--muted-foreground)] text-sm">
            Loading captions...
          </p>
        </div>
      </div>
    );
  }

  return <EditorLayout />;
}
