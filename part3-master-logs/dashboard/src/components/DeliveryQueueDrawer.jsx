import { RefreshCw, X } from 'lucide-react';

const STATUS_BADGE = {
  processed: 'bg-emerald-50 text-emerald-800',
  pending: 'bg-amber-50 text-amber-800',
  processing: 'bg-sky-50 text-sky-800',
  failed: 'bg-orange-50 text-orange-800',
  dead_letter: 'bg-rose-50 text-rose-800',
};

export function DeliveryQueueDrawer({ open, deliveries, onClose, onRetry, onRefresh }) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Webhook delivery queue"
      onClick={onClose}
    >
      <div
        className="h-full w-full max-w-xl overflow-y-auto bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
          <div>
            <h2 className="text-base font-bold text-zinc-900">Webhook Outbox & Retry Queue</h2>
            <p className="text-xs text-zinc-500">
              PostgreSQL-backed delivery queue with idempotency and dead-letter handling.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
              aria-label="Refresh deliveries"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
              aria-label="Close delivery queue"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 space-y-3">
          {deliveries.length === 0 ? (
            <p className="py-10 text-center text-xs text-zinc-500">
              No webhook deliveries recorded yet.
            </p>
          ) : (
            deliveries.map((d) => (
              <div
                key={d.id}
                className="rounded-xl border border-zinc-200 p-3.5 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-semibold text-zinc-900">{d.topic}</span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                      STATUS_BADGE[d.processing_status] || 'bg-zinc-100 text-zinc-700'
                    }`}
                  >
                    {d.processing_status}
                  </span>
                </div>
                <div className="mt-1 text-zinc-600">
                  {d.store_name || d.shop_domain || 'Unknown store'} · Retries: {d.retry_count}/{d.max_retries}
                </div>
                <div className="mt-1 font-mono text-[11px] text-zinc-400">
                  Delivery ID: {d.delivery_id}
                </div>
                {d.error_summary && (
                  <p className="mt-2 rounded bg-rose-50 px-2 py-1 text-rose-700">
                    {d.error_summary}
                  </p>
                )}
                {(d.processing_status === 'failed' || d.processing_status === 'dead_letter') && (
                  <button
                    type="button"
                    onClick={() => onRetry(d.id)}
                    className="mt-2 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-zinc-800"
                  >
                    Re-queue Delivery
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
