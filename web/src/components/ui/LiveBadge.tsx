/** Pulsing "live" badge, e.g. "v2.4.0 is now available" */
export function LiveBadge({ text }: { text: string }) {
  return (
    <div className="border-primary/30 bg-primary/5 mb-8 inline-flex items-center gap-2 rounded-full border px-3 py-1 font-mono text-xs text-primary shadow-[0_0_15px_rgba(0,243,255,0.1)] backdrop-blur-sm">
      <span className="relative flex h-2 w-2">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
      </span>
      {text}
    </div>
  );
}
