import React, { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Loader2, Pencil, Plus, Trash2 } from 'lucide-react';
import { DynamicIcon } from '../../components/Icons.tsx';
import { useAuth } from '../../lib/authContext.tsx';
import type { AppItem } from '../../types/cms.ts';

const EMPTY_APP: Omit<AppItem, 'id'> = {
  name: '',
  slug: '',
  category: 'Productivity',
  shortDescription: '',
  iconKey: 'sparkles',
  iconUrl: null,
  accentColor: '#7c3aed',
  screenshotsJson: [],
  appStoreUrl: 'https://apps.apple.com',
  playStoreUrl: 'https://play.google.com',
  featuredInHero: true,
  sortOrder: 0,
};

const ICON_OPTIONS = ['flame', 'wallet', 'notebook', 'moon', 'smartphone', 'activity', 'bell', 'calendar', 'compass', 'zap', 'sparkles'];

export function AppsModule() {
  const { authFetch } = useAuth();
  const [apps, setApps] = useState<AppItem[]>([]);
  const [editing, setEditing] = useState<Omit<AppItem, 'id'> & { id?: number }>(EMPTY_APP);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadApps = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/api/admin/apps');
      const data = await res.json();
      setApps(Array.isArray(data) ? data : []);
    } catch {
      setError('Failed to load apps');
    } finally {
      setLoading(false);
    }
  }, [authFetch]);

  useEffect(() => {
    loadApps();
  }, [loadApps]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const url = editing.id ? `/api/admin/apps/${editing.id}` : '/api/admin/apps';
      const method = editing.id ? 'PUT' : 'POST';
      const res = await authFetch(url, {
        method,
        body: JSON.stringify({
          ...editing,
          sortOrder: editing.id ? editing.sortOrder : apps.length + 1,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Save failed');
      setShowForm(false);
      setEditing(EMPTY_APP);
      await loadApps();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const moveApp = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= apps.length) return;
    const next = [...apps];
    [next[idx], next[target]] = [next[target], next[idx]];
    setApps(next);
    await authFetch('/api/admin/apps/reorder', {
      method: 'POST',
      body: JSON.stringify({ ids: next.map((a) => a.id) }),
    });
  };

  const handleDelete = async (id: number) => {
    await authFetch(`/api/admin/apps/${id}`, { method: 'DELETE' });
    setApps((prev) => prev.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <p className="text-sm text-neutral-600">
          Manage your studio apps, store links, and hero showcase tiles.
        </p>
        <button
          type="button"
          onClick={() => {
            setEditing(EMPTY_APP);
            setShowForm(true);
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Add App</span>
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="rounded-2xl border border-neutral-200 bg-white p-6 space-y-4">
          <h3 className="font-display text-base font-bold text-neutral-950">
            {editing.id ? `Edit ${editing.name}` : 'Create App'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              required
              placeholder="App name"
              value={editing.name}
              onChange={(e) => {
                const name = e.target.value;
                setEditing({
                  ...editing,
                  name,
                  slug: editing.id
                    ? editing.slug
                    : name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
                });
              }}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
            <input
              type="text"
              required
              placeholder="Slug (e.g. pulsedaily)"
              value={editing.slug}
              onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono"
            />
            <input
              type="text"
              required
              placeholder="Category"
              value={editing.category}
              onChange={(e) => setEditing({ ...editing, category: e.target.value })}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
            />
          </div>

          <textarea
            rows={2}
            required
            placeholder="Short description"
            value={editing.shortDescription}
            onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })}
            className="w-full px-3.5 py-2 rounded-xl border border-neutral-200 text-sm"
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Icon</label>
              <select
                value={editing.iconKey}
                onChange={(e) => setEditing({ ...editing, iconKey: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-sm bg-white"
              >
                {ICON_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Accent Color</label>
              <input
                type="color"
                value={editing.accentColor}
                onChange={(e) => setEditing({ ...editing, accentColor: e.target.value })}
                className="w-full h-10 rounded-xl border border-neutral-200 px-1 cursor-pointer"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={editing.featuredInHero}
                  onChange={(e) => setEditing({ ...editing, featuredInHero: e.target.checked })}
                  className="w-4 h-4 accent-[#7c3aed]"
                />
                <span>Feature in Hero tiles</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="App Store URL"
              value={editing.appStoreUrl}
              onChange={(e) => setEditing({ ...editing, appStoreUrl: e.target.value })}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono"
            />
            <input
              type="text"
              required
              placeholder="Google Play URL"
              value={editing.playStoreUrl}
              onChange={(e) => setEditing({ ...editing, playStoreUrl: e.target.value })}
              className="px-3.5 py-2 rounded-xl border border-neutral-200 text-sm font-mono"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-neutral-950 text-white text-xs font-semibold cursor-pointer"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{editing.id ? 'Update App' : 'Create App'}</span>
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2.5 rounded-xl border border-neutral-200 text-xs font-semibold cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-neutral-200 bg-white divide-y divide-neutral-100">
        {loading ? (
          <div className="p-8 text-center text-xs text-neutral-500">Loading apps...</div>
        ) : (
          apps.map((app, idx) => (
            <div key={app.id} className="p-4 sm:p-5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5 min-w-0">
                <span
                  className="w-10 h-10 rounded-xl text-white inline-flex items-center justify-center shrink-0"
                  style={{ backgroundColor: app.accentColor }}
                >
                  <DynamicIcon name={app.iconKey} className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold text-neutral-950">
                    {app.name}{' '}
                    <span className="font-normal text-xs text-neutral-500">· {app.category}</span>
                  </div>
                  <div className="text-xs text-neutral-500 truncate">{app.shortDescription}</div>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => moveApp(idx, -1)}
                  aria-label="Move app up"
                  className="p-2 rounded-lg border border-neutral-200 hover:bg-neutral-50 cursor-pointer"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => moveApp(idx, 1)}
                  aria-label="Move app down"
                  className="p-2 rounded-lg border border-neutral-200 hover:bg-neutral-50 cursor-pointer"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(app);
                    setShowForm(true);
                  }}
                  aria-label={`Edit ${app.name}`}
                  className="p-2 rounded-lg text-neutral-600 hover:bg-neutral-100 cursor-pointer"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(app.id)}
                  aria-label={`Delete ${app.name}`}
                  className="p-2 rounded-lg text-neutral-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
