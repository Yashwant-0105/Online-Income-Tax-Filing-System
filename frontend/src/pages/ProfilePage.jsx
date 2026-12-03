import React, { useEffect, useState } from 'react';
import { Save, UserCheck, Building2 } from 'lucide-react';
import { api, extractErrorMessage } from '../api/client';
import { useTaxYear } from '../context/TaxYearContext';
import { AlertBox } from '../components/StatusBadge';

export default function ProfilePage() {
  const { triggerRefresh } = useTaxYear();
  const [form, setForm] = useState({
    full_name: '',
    pan: '',
    dob: '',
    age_category: 'below60',
    residential_status: 'Resident (ROR)',
    mobile: '',
    email: '',
    address: '',
    bank_name: '',
    account_number: '',
    ifsc_code: '',
    account_type: 'Savings',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await api.get('/profile');
        if (res.data.profile) setForm(res.data.profile);
      } catch (err) {
        setStatusMsg({ type: 'error', text: extractErrorMessage(err) });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: name === 'pan' || name === 'ifsc_code' ? value.toUpperCase() : value,
    }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const validateClient = () => {
    const errs = {};
    if (!form.full_name.trim()) errs.full_name = 'Name is required.';
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(form.pan.trim())) {
      errs.pan = 'PAN format must be AAAAA9999A (e.g. ABCDE1234F).';
    }
    if (!form.dob) errs.dob = 'Date of Birth is required.';
    if (!/^[6-9][0-9]{9}$/.test(form.mobile.trim())) {
      errs.mobile = 'Enter a valid 10-digit Indian mobile number.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Enter a valid email address.';
    }
    if (!form.bank_name.trim()) errs.bank_name = 'Bank name is required.';
    if (!/^[0-9]{9,18}$/.test(form.account_number.trim())) {
      errs.account_number = 'Account number must be 9 to 18 digits.';
    }
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(form.ifsc_code.trim())) {
      errs.ifsc_code = 'Valid 11-character IFSC required (e.g. SBIN0001234).';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setStatusMsg(null);
    if (!validateClient()) return;

    setSaving(true);
    try {
      const res = await api.put('/profile', form);
      setForm(res.data.profile);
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

  if (loading) {
    return <div className="card p-6 animate-pulse h-80" />;
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Taxpayer Profile & Bank Details</h2>
        <p className="text-sm text-slate-600 mt-1">
          Manage your personal identification, residential status, contact details, and refund bank account. Changes persist in SQLite and are used across tax calculations and ITR forms.
        </p>
      </div>

      {statusMsg && (
        <AlertBox type={statusMsg.type} title={statusMsg.type === 'success' ? 'Saved' : 'Validation Error'}>
          {statusMsg.text}
        </AlertBox>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Personal Info */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <UserCheck className="w-5 h-5 text-[#0f3d7a]" />
            <h3 className="text-base font-bold text-slate-900">Personal & Contact Information</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label-text" htmlFor="full_name">Full Name (as per PAN)</label>
              <input
                id="full_name"
                name="full_name"
                value={form.full_name}
                onChange={handleChange}
                className="input-field"
              />
              {fieldErrors.full_name && <p className="text-xs text-red-600 mt-1">{fieldErrors.full_name}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="pan">Permanent Account Number (PAN)</label>
              <input
                id="pan"
                name="pan"
                maxLength={10}
                value={form.pan}
                onChange={handleChange}
                className="input-field font-mono uppercase"
                placeholder="ABCDE1234F"
              />
              {fieldErrors.pan && <p className="text-xs text-red-600 mt-1">{fieldErrors.pan}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="dob">Date of Birth</label>
              <input
                id="dob"
                name="dob"
                type="date"
                value={form.dob}
                onChange={handleChange}
                className="input-field"
              />
              {fieldErrors.dob && <p className="text-xs text-red-600 mt-1">{fieldErrors.dob}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="residential_status">Residential Status</label>
              <select
                id="residential_status"
                name="residential_status"
                value={form.residential_status}
                onChange={handleChange}
                className="input-field"
              >
                <option value="Resident (ROR)">Resident &amp; Ordinarily Resident (ROR)</option>
                <option value="Resident but Not Ordinarily Resident (RNOR)">
                  Resident but Not Ordinarily Resident (RNOR)
                </option>
                <option value="Non-Resident (NRI)">Non-Resident (NRI)</option>
              </select>
            </div>

            <div>
              <label className="label-text" htmlFor="mobile">Mobile Number</label>
              <input
                id="mobile"
                name="mobile"
                maxLength={10}
                value={form.mobile}
                onChange={handleChange}
                className="input-field"
              />
              {fieldErrors.mobile && <p className="text-xs text-red-600 mt-1">{fieldErrors.mobile}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="email">Email Address</label>
              <input
                id="email"
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                className="input-field"
              />
              {fieldErrors.email && <p className="text-xs text-red-600 mt-1">{fieldErrors.email}</p>}
            </div>

            <div className="md:col-span-2">
              <label className="label-text" htmlFor="address">Residential Address</label>
              <input
                id="address"
                name="address"
                value={form.address || ''}
                onChange={handleChange}
                className="input-field"
              />
            </div>
          </div>
        </div>

        {/* Bank Details */}
        <div className="card p-6">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
            <Building2 className="w-5 h-5 text-[#0f3d7a]" />
            <h3 className="text-base font-bold text-slate-900">Bank Account Details (For Tax Refunds)</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="label-text" htmlFor="bank_name">Bank Name</label>
              <input
                id="bank_name"
                name="bank_name"
                value={form.bank_name}
                onChange={handleChange}
                className="input-field"
              />
              {fieldErrors.bank_name && <p className="text-xs text-red-600 mt-1">{fieldErrors.bank_name}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="account_number">Account Number</label>
              <input
                id="account_number"
                name="account_number"
                value={form.account_number}
                onChange={handleChange}
                className="input-field font-mono"
              />
              {fieldErrors.account_number && <p className="text-xs text-red-600 mt-1">{fieldErrors.account_number}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="ifsc_code">IFSC Code</label>
              <input
                id="ifsc_code"
                name="ifsc_code"
                maxLength={11}
                value={form.ifsc_code}
                onChange={handleChange}
                className="input-field font-mono uppercase"
              />
              {fieldErrors.ifsc_code && <p className="text-xs text-red-600 mt-1">{fieldErrors.ifsc_code}</p>}
            </div>

            <div>
              <label className="label-text" htmlFor="account_type">Account Type</label>
              <select
                id="account_type"
                name="account_type"
                value={form.account_type || 'Savings'}
                onChange={handleChange}
                className="input-field"
              >
                <option value="Savings">Savings Account</option>
                <option value="Current">Current Account</option>
              </select>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="w-4 h-4" />
            {saving ? 'Saving Changes...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
