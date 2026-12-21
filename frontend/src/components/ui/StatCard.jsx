export function StatCard({ label, value, subtext, icon: Icon, trend = 'neutral', className = '' }) {
  const trendColors = {
    positive: 'text-emerald-600 dark:text-emerald-400',
    negative: 'text-rose-600 dark:text-rose-400',
    neutral: 'text-slate-900 dark:text-slate-100',
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition-colors dark:border-slate-800 dark:bg-[#111827] ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {label}
          </p>
          <p className={`mt-2 text-2xl font-semibold tabular-nums ${trendColors[trend] || trendColors.neutral}`}>
            {value}
          </p>
          {subtext && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">{subtext}</p>
          )}
        </div>
        {Icon && (
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
