# POA Bridge Feature Request: XRPL Memos Field Support

## Summary

Request to add support for XRPL's `Memos` array field (in addition to existing `DestinationTag` support) to enable Axelar ITS cross-chain transfers from NEAR → XRPL → XRPL EVM.

## Current Behavior

### What Works ✅
- POA Bridge successfully converts numeric `destinationMemo` values to XRPL's `DestinationTag` field
- Example: `destinationMemo: "123456789"` → XRPL transaction includes `DestinationTag: 123456789`

### What Doesn't Work ❌
- Non-numeric `destinationMemo` values are stripped/ignored
- Example: `destinationMemo: "xrpl-evm-mainnet:742d35Cc6634C0532925a3b8D84B2021F90a51A3:1000000"`
  - Intent memo: `WITHDRAW_TO:rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc:xrpl-evm-mainnet:742d35Cc...`
  - Resulting XRPL transaction: **No memos field at all**

## Testing Evidence

### Test 1: Numeric Destination Tag ✅
**Intent Memo:**
```
WITHDRAW_TO:rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc:123456789
```

**XRPL Transaction Result:**
```json
{
  "TransactionType": "Payment",
  "Account": "r9R8jciZBYGq32DxxQrBPi5ysZm67iQitH",
  "Destination": "rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc",
  "DestinationTag": 123456789,
  "Amount": "1000000",
  "hash": "D34A0B89EB512DC72D797154D5D3F1D917E16D191F1BA7C6573FE721E99E951B"
}
```
**Status:** ✅ Works perfectly

### Test 2: Axelar ITS Memo Format ❌
**Intent Memo:**
```
WITHDRAW_TO:rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc:xrpl-evm-mainnet:742d35Cc6634C0532925a3b8D84B2021F90a51A3:1000000
```

**XRPL Transaction Result:**
```json
{
  "TransactionType": "Payment",
  "Account": "r9R8jciZBYGq32DxxQrBPi5ysZm67iQitH",
  "Destination": "rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc",
  "Amount": "2000000",
  "hash": "99437FA9153580676CB61100871C0E770BC107F21D7D914E5D3BD7ADD47D1F87"
}
```
**Status:** ❌ No memos or destination tag in XRPL transaction

## Use Case: Axelar ITS Integration

### Goal
Enable cross-chain XRP transfers: **NEAR → XRPL → XRPL EVM** via Axelar Interchain Token Service (ITS)

### Flow
1. User initiates withdrawal from NEAR using Defuse SDK
2. POA Bridge processes intent and creates XRPL transaction
3. XRPL transaction should include Axelar ITS routing information in `Memos` field
4. Axelar relayers detect the memo and bridge assets to XRPL EVM
5. User receives XRP on XRPL EVM chain

### Required Memo Format (Axelar ITS on XRPL)

XRPL transactions need the `Memos` array field with specific structure:

```json
{
  "Memos": [
    {
      "Memo": {
        "MemoType": "hex_encoded_type",
        "MemoData": "hex_encoded_data",
        "MemoFormat": "hex_encoded_format"
      }
    }
  ]
}
```

**Example for Axelar ITS:**
```json
{
  "Memos": [
    {
      "Memo": {
        "MemoType": "7872706C2D65766D2D6D61696E6E6574",  // "xrpl-evm-mainnet" in hex
        "MemoData": "373432643335436336363334433035333239323561336238443834423230323146393061353141333A31303030303030",  // destination:gasAmount in hex
        "MemoFormat": "746578742F706C61696E"  // "text/plain" in hex
      }
    }
  ]
}
```

## Proposed Solution

### Option 1: Extend POA Bridge Backend (Recommended)

**Enhance the POA bridge backend to support XRPL `Memos` field:**

1. **Parse `destinationMemo` intelligently:**
   - If numeric (0-4294967295) → Use as `DestinationTag` (current behavior)
   - If non-numeric string → Encode into `Memos` array

