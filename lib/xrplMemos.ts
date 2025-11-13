// XRPL Transaction Memo Parser for Axelar Bridge Transactions
// Parses memo fields from XRPL transactions that trigger XRPL EVM bridges

export interface XRPLMemo {
  Memo: {
    MemoType?: string;
    MemoData?: string;
    MemoFormat?: string;
  };
}

export interface ParsedBridgeMemos {
  type: string | null;
  destinationAddress: string | null;
  destinationChain: string | null;
  gasFeeAmount: string | null;
  payload: string | null;
}

/**
 * Decode hex-encoded memo field to UTF-8 string
 */
export function decodeMemoField(hexString: string): string {
  try {
    return Buffer.from(hexString, 'hex').toString('utf-8');
  } catch (error) {
    console.error('Failed to decode memo field:', error);
    return hexString;
  }
}

/**
 * Parse XRPL transaction memos for Axelar bridge information
 * 
 * @param memos - Array of XRPL memo objects from transaction
 * @returns Parsed bridge memo fields
 */
export function parseXRPLBridgeMemos(memos: XRPLMemo[] | undefined): ParsedBridgeMemos {
  const result: ParsedBridgeMemos = {
    type: null,
    destinationAddress: null,
    destinationChain: null,
    gasFeeAmount: null,
    payload: null,
  };

  if (!memos || !Array.isArray(memos)) {
    return result;
  }

  for (const memoWrapper of memos) {
    const memo = memoWrapper.Memo;
    if (!memo || !memo.MemoType || !memo.MemoData) {
      continue;
    }

    const memoType = decodeMemoField(memo.MemoType);
    const memoData = memo.MemoData;

    switch (memoType) {
      case 'type':
        result.type = decodeMemoField(memoData);
        break;
      case 'destination_address':
        // For EVM addresses, the data is hex-encoded without 0x prefix
        // Example: "30413930633041663142303766364143333466333532303334384462666165373342446133353845"
        // decodes to: "0A90c0Af1B07f6AC34f3520348Dbfae73BDa358E"
        const decodedAddress = decodeMemoField(memoData);
        result.destinationAddress = decodedAddress.startsWith('0x') ? decodedAddress : `0x${decodedAddress}`;
        break;
      case 'destination_chain':
        result.destinationChain = decodeMemoField(memoData);
        break;
      case 'gas_fee_amount':
        result.gasFeeAmount = decodeMemoField(memoData);
        break;
      case 'payload':
        // Payload is ABI-encoded data, keep as hex
        result.payload = memoData.startsWith('0x') ? memoData : `0x${memoData}`;
        break;
    }
  }

  return result;
}

/**
 * Check if transaction memos indicate an Axelar bridge transfer
 */
export function isAxelarBridgeTransaction(memos: XRPLMemo[] | undefined): boolean {
  if (!memos || !Array.isArray(memos)) {
    return false;
  }

  const parsed = parseXRPLBridgeMemos(memos);
  return parsed.type === 'interchain_transfer' || parsed.type === 'call_contract';
}

/**
 * Format parsed memos for display
 */
export function formatBridgeMemos(memos: ParsedBridgeMemos): string {
  const parts: string[] = [];

  if (memos.type) {
    parts.push(`Type: ${memos.type}`);
  }
  if (memos.destinationChain) {
    parts.push(`Destination Chain: ${memos.destinationChain}`);
  }
  if (memos.destinationAddress) {
    parts.push(`Destination Address: ${memos.destinationAddress}`);
  }
  if (memos.gasFeeAmount) {
    parts.push(`Gas Fee: ${memos.gasFeeAmount}`);
  }
  if (memos.payload) {
    parts.push(`Payload: ${memos.payload.substring(0, 20)}...`);
  }

  return parts.join(' | ');
}

/**
 * Create XRPL memos for Axelar bridge (encoding helper)
 */
export function createXRPLBridgeMemos(params: {
  destinationAddress: string;
  destinationChain: string;
  gasFeeAmount: string;
  payload?: string;
}): XRPLMemo[] {
  const memos: XRPLMemo[] = [
    {
      Memo: {
        MemoType: Buffer.from('type').toString('hex').toUpperCase(),
        MemoData: Buffer.from('interchain_transfer').toString('hex').toUpperCase(),
      },
    },
    {
      Memo: {
        MemoType: Buffer.from('destination_address').toString('hex').toUpperCase(),
        // Remove 0x prefix and hex-encode the string representation
        MemoData: Buffer.from(params.destinationAddress.replace(/^0x/i, '')).toString('hex').toUpperCase(),
      },
    },
    {
      Memo: {
        MemoType: Buffer.from('destination_chain').toString('hex').toUpperCase(),
        MemoData: Buffer.from(params.destinationChain).toString('hex').toUpperCase(),
      },
    },
    {
      Memo: {
        MemoType: Buffer.from('gas_fee_amount').toString('hex').toUpperCase(),
        MemoData: Buffer.from(params.gasFeeAmount).toString('hex').toUpperCase(),
      },
    },
  ];

  if (params.payload) {
    memos.push({
      Memo: {
        MemoType: Buffer.from('payload').toString('hex').toUpperCase(),
        // Payload should already be hex, just ensure it has no 0x prefix
        MemoData: params.payload.replace(/^0x/i, ''),
      },
    });
  }

  return memos;
}

/**
 * Fetch XRPL transaction and parse its memos
 */
export async function fetchXRPLTransactionMemos(
  txHash: string,
  rpcUrl: string = 'https://xrplcluster.com'
): Promise<ParsedBridgeMemos | null> {
  try {
    // Use xrpl.js or fetch API to get transaction
    const response = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        method: 'tx',
        params: [
          {
            transaction: txHash,
            binary: false,
          },
        ],
      }),
    });

    const data = await response.json();
    
    if (data.result && data.result.Memos) {
      return parseXRPLBridgeMemos(data.result.Memos);
    }

    return null;
  } catch (error) {
    console.error('Failed to fetch XRPL transaction:', error);
    return null;
  }
}

/**
 * Example memo types for different XRPL operations
 */
export const XRPL_MEMO_TYPES = {
  INTERCHAIN_TRANSFER: 'interchain_transfer',
  CALL_CONTRACT: 'call_contract',
  ADD_GAS: 'add_gas',
  ADD_RESERVES: 'add_reserves',
} as const;
