import React, { useEffect, useState } from 'react';
import { Download, FolderClock } from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { StatusBadge, AlertBox } from '../components/StatusBadge';

export default function FiledReturnsPage() {
  const [returns, setReturns] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/itr/history');
        setReturns(res.data.returns || []);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">My Filed Returns &amp; Acknowledgments</h2>
        <p className="text-sm text-slate-600 mt-1">
          View all prepared and submitted Income Tax Returns stored in the database and download prototype-generated PDF acknowledgments.
        </p>
      </div>

      {error && <AlertBox type="error">{error}</AlertBox>}

      <div className="card p-5">
        {loading ? (
          <div className="h-40 animate-pulse bg-slate-50 rounded-lg" />
        ) : returns.length === 0 ? (
          <div className="py-10 text-center text-slate-500 text-sm">
            <FolderClock className="w-8 h-8 mx-auto mb-2 text-slate-400" />
            No returns recorded yet. Go to File Income Tax Return to prepare and submit.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">Assessment Year</th>
                  <th className="py-2.5 px-3">ITR Form</th>
                  <th className="py-2.5 px-3">Regime</th>
                  <th className="py-2.5 px-3">Gross Income</th>
                  <th className="py-2.5 px-3">Tax Liability</th>
                  <th className="py-2.5 px-3">Refund / Payable</th>
                  <th className="py-2.5 px-3">Acknowledgment No.</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {returns.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-3 font-semibold text-slate-900">{r.assessment_year}</td>
                    <td className="py-3 px-3 font-medium">{r.itr_form}</td>
                    <td className="py-3 px-3 capitalize">{r.tax_regime} Regime</td>
                    <td className="py-3 px-3">{formatINR(r.gross_total_income)}</td>
                    <td className="py-3 px-3">{formatINR(r.total_tax_liability)}</td>
                    <td className="py-3 px-3 font-semibold">
                      {r.refund_amount > 0 ? (
                        <span className="text-emerald-700">Refund {formatINR(r.refund_amount)}</span>
                      ) : (
                        <span className="text-slate-700">Payable {formatINR(r.net_tax_payable)}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-xs">
                      {r.acknowledgment_number || 'Pending'}
                    </td>
                    <td className="py-3 px-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-3">
                      {r.acknowledgment_number ? (
                        <a
                          href={`/api/itr/acknowledgment/${r.acknowledgment_number}/pdf`}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0f3d7a] hover:underline"
                        >
                          <Download className="w-3.5 h-3.5" />
                          PDF Ack
                        </a>
                      ) : (
                        <span className="text-xs text-slate-400">Draft only</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
