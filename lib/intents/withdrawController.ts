// Withdraw Controller for XRP withdrawals
// Based on NEAR mobile's IntentsWithdrawController pattern

import type { WalletSelector } from '@near-wallet-selector/core';
import { IntentsProvider } from './provider';
import { IntentsMessageBuilder } from './messageBuilder';
import type {
  IntentsWithdrawPayload,
  IntentMessageResult,
  PublishIntentResult,
} from './types';

export interface WithdrawControllerConfig {
  nearEnv: 'production' | 'stage';
  contractId: string;
}

export interface SimpleXRPLWithdrawParams {
  /**
   * Amount in smallest unit (drops)
   */
  amount: string;
  /**
   * XRPL address (e.g., rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc)
   */
  xrplAddress: string;
  /**
   * Optional XRPL destination tag
   */
  destinationTag?: number;
  /**
   * XRP token ID on NEAR (e.g., 'xrp.omft.near')
   */
  tokenId: string;
}

export interface AxelarBridgeWithdrawParams {
  /**
   * Amount in smallest unit (drops)
   */
  amount: string;
  /**
   * Final destination address on XRPL EVM (0x...)
   */
  destinationAddress: string;
  /**
   * Destination XRPL EVM chain ID for Axelar
   */
  destinationChain: string;
  /**
   * Axelar gateway address on XRPL
   */
  gatewayAddress: string;
  /**
   * Gas fee amount in drops (optional, default: 1 XRP)
   */
  gasFeeAmount?: string;
  /**
   * XRP token ID on NEAR (e.g., 'xrp.omft.near')
   */
  tokenId: string;
}

export interface WithdrawResult {
  intentHash: string;
  transactionHash?: string;
  status: 'pending' | 'completed' | 'failed';
  message: string;
}

export class WithdrawController {
  private provider: IntentsProvider;
  private messageBuilder: IntentsMessageBuilder;
  private config: WithdrawControllerConfig;

  constructor(config: WithdrawControllerConfig) {
    this.config = config;
    this.provider = new IntentsProvider({
      nearEnv: config.nearEnv,
    });
    this.messageBuilder = new IntentsMessageBuilder();
  }

  /**
   * Get withdrawal information (min amount, fees)
   */
  async getWithdrawInfo() {
    return this.provider.getWithdrawInfo();
  }

  /**
   * Get minimum withdrawal amount
   */
  async getWithdrawMinAmount(): Promise<string> {
    return this.provider.getWithdrawMinAmount();
  }

  /**
   * Get withdrawal fee
   */
  async getWithdrawFee(): Promise<string> {
    return this.provider.getWithdrawFee();
  }

  /**
   * Sign and send the withdrawal intent
   * 
   * This executes the signed intent by calling the intents contract's
   * execute_intents method with the NEP-413 signed payload.
   */
  private async signAndSendIntent(
    walletSelector: WalletSelector,
    accountId: string,
    messageResult: IntentMessageResult
  ): Promise<WithdrawResult> {
    try {
      // Get wallet instance
      const wallet = await walletSelector.wallet();

      // Sign the message using NEP-413
      const messageStr = JSON.stringify(messageResult.message);
      const nonceBytes = Uint8Array.from(
        atob(messageResult.payload.nonce),
        c => c.charCodeAt(0)
      );

      const signedData = await wallet.signMessage({
        message: messageStr,
        nonce: Buffer.from(nonceBytes),
        recipient: this.config.contractId,
      });

      if (!signedData) {
        throw new Error('Failed to sign message');
      }

      // Format signature with ed25519 prefix if not already present
      const signature = signedData.signature.startsWith('ed25519:')
        ? signedData.signature
        : `ed25519:${signedData.signature}`;

      // CRITICAL: NEAR Mobile uses Solver Relay API, not direct contract calls
      // The contract's execute_intents expects a specific format.
      // Based on the error and contract schema, we need to match the exact structure
      // that the Solver Relay would send when calling the contract.
      
      console.log('Payload being sent:', JSON.stringify(messageResult.payload, null, 2));
      
      const result = await wallet.signAndSendTransactions({
        transactions: [{
          signerId: accountId,
          receiverId: this.config.contractId,
          actions: [
            {
              enum: 'functionCall',
              functionCall: {
                methodName: 'execute_intents',
                args: Buffer.from(JSON.stringify({
                  signed: [{
                    payload: messageResult.payload,
                    standard: 'nep413',
                    signature: signature,
                    public_key: signedData.publicKey,
                  }],
                })),
                gas: BigInt('300000000000000'),
                deposit: BigInt('0'),
              },
            },
          ],
        }],
      });

      return {
        intentHash: result?.[0]?.transaction?.hash || 'pending',
        transactionHash: result?.[0]?.transaction?.hash,
        status: 'pending',
        message: 'Withdrawal intent submitted successfully',
      };
    } catch (error) {
      console.error('Failed to sign and send intent:', error);
      throw error;
    }
  }

