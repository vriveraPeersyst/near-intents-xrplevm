// Types for Intents-based XRP withdrawals following NEAR mobile patterns

export type IntentsSupportedBridge = 'poa' | 'direct' | 'axelar';

export interface WithdrawInfo {
  /**
   * The minimum withdrawal amount in smallest unit (e.g., drops for XRP)
   */
  minWithdrawal: string;
  /**
   * The fee for withdrawing the token in smallest unit
   */
  withdrawalFee: string;
}

export interface TokenDelta {
  /**
   * The token ID (e.g., 'xrp.omft.near')
   */
  tokenId: string;
  /**
   * The amount in smallest unit
   */
  amount: string;
}

export interface IntentsWithdrawPayload {
  intent: 'ft_withdraw' | 'native_withdraw';
  /**
   * The receiver address (XRPL or XRPL EVM address)
   */
  receiverId: string;
  /**
   * Token delta for fungible token withdrawals
   */
  tokenDelta?: TokenDelta;
  /**
   * Amount for native withdrawals
   */
  amount?: string;
  /**
   * Optional memo for the withdrawal
   * For XRP: Can include DestinationTag or Axelar bridge config
   */
  memo?: string;
  /**
   * The deadline in ISO-8601 format
   */
  deadline: string;
}

export interface Intent {
  intent: string;
  token?: string;
  receiver_id: string;
  amount: string;
  memo?: string;
  msg?: string;
}

export interface IntentMessage {
  signer_id: string;
  deadline: string;
  intents: Intent[];
}

export interface IntentMessageResult {
  message: IntentMessage;
  payload: {
    nonce: string;
    message: IntentMessage;
    recipient: string;
  };
}

export interface GetFungibleTokenWithdrawPayloadParams {
  /**
   * The receiver address
   */
  receiverId: string;
  /**
   * The amount to be withdrawn
   */
  amount: string;
  /**
   * The token ID to withdraw
   */
  tokenId: string;
  /**
   * Optional memo (e.g., for XRP DestinationTag or Axelar config)
   */
  memo?: string;
}

export interface PublishIntentParams {
  payload: IntentMessageResult['payload'];
  signature: string;
  publicKey: string;
}

export interface PublishIntentResult {
  intentHash: string;
  status: 'pending' | 'completed' | 'failed';
  transactionId?: string;
}
