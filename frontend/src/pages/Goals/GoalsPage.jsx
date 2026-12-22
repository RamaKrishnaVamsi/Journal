import { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Target,
  Trash2,
  CheckCircle2,
  Circle,
  Upload,
  FileText,
  ExternalLink,
  Calendar,
  TrendingUp,
  Edit3,
  ListChecks,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getGoalAttachmentUrl } from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatDate, formatDateTime } from '../../utils/formatters';

const TIMEFRAMES = ['all', 'Long-Term', 'Yearly', 'Quarterly', 'Monthly', 'Weekly', 'Daily'];
const CATEGORIES = ['Productivity', 'Learning', 'Trading Discipline', 'Personal', 'Career', 'Finance'];

const emptyForm = {
  title: '',
  description: '',
  plan: '',
  timeframe: 'Long-Term',
  category: 'Productivity',
  targetValue: 100,
  currentValue: 0,
  unit: '%',
  deadline: '',
};

const formatFileSize = (bytes) => {
  if (!bytes) return '0 KB';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

export default function GoalsPage() {
  const [goals, setGoals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [timeframeFilter, setTimeframeFilter] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [form, setForm] = useState(emptyForm);

  // Detail modal for Plan, Milestones, Topics/Sub-Topics, Progress Logs & File Uploads
  const [activeGoal, setActiveGoal] = useState(null);
  const [newMilestone, setNewMilestone] = useState('');
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicWeight, setNewTopicWeight] = useState('1');
  const [subTopicDrafts, setSubTopicDrafts] = useState({});
  const [logNote, setLogNote] = useState('');
  const [logValue, setLogValue] = useState('');
  const [uploadLabel, setUploadLabel] = useState('');
  const [uploading, setUploading] = useState(false);

  const fetchGoals = useCallback(async () => {
    try {
      const { data } = await api.get('/goals', {
        params: { timeframe: timeframeFilter !== 'all' ? timeframeFilter : undefined },
      });
      const fetched = data.goals || [];
      setGoals(fetched);
      // Keep activeGoal in sync if open
      setActiveGoal((prev) => (prev ? fetched.find((g) => g._id === prev._id) || null : null));
    } catch {
      toast.error('Failed to load goals.');
    } finally {
      setLoading(false);
    }
  }, [timeframeFilter]);

  useEffect(() => {
    fetchGoals();
  }, [fetchGoals]);

  const openCreateModal = () => {
    setEditingGoal(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEditModal = (goal) => {
    setEditingGoal(goal);
    setForm({
      title: goal.title || '',
      description: goal.description || '',
      plan: goal.plan || '',
      timeframe: goal.timeframe || 'Long-Term',
      category: goal.category || 'Productivity',
      targetValue: goal.targetValue ?? 100,
      currentValue: goal.currentValue ?? 0,
      unit: goal.unit || '%',
      deadline: goal.deadline ? goal.deadline.slice(0, 10) : '',
    });
    setModalOpen(true);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        targetValue: Number(form.targetValue),
        currentValue: Number(form.currentValue),
        deadline: form.deadline ? new Date(form.deadline).toISOString() : null,
      };
      if (editingGoal) {
        await api.put(`/goals/${editingGoal._id}`, payload);
        toast.success('Goal updated.');
      } else {
        await api.post('/goals', payload);
        toast.success('Goal created.');
      }
      setModalOpen(false);
      fetchGoals();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save goal.');
    }
  };

  const updateProgress = async (goal, delta) => {
    const nextVal = Math.max(0, Math.min(goal.targetValue, goal.currentValue + delta));
    try {
      await api.put(`/goals/${goal._id}`, {
        currentValue: nextVal,
        status: nextVal >= goal.targetValue ? 'Completed' : 'Active',
      });
      fetchGoals();
    } catch {
      toast.error('Failed to update goal progress.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this goal and all its uploaded files?')) return;
    try {
      await api.delete(`/goals/${id}`);
      toast.success('Goal deleted.');
      if (activeGoal?._id === id) setActiveGoal(null);
      fetchGoals();
    } catch {
      toast.error('Failed to delete goal.');
    }
  };

  const computeWeightedProgress = (topics = []) => {
    const totalTopicWeight = topics.reduce((sum, t) => sum + (Number(t.weight) || 0), 0);
    if (totalTopicWeight <= 0) return null;

    let weightedSum = 0;
    for (const topic of topics) {
      const tWeight = Number(topic.weight) || 0;
      const subTopics = topic.subTopics || [];
      const totalSubWeight = subTopics.reduce((sum, s) => sum + (Number(s.weight) || 0), 0);
      if (totalSubWeight <= 0) continue;
      const completedSubWeight = subTopics
        .filter((s) => s.completed)
        .reduce((sum, s) => sum + (Number(s.weight) || 0), 0);
      const topicRatio = completedSubWeight / totalSubWeight;
      weightedSum += topicRatio * tWeight;
    }
    return (weightedSum / totalTopicWeight) * 100;
  };

  const saveTopics = async (updatedTopics) => {
    if (!activeGoal) return;
    const pct = computeWeightedProgress(updatedTopics);
    const payload = { topics: updatedTopics };
    if (pct !== null) {
      const nextVal = Math.round((pct / 100) * activeGoal.targetValue * 100) / 100;
      payload.currentValue = nextVal;
      payload.status = pct >= 99.99 ? 'Completed' : 'Active';
    }
    try {
      await api.put(`/goals/${activeGoal._id}`, payload);
      fetchGoals();
    } catch {
      toast.error('Failed to update topics.');
    }
  };

  const handleAddTopic = async (e) => {
    e.preventDefault();
    if (!newTopicTitle.trim() || !activeGoal) return;
    const weight = Math.max(0, Number(newTopicWeight) || 1);
    const updated = [
      ...(activeGoal.topics || []),
      { title: newTopicTitle.trim(), weight, subTopics: [] },
    ];
    setNewTopicTitle('');
    setNewTopicWeight('1');
    await saveTopics(updated);
    toast.success('Topic added.');
  };

  const handleDeleteTopic = async (topicIdx) => {
    const updated = (activeGoal.topics || []).filter((_, i) => i !== topicIdx);
    await saveTopics(updated);
  };

  const handleUpdateTopicWeight = async (topicIdx, nextWeight) => {
    const w = Math.max(0, Number(nextWeight) || 0);
    const updated = (activeGoal.topics || []).map((t, i) =>
      i === topicIdx ? { ...t, weight: w } : t
    );
    await saveTopics(updated);
  };

  const handleAddSubTopic = async (e, topicIdx) => {
    e.preventDefault();
    const draft = subTopicDrafts[topicIdx] || { title: '', weight: '1' };
    if (!draft.title?.trim() || !activeGoal) return;
    const weight = Math.max(0, Number(draft.weight) || 1);
    const updated = (activeGoal.topics || []).map((t, i) =>
      i === topicIdx
        ? {
            ...t,
            subTopics: [
              ...(t.subTopics || []),
              { title: draft.title.trim(), weight, completed: false },
            ],
          }
        : t
    );
    setSubTopicDrafts((prev) => ({ ...prev, [topicIdx]: { title: '', weight: '1' } }));
    await saveTopics(updated);
  };

  const handleToggleSubTopic = async (topicIdx, subIdx) => {
    const updated = (activeGoal.topics || []).map((t, i) =>
      i === topicIdx
        ? {
            ...t,
            subTopics: (t.subTopics || []).map((s, j) =>
              j === subIdx ? { ...s, completed: !s.completed } : s
            ),
          }
        : t
    );
    await saveTopics(updated);
  };

  const handleUpdateSubTopicWeight = async (topicIdx, subIdx, nextWeight) => {
    const w = Math.max(0, Number(nextWeight) || 0);
    const updated = (activeGoal.topics || []).map((t, i) =>
      i === topicIdx
        ? {
            ...t,
            subTopics: (t.subTopics || []).map((s, j) =>
              j === subIdx ? { ...s, weight: w } : s
            ),
          }
        : t
    );
    await saveTopics(updated);
  };

  const handleDeleteSubTopic = async (topicIdx, subIdx) => {
    const updated = (activeGoal.topics || []).map((t, i) =>
      i === topicIdx
        ? { ...t, subTopics: (t.subTopics || []).filter((_, j) => j !== subIdx) }
        : t
    );
    await saveTopics(updated);
  };

  // Milestones
  const handleAddMilestone = async (e) => {
    e.preventDefault();
    if (!newMilestone.trim() || !activeGoal) return;
    const updated = [...(activeGoal.milestones || []), { title: newMilestone.trim(), completed: false }];
    try {
      await api.put(`/goals/${activeGoal._id}`, { milestones: updated });
      setNewMilestone('');
      toast.success('Milestone added.');
      fetchGoals();
    } catch {
      toast.error('Failed to add milestone.');
    }
  };

  const handleToggleMilestone = async (idx) => {
    if (!activeGoal) return;
    const updated = (activeGoal.milestones || []).map((m, i) =>
      i === idx ? { ...m, completed: !m.completed } : m
    );
    try {
      await api.put(`/goals/${activeGoal._id}`, { milestones: updated });
      fetchGoals();
    } catch {
      toast.error('Failed to update milestone.');
    }
  };

  const handleDeleteMilestone = async (idx) => {
    if (!activeGoal) return;
    const updated = (activeGoal.milestones || []).filter((_, i) => i !== idx);
    try {
      await api.put(`/goals/${activeGoal._id}`, { milestones: updated });
      fetchGoals();
    } catch {
      toast.error('Failed to remove milestone.');
    }
  };

  // Progress Log
  const handleAddProgressLog = async (e) => {
    e.preventDefault();
    if (!logNote.trim() || !activeGoal) return;
    const parsedVal = logValue !== '' ? Number(logValue) : activeGoal.currentValue;
    const updatedLogs = [
      { note: logNote.trim(), value: parsedVal, createdAt: new Date().toISOString() },
      ...(activeGoal.progressLogs || []),
    ];
    try {
      await api.put(`/goals/${activeGoal._id}`, {
        currentValue: Math.max(0, Math.min(activeGoal.targetValue, parsedVal)),
        progressLogs: updatedLogs,
        status: parsedVal >= activeGoal.targetValue ? 'Completed' : activeGoal.status,
      });
      setLogNote('');
      setLogValue('');
      toast.success('Progress update logged.');
      fetchGoals();
    } catch {
      toast.error('Failed to log progress.');
    }
  };

  // File Upload
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !activeGoal) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('label', uploadLabel.trim() || file.name);
      await api.post(`/uploads/goal/${activeGoal._id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUploadLabel('');
      e.target.value = '';
      toast.success('File uploaded to goal.');
      fetchGoals();
    } catch (err) {
      toast.error(err.response?.data?.message || 'File upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteAttachment = async (attId) => {
    try {
      await api.delete(`/uploads/goal/${attId}`);
      toast.success('File deleted.');
      fetchGoals();
    } catch {
      toast.error('Failed to delete file.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white sm:text-2xl">
            Goals &amp; Long-Term Plans
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
            Plan long-term objectives, attach reference files, track milestones, and log progress.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 sm:w-auto sm:py-2"
        >
          <Plus className="h-4 w-4" /> New Goal
        </button>
      </div>

      {/* Scrollable Timeframe Filter Tabs (Mobile-friendly) */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            type="button"
            onClick={() => setTimeframeFilter(tf)}
            className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              timeframeFilter === tf
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {tf === 'all' ? 'All Timeframes' : tf}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : goals.length === 0 ? (
        <EmptyState
          icon={Target}
          title="No goals set"
          description="Create daily, monthly, yearly, or long-term goals with action plans and reference files."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.currentValue / g.targetValue) * 100));
            const doneMilestones = (g.milestones || []).filter((m) => m.completed).length;
            const totalMilestones = (g.milestones || []).length;
            const fileCount = (g.attachments || []).length;

            return (
              <Card key={g._id} className="flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant={g.timeframe === 'Long-Term' || g.timeframe === 'Yearly' ? 'warning' : 'info'}>
                          {g.timeframe}
                        </Badge>
                        <Badge>{g.category}</Badge>
                        {g.status === 'Completed' && (
                          <Badge variant="success">
                            <CheckCircle2 className="mr-1 h-3 w-3" /> Completed
                          </Badge>
                        )}
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-white">
                        {g.title}
                      </h3>
                      {g.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                          {g.description}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(g)}
                        className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                        title="Edit goal"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(g._id)}
                        className="rounded p-1.5 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        title="Delete goal"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Meta counts */}
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {g.deadline && (
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" /> Due {formatDate(g.deadline)}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <ListChecks className="h-3.5 w-3.5" /> {doneMilestones}/{totalMilestones} milestones
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" /> {fileCount} files
                    </span>
                  </div>

                  <div className="mt-4">
                    <div className="mb-1.5 flex justify-between text-xs">
                      <span className="font-mono font-semibold">
                        {g.currentValue} / {g.targetValue} {g.unit}
                      </span>
                      <span className="font-mono font-bold text-blue-500">{pct}%</span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                      <div
                        className={`h-full transition-all ${
                          pct >= 100 ? 'bg-emerald-500' : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateProgress(g, -Math.max(1, Math.round(g.targetValue * 0.1)))}
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold dark:border-slate-700"
                    >
                      - Step
                    </button>
                    <button
                      type="button"
                      onClick={() => updateProgress(g, Math.max(1, Math.round(g.targetValue * 0.1)))}
                      className="rounded-lg bg-blue-600/15 px-2.5 py-1.5 text-xs font-semibold text-blue-500 hover:bg-blue-600/25"
                    >
                      + Progress
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGoal(g);
                      setLogValue(String(g.currentValue));
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700"
                  >
                    <TrendingUp className="h-3.5 w-3.5" /> Plan &amp; Track
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingGoal ? 'Edit Goal' : 'Create Goal'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSaveGoal} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Goal Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Become a consistently profitable swing trader"
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Timeframe</label>
              <select
                value={form.timeframe}
                onChange={(e) => setForm({ ...form, timeframe: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                {TIMEFRAMES.filter((t) => t !== 'all').map((tf) => (
                  <option key={tf} value={tf}>
                    {tf}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Target Deadline</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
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
              placeholder="Why this goal matters and what success looks like..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium">Action Plan / Roadmap</label>
            <textarea
              rows={4}
              value={form.plan}
              onChange={(e) => setForm({ ...form, plan: e.target.value })}
              placeholder="Write your step-by-step plan, rules, weekly commitments, resources..."
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Target</label>
              <input
                type="number"
                min={1}
                value={form.targetValue}
                onChange={(e) => setForm({ ...form, targetValue: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Current</label>
              <input
                type="number"
                min={0}
                value={form.currentValue}
                onChange={(e) => setForm({ ...form, currentValue: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Unit</label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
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
              {editingGoal ? 'Save Changes' : 'Create Goal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Goal Detail Modal: Plan, Milestones, Progress Logs & File Uploads */}
      <Modal
        open={Boolean(activeGoal)}
        onClose={() => setActiveGoal(null)}
        title={activeGoal ? `${activeGoal.title} (${activeGoal.timeframe})` : 'Goal Details'}
        maxWidth="max-w-2xl"
      >
        {activeGoal && (
          <div className="space-y-6">
            {/* Description & Plan */}
            <div className="space-y-3 rounded-lg bg-slate-50 p-4 dark:bg-[#0B0F17]">
              {activeGoal.description && (
                <div>
                  <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Description
                  </h4>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                    {activeGoal.description}
                  </p>
                </div>
              )}
              <div>
                <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Action Plan
                </h4>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700 dark:text-slate-200">
                  {activeGoal.plan || 'No action plan written yet. Click Edit to add your step-by-step plan.'}
                </p>
              </div>
            </div>

            {/* Topics & Sub-Topics (Weighted Progress) */}
            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Topics &amp; Sub-Topics (Weighted Ratios)
                </h4>
                {(activeGoal.topics || []).length > 0 && (
                  <span className="font-mono text-xs font-bold text-blue-500">
                    Weighted: {Math.round(computeWeightedProgress(activeGoal.topics) ?? 0)}%
                  </span>
                )}
              </div>

              <form onSubmit={handleAddTopic} className="mb-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="text"
                  value={newTopicTitle}
                  onChange={(e) => setNewTopicTitle(e.target.value)}
                  placeholder="New topic (e.g., Technical Analysis)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={newTopicWeight}
                  onChange={(e) => setNewTopicWeight(e.target.value)}
                  placeholder="Ratio"
                  title="Topic weight/ratio"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17] sm:w-20"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  + Topic
                </button>
              </form>

              <div className="space-y-3">
                {(activeGoal.topics || []).length === 0 ? (
                  <p className="text-xs text-slate-500">
                    Add topics and sub-topics with ratios to automatically calculate goal progress.
                  </p>
                ) : (
                  (() => {
                    const totalTopicWeight = activeGoal.topics.reduce(
                      (sum, t) => sum + (Number(t.weight) || 0),
                      0
                    );
                    return activeGoal.topics.map((topic, tIdx) => {
                      const subTopics = topic.subTopics || [];
                      const totalSubW = subTopics.reduce((sum, s) => sum + (Number(s.weight) || 0), 0);
                      const doneSubW = subTopics
                        .filter((s) => s.completed)
                        .reduce((sum, s) => sum + (Number(s.weight) || 0), 0);
                      const topicPct = totalSubW > 0 ? Math.round((doneSubW / totalSubW) * 100) : 0;
                      const topicSharePct =
                        totalTopicWeight > 0
                          ? Math.round(((Number(topic.weight) || 0) / totalTopicWeight) * 100)
                          : 0;
                      const draft = subTopicDrafts[tIdx] || { title: '', weight: '1' };

                      return (
                        <div
                          key={topic._id || tIdx}
                          className="rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {topic.title}
                              </p>
                              <p className="text-[11px] text-slate-500">
                                Share of goal: {topicSharePct}% • Done: {topicPct}%
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <label className="flex items-center gap-1 text-[11px] text-slate-500">
                                Ratio
                                <input
                                  type="number"
                                  min="0"
                                  step="any"
                                  defaultValue={topic.weight}
                                  onBlur={(e) => handleUpdateTopicWeight(tIdx, e.target.value)}
                                  className="w-14 rounded border border-slate-300 bg-white px-1.5 py-0.5 font-mono text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() => handleDeleteTopic(tIdx)}
                                className="text-slate-400 hover:text-rose-500"
                                title="Delete topic"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                            <div
                              className={`h-full transition-all ${
                                topicPct >= 100 ? 'bg-emerald-500' : 'bg-blue-500'
                              }`}
                              style={{ width: `${topicPct}%` }}
                            />
                          </div>

                          {/* Sub-Topics List */}
                          <div className="mt-3 space-y-1.5">
                            {subTopics.map((sub, sIdx) => {
                              const subShare =
                                totalSubW > 0
                                  ? Math.round(((Number(sub.weight) || 0) / totalSubW) * 100)
                                  : 0;
                              return (
                                <div
                                  key={sub._id || sIdx}
                                  className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-slate-50 px-2.5 py-1.5 text-xs dark:bg-[#0B0F17]"
                                >
                                  <button
                                    type="button"
                                    onClick={() => handleToggleSubTopic(tIdx, sIdx)}
                                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                                  >
                                    {sub.completed ? (
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                                    ) : (
                                      <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                                    )}
                                    <span
                                      className={`truncate ${
                                        sub.completed ? 'line-through text-slate-400' : ''
                                      }`}
                                    >
                                      {sub.title}
                                    </span>
                                  </button>
                                  <div className="flex shrink-0 items-center gap-2">
                                    <span className="font-mono text-[10px] text-slate-500">
                                      {subShare}%
                                    </span>
                                    <input
                                      type="number"
                                      min="0"
                                      step="any"
                                      defaultValue={sub.weight}
                                      onBlur={(e) =>
                                        handleUpdateSubTopicWeight(tIdx, sIdx, e.target.value)
                                      }
                                      title="Sub-topic ratio/weight"
                                      className="w-12 rounded border border-slate-300 bg-white px-1 py-0.5 font-mono text-[11px] dark:border-slate-700 dark:bg-[#111827]"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSubTopic(tIdx, sIdx)}
                                      className="text-slate-400 hover:text-rose-500"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>

                          {/* Add Sub-Topic Form */}
                          <form
                            onSubmit={(e) => handleAddSubTopic(e, tIdx)}
                            className="mt-2.5 flex flex-col gap-2 sm:flex-row"
                          >
                            <input
                              type="text"
                              value={draft.title}
                              onChange={(e) =>
                                setSubTopicDrafts((prev) => ({
                                  ...prev,
                                  [tIdx]: { ...draft, title: e.target.value },
                                }))
                              }
                              placeholder="Add sub-topic..."
                              className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
                            />
                            <input
                              type="number"
                              min="0"
                              step="any"
                              value={draft.weight}
                              onChange={(e) =>
                                setSubTopicDrafts((prev) => ({
                                  ...prev,
                                  [tIdx]: { ...draft, weight: e.target.value },
                                }))
                              }
                              placeholder="Ratio"
                              title="Sub-topic ratio/weight"
                              className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B0F17] sm:w-16"
                            />
                            <button
                              type="submit"
                              className="rounded-md bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-700 dark:bg-slate-700 dark:hover:bg-slate-600"
                            >
                              Add
                            </button>
                          </form>
                        </div>
                      );
                    });
                  })()
                )}
              </div>
            </div>

            {/* Milestones Checklist */}
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Milestones Checklist
              </h4>
              <form onSubmit={handleAddMilestone} className="mb-3 flex gap-2">
                <input
                  type="text"
                  value={newMilestone}
                  onChange={(e) => setNewMilestone(e.target.value)}
                  placeholder="Add a milestone step..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  Add
                </button>
              </form>
              <div className="space-y-2">
                {(activeGoal.milestones || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No milestones yet.</p>
                ) : (
                  activeGoal.milestones.map((m, idx) => (
                    <div
                      key={m._id || idx}
                      className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleMilestone(idx)}
                        className="flex flex-1 items-center gap-2 text-left text-xs"
                      >
                        {m.completed ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                        )}
                        <span className={m.completed ? 'line-through text-slate-400' : ''}>{m.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteMilestone(idx)}
                        className="text-slate-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* File / Data Upload */}
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Uploaded Data &amp; Documents (PDF, Images, CSV, TXT, JSON — max 10MB)
              </h4>
              <div className="flex flex-col gap-2 rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={uploadLabel}
                  onChange={(e) => setUploadLabel(e.target.value)}
                  placeholder="Optional label (e.g., Study Plan PDF)"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
                />
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-700">
                  <Upload className="h-3.5 w-3.5" />
                  {uploading ? 'Uploading...' : 'Upload File'}
                  <input
                    type="file"
                    accept="image/*,.pdf,.csv,.txt,.json"
                    onChange={handleFileUpload}
                    disabled={uploading}
                    className="hidden"
                  />
                </label>
              </div>
              <div className="mt-3 space-y-2">
                {(activeGoal.attachments || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No files uploaded yet.</p>
                ) : (
                  activeGoal.attachments.map((att) => (
                    <div
                      key={att._id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{att.label || att.originalName}</p>
                        <p className="text-[11px] text-slate-500">
                          {att.originalName} • {formatFileSize(att.size)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <a
                          href={getGoalAttachmentUrl(att._id)}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded p-1 text-blue-500 hover:bg-blue-500/10"
                          title="Open file"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => handleDeleteAttachment(att._id)}
                          className="rounded p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                          title="Delete file"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Progress Tracking Log */}
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Track Progress &amp; Log Updates
              </h4>
              <form onSubmit={handleAddProgressLog} className="mb-3 space-y-2">
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    required
                    value={logNote}
                    onChange={(e) => setLogNote(e.target.value)}
                    placeholder="What progress did you make today?"
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
                  />
                  <input
                    type="number"
                    min={0}
                    max={activeGoal.targetValue}
                    value={logValue}
                    onChange={(e) => setLogValue(e.target.value)}
                    placeholder={`Value (${activeGoal.unit})`}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17] sm:w-28"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Log
                  </button>
                </div>
              </form>
              <div className="max-h-48 space-y-2 overflow-y-auto">
                {(activeGoal.progressLogs || []).length === 0 ? (
                  <p className="text-xs text-slate-500">No progress updates logged yet.</p>
                ) : (
                  activeGoal.progressLogs.map((log, i) => (
                    <div
                      key={log._id || i}
                      className="rounded-lg border border-slate-200 px-3 py-2 text-xs dark:border-slate-800"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900 dark:text-slate-100">{log.note}</span>
                        {log.value !== null && log.value !== undefined && (
                          <Badge variant="success">
                            {log.value} {activeGoal.unit}
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(log.createdAt)}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