  /**
   * Execute a simple XRPL withdrawal (no Axelar bridge)
   * 
   * This creates a withdrawal that goes directly to an XRPL address
   * via the POA bridge, optionally with a destination tag.
   * 
   * Flow:
   * 1. Build withdrawal message with simple memo format
   * 2. Sign message with user's wallet (NEP-413)
   * 3. Execute intent on intents contract
   * 4. POA bridge processes and sends to XRPL
   * 
   * @param params - Simple XRPL withdrawal parameters
   * @param walletSelector - NEAR wallet selector
   * @param accountId - User's NEAR account ID
   * @returns Withdrawal result with transaction hash
   */
  async withdrawToXRPL(
    params: SimpleXRPLWithdrawParams,
    walletSelector: WalletSelector,
    accountId: string
  ): Promise<WithdrawResult> {
    // Build the withdrawal message
    const messageResult = await this.messageBuilder.buildSimpleXRPLWithdrawMessage({
      signerId: accountId,
      tokenId: params.tokenId,
      amount: params.amount,
      xrplAddress: params.xrplAddress,
      destinationTag: params.destinationTag,
      contractId: this.config.contractId,
    });

    // Sign and send the intent
    return this.signAndSendIntent(walletSelector, accountId, messageResult);
  }

  /**
   * Execute an Axelar bridge withdrawal to XRPL EVM
   * 
   * This creates a withdrawal that goes through the Axelar bridge
   * to reach an XRPL EVM chain.
   * 
   * Flow:
   * 1. Build withdrawal message with Axelar bridge memos
   * 2. Sign message with user's wallet (NEP-413)
   * 3. Execute intent on intents contract
   * 4. POA bridge sends to Axelar gateway on XRPL
   * 5. Axelar relayers bridge to XRPL EVM chain
   * 6. User receives XRP on XRPL EVM
   * 
   * @param params - Axelar bridge withdrawal parameters
   * @param walletSelector - NEAR wallet selector
   * @param accountId - User's NEAR account ID
   * @returns Withdrawal result with transaction hash
   */
  async withdrawToXRPLEVM(
    params: AxelarBridgeWithdrawParams,
    walletSelector: WalletSelector,
    accountId: string
  ): Promise<WithdrawResult> {
    // Build the withdrawal message with Axelar bridge configuration
    const messageResult = await this.messageBuilder.buildAxelarBridgeWithdrawMessage({
      signerId: accountId,
      tokenId: params.tokenId,
      amount: params.amount,
      gatewayAddress: params.gatewayAddress,
      destinationAddress: params.destinationAddress,
      destinationChain: params.destinationChain,
      gasFeeAmount: params.gasFeeAmount,
      contractId: this.config.contractId,
    });

    // Sign and send the intent
    return this.signAndSendIntent(walletSelector, accountId, messageResult);
  }

  /**
   * Register user for token storage if needed
   * 
   * This ensures the user can receive refunds if the withdrawal fails.
   * Should be called before attempting withdrawal.
   * 
   * @param tokenId - Token contract ID (e.g., 'xrp.omft.near')
   * @param accountId - User's NEAR account ID
   * @param walletSelector - NEAR wallet selector
   */
  async registerTokenIfNeeded(
    tokenId: string,
    accountId: string,
    walletSelector: WalletSelector
  ): Promise<void> {
    try {
      const wallet = await walletSelector.wallet();
      
      await wallet.signAndSendTransactions({
        transactions: [{
          signerId: accountId,
          receiverId: tokenId,
          actions: [
            {
              enum: 'functionCall',
              functionCall: {
                methodName: 'storage_deposit',
                args: Buffer.from(JSON.stringify({
                  account_id: accountId,
                })),
                gas: BigInt('30000000000000'),
                deposit: BigInt('1250000000000000000000'), // 0.00125 NEAR
              },
            },
          ],
        }],
      });
    } catch (error) {
      // User might already be registered, which is fine
      console.log('Storage deposit result:', error);
    }
  }
}

/**
 * Create a withdraw controller instance
 */
export function createWithdrawController(
  config: WithdrawControllerConfig
): WithdrawController {
  return new WithdrawController(config);
}
