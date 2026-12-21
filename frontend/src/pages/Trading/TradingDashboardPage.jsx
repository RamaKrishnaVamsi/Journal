import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  TrendingUp,
  TrendingDown,
  Trophy,
  Plus,
  Activity,
  IndianRupee,
  BarChart3,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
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
import { formatSignedCurrency, formatCurrency, getLocalDateKey } from '../../utils/formatters';

export default function TradingDashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState(null);
  const [recentTrades, setRecentTrades] = useState([]);
  const [todayPnl, setTodayPnl] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const tz = user?.preferences?.timezone || 'Asia/Kolkata';
        const todayKey = getLocalDateKey(new Date(), tz);
        const [analyticsRes, tradesRes, todayRes] = await Promise.all([
          api.get('/analytics/trading'),
          api.get('/trades', { params: { limit: 6 } }),
          api.get('/trades', { params: { dateKey: todayKey, limit: 100 } }),
        ]);

        setAnalytics(analyticsRes.data);
        setRecentTrades(tradesRes.data.trades || []);
        const todayNet = (todayRes.data.trades || [])
          .filter((t) => t.status === 'Closed')
          .reduce((sum, t) => sum + (Number(t.netPnl) || 0), 0);
        setTodayPnl(Math.round(todayNet * 100) / 100);
      } catch {
        toast.error('Failed to load trading dashboard.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [user]);

  if (loading) return <LoadingSkeleton rows={5} />;

  const s = analytics?.summary || {};
  const strategies = analytics?.strategyBreakdown || [];
  const bestStrategy = strategies[0];
  const worstStrategy = strategies.length > 1 ? strategies[strategies.length - 1] : null;
  const consistency = analytics?.consistency || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Trading Dashboard</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Realized performance metrics calculated from your recorded trades.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/trading/new')}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" /> Add New Trade
        </button>
      </div>

      {/* Primary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Today's Net P&L"
          value={formatSignedCurrency(todayPnl)}
          trend={todayPnl > 0 ? 'positive' : todayPnl < 0 ? 'negative' : 'neutral'}
          icon={IndianRupee}
        />
        <StatCard
          label="Total Net P&L"
          value={formatSignedCurrency(s.netPnl)}
          subtext={`Charges: ${formatCurrency(s.totalCharges)}`}
          trend={s.netPnl > 0 ? 'positive' : s.netPnl < 0 ? 'negative' : 'neutral'}
          icon={TrendingUp}
        />
        <StatCard
          label="Win Rate"
          value={`${s.winRate ?? 0}%`}
          subtext={`${s.winningTrades ?? 0}W / ${s.losingTrades ?? 0}L (${s.totalTrades ?? 0} closed)`}
          icon={Trophy}
        />
        <StatCard
          label="Profit Factor"
          value={s.profitFactorInfinite ? '∞' : s.profitFactor ?? 0}
          subtext={`Consistency: ${consistency.profitableDayRate ?? 0}% green days`}
          icon={Activity}
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Gross Profit" value={formatCurrency(s.grossProfit)} trend="positive" icon={TrendingUp} />
        <StatCard label="Gross Loss" value={formatCurrency(s.grossLoss)} trend="negative" icon={TrendingDown} />
        <StatCard label="Average Win" value={formatSignedCurrency(s.averageWin)} trend="positive" icon={BarChart3} />
        <StatCard label="Average Loss" value={formatSignedCurrency(s.averageLoss)} trend="negative" icon={BarChart3} />
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-4 text-sm font-semibold">Equity Curve (Cumulative Net P&L)</h3>
          {s.equityCurve?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={s.equityCurve}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    formatter={(v) => formatSignedCurrency(v)}
                    contentStyle={{ backgroundColor: '#111827', borderColor: '#1f2937', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativePnl"
                    stroke="#10b981"
                    fill="#10b981"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={TrendingUp} title="No equity curve yet" description="Close trades to build your equity curve." />
          )}
        </Card>

        <Card>
          <h3 className="mb-4 text-sm font-semibold">Daily Net P&L</h3>
          {analytics?.dailyPnl?.length > 0 ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.dailyPnl}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                  <XAxis dataKey="date" stroke="#94a3b8" fontSize={11} />
                  <YAxis stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    formatter={(v) => formatSignedCurrency(v)}
                    contentStyle={{ backgroundColor: '#111827', borderColor: '#1f2937', borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Bar dataKey="netPnl" radius={[4, 4, 0, 0]}>
                    {analytics.dailyPnl.map((d, i) => (
                      <Cell key={i} fill={d.netPnl >= 0 ? '#10b981' : '#ef4444'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState icon={BarChart3} title="No daily P&L data" description="Record closed trades to see daily bars." />
          )}
        </Card>
      </div>

      {/* Strategy Highlights & Recent Trades */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h3 className="mb-3 text-sm font-semibold">Strategy Highlights</h3>
          {bestStrategy ? (
            <div className="space-y-3 text-xs">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3">
                <p className="text-[11px] font-semibold uppercase text-emerald-500">Best Performing</p>
                <p className="mt-1 text-sm font-bold">{bestStrategy.name}</p>
                <p className="mt-0.5 text-slate-400">
                  {bestStrategy.totalTrades} trades • {bestStrategy.winRate}% win rate •{' '}
                  <span className="font-mono font-semibold text-emerald-500">
                    {formatSignedCurrency(bestStrategy.netPnl)}
                  </span>
                </p>
              </div>
              {worstStrategy && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3">
                  <p className="text-[11px] font-semibold uppercase text-rose-500">Needs Review</p>
                  <p className="mt-1 text-sm font-bold">{worstStrategy.name}</p>
                  <p className="mt-0.5 text-slate-400">
                    {worstStrategy.totalTrades} trades • {worstStrategy.winRate}% win rate •{' '}
                    <span className="font-mono font-semibold text-rose-500">
                      {formatSignedCurrency(worstStrategy.netPnl)}
                    </span>
                  </p>
                </div>
              )}
            </div>
          ) : (
            <EmptyState
              icon={Activity}
              title="No strategy data"
              description="Assign strategies when logging trades to compare performance."
            />
          )}
        </Card>

        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Recent Trades</h3>
            <button
              type="button"
              onClick={() => navigate('/trading/history')}
              className="text-xs text-blue-500 hover:underline"
            >
              View full history
            </button>
          </div>
          {recentTrades.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                    <th className="pb-2 font-medium">Date</th>
                    <th className="pb-2 font-medium">Symbol</th>
                    <th className="pb-2 font-medium">Side</th>
                    <th className="pb-2 font-medium">Qty</th>
                    <th className="pb-2 text-right font-medium">Net P&L</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recentTrades.map((t) => (
                    <tr key={t._id}>
                      <td className="py-2.5 text-slate-500">{t.dateKey}</td>
                      <td className="py-2.5 font-semibold">{t.symbol}</td>
                      <td className="py-2.5">{t.direction}</td>
                      <td className="py-2.5 font-mono">{t.quantity}</td>
                      <td
                        className={`py-2.5 text-right font-mono font-semibold ${
                          t.status === 'Open'
                            ? 'text-blue-500'
                            : t.netPnl >= 0
                            ? 'text-emerald-500'
                            : 'text-rose-500'
                        }`}
                      >
                        {t.status === 'Open' ? 'OPEN' : formatSignedCurrency(t.netPnl)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <EmptyState icon={TrendingUp} title="No trades yet" description="Record your first trade to get started." />
          )}
        </Card>
      </div>
    </div>
  );
}
