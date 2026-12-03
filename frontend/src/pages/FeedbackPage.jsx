import React, { useEffect, useState } from 'react';
import { Star, Send } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox } from '../components/StatusBadge';

export default function FeedbackPage() {
  const { profile } = useTaxYear();
  const [form, setForm] = useState({
    user_name: '',
    category: 'User Interface & Ease of Use',
    rating: 5,
    comments: '',
  });
  const [list, setList] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    if (profile?.full_name) {
      setForm((prev) => ({ ...prev, user_name: prev.user_name || profile.full_name }));
    }
  }, [profile]);

  const loadFeedback = async () => {
    try {
      const res = await api.get('/feedback');
      setList(res.data.feedback || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);
    try {
      const res = await api.post('/feedback', form);
      setStatusMsg({ type: 'success', text: res.data.message });
      setForm((prev) => ({ ...prev, comments: '', rating: 5 }));
      loadFeedback();
    } catch (err) {
      setStatusMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Feedback &amp; Support</h2>
        <p className="text-sm text-slate-600 mt-1">
          Share your experience using TaxEase – Online Income Tax Filing System. All submissions are saved in SQLite.
        </p>
      </div>

      {statusMsg && (
        <AlertBox type={statusMsg.type} title={statusMsg.type === 'success' ? 'Feedback Recorded' : 'Error'}>
          {statusMsg.text}
        </AlertBox>
      )}

      <form onSubmit={handleSubmit} className="card p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label-text" htmlFor="fb-name">Your Name</label>
            <input
              id="fb-name"
              value={form.user_name}
              onChange={(e) => setForm({ ...form, user_name: e.target.value })}
              placeholder="Enter your name"
              className="input-field"
              required
            />
          </div>
          <div>
            <label className="label-text" htmlFor="fb-cat">Feedback Category</label>
            <select
              id="fb-cat"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input-field"
            >
              <option value="User Interface & Ease of Use">User Interface &amp; Ease of Use</option>
              <option value="Form 16 Auto-Fill">Form 16 Auto-Fill</option>
              <option value="Tax Calculator">Tax Calculator</option>
              <option value="Regime Comparison">Regime Comparison</option>
              <option value="ITR Filing Wizard">ITR Filing Wizard</option>
              <option value="Support Request / Bug Report">Support Request / Bug Report</option>
            </select>
          </div>
        </div>

        <div>
          <span className="label-text">Rating (1 to 5 Stars)</span>
          <div className="flex items-center gap-2">
            {[1, 2, 3, 4, 5].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setForm({ ...form, rating: num })}
                className="p-1.5 rounded-lg hover:bg-slate-100 transition"
                aria-label={`Rate ${num} stars`}
              >
                <Star
                  className={`w-6 h-6 ${
                    num <= form.rating ? 'fill-amber-400 text-amber-500' : 'text-slate-300'
                  }`}
                />
              </button>
            ))}
            <span className="text-sm font-semibold text-slate-700 ml-2">{form.rating} / 5</span>
          </div>
        </div>

        <div>
          <label className="label-text" htmlFor="fb-comments">Comments</label>
          <textarea
            id="fb-comments"
            rows={4}
            value={form.comments}
            onChange={(e) => setForm({ ...form, comments: e.target.value })}
            placeholder="Write your feedback or support query..."
            className="input-field"
            required
          />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={submitting} className="btn-primary">
            <Send className="w-4 h-4" />
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </div>
      </form>

      {/* Previous Feedback */}
      <div className="card p-5 space-y-3">
        <h3 className="text-base font-bold text-slate-900">Recent Feedback</h3>
        {list.length === 0 ? (
          <p className="text-sm text-slate-500">No feedback submitted yet.</p>
        ) : (
          <div className="divide-y divide-slate-100">
            {list.map((item) => (
              <div key={item.id} className="py-3">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm text-slate-900">
                    {item.user_name}{' '}
                    <span className="text-xs font-normal text-slate-500">• {item.category}</span>
                  </div>
                  <div className="flex items-center gap-0.5">
                    {Array.from({ length: item.rating }).map((_, i) => (
                      <Star key={i} className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                    ))}
                  </div>
                </div>
                <p className="text-sm text-slate-700 mt-1">{item.comments}</p>
                <div className="text-[11px] text-slate-400 mt-1">{item.submitted_at}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
