// Withdrawal using Defuse Protocol SDK
// This is the recommended approach as it uses the official SDK

import type { WalletSelector } from '@near-wallet-selector/core';
import {
  initializeDefuseSDK,
  withdrawXRPWithDefuseSDK,
  withdrawXRPToXRPLEVMWithDefuseSDK,
  estimateWithdrawalFee,
  type SimpleXRPWithdrawal,
  type AxelarXRPWithdrawal,
} from './intents/defuseSDK';
import { XRP_TOKEN_NEAR, type NEAREnvironment } from './near';
import { getXRPLEVMChain, type XRPLEVMChainName } from './xrplEvm';

export interface WithdrawToXRPLParams {
  /**
   * Amount in smallest unit (drops, 6 decimals)
   */
  amount: string;
  /**
   * XRPL destination address (e.g., rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc)
   */
  destinationAddress: string;
  /**
   * Optional XRPL destination tag
   */
  destinationTag?: number;
  /**
   * NEAR environment (production or stage)
   */
  nearEnv?: NEAREnvironment;
}

export interface WithdrawToXRPLEVMParams {
  /**
   * Amount in smallest unit (drops, 6 decimals)
   */
  amount: string;
  /**
   * XRPL EVM destination address (0x...)
   */
  destinationAddress: `0x${string}`;
  /**
   * Target XRPL EVM chain
   */
  destinationChain: XRPLEVMChainName;
  /**
   * NEAR environment
   */
  nearEnv?: NEAREnvironment;
}

/**
 * Execute a simple XRPL withdrawal using Defuse SDK
 * 
 * This withdraws XRP from NEAR to XRPL using the PoA bridge
 * 
 * @param params - Withdrawal parameters
 * @param walletSelector - NEAR wallet selector instance
 * @param accountId - User's NEAR account ID
 */
export async function withdrawToXRPL(
  params: WithdrawToXRPLParams,
  walletSelector: WalletSelector,
  accountId: string
) {
  const nearEnv = params.nearEnv || 'production';
  const tokenId = XRP_TOKEN_NEAR[nearEnv];

  // Initialize SDK with wallet
  const sdk = await initializeDefuseSDK(walletSelector, accountId);

  // Execute withdrawal
  const withdrawalParams: SimpleXRPWithdrawal = {
    amount: params.amount,
    destinationAddress: params.destinationAddress,
    tokenId,
    destinationTag: params.destinationTag,
  };

  return await withdrawXRPWithDefuseSDK(sdk, withdrawalParams);
}

/**
 * Execute a withdrawal to XRPL EVM via Axelar bridge using Defuse SDK
 * 
 * Flow:
 * 1. Withdraw XRP from NEAR via POA bridge to XRPL
 * 2. POA bridge creates XRPL memo with Axelar configuration
 * 3. XRPL transaction goes to Axelar gateway with proper memos
 * 4. Axelar relayers detect and bridge to XRPL EVM
 * 5. User receives XRP on XRPL EVM chain at destinationAddress
 * 
 * @param params - Withdrawal parameters
 * @param walletSelector - NEAR wallet selector instance
 * @param accountId - User's NEAR account ID
 */
export async function withdrawToXRPLEVM(
  params: WithdrawToXRPLEVMParams,
  walletSelector: WalletSelector,
  accountId: string
) {
  const nearEnv = params.nearEnv || 'production';
  const tokenId = XRP_TOKEN_NEAR[nearEnv];
  const xrplEvmChain = getXRPLEVMChain(params.destinationChain);

  // Initialize SDK with wallet
  const sdk = await initializeDefuseSDK(walletSelector, accountId);

  // Execute withdrawal
  const withdrawalParams: AxelarXRPWithdrawal = {
    amount: params.amount,
    destinationAddress: params.destinationAddress,
    destinationChain: xrplEvmChain.axelarChainId,
    tokenId,
  };

  return await withdrawXRPToXRPLEVMWithDefuseSDK(sdk, withdrawalParams);
}

/**
 * TEST FUNCTION: Withdraw with Axelar memo to XRPL address
 * 
 * This sends to an XRPL classic address (like rDnK79...) but includes
 * Axelar memo configuration to test if POA bridge correctly formats
 * the XRPL transaction with Axelar memos.
 * 
 * @param params - Test withdrawal parameters
 * @param walletSelector - NEAR wallet selector instance
 * @param accountId - User's NEAR account ID
 */
export async function withdrawToXRPLWithAxelarMemoTest(
  params: {
    amount: string;
    xrplAddress: string; // XRPL address to receive (e.g., rDnK79...)
    destinationAddress: string; // EVM address for memo (0x...)
    destinationChain: XRPLEVMChainName;
    nearEnv?: NEAREnvironment;
  },
  walletSelector: WalletSelector,
  accountId: string
) {
  const nearEnv = params.nearEnv || 'production';
  const tokenId = XRP_TOKEN_NEAR[nearEnv];
  const xrplEvmChain = getXRPLEVMChain(params.destinationChain);

  // Initialize SDK with wallet
  const sdk = await initializeDefuseSDK(walletSelector, accountId);

  // Execute test withdrawal with custom memo
  const withdrawalParams = {
    amount: params.amount,
    xrplAddress: params.xrplAddress,
    destinationAddress: params.destinationAddress,
    destinationChain: xrplEvmChain.axelarChainId,
    tokenId,
    gasFeeAmount: '1000000', // 1 XRP gas fee
  };

  const { withdrawXRPWithAxelarMemoTest } = await import('./intents/defuseSDK');
  return await withdrawXRPWithAxelarMemoTest(sdk, withdrawalParams);
}

/**
 * Estimate withdrawal fee using Defuse SDK
 */
export async function getWithdrawalFeeEstimate(
  params: {
    amount: string;
    destinationAddress: string;
    nearEnv?: NEAREnvironment;
  },
  walletSelector: WalletSelector,
  accountId: string
) {
  const nearEnv = params.nearEnv || 'production';
  const tokenId = XRP_TOKEN_NEAR[nearEnv];

  const sdk = await initializeDefuseSDK(walletSelector, accountId);

  return await estimateWithdrawalFee(sdk, {
    tokenId,
    amount: params.amount,
    destinationAddress: params.destinationAddress,
  });
}

/**
 * Validate withdrawal parameters for XRPL EVM
 */
export function validateWithdrawalParams(params: WithdrawToXRPLEVMParams): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Validate destination address format
  if (!/^0x[a-fA-F0-9]{40}$/.test(params.destinationAddress)) {
    errors.push('Invalid XRPL EVM address format. Must be a valid Ethereum-style address (0x...)');
  }

  // Validate amount
  const amount = BigInt(params.amount);
  if (amount <= 0n) {
    errors.push('Amount must be greater than 0');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}
