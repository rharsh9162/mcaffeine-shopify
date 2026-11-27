import { RotateCcw, Search } from 'lucide-react';

const CATEGORIES = ['all', 'products', 'collections', 'discounts', 'themes', 'pages', 'blogs'];
const ACTIONS = ['all', 'created', 'updated', 'deleted', 'published', 'deployed'];
const ACTOR_TYPES = [
  { value: 'all', label: 'All actor types' },
  { value: 'human_staff', label: 'Human staff' },
  { value: 'collaborator', label: 'Collaborator' },
  { value: 'app', label: 'Shopify app' },
  { value: 'deployment_system', label: 'CI / Deployment' },
  { value: 'unknown', label: 'Unknown / Unattributed' },
];

export function FilterBar({ filters, stores, onChange, onReset }) {
  return (
    <section
      aria-label="Activity filters"
      className="rounded-xl border border-zinc-200/80 bg-white p-4"
    >
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-6">
        <div className="lg:col-span-2">
          <label htmlFor="filter-search" className="mb-1 block text-xs font-medium text-zinc-600">
            Search resource or description
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              id="filter-search"
              type="text"
              value={filters.search}
              onChange={(e) => onChange({ search: e.target.value, page: 1 })}
              placeholder="Resource name, ID, actor, or text..."
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50/50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-roast-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-roast-600/20"
            />
          </div>
        </div>

        <div>
          <label htmlFor="filter-store" className="mb-1 block text-xs font-medium text-zinc-600">
            Store
          </label>
          <select
            id="filter-store"
            value={filters.storeId}
            onChange={(e) => onChange({ storeId: e.target.value, page: 1 })}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
          >
            <option value="all">All connected stores</option>
            {stores.map((s) => (
              <option key={s.id} value={s.id}>
                {s.storeName} ({s.shopDomain})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-category" className="mb-1 block text-xs font-medium text-zinc-600">
            Category
          </label>
          <select
            id="filter-category"
            value={filters.category}
            onChange={(e) => onChange({ category: e.target.value, page: 1 })}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm capitalize text-zinc-900 focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c === 'all' ? 'All categories' : c}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-action" className="mb-1 block text-xs font-medium text-zinc-600">
            Action
          </label>
          <select
            id="filter-action"
            value={filters.action}
            onChange={(e) => onChange({ action: e.target.value, page: 1 })}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm capitalize text-zinc-900 focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
          >
            {ACTIONS.map((a) => (
              <option key={a} value={a}>
                {a === 'all' ? 'All actions' : a}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="filter-actor" className="mb-1 block text-xs font-medium text-zinc-600">
            Actor type
          </label>
          <select
            id="filter-actor"
            value={filters.actorType}
            onChange={(e) => onChange({ actorType: e.target.value, page: 1 })}
            className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
          >
            {ACTOR_TYPES.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-3 border-t border-zinc-100 pt-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label htmlFor="filter-from" className="mb-1 block text-xs font-medium text-zinc-600">
              From (UTC/Local)
            </label>
            <input
              id="filter-from"
              type="datetime-local"
              value={filters.from}
              onChange={(e) => onChange({ from: e.target.value, page: 1 })}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-800 focus:border-roast-600 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="filter-to" className="mb-1 block text-xs font-medium text-zinc-600">
              To (UTC/Local)
            </label>
            <input
              id="filter-to"
              type="datetime-local"
              value={filters.to}
              onChange={(e) => onChange({ to: e.target.value, page: 1 })}
              className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 font-mono text-xs text-zinc-800 focus:border-roast-600 focus:outline-none"
            />
          </div>

          <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
            <input
              type="checkbox"
              checked={filters.unattributedOnly}
              onChange={(e) => onChange({ unattributedOnly: e.target.checked, page: 1 })}
              className="rounded border-zinc-300 text-roast-600 focus:ring-roast-600"
            />
            Unattributed only
          </label>

          <label className="inline-flex min-h-[34px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100">
            <input
              type="checkbox"
              checked={filters.outsideWindowOnly}
              onChange={(e) => onChange({ outsideWindowOnly: e.target.checked, page: 1 })}
              className="rounded border-zinc-300 text-roast-600 focus:ring-roast-600"
            />
            After-hours (IST) only
          </label>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 hover:text-zinc-900"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset filters
        </button>
      </div>
    </section>
  );
}
