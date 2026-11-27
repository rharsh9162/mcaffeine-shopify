import { AlertCircle, ChevronLeft, ChevronRight, Eye, GitCommit, ShieldAlert } from 'lucide-react';

const ACTION_BADGE = {
  created: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  updated: 'bg-sky-50 text-sky-800 border-sky-200',
  deleted: 'bg-rose-50 text-rose-800 border-rose-200',
  published: 'bg-amber-50 text-amber-800 border-amber-200',
  deployed: 'bg-stone-100 text-stone-800 border-stone-300',
};

const ACTOR_BADGE = {
  human_staff: 'bg-emerald-50 text-emerald-800',
  collaborator: 'bg-emerald-50 text-emerald-800',
  app: 'bg-sky-50 text-sky-800',
  deployment_system: 'bg-stone-100 text-stone-800',
  api_integration: 'bg-stone-100 text-stone-800',
  unknown: 'bg-amber-50 text-amber-800 border border-amber-200',
};

export function ActivityTable({
  activities,
  pagination,
  loading,
  onSelectActivity,
  onPageChange,
}) {
  if (loading) {
    return (
      <div className="rounded-xl border border-zinc-200/80 bg-white p-6">
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((row) => (
            <div key={row} className="h-12 animate-pulse rounded-lg bg-zinc-100" />
          ))}
        </div>
      </div>
    );
  }

  if (!activities || activities.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-zinc-300 bg-white p-12 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-zinc-400" />
        <h3 className="mt-3 text-sm font-semibold text-zinc-900">No audit events match your filters</h3>
        <p className="mt-1 text-xs text-zinc-500">
          Connect a Shopify development store and trigger a product, collection, discount, or theme event, or run <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono">npm run seed</code> in the backend.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Master audit log stream" className="overflow-hidden rounded-xl border border-zinc-200/80 bg-white">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-200 text-left text-sm">
          <thead className="bg-zinc-50/80 text-xs font-semibold uppercase tracking-wider text-zinc-500">
            <tr>
              <th className="px-4 py-3">Timestamp (IST)</th>
              <th className="px-4 py-3">Store</th>
              <th className="px-4 py-3">Category / Action</th>
              <th className="px-4 py-3">Resource & Activity</th>
              <th className="px-4 py-3">Actor & Source</th>
              <th className="px-4 py-3">Diff</th>
              <th className="px-4 py-3 text-right">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {activities.map((item) => (
              <tr
                key={item.id}
                onClick={() => onSelectActivity(item.id)}
                className="cursor-pointer transition-colors hover:bg-zinc-50/90"
              >
                <td className="whitespace-nowrap px-4 py-3.5 align-top">
                  <div className="font-mono text-xs font-medium text-zinc-900 tabular-nums">
                    {item.eventTimestampIst || item.eventTimestampUtc}
                  </div>
                  {item.outsideDeploymentWindow && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700">
                      <ShieldAlert className="h-3 w-3" />
                      Outside IST window
                    </span>
                  )}
                </td>

                <td className="px-4 py-3.5 align-top">
                  <div className="font-medium text-zinc-900">{item.storeName || 'Unknown store'}</div>
                  <div className="font-mono text-xs text-zinc-500">{item.shopDomain}</div>
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 align-top">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium capitalize text-zinc-700">
                      {item.category}
                    </span>
                    <span
                      className={`rounded border px-2 py-0.5 text-xs font-semibold capitalize ${
                        ACTION_BADGE[item.action] || 'bg-zinc-50 text-zinc-700 border-zinc-200'
                      }`}
                    >
                      {item.action}
                    </span>
                  </div>
                </td>

                <td className="max-w-xs px-4 py-3.5 align-top">
                  <div className="truncate font-medium text-zinc-900" title={item.resourceName}>
                    {item.resourceName}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-xs text-zinc-600">{item.description}</div>
                  <div className="mt-1 font-mono text-[11px] text-zinc-400">
                    {item.resourceType} #{item.resourceId}
                  </div>
                </td>

                <td className="px-4 py-3.5 align-top">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium ${
                      ACTOR_BADGE[item.actorType] || 'bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    {item.actorType === 'deployment_system' && <GitCommit className="h-3 w-3" />}
                    {item.actorName}
                  </span>
                  <div className="mt-1 font-mono text-[11px] text-zinc-500">
                    {item.actorType} · {item.source}
                  </div>
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 align-top">
                  {item.diffStatus === 'available' ? (
                    <span className="inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-xs font-medium text-emerald-700">
                      {item.changedFields?.length || 0} field(s)
                    </span>
                  ) : item.diffStatus === 'first_seen_baseline' ? (
                    <span className="inline-flex rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-600">
                      Baseline
                    </span>
                  ) : (
                    <span className="inline-flex rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs text-zinc-500">
                      Unavailable
                    </span>
                  )}
                </td>

                <td className="whitespace-nowrap px-4 py-3.5 text-right align-top">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectActivity(item.id);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50/50 px-4 py-3 text-xs text-zinc-600">
        <div className="font-mono tabular-nums">
          Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} total events)
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!pagination.hasPrevPage}
            onClick={() => onPageChange(pagination.page - 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Previous
          </button>
          <button
            type="button"
            disabled={!pagination.hasNextPage}
            onClick={() => onPageChange(pagination.page + 1)}
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 font-medium text-zinc-700 hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </section>
  );
}
