import { AlertTriangle, X } from 'lucide-react';

function renderJsonValue(val) {
  if (val === null || val === undefined) return <span className="italic text-zinc-400">null</span>;
  if (typeof val === 'object') {
    return (
      <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all font-mono text-xs text-zinc-800">
        {JSON.stringify(val, null, 2)}
      </pre>
    );
  }
  return <span className="break-all font-mono text-xs text-zinc-900">{String(val)}</span>;
}

export function ActivityDetailDrawer({ activity, loading, onClose }) {
  if (!activity && !loading) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Activity audit detail"
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-2xl overflow-y-auto bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-zinc-200 pb-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-zinc-500">
              Audit Event Detail
            </span>
            <h2 className="mt-1 text-lg font-bold text-zinc-900">
              {loading ? 'Loading event...' : activity?.resourceName}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close detail drawer"
            className="rounded-lg border border-zinc-200 p-2 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading ? (
          <div className="mt-6 space-y-4">
            <div className="h-24 animate-pulse rounded-xl bg-zinc-100" />
            <div className="h-48 animate-pulse rounded-xl bg-zinc-100" />
          </div>
        ) : (
          <div className="mt-6 space-y-6 text-sm">
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 sm:grid-cols-2">
              <div>
                <div className="text-xs font-medium text-zinc-500">Store</div>
                <div className="mt-0.5 font-semibold text-zinc-900">{activity.storeName}</div>
                <div className="font-mono text-xs text-zinc-500">{activity.shopDomain}</div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-500">Event Timestamp (IST)</div>
                <div className="mt-0.5 font-mono text-xs font-semibold text-zinc-900">
                  {activity.eventTimestampIst}
                </div>
                <div className="font-mono text-[11px] text-zinc-500">
                  UTC: {activity.eventTimestampUtc}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-500">Category & Action</div>
                <div className="mt-0.5 font-medium capitalize text-zinc-900">
                  {activity.category} / {activity.action}
                </div>
                <div className="font-mono text-[11px] text-zinc-500">
                  {activity.resourceType} #{activity.resourceId}
                </div>
              </div>
              <div>
                <div className="text-xs font-medium text-zinc-500">Source & Ingestion Delay</div>
                <div className="mt-0.5 font-mono text-xs text-zinc-900">{activity.source}</div>
                <div className="font-mono text-[11px] text-zinc-500">
                  Delay: {activity.ingestionDelayMs ?? 0} ms
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-zinc-200 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Actor Attribution
              </h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="font-semibold text-zinc-900">{activity.actorName}</span>
                <span className="rounded bg-zinc-100 px-2 py-0.5 font-mono text-xs text-zinc-700">
                  {activity.actorType}
                </span>
                {!activity.attributionComplete && (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Incomplete attribution
                  </span>
                )}
              </div>
              {activity.metadata?.enrichmentNote && (
                <p className="mt-2 text-xs text-zinc-600">{activity.metadata.enrichmentNote}</p>
              )}
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">
                Before / After Field Changes ({activity.diffStatus})
              </h3>

              {activity.diffStatus === 'available' && activity.fieldDiffs?.length > 0 ? (
                <div className="overflow-hidden rounded-xl border border-zinc-200">
                  <table className="min-w-full divide-y divide-zinc-200 text-left text-xs">
                    <thead className="bg-zinc-50 font-semibold text-zinc-600">
                      <tr>
                        <th className="px-3 py-2">Field</th>
                        <th className="px-3 py-2">Previous Value</th>
                        <th className="px-3 py-2">Updated Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {activity.fieldDiffs.map((diff) => (
                        <tr key={diff.field}>
                          <td className="px-3 py-2.5 align-top font-mono font-semibold text-zinc-800">
                            {diff.field}
                          </td>
                          <td className="bg-rose-50/40 px-3 py-2.5 align-top">
                            {renderJsonValue(diff.before)}
                          </td>
                          <td className="bg-emerald-50/40 px-3 py-2.5 align-top">
                            {renderJsonValue(diff.after)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : activity.diffStatus === 'first_seen_baseline' ? (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-700">
                  <p className="font-medium text-zinc-900">
                    First-seen baseline captured (previous values unavailable).
                  </p>
                  <p className="mt-1 text-zinc-600">
                    Shopify resource creation/first-observed webhooks do not provide historical values before ingestion. Future updates to this resource will be diffed against this saved snapshot.
                  </p>
                  {activity.updatedValues && (
                    <pre className="mt-3 max-h-52 overflow-auto rounded-lg border border-zinc-200 bg-white p-3 font-mono text-[11px] text-zinc-800">
                      {JSON.stringify(activity.updatedValues, null, 2)}
                    </pre>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-xs text-zinc-600">
                  Before/after field diff is unavailable for this event (either no prior snapshot existed or the event arrived out of order).
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
