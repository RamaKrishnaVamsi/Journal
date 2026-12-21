import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Save, Download, Trash2, Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useNotifications } from '../../context/NotificationContext';
import { Card } from '../../components/ui/Card';
import { downloadCsv } from '../../utils/formatters';

export default function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const { browserPermission, requestBrowserPermission } = useNotifications();
  const navigate = useNavigate();

  const [profile, setProfile] = useState({ name: user?.name || '', email: user?.email || '' });
  const [passwords, setPasswords] = useState({ currentPassword: '', newPassword: '' });
  const [prefs, setPrefs] = useState({
    theme: user?.preferences?.theme || theme,
    currency: user?.preferences?.currency || 'INR',
    timezone: user?.preferences?.timezone || 'Asia/Kolkata',
    dateFormat: user?.preferences?.dateFormat || 'DD/MM/YYYY',
    browserNotifications: Boolean(user?.preferences?.notifications?.browserNotifications),
  });
  const [tradingPrefs, setTradingPrefs] = useState({
    defaultExchange: user?.tradingPreferences?.defaultExchange || 'NSE',
    defaultSegment: user?.tradingPreferences?.defaultSegment || 'Equity',
    defaultTradeType: user?.tradingPreferences?.defaultTradeType || 'Intraday',
    defaultBrokerage: user?.tradingPreferences?.defaultBrokerage ?? 20,
  });
  const [accounts, setAccounts] = useState([]);

  useEffect(() => {
    api
      .get('/users/trading-accounts')
      .then((res) => setAccounts(res.data.accounts || []))
      .catch(() => {});
  }, []);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/users/profile', profile);
      setUser(data.user);
      toast.success('Profile updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    try {
      await api.put('/users/password', passwords);
      setPasswords({ currentPassword: '', newPassword: '' });
      toast.success('Password updated.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update password.');
    }
  };

  const handleSavePreferences = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.put('/users/preferences', {
        preferences: {
          theme: prefs.theme,
          currency: prefs.currency,
          timezone: prefs.timezone,
          dateFormat: prefs.dateFormat,
          notifications: {
            ...user?.preferences?.notifications,
            browserNotifications: prefs.browserNotifications,
          },
        },
        tradingPreferences: {
          ...tradingPrefs,
          defaultBrokerage: Number(tradingPrefs.defaultBrokerage) || 0,
        },
      });
      setUser(data.user);
      setTheme(prefs.theme);
      toast.success('Preferences saved.');
    } catch {
      toast.error('Failed to save preferences.');
    }
  };

  const handleBackupDownload = async () => {
    try {
      const { data } = await api.get('/users/backup');
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tradeflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Full JSON backup downloaded.');
    } catch {
      toast.error('Backup failed.');
    }
  };

  const handleExportTasks = async () => {
    const { data } = await api.get('/tasks', { params: { limit: 200 } });
    downloadCsv(
      'tradeflow-tasks.csv',
      ['Title', 'Category', 'Priority', 'Status', 'Due Date'],
      (data.tasks || []).map((t) => [t.title, t.category, t.priority, t.status, t.dueDate || ''])
    );
    toast.success('Tasks exported.');
  };

  const handleExportNotes = async () => {
    const { data } = await api.get('/notes');
    downloadCsv(
      'tradeflow-notes.csv',
      ['Title', 'Category', 'Pinned', 'Content'],
      (data.notes || []).map((n) => [n.title, n.category, n.isPinned, n.content])
    );
    toast.success('Notes exported.');
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm('Permanently delete your account and ALL tasks, trades, notes, and habits?')) {
      return;
    }
    try {
      await api.delete('/users/account');
      await logout();
      toast.success('Account deleted.');
      navigate('/register');
    } catch {
      toast.error('Failed to delete account.');
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-[#0B0F17]';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, theme, Indian market defaults, notifications, and data exports.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold">Profile Information</h3>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Full Name</label>
              <input
                type="text"
                required
                value={profile.name}
                onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Email</label>
              <input
                type="email"
                required
                value={profile.email}
                onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Save className="h-3.5 w-3.5" /> Save Profile
            </button>
          </form>
        </Card>

        {/* Password */}
        <Card>
          <h3 className="mb-4 text-sm font-semibold">Change Password</h3>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Current Password</label>
              <input
                type="password"
                required
                value={passwords.currentPassword}
                onChange={(e) => setPasswords({ ...passwords, currentPassword: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={passwords.newPassword}
                onChange={(e) => setPasswords({ ...passwords, newPassword: e.target.value })}
                className={inputCls}
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Update Password
            </button>
          </form>
        </Card>
      </div>

      {/* Preferences & Trading Defaults */}
      <Card>
        <h3 className="mb-4 text-sm font-semibold">Application & Trading Preferences</h3>
        <form onSubmit={handleSavePreferences} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-medium">Theme</label>
              <select
                value={prefs.theme}
                onChange={(e) => setPrefs({ ...prefs, theme: e.target.value })}
                className={inputCls}
              >
                <option value="dark">Dark (Default)</option>
                <option value="light">Light</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Currency</label>
              <select
                value={prefs.currency}
                onChange={(e) => setPrefs({ ...prefs, currency: e.target.value })}
                className={inputCls}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Timezone</label>
              <input
                type="text"
                value={prefs.timezone}
                onChange={(e) => setPrefs({ ...prefs, timezone: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium">Default Exchange</label>
              <select
                value={tradingPrefs.defaultExchange}
                onChange={(e) => setTradingPrefs({ ...tradingPrefs, defaultExchange: e.target.value })}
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
              <label className="mb-1 block text-xs font-medium">Default Segment</label>
              <select
                value={tradingPrefs.defaultSegment}
                onChange={(e) => setTradingPrefs({ ...tradingPrefs, defaultSegment: e.target.value })}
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
              <label className="mb-1 block text-xs font-medium">Default Brokerage (₹)</label>
              <input
                type="number"
                min={0}
                value={tradingPrefs.defaultBrokerage}
                onChange={(e) => setTradingPrefs({ ...tradingPrefs, defaultBrokerage: e.target.value })}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-medium">
                <input
                  type="checkbox"
                  checked={prefs.browserNotifications}
                  onChange={(e) => setPrefs({ ...prefs, browserNotifications: e.target.checked })}
                />
                Enable browser reminder notifications (requires tab open)
              </label>
              {browserPermission !== 'granted' && (
                <button
                  type="button"
                  onClick={async () => {
                    const res = await requestBrowserPermission();
                    toast(res === 'granted' ? 'Browser notifications allowed!' : `Permission: ${res}`);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs dark:border-slate-700"
                >
                  <Bell className="h-3 w-3" /> Grant Permission
                </button>
              )}
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Save className="h-3.5 w-3.5" /> Save Preferences
            </button>
          </div>
        </form>
      </Card>

      {/* Trading Accounts & Data Management */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h3 className="mb-3 text-sm font-semibold">Trading Accounts</h3>
          {accounts.length === 0 ? (
            <p className="text-xs text-slate-500">No trading accounts configured.</p>
          ) : (
            <div className="space-y-2 text-xs">
              {accounts.map((acc) => (
                <div
                  key={acc._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800"
                >
                  <div>
                    <p className="font-semibold">{acc.name}</p>
                    <p className="text-slate-500">
                      {acc.broker} • Capital: ₹{acc.initialCapital}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card>
          <h3 className="mb-3 text-sm font-semibold">Data Management</h3>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportTasks}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> Export Tasks CSV
            </button>
            <button
              type="button"
              onClick={handleExportNotes}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold dark:border-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> Export Notes CSV
            </button>
            <button
              type="button"
              onClick={handleBackupDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-white dark:bg-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> Full JSON Backup
            </button>
          </div>
          <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={handleDeleteAccount}
              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600/15 px-3.5 py-2 text-xs font-semibold text-rose-500 hover:bg-rose-600/25"
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Account Permanently
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}
