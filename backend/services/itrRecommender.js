/**
 * ITR Form Selection Recommendation Engine (SRS 3.2.4.1)
 * ------------------------------------------------------
 * Evaluates income sources, residential status, total income ceiling,
 * and special disclosures to recommend ITR-1, ITR-2, ITR-3, or ITR-4
 * along with detailed eligibility checks and explanations.
 */

function recommendItrForm(params = {}) {
  const salaryIncome = Number(params.salaryIncome) || 0;
  const housePropertyIncome = Number(params.housePropertyIncome) || 0;
  const businessIncome = Number(params.businessIncome) || 0;
  const capitalGains = Number(params.capitalGains) || 0;
  const otherIncome = Number(params.otherIncome) || 0;

  const housePropertyCount = Number(params.housePropertyCount) || (housePropertyIncome !== 0 ? 1 : 0);
  const isPresumptiveBusiness = Boolean(params.isPresumptiveBusiness);
  const residentialStatus = params.residentialStatus || 'Resident (ROR)';
  const hasForeignAssetsOrIncome = Boolean(params.hasForeignAssetsOrIncome);
  const isDirectorOrUnlistedEquity = Boolean(params.isDirectorOrUnlistedEquity);

  const grossTotalIncome =
    salaryIncome + housePropertyIncome + businessIncome + capitalGains + otherIncome;

  const checks = [];
  let recommendedForm = 'ITR-1';
  let formTitle = 'ITR-1 (Sahaj)';
  let summaryReason = '';
  const disqualifications = [];

  // Check business/profession income first
  if (businessIncome > 0) {
    if (
      isPresumptiveBusiness &&
      grossTotalIncome <= 5000000 &&
      capitalGains === 0 &&
      housePropertyCount <= 1 &&
      !hasForeignAssetsOrIncome &&
      !isDirectorOrUnlistedEquity &&
      residentialStatus === 'Resident (ROR)'
    ) {
      recommendedForm = 'ITR-4';
      formTitle = 'ITR-4 (Sugam)';
      summaryReason =
        'Recommended because you have opted for presumptive business/professional income (Sections 44AD/44ADA/44AE), have total income up to ₹50 lakh, and no capital gains or multiple house properties.';
      checks.push({
        rule: 'Presumptive Business / Profession Income',
        passed: true,
        detail: `Business income of ₹${businessIncome.toLocaleString('en-IN')} declared under presumptive scheme.`,
      });
    } else {
      recommendedForm = 'ITR-3';
      formTitle = 'ITR-3';
      summaryReason =
        'Recommended because you earn income from a regular business or profession (or have business income combined with capital gains, multiple house properties, or total income exceeding ₹50 lakh).';
      checks.push({
        rule: 'Business / Professional Income (Non-Presumptive or Complex)',
        passed: true,
        detail: `Business income of ₹${businessIncome.toLocaleString('en-IN')} requires ITR-3.`,
      });
      if (capitalGains > 0) {
        disqualifications.push('ITR-4 cannot be used when Capital Gains are present.');
      }
      if (!isPresumptiveBusiness) {
        disqualifications.push('Regular business/professional books require ITR-3 rather than ITR-4.');
      }
    }
  } else if (
    capitalGains > 0 ||
    housePropertyCount > 1 ||
    grossTotalIncome > 5000000 ||
    residentialStatus !== 'Resident (ROR)' ||
    hasForeignAssetsOrIncome ||
    isDirectorOrUnlistedEquity
  ) {
    recommendedForm = 'ITR-2';
    formTitle = 'ITR-2';

    const triggers = [];
    if (capitalGains > 0) {
      triggers.push(`Capital Gains of ₹${capitalGains.toLocaleString('en-IN')}`);
      disqualifications.push('ITR-1 (Sahaj) does not allow reporting Capital Gains.');
    }
    if (housePropertyCount > 1) {
      triggers.push(`More than one house property (${housePropertyCount} properties)`);
      disqualifications.push('ITR-1 supports income from at most one house property.');
    }
    if (grossTotalIncome > 5000000) {
      triggers.push(`Total income (₹${grossTotalIncome.toLocaleString('en-IN')}) exceeds ₹50,00,000`);
      disqualifications.push('ITR-1 is restricted to total income up to ₹50 lakh.');
    }
    if (residentialStatus !== 'Resident (ROR)') {
      triggers.push(`Residential status is "${residentialStatus}"`);
      disqualifications.push('ITR-1 is only available to Resident & Ordinarily Resident (ROR) individuals.');
    }
    if (hasForeignAssetsOrIncome) {
      triggers.push('Foreign assets or foreign income disclosed');
    }
    if (isDirectorOrUnlistedEquity) {
      triggers.push('Company directorship or unlisted equity shares held');
    }

    summaryReason = `Recommended ITR-2 because you have no business/professional income, while the following condition(s) make ITR-1 ineligible: ${triggers.join('; ')}.`;
    checks.push({
      rule: 'ITR-2 Eligibility Conditions',
      passed: true,
      detail: triggers.join('; '),
    });
  } else {
    recommendedForm = 'ITR-1';
    formTitle = 'ITR-1 (Sahaj)';
    summaryReason =
      'Recommended ITR-1 (Sahaj) because you are a Resident (ROR) individual with total income up to ₹50 lakh from Salary, at most one House Property, and Other Sources, with no Capital Gains or Business income.';
    checks.push({
      rule: 'Total Income <= ₹50,00,000',
      passed: true,
      detail: `Gross total income is ₹${grossTotalIncome.toLocaleString('en-IN')}.`,
    });
    checks.push({
      rule: 'No Capital Gains or Business Income',
      passed: true,
      detail: 'Only Salary, single House Property, and/or Other Sources declared.',
    });
    checks.push({
      rule: 'Residential Status Check',
      passed: true,
      detail: `Residential status is ${residentialStatus}.`,
    });
  }

  const formGuide = [
    {
      form: 'ITR-1',
      title: 'ITR-1 (Sahaj)',
      eligibleFor: 'Resident individuals with total income up to ₹50 lakh from salary, 1 house property, and other sources (interest/pension).',
    },
    {
      form: 'ITR-2',
      title: 'ITR-2',
      eligibleFor: 'Individuals/HUFs without business income who have capital gains, >1 house property, income >₹50 lakh, RNOR/NRI status, or foreign assets.',
    },
    {
      form: 'ITR-3',
      title: 'ITR-3',
      eligibleFor: 'Individuals/HUFs earning income from a proprietary business or profession (maintaining regular books of account).',
    },
    {
      form: 'ITR-4',
      title: 'ITR-4 (Sugam)',
      eligibleFor: 'Resident individuals/HUFs with total income up to ₹50 lakh opting for presumptive business/profession taxation (Sec 44AD/44ADA/44AE).',
    },
  ];

  return {
    recommendedForm,
    formTitle,
    summaryReason,
    disqualifications,
    checks,
    grossTotalIncome,
    formGuide,
  };
}

module.exports = { recommendItrForm };
