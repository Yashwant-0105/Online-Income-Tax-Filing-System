/**
 * Generates sample Form 16 PDFs in sample_data/ for demonstration and testing.
 */
const fs = require('fs');
const path = require('path');
const { generateSampleForm16PdfBuffer } = require('../services/pdfGenerator');

async function main() {
  const outDir = path.join(__dirname, '..', '..', 'sample_data');
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }

  const pdfBuffer = await generateSampleForm16PdfBuffer({
    employerName: 'Apex Tech Solutions Pvt. Ltd.',
    employerTan: 'BLRA12345F',
    employeeName: 'Aarav Sharma',
    employeePan: 'ABCDE1234F',
    assessmentYear: '2026-27',
    grossSalary: 1250000,
    allowances: 120000,
    exemptions: 60000,
    standardDeduction: 75000,
    section80C: 150000,
    section80D: 25000,
    totalDeductions: 175000,
    tdsDeducted: 92500,
  });

  const outFile = path.join(outDir, 'Sample_Form16_AY2026-27.pdf');
  fs.writeFileSync(outFile, pdfBuffer);
  console.log('Generated sample Form 16 PDF at:', outFile);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
