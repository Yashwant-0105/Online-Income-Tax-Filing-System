import React, { useEffect, useState } from 'react';
import { Search, CheckCircle2, ArrowRightCircle } from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox, StatusBadge } from '../components/StatusBadge';

export default function RefundTrackingPage() {
  const { triggerRefresh } = useTaxYear();
  const [ackSearch, setAckSearch] = useState('');
  const [stages, setStages] = useState([]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState(null);

  const loadRefunds = async (query = '') => {
    setLoading(true);
    try {
      const res = await api.get('/refund', { params: query ? { ackNumber: query } : {} });
      setStages(res.data.stages || []);
      setRecords(res.data.records || []);
    } catch (err) {
      setMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRefunds();
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    loadRefunds(ackSearch);
  };

  const handleAdvanceDemo = async (ackNumber) => {
    try {
      const res = await api.patch(`/refund/${ackNumber}/advance`);
      setMsg({ type: 'success', text: res.data.message });
      loadRefunds(ackSearch);
      triggerRefresh();
    } catch (err) {
      setMsg({ type: 'error', text: extractErrorMessage(err) });
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Tax Refund Status Tracking</h2>
        <p className="text-sm text-slate-600 mt-1">
          Search by Acknowledgment Number to track your simulated refund status across all 5 processing stages.
        </p>
      </div>

      {msg && <AlertBox type={msg.type}>{msg.text}</AlertBox>}

      {/* Search Bar */}
      <form onSubmit={handleSearch} className="card p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={ackSearch}
            onChange={(e) => setAckSearch(e.target.value)}
            placeholder="Enter Acknowledgment Number (e.g. TE20250724984120)"
            className="input-field pl-9 font-mono"
          />
        </div>
        <button type="submit" className="btn-primary">
          Search Refund
        </button>
        {ackSearch && (
          <button
            type="button"
            onClick={() => {
              setAckSearch('');
              loadRefunds('');
            }}
            className="btn-secondary"
          >
            Reset
          </button>
        )}
      </form>

      {loading ? (
        <div className="card p-6 h-48 animate-pulse" />
      ) : records.length === 0 ? (
        <AlertBox type="warning" title="No Refund Record Found">
          No refund records matched "{ackSearch}".
        </AlertBox>
      ) : (
        <div className="space-y-5">
          {records.map((rec) => {
            const activeIdx = stages.indexOf(rec.current_status);
            return (
              <div key={rec.id} className="card p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                  <div>
                    <div className="text-xs font-semibold text-slate-500 uppercase">
                      Assessment Year {rec.assessment_year} • Filed {rec.filing_date}
                    </div>
                    <div className="text-lg font-bold text-slate-900 mt-0.5 font-mono">
                      Ack No: {rec.acknowledgment_number}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      Refund Bank Account: {rec.bank_account_masked}
                    </div>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-xs text-slate-500">Refund Amount</div>
                    <div className="text-2xl font-extrabold text-emerald-700">
                      {formatINR(rec.refund_amount)}
                    </div>
                    <div className="mt-1">
                      <StatusBadge status={rec.current_status} />
                    </div>
                  </div>
                </div>

                {/* 5-Stage Timeline */}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
                  {stages.map((stage, idx) => {
                    const completed = idx <= activeIdx;
                    return (
                      <div
                        key={stage}
                        className={`p-3 rounded-xl border text-center ${
                          completed
                            ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                            : 'bg-slate-50 border-slate-200 text-slate-500'
                        }`}
                      >
                        <div className="flex justify-center mb-1.5">
                          <CheckCircle2
                            className={`w-5 h-5 ${completed ? 'text-emerald-600' : 'text-slate-300'}`}
                          />
                        </div>
                        <div className="text-xs font-bold">{stage}</div>
                      </div>
                    );
                  })}
                </div>

                {activeIdx < stages.length - 1 && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleAdvanceDemo(rec.acknowledgment_number)}
                      className="btn-secondary text-xs"
                    >
                      <ArrowRightCircle className="w-4 h-4 text-[#0f3d7a]" />
                      Simulate Next Refund Stage (Demo)
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
