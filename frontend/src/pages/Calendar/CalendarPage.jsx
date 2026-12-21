import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Calendar as BigCalendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { enUS } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { Plus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';

const locales = { 'en-US': enUS };
const localizer = dateFnsLocalizer({ format, parse, startOfWeek, getDay, locales });

const CATEGORY_COLORS = {
  Personal: '#3b82f6',
  Work: '#6366f1',
  Study: '#8b5cf6',
  Trading: '#10b981',
  Important: '#ef4444',
};

export default function CalendarPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [events, setEvents] = useState([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'Personal',
    start: '',
    end: '',
    allDay: false,
    location: '',
  });

  const fetchEvents = useCallback(async () => {
    try {
      const { data } = await api.get('/calendar', {
        params: {
          category: categoryFilter !== 'all' ? categoryFilter : undefined,
          includeTasks: 'true',
        },
      });
      const mappedEvents = (data.events || []).map((ev) => ({
        ...ev,
        start: new Date(ev.start),
        end: new Date(ev.end),
      }));
      const mappedTasks = (data.taskEvents || []).map((t) => ({
        ...t,
        start: new Date(t.start),
        end: new Date(t.end),
      }));
      setEvents([...mappedEvents, ...mappedTasks]);
    } catch {
      toast.error('Failed to load calendar events.');
    }
  }, [categoryFilter]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const toLocalInput = (d) => {
    const dt = new Date(d);
    const offset = dt.getTimezoneOffset() * 60000;
    return new Date(dt.getTime() - offset).toISOString().slice(0, 16);
  };

  const openCreateModal = (slotStart = new Date(), slotEnd = new Date(Date.now() + 3600000)) => {
    setSelectedEvent(null);
    setForm({
      title: '',
      description: '',
      category: 'Personal',
      start: toLocalInput(slotStart),
      end: toLocalInput(slotEnd),
      allDay: false,
      location: '',
    });
    setModalOpen(true);
  };

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openCreateModal();
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleSelectEvent = (ev) => {
    if (ev.isTaskDeadline) {
      toast(`Task Deadline: ${ev.title.replace('Task: ', '')} (${ev.taskStatus})`);
      return;
    }
    setSelectedEvent(ev);
    setForm({
      title: ev.title,
      description: ev.description || '',
      category: ev.category || 'Personal',
      start: toLocalInput(ev.start),
      end: toLocalInput(ev.end),
      allDay: Boolean(ev.allDay),
      location: ev.location || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...form,
        start: new Date(form.start).toISOString(),
        end: new Date(form.end).toISOString(),
      };
      if (selectedEvent) {
        await api.put(`/calendar/${selectedEvent._id}`, payload);
        toast.success('Event updated.');
      } else {
        await api.post('/calendar', payload);
        toast.success('Event created.');
      }
      setModalOpen(false);
      fetchEvents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Could not save event.');
    }
  };

  const handleDelete = async () => {
    if (!selectedEvent) return;
    try {
      await api.delete(`/calendar/${selectedEvent._id}`);
      toast.success('Event deleted.');
      setModalOpen(false);
      fetchEvents();
    } catch {
      toast.error('Failed to delete event.');
    }
  };

  const eventStyleGetter = (event) => {
    const bg = event.isTaskDeadline
      ? '#f59e0b'
      : CATEGORY_COLORS[event.category] || '#3b82f6';
    return {
      style: {
        backgroundColor: bg,
        borderColor: bg,
        color: '#ffffff',
      },
    };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Calendar</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Click any date to schedule events. Task deadlines appear automatically in amber.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-800 dark:bg-[#111827]"
          >
            <option value="all">All Categories</option>
            {Object.keys(CATEGORY_COLORS).map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => openCreateModal()}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" /> New Event
          </button>
        </div>
      </div>

      {/* Category Legend */}
      <div className="flex flex-wrap gap-3 text-xs">
        {Object.entries(CATEGORY_COLORS).map(([cat, color]) => (
          <div key={cat} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-slate-600 dark:text-slate-400">{cat}</span>
          </div>
        ))}
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          <span className="text-slate-600 dark:text-slate-400">Task Deadline</span>
        </div>
      </div>

      <Card className="h-[680px]">
        <BigCalendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          selectable
          onSelectSlot={(slot) => openCreateModal(slot.start, slot.end)}
          onSelectEvent={handleSelectEvent}
          eventPropGetter={eventStyleGetter}
          views={['month', 'week', 'day', 'agenda']}
          style={{ height: '100%' }}
        />
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={selectedEvent ? 'Edit Event' : 'Create Event'}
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

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              >
                {Object.keys(CATEGORY_COLORS).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium">Start *</label>
              <input
                type="datetime-local"
                required
                value={form.start}
                onChange={(e) => setForm({ ...form, start: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">End *</label>
              <input
                type="datetime-local"
                required
                value={form.end}
                onChange={(e) => setForm({ ...form, end: e.target.value })}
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

          <div className="flex items-center justify-between pt-2">
            {selectedEvent ? (
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" /> Delete
              </button>
            ) : (
              <div />
            )}
            <div className="flex gap-2">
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
                Save Event
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}
