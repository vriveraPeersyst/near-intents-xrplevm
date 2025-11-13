// Intents Provider for XRP withdrawals via POA Bridge
// Based on NEAR mobile's NearIntentsWithdrawProvider pattern

import type {
  IntentsSupportedBridge,
  WithdrawInfo,
  IntentsWithdrawPayload,
  GetFungibleTokenWithdrawPayloadParams,
} from './types';

export interface IntentsProviderConfig {
  /**
   * NEAR environment
   */
  nearEnv: 'production' | 'stage';
  /**
   * Withdrawal deadline in milliseconds (default: 5 minutes)
   */
  withdrawDeadlineMs?: number;
}

export class IntentsProvider {
  private config: IntentsProviderConfig;
  private readonly DEFAULT_DEADLINE_MS = 5 * 60 * 1000; // 5 minutes

  constructor(config: IntentsProviderConfig) {
    this.config = {
      ...config,
      withdrawDeadlineMs: config.withdrawDeadlineMs || this.DEFAULT_DEADLINE_MS,
    };
  }

  /**
   * Get the withdraw deadline in ISO-8601 format
   */
  private getWithdrawDeadline(): string {
    return new Date(Date.now() + this.config.withdrawDeadlineMs!).toISOString();
  }

  /**
   * Get the withdraw gateway/bridge type for XRP
   * XRP always uses POA bridge
   */
  async getWithdrawGateway(): Promise<IntentsSupportedBridge> {
    return 'poa';
  }

  /**
   * Get withdrawal info for XRP
   * In production, this should query the POA bridge API
   * For now, we use sensible defaults
   */
  async getWithdrawInfo(): Promise<WithdrawInfo> {
    // POA bridge typical values for XRP
    // These should be fetched from POA bridge API in production
    return {
      minWithdrawal: '10000000', // 10 XRP minimum (in drops, 6 decimals)
      withdrawalFee: '1000000',   // 1 XRP fee (in drops)
    };
  }

  /**
   * Get the minimum withdrawal amount for XRP
   */
  async getWithdrawMinAmount(): Promise<string> {
    const info = await this.getWithdrawInfo();
    return info.minWithdrawal;
  }

  /**
   * Get the withdrawal fee for XRP
   */
  async getWithdrawFee(): Promise<string> {
    const info = await this.getWithdrawInfo();
    return info.withdrawalFee;
  }

  /**
   * Create a fungible token withdrawal payload for XRP
   * 
   * This creates the payload that will be used to build the intent message.
   * The memo field can contain:
   * - Simple format: Just destination tag as string
   * - Axelar format: URL-encoded JSON with Axelar bridge configuration
   * 
   * @param params - Withdrawal parameters
   * @returns The withdrawal payload
   */
  async getFungibleTokenWithdrawPayload(
    params: GetFungibleTokenWithdrawPayloadParams
  ): Promise<IntentsWithdrawPayload> {
    return {
      intent: 'ft_withdraw',
      tokenDelta: {
        tokenId: params.tokenId,
        amount: params.amount,
      },
      receiverId: params.receiverId,
      memo: params.memo,
      deadline: this.getWithdrawDeadline(),
    };
  }

  /**
   * Create a native NEAR withdrawal payload
   * (Not used for XRP, but included for completeness)
   */
  async getNativeWithdrawPayload(params: {
    receiverId: string;
    amount: string;
  }): Promise<IntentsWithdrawPayload> {
    return {
      intent: 'native_withdraw',
      receiverId: params.receiverId,
      amount: params.amount,
      deadline: this.getWithdrawDeadline(),
    };
  }
}

/**
 * Create an intents provider instance
 */
export function createIntentsProvider(
  config: IntentsProviderConfig
): IntentsProvider {
  return new IntentsProvider(config);
}
