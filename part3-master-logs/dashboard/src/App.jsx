import { useCallback, useEffect, useState } from 'react';
import { Download, Layers, Plus, Radio } from 'lucide-react';
import { api } from './api/client.js';
import { SummaryCards } from './components/SummaryCards.jsx';
import { FilterBar } from './components/FilterBar.jsx';
import { ActivityTable } from './components/ActivityTable.jsx';
import { ActivityDetailDrawer } from './components/ActivityDetailDrawer.jsx';
import { ConnectStoreModal } from './components/ConnectStoreModal.jsx';
import { DeliveryQueueDrawer } from './components/DeliveryQueueDrawer.jsx';

const INITIAL_FILTERS = {
  storeId: 'all',
  category: 'all',
  action: 'all',
  actorType: 'all',
  search: '',
  from: '',
  to: '',
  unattributedOnly: false,
  outsideWindowOnly: false,
  page: 1,
  limit: 15,
};

export function App() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [stores, setStores] = useState([]);
  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [summary, setSummary] = useState({ totals: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sseConnected, setSseConnected] = useState(false);

  const [selectedActivity, setSelectedActivity] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [connectOpen, setConnectOpen] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [deliveries, setDeliveries] = useState([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [storesData, actData, summaryData] = await Promise.all([
        api.fetchStores(),
        api.fetchActivities(filters),
        api.fetchSummary({
          storeId: filters.storeId,
          category: filters.category,
          action: filters.action,
          actorType: filters.actorType,
          from: filters.from,
          to: filters.to,
          search: filters.search,
        }),
      ]);
      setStores(storesData.stores || []);
      setActivities(actData.activities || []);
      setPagination(actData.pagination || { page: 1, totalPages: 1, total: 0 });
      setSummary(summaryData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Real-time Server-Sent Events subscription
  useEffect(() => {
    const source = api.createActivityStream(filters.storeId);
    source.addEventListener('connected', () => setSseConnected(true));
    source.addEventListener('activity', () => {
      loadData();
    });
    source.onerror = () => {
      setSseConnected(false);
    };
    return () => {
      source.close();
      setSseConnected(false);
    };
  }, [filters.storeId, loadData]);

  function handleFilterChange(patch) {
    setFilters((prev) => ({ ...prev, ...patch }));
  }

  async function handleSelectActivity(id) {
    setDetailLoading(true);
    try {
      const data = await api.fetchActivityById(id);
      setSelectedActivity(data.activity);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleConnectStore(payload) {
    await api.connectStore(payload);
    await loadData();
  }

  async function openDeliveryQueue() {
    setQueueOpen(true);
    try {
      const data = await api.fetchDeliveries();
      setDeliveries(data.deliveries || []);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRetryDelivery(id) {
    await api.retryDelivery(id);
    const data = await api.fetchDeliveries();
    setDeliveries(data.deliveries || []);
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-lg font-bold tracking-tight text-zinc-950">
                Shopify Master Audit Logs
              </h1>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                  sseConnected
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-zinc-100 text-zinc-600'
                }`}
              >
                <Radio className="h-3 w-3" />
                {sseConnected ? 'SSE Live' : 'Standby'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500">
              Multi-store activity stream · UTC storage with Asia/Kolkata (IST) display
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openDeliveryQueue}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Layers className="h-3.5 w-3.5" />
              Delivery Queue
              {summary?.totals?.deadLetterCount > 0 && (
                <span className="rounded-full bg-rose-100 px-1.5 py-0.2 font-mono text-[10px] font-semibold text-rose-700">
                  {summary.totals.deadLetterCount}
                </span>
              )}
            </button>

            <a
              href={api.getExportUrl(filters)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </a>

            <button
              type="button"
              onClick={() => setConnectOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <Plus className="h-3.5 w-3.5" />
              Connect Store
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1400px] space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800">
            <strong>API Error:</strong> {error}
          </div>
        )}

        <SummaryCards totals={summary.totals} loading={loading} />

        <FilterBar
          filters={filters}
          stores={stores}
          onChange={handleFilterChange}
          onReset={() => setFilters(INITIAL_FILTERS)}
        />

        <ActivityTable
          activities={activities}
          pagination={pagination}
          loading={loading}
          onSelectActivity={handleSelectActivity}
          onPageChange={(page) => handleFilterChange({ page })}
        />
      </main>

      <ActivityDetailDrawer
        activity={selectedActivity}
        loading={detailLoading}
        onClose={() => {
          setSelectedActivity(null);
          setDetailLoading(false);
        }}
      />

      <ConnectStoreModal
        open={connectOpen}
        onClose={() => setConnectOpen(false)}
        onSubmit={handleConnectStore}
      />

      <DeliveryQueueDrawer
        open={queueOpen}
        deliveries={deliveries}
        onClose={() => setQueueOpen(false)}
        onRetry={handleRetryDelivery}
        onRefresh={openDeliveryQueue}
      />
    </div>
  );
}

export default App;
