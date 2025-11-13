// Intents Message Builder for XRP withdrawals via POA Bridge
// Based on NEAR mobile's NearIntentsMessageBuilder pattern

import type {
  IntentsWithdrawPayload,
  Intent,
  IntentMessage,
  IntentMessageResult,
} from './types';
import {
  createAxelarInterchainTransferMemos,
  encodeAxelarMemosForPOABridge,
} from '../axelar';

export interface BuildWithdrawMessageParams {
  signerId: string;
  payload: IntentsWithdrawPayload;
  contractId: string;
}

export class IntentsMessageBuilder {
  /**
   * Generate a cryptographic nonce for NEP-413 signing
   */
  private generateNonce(): { bytes: Uint8Array; base64: string } {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const base64 = btoa(String.fromCharCode(...bytes));
    return { bytes, base64 };
  }

  /**
   * Build intents for a POA bridge withdrawal
   * 
   * This creates the intent object that will be included in the NEP-413 message.
   * The memo field format depends on the withdrawal type:
   * 
   * 1. Simple XRPL withdrawal:
   *    memo: "WITHDRAW_TO:<xrpl_address>" or "WITHDRAW_TO:<xrpl_address>:<destination_tag>"
   * 
   * 2. Axelar bridge withdrawal:
   *    memo: "WITHDRAW_TO:<gateway_address>:<url_encoded_axelar_config>"
   * 
   * @param payload - The withdrawal payload
   * @returns Array of intents
   */
  private buildFTPoaWithdrawIntents(payload: IntentsWithdrawPayload): Intent[] {
    if (!payload.tokenDelta) {
      throw new Error('Token delta is required for FT withdrawal');
    }

    const memoParts = ['WITHDRAW_TO', payload.receiverId];
    
    // Add memo if provided (could be destination tag or Axelar config)
    if (payload.memo) {
      memoParts.push(payload.memo);
    }

    return [
      {
        intent: 'ft_withdraw',
        token: payload.tokenDelta.tokenId,
        receiver_id: payload.tokenDelta.tokenId, // Same as token for POA bridge
        amount: payload.tokenDelta.amount,
        memo: memoParts.join(':'),
      },
    ];
  }

  /**
   * Build intents for a native NEAR withdrawal
   * (Not used for XRP, but included for completeness)
   */
  private buildNativeWithdrawIntents(payload: IntentsWithdrawPayload): Intent[] {
    if (!payload.amount) {
      throw new Error('Amount is required for native withdrawal');
    }

    return [
      {
        intent: 'native_withdraw',
        receiver_id: payload.receiverId,
        amount: payload.amount,
      },
    ];
  }

  /**
   * Build the withdraw intents based on payload type
   */
  private buildWithdrawIntents(payload: IntentsWithdrawPayload): Intent[] {
    if (payload.intent === 'native_withdraw') {
      return this.buildNativeWithdrawIntents(payload);
    } else {
      return this.buildFTPoaWithdrawIntents(payload);
    }
  }

  /**
   * Build a complete NEP-413 intent message for withdrawal
   * 
   * This creates the full message structure that needs to be signed by the user's wallet.
   * The message follows the NEP-413 standard for structured data signing.
   * 
   * @param params - Message build parameters
   * @returns The intent message and payload ready for signing
   */
  async buildWithdrawMessage(
    params: BuildWithdrawMessageParams
  ): Promise<IntentMessageResult> {
    const { signerId, payload, contractId } = params;
    
    // Build the intents array
    const intents = this.buildWithdrawIntents(payload);

    // Create the message object
    const message: IntentMessage = {
      signer_id: signerId,
      deadline: payload.deadline,
      intents,
    };

    // Generate nonce for NEP-413
    const nonce = this.generateNonce();

    // Create the complete payload for signing
    const signingPayload = {
      nonce: nonce.base64,
      message,
      recipient: contractId,
    };

    return {
      message,
      payload: signingPayload,
    };
  }

  /**
   * Build a withdrawal message with Axelar bridge memos
   * 
   * This is a convenience method for creating withdrawals that go through
   * the Axelar bridge to XRPL EVM chains.
   * 
   * @param params - Message build parameters with Axelar configuration
   * @returns The intent message ready for signing
   */
  async buildAxelarBridgeWithdrawMessage(params: {
    signerId: string;
    tokenId: string;
    amount: string;
    gatewayAddress: string;
    destinationAddress: string;
    destinationChain: string;
    gasFeeAmount?: string;
    contractId: string;
  }): Promise<IntentMessageResult> {
    const {
      signerId,
      tokenId,
      amount,
      gatewayAddress,
      destinationAddress,
      destinationChain,
      gasFeeAmount,
      contractId,
    } = params;

    // Encode Axelar memos for POA bridge
    const axelarMemo = encodeAxelarMemosForPOABridge(gatewayAddress, {
      destinationAddress,
      destinationChain,
      gasFeeAmount: gasFeeAmount || '1000000', // 1 XRP default
    });

    // Create the withdrawal payload with Axelar memo
    const payload: IntentsWithdrawPayload = {
      intent: 'ft_withdraw',
      tokenDelta: {
        tokenId,
        amount,
      },
      receiverId: gatewayAddress,
      memo: axelarMemo,
      deadline: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    return this.buildWithdrawMessage({
      signerId,
      payload,
      contractId,
    });
  }

  /**
   * Build a simple XRPL withdrawal message (no Axelar bridge)
   * 
   * This creates a direct withdrawal to an XRPL address, optionally with a destination tag.
   * 
   * @param params - Message build parameters for simple XRPL withdrawal
   * @returns The intent message ready for signing
   */
  async buildSimpleXRPLWithdrawMessage(params: {
    signerId: string;
    tokenId: string;
    amount: string;
    xrplAddress: string;
    destinationTag?: number;
    contractId: string;
  }): Promise<IntentMessageResult> {
    const { signerId, tokenId, amount, xrplAddress, destinationTag, contractId } = params;

    // Create simple withdrawal payload
    const payload: IntentsWithdrawPayload = {
      intent: 'ft_withdraw',
      tokenDelta: {
        tokenId,
        amount,
      },
      receiverId: xrplAddress,
      memo: destinationTag?.toString(), // Optional destination tag
      deadline: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
    };

    return this.buildWithdrawMessage({
      signerId,
      payload,
      contractId,
    });
  }
}

/**
 * Create an intents message builder instance
 */
export function createIntentsMessageBuilder(): IntentsMessageBuilder {
  return new IntentsMessageBuilder();
}
