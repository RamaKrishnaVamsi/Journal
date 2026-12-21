import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import AppLayout from './layouts/AppLayout';

import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import ForgotPasswordPage from './pages/Auth/ForgotPasswordPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import TasksPage from './pages/Tasks/TasksPage';
import KanbanPage from './pages/Kanban/KanbanPage';
import CalendarPage from './pages/Calendar/CalendarPage';
import HabitsPage from './pages/Habits/HabitsPage';
import NotesPage from './pages/Notes/NotesPage';
import TradingDashboardPage from './pages/Trading/TradingDashboardPage';
import AddTradePage from './pages/Trading/AddTradePage';
import TradeHistoryPage from './pages/Trading/TradeHistoryPage';
import TradingCalendarPage from './pages/Trading/TradingCalendarPage';
import StrategyTrackerPage from './pages/Trading/StrategyTrackerPage';
import MistakeTrackerPage from './pages/Trading/MistakeTrackerPage';
import TradingAnalyticsPage from './pages/Trading/TradingAnalyticsPage';
import GoalsPage from './pages/Goals/GoalsPage';
import ReportsPage from './pages/Reports/ReportsPage';
import SettingsPage from './pages/Settings/SettingsPage';

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NotificationProvider>
          <BrowserRouter>
            <Toaster
              position="top-right"
              toastOptions={{
                style: {
                  background: '#171F2E',
                  color: '#F1F5F9',
                  border: '1px solid #1F2937',
                  fontSize: '13px',
                },
              }}
            />
            <Routes>
              {/* Public Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />

              {/* Protected Routes */}
              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/tasks" element={<TasksPage />} />
                  <Route path="/kanban" element={<KanbanPage />} />
                  <Route path="/calendar" element={<CalendarPage />} />
                  <Route path="/habits" element={<HabitsPage />} />
                  <Route path="/notes" element={<NotesPage />} />
                  <Route path="/trading" element={<TradingDashboardPage />} />
                  <Route path="/trading/new" element={<AddTradePage />} />
                  <Route path="/trading/edit/:id" element={<AddTradePage />} />
                  <Route path="/trading/history" element={<TradeHistoryPage />} />
                  <Route path="/trading/calendar" element={<TradingCalendarPage />} />
                  <Route path="/trading/strategies" element={<StrategyTrackerPage />} />
                  <Route path="/trading/mistakes" element={<MistakeTrackerPage />} />
                  <Route path="/trading/analytics" element={<TradingAnalyticsPage />} />
                  <Route path="/goals" element={<GoalsPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </NotificationProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}
