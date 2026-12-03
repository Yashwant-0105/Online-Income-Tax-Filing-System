/**
 * Form 16 PDF Parser Service (SRS 3.2.2.1)
 * ----------------------------------------
 * Reads text from uploaded Form 16 PDFs using pdfjs-dist and extracts
 * Employer Name, Employer TAN, Employee PAN, Assessment Year,
 * Salary Income, Allowances, Exemptions, Deductions, and TDS Deducted.
 * Detects scanned/image-only PDFs and signals fallback manual entry.
 */

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

function parseAmount(str) {
  if (!str) return 0;
  const cleaned = String(str).replace(/,/g, '').replace(/[^\d.]/g, '');
  const val = parseFloat(cleaned);
  return Number.isFinite(val) ? Math.round(val) : 0;
}

function matchFirstAmount(text, patterns) {
  for (const regex of patterns) {
    const match = text.match(regex);
    if (match && match[1]) {
      return parseAmount(match[1]);
    }
  }
  return 0;
}

async function extractTextWithPdfJs(filePath) {
  const pdfjsPath = require.resolve('pdfjs-dist/legacy/build/pdf.mjs');
  const pdfjsLib = await import(pathToFileURL(pdfjsPath).href);

  // Set workerSrc explicitly for Node.js environments
  const workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
  pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;

  const data = new Uint8Array(fs.readFileSync(filePath));
  const loadingTask = pdfjsLib.getDocument({
    data,
    verbosity: 0,
    useWorkerFetch: false,
    isEvalSupported: false,
  });

  const pdfDoc = await loadingTask.promise;
  const pageTexts = [];

  for (let p = 1; p <= pdfDoc.numPages; p++) {
    const page = await pdfDoc.getPage(p);
    const content = await page.getTextContent();

    // Group items into lines by rounded Y coordinate so key:value lines stay intact
    const linesMap = new Map();
    for (const item of content.items) {
      if (!item.str) continue;
      const y = Math.round((item.transform?.[5] || 0) / 3) * 3;
      if (!linesMap.has(y)) linesMap.set(y, []);
      linesMap.get(y).push({ x: item.transform?.[4] || 0, str: item.str });
    }

    const sortedYs = Array.from(linesMap.keys()).sort((a, b) => b - a);
    const lines = sortedYs.map((y) =>
      linesMap
        .get(y)
        .sort((a, b) => a.x - b.x)
        .map((i) => i.str)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim()
    );
    pageTexts.push(lines.filter(Boolean).join('\n'));
  }

  return {
    numPages: pdfDoc.numPages,
    text: pageTexts.join('\n\n').trim(),
  };
}

