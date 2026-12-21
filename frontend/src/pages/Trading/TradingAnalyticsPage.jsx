import { useEffect, useState, useCallback } from 'react';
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
import { BarChart3 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatCurrency, formatSignedCurrency } from '../../utils/formatters';

export default function TradingAnalyticsPage() {
  const [data, setData] = useState(null);
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ startDate: '', endDate: '', strategy: 'all', direction: 'all' });

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, sRes] = await Promise.all([
        api.get('/analytics/trading', {
          params: {
            startDate: filters.startDate || undefined,
            endDate: filters.endDate || undefined,
            strategy: filters.strategy !== 'all' ? filters.strategy : undefined,
            direction: filters.direction !== 'all' ? filters.direction : undefined,
          },
        }),
        api.get('/strategies'),
      ]);
      setData(aRes.data);
      setStrategies(sRes.data.strategies || []);
    } catch {
      toast.error('Failed to load trading analytics.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  if (loading) return <LoadingSkeleton rows={5} />;

  const s = data?.summary || {};
  const lvs = data?.longVsShort || { long: {}, short: {} };
  const consistency = data?.consistency || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Trading Analytics</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Deep statistical breakdown of edge, drawdown, consistency, and direction bias.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#111827]"
          />
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#111827]"
          />
          <select
            value={filters.strategy}
            onChange={(e) => setFilters({ ...filters, strategy: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#111827]"
          >
            <option value="all">All Strategies</option>
            {strategies.map((st) => (
              <option key={st._id} value={st._id}>
                {st.name}
              </option>
            ))}
          </select>
          <select
            value={filters.direction}
            onChange={(e) => setFilters({ ...filters, direction: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-[#111827]"
          >
            <option value="all">Long & Short</option>
            <option value="Long">Long Only</option>
            <option value="Short">Short Only</option>
          </select>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard
          label="Total Net P&L"
          value={formatSignedCurrency(s.netPnl)}
          trend={s.netPnl >= 0 ? 'positive' : 'negative'}
        />
        <StatCard label="Win Rate" value={`${s.winRate ?? 0}%`} subtext={`${s.totalTrades ?? 0} closed trades`} />
        <StatCard
          label="Profit Factor"
          value={s.profitFactorInfinite ? '∞' : s.profitFactor ?? 0}
          subtext={`Charges: ${formatCurrency(s.totalCharges)}`}
        />
        <StatCard
          label="Max Drawdown"
          value={formatCurrency(s.maxDrawdown)}
          trend={s.maxDrawdown > 0 ? 'negative' : 'neutral'}
        />
        <StatCard label="Best Trading Day" value={formatSignedCurrency(s.bestTradingDay?.pnl)} subtext={s.bestTradingDay?.date || '—'} trend="positive" />
        <StatCard label="Worst Trading Day" value={formatSignedCurrency(s.worstTradingDay?.pnl)} subtext={s.worstTradingDay?.date || '—'} trend="negative" />
        <StatCard label="Avg Trades / Day" value={s.averageTradesPerDay ?? 0} subtext={`${s.tradingDays ?? 0} active days`} />
        <StatCard
          label="Rule Adherence"
          value={`${consistency.ruleAdherenceRate ?? 0}%`}
          subtext={`Green days: ${consistency.profitableDayRate ?? 0}%`}
        />
      </div>

      {s.totalTrades === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No closed trades in this range"
          description="Adjust your filters or close trades to view full analytics."
        />
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h3 className="mb-4 text-sm font-semibold">Equity Curve</h3>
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
                    <Area type="monotone" dataKey="cumulativePnl" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.18} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h3 className="mb-4 text-sm font-semibold">Monthly P&L</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.monthlyPnl || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.25} />
                    <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} />
                    <Tooltip
                      formatter={(v) => formatSignedCurrency(v)}
                      contentStyle={{ backgroundColor: '#111827', borderColor: '#1f2937', borderRadius: '8px', fontSize: '12px' }}
                    />
                    <Bar dataKey="netPnl" radius={[4, 4, 0, 0]}>
                      {(data?.monthlyPnl || []).map((entry, idx) => (
                        <Cell key={idx} fill={entry.netPnl >= 0 ? '#10b981' : '#ef4444'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Long vs Short */}
            <Card>
              <h3 className="mb-4 text-sm font-semibold">Long vs Short Performance</h3>
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <p className="font-semibold text-blue-500">LONG TRADES</p>
                  <p className="mt-2 text-lg font-bold font-mono">{formatSignedCurrency(lvs.long.netPnl)}</p>
                  <p className="mt-1 text-slate-500">
                    {lvs.long.totalTrades ?? 0} trades • {lvs.long.winRate ?? 0}% win rate
                  </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                  <p className="font-semibold text-amber-500">SHORT TRADES</p>
                  <p className="mt-2 text-lg font-bold font-mono">{formatSignedCurrency(lvs.short.netPnl)}</p>
                  <p className="mt-1 text-slate-500">
                    {lvs.short.totalTrades ?? 0} trades • {lvs.short.winRate ?? 0}% win rate
                  </p>
                </div>
              </div>
            </Card>

            {/* Strategy Breakdown */}
            <Card>
              <h3 className="mb-4 text-sm font-semibold">Strategy Breakdown</h3>
              {data?.strategyBreakdown?.length > 0 ? (
                <div className="space-y-2 text-xs">
                  {data.strategyBreakdown.map((st) => (
                    <div
                      key={st._id}
                      className="flex items-center justify-between rounded-lg border border-slate-100 p-2.5 dark:border-slate-800"
                    >
                      <div>
                        <p className="font-semibold">{st.name}</p>
                        <p className="text-slate-500">
                          {st.totalTrades} trades • {st.winRate}% win rate
                        </p>
                      </div>
                      <span
                        className={`font-mono font-bold ${
                          st.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {formatSignedCurrency(st.netPnl)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-500">No strategy-tagged trades in this selection.</p>
              )}
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
