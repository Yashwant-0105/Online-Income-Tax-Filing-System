import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { TaxYearProvider } from './context/TaxYearContext';
import Layout from './components/Layout';

import DashboardPage from './pages/DashboardPage';
import ProfilePage from './pages/ProfilePage';
import Form16Page from './pages/Form16Page';
import AisPage from './pages/AisPage';
import IncomeDeductionsPage from './pages/IncomeDeductionsPage';
import TaxCalculatorPage from './pages/TaxCalculatorPage';
import RegimeComparisonPage from './pages/RegimeComparisonPage';
import FileItrPage from './pages/FileItrPage';
import FiledReturnsPage from './pages/FiledReturnsPage';
import RefundTrackingPage from './pages/RefundTrackingPage';
import NotificationsPage from './pages/NotificationsPage';
import TaxAssistantPage from './pages/TaxAssistantPage';
import FeedbackPage from './pages/FeedbackPage';

export default function App() {
  return (
    <TaxYearProvider>
      <BrowserRouter>
        <Layout>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/form16" element={<Form16Page />} />
            <Route path="/ais" element={<AisPage />} />
            <Route path="/income-deductions" element={<IncomeDeductionsPage />} />
            <Route path="/tax-calculator" element={<TaxCalculatorPage />} />
            <Route path="/regime-comparison" element={<RegimeComparisonPage />} />
            <Route path="/file-itr" element={<FileItrPage />} />
            <Route path="/filed-returns" element={<FiledReturnsPage />} />
            <Route path="/refund-tracking" element={<RefundTrackingPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/assistant" element={<TaxAssistantPage />} />
            <Route path="/feedback" element={<FeedbackPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Layout>
      </BrowserRouter>
    </TaxYearProvider>
  );
}
