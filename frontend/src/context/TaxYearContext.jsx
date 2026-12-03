import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../api/client';

const TaxYearContext = createContext(null);

export const ASSESSMENT_YEARS = [
  { value: 'AY 2026-27', label: 'AY 2026-27 (FY 2025-26)' },
  { value: 'AY 2025-26', label: 'AY 2025-26 (FY 2024-25)' },
  { value: 'AY 2024-25', label: 'AY 2024-25 (FY 2023-24)' },
];

export function TaxYearProvider({ children }) {
  const [assessmentYear, setAssessmentYear] = useState('AY 2026-27');
  const [profile, setProfile] = useState(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshTick, setRefreshTick] = useState(0);

  const refreshHeader = useCallback(async () => {
    try {
      const [profRes, notifRes] = await Promise.all([
        api.get('/profile'),
        api.get('/notifications'),
      ]);
      setProfile(profRes.data.profile);
      setUnreadCount(notifRes.data.unreadCount || 0);
    } catch {
      // Handled by individual pages
    }
  }, []);

  useEffect(() => {
    refreshHeader();
  }, [refreshHeader, refreshTick]);

  const triggerRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  return (
    <TaxYearContext.Provider
      value={{
        assessmentYear,
        setAssessmentYear,
        profile,
        unreadCount,
        refreshHeader,
        triggerRefresh,
        refreshTick,
      }}
    >
      {children}
    </TaxYearContext.Provider>
  );
}

export function useTaxYear() {
  return useContext(TaxYearContext);
}
