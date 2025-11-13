'use client';

import { useState, useEffect } from 'react';
import { getXRPBalance } from '@/lib/near';
import type { NEAREnvironment } from '@/lib/near';

interface UseXRPBalanceResult {
  balance: string;
  balanceFormatted: string;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
}

/**
 * Hook to fetch user's XRP balance from the NEAR Intents contract
 * 
 * @param accountId - NEAR account ID
 * @param env - NEAR environment (production/stage)
 * @returns Balance information and refetch function
 */
export function useXRPBalance(
  accountId: string | null,
  env: NEAREnvironment = 'production'
): UseXRPBalanceResult {
  const [balance, setBalance] = useState<string>('0');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBalance = async () => {
    if (!accountId) {
      setBalance('0');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const bal = await getXRPBalance(accountId, env);
      setBalance(bal);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to fetch balance';
      setError(errorMessage);
      console.error('Error fetching XRP balance:', err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBalance();
  }, [accountId, env]);

  // Format balance from smallest units (6 decimals) to human readable
  const balanceFormatted = (() => {
    try {
      const balanceBigInt = BigInt(balance);
      const divisor = BigInt(1_000_000); // 6 decimals for XRP
      const wholePart = balanceBigInt / divisor;
      const fractionalPart = balanceBigInt % divisor;
      
      // Format with 6 decimal places
      const fractionalStr = fractionalPart.toString().padStart(6, '0');
      // Remove trailing zeros
      const trimmedFractional = fractionalStr.replace(/0+$/, '');
      
      if (trimmedFractional === '') {
        return wholePart.toString();
      }
      return `${wholePart}.${trimmedFractional}`;
    } catch {
      return '0';
    }
  })();

  return {
    balance,
    balanceFormatted,
    isLoading,
    error,
    refetch: fetchBalance,
  };
}