async function parseForm16Pdf(filePath) {
  const parsed = await extractTextWithPdfJs(filePath);
  const rawText = (parsed.text || '').trim();

  // If text length is too short, treat as scanned / image-based PDF
  if (rawText.length < 40) {
    return {
      isScannedFallback: true,
      extractedTextPreview: rawText,
      extractedData: {
        employerName: '',
        employerTan: '',
        employeePan: '',
        assessmentYear: 'AY 2026-27',
        salaryIncome: 0,
        allowances: 0,
        exemptions: 0,
        standardDeduction: 0,
        deductions80C: 0,
        deductions80D: 0,
        totalDeductions: 0,
        tdsDeducted: 0,
      },
      message:
        'Uploaded PDF appears to be scanned or contains no extractable text layer. Please enter Form 16 values manually below.',
    };
  }

  const text = rawText.replace(/\r/g, '');

  // Employer Name
  let employerName = '';
  const empMatch =
    text.match(/Name\s*(?:and\s*address)?\s*of\s*(?:the\s*)?Employer\s*[:\-]\s*([^\n]+)/i) ||
    text.match(/Employer\s*Name\s*[:\-]\s*([^\n]+)/i);
  if (empMatch && empMatch[1]) {
    employerName = empMatch[1].trim();
  }

  // Employer TAN (4 letters + 5 digits + 1 letter)
  let employerTan = '';
  const tanExplicit = text.match(/(?:TAN\s*(?:of\s*Deductor|of\s*Employer)?\s*[:\-]\s*)([A-Z]{4}[0-9]{5}[A-Z])/i);
  const tanGeneric = text.match(/\b([A-Z]{4}[0-9]{5}[A-Z])\b/);
  if (tanExplicit) employerTan = tanExplicit[1].toUpperCase();
  else if (tanGeneric) employerTan = tanGeneric[1].toUpperCase();

  // Employee PAN (5 letters + 4 digits + 1 letter)
  let employeePan = '';
  const panExplicit = text.match(/(?:PAN\s*(?:of\s*Employee|of\s*Deductee)?\s*[:\-]\s*)([A-Z]{5}[0-9]{4}[A-Z])/i);
  const panGeneric = text.match(/\b([A-Z]{5}[0-9]{4}[A-Z])\b/);
  if (panExplicit) employeePan = panExplicit[1].toUpperCase();
  else if (panGeneric) employeePan = panGeneric[1].toUpperCase();

  // Assessment Year
  let assessmentYear = 'AY 2026-27';
  const ayMatch = text.match(/Assessment\s*Year\s*[:\-]?\s*(?:AY\s*)?(20\d{2}\s*[-–]\s*\d{2,4})/i);
  if (ayMatch && ayMatch[1]) {
    const normalized = ayMatch[1].replace(/\s+/g, '').replace('–', '-');
    assessmentYear = normalized.startsWith('AY') ? normalized : `AY ${normalized}`;
  }

  const salaryIncome = matchFirstAmount(text, [
    /(?:Gross\s*Salary|Salary\s*as\s*per\s*provisions|Salary\s*Income|Total\s*Salary)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
    /1\.\s*Gross\s*Salary[^\d]*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const allowances = matchFirstAmount(text, [
    /(?:Allowances|Perquisites\s*&\s*Allowances|HRA\s*\/\s*Allowances)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const exemptions = matchFirstAmount(text, [
    /(?:Exemptions\s*(?:under\s*Section\s*10|u\/s\s*10)?|Allowances\s*exempt\s*u\/s\s*10)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const standardDeduction = matchFirstAmount(text, [
    /Standard\s*Deduction(?:\s*u\/s\s*16\(ia\))?\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const deductions80C = matchFirstAmount(text, [
    /(?:Deduction\s*u\/s\s*80C|Section\s*80C|80C)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const deductions80D = matchFirstAmount(text, [
    /(?:Deduction\s*u\/s\s*80D|Section\s*80D|80D)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  let totalDeductions = matchFirstAmount(text, [
    /(?:Aggregate\s*of\s*deductible\s*amount\s*under\s*Chapter\s*VI-A|Total\s*Chapter\s*VI-A\s*Deductions|Total\s*Deductions)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);
  if (!totalDeductions && (deductions80C || deductions80D)) {
    totalDeductions = deductions80C + deductions80D;
  }

  const tdsDeducted = matchFirstAmount(text, [
    /(?:Total\s*(?:Amount\s*of\s*)?Tax\s*Deducted\s*(?:at\s*Source)?(?:\s*\(TDS\))?|TDS\s*Deducted|Total\s*TDS\s*Deposited)\s*[:\-]?\s*(?:Rs\.?|INR|₹)?\s*([\d,]+(?:\.\d{1,2})?)/i,
  ]);

  const hasUsefulFields = Boolean(employerName || salaryIncome > 0 || tdsDeducted > 0 || employerTan);

  return {
    isScannedFallback: !hasUsefulFields,
    extractedTextPreview: rawText.slice(0, 1200),
    pageCount: parsed.numPages || 1,
    extractedData: {
      employerName,
      employerTan,
      employeePan,
      assessmentYear,
      salaryIncome,
      allowances,
      exemptions,
      standardDeduction,
      deductions80C,
      deductions80D,
      totalDeductions,
      tdsDeducted,
    },
    message: hasUsefulFields
      ? 'Form 16 PDF parsed successfully. Please review the extracted fields before applying them to your return.'
      : 'PDF text was read, but standard Form 16 fields could not be matched automatically. Please review or enter details manually.',
  };
}

module.exports = { parseForm16Pdf };
