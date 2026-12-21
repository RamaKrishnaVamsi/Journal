import { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatSignedCurrency, formatCurrency, downloadCsv } from '../../utils/formatters';

export default function ReportsPage() {
  const [tab, setTab] = useState('productivity');
  const [period, setPeriod] = useState('weekly');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint =
        tab === 'productivity'
          ? '/reports/productivity'
          : tab === 'trading'
          ? '/reports/trading'
          : tab === 'strategies'
          ? '/reports/strategies'
          : '/reports/mistakes';
      const { data } = await api.get(endpoint, { params: { period } });
      setReport(data);
    } catch {
      toast.error('Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [tab, period]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = () => {
    if (!report) return;
    if (tab === 'productivity') {
      downloadCsv(
        `tradeflow-productivity-${period}.csv`,
        ['Category', 'Total Tasks', 'Completed Tasks'],
        (report.byCategory || []).map((c) => [c.category, c.total, c.completed])
      );
    } else if (tab === 'trading') {
      downloadCsv(
        `tradeflow-trading-${period}.csv`,
        ['Date', 'Symbol', 'Direction', 'Qty', 'Gross PnL', 'Charges', 'Net PnL'],
        (report.trades || []).map((t) => [
          t.dateKey,
          t.symbol,
          t.direction,
          t.quantity,
          t.grossPnl,
          t.totalCharges,
          t.netPnl,
        ])
      );
    } else if (tab === 'strategies') {
      downloadCsv(
        'tradeflow-strategy-report.csv',
        ['Strategy', 'Trades', 'Wins', 'Losses', 'Win Rate %', 'Net PnL'],
        (report.strategies || []).map((s) => [
          s.name,
          s.totalTrades,
          s.winningTrades,
          s.losingTrades,
          s.winRate,
          s.netPnl,
        ])
      );
    } else {
      downloadCsv(
        'tradeflow-mistake-report.csv',
        ['Category', 'Occurrences', 'Financial Impact'],
        (report.byCategory || []).map((m) => [m.category, m.count, m.financialImpact])
      );
    }
    toast.success('Report exported to CSV.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Reports</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Generate daily, weekly, and monthly reports with one-click CSV export.
          </p>
        </div>
        <div className="flex gap-2">
          {(tab === 'productivity' || tab === 'trading') && (
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#111827]"
            >
              <option value="daily">Daily</option>
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
          )}
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
        {[
          { key: 'productivity', label: 'Productivity Report' },
          { key: 'trading', label: 'Trading Performance' },
          { key: 'strategies', label: 'Strategy Report' },
          { key: 'mistakes', label: 'Mistake Report' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              tab === t.key
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : tab === 'productivity' && report?.summary ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <StatCard label="Created in Period" value={report.summary.createdInPeriod} />
            <StatCard label="Completed in Period" value={report.summary.completedInPeriod} trend="positive" />
            <StatCard label="Pending Tasks" value={report.summary.pendingTasks} />
            <StatCard label="Habit Check-ins" value={report.summary.habitCheckinsInPeriod} />
          </div>
          <Card>
            <h3 className="mb-3 text-sm font-semibold">Category Breakdown</h3>
            <div className="space-y-2 text-xs">
              {(report.byCategory || []).map((c) => (
                <div
                  key={c.category}
                  className="flex justify-between rounded-lg border border-slate-100 p-2.5 dark:border-slate-800"
                >
                  <span className="font-semibold">{c.category}</span>
                  <span>
                    {c.completed} / {c.total} completed
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : tab === 'trading' && report?.metrics ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Closed Trades" value={report.metrics.totalTrades} />
          <StatCard label="Win Rate" value={`${report.metrics.winRate}%`} />
          <StatCard
            label="Net P&L"
            value={formatSignedCurrency(report.metrics.netPnl)}
            trend={report.metrics.netPnl >= 0 ? 'positive' : 'negative'}
          />
          <StatCard label="Total Charges" value={formatCurrency(report.metrics.totalCharges)} />
        </div>
      ) : tab === 'strategies' ? (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <th className="pb-2">Strategy</th>
                  <th className="pb-2 text-right">Trades</th>
                  <th className="pb-2 text-right">Win Rate</th>
                  <th className="pb-2 text-right">Net P&L</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(report?.strategies || []).map((s) => (
                  <tr key={s._id}>
                    <td className="py-2.5 font-semibold">{s.name}</td>
                    <td className="py-2.5 text-right font-mono">{s.totalTrades}</td>
                    <td className="py-2.5 text-right font-mono">{s.winRate}%</td>
                    <td
                      className={`py-2.5 text-right font-mono font-semibold ${
                        s.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {formatSignedCurrency(s.netPnl)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <Card>
          <h3 className="mb-3 text-sm font-semibold">
            Recurring Mistakes ({report?.totalMistakes ?? 0} total)
          </h3>
          <div className="space-y-2 text-xs">
            {(report?.byCategory || []).map((m) => (
              <div
                key={m.category}
                className="flex justify-between rounded-lg border border-slate-100 p-2.5 dark:border-slate-800"
              >
                <span className="font-semibold">{m.category}</span>
                <span className="font-mono">
                  {m.count}x • Impact: {formatCurrency(m.financialImpact)}
                </span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
