import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { user } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [browserPermission, setBrowserPermission] = useState(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );
  const notifiedIdsRef = useRef(new Set());

  const requestBrowserPermission = async () => {
    if (typeof Notification === 'undefined') return 'denied';
    const result = await Notification.requestPermission();
    setBrowserPermission(result);
    return result;
  };

  const checkReminders = useCallback(async () => {
    if (!user) return;
    try {
      const now = new Date();
      const [tasksRes, eventsRes] = await Promise.all([
        api.get('/tasks', { params: { view: 'all', limit: 50 } }),
        api.get('/calendar', {
          params: {
            start: now.toISOString(),
            end: new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString(),
            includeTasks: 'false',
          },
        }),
      ]);

      const items = [];
      const tasks = tasksRes.data.tasks || [];
      for (const t of tasks) {
        if (t.status === 'Completed') continue;
        if (t.reminder && new Date(t.reminder) <= now) {
          items.push({
            id: `task-rem-${t._id}`,
            type: 'task',
            title: `Reminder: ${t.title}`,
            message: 'Task reminder is due now.',
            time: t.reminder,
            read: notifiedIdsRef.current.has(`task-rem-${t._id}`),
          });
        } else if (t.dueDate) {
          const diffHours = (new Date(t.dueDate) - now) / (1000 * 60 * 60);
          if (diffHours < 0) {
            items.push({
              id: `task-overdue-${t._id}`,
              type: 'overdue',
              title: `Overdue: ${t.title}`,
              message: 'This task is past its due date.',
              time: t.dueDate,
              read: notifiedIdsRef.current.has(`task-overdue-${t._id}`),
            });
          } else if (diffHours <= 24) {
            items.push({
              id: `task-soon-${t._id}`,
              type: 'deadline',
              title: `Due Soon: ${t.title}`,
              message: 'Due within the next 24 hours.',
              time: t.dueDate,
              read: notifiedIdsRef.current.has(`task-soon-${t._id}`),
            });
          }
        }
      }

      const events = eventsRes.data.events || [];
      for (const ev of events) {
        items.push({
          id: `event-${ev._id}`,
          type: 'event',
          title: `Upcoming Event: ${ev.title}`,
          message: `${ev.category} event scheduled soon.`,
          time: ev.start,
          read: notifiedIdsRef.current.has(`event-${ev._id}`),
        });
      }

      // Fire native browser notification for new unread reminder items if enabled
      if (
        user.preferences?.notifications?.browserNotifications &&
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        for (const item of items) {
          if (!notifiedIdsRef.current.has(item.id) && (item.type === 'task' || item.type === 'event')) {
            new Notification(item.title, { body: item.message });
            notifiedIdsRef.current.add(item.id);
          }
        }
      }

      setNotifications(items.slice(0, 15));
    } catch {
      // silent fail on background reminder check
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    checkReminders();
    const timer = setInterval(checkReminders, 60000);
    return () => clearInterval(timer);
  }, [user, checkReminders]);

  const markAllRead = () => {
    setNotifications((prev) =>
      prev.map((n) => {
        notifiedIdsRef.current.add(n.id);
        return { ...n, read: true };
      })
    );
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <NotificationContext.Provider
      value={{
        notifications,
        unreadCount,
        markAllRead,
        refreshReminders: checkReminders,
        browserPermission,
        requestBrowserPermission,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => useContext(NotificationContext);
