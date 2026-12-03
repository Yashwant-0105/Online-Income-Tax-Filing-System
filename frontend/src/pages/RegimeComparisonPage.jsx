import React, { useEffect, useState } from 'react';
import { Award, Scale } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox } from '../components/StatusBadge';

export default function RegimeComparisonPage() {
  const { assessmentYear } = useTaxYear();
  const [inputs, setInputs] = useState({
    assessmentYear,
    ageCategory: 'below60',
    salaryIncome: 0,
    housePropertyIncome: 0,
    businessIncome: 0,
    capitalGains: 0,
    otherIncome: 0,
    section80C: 0,
    section80D: 0,
    section80G: 0,
    otherDeductions: 0,
    tdsPaid: 0,
    advanceTaxPaid: 0,
  });
  const [comparison, setComparison] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');

  // Load saved taxpayer data
  useEffect(() => {
    let active = true;
    async function init() {
      try {
        const [incRes, profRes] = await Promise.all([
          api.get('/income', { params: { assessmentYear } }),
          api.get('/profile'),
        ]);
        if (!active) return;
        const inc = incRes.data.income;
        const ded = incRes.data.deductions;
        const prof = profRes.data.profile;
        setInputs({
          assessmentYear,
          ageCategory: prof?.age_category || 'below60',
          salaryIncome: inc.salary_income || 0,
          housePropertyIncome: inc.house_property_income || 0,
          businessIncome: inc.business_income || 0,
          capitalGains: inc.capital_gains || 0,
          otherIncome: inc.other_income || 0,
          section80C: ded.section_80c || 0,
          section80D: ded.section_80d || 0,
          section80G: ded.section_80g || 0,
          otherDeductions: ded.other_deductions || 0,
          tdsPaid: inc.tds_paid || 0,
          advanceTaxPaid: inc.advance_tax_paid || 0,
        });
        setLoaded(true);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      }
    }
    init();
    return () => {
      active = false;
    };
  }, [assessmentYear]);

  // Automatically recalculate whenever inputs change
  useEffect(() => {
    if (!loaded) return;
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const res = await api.post('/tax/compare', { ...inputs, saveSnapshot: false });
        if (active) setComparison(res.data);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [inputs, loaded]);

  const handleNum = (e) => {
    const { name, value } = e.target;
    setInputs((prev) => ({
      ...prev,
      [name]: value === '' ? 0 : Number(value),
    }));
  };

  const chartData = comparison
    ? [
        {
          metric: 'Taxable Income',
          'Old Regime': comparison.oldRegime.taxableIncome,
          'New Regime': comparison.newRegime.taxableIncome,
        },
        {
          metric: 'Total Deductions',
          'Old Regime': comparison.oldRegime.deductionSummary.totalDeductions,
          'New Regime': comparison.newRegime.deductionSummary.totalDeductions,
        },
        {
          metric: 'Final Tax Liability',
          'Old Regime': comparison.oldRegime.finalTaxLiability,
          'New Regime': comparison.newRegime.finalTaxLiability,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Old vs New Tax Regime Comparison ({assessmentYear})
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Adjust any income or deduction field below to automatically recalculate and compare your estimated tax liability side-by-side.
        </p>
      </div>

      {error && <AlertBox type="error">{error}</AlertBox>}

      {/* Interactive Quick Adjusters */}
      <div className="card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Scale className="w-4 h-4 text-[#0f3d7a]" />
          <h3 className="text-sm font-bold text-slate-800 uppercase">
            Adjust Income &amp; Deductions (Auto-Recalculates)
          </h3>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div>
            <label className="label-text">Salary (₹)</label>
            <input type="number" min="0" name="salaryIncome" value={inputs.salaryIncome} onChange={handleNum} className="input-field" />
          </div>
          <div>
            <label className="label-text">Other Income (₹)</label>
            <input type="number" min="0" name="otherIncome" value={inputs.otherIncome} onChange={handleNum} className="input-field" />
          </div>
          <div>
            <label className="label-text">Sec 80C (₹)</label>
            <input type="number" min="0" max="150000" name="section80C" value={inputs.section80C} onChange={handleNum} className="input-field" />
          </div>
          <div>
            <label className="label-text">Sec 80D (₹)</label>
            <input type="number" min="0" name="section80D" value={inputs.section80D} onChange={handleNum} className="input-field" />
          </div>
          <div>
            <label className="label-text">Other Ded. (₹)</label>
            <input type="number" min="0" name="otherDeductions" value={inputs.otherDeductions} onChange={handleNum} className="input-field" />
          </div>
          <div>
            <label className="label-text">TDS Paid (₹)</label>
            <input type="number" min="0" name="tdsPaid" value={inputs.tdsPaid} onChange={handleNum} className="input-field" />
          </div>
        </div>
      </div>

      {comparison && (
        <>
          {/* Recommendation Banner */}
          <div className="rounded-xl border-2 border-emerald-500 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase text-emerald-700">
                  Recommended Tax Regime
                </div>
                <div className="text-lg font-extrabold text-emerald-950">
                  {comparison.recommendedRegimeName}
                  {comparison.taxSavings > 0 && ` — Saves ${formatINR(comparison.taxSavings)}`}
                </div>
                <p className="text-sm text-emerald-900 mt-0.5">{comparison.recommendationReason}</p>
              </div>
            </div>
          </div>

          {/* Side-by-Side Comparison Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              { key: 'old', data: comparison.oldRegime },
              { key: 'new', data: comparison.newRegime },
            ].map(({ key, data }) => {
              const isRec = comparison.recommendedRegime === key;
              return (
                <div
                  key={key}
                  className={`card p-6 space-y-3 ${
                    isRec ? 'ring-2 ring-emerald-500 border-emerald-400' : ''
                  }`}
                >
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{data.regimeName}</h3>
                      <p className="text-xs text-slate-500">{data.assessmentYear}</p>
                    </div>
                    {isRec && (
                      <span className="px-3 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold">
                        Recommended
                      </span>
                    )}
                  </div>

                  <div className="divide-y divide-slate-100 text-sm">
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">Gross Total Income</span>
                      <span className="font-medium">{formatINR(data.incomeSummary.grossTotalIncome)}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">Total Deductions</span>
                      <span className="font-medium text-emerald-700">
                        {formatINR(data.deductionSummary.totalDeductions)}
                      </span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">Taxable Income</span>
                      <span className="font-semibold">{formatINR(data.taxableIncome)}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">Tax Before Rebate</span>
                      <span>{formatINR(data.taxBeforeRebate)}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">Rebate (Sec 87A)</span>
                      <span className="text-emerald-700">- {formatINR(data.rebate87A)}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">Surcharge + Cess ({data.cessRatePercent}%)</span>
                      <span>{formatINR(data.surchargeAmount + data.cessAmount)}</span>
                    </div>
                    <div className="py-2.5 flex justify-between bg-slate-50 px-2 rounded font-bold text-slate-900">
                      <span>Final Tax Liability</span>
                      <span className="text-[#0f3d7a]">{formatINR(data.finalTaxLiability)}</span>
                    </div>
                    <div className="py-2 flex justify-between">
                      <span className="text-slate-600">TDS &amp; Taxes Already Paid</span>
                      <span>{formatINR(data.taxesPaid.totalTaxPaid)}</span>
                    </div>
                    <div className="py-2.5 flex justify-between font-bold">
                      <span>{data.refundAmount > 0 ? 'Expected Refund' : 'Net Tax Payable'}</span>
                      <span className={data.refundAmount > 0 ? 'text-emerald-700' : 'text-amber-700'}>
                        {data.refundAmount > 0
                          ? formatINR(data.refundAmount)
                          : formatINR(data.netTaxPayable)}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Visual Comparison Chart */}
          <div className="card p-6">
            <h3 className="text-base font-bold text-slate-900 mb-4">
              Visual Regime Comparison
            </h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="metric" />
                  <YAxis />
                  <Tooltip formatter={(v) => formatINR(v)} />
                  <Legend />
                  <Bar dataKey="Old Regime" fill="#64748b" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="New Regime" fill="#0f3d7a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
