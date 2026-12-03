import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Check } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox, StatusBadge } from '../components/StatusBadge';

export default function NotificationsPage() {
  const { triggerRefresh } = useTaxYear();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setNotifications(res.data.notifications || []);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id) => {
    try {
      await api.patch(`/notifications/${id}/read`);
      await loadNotifications();
      triggerRefresh();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  const markAllRead = async () => {
    try {
      await api.patch('/notifications/read-all');
      await loadNotifications();
      triggerRefresh();
    } catch (err) {
      setError(extractErrorMessage(err));
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Notifications &amp; Deadline Alerts</h2>
          <p className="text-sm text-slate-600 mt-1">
            Stay updated on ITR deadlines, pending e-verification, AIS alerts, and refund status updates.
          </p>
        </div>
        <button type="button" onClick={markAllRead} className="btn-secondary">
          <CheckCheck className="w-4 h-4 text-[#0f3d7a]" />
          Mark All as Read
        </button>
      </div>

      {error && <AlertBox type="error">{error}</AlertBox>}

      {loading ? (
        <div className="card p-6 h-48 animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="card p-8 text-center text-slate-500 text-sm">
          No notifications found.
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                n.is_read === 0 ? 'border-l-4 border-l-[#0f3d7a] bg-blue-50/30' : 'opacity-80'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`p-2 rounded-lg shrink-0 ${
                    n.is_read === 0 ? 'bg-blue-100 text-[#0f3d7a]' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Bell className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">{n.title}</span>
                    <StatusBadge status={n.category} />
                    {n.is_read === 0 && (
                      <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-600 text-white">
                        New
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-slate-600 mt-1">{n.message}</p>
                  <div className="text-[11px] text-slate-400 mt-1">{n.created_at}</div>
                </div>
              </div>

              {n.is_read === 0 && (
                <button
                  type="button"
                  onClick={() => markRead(n.id)}
                  className="btn-secondary text-xs shrink-0"
                >
                  <Check className="w-3.5 h-3.5" />
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
