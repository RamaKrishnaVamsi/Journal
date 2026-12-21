import { useEffect, useState, useCallback } from 'react';
import { Plus, Flame, CheckCircle2, Circle, Trash2, Trophy } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { getLocalDateKey } from '../../utils/formatters';

export default function HabitsPage() {
  const { user } = useAuth();
  const tz = user?.preferences?.timezone || 'Asia/Kolkata';
  const [habits, setHabits] = useState([]);
  const [todayKey, setTodayKey] = useState(() => getLocalDateKey(new Date(), tz));
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', category: 'Learning', targetDaysPerWeek: 7 });

  const fetchHabits = useCallback(async () => {
    try {
      const localToday = getLocalDateKey(new Date(), tz);
      const { data } = await api.get('/habits', { params: { todayKey: localToday } });
      setHabits(data.habits || []);
      setTodayKey(data.todayKey || localToday);
    } catch {
      toast.error('Failed to load habits.');
    } finally {
      setLoading(false);
    }
  }, [tz]);

  useEffect(() => {
    fetchHabits();
  }, [fetchHabits]);

  const toggleDate = async (habitId, dateKey) => {
    try {
      await api.post(`/habits/${habitId}/toggle`, { dateKey });
      fetchHabits();
    } catch {
      toast.error('Failed to update habit.');
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/habits', form);
      toast.success('Habit created.');
      setModalOpen(false);
      setForm({ name: '', description: '', category: 'Learning', targetDaysPerWeek: 7 });
      fetchHabits();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not create habit.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/habits/${id}`);
      toast.success('Habit deleted.');
      fetchHabits();
    } catch {
      toast.error('Failed to delete habit.');
    }
  };

  // Last 7 days keys
  const last7Days = Array.from({ length: 7 }).map((_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - idx));
    return {
      key: getLocalDateKey(d, tz),
      label: d.toLocaleDateString('en-US', { weekday: 'short' }),
      dayNum: d.getDate(),
    };
  });

  const completedTodayCount = habits.filter((h) => h.completedToday).length;
  const completionPct = habits.length > 0 ? Math.round((completedTodayCount / habits.length) * 100) : 0;
  const bestStreak = habits.reduce((max, h) => Math.max(max, h.longestStreak || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Habit Tracker</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Build daily consistency across coding, fitness, and trading discipline.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> New Habit
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Active Habits" value={habits.length} icon={Flame} />
        <StatCard
          label="Today's Completion"
          value={`${completionPct}%`}
          subtext={`${completedTodayCount} of ${habits.length} completed`}
          trend="positive"
          icon={CheckCircle2}
        />
        <StatCard label="Longest Streak" value={`${bestStreak} days`} icon={Trophy} />
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : habits.length === 0 ? (
        <EmptyState
          icon={Flame}
          title="No habits yet"
          description="Add habits like Practice DSA, Exercise, or Review Trading Journal."
          action={
            <button
              type="button"
              onClick={() => setModalOpen(true)}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Create First Habit
            </button>
          }
        />
      ) : (
        <Card>
          <h3 className="mb-4 text-sm font-semibold">Daily & 7-Day Habit Grid</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 dark:border-slate-800">
                  <th className="pb-3 pr-4 font-medium">Habit</th>
                  {last7Days.map((d) => (
                    <th key={d.key} className="pb-3 px-2 text-center font-medium">
                      <div>{d.label}</div>
                      <div className="text-[10px] text-slate-400">{d.dayNum}</div>
                    </th>
                  ))}
                  <th className="pb-3 px-3 text-center font-medium">Current</th>
                  <th className="pb-3 px-3 text-center font-medium">Best</th>
                  <th className="pb-3 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {habits.map((h) => {
                  const dateSet = new Set(h.completedDates || []);
                  return (
                    <tr key={h._id}>
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-slate-900 dark:text-white">{h.name}</p>
                        <p className="text-xs text-slate-500">{h.category}</p>
                      </td>
                      {last7Days.map((d) => {
                        const done = dateSet.has(d.key);
                        return (
                          <td key={d.key} className="px-2 py-3.5 text-center">
                            <button
                              type="button"
                              onClick={() => toggleDate(h._id, d.key)}
                              className="inline-flex items-center justify-center rounded-full p-1 transition hover:scale-110"
                              title={`Toggle ${h.name} on ${d.key}`}
                            >
                              {done ? (
                                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                              ) : (
                                <Circle className="h-5 w-5 text-slate-300 dark:text-slate-700" />
                              )}
                            </button>
                          </td>
                        );
                      })}
                      <td className="px-3 py-3.5 text-center font-mono text-xs font-semibold text-amber-500">
                        {h.currentStreak}d
                      </td>
                      <td className="px-3 py-3.5 text-center font-mono text-xs font-semibold text-emerald-500">
                        {h.longestStreak}d
                      </td>
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(h._id)}
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[11px] text-slate-500">
            Streaks are calculated using your local date ({todayKey}).
          </p>
        </Card>
      )}

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Habit">
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Habit Name *</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="e.g., Review Trading Journal"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <input
                type="text"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Target Days / Week</label>
              <input
                type="number"
                min={1}
                max={7}
                value={form.targetDaysPerWeek}
                onChange={(e) => setForm({ ...form, targetDaysPerWeek: Number(e.target.value) })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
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
              Create Habit
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
