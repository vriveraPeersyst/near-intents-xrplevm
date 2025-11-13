// Withdrawal Service for NEAR → XRPL → XRPL EVM via Axelar
// Now using controller-based architecture from NEAR mobile patterns

import { createWithdrawController, type WithdrawController } from './intents';
import { getAxelarGatewayAddress, type AxelarEnvironment } from './axelar';
import { getXRPLEVMChain, type XRPLEVMChainName } from './xrplEvm';
import { XRP_TOKEN_NEAR, type NEAREnvironment } from './near';
import type { WalletSelector } from '@near-wallet-selector/core';

export interface WithdrawToXRPLParams {
  amount: string; // Amount in smallest unit (6 decimals for XRP on NEAR)
  destinationAddress: string; // XRPL address (e.g., rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc)
  nearEnv: NEAREnvironment; // NEAR environment
  destinationTag?: number; // Optional XRPL destination tag
}

export interface WithdrawToXRPLEVMParams {
  amount: string; // Amount in smallest unit (6 decimals for XRP on NEAR)
  destinationAddress: `0x${string}`; // Final EVM address on XRPL EVM chain
  destinationChain: XRPLEVMChainName; // Target XRPL EVM chain (mainnet/devnet/sidechain)
  nearEnv: NEAREnvironment; // NEAR environment
  axelarEnv: AxelarEnvironment; // Axelar environment
  gasFeeAmount?: string; // Optional gas fee amount in drops
}

const CONTRACT_ID = process.env.NEXT_PUBLIC_NEAR_CONTRACT_ID || 'intents.near';

/**
 * Initialize the withdraw controller
 */
export function initWithdrawController(
  nearEnv: NEAREnvironment = 'production'
): WithdrawController {
  return createWithdrawController({
    nearEnv,
    contractId: CONTRACT_ID,
  });
}

/**
 * Execute a simple XRPL withdrawal (no Axelar bridge)
 * 
 * This creates a withdrawal to an XRPL address without any Axelar bridge memos.
 * Use this for testing the basic NEAR → XRPL flow.
 * 
 * Flow:
 * 1. Withdraw XRP from NEAR via POA bridge to XRPL
 * 2. Funds arrive at destinationAddress on XRPL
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
  const controller = initWithdrawController(params.nearEnv);
  const xrpToken = XRP_TOKEN_NEAR[params.nearEnv];

  // Register user for token storage if needed
  await controller.registerTokenIfNeeded(xrpToken, accountId, walletSelector);

  // Execute the withdrawal
  return controller.withdrawToXRPL(
    {
      amount: params.amount,
      xrplAddress: params.destinationAddress,
      destinationTag: params.destinationTag,
      tokenId: xrpToken,
    },
    walletSelector,
    accountId
  );
}

/**
 * Execute a withdrawal to XRPL EVM via Axelar bridge
 * 
 * Flow:
 * 1. Withdraw XRP from NEAR via POA bridge to XRPL
 * 2. POA bridge creates XRPL memo: "WITHDRAW_TO:<axelar_gateway>:<axelar_bridge_config>"
 * 3. XRPL transaction goes to Axelar gateway address with Axelar memos
 * 4. Axelar relayers detect the memos and bridge to XRPL EVM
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
  const controller = initWithdrawController(params.nearEnv);
  const xrpToken = XRP_TOKEN_NEAR[params.nearEnv];
  const xrplEvmChain = getXRPLEVMChain(params.destinationChain);
  const axelarGateway = getAxelarGatewayAddress(params.axelarEnv);

  // Validate destination address
  if (!/^0x[a-fA-F0-9]{40}$/.test(params.destinationAddress)) {
    throw new Error('Invalid XRPL EVM destination address');
  }

  // Register user for token storage if needed
  await controller.registerTokenIfNeeded(xrpToken, accountId, walletSelector);

  // Execute the withdrawal with Axelar bridge
  return controller.withdrawToXRPLEVM(
    {
      amount: params.amount,
      destinationAddress: params.destinationAddress,
      destinationChain: xrplEvmChain.axelarChainId,
      gatewayAddress: axelarGateway,
      gasFeeAmount: params.gasFeeAmount,
      tokenId: xrpToken,
    },
    walletSelector,
    accountId
  );
}

/**
 * Get withdrawal information (min amount, fees)
 */
export async function getWithdrawInfo(nearEnv: NEAREnvironment = 'production') {
  const controller = initWithdrawController(nearEnv);
  return controller.getWithdrawInfo();
}

/**
 * Get minimum withdrawal amount
 */
export async function getWithdrawMinAmount(nearEnv: NEAREnvironment = 'production'): Promise<string> {
  const controller = initWithdrawController(nearEnv);
  return controller.getWithdrawMinAmount();
}

/**
 * Get withdrawal fee
 */
export async function getWithdrawFee(nearEnv: NEAREnvironment = 'production'): Promise<string> {
  const controller = initWithdrawController(nearEnv);
  return controller.getWithdrawFee();
}

/**
 * Validate withdrawal parameters for XRPL EVM
 */
export function validateWithdrawalParams(params: WithdrawToXRPLEVMParams): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  // Validate amount
  try {
    const amount = BigInt(params.amount);
    if (amount <= BigInt(0)) {
      errors.push('Amount must be greater than 0');
    }
  } catch {
    errors.push('Invalid amount format');
  }

  // Validate destination address (basic EVM address check)
  if (!/^0x[a-fA-F0-9]{40}$/.test(params.destinationAddress)) {
    errors.push('Invalid XRPL EVM destination address');
  }

  // Validate destination chain
  const validChains: XRPLEVMChainName[] = ['mainnet', 'testnet'];
  if (!validChains.includes(params.destinationChain)) {
    errors.push('Invalid destination chain');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Validate XRPL address
 */
export function validateXRPLAddress(address: string): boolean {
  // XRPL addresses start with 'r' and are 25-35 characters long
  return /^r[A-HJ-NP-Za-km-z1-9]{24,34}$/.test(address);
}

/**
 * Format amount from user input (with decimals) to smallest unit
 */
export function formatAmountToSmallestUnit(
  amount: string,
  decimals: number = 6
): string {
  const parsed = parseFloat(amount);
  if (isNaN(parsed) || parsed <= 0) {
    throw new Error('Invalid amount');
  }

  const multiplier = BigInt(10 ** decimals);
  const smallestUnit = BigInt(Math.floor(parsed * 10 ** decimals));
  
  return smallestUnit.toString();
}

/**
 * Format amount from smallest unit to display (with decimals)
 */
export function formatAmountFromSmallestUnit(
  amount: string | bigint,
  decimals: number = 6
): string {
  const amountBigInt = typeof amount === 'string' ? BigInt(amount) : amount;
  const divisor = BigInt(10 ** decimals);
  
  const whole = amountBigInt / divisor;
  const remainder = amountBigInt % divisor;
  
  const decimalStr = remainder.toString().padStart(decimals, '0');
  
  return `${whole}.${decimalStr}`;
}
