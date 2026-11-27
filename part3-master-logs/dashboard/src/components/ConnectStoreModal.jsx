import { useState } from 'react';
import { X } from 'lucide-react';

export function ConnectStoreModal({ open, onClose, onSubmit }) {
  const [storeName, setStoreName] = useState('');
  const [shopDomain, setShopDomain] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({
        storeName: storeName.trim(),
        shopDomain: shopDomain.trim().toLowerCase(),
        ...(accessToken.trim() ? { accessToken: accessToken.trim() } : {}),
        ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
      });
      setStoreName('');
      setShopDomain('');
      setAccessToken('');
      setWebhookSecret('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Connect Shopify store"
    >
      <div className="w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
          <h2 className="text-base font-bold text-zinc-900">Connect Shopify Store</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4 text-sm">
          <div>
            <label htmlFor="store-name" className="mb-1 block text-xs font-medium text-zinc-700">
              Store display name
            </label>
            <input
              id="store-name"
              required
              value={storeName}
              onChange={(e) => setStoreName(e.target.value)}
              placeholder="e.g. mCaffeine Dev Store"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
            />
          </div>

          <div>
            <label htmlFor="shop-domain" className="mb-1 block text-xs font-medium text-zinc-700">
              Shopify domain
            </label>
            <input
              id="shop-domain"
              required
              value={shopDomain}
              onChange={(e) => setShopDomain(e.target.value)}
              placeholder="your-dev-store.myshopify.com"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
            />
          </div>

          <div>
            <label htmlFor="access-token" className="mb-1 block text-xs font-medium text-zinc-700">
              Admin API Access Token (optional — encrypted with AES-256-GCM)
            </label>
            <input
              id="access-token"
              type="password"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="shpat_... (enables Shopify Events actor enrichment)"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
            />
          </div>

          <div>
            <label htmlFor="webhook-secret" className="mb-1 block text-xs font-medium text-zinc-700">
              Store-specific Webhook Secret (optional, uses server default if blank)
            </label>
            <input
              id="webhook-secret"
              type="password"
              value={webhookSecret}
              onChange={(e) => setWebhookSecret(e.target.value)}
              placeholder="Leave blank to use SHOPIFY_WEBHOOK_SECRET"
              className="w-full rounded-lg border border-zinc-200 px-3 py-2 font-mono text-xs focus:border-roast-600 focus:outline-none focus:ring-2 focus:ring-roast-600/20"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-zinc-200 px-4 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800 disabled:opacity-50"
            >
              {submitting ? 'Connecting...' : 'Connect Store'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
