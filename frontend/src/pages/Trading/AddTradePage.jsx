import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Upload, Save, ArrowLeft, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getAttachmentUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { Card } from '../../components/ui/Card';
import { formatSignedCurrency, getLocalDateKey } from '../../utils/formatters';

export default function AddTradePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isEditing = Boolean(id);

  const [strategies, setStrategies] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [existingAttachments, setExistingAttachments] = useState([]);
  const [pendingFiles, setPendingFiles] = useState({ entry: null, exit: null, chart: null });

  const [form, setForm] = useState({
    tradingDate: getLocalDateKey(new Date(), user?.preferences?.timezone || 'Asia/Kolkata'),
    entryTime: '09:30',
    exitTime: '15:15',
    instrumentName: '',
    symbol: '',
    exchange: user?.tradingPreferences?.defaultExchange || 'NSE',
    segment: user?.tradingPreferences?.defaultSegment || 'Equity',
    tradeType: user?.tradingPreferences?.defaultTradeType || 'Intraday',
    direction: 'Long',
    status: 'Closed',
    entryPrice: '',
    exitPrice: '',
    quantity: '',
    stopLoss: '',
    targetPrice: '',
    brokerage: user?.tradingPreferences?.defaultBrokerage ?? 20,
    exchangeCharges: user?.tradingPreferences?.defaultExchangeCharges ?? 0,
    taxes: user?.tradingPreferences?.defaultTaxes ?? 0,
    otherCharges: 0,
    strategy: '',
    entryReason: '',
    exitReason: '',
    marketConditions: '',
    emotionalState: 'Calm & Focused',
    confidenceLevel: 3,
    riskManagementNotes: '',
    followedRules: true,
    followedStopLoss: true,
    exitedAsPlanned: true,
    whatWentRight: '',
    whatWentWrong: '',
    lessonsLearned: '',
    additionalNotes: '',
  });

  useEffect(() => {
    const loadMeta = async () => {
      try {
        const stratRes = await api.get('/strategies');
        setStrategies(stratRes.data.strategies || []);

        if (isEditing) {
          const tradeRes = await api.get(`/trades/${id}`);
          const t = tradeRes.data.trade;
          setExistingAttachments(tradeRes.data.attachments || []);
          setForm({
            tradingDate: t.dateKey || t.tradingDate?.slice(0, 10),
            entryTime: t.entryTime || '',
            exitTime: t.exitTime || '',
            instrumentName: t.instrumentName || '',
            symbol: t.symbol || '',
            exchange: t.exchange || 'NSE',
            segment: t.segment || 'Equity',
            tradeType: t.tradeType || 'Intraday',
            direction: t.direction || 'Long',
            status: t.status || 'Closed',
            entryPrice: t.entryPrice ?? '',
            exitPrice: t.exitPrice ?? '',
            quantity: t.quantity ?? '',
            stopLoss: t.stopLoss ?? '',
            targetPrice: t.targetPrice ?? '',
            brokerage: t.brokerage ?? 0,
            exchangeCharges: t.exchangeCharges ?? 0,
            taxes: t.taxes ?? 0,
            otherCharges: t.otherCharges ?? 0,
            strategy: t.strategy?._id || t.strategy || '',
            entryReason: t.entryReason || '',
            exitReason: t.exitReason || '',
            marketConditions: t.marketConditions || '',
            emotionalState: t.emotionalState || '',
            confidenceLevel: t.confidenceLevel ?? 3,
            riskManagementNotes: t.riskManagementNotes || '',
            followedRules: Boolean(t.followedRules),
            followedStopLoss: Boolean(t.followedStopLoss),
            exitedAsPlanned: Boolean(t.exitedAsPlanned),
            whatWentRight: t.whatWentRight || '',
            whatWentWrong: t.whatWentWrong || '',
            lessonsLearned: t.lessonsLearned || '',
            additionalNotes: t.additionalNotes || '',
          });
        }
      } catch {
        toast.error('Failed to load trade form data.');
      }
    };
    loadMeta();
  }, [id, isEditing]);

  // Live preview calculation
  const preview = (() => {
    const entry = Number(form.entryPrice) || 0;
    const exit = Number(form.exitPrice) || 0;
    const qty = Number(form.quantity) || 0;
    const charges =
      (Number(form.brokerage) || 0) +
      (Number(form.exchangeCharges) || 0) +
      (Number(form.taxes) || 0) +
      (Number(form.otherCharges) || 0);

    if (form.status === 'Open' || !entry || !qty || form.exitPrice === '') {
      return { grossPnl: 0, charges, netPnl: 0 };
    }
    const diff = form.direction === 'Long' ? exit - entry : entry - exit;
    const grossPnl = Math.round(diff * qty * 100) / 100;
    const netPnl = Math.round((grossPnl - charges) * 100) / 100;
    return { grossPnl, charges, netPnl };
  })();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        dateKey: form.tradingDate,
        tradingDate: new Date(`${form.tradingDate}T09:15:00.000Z`).toISOString(),
        entryPrice: Number(form.entryPrice),
        exitPrice: form.status === 'Closed' && form.exitPrice !== '' ? Number(form.exitPrice) : null,
        quantity: Number(form.quantity),
        stopLoss: form.stopLoss !== '' ? Number(form.stopLoss) : null,
        targetPrice: form.targetPrice !== '' ? Number(form.targetPrice) : null,
        brokerage: Number(form.brokerage) || 0,
        exchangeCharges: Number(form.exchangeCharges) || 0,
        taxes: Number(form.taxes) || 0,
        otherCharges: Number(form.otherCharges) || 0,
        confidenceLevel: Number(form.confidenceLevel) || 3,
        strategy: form.strategy || null,
      };

      let savedTradeId = id;
      if (isEditing) {
        await api.put(`/trades/${id}`, payload);
        toast.success('Trade updated successfully.');
      } else {
        const res = await api.post('/trades', payload);
        savedTradeId = res.data.trade._id;
        toast.success('Trade recorded successfully.');
      }

      // Upload any pending screenshots
      for (const [type, file] of Object.entries(pendingFiles)) {
        if (!file) continue;
        const fd = new FormData();
        fd.append('file', file);
        fd.append('attachmentType', type);
        await api.post(`/uploads/trade/${savedTradeId}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
      }

      navigate('/trading/history');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save trade.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAttachment = async (attId) => {
    try {
      await api.delete(`/uploads/${attId}`);
      setExistingAttachments((prev) => prev.filter((a) => a._id !== attId));
      toast.success('Screenshot removed.');
    } catch {
      toast.error('Failed to delete screenshot.');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-blue-500 dark:border-slate-700 dark:bg-[#0B0F17] dark:text-white';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="rounded-lg border border-slate-300 p-2 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              {isEditing ? 'Edit Trade' : 'Add New Trade'}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Log trade execution, expenses, psychology, and chart screenshots.
            </p>
          </div>
        </div>
      </div>

      {/* Live P&L Preview Banner */}
      <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#111827]">
        <div>
          <p className="text-xs text-slate-500">Estimated Gross P&L</p>
          <p
            className={`mt-1 font-mono text-lg font-bold ${
              preview.grossPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {formatSignedCurrency(preview.grossPnl)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Total Charges</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-700 dark:text-slate-200">
            {formatSignedCurrency(-preview.charges)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500">Estimated Net P&L</p>
          <p
            className={`mt-1 font-mono text-lg font-bold ${
              preview.netPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
            }`}
          >
            {form.status === 'Open' ? 'OPEN POSITION' : formatSignedCurrency(preview.netPnl)}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Trade Information */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
            1. Trade Information
          </h3>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Trading Date *</label>
              <input
                type="date"
                required
                value={form.tradingDate}
                onChange={(e) => setForm({ ...form, tradingDate: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Entry Time</label>
              <input
                type="time"
                value={form.entryTime}
                onChange={(e) => setForm({ ...form, entryTime: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Exit Time</label>
              <input
                type="time"
                value={form.exitTime}
                onChange={(e) => setForm({ ...form, exitTime: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={inputCls}
              >
                <option value="Closed">Closed</option>
                <option value="Open">Open</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Trading Symbol *</label>
              <input
                type="text"
                required
                placeholder="e.g., RELIANCE, NIFTY, BTCUSDT"
                value={form.symbol}
                onChange={(e) => setForm({ ...form, symbol: e.target.value.toUpperCase() })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Instrument Name *</label>
              <input
                type="text"
                required
                placeholder="e.g., Reliance Industries Ltd"
                value={form.instrumentName}
                onChange={(e) => setForm({ ...form, instrumentName: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Exchange</label>
              <select
                value={form.exchange}
                onChange={(e) => setForm({ ...form, exchange: e.target.value })}
                className={inputCls}
              >
                <option value="NSE">NSE (India)</option>
                <option value="BSE">BSE (India)</option>
                <option value="Binance">Binance (Crypto)</option>
                <option value="Bybit">Bybit (Crypto)</option>
                <option value="Coinbase">Coinbase (Crypto)</option>
                <option value="CoinDCX">CoinDCX (Crypto)</option>
                <option value="WazirX">WazirX (Crypto)</option>
                <option value="Delta Exchange">Delta Exchange (Crypto)</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Segment</label>
              <select
                value={form.segment}
                onChange={(e) => setForm({ ...form, segment: e.target.value })}
                className={inputCls}
              >
                <option value="Equity">Equity</option>
                <option value="F&O">F&O</option>
                <option value="Crypto Spot">Crypto Spot</option>
                <option value="Crypto Futures">Crypto Futures</option>
                <option value="Crypto Options">Crypto Options</option>
                <option value="Commodity">Commodity</option>
                <option value="Currency">Currency</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Trade Type</label>
              <select
                value={form.tradeType}
                onChange={(e) => setForm({ ...form, tradeType: e.target.value })}
                className={inputCls}
              >
                <option value="Intraday">Intraday</option>
                <option value="Delivery">Delivery</option>
                <option value="Swing">Swing</option>
                <option value="Positional">Positional</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Direction *</label>
              <select
                value={form.direction}
                onChange={(e) => setForm({ ...form, direction: e.target.value })}
                className={inputCls}
              >
                <option value="Long">Long (Buy)</option>
                <option value="Short">Short (Sell)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="mb-1 block text-xs font-medium">Trading Strategy</label>
              <select
                value={form.strategy}
                onChange={(e) => setForm({ ...form, strategy: e.target.value })}
                className={inputCls}
              >
                <option value="">No strategy selected</option>
                {strategies.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* Price & Expenses */}
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
              2. Price & Position Size
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Entry Price (₹) *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={form.entryPrice}
                  onChange={(e) => setForm({ ...form, entryPrice: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">
                  Exit Price (₹) {form.status === 'Closed' && '*'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  required={form.status === 'Closed'}
                  disabled={form.status === 'Open'}
                  value={form.exitPrice}
                  onChange={(e) => setForm({ ...form, exitPrice: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Quantity *</label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  required
                  placeholder="e.g., 10 or 0.05"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Stop Loss (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.stopLoss}
                  onChange={(e) => setForm({ ...form, stopLoss: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Target Price (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={form.targetPrice}
                  onChange={(e) => setForm({ ...form, targetPrice: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          </Card>

          <Card>
            <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
              3. Expenses & Charges (₹)
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium">Brokerage</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.brokerage}
                  onChange={(e) => setForm({ ...form, brokerage: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Exchange Charges</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.exchangeCharges}
                  onChange={(e) => setForm({ ...form, exchangeCharges: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Taxes (STT, GST, Stamp)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.taxes}
                  onChange={(e) => setForm({ ...form, taxes: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Other Charges</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.otherCharges}
                  onChange={(e) => setForm({ ...form, otherCharges: e.target.value })}
                  className={inputCls}
                />
              </div>
            </div>
          </Card>
        </div>

        {/* Analysis & Review */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
            4. Trading Analysis & Post-Trade Review
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium">Entry Reason</label>
              <textarea
                rows={2}
                value={form.entryReason}
                onChange={(e) => setForm({ ...form, entryReason: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Exit Reason</label>
              <textarea
                rows={2}
                value={form.exitReason}
                onChange={(e) => setForm({ ...form, exitReason: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Market Conditions</label>
              <input
                type="text"
                placeholder="e.g., Trending bullish, Range-bound"
                value={form.marketConditions}
                onChange={(e) => setForm({ ...form, marketConditions: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-medium">Emotional State</label>
                <input
                  type="text"
                  value={form.emotionalState}
                  onChange={(e) => setForm({ ...form, emotionalState: e.target.value })}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium">Confidence (1-5)</label>
                <select
                  value={form.confidenceLevel}
                  onChange={(e) => setForm({ ...form, confidenceLevel: Number(e.target.value) })}
                  className={inputCls}
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-6 border-y border-slate-200 py-3 dark:border-slate-800">
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.followedRules}
                onChange={(e) => setForm({ ...form, followedRules: e.target.checked })}
              />
              Followed trading rules
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.followedStopLoss}
                onChange={(e) => setForm({ ...form, followedStopLoss: e.target.checked })}
              />
              Followed stop loss
            </label>
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={form.exitedAsPlanned}
                onChange={(e) => setForm({ ...form, exitedAsPlanned: e.target.checked })}
              />
              Exited according to plan
            </label>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium">What Went Right</label>
              <textarea
                rows={2}
                value={form.whatWentRight}
                onChange={(e) => setForm({ ...form, whatWentRight: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">What Went Wrong</label>
              <textarea
                rows={2}
                value={form.whatWentWrong}
                onChange={(e) => setForm({ ...form, whatWentWrong: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Lessons Learned</label>
              <textarea
                rows={2}
                value={form.lessonsLearned}
                onChange={(e) => setForm({ ...form, lessonsLearned: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>
        </Card>

        {/* Screenshots */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-500">
            5. Trade Screenshots (Stored in MongoDB GridFS)
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            {['entry', 'exit', 'chart'].map((type) => (
              <div key={type} className="rounded-lg border border-dashed border-slate-300 p-3 dark:border-slate-700">
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold capitalize">
                  <Upload className="h-3.5 w-3.5" /> {type} Screenshot
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setPendingFiles((prev) => ({ ...prev, [type]: e.target.files?.[0] || null }))
                  }
                  className="w-full text-xs text-slate-500"
                />
              </div>
            ))}
          </div>

          {existingAttachments.length > 0 && (
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {existingAttachments.map((att) => (
                <div
                  key={att._id}
                  className="relative overflow-hidden rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  <img
                    src={getAttachmentUrl(att._id)}
                    alt={att.originalName}
                    className="h-36 w-full object-cover"
                  />
                  <div className="flex items-center justify-between p-2 text-xs">
                    <span className="truncate capitalize">{att.attachmentType}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAttachment(att._id)}
                      className="text-rose-500 hover:underline"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/trading/history')}
            className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold dark:border-slate-700"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {submitting ? 'Saving...' : isEditing ? 'Update Trade' : 'Save Trade'}
          </button>
        </div>
      </form>
    </div>
  );
}
