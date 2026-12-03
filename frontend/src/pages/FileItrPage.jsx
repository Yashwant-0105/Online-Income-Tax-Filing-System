import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  FileCheck2,
  ShieldCheck,
  Download,
  KeyRound,
  Landmark,
  Info,
} from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox, StatusBadge } from '../components/StatusBadge';

const STEPS = [
  { id: 1, title: 'Personal Info' },
  { id: 2, title: 'Income Details' },
  { id: 3, title: 'Deductions' },
  { id: 4, title: 'Tax Calculation' },
  { id: 5, title: 'Bank Details' },
  { id: 6, title: 'Regime & ITR Form' },
  { id: 7, title: 'Return Preview' },
  { id: 8, title: 'E-Verify & Submit' },
];

export default function FileItrPage() {
  const { assessmentYear, triggerRefresh } = useTaxYear();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successBanner, setSuccessBanner] = useState('');
  const [alreadySubmitted, setAlreadySubmitted] = useState(null);

  const [profile, setProfile] = useState({
    full_name: '',
    pan: '',
    dob: '',
    age_category: 'below60',
    residential_status: 'Resident (ROR)',
    mobile: '',
    email: '',
    address: '',
  });
  const [bank, setBank] = useState({
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    account_type: 'Savings',
  });
  const [income, setIncome] = useState({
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
    hasForeignAssetsOrIncome: false,
    isDirectorOrUnlistedEquity: false,
  });
  const [deductions, setDeductions] = useState({
    section_80c: 0,
    section_80d: 0,
    section_80g: 0,
    other_deductions: 0,
  });

  const [taxRegime, setTaxRegime] = useState('new');
  const [itrForm, setItrForm] = useState('ITR-1');
  const [itrRecommendation, setItrRecommendation] = useState(null);
  const [comparison, setComparison] = useState(null);

  // Step 8 e-Verification state
  const [verifyMethod, setVerifyMethod] = useState('Aadhaar OTP (Simulated)');
  const [demoOtp, setDemoOtp] = useState('');
  const [enteredOtp, setEnteredOtp] = useState('');
  const [netBankName, setNetBankName] = useState('State Bank of India');
  const [isVerified, setIsVerified] = useState(false);
  const [submittedAck, setSubmittedAck] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadDraft() {
      setLoading(true);
      setError('');
      setSuccessBanner('');
      setSubmittedAck(null);
      setIsVerified(false);
      setDemoOtp('');
      setEnteredOtp('');
      try {
        const res = await api.get('/itr/draft', { params: { assessmentYear } });
        if (!active) return;
        const d = res.data;
        if (d.profile) {
          setProfile({
            full_name: d.profile.full_name || '',
            pan: d.profile.pan || '',
            dob: d.profile.dob || '',
            age_category: d.profile.age_category || 'below60',
            residential_status: d.profile.residential_status || 'Resident (ROR)',
            mobile: d.profile.mobile || '',
            email: d.profile.email || '',
            address: d.profile.address || '',
          });
          setBank({
            bank_name: d.profile.bank_name || '',
            account_number: d.profile.account_number || '',
            ifsc_code: d.profile.ifsc_code || '',
            account_type: d.profile.account_type || 'Savings',
          });
        }
        if (d.income) {
          setIncome((prev) => ({
            ...prev,
            salary_income: d.income.salary_income || 0,
            house_property_income: d.income.house_property_income || 0,
            business_income: d.income.business_income || 0,
            capital_gains: d.income.capital_gains || 0,
            other_income: d.income.other_income || 0,
            tds_paid: d.income.tds_paid || 0,
            advance_tax_paid: d.income.advance_tax_paid || 0,
            self_assessment_tax_paid: d.income.self_assessment_tax_paid || 0,
            house_property_count: d.income.house_property_count ?? 1,
            is_presumptive_business: Boolean(d.income.is_presumptive_business),
          }));
        }
        if (d.deductions) {
          setDeductions({
            section_80c: d.deductions.section_80c || 0,
            section_80d: d.deductions.section_80d || 0,
            section_80g: d.deductions.section_80g || 0,
            other_deductions: d.deductions.other_deductions || 0,
          });
        }
        setAlreadySubmitted(d.alreadySubmitted || null);
        setStep(1);
      } catch (err) {
        if (active) setError(extractErrorMessage(err));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadDraft();
    return () => {
      active = false;
    };
  }, [assessmentYear]);

  // Run recommendation & comparison when moving through calculation / preview steps
  const syncPrepareWithBackend = async (nextStep) => {
    setBusy(true);
    setError('');
    try {
      const [prepRes, recRes] = await Promise.all([
        api.post('/itr/prepare', {
          assessmentYear,
          currentStep: nextStep,
          profile,
          bank,
          income,
          deductions,
          taxRegime,
          itrForm: nextStep >= 6 ? itrForm : undefined,
        }),
        api.post('/itr/recommend', {
          salaryIncome: income.salary_income,
          housePropertyIncome: income.house_property_income,
          businessIncome: income.business_income,
          capitalGains: income.capital_gains,
          otherIncome: income.other_income,
          housePropertyCount: income.house_property_count,
          isPresumptiveBusiness: income.is_presumptive_business,
          residentialStatus: profile.residential_status,
          hasForeignAssetsOrIncome: income.hasForeignAssetsOrIncome,
          isDirectorOrUnlistedEquity: income.isDirectorOrUnlistedEquity,
        }),
      ]);

      setComparison(prepRes.data.comparison);
      setItrRecommendation(recRes.data);
      if (nextStep <= 4) {
        setTaxRegime(prepRes.data.comparison.recommendedRegime);
        setItrForm(recRes.data.recommendedForm);
      }
      setStep(nextStep);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const validateCurrentStep = () => {
    setError('');
    if (step === 1) {
      if (!profile.full_name.trim() || !/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(profile.pan.trim())) {
        setError('Valid full name and 10-character PAN (e.g., ABCDE1234F) are required.');
        return false;
      }
      if (!/^[6-9][0-9]{9}$/.test(profile.mobile.trim()) || !profile.email.trim()) {
        setError('Valid 10-digit mobile number and email address are required.');
        return false;
      }
    }
    if (step === 2) {
      const total =
        (Number(income.salary_income) || 0) +
        (Number(income.house_property_income) || 0) +
        (Number(income.business_income) || 0) +
        (Number(income.capital_gains) || 0) +
        (Number(income.other_income) || 0);
      if (total <= 0) {
        setError('Total declared income must be greater than ₹0 to file an ITR in this prototype.');
        return false;
      }
    }
    if (step === 5) {
      if (
        !bank.bank_name.trim() ||
        !/^[0-9]{9,18}$/.test(bank.account_number.trim()) ||
        !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bank.ifsc_code.trim())
      ) {
        setError('Valid Bank Name, 9–18 digit Account Number, and 11-char IFSC code are required.');
        return false;
      }
    }
    return true;
  };

  const handleNext = () => {
    if (!validateCurrentStep()) return;
    const nextStep = Math.min(8, step + 1);
    syncPrepareWithBackend(nextStep);
  };

  const handlePrev = () => {
    setError('');
    setStep((s) => Math.max(1, s - 1));
  };

  const handleGenerateOtp = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/itr/otp/generate', {
        assessmentYear,
        method: verifyMethod,
      });
      setDemoOtp(res.data.demoOtp);
      setSuccessBanner(`Demo OTP generated: ${res.data.demoOtp} (valid for 10 minutes).`);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleVerify = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/itr/verify', {
        assessmentYear,
        method: verifyMethod,
        otp: enteredOtp,
        bankReference: netBankName,
      });
      setIsVerified(true);
      setSuccessBanner(res.data.message);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleFinalSubmit = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/itr/submit', {
        assessmentYear,
        taxRegime,
        itrForm,
        income,
        deductions,
      });
      setSubmittedAck(res.data.acknowledgment);
      setAlreadySubmitted(res.data.acknowledgment);
      setSuccessBanner(res.data.message);
      triggerRefresh();
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="card p-6 animate-pulse h-96" />;

  const activeComputed =
    comparison && (taxRegime === 'old' ? comparison.oldRegime : comparison.newRegime);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Guided Income Tax Return (ITR) Filing Wizard — {assessmentYear}
        </h2>
        <p className="text-sm text-slate-600 mt-1">
          Follow the 8 guided steps to validate your personal details, income, deductions, recommended ITR form, tax regime, and simulated e-verification.
        </p>
      </div>

      {/* Already Submitted Notice */}
      {alreadySubmitted && !submittedAck && (
        <AlertBox type="success" title={`Return Already Submitted for ${assessmentYear}`}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span>
              Acknowledgment <strong>{alreadySubmitted.acknowledgment_number}</strong> ({alreadySubmitted.itr_form}) is already Submitted &amp; Verified. Duplicate submissions for the same Assessment Year are blocked.
            </span>
            <a
              href={`/api/itr/acknowledgment/${alreadySubmitted.acknowledgment_number}/pdf`}
              className="btn-primary shrink-0"
            >
              <Download className="w-4 h-4" />
              Download Acknowledgment PDF
            </a>
          </div>
        </AlertBox>
      )}

      {/* Stepper */}
      <div className="card p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-[680px] gap-2">
          {STEPS.map((s) => {
            const done = step > s.id || Boolean(submittedAck);
            const active = step === s.id && !submittedAck;
            return (
              <div key={s.id} className="flex-1 flex flex-col items-center text-center">
                <div
                  className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center border-2 transition ${
                    done
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : active
                      ? 'bg-[#0f3d7a] border-[#0f3d7a] text-white'
                      : 'bg-white border-slate-300 text-slate-500'
                  }`}
                >
                  {done ? <CheckCircle2 className="w-4 h-4" /> : s.id}
                </div>
                <span
                  className={`text-[11px] mt-1.5 font-semibold ${
                    active ? 'text-[#0f3d7a]' : done ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                >
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {error && <AlertBox type="error" title="Action Needed">{error}</AlertBox>}
      {successBanner && <AlertBox type="success">{successBanner}</AlertBox>}

      {/* Submitted Confirmation Card */}
      {submittedAck ? (
        <div className="card p-6 space-y-4 border-2 border-emerald-500">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <FileCheck2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">
                ITR Submitted &amp; E-Verified Successfully!
              </h3>
              <p className="text-sm text-slate-600">
                Acknowledgment Number:{' '}
                <span className="font-mono font-bold text-[#0f3d7a]">
                  {submittedAck.acknowledgment_number}
                </span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-slate-50 p-4 rounded-xl text-sm">
            <div>
              <div className="text-xs text-slate-500">ITR Form</div>
              <div className="font-bold">{submittedAck.itr_form}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Tax Regime</div>
              <div className="font-bold">
                {submittedAck.tax_regime === 'old' ? 'Old Regime' : 'New Regime'}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Declared Income</div>
              <div className="font-bold">{formatINR(submittedAck.declared_income)}</div>
            </div>
            <div>
              <div className="text-xs text-slate-500">
                {submittedAck.refund_amount > 0 ? 'Expected Refund' : 'Net Payable'}
              </div>
              <div className="font-bold text-emerald-700">
                {submittedAck.refund_amount > 0
                  ? formatINR(submittedAck.refund_amount)
                  : formatINR(submittedAck.net_tax_payable)}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <a
              href={`/api/itr/acknowledgment/${submittedAck.acknowledgment_number}/pdf`}
              className="btn-primary"
            >
              <Download className="w-4 h-4" />
              Download Acknowledgment PDF
            </a>
          </div>
        </div>
      ) : (
        /* Wizard Step Body */
        <div className="card p-6 space-y-6">
          {/* STEP 1: Personal Information */}
          {step === 1 && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">Step 1: Personal Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Full Name</label>
                  <input
                    value={profile.full_name}
                    onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">PAN</label>
                  <input
                    value={profile.pan}
                    maxLength={10}
                    onChange={(e) => setProfile({ ...profile, pan: e.target.value.toUpperCase() })}
                    className="input-field font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="label-text">Date of Birth</label>
                  <input
                    type="date"
                    value={profile.dob}
                    onChange={(e) => setProfile({ ...profile, dob: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Residential Status</label>
                  <select
                    value={profile.residential_status}
                    onChange={(e) => setProfile({ ...profile, residential_status: e.target.value })}
                    className="input-field"
                  >
                    <option value="Resident (ROR)">Resident (ROR)</option>
                    <option value="Resident but Not Ordinarily Resident (RNOR)">
                      Resident but Not Ordinarily Resident (RNOR)
                    </option>
                    <option value="Non-Resident (NRI)">Non-Resident (NRI)</option>
                  </select>
                </div>
                <div>
                  <label className="label-text">Mobile Number</label>
                  <input
                    value={profile.mobile}
                    maxLength={10}
                    onChange={(e) => setProfile({ ...profile, mobile: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Email</label>
                  <input
                    value={profile.email}
                    onChange={(e) => setProfile({ ...profile, email: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Income Details */}
          {step === 2 && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">Step 2: Income Details &amp; Eligibility Flags</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="label-text">Salary Income (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={income.salary_income}
                    onChange={(e) => setIncome({ ...income, salary_income: Number(e.target.value) || 0 })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">House Property Income (₹)</label>
                  <input
                    type="number"
                    value={income.house_property_income}
                    onChange={(e) =>
                      setIncome({ ...income, house_property_income: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Business / Profession (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={income.business_income}
                    onChange={(e) =>
                      setIncome({ ...income, business_income: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Capital Gains (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={income.capital_gains}
                    onChange={(e) =>
                      setIncome({ ...income, capital_gains: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Other Sources (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={income.other_income}
                    onChange={(e) =>
                      setIncome({ ...income, other_income: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">TDS + Advance Tax Paid (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={income.tds_paid}
                    onChange={(e) => setIncome({ ...income, tds_paid: Number(e.target.value) || 0 })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-sm">
                <div className="font-semibold text-slate-800">ITR Form Eligibility Checks</div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={income.is_presumptive_business}
                      onChange={(e) =>
                        setIncome({ ...income, is_presumptive_business: e.target.checked })
                      }
                    />
                    Presumptive Business / Profession (Sec 44AD / 44ADA)
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={income.hasForeignAssetsOrIncome}
                      onChange={(e) =>
                        setIncome({ ...income, hasForeignAssetsOrIncome: e.target.checked })
                      }
                    />
                    Hold Foreign Assets / Foreign Income
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={income.isDirectorOrUnlistedEquity}
                      onChange={(e) =>
                        setIncome({ ...income, isDirectorOrUnlistedEquity: e.target.checked })
                      }
                    />
                    Director in a Company / Unlisted Equity Shares
                  </label>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-600">House Properties:</span>
                    <select
                      value={income.house_property_count}
                      onChange={(e) =>
                        setIncome({ ...income, house_property_count: Number(e.target.value) })
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      <option value={0}>0</option>
                      <option value={1}>1</option>
                      <option value={2}>2+</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Deductions */}
          {step === 3 && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">Step 3: Deductions (Chapter VI-A)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Section 80C (Max ₹1,50,000)</label>
                  <input
                    type="number"
                    min="0"
                    max="150000"
                    value={deductions.section_80c}
                    onChange={(e) =>
                      setDeductions({ ...deductions, section_80c: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Section 80D Health Insurance (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={deductions.section_80d}
                    onChange={(e) =>
                      setDeductions({ ...deductions, section_80d: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Section 80G Donations (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={deductions.section_80g}
                    onChange={(e) =>
                      setDeductions({ ...deductions, section_80g: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Other Deductions (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={deductions.other_deductions}
                    onChange={(e) =>
                      setDeductions({ ...deductions, other_deductions: Number(e.target.value) || 0 })
                    }
                    className="input-field"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Tax Calculation & ITR Form Recommendation */}
          {step === 4 && comparison && itrRecommendation && (
            <div className="space-y-5">
              <h3 className="text-base font-bold text-slate-900">
                Step 4: Tax Computation &amp; Automatic ITR Form Recommendation
              </h3>

              <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
                <div className="text-xs font-bold uppercase text-[#0f3d7a]">
                  Recommended ITR Form: {itrRecommendation.formTitle}
                </div>
                <p className="text-sm text-blue-950 mt-1">{itrRecommendation.summaryReason}</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {itrRecommendation.checks.map((c, idx) => (
                    <span
                      key={idx}
                      className="text-xs bg-white border border-blue-200 text-blue-900 px-2.5 py-1 rounded-full font-medium"
                    >
                      ✓ {c.rule}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="font-bold text-slate-800">Old Tax Regime</div>
                  <div className="text-2xl font-extrabold text-slate-900 mt-1">
                    {formatINR(comparison.oldRegime.finalTaxLiability)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Taxable Income: {formatINR(comparison.oldRegime.taxableIncome)} | Deductions:{' '}
                    {formatINR(comparison.oldRegime.deductionSummary.totalDeductions)}
                  </div>
                </div>
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50">
                  <div className="font-bold text-slate-800">New Tax Regime</div>
                  <div className="text-2xl font-extrabold text-[#0f3d7a] mt-1">
                    {formatINR(comparison.newRegime.finalTaxLiability)}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Taxable Income: {formatINR(comparison.newRegime.taxableIncome)} | Deductions:{' '}
                    {formatINR(comparison.newRegime.deductionSummary.totalDeductions)}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Bank Account Details */}
          {step === 5 && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Step 5: Bank Account Verification (For Refund Credit)
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="label-text">Bank Name</label>
                  <input
                    value={bank.bank_name}
                    onChange={(e) => setBank({ ...bank, bank_name: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="label-text">Account Number</label>
                  <input
                    value={bank.account_number}
                    onChange={(e) => setBank({ ...bank, account_number: e.target.value })}
                    className="input-field font-mono"
                  />
                </div>
                <div>
                  <label className="label-text">IFSC Code</label>
                  <input
                    value={bank.ifsc_code}
                    maxLength={11}
                    onChange={(e) => setBank({ ...bank, ifsc_code: e.target.value.toUpperCase() })}
                    className="input-field font-mono uppercase"
                  />
                </div>
                <div>
                  <label className="label-text">Account Type</label>
                  <select
                    value={bank.account_type}
                    onChange={(e) => setBank({ ...bank, account_type: e.target.value })}
                    className="input-field"
                  >
                    <option value="Savings">Savings</option>
                    <option value="Current">Current</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Tax Regime & ITR Form Selection */}
          {step === 6 && comparison && itrRecommendation && (
            <div className="space-y-5">
              <h3 className="text-base font-bold text-slate-900">
                Step 6: Select Tax Regime &amp; Confirm ITR Form
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {['new', 'old'].map((r) => {
                  const res = r === 'old' ? comparison.oldRegime : comparison.newRegime;
                  const isRec = comparison.recommendedRegime === r;
                  const selected = taxRegime === r;
                  return (
                    <button
                      type="button"
                      key={r}
                      onClick={() => setTaxRegime(r)}
                      className={`text-left p-4 rounded-xl border-2 transition ${
                        selected
                          ? 'border-[#0f3d7a] bg-blue-50/60'
                          : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-900">{res.regimeName}</span>
                        {isRec && <StatusBadge status="Recommended" />}
                      </div>
                      <div className="text-xl font-extrabold text-[#0f3d7a] mt-2">
                        Tax: {formatINR(res.finalTaxLiability)}
                      </div>
                      <div className="text-xs text-slate-600 mt-1">
                        {res.refundAmount > 0
                          ? `Expected Refund: ${formatINR(res.refundAmount)}`
                          : `Net Payable: ${formatINR(res.netTaxPayable)}`}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div>
                <label className="label-text">
                  ITR Form (System Recommended: {itrRecommendation.recommendedForm})
                </label>
                <select
                  value={itrForm}
                  onChange={(e) => setItrForm(e.target.value)}
                  className="input-field max-w-md"
                >
                  {itrRecommendation.formGuide.map((fg) => (
                    <option key={fg.form} value={fg.form}>
                      {fg.title} — {fg.eligibleFor.slice(0, 65)}...
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-500 mt-1.5">{itrRecommendation.summaryReason}</p>
              </div>
            </div>
          )}

          {/* STEP 7: Return Preview */}
          {step === 7 && activeComputed && (
            <div className="space-y-4">
              <h3 className="text-base font-bold text-slate-900">
                Step 7: Complete Return Preview Before E-Verification
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-[#0f3d7a]">Taxpayer &amp; Bank</div>
                  <div>Name: {profile.full_name}</div>
                  <div>PAN: <span className="font-mono">{profile.pan}</span></div>
                  <div>Status: {profile.residential_status}</div>
                  <div>
                    Bank: {bank.bank_name} ({bank.account_number} / {bank.ifsc_code})
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="font-bold text-[#0f3d7a]">Return Summary ({assessmentYear})</div>
                  <div>ITR Form: <strong>{itrForm}</strong></div>
                  <div>Selected Regime: <strong>{activeComputed.regimeName}</strong></div>
                  <div>Gross Income: {formatINR(activeComputed.incomeSummary.grossTotalIncome)}</div>
                  <div>Total Deductions: {formatINR(activeComputed.deductionSummary.totalDeductions)}</div>
                  <div>Tax Liability: {formatINR(activeComputed.finalTaxLiability)}</div>
                  <div>Tax Paid (TDS/Adv): {formatINR(activeComputed.taxesPaid.totalTaxPaid)}</div>
                  <div className="font-bold text-emerald-700">
                    {activeComputed.refundAmount > 0
                      ? `Refund Due: ${formatINR(activeComputed.refundAmount)}`
                      : `Net Payable: ${formatINR(activeComputed.netTaxPayable)}`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 8: E-Verification & Final Submission */}
          {step === 8 && (
            <div className="space-y-5">
              <h3 className="text-base font-bold text-slate-900">
                Step 8: Simulated E-Verification &amp; Final Submission
              </h3>

              <AlertBox type="info" title="Simulated Government E-Verification">
                Actual Aadhaar UIDAI OTP and Bank EVC APIs are simulated for this academic prototype.
              </AlertBox>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setVerifyMethod('Aadhaar OTP (Simulated)');
                    setIsVerified(false);
                  }}
                  className={`p-4 rounded-xl border-2 text-left flex items-start gap-3 ${
                    verifyMethod.includes('Aadhaar')
                      ? 'border-[#0f3d7a] bg-blue-50/50'
                      : 'border-slate-200'
                  }`}
                >
                  <KeyRound className="w-5 h-5 text-[#0f3d7a] mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Aadhaar OTP (Simulated)</div>
                    <div className="text-xs text-slate-500">
                      Generate a backend Demo OTP and enter it to verify.
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setVerifyMethod('Net Banking EVC (Simulated)');
                    setIsVerified(false);
                  }}
                  className={`p-4 rounded-xl border-2 text-left flex items-start gap-3 ${
                    verifyMethod.includes('Net Banking')
                      ? 'border-[#0f3d7a] bg-blue-50/50'
                      : 'border-slate-200'
                  }`}
                >
                  <Landmark className="w-5 h-5 text-[#0f3d7a] mt-0.5" />
                  <div>
                    <div className="font-bold text-slate-900">Net Banking (Simulated)</div>
                    <div className="text-xs text-slate-500">
                      Simulate instant EVC verification through pre-validated bank login.
                    </div>
                  </div>
                </button>
              </div>

              {verifyMethod.includes('Aadhaar') ? (
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleGenerateOtp}
                      disabled={busy || Boolean(alreadySubmitted)}
                      className="btn-secondary"
                    >
                      Generate Demo OTP
                    </button>
                    {demoOtp && (
                      <div className="px-3.5 py-2 rounded-lg bg-amber-100 border border-amber-300 text-amber-950 text-sm font-bold flex items-center gap-2">
                        <Info className="w-4 h-4" />
                        Demo OTP: <span className="font-mono tracking-widest text-base">{demoOtp}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-end gap-3">
                    <div className="w-60">
                      <label className="label-text">Enter 6-Digit Demo OTP</label>
                      <input
                        value={enteredOtp}
                        maxLength={6}
                        onChange={(e) => setEnteredOtp(e.target.value)}
                        placeholder="Enter Demo OTP"
                        className="input-field font-mono"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleVerify}
                      disabled={busy || !enteredOtp || Boolean(alreadySubmitted)}
                      className="btn-primary"
                    >
                      <ShieldCheck className="w-4 h-4" />
                      Verify OTP
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-4">
                  <div className="max-w-sm">
                    <label className="label-text">Select Bank for Simulated EVC</label>
                    <select
                      value={netBankName}
                      onChange={(e) => setNetBankName(e.target.value)}
                      className="input-field"
                    >
                      <option value="State Bank of India">State Bank of India</option>
                      <option value="HDFC Bank">HDFC Bank</option>
                      <option value="ICICI Bank">ICICI Bank</option>
                      <option value="Axis Bank">Axis Bank</option>
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={handleVerify}
                    disabled={busy || Boolean(alreadySubmitted)}
                    className="btn-primary"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Confirm Simulated Net Banking Verification
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                <div className="text-sm">
                  Verification Status:{' '}
                  <StatusBadge status={isVerified ? 'Verified' : 'Pending Verification'} />
                </div>
                <button
                  type="button"
                  onClick={handleFinalSubmit}
                  disabled={!isVerified || busy || Boolean(alreadySubmitted)}
                  className="btn-primary bg-emerald-700 hover:bg-emerald-800"
                >
                  <FileCheck2 className="w-4 h-4" />
                  {busy ? 'Submitting Return...' : 'Submit Verified ITR'}
                </button>
              </div>
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="flex items-center justify-between pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={handlePrev}
              disabled={step === 1 || busy}
              className="btn-secondary"
            >
              <ChevronLeft className="w-4 h-4" />
              Previous
            </button>
            {step < 8 && (
              <button
                type="button"
                onClick={handleNext}
                disabled={busy}
                className="btn-primary"
              >
                {busy ? 'Saving Step...' : 'Save & Next'}
                <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
