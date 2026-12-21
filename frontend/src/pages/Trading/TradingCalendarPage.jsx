import { useEffect, useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Badge } from '../../components/ui/Badge';
import { formatSignedCurrency } from '../../utils/formatters';

export default function TradingCalendarPage() {
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [trades, setTrades] = useState([]);
  const [selectedDayKey, setSelectedDayKey] = useState(null);

  useEffect(() => {
    const loadMonth = async () => {
      try {
        const y = currentMonth.getFullYear();
        const m = currentMonth.getMonth();
        const startDate = `${y}-${String(m + 1).padStart(2, '0')}-01`;
        const lastDay = new Date(y, m + 1, 0).getDate();
        const endDate = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;

        const { data } = await api.get('/trades', {
          params: { startDate, endDate, limit: 200 },
        });
        setTrades(data.trades || []);
      } catch {
        toast.error('Failed to load trading calendar.');
      }
    };
    loadMonth();
  }, [currentMonth]);

  const dailySummary = useMemo(() => {
    const map = new Map();
    for (const t of trades) {
      const k = t.dateKey;
      if (!map.has(k)) {
        map.set(k, { netPnl: 0, total: 0, wins: 0, losses: 0, trades: [] });
      }
      const entry = map.get(k);
      entry.trades.push(t);
      if (t.status === 'Closed') {
        entry.total += 1;
        entry.netPnl = Math.round((entry.netPnl + (t.netPnl || 0)) * 100) / 100;
        if (t.netPnl > 0) entry.wins += 1;
        else if (t.netPnl < 0) entry.losses += 1;
      }
    }
    return map;
  }, [trades]);

  const monthlyNetPnl = useMemo(() => {
    let sum = 0;
    for (const d of dailySummary.values()) sum += d.netPnl;
    return Math.round(sum * 100) / 100;
  }, [dailySummary]);

  const y = currentMonth.getFullYear();
  const m = currentMonth.getMonth();
  const firstWeekday = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${y}-${String(m + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    cells.push({ day, key, data: dailySummary.get(key) });
  }

  const selectedDayTrades = selectedDayKey ? dailySummary.get(selectedDayKey)?.trades || [] : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Trading Calendar</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Daily P&L heatmap. Click any day to inspect trades recorded on that date.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs dark:border-slate-800 dark:bg-[#111827]">
            <span className="text-slate-500">Monthly Net P&L: </span>
            <span
              className={`font-mono font-bold ${
                monthlyNetPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
              }`}
            >
              {formatSignedCurrency(monthlyNetPnl)}
            </span>
          </div>

          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 dark:border-slate-800 dark:bg-[#111827]">
            <button
              type="button"
              onClick={() => setCurrentMonth(new Date(y, m - 1, 1))}
              className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] text-center text-xs font-semibold">
              {currentMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => setCurrentMonth(new Date(y, m + 1, 1))}
              className="rounded p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <Card padding="p-4">
        <div className="grid grid-cols-7 gap-2 pb-2 text-center text-xs font-semibold text-slate-500">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-2">
          {cells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="min-h-[92px] rounded-lg bg-slate-50/40 dark:bg-[#0B0F17]/40" />;
            }

            const d = cell.data;
            const hasClosed = d && d.total > 0;
            const bgClass = !hasClosed
              ? 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0B0F17]'
              : d.netPnl > 0
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : d.netPnl < 0
              ? 'border-rose-500/40 bg-rose-500/10'
              : 'border-slate-300 bg-slate-100 dark:border-slate-700 dark:bg-slate-800/40';

            return (
              <button
                key={cell.key}
                type="button"
                onClick={() => setSelectedDayKey(cell.key)}
                className={`flex min-h-[92px] flex-col justify-between rounded-lg border p-2 text-left transition hover:ring-2 hover:ring-blue-500 ${bgClass}`}
              >
                <span className="text-xs font-semibold text-slate-500">{cell.day}</span>
                {hasClosed ? (
                  <div>
                    <p
                      className={`font-mono text-xs font-bold ${
                        d.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {formatSignedCurrency(d.netPnl)}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-500">
                      {d.total}T ({d.wins}W/{d.losses}L)
                    </p>
                  </div>
                ) : d?.trades?.length > 0 ? (
                  <span className="text-[10px] text-blue-500">{d.trades.length} open</span>
                ) : null}
              </button>
            );
          })}
        </div>
      </Card>

      <Modal
        open={Boolean(selectedDayKey)}
        onClose={() => setSelectedDayKey(null)}
        title={`Trades on ${selectedDayKey}`}
        maxWidth="max-w-xl"
      >
        {selectedDayTrades.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">No trades recorded on this date.</p>
        ) : (
          <div className="space-y-2">
            {selectedDayTrades.map((t) => (
              <div
                key={t._id}
                className="flex items-center justify-between rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800"
              >
                <div>
                  <p className="font-semibold">
                    {t.symbol} <Badge variant={t.direction === 'Long' ? 'info' : 'warning'}>{t.direction}</Badge>
                  </p>
                  <p className="mt-0.5 text-slate-500">
                    Qty {t.quantity} • Entry ₹{t.entryPrice} → Exit {t.exitPrice ?? 'OPEN'}
                  </p>
                </div>
                <span
                  className={`font-mono font-bold ${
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
        )}
      </Modal>
    </div>
  );
}
