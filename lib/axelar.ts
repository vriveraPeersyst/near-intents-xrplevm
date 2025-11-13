// Axelar Bridge Integration for XRPL
// Encodes memo fields for Axelar ITS (Interchain Token Service) transfers on XRPL

export interface AxelarInterchainTransferParams {
  destinationAddress: string; // EVM address on XRPL EVM (with or without 0x)
  destinationChain: string; // e.g., "xrpl-evm-mainnet", "xrpl-evm-devnet"
  gasFeeAmount: string; // Amount in drops for gas fees
  payload?: string; // Optional GMP payload (hex string)
}

/**
 * Converts string to hex encoding (uppercase) for XRPL memo
 */
export function hexEncode(str: string): string {
  return Buffer.from(str, 'utf-8').toString('hex').toUpperCase();
}

/**
 * Creates XRPL memo objects for Axelar interchain transfer
 * Based on: https://github.com/axelarnetwork/axelar-contract-deployments/tree/main/xrpl
 */
export function createAxelarInterchainTransferMemos(
  params: AxelarInterchainTransferParams
): Array<{ Memo: { MemoType: string; MemoData: string } }> {
  // Remove 0x prefix if present
  const cleanAddress = params.destinationAddress.replace(/^0x/i, '');

  const memos: Array<{ Memo: { MemoType: string; MemoData: string } }> = [
    {
      Memo: {
        MemoType: hexEncode('type'),
        MemoData: hexEncode('interchain_transfer'),
      },
    },
    {
      Memo: {
        MemoType: hexEncode('destination_address'),
        // Hex encode the address string (not the hex bytes)
        MemoData: hexEncode(cleanAddress),
      },
    },
    {
      Memo: {
        MemoType: hexEncode('destination_chain'),
        MemoData: hexEncode(params.destinationChain),
      },
    },
    {
      Memo: {
        MemoType: hexEncode('gas_fee_amount'),
        MemoData: hexEncode(params.gasFeeAmount),
      },
    },
  ];

  // Add payload memo if provided (for GMP calls)
  if (params.payload) {
    memos.push({
      Memo: {
        MemoType: hexEncode('payload'),
        // Payload should already be hex-encoded ABI data
        MemoData: params.payload,
      },
    });
  }

  return memos;
}

/**
 * Creates XRPL memo objects for Axelar GMP call_contract
 */
export function createAxelarCallContractMemos(params: {
  destinationAddress: string;
  destinationChain: string;
  payload: string;
}): Array<{ Memo: { MemoType: string; MemoData: string } }> {
  const cleanAddress = params.destinationAddress.replace(/^0x/i, '');

  return [
    {
      Memo: {
        MemoType: hexEncode('type'),
        MemoData: hexEncode('call_contract'),
      },
    },
    {
      Memo: {
        MemoType: hexEncode('destination_address'),
        MemoData: hexEncode(cleanAddress),
      },
    },
    {
      Memo: {
        MemoType: hexEncode('destination_chain'),
        MemoData: hexEncode(params.destinationChain),
      },
    },
    {
      Memo: {
        MemoType: hexEncode('payload'),
        MemoData: params.payload,
      },
    },
  ];
}

/**
 * Axelar gateway addresses on XRPL (by environment)
 * From: https://github.com/axelarnetwork/axelar-contract-deployments
 * 
 * NOTE: Currently using test address rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc for testing
 */
export const AXELAR_GATEWAY_ADDRESSES = {
  production: 'rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc', // TEST ADDRESS - Replace with actual gateway when ready
  stage: 'rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc', // TEST ADDRESS
  devnet: 'rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc', // TEST ADDRESS
} as const;

export type AxelarEnvironment = keyof typeof AXELAR_GATEWAY_ADDRESSES;

/**
 * Gets the Axelar gateway address for a given environment
 */
export function getAxelarGatewayAddress(env: AxelarEnvironment): string {
  return AXELAR_GATEWAY_ADDRESSES[env];
}

/**
 * Validates an Axelar destination chain identifier
 */
export function isValidAxelarChain(chain: string): boolean {
  const validChains = [
    'xrpl-evm',
    'xrpl-evm-testnet',
  ];
  return validChains.includes(chain);
}

/**
 * Encodes Axelar memos as a string for POA bridge memo field
 * Format: WITHDRAW_TO:<address>:<serialized_memos>
 * 
 * The POA bridge expects the memo field to be a simple string, not JSON.
 * The serialized memos are URL-encoded JSON to avoid special characters.
 */
export function encodeAxelarMemosForPOABridge(
  gatewayAddress: string,
  params: AxelarInterchainTransferParams
): string {
  const memos = createAxelarInterchainTransferMemos(params);
  // Serialize memos as JSON and URL-encode to avoid special characters in memo field
  const serializedMemos = encodeURIComponent(JSON.stringify(memos));
  return `WITHDRAW_TO:${gatewayAddress}:${serializedMemos}`;
}

/**
 * @deprecated Use encodeAxelarMemosForPOABridge instead
 * Encodes the complete memo field for NEAR withdrawal params
 * This will be stored in the destinationMemo field
 */
export function encodeAxelarMemosForNEAR(
  params: AxelarInterchainTransferParams
): string {
  const memos = createAxelarInterchainTransferMemos(params);
  return JSON.stringify(memos);
}