2. **Memo Encoding Logic:**
   ```typescript
   // Pseudo-code for backend
   function createXRPLTransaction(memo: string) {
     // Check if numeric destination tag
     if (/^\d+$/.test(memo) && parseInt(memo) <= 4294967295) {
       return { DestinationTag: parseInt(memo) };
     }
     
     // Otherwise, create Memos array
     return {
       Memos: [
         {
           Memo: {
             MemoType: Buffer.from('application/data').toString('hex'),
             MemoData: Buffer.from(memo).toString('hex'),
             MemoFormat: Buffer.from('text/plain').toString('hex')
           }
         }
       ]
     };
   }
   ```

3. **Backward Compatible:**
   - Existing numeric destination tags continue working
   - New functionality for complex memos

### Option 2: Structured Memo Format

**Allow structured memo passing from SDK to backend:**

1. **Extend `WithdrawalParams` interface:**
   ```typescript
   interface WithdrawalParams {
     assetId: string;
     amount: bigint;
     destinationAddress: string;
     destinationMemo?: string | XRPLMemoConfig;  // Extended
     feeInclusive: boolean;
     routeConfig?: RouteConfig;
   }
   
   interface XRPLMemoConfig {
     type?: 'destination_tag' | 'memos';
     value: string | XRPLMemoField[];
   }
   
   interface XRPLMemoField {
     MemoType?: string;
     MemoData: string;
     MemoFormat?: string;
   }
   ```

2. **Usage Example:**
   ```typescript
   await sdk.processWithdrawal({
     withdrawalParams: {
       assetId: "nep141:xrp.omft.near",
       amount: 2000000n,
       destinationAddress: "rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc",
       destinationMemo: {
         type: 'memos',
         value: [{
           MemoData: "xrpl-evm-mainnet:742d35Cc...:1000000"
         }]
       },
       feeInclusive: false
     }
   });
   ```

## Technical Details

### SDK Code Analysis

**Current Implementation:** `/node_modules/@defuse-protocol/intents-sdk/dist/src/bridges/poa-bridge/poa-bridge-utils.js`

```javascript
function createWithdrawMemo({ receiverAddress, xrpMemo }) {
  const memo = ["WITHDRAW_TO", receiverAddress];
  if (xrpMemo != null && xrpMemo !== "") memo.push(xrpMemo);
  return memo.join(":");
}
```

**POA Bridge Backend:** `https://bridge.chaindefuser.com`
- Backend parses the `WITHDRAW_TO:address:xrpMemo` format
- Currently only processes numeric `xrpMemo` as DestinationTag
- Non-numeric values are discarded

### XRPL Memos Field Documentation

XRPL supports arbitrary data in the `Memos` field:
- Each memo can be up to 1KB
- Multiple memos can be included (array)
- Fields are hex-encoded
- Official docs: https://xrpl.org/docs/references/protocol/transactions/types/payment#memos-field

## Benefits

1. **Enables Axelar Integration**: Unlocks NEAR → XRPL → XRPL EVM flow
2. **Backward Compatible**: Existing numeric destination tags still work
3. **Future-Proof**: Opens door for other XRPL memo-based protocols
4. **Maintains Security**: No changes to existing security model

## Alternative Workarounds (Less Ideal)

### Two-Step Process
1. Withdraw XRP from NEAR to user's XRPL address via POA bridge
2. User manually sends XRP to Axelar gateway with proper memos using `xrpl.js`

**Drawbacks:**
- Poor UX (requires two transactions)
- User needs XRPL wallet and XRP for fees
- Higher friction for adoption

## Repository & Testing

**Project:** https://github.com/Peersyst/near-mobile (private fork)
**Testing Branch:** `near-xrplevm` 
**Test Implementation:** `/lib/intents/defuseSDK.ts`

All tests were performed on NEAR mainnet using official Defuse SDK v0.30.1.

## Contact

For questions or clarification:
- GitHub: @vrcasadella
- Project: NEAR to XRPL EVM Bridge Integration

## References

1. Defuse Protocol SDK: https://github.com/defuse-protocol/sdk-monorepo
2. XRPL Transaction Format: https://xrpl.org/docs/references/protocol/transactions/common-fields
3. XRPL Memos Field: https://xrpl.org/docs/references/protocol/transactions/types/payment#memos-field
4. Axelar ITS Documentation: https://docs.axelar.dev/dev/send-tokens/interchain-tokens/intro

---

**Date:** November 11, 2025
**SDK Version:** @defuse-protocol/intents-sdk v0.30.1
**Status:** Feature Request
