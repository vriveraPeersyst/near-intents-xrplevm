// Defuse Protocol Intents SDK Integration
// This replaces the custom intents implementation with the official SDK

import { 
  IntentsSDK, 
  createIntentSignerNEP413, 
  createPoaBridgeRoute,
  Chains 
} from '@defuse-protocol/intents-sdk';
import type { WalletSelector } from '@near-wallet-selector/core';

export interface DefuseSDKConfig {
  referralCode?: string;
}

/**
 * Create an intent signer from NEAR wallet selector
 */
async function createWalletSelectorSigner(
  walletSelector: WalletSelector,
  accountId: string
) {
  const wallet = await walletSelector.wallet();
  
  return createIntentSignerNEP413({
    signMessage: async (nep413Payload) => {
      // The SDK provides nonce as a number array
      // Convert it to a Uint8Array for the wallet
      const nonceArray = Array.isArray(nep413Payload.nonce) 
        ? new Uint8Array(nep413Payload.nonce)
        : new Uint8Array(Buffer.from(nep413Payload.nonce as string, 'base64'));
      
      const signedData = await wallet.signMessage({
        message: nep413Payload.message,
        nonce: Buffer.from(nonceArray),
        recipient: nep413Payload.recipient,
      });

      if (!signedData) {
        throw new Error('Failed to sign message');
      }

      return {
        publicKey: signedData.publicKey,
        signature: signedData.signature,
      };
    },
    accountId,
  });
}

/**
 * Initialize the Defuse Intents SDK with wallet selector
 */
export async function initializeDefuseSDK(
  walletSelector: WalletSelector,
  accountId: string,
  config?: DefuseSDKConfig
): Promise<IntentsSDK> {
  const intentSigner = await createWalletSelectorSigner(walletSelector, accountId);

  return new IntentsSDK({
    referral: config?.referralCode || 'near-xrplevm',
    intentSigner,
  });
}

/**
 * Simple wrapper for XRP withdrawals using Defuse SDK
 */
export interface SimpleXRPWithdrawal {
  amount: string; // Amount in smallest unit (drops, 6 decimals)
  destinationAddress: string; // XRPL address or XRPL EVM address (0x...)
  tokenId: string; // e.g., 'xrp.omft.near'
  destinationTag?: number; // Optional for XRPL classic addresses
}

/**
 * Execute a simple XRP withdrawal using Defuse SDK
 */
export async function withdrawXRPWithDefuseSDK(
  sdk: IntentsSDK,
  params: SimpleXRPWithdrawal
) {
  const assetId = `nep141:${params.tokenId}`;
  
  // Convert destination tag to string for destinationMemo
  const destinationMemo = params.destinationTag?.toString();
  
  if (destinationMemo) {
    console.log('Using destination tag:', destinationMemo);
  }

  const result = await sdk.processWithdrawal({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.destinationAddress,
      destinationMemo, // Pass numeric destination tag as string
      feeInclusive: false,
      routeConfig: createPoaBridgeRoute(Chains.XRPL),
    },
  });

  return {
    intentHash: result.intentHash,
    transactionHash: result.intentTx?.hash,
    status: 'pending' as const,
    destinationTx: result.destinationTx,
  };
}

/**
 * Test withdrawal with Axelar memo to XRPL address
 * This sends to an XRPL address but includes Axelar-formatted memos
 * to test if the POA bridge correctly formats the transaction
 */
export interface AxelarTestWithdrawal {
  amount: string;
  xrplAddress: string; // XRPL classic address (e.g., rDnK79...)
  destinationAddress: string; // EVM address for Axelar memo (0x...)
  destinationChain: string; // Axelar chain ID
  tokenId: string;
  gasFeeAmount?: string;
}

/**
 * TEST: Simple destination tag to XRPL address
 * Tests if POA bridge supports basic numeric destination tags
 */
export interface DestinationTagTest {
  amount: string;
  xrplAddress: string;
  destinationTag: number; // Simple numeric tag (0-4294967295)
  tokenId: string;
}

export async function withdrawXRPWithDestinationTagTest(
  sdk: IntentsSDK,
  params: DestinationTagTest
) {
  const assetId = `nep141:${params.tokenId}`;
  
  console.log('=== Destination Tag Test ===');
  console.log('XRPL Address:', params.xrplAddress);
  console.log('Destination Tag:', params.destinationTag);
  console.log('Expected memo: WITHDRAW_TO:' + params.xrplAddress + ':' + params.destinationTag);

  const result = await sdk.processWithdrawal({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.xrplAddress,
      destinationMemo: params.destinationTag.toString(), // Just the numeric tag
      feeInclusive: false,
      routeConfig: createPoaBridgeRoute(Chains.XRPL),
    },
  });

  console.log('NEAR tx hash:', result.intentTx.hash);

  return {
    intentHash: result.intentHash,
    transactionHash: result.intentTx?.hash,
    status: 'pending' as const,
    destinationTx: result.destinationTx,
  };
}

