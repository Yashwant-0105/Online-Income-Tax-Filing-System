import React, { useEffect, useState } from 'react';
import { FileUp, Download, CheckCircle2, AlertTriangle, FileText } from 'lucide-react';
import { api, formatINR, extractErrorMessage } from '../api/client';
import { useTaxYear, ASSESSMENT_YEARS } from '../context/TaxYearContext';
import { AlertBox, StatusBadge } from '../components/StatusBadge';

export default function Form16Page() {
  const { assessmentYear, triggerRefresh } = useTaxYear();
  const [selectedFile, setSelectedFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [uploadResult, setUploadResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [statusMsg, setStatusMsg] = useState(null);

  const [reviewForm, setReviewForm] = useState({
    documentId: null,
    assessmentYear: assessmentYear,
    employerName: '',
    employerTan: '',
    employeePan: '',
    salaryIncome: 0,
    allowances: 0,
    exemptions: 0,
    deductions80C: 0,
    deductions80D: 0,
    totalDeductions: 0,
    tdsDeducted: 0,
  });

  const fetchHistory = async () => {
    try {
      const res = await api.get('/documents');
      setHistory(res.data.documents || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const handleFileChange = (e) => {
    setStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      setStatusMsg({ type: 'error', text: 'Invalid file format. Please select a valid PDF (.pdf) file.' });
      setSelectedFile(null);
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setStatusMsg({ type: 'error', text: 'File size exceeds 5 MB limit.' });
      setSelectedFile(null);
      return;
    }
    setSelectedFile(file);
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!selectedFile) {
      setStatusMsg({ type: 'error', text: 'Please choose a Form 16 PDF file first.' });
      return;
    }
    setUploading(true);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      formData.append('form16', selectedFile);
      formData.append('assessmentYear', assessmentYear);

      const res = await api.post('/documents/form16', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const data = res.data;
      setUploadResult(data);
      setReviewForm({
        documentId: data.documentId,
        assessmentYear: data.extractedData.assessmentYear || assessmentYear,
        employerName: data.extractedData.employerName || '',
        employerTan: data.extractedData.employerTan || '',
        employeePan: data.extractedData.employeePan || '',
        salaryIncome: data.extractedData.salaryIncome || 0,
        allowances: data.extractedData.allowances || 0,
        exemptions: data.extractedData.exemptions || 0,
        deductions80C: data.extractedData.deductions80C || 0,
        deductions80D: data.extractedData.deductions80D || 0,
        totalDeductions: data.extractedData.totalDeductions || 0,
        tdsDeducted: data.extractedData.tdsDeducted || 0,
      });

      setStatusMsg({
        type: data.isScannedFallback ? 'warning' : 'success',
        text: data.message,
      });
      fetchHistory();
    } catch (err) {
      setStatusMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setUploading(false);
    }
  };

  const handleApplyToReturn = async (e) => {
    e.preventDefault();
    setSavingManual(true);
    setStatusMsg(null);
    try {
      const res = await api.post('/documents/form16/apply', reviewForm);
      setStatusMsg({ type: 'success', text: res.data.message });
      triggerRefresh();
      fetchHistory();
    } catch (err) {
      setStatusMsg({ type: 'error', text: extractErrorMessage(err) });
    } finally {
      setSavingManual(false);
    }
  };

  const handleField = (e) => {
    const { name, value } = e.target;
    const numericFields = [
      'salaryIncome',
      'allowances',
      'exemptions',
      'deductions80C',
      'deductions80D',
      'totalDeductions',
      'tdsDeducted',
    ];
    setReviewForm((prev) => ({
      ...prev,
      [name]: numericFields.includes(name) ? Number(value) || 0 : value,
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Form 16 PDF Upload & Auto-Fill</h2>
          <p className="text-sm text-slate-600 mt-1">
            Upload your employer-issued Form 16 PDF to extract salary, allowances, deductions, and TDS automatically. Review values before saving to your tax return.
          </p>
        </div>
        <a
          href="/api/documents/sample-form16"
          download="Sample_Form16_AY2026-27.pdf"
          className="btn-secondary shrink-0"
        >
          <Download className="w-4 h-4 text-[#0f3d7a]" />
          Download Sample Form 16 PDF
        </a>
      </div>

      {statusMsg && (
        <AlertBox
          type={statusMsg.type}
          title={
            statusMsg.type === 'success'
              ? 'Success'
              : statusMsg.type === 'warning'
              ? 'Manual Review / Fallback Required'
              : 'Upload Error'
          }
        >
          {statusMsg.text}
        </AlertBox>
      )}

      {/* Upload Box */}
      <form onSubmit={handleUpload} className="card p-6">
        <h3 className="text-base font-bold text-slate-900 mb-3">1. Select & Parse Form 16 PDF</h3>
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-4">
          <label className="flex-1 flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-6 bg-slate-50 hover:border-blue-500 hover:bg-blue-50/40 cursor-pointer transition">
            <FileUp className="w-8 h-8 text-[#0f3d7a] mb-2" />
            <span className="text-sm font-semibold text-slate-800">
              {selectedFile ? selectedFile.name : 'Click to choose Form 16 PDF (Max 5 MB)'}
            </span>
            <span className="text-xs text-slate-500 mt-1">
              Supports digital text-based PDFs; scanned PDFs trigger manual fallback
            </span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
          <button type="submit" disabled={uploading || !selectedFile} className="btn-primary md:self-stretch md:px-6">
            <FileUp className="w-4 h-4" />
            {uploading ? 'Parsing PDF...' : 'Upload & Extract'}
          </button>
        </div>

        {uploadResult?.mismatches?.length > 0 && (
          <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <div className="font-bold flex items-center gap-2 mb-1">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              Mismatches Detected Against Profile / AIS
            </div>
            <ul className="list-disc pl-5 space-y-1">
              {uploadResult.mismatches.map((m, idx) => (
                <li key={idx}>{m}</li>
              ))}
            </ul>
          </div>
        )}
      </form>

      {/* Review / Edit / Manual Fallback Form */}
      <form onSubmit={handleApplyToReturn} className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              2. Review, Edit or Manually Enter Form 16 Details
            </h3>
            <p className="text-xs text-slate-500">
              If your PDF is scanned or partially extracted, update the fields below and click Apply to auto-fill your return.
            </p>
          </div>
          {uploadResult && (
            <StatusBadge status={uploadResult.isScannedFallback ? 'Manual Fallback' : 'Extracted'} />
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="label-text">Assessment Year</label>
            <select
              name="assessmentYear"
              value={reviewForm.assessmentYear}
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
            <label className="label-text">Employer Name</label>
            <input
              name="employerName"
              value={reviewForm.employerName}
              onChange={handleField}
              placeholder="e.g., Apex Tech Solutions Pvt. Ltd."
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Employer TAN</label>
            <input
              name="employerTan"
              value={reviewForm.employerTan}
              onChange={handleField}
              placeholder="e.g., BLRA12345F"
              className="input-field font-mono uppercase"
            />
          </div>

          <div>
            <label className="label-text">Gross Salary Income (₹)</label>
            <input
              type="number"
              min="0"
              name="salaryIncome"
              value={reviewForm.salaryIncome}
              onChange={handleField}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Allowances (₹)</label>
            <input
              type="number"
              min="0"
              name="allowances"
              value={reviewForm.allowances}
              onChange={handleField}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Exemptions u/s 10 (₹)</label>
            <input
              type="number"
              min="0"
              name="exemptions"
              value={reviewForm.exemptions}
              onChange={handleField}
              className="input-field"
            />
          </div>

          <div>
            <label className="label-text">Section 80C Deductions (₹)</label>
            <input
              type="number"
              min="0"
              name="deductions80C"
              value={reviewForm.deductions80C}
              onChange={handleField}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Section 80D Deductions (₹)</label>
            <input
              type="number"
              min="0"
              name="deductions80D"
              value={reviewForm.deductions80D}
              onChange={handleField}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">TDS Deducted by Employer (₹)</label>
            <input
              type="number"
              min="0"
              name="tdsDeducted"
              value={reviewForm.tdsDeducted}
              onChange={handleField}
              className="input-field font-semibold"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="text-xs text-slate-500">
            Net Salary after Sec 10 Exemptions:{' '}
            <strong className="text-slate-900">
              {formatINR(Math.max(0, reviewForm.salaryIncome - reviewForm.exemptions))}
            </strong>
          </div>
          <button type="submit" disabled={savingManual} className="btn-primary">
            <CheckCircle2 className="w-4 h-4" />
            {savingManual ? 'Saving & Auto-Filling...' : 'Save & Auto-Fill Return'}
          </button>
        </div>
      </form>

      {/* Extracted Raw Preview if available */}
      {uploadResult?.extractedTextPreview && (
        <div className="card p-5">
          <h4 className="text-sm font-bold text-slate-800 mb-2 flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#0f3d7a]" />
            Extracted PDF Text Preview
          </h4>
          <pre className="text-xs bg-slate-900 text-slate-100 rounded-lg p-3 overflow-x-auto max-h-48 whitespace-pre-wrap">
            {uploadResult.extractedTextPreview}
          </pre>
        </div>
      )}

      {/* Upload History */}
      <div className="card p-5">
        <h3 className="text-base font-bold text-slate-900 mb-3">Uploaded Form 16 History</h3>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500">No Form 16 documents uploaded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs uppercase text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">File Name</th>
                  <th className="py-2.5 px-3">AY</th>
                  <th className="py-2.5 px-3">Employer</th>
                  <th className="py-2.5 px-3">Salary</th>
                  <th className="py-2.5 px-3">TDS</th>
                  <th className="py-2.5 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((doc) => (
                  <tr key={doc.id}>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{doc.original_filename}</td>
                    <td className="py-2.5 px-3">{doc.assessment_year}</td>
                    <td className="py-2.5 px-3">{doc.employer_name || '-'}</td>
                    <td className="py-2.5 px-3">{formatINR(doc.extracted_salary)}</td>
                    <td className="py-2.5 px-3">{formatINR(doc.extracted_tds)}</td>
                    <td className="py-2.5 px-3">
                      <StatusBadge status={doc.applied_to_income ? 'Applied' : 'Parsed'} />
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
