export default function Loading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-5 px-4" role="status" aria-label="Loading">
      <div className="relative h-12 w-12">
        <div className="absolute inset-0 rounded-full bg-brand-500/25 blur-md animate-pulse" aria-hidden="true" />
        <div className="absolute inset-0 rounded-full border-2 border-white/10 border-t-brand-300 animate-spin" aria-hidden="true" />
        <div className="absolute inset-[10px] rounded-full border border-brand-300/30 animate-pulse" aria-hidden="true" />
      </div>
      <p className="text-xs font-mono uppercase tracking-widest text-slate-400 animate-pulse">Loading SyncInk…</p>
      <div className="w-44 space-y-2" aria-hidden="true">
        <div className="lg-skeleton h-2.5 rounded-full" />
        <div className="lg-skeleton h-2.5 w-2/3 mx-auto rounded-full" />
      </div>
    </div>
  );
}
