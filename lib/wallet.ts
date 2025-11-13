import { setupWalletSelector, WalletSelector } from '@near-wallet-selector/core';
import { setupModal } from '@near-wallet-selector/modal-ui';
import { setupMyNearWallet } from '@near-wallet-selector/my-near-wallet';
import { setupNearMobileWallet } from '@near-wallet-selector/near-mobile-wallet';

const NETWORK_ID = process.env.NEXT_PUBLIC_NEAR_NETWORK || 'mainnet';
const CONTRACT_ID = process.env.NEXT_PUBLIC_NEAR_CONTRACT_ID || 'intents.near';

let selector: WalletSelector | null = null;
let modal: any = null;

export const setupWallet = async () => {
  // Only initialize on client side
  if (typeof window === 'undefined') {
    throw new Error('Wallet can only be initialized on the client side');
  }

  if (selector) return { selector, modal };

  selector = await setupWalletSelector({
    network: NETWORK_ID as 'mainnet',
    modules: [
      setupNearMobileWallet({
        dAppMetadata: {
          logoUrl: "https://cryptologos.cc/logos/xrp-xrp-logo.png",
          name: "NEAR to XRPL EVM",
        },
      }) as any,
      setupMyNearWallet() as any,
    ],
  });

  modal = setupModal(selector, {
    contractId: CONTRACT_ID,
    methodNames: ['ft_transfer_call'],
  });

  return { selector, modal };
};

export const getWallet = () => {
  if (!selector) throw new Error('Wallet not initialized');
  return { selector, modal };
};

// Utility functions for address validation and amount formatting

/**
 * Validate XRPL Classic address format
 */
export function validateXRPLAddress(address: string): boolean {
  // XRPL addresses start with 'r' and are 25-35 characters
  return /^r[1-9A-HJ-NP-Za-km-z]{24,34}$/.test(address);
}

/**
 * Format amount to smallest unit
 */
export function formatAmountToSmallestUnit(amount: string, decimals: number): string {
  const num = parseFloat(amount);
  if (isNaN(num)) {
    throw new Error('Invalid amount');
  }
  return Math.floor(num * Math.pow(10, decimals)).toString();
}

// Types for wallet state
export interface WalletState {
  accountId: string | null;
  isConnected: boolean;
  isLoading: boolean;
}

export interface WalletContextType extends WalletState {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  selector: WalletSelector | null;
}
