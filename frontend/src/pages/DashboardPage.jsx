import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileUp,
  Wallet,
  Calculator,
  Scale,
  FileCheck2,
  RefreshCw,
  CheckCircle2,
  Clock,
  TrendingUp,
  IndianRupee,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear, ASSESSMENT_YEARS } from '../context/TaxYearContext';
import { StatusBadge, AlertBox } from '../components/StatusBadge';

const PIE_COLORS = ['#0f3d7a', '#2563eb', '#0ea5e9', '#10b981', '#f59e0b'];

export default function DashboardPage() {
  const { assessmentYear, setAssessmentYear, refreshTick } = useTaxYear();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get('/dashboard', { params: { assessmentYear } });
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
  }, [assessmentYear, refreshTick]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white rounded-xl border border-slate-200 animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return <AlertBox type="error" title="Unable to load dashboard">{error}</AlertBox>;
  }

  const { taxpayer, financialYear, summary, incomeBreakdown, regimeComparisonChart, filingProgress, disclaimer } = data;
  const nonZeroIncome = incomeBreakdown.filter((i) => i.value > 0);

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="card p-5 sm:p-6 bg-gradient-to-r from-[#0f3d7a] to-[#1e5bb8] text-white border-0">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-wider text-blue-200 font-semibold">
              Taxpayer Overview • {financialYear} ({assessmentYear})
            </div>
            <h2 className="text-2xl font-bold mt-1">
              Welcome back, {taxpayer?.full_name || 'Taxpayer'}
            </h2>
            <p className="text-sm text-blue-100 mt-1">
              PAN: <span className="font-mono font-semibold text-white">{taxpayer?.pan}</span> • Recommended ITR Form:{' '}
              <span className="font-semibold text-white">{summary.recommendedItrForm}</span> • Optimal Regime:{' '}
              <span className="font-semibold text-amber-300">{summary.recommendedRegime}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="bg-white/10 backdrop-blur rounded-lg px-3 py-2 border border-white/20">
              <label htmlFor="dash-ay" className="block text-[11px] text-blue-100 font-medium">
                Select FY / AY
              </label>
              <select
                id="dash-ay"
                value={assessmentYear}
                onChange={(e) => setAssessmentYear(e.target.value)}
                className="bg-transparent text-sm font-bold text-white focus:outline-none cursor-pointer"
              >
                {ASSESSMENT_YEARS.map((ay) => (
                  <option key={ay.value} value={ay.value} className="text-slate-900">
                    {ay.label}
                  </option>
                ))}
              </select>
            </div>
            <Link
              to="/file-itr"
              className="px-4 py-2.5 rounded-lg bg-white text-[#0f3d7a] text-sm font-bold hover:bg-blue-50 transition"
            >
              Start / Continue ITR Filing
            </Link>
          </div>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Annual Income</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatINR(summary.totalAnnualIncome)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Gross income across all 5 heads</div>
        </div>

        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">Total Deductions</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {formatINR(summary.totalDeductions)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Under {summary.recommendedRegime}
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">Estimated Tax Liability</div>
          <div className="text-2xl font-bold text-[#0f3d7a] mt-1">
            {formatINR(summary.estimatedTaxLiability)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Taxable Income: {formatINR(summary.taxableIncome)}
          </div>
        </div>

        <div className="card p-4">
          <div className="text-xs font-semibold text-slate-500 uppercase">Tax Already Paid (TDS)</div>
          <div className="text-2xl font-bold text-emerald-700 mt-1">
            {formatINR(summary.taxAlreadyPaid)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            TDS, Advance & Self-Assessment Tax
          </div>
        </div>
      </div>

      {/* Settlement & Status Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">
              {summary.expectedRefund > 0 ? 'Expected Refund' : 'Additional Tax Payable'}
            </div>
            <div
              className={`text-xl font-bold mt-1 ${
                summary.expectedRefund > 0 ? 'text-emerald-700' : summary.additionalTaxPayable > 0 ? 'text-amber-700' : 'text-slate-800'
              }`}
            >
              {summary.expectedRefund > 0
                ? formatINR(summary.expectedRefund)
                : formatINR(summary.additionalTaxPayable)}
            </div>
          </div>
          <div className="w-10 h-10 rounded-full bg-blue-50 text-[#0f3d7a] flex items-center justify-center">
            <IndianRupee className="w-5 h-5" />
          </div>
        </div>

        <div className="card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">Current ITR Filing Status</div>
            <div className="mt-1.5">
              <StatusBadge status={summary.filingStatus} />
            </div>
            {summary.acknowledgmentNumber && (
              <div className="text-xs text-slate-500 font-mono mt-1">
                Ack: {summary.acknowledgmentNumber}
              </div>
            )}
          </div>
          <div className="w-10 h-10 rounded-full bg-blue-50 text-[#0f3d7a] flex items-center justify-center">
            <FileCheck2 className="w-5 h-5" />
          </div>
        </div>

        <div className="card p-4 flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500 uppercase">Refund Status</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">{summary.refundStatus}</div>
            <Link to="/refund-tracking" className="text-xs text-blue-700 hover:underline font-medium">
              View tracking timeline →
            </Link>
          </div>
          <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card p-5">
        <h3 className="text-sm font-bold text-slate-800 uppercase tracking-wide mb-3">
          Quick Actions
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <Link
            to="/form16"
            className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition text-center"
          >
            <FileUp className="w-5 h-5 text-[#0f3d7a]" />
            <span className="text-xs font-semibold text-slate-800">Upload Form 16</span>
          </Link>
          <Link
            to="/income-deductions"
            className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition text-center"
          >
            <Wallet className="w-5 h-5 text-[#0f3d7a]" />
            <span className="text-xs font-semibold text-slate-800">Enter Income Details</span>
          </Link>
          <Link
            to="/tax-calculator"
            className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition text-center"
          >
            <Calculator className="w-5 h-5 text-[#0f3d7a]" />
            <span className="text-xs font-semibold text-slate-800">Calculate Tax</span>
          </Link>
          <Link
            to="/regime-comparison"
            className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition text-center"
          >
            <Scale className="w-5 h-5 text-[#0f3d7a]" />
            <span className="text-xs font-semibold text-slate-800">Compare Tax Regimes</span>
          </Link>
          <Link
            to="/file-itr"
            className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition text-center"
          >
            <FileCheck2 className="w-5 h-5 text-[#0f3d7a]" />
            <span className="text-xs font-semibold text-slate-800">File ITR</span>
          </Link>
          <Link
            to="/refund-tracking"
            className="flex flex-col items-center justify-center gap-2 p-3.5 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50/60 transition text-center"
          >
            <RefreshCw className="w-5 h-5 text-[#0f3d7a]" />
            <span className="text-xs font-semibold text-slate-800">Track Refund</span>
          </Link>
        </div>
      </div>

      {/* Filing Progress + Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Progress Checklist */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-bold text-slate-900">ITR Filing Progress</h3>
            <span className="text-xs font-bold text-[#0f3d7a]">
              {filingProgress.completedSteps}/{filingProgress.totalSteps} Completed ({filingProgress.percentage}%)
            </span>
          </div>
          <div className="w-full bg-slate-100 rounded-full h-2.5 mb-4 overflow-hidden">
            <div
              className="bg-[#0f3d7a] h-2.5 rounded-full transition-all duration-500"
              style={{ width: `${filingProgress.percentage}%` }}
            />
          </div>
          <ul className="space-y-2.5">
            {filingProgress.steps.map((step) => (
              <li
                key={step.key}
                className="flex items-center gap-2.5 text-sm"
              >
                {step.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <Clock className="w-4 h-4 text-amber-500 shrink-0" />
                )}
                <span className={step.completed ? 'text-slate-800 font-medium' : 'text-slate-500'}>
                  {step.label}
                </span>
              </li>
            ))}
          </ul>
        </div>

        {/* Regime Comparison Bar Chart */}
        <div className="card p-5">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-base font-bold text-slate-900">Old vs New Tax Liability</h3>
            <Link to="/regime-comparison" className="text-xs text-blue-700 font-semibold hover:underline">
              Full Analysis →
            </Link>
          </div>
          <p className="text-xs text-slate-500 mb-3">
            Recommended: <strong>{summary.recommendedRegime}</strong> (saves {formatINR(summary.taxSavings)})
          </p>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regimeComparisonChart}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="regime" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v) => formatINR(v)} />
                <Bar dataKey="taxLiability" name="Tax Liability" fill="#0f3d7a" radius={[6, 6, 0, 0]} />
                <Bar dataKey="deductions" name="Deductions" fill="#60a5fa" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Income Breakdown Pie Chart */}
        <div className="card p-5">
          <h3 className="text-base font-bold text-slate-900 mb-1">Income Composition</h3>
          <p className="text-xs text-slate-500 mb-3">Distribution across active income heads</p>
          {nonZeroIncome.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-sm text-slate-500">
              No income recorded for {assessmentYear}.
            </div>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={nonZeroIncome}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={45}
                    outerRadius={75}
                    paddingAngle={3}
                  >
                    {nonZeroIncome.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v) => formatINR(v)} />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Prototype Simulation Disclaimer */}
      <div className="flex items-start gap-2.5 text-xs text-slate-500 bg-white border border-slate-200 rounded-xl p-3.5">
        <AlertCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
        <span>{disclaimer}</span>
      </div>
    </div>
  );
}
