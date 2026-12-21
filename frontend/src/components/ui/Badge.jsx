export function Badge({ children, variant = 'neutral' }) {
  const variants = {
    neutral: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    success: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400',
    danger: 'bg-rose-500/15 text-rose-700 dark:text-rose-400',
    warning: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    info: 'bg-blue-500/15 text-blue-700 dark:text-blue-400',
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${variants[variant] || variants.neutral}`}
    >
      {children}
    </span>
  );
}
