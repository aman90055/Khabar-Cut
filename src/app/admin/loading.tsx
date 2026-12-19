export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse pb-8">
      <div className="h-24 rounded-3xl bg-white dark:bg-[#0D1320] border border-slate-200/70 dark:border-white/[0.06]" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="h-28 rounded-2xl bg-white dark:bg-[#0D1320] border border-slate-200/70 dark:border-white/[0.06]"
          />
        ))}
      </div>
      <div className="h-80 rounded-2xl bg-white dark:bg-[#0D1320] border border-slate-200/70 dark:border-white/[0.06]" />
    </div>
  );
}
