import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  AlertCircle,
  ListTodo,
  TrendingUp,
  Trophy,
  Plus,
  Calendar as CalendarIcon,
  FileText,
  Flame,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { Badge } from '../../components/ui/Badge';
import { formatSignedCurrency, formatDate, getLocalDateKey } from '../../utils/formatters';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const loadDashboard = async () => {
      try {
        const tz = user?.preferences?.timezone || 'Asia/Kolkata';
        const todayKey = getLocalDateKey(new Date(), tz);
        const res = await api.get('/analytics/dashboard', { params: { todayKey } });
        setData(res.data);
      } catch (err) {
        toast.error('Failed to load dashboard overview.');
      } finally {
        setLoading(false);
      }
    };
    loadDashboard();
  }, [user]);

  const greeting = (() => {
    const hour = now.getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  })();

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton rows={2} />
        <LoadingSkeleton rows={4} />
      </div>
    );
  }

  const prod = data?.productivity || {};
  const trd = data?.trading || {};
  const habits = data?.habits || {};
  const events = data?.upcomingEvents || [];

  return (
    <div className="space-y-6">
      {/* Welcome & Quick Actions */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#111827] md:flex-row md:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {greeting}, {user?.name?.split(' ')[0] || 'Trader'}
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {now.toLocaleDateString('en-IN', {
              weekday: 'long',
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}{' '}
            •{' '}
            {now.toLocaleTimeString('en-IN', {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/tasks?new=1')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Task
          </button>
          <button
            type="button"
            onClick={() => navigate('/trading/new')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-3.5 w-3.5" /> Add Trade
          </button>
          <button
            type="button"
            onClick={() => navigate('/calendar?new=1')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <CalendarIcon className="h-3.5 w-3.5" /> Add Event
          </button>
          <button
            type="button"
            onClick={() => navigate('/notes?new=1')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <FileText className="h-3.5 w-3.5" /> Add Note
          </button>
        </div>
      </div>

      {/* Productivity Overview */}
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Productivity Overview
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard label="Total Tasks" value={prod.totalTasks ?? 0} icon={ListTodo} />
          <StatCard
            label="Completed"
            value={prod.completedTasks ?? 0}
            icon={CheckCircle2}
            trend="positive"
          />
          <StatCard label="Pending" value={prod.pendingTasks ?? 0} icon={Clock} />
          <StatCard
            label="Overdue"
            value={prod.overdueTasks ?? 0}
            icon={AlertCircle}
            trend={(prod.overdueTasks ?? 0) > 0 ? 'negative' : 'neutral'}
          />
          <StatCard
            label="Completion Rate"
            value={`${prod.dailyCompletionPct ?? 0}%`}
            subtext={`Habits today: ${habits.completedToday ?? 0}/${habits.totalHabits ?? 0}`}
            icon={Flame}
            className="col-span-2 lg:col-span-1"
          />
        </div>
      </div>

      {/* Trading Overview */}
      <div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Trading Overview
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard
            label="Today's Net P&L"
            value={formatSignedCurrency(trd.todayNetPnl ?? 0)}
            trend={(trd.todayNetPnl ?? 0) > 0 ? 'positive' : (trd.todayNetPnl ?? 0) < 0 ? 'negative' : 'neutral'}
            icon={TrendingUp}
          />
          <StatCard
            label="Closed Trades"
            value={trd.totalTrades ?? 0}
            subtext={trd.openTradesCount ? `${trd.openTradesCount} open` : 'All closed'}
            icon={TrendingUp}
          />
          <StatCard label="Winning Trades" value={trd.winningTrades ?? 0} trend="positive" icon={ArrowUpRight} />
          <StatCard label="Losing Trades" value={trd.losingTrades ?? 0} trend="negative" icon={ArrowDownRight} />
          <StatCard
            label="Win Rate"
            value={`${trd.winRate ?? 0}%`}
            subtext={`Overall Net: ${formatSignedCurrency(trd.netPnl ?? 0)}`}
            icon={Trophy}
            className="col-span-2 lg:col-span-1"
          />
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Weekly Productivity (Tasks Completed)</h3>
          </div>
          {prod.weeklyProductivity?.some((d) => d.completed > 0) ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={prod.weeklyProductivity}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="day" stroke="#94a3b8" fontSize={12} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#1f2937',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="completed" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={CheckCircle2}
              title="No completed tasks this week"
              description="Complete tasks in Daily Tasks or Kanban to see your weekly productivity trend."
            />
          )}
        </Card>

        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Monthly Trading Performance (Net P&L)</h3>
          </div>
          {trd.monthlyTrading?.length > 0 ? (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={trd.monthlyTrading}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} />
                  <Tooltip
                    formatter={(value) => formatSignedCurrency(value)}
                    contentStyle={{
                      backgroundColor: '#111827',
                      borderColor: '#1f2937',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="netPnl" radius={[6, 6, 0, 0]}>
                    {trd.monthlyTrading.map((entry, idx) => (
                      <Cell key={idx} fill={entry.netPnl >= 0 ? '#10b981' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title="No closed trades yet"
              description="Log your first trade to track monthly net P&L performance."
            />
          )}
        </Card>
      </div>

      {/* Activity Lists */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today's Tasks */}
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Today&apos;s Tasks</h3>
            <button
              type="button"
              onClick={() => navigate('/tasks')}
              className="text-xs text-blue-500 hover:underline"
            >
              View all
            </button>
          </div>
          {prod.todaysTasks?.length > 0 ? (
            <div className="space-y-2">
              {prod.todaysTasks.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <span className={t.status === 'Completed' ? 'line-through text-slate-400' : 'font-medium'}>
                    {t.title}
                  </span>
                  <Badge variant={t.status === 'Completed' ? 'success' : t.priority === 'High' ? 'danger' : 'neutral'}>
                    {t.status === 'Completed' ? 'Done' : t.priority}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={ListTodo} title="No tasks due today" description="You're clear for today." />
          )}
        </Card>

        {/* Upcoming Events & Deadlines */}
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Upcoming Events & Deadlines</h3>
            <button
              type="button"
              onClick={() => navigate('/calendar')}
              className="text-xs text-blue-500 hover:underline"
            >
              Calendar
            </button>
          </div>
          {events.length > 0 || prod.upcomingDeadlines?.length > 0 ? (
            <div className="space-y-2">
              {events.map((ev) => (
                <div
                  key={ev._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">{ev.title}</p>
                    <p className="text-[11px] text-slate-500">{formatDate(ev.start)}</p>
                  </div>
                  <Badge variant="info">{ev.category}</Badge>
                </div>
              ))}
              {prod.upcomingDeadlines?.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium">Due: {t.title}</p>
                    <p className="text-[11px] text-slate-500">{formatDate(t.dueDate)}</p>
                  </div>
                  <Badge variant="warning">Task</Badge>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={CalendarIcon} title="No upcoming events" description="Schedule events on your calendar." />
          )}
        </Card>

        {/* Recent Trading Activity */}
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Recent Trades</h3>
            <button
              type="button"
              onClick={() => navigate('/trading/history')}
              className="text-xs text-blue-500 hover:underline"
            >
              History
            </button>
          </div>
          {trd.recentTrades?.length > 0 ? (
            <div className="space-y-2">
              {trd.recentTrades.map((t) => (
                <div
                  key={t._id}
                  className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 text-xs dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold">
                      {t.symbol}{' '}
                      <span className="font-normal text-slate-500">• {t.direction}</span>
                    </p>
                    <p className="text-[11px] text-slate-500">{t.dateKey}</p>
                  </div>
                  <span
                    className={`font-mono font-semibold tabular-nums ${
                      t.status === 'Open'
                        ? 'text-blue-500'
                        : t.netPnl >= 0
                        ? 'text-emerald-500'
                        : 'text-rose-500'
                    }`}
                  >
                    {t.status === 'Open' ? 'OPEN' : formatSignedCurrency(t.netPnl)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={TrendingUp} title="No trades logged" description="Record your first trade to see activity." />
          )}
        </Card>
      </div>
    </div>
  );
}
