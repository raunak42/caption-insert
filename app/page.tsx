import { VideoUpload } from "@/components/upload/video-upload";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-16">
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold tracking-tight">Caption Studio</h1>
        <p className="text-[var(--muted-foreground)] mt-2 text-sm">
          Add flashy, synced captions to your videos
        </p>
      </div>
      <VideoUpload />
    </main>
  );
}
