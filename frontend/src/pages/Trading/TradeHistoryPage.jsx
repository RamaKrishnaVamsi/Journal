import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Download, Eye, Edit3, Trash2, Plus, History } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getAttachmentUrl } from '../../services/api';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { LoadingSkeleton } from '../../components/ui/LoadingSkeleton';
import { formatCurrency, formatSignedCurrency, downloadCsv } from '../../utils/formatters';

export default function TradeHistoryPage() {
  const navigate = useNavigate();
  const [trades, setTrades] = useState([]);
  const [strategies, setStrategies] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filters, setFilters] = useState({
    search: '',
    startDate: '',
    endDate: '',
    strategy: 'all',
    direction: 'all',
    pnl: 'all',
    sortBy: 'tradingDate',
    sortOrder: 'desc',
  });

  const [detailModalOpen, setDetailModalOpen] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const fetchTrades = useCallback(async () => {
    setLoading(true);
    try {
      const [tradesRes, stratRes] = await Promise.all([
        api.get('/trades', {
          params: {
            search: filters.search || undefined,
            startDate: filters.startDate || undefined,
            endDate: filters.endDate || undefined,
            strategy: filters.strategy !== 'all' ? filters.strategy : undefined,
            direction: filters.direction !== 'all' ? filters.direction : undefined,
            pnl: filters.pnl !== 'all' ? filters.pnl : undefined,
            sortBy: filters.sortBy,
            sortOrder: filters.sortOrder,
            limit: 200,
          },
        }),
        api.get('/strategies'),
      ]);
      setTrades(tradesRes.data.trades || []);
      setStrategies(stratRes.data.strategies || []);
    } catch {
      toast.error('Failed to load trade history.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  const handleViewDetails = async (tradeId) => {
    try {
      const { data } = await api.get(`/trades/${tradeId}`);
      setDetailData(data);
      setDetailModalOpen(true);
    } catch {
      toast.error('Failed to load trade details.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this trade and its screenshots?')) return;
    try {
      await api.delete(`/trades/${id}`);
      toast.success('Trade deleted.');
      fetchTrades();
    } catch {
      toast.error('Failed to delete trade.');
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Date',
      'Symbol',
      'Direction',
      'Entry Price',
      'Exit Price',
      'Quantity',
      'Gross P&L',
      'Charges',
      'Net P&L',
      'Strategy',
      'Status',
    ];
    const rows = trades.map((t) => [
      t.dateKey,
      t.symbol,
      t.direction,
      t.entryPrice,
      t.exitPrice ?? '',
      t.quantity,
      t.grossPnl,
      t.totalCharges,
      t.netPnl,
      t.strategy?.name || '',
      t.status,
    ]);
    downloadCsv('tradeflow-trade-history.csv', headers, rows);
    toast.success('CSV exported.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Trade History</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Search, filter, inspect, and export all recorded trades.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={trades.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
          >
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => navigate('/trading/new')}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" /> Add Trade
          </button>
        </div>
      </div>

      {/* Filters */}
      <Card padding="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="Search symbol or instrument..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
            />
          </div>
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
            title="Start date"
          />
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
            title="End date"
          />
          <select
            value={filters.strategy}
            onChange={(e) => setFilters({ ...filters, strategy: e.target.value })}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
          >
            <option value="all">All Strategies</option>
            {strategies.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select
              value={filters.direction}
              onChange={(e) => setFilters({ ...filters, direction: e.target.value })}
              className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
            >
              <option value="all">Side</option>
              <option value="Long">Long</option>
              <option value="Short">Short</option>
            </select>
            <select
              value={filters.pnl}
              onChange={(e) => setFilters({ ...filters, pnl: e.target.value })}
              className="w-1/2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
            >
              <option value="all">P&L</option>
              <option value="profit">Profit</option>
              <option value="loss">Loss</option>
            </select>
          </div>
        </div>
        <div className="mt-3 flex items-center justify-end gap-2 text-xs">
          <span className="text-slate-500">Sort by:</span>
          <select
            value={`${filters.sortBy}:${filters.sortOrder}`}
            onChange={(e) => {
              const [sortBy, sortOrder] = e.target.value.split(':');
              setFilters({ ...filters, sortBy, sortOrder });
            }}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-[#0B0F17]"
          >
            <option value="tradingDate:desc">Date (Newest)</option>
            <option value="tradingDate:asc">Date (Oldest)</option>
            <option value="netPnl:desc">Net P&L (Highest)</option>
            <option value="netPnl:asc">Net P&L (Lowest)</option>
          </select>
        </div>
      </Card>

      {loading ? (
        <LoadingSkeleton rows={5} />
      ) : trades.length === 0 ? (
        <EmptyState
          icon={History}
          title="No trades match your filters"
          description="Record a trade or clear filters to view your trading history."
        />
      ) : (
        <Card padding="p-0" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-[#0B0F17]">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Symbol</th>
                  <th className="px-4 py-3 font-medium">Direction</th>
                  <th className="px-4 py-3 text-right font-medium">Entry</th>
                  <th className="px-4 py-3 text-right font-medium">Exit</th>
                  <th className="px-4 py-3 text-right font-medium">Qty</th>
                  <th className="px-4 py-3 text-right font-medium">Gross P&L</th>
                  <th className="px-4 py-3 text-right font-medium">Charges</th>
                  <th className="px-4 py-3 text-right font-medium">Net P&L</th>
                  <th className="px-4 py-3 font-medium">Strategy</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {trades.map((t) => (
                  <tr key={t._id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-3 whitespace-nowrap text-slate-500">{t.dateKey}</td>
                    <td className="px-4 py-3 font-semibold">{t.symbol}</td>
                    <td className="px-4 py-3">
                      <Badge variant={t.direction === 'Long' ? 'info' : 'warning'}>{t.direction}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{formatCurrency(t.entryPrice)}</td>
                    <td className="px-4 py-3 text-right font-mono">
                      {t.exitPrice != null ? formatCurrency(t.exitPrice) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{t.quantity}</td>
                    <td
                      className={`px-4 py-3 text-right font-mono ${
                        t.status === 'Open'
                          ? 'text-slate-400'
                          : t.grossPnl >= 0
                          ? 'text-emerald-500'
                          : 'text-rose-500'
                      }`}
                    >
                      {t.status === 'Open' ? '—' : formatSignedCurrency(t.grossPnl)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-500">
                      {formatCurrency(t.totalCharges)}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-mono font-semibold ${
                        t.status === 'Open'
                          ? 'text-blue-500'
                          : t.netPnl >= 0
                          ? 'text-emerald-500'
                          : 'text-rose-500'
                      }`}
                    >
                      {t.status === 'Open' ? 'OPEN' : formatSignedCurrency(t.netPnl)}
                    </td>
                    <td className="px-4 py-3">{t.strategy?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <Badge variant={t.status === 'Closed' ? 'success' : 'info'}>{t.status}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleViewDetails(t._id)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
                        title="View details"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/trading/edit/${t._id}`)}
                        className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-800"
                        title="Edit trade"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(t._id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-500/10 hover:text-rose-500"
                        title="Delete trade"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Trade Details Modal */}
      <Modal
        open={detailModalOpen}
        onClose={() => setDetailModalOpen(false)}
        title={detailData?.trade ? `${detailData.trade.symbol} — ${detailData.trade.dateKey}` : 'Trade Details'}
        maxWidth="max-w-2xl"
      >
        {detailData?.trade && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 dark:bg-[#0B0F17] sm:grid-cols-4">
              <div>
                <p className="text-slate-500">Direction</p>
                <p className="font-semibold">{detailData.trade.direction}</p>
              </div>
              <div>
                <p className="text-slate-500">Entry / Exit</p>
                <p className="font-mono font-semibold">
                  {detailData.trade.entryPrice} → {detailData.trade.exitPrice ?? 'OPEN'}
                </p>
              </div>
              <div>
                <p className="text-slate-500">Quantity</p>
                <p className="font-mono font-semibold">{detailData.trade.quantity}</p>
              </div>
              <div>
                <p className="text-slate-500">Net P&L</p>
                <p
                  className={`font-mono font-bold ${
                    detailData.trade.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {formatSignedCurrency(detailData.trade.netPnl)}
                </p>
              </div>
            </div>

            {detailData.trade.entryReason && (
              <div>
                <p className="font-semibold text-slate-500">Entry Reason</p>
                <p className="mt-0.5">{detailData.trade.entryReason}</p>
              </div>
            )}
            {detailData.trade.exitReason && (
              <div>
                <p className="font-semibold text-slate-500">Exit Reason</p>
                <p className="mt-0.5">{detailData.trade.exitReason}</p>
              </div>
            )}
            {detailData.trade.lessonsLearned && (
              <div>
                <p className="font-semibold text-slate-500">Lessons Learned</p>
                <p className="mt-0.5">{detailData.trade.lessonsLearned}</p>
              </div>
            )}

            {detailData.attachments?.length > 0 && (
              <div>
                <p className="mb-2 font-semibold text-slate-500">Attached Screenshots</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {detailData.attachments.map((att) => (
                    <a
                      key={att._id}
                      href={getAttachmentUrl(att._id)}
                      target="_blank"
                      rel="noreferrer"
                      className="overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800"
                    >
                      <img
                        src={getAttachmentUrl(att._id)}
                        alt={att.originalName}
                        className="h-44 w-full object-cover"
                      />
                      <p className="p-2 text-[11px] capitalize text-slate-500">{att.attachmentType}</p>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