export async function withdrawXRPWithAxelarMemoTest(
  sdk: IntentsSDK,
  params: AxelarTestWithdrawal
) {
  const assetId = `nep141:${params.tokenId}`;
  
  // Encode Axelar configuration as destinationMemo
  // Format: destinationChain:destinationAddress:gasFeeAmount
  // The SDK will automatically build: WITHDRAW_TO:xrplAddress:axelarConfig
  const axelarMemo = [
    params.destinationChain,
    params.destinationAddress.replace(/^0x/, ''),
    params.gasFeeAmount || '1000000'
  ].join(':');
  
  console.log('=== Axelar Memo Test Debug ===');
  console.log('Asset ID:', assetId);
  console.log('XRPL Address:', params.xrplAddress);
  console.log('Axelar memo config:', axelarMemo);
  console.log('Full memo will be: WITHDRAW_TO:' + params.xrplAddress + ':' + axelarMemo);
  console.log('Amount:', params.amount);
  
  // Create withdrawal intents to see what's being built
  const feeEstimation = await sdk.estimateWithdrawalFee({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.xrplAddress,
      destinationMemo: axelarMemo,
      feeInclusive: false,
      routeConfig: createPoaBridgeRoute(Chains.XRPL),
    },
  });
  
  console.log('Fee estimation:', feeEstimation);
  
  // Create the intents to inspect them
  const intents = await sdk.createWithdrawalIntents({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.xrplAddress,
      destinationMemo: axelarMemo,
      feeInclusive: false,
      routeConfig: createPoaBridgeRoute(Chains.XRPL),
    },
    feeEstimation,
  });
  
  console.log('Generated intents:', JSON.stringify(intents, null, 2));

  // Use the SDK's processWithdrawal with destinationMemo parameter
  // Explicitly specify POA bridge route for XRPL
  const result = await sdk.processWithdrawal({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.xrplAddress,
      destinationMemo: axelarMemo, // SDK appends this to WITHDRAW_TO:address:
      feeInclusive: false,
      routeConfig: createPoaBridgeRoute(Chains.XRPL), // Explicitly use POA bridge for XRPL
    },
  });
  
  console.log('Withdrawal result:', result);
  console.log('NEAR tx hash:', result.intentTx.hash);

  return {
    intentHash: result.intentHash,
    transactionHash: result.intentTx?.hash,
    status: 'pending' as const,
    destinationTx: result.destinationTx,
  };
}

/**
 * Execute an Axelar bridge withdrawal using Defuse SDK
 */
export interface AxelarXRPWithdrawal {
  amount: string;
  destinationAddress: string; // XRPL EVM address (0x...)
  destinationChain: string; // Axelar chain ID
  tokenId: string;
}

export async function withdrawXRPToXRPLEVMWithDefuseSDK(
  sdk: IntentsSDK,
  params: AxelarXRPWithdrawal
) {
  const assetId = `nep141:${params.tokenId}`;

  const result = await sdk.processWithdrawal({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.destinationAddress,
      feeInclusive: false,
    },
  });

  return {
    intentHash: result.intentHash,
    transactionHash: result.intentTx?.hash,
    status: 'pending' as const,
    destinationTx: result.destinationTx,
  };
}

/**
 * Get withdrawal fee estimation
 */
export async function estimateWithdrawalFee(
  sdk: IntentsSDK,
  params: {
    tokenId: string;
    amount: string;
    destinationAddress: string;
  }
) {
  const assetId = `nep141:${params.tokenId}`;

  const feeEstimation = await sdk.estimateWithdrawalFee({
    withdrawalParams: {
      assetId,
      amount: BigInt(params.amount),
      destinationAddress: params.destinationAddress,
      feeInclusive: false,
    },
  });

  return {
    feeAmount: feeEstimation.amount.toString(),
    quote: feeEstimation.quote,
  };
}

/**
 * Wait for withdrawal completion
 */
export async function waitForWithdrawalCompletion(
  sdk: IntentsSDK,
  intentHash: string
) {
  const intentTx = await sdk.waitForIntentSettlement({ intentHash });
  
  return {
    settled: true,
    transactionHash: intentTx.hash,
  };
}

/**
 * Check intent status
 */
export async function getIntentStatus(
  sdk: IntentsSDK,
  intentHash: string
) {
  const status = await sdk.getIntentStatus({ intentHash });
  
  return {
    status: status.status,
    txHash: 'txHash' in status ? status.txHash : undefined,
  };
}
