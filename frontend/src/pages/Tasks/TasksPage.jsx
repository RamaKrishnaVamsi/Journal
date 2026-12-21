import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  CheckCircle2,
  Circle,
  Trash2,
  Edit3,
  Calendar,
  Repeat,
  ListChecks,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatDate } from '../../utils/formatters';

const VIEWS = [
  { key: 'all', label: 'All Tasks' },
  { key: 'today', label: 'Today' },
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'overdue', label: 'Overdue' },
  { key: 'completed', label: 'Completed' },
];

const emptyForm = {
  title: '',
  description: '',
  category: 'General',
  priority: 'Medium',
  status: 'Pending',
  startDate: '',
  dueDate: '',
  reminder: '',
  tags: '',
  recurringEnabled: false,
  recurringFrequency: 'none',
  subtasks: [],
};

export default function TasksPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('all');
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('all');
  const [sortBy, setSortBy] = useState('createdAt');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/tasks', {
        params: {
          view,
          search: search || undefined,
          priority: priorityFilter !== 'all' ? priorityFilter : undefined,
          sortBy,
          sortOrder: sortBy === 'dueDate' ? 'asc' : 'desc',
        },
      });
      setTasks(data.tasks || []);
    } catch {
      toast.error('Failed to load tasks.');
    } finally {
      setLoading(false);
    }
  }, [view, search, priorityFilter, sortBy]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openCreateModal = () => {
    setEditingTask(null);
    setForm(emptyForm);
    setNewSubtaskTitle('');
    setModalOpen(true);
  };

  const openEditModal = (task) => {
    setEditingTask(task);
    setForm({
      title: task.title || '',
      description: task.description || '',
      category: task.category || 'General',
      priority: task.priority || 'Medium',
      status: task.status || 'Pending',
      startDate: task.startDate ? task.startDate.slice(0, 10) : '',
      dueDate: task.dueDate ? task.dueDate.slice(0, 10) : '',
      reminder: task.reminder ? task.reminder.slice(0, 16) : '',
      tags: (task.tags || []).join(', '),
      recurringEnabled: Boolean(task.recurring?.enabled),
      recurringFrequency: task.recurring?.frequency || 'none',
      subtasks: task.subtasks || [],
    });
    setNewSubtaskTitle('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        category: form.category || 'General',
        priority: form.priority,
        status: form.status,
        startDate: form.startDate ? new Date(form.startDate).toISOString() : null,
        dueDate: form.dueDate ? new Date(`${form.dueDate}T23:59:00`).toISOString() : null,
        reminder: form.reminder ? new Date(form.reminder).toISOString() : null,
        tags: form.tags
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        recurring: {
          enabled: form.recurringEnabled,
          frequency: form.recurringEnabled ? form.recurringFrequency : 'none',
        },
        subtasks: form.subtasks,
      };

      if (editingTask) {
        await api.put(`/tasks/${editingTask._id}`, payload);
        toast.success('Task updated.');
      } else {
        await api.post('/tasks', payload);
        toast.success('Task created.');
      }
      setModalOpen(false);
      fetchTasks();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save task.');
    } finally {
      setSaving(false);
    }
  };

  const toggleComplete = async (task) => {
    const nextStatus = task.status === 'Completed' ? 'Pending' : 'Completed';
    try {
      await api.put(`/tasks/${task._id}`, { status: nextStatus });
      toast.success(nextStatus === 'Completed' ? 'Task completed!' : 'Task reopened.');
      fetchTasks();
    } catch {
      toast.error('Failed to update task.');
    }
  };

  const toggleSubtaskInList = async (task, subtaskIdx) => {
    const updatedSubtasks = task.subtasks.map((s, idx) =>
      idx === subtaskIdx ? { ...s, completed: !s.completed } : s
    );
    try {
      await api.put(`/tasks/${task._id}`, { subtasks: updatedSubtasks });
      fetchTasks();
    } catch {
      toast.error('Failed to update subtask.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/tasks/${id}`);
      toast.success('Task deleted.');
      fetchTasks();
    } catch {
      toast.error('Failed to delete task.');
    }
  };

  const addSubtaskToForm = () => {
    if (!newSubtaskTitle.trim()) return;
    setForm((prev) => ({
      ...prev,
      subtasks: [...prev.subtasks, { title: newSubtaskTitle.trim(), completed: false }],
    }));
    setNewSubtaskTitle('');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Daily Tasks</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Organize your daily workflow, subtasks, deadlines, and recurring routines.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" /> New Task
        </button>
      </div>

      {/* View Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {VIEWS.map((v) => (
          <button
            key={v.key}
            type="button"
            onClick={() => setView(v.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
              view === v.key
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks by title, description, or category..."
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 dark:border-slate-800 dark:bg-[#111827] dark:text-white"
          />
        </div>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-white"
        >
          <option value="all">All Priorities</option>
          <option value="High">High Priority</option>
          <option value="Medium">Medium Priority</option>
          <option value="Low">Low Priority</option>
        </select>
        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none dark:border-slate-800 dark:bg-[#111827] dark:text-white"
        >
          <option value="createdAt">Newest First</option>
          <option value="dueDate">Due Date</option>
          <option value="priority">Priority</option>
          <option value="title">Title</option>
        </select>
      </div>

      {/* Task List */}
      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="No tasks found"
          description="Create a task or adjust your filters to see your list."
          action={
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Add Task
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {tasks.map((task) => {
            const doneCount = (task.subtasks || []).filter((s) => s.completed).length;
            const totalSub = (task.subtasks || []).length;
            const isOverdue =
              task.status !== 'Completed' && task.dueDate && new Date(task.dueDate) < new Date();

            return (
              <div
                key={task._id}
                className="rounded-xl border border-slate-200 bg-white p-4 transition hover:border-slate-300 dark:border-slate-800 dark:bg-[#111827] dark:hover:border-slate-700"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      onClick={() => toggleComplete(task)}
                      className="mt-0.5 text-slate-400 hover:text-emerald-500"
                    >
                      {task.status === 'Completed' ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div>
                      <h3
                        className={`text-sm font-semibold ${
                          task.status === 'Completed'
                            ? 'line-through text-slate-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {task.title}
                      </h3>
                      {task.description && (
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {task.description}
                        </p>
                      )}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Badge
                          variant={
                            task.priority === 'High'
                              ? 'danger'
                              : task.priority === 'Medium'
                              ? 'warning'
                              : 'neutral'
                          }
                        >
                          {task.priority}
                        </Badge>
                        <Badge variant={task.status === 'Completed' ? 'success' : 'info'}>
                          {task.status}
                        </Badge>
                        {task.category && <Badge>{task.category}</Badge>}
                        {task.dueDate && (
                          <span
                            className={`inline-flex items-center gap-1 text-xs ${
                              isOverdue ? 'font-semibold text-rose-500' : 'text-slate-500'
                            }`}
                          >
                            <Calendar className="h-3 w-3" /> {formatDate(task.dueDate)}
                          </span>
                        )}
                        {task.recurring?.enabled && (
                          <span className="inline-flex items-center gap-1 text-xs text-blue-500">
                            <Repeat className="h-3 w-3" /> {task.recurring.frequency}
                          </span>
                        )}
                      </div>

                      {/* Subtasks */}
                      {totalSub > 0 && (
                        <div className="mt-3 space-y-1 border-t border-slate-100 pt-2 dark:border-slate-800">
                          <p className="text-[11px] font-medium text-slate-500">
                            Subtasks ({doneCount}/{totalSub})
                          </p>
                          {task.subtasks.map((sub, idx) => (
                            <label
                              key={sub._id || idx}
                              className="flex cursor-pointer items-center gap-2 text-xs text-slate-600 dark:text-slate-300"
                            >
                              <input
                                type="checkbox"
                                checked={sub.completed}
                                onChange={() => toggleSubtaskInList(task, idx)}
                                className="rounded border-slate-300 text-blue-600"
                              />
                              <span className={sub.completed ? 'line-through text-slate-400' : ''}>
                                {sub.title}
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(task)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(task._id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'Create Task'}
        maxWidth="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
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

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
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
              <label className="mb-1 block text-xs font-medium">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Review">Review</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Reminder</label>
              <input
                type="datetime-local"
                value={form.reminder}
                onChange={(e) => setForm({ ...form, reminder: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Tags (comma separated)</label>
              <input
                type="text"
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="study, dsa, trading"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Recurring</label>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.recurringEnabled}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      recurringEnabled: e.target.checked,
                      recurringFrequency: e.target.checked ? 'daily' : 'none',
                    })
                  }
                />
                <select
                  disabled={!form.recurringEnabled}
                  value={form.recurringFrequency}
                  onChange={(e) => setForm({ ...form, recurringFrequency: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-[#0B0F17]"
                >
                  <option value="none">None</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>
              </div>
            </div>
          </div>

          {/* Subtasks builder */}
          <div>
            <label className="mb-1 block text-xs font-medium">Subtasks</label>
            <div className="flex gap-2">
              <input
                type="text"
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addSubtaskToForm();
                  }
                }}
                placeholder="Add a subtask..."
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
              <button
                type="button"
                onClick={addSubtaskToForm}
                className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold dark:bg-slate-800"
              >
                Add
              </button>
            </div>
            {form.subtasks.length > 0 && (
              <div className="mt-2 space-y-1">
                {form.subtasks.map((s, idx) => (
                  <div key={idx} className="flex items-center justify-between text-xs">
                    <span>{s.title}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          subtasks: prev.subtasks.filter((_, i) => i !== idx),
                        }))
                      }
                      className="text-rose-500 hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingTask ? 'Update Task' : 'Create Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
