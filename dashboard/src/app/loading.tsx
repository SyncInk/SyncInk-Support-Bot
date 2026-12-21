export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-4" role="status" aria-label="Loading">
      <div className="h-10 w-10 rounded-full border-2 border-white/10 border-t-purple-400 animate-spin" />
      <p className="text-xs font-mono uppercase tracking-widest text-slate-400">Loading SyncInk…</p>
    </div>
  );
}
