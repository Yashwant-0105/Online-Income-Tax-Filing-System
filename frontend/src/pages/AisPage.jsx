import React, { useEffect, useState } from 'react';
import { Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox, StatusBadge } from '../components/StatusBadge';

export default function AisPage() {
  const { assessmentYear } = useTaxYear();
  const [recordType, setRecordType] = useState('ALL');
  const [search, setSearch] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/ais', {
          params: { assessmentYear, recordType, search },
        });
        if (active) setData(res.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [assessmentYear, recordType, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Form 26AS & Annual Information Statement (AIS)</h2>
        <p className="text-sm text-slate-600 mt-1">
          View tax deducted (TDS), tax collected (TCS), advance tax, and reported financial transactions for{' '}
          <strong>{assessmentYear}</strong>, and check for mismatches against your entered return data.
        </p>
      </div>

      <AlertBox type="info" title="Simulated AIS / Form 26AS Data">
        {data?.simulationNote ||
          'Sample Form 26AS / AIS statement generated for prototype demonstration (no live ITD API integration).'}
      </AlertBox>

      {error && <AlertBox type="error">{error}</AlertBox>}

      {data && (
        <>
          {/* Summary Totals */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="card p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Total TDS Credit</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{formatINR(data.totals.totalTds)}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Total TCS Credit</div>
              <div className="text-xl font-bold text-slate-900 mt-1">{formatINR(data.totals.totalTcs)}</div>
            </div>
            <div className="card p-4">
              <div className="text-xs font-semibold text-slate-500 uppercase">Advance &amp; Self-Assessment Tax</div>
              <div className="text-xl font-bold text-slate-900 mt-1">
                {formatINR(data.totals.totalAdvanceTax + data.totals.totalSelfAssessmentTax)}
              </div>
            </div>
            <div className="card p-4 bg-blue-50/70 border-blue-200">
              <div className="text-xs font-semibold text-[#0f3d7a] uppercase">Total Tax Paid (26AS)</div>
              <div className="text-xl font-bold text-[#0f3d7a] mt-1">{formatINR(data.totals.totalTaxPaid)}</div>
            </div>
          </div>

          {/* Mismatch Alerts */}
          {data.mismatchAlerts.length > 0 ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
              <div className="font-bold flex items-center gap-2 mb-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                AIS vs Entered Income Mismatch Alerts ({data.mismatchAlerts.length})
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {data.mismatchAlerts.map((alert, i) => (
                  <li key={i}>{alert}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              All manually entered income and TDS figures align with your sample AIS / Form 26AS records!
            </div>
          )}

          {/* Comparison Table */}
          <div className="card p-5">
            <h3 className="text-base font-bold text-slate-900 mb-3">
              AIS vs Manually Entered Income Reconciliation
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">Category</th>
                    <th className="py-2.5 px-3">AIS / 26AS Reported</th>
                    <th className="py-2.5 px-3">Your Entered Value</th>
                    <th className="py-2.5 px-3">Difference</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.comparisons.map((row) => (
                    <tr key={row.head}>
                      <td className="py-2.5 px-3 font-medium text-slate-900">{row.head}</td>
                      <td className="py-2.5 px-3">{formatINR(row.aisAmount)}</td>
                      <td className="py-2.5 px-3">{formatINR(row.enteredAmount)}</td>
                      <td className="py-2.5 px-3 font-mono">
                        {row.difference >= 0 ? `+${formatINR(row.difference)}` : formatINR(row.difference)}
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusBadge status={row.matched ? 'Matched' : 'Mismatch'} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Search & Filter + Transactions Table */}
          <div className="card p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h3 className="text-base font-bold text-slate-900">Reported Transactions & Tax Credits</h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search deductor, TAN, category..."
                    className="input-field pl-9 py-1.5 text-sm w-64"
                  />
                </div>
                <select
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value)}
                  className="input-field py-1.5 text-sm w-44"
                >
                  <option value="ALL">All Record Types</option>
                  <option value="TDS">TDS</option>
                  <option value="TCS">TCS</option>
                  <option value="ADVANCE_TAX">Advance Tax</option>
                  <option value="SELF_ASSESSMENT">Self-Assessment Tax</option>
                  <option value="SFT">Reported SFT</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="h-32 animate-pulse bg-slate-50 rounded-lg" />
            ) : data.records.length === 0 ? (
              <p className="text-sm text-slate-500 py-6 text-center">
                No AIS / Form 26AS records match your filter criteria.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-3">Type</th>
                      <th className="py-2.5 px-3">Category</th>
                      <th className="py-2.5 px-3">Source / Deductor</th>
                      <th className="py-2.5 px-3">TAN / PAN</th>
                      <th className="py-2.5 px-3">Reported Income</th>
                      <th className="py-2.5 px-3">Tax Amount</th>
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.records.map((r) => (
                      <tr key={r.id} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3 font-semibold text-[#0f3d7a]">{r.record_type}</td>
                        <td className="py-2.5 px-3">{r.category}</td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">{r.source_name}</td>
                        <td className="py-2.5 px-3 font-mono text-xs">{r.tan_or_pan}</td>
                        <td className="py-2.5 px-3">{formatINR(r.reported_amount)}</td>
                        <td className="py-2.5 px-3 font-semibold">{formatINR(r.tax_amount)}</td>
                        <td className="py-2.5 px-3 text-slate-500">{r.transaction_date}</td>
                        <td className="py-2.5 px-3">
                          <StatusBadge status={r.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
