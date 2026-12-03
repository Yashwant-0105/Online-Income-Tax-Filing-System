import React, { useEffect, useState } from 'react';
import { Save, HelpCircle, Calculator } from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox } from '../components/StatusBadge';

export default function IncomeDeductionsPage() {
  const { assessmentYear, triggerRefresh } = useTaxYear();
  const [form, setForm] = useState({
    salary_income: 0,
    house_property_income: 0,
    business_income: 0,
    capital_gains: 0,
    other_income: 0,
    tds_paid: 0,
    advance_tax_paid: 0,
    self_assessment_tax_paid: 0,
    house_property_count: 1,
    is_presumptive_business: false,
    section_80c: 0,
    section_80d: 0,
    section_80g: 0,
    other_deductions: 0,
  });
  const [totals, setTotals] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setStatusMsg(null);
      try {
        const res = await api.get('/income', { params: { assessmentYear } });
        if (!active) return;
        const { income, deductions, totals: serverTotals } = res.data;
        setForm({
          salary_income: income.salary_income || 0,
          house_property_income: income.house_property_income || 0,
          business_income: income.business_income || 0,
          capital_gains: income.capital_gains || 0,
          other_income: income.other_income || 0,
          tds_paid: income.tds_paid || 0,
          advance_tax_paid: income.advance_tax_paid || 0,
          self_assessment_tax_paid: income.self_assessment_tax_paid || 0,
          house_property_count: income.house_property_count ?? 1,
          is_presumptive_business: Boolean(income.is_presumptive_business),
          section_80c: deductions.section_80c || 0,
          section_80d: deductions.section_80d || 0,
          section_80g: deductions.section_80g || 0,
          other_deductions: deductions.other_deductions || 0,
        });
        setTotals(serverTotals);
      } catch (err) {
        if (active) setStatusMsg({ type: 'error', text: extractErrorMessage(err) });
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [assessmentYear]);

  const handleNumber = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value === '' ? 0 : Number(value) }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validateClient = () => {
    const errs = {};
    if (form.salary_income < 0) errs.salary_income = 'Cannot be negative.';
    if (form.house_property_income < -200000) errs.house_property_income = 'Loss capped at -₹2,00,000.';
    if (form.business_income < 0) errs.business_income = 'Cannot be negative.';
    if (form.capital_gains < 0) errs.capital_gains = 'Cannot be negative.';
    if (form.other_income < 0) errs.other_income = 'Cannot be negative.';
    if (form.section_80c < 0 || form.section_80c > 150000) {
      errs.section_80c = 'Section 80C must be between ₹0 and ₹1,50,000.';
    }
    if (form.section_80d < 0 || form.section_80d > 100000) {
      errs.section_80d = 'Section 80D must be between ₹0 and ₹1,00,000.';
    }
    if (form.section_80g < 0) errs.section_80g = 'Cannot be negative.';
    if (form.other_deductions < 0) errs.other_deductions = 'Cannot be negative.';
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!validateClient()) return;

    setSaving(true);
    try {
      const res = await api.post('/income', { ...form, assessmentYear });
      setTotals(res.data.totals);
      setStatusMsg({ type: 'success', text: res.data.message });
      triggerRefresh();
    } catch (err) {
      const fe = err?.response?.data?.fieldErrors;
      if (fe) setFieldErrors(fe);
      setStatusMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  };

  // Live preview totals while typing
  const liveGrossTotal = Math.max(
    0,
    (Number(form.salary_income) || 0) +
      (Number(form.house_property_income) || 0) +
      (Number(form.business_income) || 0) +
      (Number(form.capital_gains) || 0) +
      (Number(form.other_income) || 0)
  );
  const liveChapterVIA =
    Math.min(150000, Number(form.section_80c) || 0) +
    (Number(form.section_80d) || 0) +
    (Number(form.section_80g) || 0) +
    (Number(form.other_deductions) || 0);

  if (loading) return <div className="card p-6 animate-pulse h-96" />;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Income &amp; Deductions Entry ({assessmentYear})
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Enter your annual income across all 5 statutory heads and eligible tax-saving deductions. Simple explanations are provided under each field.
        </p>
      </div>

      {statusMsg && (
        <AlertBox type={statusMsg.type} title={statusMsg.type === 'success' ? 'Saved to Database' : 'Validation Error'}>
          {statusMsg.text}
        </AlertBox>
      )}

      {/* Live Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">Gross Total Income (Live)</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">{formatINR(liveGrossTotal)}</div>
        </div>
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">
            Old Regime Eligible Deductions
          </div>
          <div className="text-2xl font-bold text-blue-700 mt-1">
            {formatINR(totals ? totals.oldRegimeDeductions : liveChapterVIA)}
          </div>
          <div className="text-xs text-slate-500 mt-0.5">
            New Regime Std. Deduction: {formatINR(totals ? totals.newRegimeDeductions : 75000)}
          </div>
        </div>
        <div className="card p-4 bg-blue-50/70 border-blue-200">
          <div className="text-xs font-semibold text-[#0f3d7a] uppercase">
            Estimated Taxable Income
          </div>
          <div className="text-lg font-bold text-[#0f3d7a] mt-1">
            Old: {formatINR(totals ? totals.oldRegimeTaxableIncome : Math.max(0, liveGrossTotal - liveChapterVIA))}
          </div>
          <div className="text-sm font-semibold text-slate-700">
            New: {formatINR(totals ? totals.newRegimeTaxableIncome : liveGrossTotal)}
          </div>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* 5 Income Categories */}
        <div className="card p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            Part A: Five Heads of Income
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label-text" htmlFor="salary_income">1. Salary Income (₹)</label>
              <input
                id="salary_income"
                name="salary_income"
                type="number"
                min="0"
                value={form.salary_income}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Total taxable salary / pension received from employer (auto-filled from Form 16 if uploaded).
              </p>
              {fieldErrors.salary_income && <p className="text-xs text-red-600 mt-1">{fieldErrors.salary_income}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="house_property_income">2. Income from House Property (₹)</label>
              <input
                id="house_property_income"
                name="house_property_income"
                type="number"
                value={form.house_property_income}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Net rental income earned, or enter negative value (up to -2,00,000) for home loan interest loss.
              </p>
              {fieldErrors.house_property_income && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.house_property_income}</p>
              )}
            </div>

            <div>
              <label className="label-text" htmlFor="business_income">3. Business or Professional Income (₹)</label>
              <input
                id="business_income"
                name="business_income"
                type="number"
                min="0"
                value={form.business_income}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Net profit from freelancing, consultancy, or business activities.
              </p>
              {fieldErrors.business_income && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.business_income}</p>
              )}
              <label className="mt-2 inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_presumptive_business}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, is_presumptive_business: e.target.checked }))
                  }
                />
                Opting for Presumptive Taxation (Sec 44AD / 44ADA) — affects ITR-4 eligibility
              </label>
            </div>

            <div>
              <label className="label-text" htmlFor="capital_gains">4. Capital Gains (₹)</label>
              <input
                id="capital_gains"
                name="capital_gains"
                type="number"
                min="0"
                value={form.capital_gains}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Profit from selling shares, mutual funds, property, or gold (requires ITR-2 / ITR-3).
              </p>
              {fieldErrors.capital_gains && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.capital_gains}</p>
              )}
            </div>

            <div>
              <label className="label-text" htmlFor="other_income">5. Income from Other Sources (₹)</label>
              <input
                id="other_income"
                name="other_income"
                type="number"
                min="0"
                value={form.other_income}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1 flex items-center gap-1">
                <HelpCircle className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                Savings account interest, Fixed Deposit (FD) interest, dividends, or family pension.
              </p>
              {fieldErrors.other_income && (
                <p className="text-xs text-red-600 mt-1">{fieldErrors.other_income}</p>
              )}
            </div>

            <div>
              <label className="label-text" htmlFor="house_property_count">Number of House Properties Owned</label>
              <select
                id="house_property_count"
                name="house_property_count"
                value={form.house_property_count}
                onChange={handleNumber}
                className="input-field"
              >
                <option value={0}>0 Properties</option>
                <option value={1}>1 Property</option>
                <option value={2}>2 or More Properties</option>
              </select>
              <p className="text-xs text-slate-500 mt-1">
                Used to determine eligibility between ITR-1 and ITR-2.
              </p>
            </div>
          </div>
        </div>

        {/* Deductions */}
        <div className="card p-6 space-y-5">
          <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            Part B: Chapter VI-A Tax-Saving Deductions (Applicable in Old Tax Regime)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="label-text" htmlFor="section_80c">Section 80C Investments (Max ₹1,50,000)</label>
              <input
                id="section_80c"
                name="section_80c"
                type="number"
                min="0"
                max="150000"
                value={form.section_80c}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1">
                PPF, EPF, ELSS Mutual Funds, Life Insurance (LIC), 5-Yr Tax Saver FD, Home Loan Principal.
              </p>
              {fieldErrors.section_80c && <p className="text-xs text-red-600 mt-1">{fieldErrors.section_80c}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="section_80d">Section 80D Health Insurance (₹)</label>
              <input
                id="section_80d"
                name="section_80d"
                type="number"
                min="0"
                value={form.section_80d}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1">
                Medical insurance premiums for self, family, and parents + preventive health check-ups.
              </p>
              {fieldErrors.section_80d && <p className="text-xs text-red-600 mt-1">{fieldErrors.section_80d}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="section_80g">Section 80G Donations (₹)</label>
              <input
                id="section_80g"
                name="section_80g"
                type="number"
                min="0"
                value={form.section_80g}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1">
                Eligible charitable donations made to approved funds and NGOs.
              </p>
            </div>

            <div>
              <label className="label-text" htmlFor="other_deductions">Other Deductions (80CCD / 80E / 80TTA) (₹)</label>
              <input
                id="other_deductions"
                name="other_deductions"
                type="number"
                min="0"
                value={form.other_deductions}
                onChange={handleNumber}
                className="input-field"
              />
              <p className="text-xs text-slate-500 mt-1">
                NPS additional contribution (80CCD(1B)), education loan interest (80E), savings interest (80TTA).
              </p>
            </div>
          </div>
        </div>

        {/* Taxes Already Paid */}
        <div className="card p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900 pb-3 border-b border-slate-100">
            Part C: Taxes Already Paid (TDS &amp; Advance Tax)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="label-text" htmlFor="tds_paid">TDS Deducted (₹)</label>
              <input
                id="tds_paid"
                name="tds_paid"
                type="number"
                min="0"
                value={form.tds_paid}
                onChange={handleNumber}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text" htmlFor="advance_tax_paid">Advance Tax Paid (₹)</label>
              <input
                id="advance_tax_paid"
                name="advance_tax_paid"
                type="number"
                min="0"
                value={form.advance_tax_paid}
                onChange={handleNumber}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text" htmlFor="self_assessment_tax_paid">Self-Assessment Tax (₹)</label>
              <input
                id="self_assessment_tax_paid"
                name="self_assessment_tax_paid"
                type="number"
                min="0"
                value={form.self_assessment_tax_paid}
                onChange={handleNumber}
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Income & Deductions'}
          </button>
        </div>
      </form>
    </div>
  );
}
