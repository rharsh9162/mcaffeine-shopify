import { Activity, AlertTriangle, Clock, Store } from 'lucide-react';

export function SummaryCards({ totals, loading }) {
  const cards = [
    {
      label: 'Logged Activities',
      value: totals?.totalActivities ?? 0,
      hint: 'Across filtered stores',
      icon: Activity,
      tone: 'text-zinc-900',
    },
    {
      label: 'Connected Stores',
      value: totals?.connectedStores ?? 0,
      hint: 'Active multi-tenant sources',
      icon: Store,
      tone: 'text-emerald-700',
    },
    {
      label: 'Unattributed Events',
      value: totals?.unattributedCount ?? 0,
      hint: 'Actor missing from source',
      icon: AlertTriangle,
      tone: 'text-amber-700',
    },
    {
      label: 'After-Hours (IST)',
      value: totals?.outsideWindowCount ?? 0,
      hint: 'Outside 09:00–21:00 IST window',
      icon: Clock,
      tone: 'text-rose-700',
    },
  ];

  return (
    <section aria-label="Audit summary metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <div
            key={card.label}
            className="rounded-xl border border-zinc-200/80 bg-white p-5 transition-colors hover:border-zinc-300"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                {card.label}
              </span>
              <Icon className="h-4 w-4 text-zinc-400" aria-hidden="true" />
            </div>
            <div className={`mt-3 font-mono text-2xl font-semibold tabular-nums ${card.tone}`}>
              {loading ? <span className="inline-block h-7 w-16 animate-pulse rounded bg-zinc-100" /> : card.value}
            </div>
            <p className="mt-1 text-xs text-zinc-500">{card.hint}</p>
          </div>
        );
      })}
    </section>
  );
}
