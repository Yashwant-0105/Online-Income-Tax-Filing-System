/**
 * Rule-Based Virtual Tax Assistant (SRS 3.2.5.3)
 * ----------------------------------------------
 * Answers common taxpayer queries in plain language.
 * Falls back gracefully when a question is outside predefined topics.
 */

const KNOWLEDGE_BASE = [
  {
    id: 'form16',
    keywords: ['form 16', 'form16', 'salary certificate'],
    title: 'What is Form 16?',
    answer:
      'Form 16 is a TDS (Tax Deducted at Source) certificate issued by your employer every year. Part A shows your employer’s TAN, your PAN, and quarterly TDS deposited with the government. Part B breaks down your gross salary, exemptions (like HRA), standard deduction, and Chapter VI-A deductions (like 80C/80D). In TaxEase, you can upload your Form 16 PDF on the "Upload Form 16" page to auto-fill these details.',
  },
  {
    id: 'form26as',
    keywords: ['26as', 'form 26as', 'tax credit statement'],
    title: 'What is Form 26AS?',
    answer:
      'Form 26AS is your consolidated Annual Tax Statement linked to your PAN. It lists all TDS deducted by employers/banks, TCS collected, Advance Tax, and Self-Assessment Tax deposited against your PAN. Always verify that the TDS shown in Form 16 matches Form 26AS before filing.',
  },
  {
    id: 'ais',
    keywords: ['ais', 'annual information statement', 'tis'],
    title: 'What is AIS (Annual Information Statement)?',
    answer:
      'AIS (Annual Information Statement) is a comprehensive statement showing high-value financial transactions reported against your PAN—such as salary, bank interest, dividends, mutual fund/stock sales, and credit card/property transactions. TaxEase compares your entered income with sample AIS records to warn you of potential mismatches.',
  },
  {
    id: 'tds',
    keywords: ['tds', 'tax deducted at source', 'deducted at source'],
    title: 'What is TDS?',
    answer:
      'TDS stands for Tax Deducted at Source. Instead of paying all your tax at the end of the year, your employer or bank deducts a portion of tax before paying your salary or interest and deposits it to the government against your PAN. If excess TDS was deducted, you can claim a refund by filing your ITR.',
  },
  {
    id: 'regime',
    keywords: ['old', 'new', 'regime', 'difference', 'compare', 'better'],
    title: 'Difference between Old and New Tax Regimes',
    answer:
      'The New Tax Regime offers lower tax slab rates and a higher standard deduction/rebate threshold, but removes most exemptions and Chapter VI-A deductions (such as Section 80C and 80D). The Old Tax Regime has higher slab rates, but allows deductions like 80C (up to ₹1.5L), 80D (health insurance), HRA, and home loan interest. Use the "Regime Comparison" page in TaxEase to automatically see which regime saves you more tax.',
  },
  {
    id: '80c',
    keywords: ['80c', 'section 80c', 'ppf', 'elss', 'lic'],
    title: 'What is Section 80C?',
    answer:
      'Section 80C (available under the Old Tax Regime) lets you reduce your taxable income by up to ₹1,50,000 per financial year through eligible investments and expenses such as PPF, EPF, ELSS mutual funds, Life Insurance premiums, 5-year tax-saving FDs, NSC, and children’s tuition fees.',
  },
  {
    id: '80d',
    keywords: ['80d', 'section 80d', 'health insurance', 'medical'],
    title: 'What is Section 80D?',
    answer:
      'Section 80D (available under the Old Tax Regime) provides a deduction for health insurance premiums and preventive health check-ups. Generally, you can claim up to ₹25,000 for self/family (or ₹50,000 if senior citizen), plus an additional deduction for parents’ health insurance.',
  },
  {
    id: 'itr_select',
    keywords: ['which itr', 'itr form', 'itr-1', 'itr-2', 'itr-3', 'itr-4', 'select itr', 'choose itr'],
    title: 'Which ITR form should I select?',
    answer:
      '• ITR-1 (Sahaj): Resident individuals with total income up to ₹50 lakh from salary, 1 house property, and other sources.\n• ITR-2: Individuals without business income who have capital gains, >1 house property, income above ₹50 lakh, or NRI/RNOR status.\n• ITR-3: Individuals earning income from a regular business or profession.\n• ITR-4 (Sugam): Resident individuals with income up to ₹50 lakh under presumptive business/profession rules (Sec 44AD/44ADA).\nTaxEase automatically recommends the right form on the "File Income Tax Return" page.',
  },
  {
    id: 'refund',
    keywords: ['refund', 'track refund', 'when will i get'],
    title: 'How can I track my refund?',
    answer:
      'After you submit and e-verify your return, if your TDS/Advance Tax paid exceeds your final tax liability, a refund is generated. Open the "Refund Tracking" page in TaxEase and search using your Acknowledgment Number to view the 5-stage progress (Return Submitted → Return Verified → Under Processing → Refund Approved → Refund Credited).',
  },
  {
    id: 'everify',
    keywords: ['e-verify', 'everify', 'e-verification', 'verification', 'otp', 'aadhaar'],
    title: 'How does e-verification work?',
    answer:
      'E-verification is the final step confirming your filed ITR is authentic. Without verification, a return is treated as invalid. In real portals, you verify via Aadhaar OTP, Net Banking EVC, or sending a signed ITR-V. In this TaxEase prototype, Step 8 of the filing wizard provides simulated Aadhaar OTP (with an on-screen Demo OTP) and simulated Net Banking verification.',
  },
];

const SUGGESTED_QUESTIONS = KNOWLEDGE_BASE.map((item) => item.title);

function answerTaxQuery(query) {
  const clean = String(query || '').trim().toLowerCase();
  if (!clean) {
    return {
      matched: false,
      title: 'Please enter a question',
      answer:
        'Type a question about Form 16, Form 26AS, AIS, TDS, Old vs New Tax Regime, Section 80C/80D, ITR forms, e-verification, or refund tracking.',
      suggestedQuestions: SUGGESTED_QUESTIONS,
    };
  }

  let bestMatch = null;
  let bestScore = 0;

  for (const entry of KNOWLEDGE_BASE) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (clean.includes(kw)) {
        score += kw.length > 5 ? 3 : 2;
      }
    }
    if (clean === entry.title.toLowerCase()) {
      score += 10;
    }
    if (score > bestScore) {
      bestScore = score;
      bestMatch = entry;
    }
  }

  if (bestMatch && bestScore > 0) {
    return {
      matched: true,
      topicId: bestMatch.id,
      title: bestMatch.title,
      answer: bestMatch.answer,
      suggestedQuestions: SUGGESTED_QUESTIONS,
    };
  }

  return {
    matched: false,
    title: 'Query Outside Prototype Knowledge Base',
    answer:
      'I could not find a specific answer for that query in my built-in rule-based tax knowledge base. For complex tax situations, capital gains structuring, or legal compliance queries, please consult a qualified Chartered Accountant (CA) or tax professional.',
    suggestedQuestions: SUGGESTED_QUESTIONS,
  };
}

module.exports = { answerTaxQuery, SUGGESTED_QUESTIONS };
