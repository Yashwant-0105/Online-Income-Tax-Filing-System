import React, { useEffect, useState } from 'react';
import { Calculator, RefreshCw } from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear, ASSESSMENT_YEARS } from '../context/TaxYearContext';
import { AlertBox } from '../components/StatusBadge';

export default function TaxCalculatorPage() {
  const { assessmentYear } = useTaxYear();
  const [inputs, setInputs] = useState({
    assessmentYear,
    regime: 'new',
    ageCategory: 'below60',
    salaryIncome: 1250000,
    housePropertyIncome: 0,
    businessIncome: 0,
    capitalGains: 0,
    otherIncome: 38500,
    eligibleDeductions: 200000,
    tdsPaid: 92500,
    advanceTaxPaid: 0,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Load current saved taxpayer numbers as initial calculator defaults
  useEffect(() => {
    async function loadSaved() {
      try {
        const [incRes, profRes] = await Promise.all([
          api.get('/income', { params: { assessmentYear } }),
          api.get('/profile'),
        ]);
        const inc = incRes.data.income;
        const ded = incRes.data.deductions;
        const prof = profRes.data.profile;
        const totalDed =
          (ded.section_80c || 0) +
          (ded.section_80d || 0) +
          (ded.section_80g || 0) +
          (ded.other_deductions || 0);

        const nextInputs = {
          assessmentYear,
          regime: 'new',
          ageCategory: prof?.age_category || 'below60',
          salaryIncome: inc.salary_income || 0,
          housePropertyIncome: inc.house_property_income || 0,
          businessIncome: inc.business_income || 0,
          capitalGains: inc.capital_gains || 0,
          otherIncome: inc.other_income || 0,
          eligibleDeductions: totalDed,
          tdsPaid: inc.tds_paid || 0,
          advanceTaxPaid: inc.advance_tax_paid || 0,
        };
        setInputs(nextInputs);
        const calcRes = await api.post('/tax/calculate', nextInputs);
        setResult(calcRes.data);
      } catch (err) {
        setError(extractErrorMessage(err));
      }
    }
    loadSaved();
  }, [assessmentYear]);

  const handleField = (e) => {
    const { name, value } = e.target;
    const isText = ['assessmentYear', 'regime', 'ageCategory'].includes(name);
    setInputs((prev) => ({
      ...prev,
      [name]: isText ? value : value === '' ? 0 : Number(value),
    }));
  };

  const handleCalculate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post('/tax/calculate', { ...inputs, saveSnapshot: true });
      setResult(res.data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Income Tax Calculator</h2>
        <p className="text-sm text-slate-600 mt-1">
          Compute your detailed tax breakdown on the backend using our configurable demonstration tax-rule engine.
        </p>
      </div>

      <AlertBox type="warning" title="Configurable Demonstration Tax Rules">
        {result?.disclaimer ||
          'Simulated prototype tax computation using configurable demonstration rules. Not an official Income Tax Department calculation.'}
      </AlertBox>

      {error && <AlertBox type="error">{error}</AlertBox>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form */}
        <form onSubmit={handleCalculate} className="lg:col-span-5 card p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
            Taxpayer Inputs
          </h3>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Assessment Year</label>
              <select
                name="assessmentYear"
                value={inputs.assessmentYear}
                onChange={handleField}
                className="input-field"
              >
                {ASSESSMENT_YEARS.map((ay) => (
                  <option key={ay.value} value={ay.value}>
                    {ay.value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">Tax Regime</label>
              <select
                name="regime"
                value={inputs.regime}
                onChange={handleField}
                className="input-field"
              >
                <option value="new">New Tax Regime</option>
                <option value="old">Old Tax Regime</option>
              </select>
            </div>
          </div>

          <div>
            <label className="label-text">Age Category</label>
            <select
              name="ageCategory"
              value={inputs.ageCategory}
              onChange={handleField}
              className="input-field"
            >
              <option value="below60">Individual (Below 60 Years)</option>
              <option value="senior60to79">Senior Citizen (60 to 79 Years)</option>
              <option value="superSenior80Plus">Super Senior Citizen (80+ Years)</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label-text">Annual Salary (₹)</label>
              <input
                type="number"
                min="0"
                name="salaryIncome"
                value={inputs.salaryIncome}
                onChange={handleField}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">House Property (₹)</label>
              <input
                type="number"
                name="housePropertyIncome"
                value={inputs.housePropertyIncome}
                onChange={handleField}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Business Income (₹)</label>
              <input
                type="number"
                min="0"
                name="businessIncome"
                value={inputs.businessIncome}
                onChange={handleField}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Capital Gains (₹)</label>
              <input
                type="number"
                min="0"
                name="capitalGains"
                value={inputs.capitalGains}
                onChange={handleField}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Other Income (₹)</label>
              <input
                type="number"
                min="0"
                name="otherIncome"
                value={inputs.otherIncome}
                onChange={handleField}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Eligible Deductions (₹)</label>
              <input
                type="number"
                min="0"
                name="eligibleDeductions"
                value={inputs.eligibleDeductions}
                onChange={handleField}
                className="input-field"
              />
              <span className="text-[11px] text-slate-400">Applied in Old Regime only</span>
            </div>
            <div>
              <label className="label-text">TDS Already Paid (₹)</label>
              <input
                type="number"
                min="0"
                name="tdsPaid"
                value={inputs.tdsPaid}
                onChange={handleField}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Advance Tax Paid (₹)</label>
              <input
                type="number"
                min="0"
                name="advanceTaxPaid"
                value={inputs.advanceTaxPaid}
                onChange={handleField}
                className="input-field"
              />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full">
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
            {loading ? 'Calculating...' : 'Calculate Tax Breakdown'}
          </button>
        </form>

        {/* Detailed Output */}
        <div className="lg:col-span-7 space-y-5">
          {result && (
            <>
              <div className="card p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <div className="text-xs font-semibold text-blue-700 uppercase">
                      {result.ruleLabel}
                    </div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {result.regimeName} — Calculation Summary
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-500">
                      {result.refundAmount > 0 ? 'Expected Refund' : 'Net Tax Payable'}
                    </div>
                    <div
                      className={`text-2xl font-extrabold ${
                        result.refundAmount > 0 ? 'text-emerald-700' : 'text-[#0f3d7a]'
                      }`}
                    >
                      {result.refundAmount > 0
                        ? formatINR(result.refundAmount)
                        : formatINR(result.netTaxPayable)}
                    </div>
                  </div>
                </div>

                {/* Step-by-step Table */}
                <div className="divide-y divide-slate-100 text-sm">
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">Gross Total Income</span>
                    <span className="font-semibold">{formatINR(result.incomeSummary.grossTotalIncome)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">Less: Standard Deduction (Salary)</span>
                    <span className="font-medium text-emerald-700">
                      - {formatINR(result.deductionSummary.standardDeduction)}
                    </span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">Less: Chapter VI-A Deductions</span>
                    <span className="font-medium text-emerald-700">
                      - {formatINR(result.deductionSummary.chapterVIATotal)}
                    </span>
                  </div>
                  <div className="py-2.5 flex justify-between bg-slate-50 px-2 rounded font-bold text-slate-900">
                    <span>Net Taxable Income</span>
                    <span>{formatINR(result.taxableIncome)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">Income Tax on Slabs (Before Rebate)</span>
                    <span className="font-semibold">{formatINR(result.taxBeforeRebate)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">Less: Rebate u/s 87A (if eligible)</span>
                    <span className="font-medium text-emerald-700">- {formatINR(result.rebate87A)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">
                      Add: Surcharge ({result.surchargeRatePercent}%)
                    </span>
                    <span>{formatINR(result.surchargeAmount)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">
                      Add: Health &amp; Education Cess ({result.cessRatePercent}%)
                    </span>
                    <span>{formatINR(result.cessAmount)}</span>
                  </div>
                  <div className="py-2.5 flex justify-between bg-blue-50 px-2 rounded font-bold text-[#0f3d7a]">
                    <span>Total Tax Liability</span>
                    <span>{formatINR(result.finalTaxLiability)}</span>
                  </div>
                  <div className="py-2 flex justify-between">
                    <span className="text-slate-600">Less: TDS &amp; Advance Tax Paid</span>
                    <span className="font-medium text-emerald-700">
                      - {formatINR(result.taxesPaid.totalTaxPaid)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Slab-by-Slab Breakdown */}
              <div className="card p-5">
                <h4 className="text-sm font-bold text-slate-900 mb-3">Slab-by-Slab Tax Computation</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3">Income Slab</th>
                        <th className="py-2 px-3">Tax Rate</th>
                        <th className="py-2 px-3">Income in Slab</th>
                        <th className="py-2 px-3">Tax</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {result.slabBreakdown.map((slab, idx) => (
                        <tr key={idx}>
                          <td className="py-2 px-3 font-medium text-slate-800">{slab.label}</td>
                          <td className="py-2 px-3">{slab.ratePercent}%</td>
                          <td className="py-2 px-3">{formatINR(slab.taxableAmount)}</td>
                          <td className="py-2 px-3 font-semibold">{formatINR(slab.tax)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
