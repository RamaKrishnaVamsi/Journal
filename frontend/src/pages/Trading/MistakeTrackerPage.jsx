import { useEffect, useState, useCallback } from 'react';
import { Plus, AlertTriangle, Trash2 } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatDate, formatCurrency } from '../../utils/formatters';

const MISTAKE_CATEGORIES = [
  'Overtrading',
  'Revenge trading',
  'Emotional trading',
  'Early exit',
  'Late entry',
  'Ignoring stop loss',
  'Excessive risk',
  'Breaking trading rules',
  'Poor market analysis',
  'Other',
];

export default function MistakeTrackerPage() {
  const [mistakes, setMistakes] = useState([]);
  const [frequency, setFrequency] = useState([]);
  const [trades, setTrades] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: 'Overtrading',
    relatedTrade: '',
    description: '',
    reason: '',
    impact: '',
    financialImpact: 0,
    improvementPlan: '',
  });

  const fetchData = useCallback(async () => {
    try {
      const [mRes, tRes] = await Promise.all([
        api.get('/mistakes'),
        api.get('/trades', { params: { limit: 50 } }),
      ]);
      setMistakes(mRes.data.mistakes || []);
      setFrequency(mRes.data.frequency || []);
      setTrades(tRes.data.trades || []);
    } catch {
      toast.error('Failed to load mistakes.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      await api.post('/mistakes', {
        ...form,
        financialImpact: Number(form.financialImpact) || 0,
        relatedTrade: form.relatedTrade || null,
      });
      toast.success('Mistake logged.');
      setModalOpen(false);
      setForm({
        date: new Date().toISOString().slice(0, 10),
        category: 'Overtrading',
        relatedTrade: '',
        description: '',
        reason: '',
        impact: '',
        financialImpact: 0,
        improvementPlan: '',
      });
      fetchData();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to log mistake.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/mistakes/${id}`);
      toast.success('Mistake deleted.');
      fetchData();
    } catch {
      toast.error('Failed to delete mistake.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Mistake Tracker</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Identify recurring behavioral leaks and build actionable rules to eliminate them.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
        >
          <Plus className="h-4 w-4" /> Log Mistake
        </button>
      </div>

      {/* Frequency Chart */}
      <Card>
        <h3 className="mb-4 text-sm font-semibold">Mistake Frequency Breakdown</h3>
        {frequency.length > 0 ? (
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={frequency}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#111827', borderColor: '#1f2937', borderRadius: '8px', fontSize: '12px' }}
                />
                <Bar dataKey="count" fill="#ef4444" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <EmptyState
            icon={AlertTriangle}
            title="No mistakes logged"
            description="Log trading mistakes to spot recurring patterns and protect your capital."
          />
        )}
      </Card>

      {/* Mistake List */}
      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : mistakes.length > 0 ? (
        <div className="space-y-3">
          {mistakes.map((m) => (
            <Card key={m._id} padding="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="danger">{m.category}</Badge>
                    <span className="text-xs text-slate-500">{formatDate(m.date)}</span>
                    {m.relatedTrade && (
                      <Badge variant="info">
                        Trade: {m.relatedTrade.symbol} ({m.relatedTrade.dateKey})
                      </Badge>
                    )}
                    {m.financialImpact > 0 && (
                      <span className="font-mono text-xs font-semibold text-rose-500">
                        Impact: -{formatCurrency(m.financialImpact)}
                      </span>
                    )}
                  </div>
                  <p className="text-sm font-medium">{m.description}</p>
                  {m.reason && (
                    <p className="text-xs text-slate-500">
                      <span className="font-semibold">Reason:</span> {m.reason}
                    </p>
                  )}
                  {m.improvementPlan && (
                    <p className="text-xs text-emerald-500">
                      <span className="font-semibold">Improvement Plan:</span> {m.improvementPlan}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(m._id)}
                  className="rounded p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      ) : null}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Log Trading Mistake" maxWidth="max-w-xl">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Date *</label>
              <input
                type="date"
                required
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                {MISTAKE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Related Trade (Optional)</label>
              <select
                value={form.relatedTrade}
                onChange={(e) => setForm({ ...form, relatedTrade: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                <option value="">None</option>
                {trades.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.dateKey} — {t.symbol} ({t.direction})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Financial Impact (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.financialImpact}
                onChange={(e) => setForm({ ...form, financialImpact: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium">What happened? *</label>
            <textarea
              rows={2}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Root Reason</label>
            <input
              type="text"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Improvement Plan</label>
            <textarea
              rows={2}
              value={form.improvementPlan}
              onChange={(e) => setForm({ ...form, improvementPlan: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
            >
              Save Mistake
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
