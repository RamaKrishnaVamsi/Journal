import { useEffect, useState, useCallback } from 'react';
import { Plus, Compass, Edit3, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatSignedCurrency } from '../../utils/formatters';

const emptyForm = {
  name: '',
  description: '',
  entryRules: '',
  exitRules: '',
  riskManagementRules: '',
  notes: '',
};

export default function StrategyTrackerPage() {
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const fetchStrategies = useCallback(async () => {
    try {
      const { data } = await api.get('/strategies');
      setStrategies(data.strategies || []);
    } catch {
      toast.error('Failed to load strategies.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStrategies();
  }, [fetchStrategies]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditing(s);
    setForm({
      name: s.name,
      description: s.description || '',
      entryRules: s.entryRules || '',
      exitRules: s.exitRules || '',
      riskManagementRules: s.riskManagementRules || '',
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.put(`/strategies/${editing._id}`, form);
        toast.success('Strategy updated.');
      } else {
        await api.post('/strategies', form);
        toast.success('Strategy created.');
      }
      setModalOpen(false);
      fetchStrategies();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save strategy.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this strategy?')) return;
    try {
      await api.delete(`/strategies/${id}`);
      toast.success('Strategy deleted.');
      fetchStrategies();
    } catch {
      toast.error('Failed to delete strategy.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Strategy Tracker</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Define trading playbooks and compare live performance metrics across strategies.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> New Strategy
        </button>
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : strategies.length === 0 ? (
        <EmptyState
          icon={Compass}
          title="No strategies yet"
          description="Create strategies like ORB Breakout, VWAP Pullback, or Swing EMA to track edge."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Create Strategy
            </button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {strategies.map((s) => {
            const st = s.stats || {};
            return (
              <Card key={s._id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{s.name}</h3>
                    {s.description && (
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{s.description}</p>
                    )}
                  </div>
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="rounded p-1.5 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(s._id)}
                      className="rounded p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-[#0B0F17] sm:grid-cols-5">
                  <div>
                    <p className="text-slate-500">Trades</p>
                    <p className="font-mono font-bold">{st.totalTrades ?? 0}</p>
                  </div>
                  <div>
                    <p className="text-slate-500">W / L</p>
                    <p className="font-mono font-bold">
                      {st.winningTrades ?? 0}/{st.losingTrades ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Win Rate</p>
                    <p className="font-mono font-bold">{st.winRate ?? 0}%</p>
                  </div>
                  <div>
                    <p className="text-slate-500">Profit Factor</p>
                    <p className="font-mono font-bold">
                      {st.profitFactorInfinite ? '∞' : st.profitFactor ?? 0}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Net P&L</p>
                    <p
                      className={`font-mono font-bold ${
                        (st.netPnl ?? 0) >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {formatSignedCurrency(st.netPnl ?? 0)}
                    </p>
                  </div>
                </div>

                {(s.entryRules || s.exitRules || s.riskManagementRules) && (
                  <div className="mt-3 space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                    {s.entryRules && (
                      <p>
                        <span className="font-semibold text-slate-400">Entry: </span>
                        {s.entryRules}
                      </p>
                    )}
                    {s.exitRules && (
                      <p>
                        <span className="font-semibold text-slate-400">Exit: </span>
                        {s.exitRules}
                      </p>
                    )}
                    {s.riskManagementRules && (
                      <p>
                        <span className="font-semibold text-slate-400">Risk: </span>
                        {s.riskManagementRules}
                      </p>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Strategy' : 'New Strategy'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Strategy Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Entry Rules</label>
            <textarea
              rows={2}
              value={form.entryRules}
              onChange={(e) => setForm({ ...form, entryRules: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Exit Rules</label>
            <textarea
              rows={2}
              value={form.exitRules}
              onChange={(e) => setForm({ ...form, exitRules: e.target.value })}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Risk Management Rules</label>
            <textarea
              rows={2}
              value={form.riskManagementRules}
              onChange={(e) => setForm({ ...form, riskManagementRules: e.target.value })}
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
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Save Strategy
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
