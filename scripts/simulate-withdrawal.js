/**
 * Simulation of NEAR → XRPL → XRPL EVM withdrawal
 * Shows memo structure before and after encoding
 */

// Simulation input (from user)
const SIMULATION_INPUT = {
  accountId: 'winningb...g.near',
  amount: '2', // 2 XRP
  balance: '6.642111', // Total balance
  destinationChain: 'mainnet',
  destinationAddress: '0xfb05692dcc812f52beced77d5cda239c3449d16f',
  receiverContract: 'intents.near',
};

// Helper: Convert string to hex (uppercase)
function hexEncode(str) {
  return Buffer.from(str, 'utf-8').toString('hex').toUpperCase();
}

// Step 1: Calculate amount in smallest units (6 decimals for XRP on NEAR)
const amountInSmallestUnits = (parseFloat(SIMULATION_INPUT.amount) * 1_000_000).toString();
console.log('═══════════════════════════════════════════════════════════════');
console.log('SIMULATION: NEAR → XRPL → XRPL EVM Withdrawal');
console.log('═══════════════════════════════════════════════════════════════\n');

console.log('📋 INPUT PARAMETERS:');
console.log('─────────────────────────────────────────────────────────────');
console.log(`Account:              ${SIMULATION_INPUT.accountId}`);
console.log(`Amount:               ${SIMULATION_INPUT.amount} XRP`);
console.log(`Amount (smallest):    ${amountInSmallestUnits} (6 decimals)`);
console.log(`Destination Chain:    XRPL EVM ${SIMULATION_INPUT.destinationChain}`);
console.log(`Destination Address:  ${SIMULATION_INPUT.destinationAddress}`);
console.log(`Receiver Contract:    ${SIMULATION_INPUT.receiverContract}\n`);

// Step 2: Determine chain-specific values
const xrplEvmChain = {
  name: 'XRPL EVM',
  chainId: 1440000,
  axelarChainId: 'xrpl-evm',
};

const axelarGateway = 'rfmS3zqrQrka8wVyhXifEeyTwe8AMz2Yhw'; // Axelar gateway on XRPL mainnet (ITS/Gateway)
const xrpToken = 'xrp.omft.near'; // XRP token on NEAR

console.log('🔗 CHAIN CONFIGURATION:');
console.log('─────────────────────────────────────────────────────────────');
console.log(`XRPL EVM Chain:       ${xrplEvmChain.name}`);
console.log(`Chain ID:             ${xrplEvmChain.chainId}`);
console.log(`Axelar Chain ID:      ${xrplEvmChain.axelarChainId}`);
console.log(`Axelar Gateway:       ${axelarGateway}`);
console.log(`XRP Token (NEAR):     ${xrpToken}\n`);

// Step 3: Create Axelar memos (BEFORE encoding)
const destinationAddressClean = SIMULATION_INPUT.destinationAddress.replace(/^0x/i, '');
const gasFeeAmount = '1000000'; // Default gas fee: 1 XRP (1,000,000 drops)

console.log('📝 AXELAR MEMOS (BEFORE ENCODING):');
console.log('─────────────────────────────────────────────────────────────');
console.log('Field 1:');
console.log(`  MemoType:  "type"`);
console.log(`  MemoData:  "interchain_transfer"`);
console.log('');
console.log('Field 2:');
console.log(`  MemoType:  "destination_address"`);
console.log(`  MemoData:  "${destinationAddressClean}"`);
console.log('');
console.log('Field 3:');
console.log(`  MemoType:  "destination_chain"`);
console.log(`  MemoData:  "${xrplEvmChain.axelarChainId}"`);
console.log('');
console.log('Field 4:');
console.log(`  MemoType:  "gas_fee_amount"`);
console.log(`  MemoData:  "${gasFeeAmount}"`);
console.log('');

// Step 4: Encode memos to hex
const axelarMemosEncoded = [
  {
    Memo: {
      MemoType: hexEncode('type'),
      MemoData: hexEncode('interchain_transfer'),
    },
  },
  {
    Memo: {
      MemoType: hexEncode('destination_address'),
      MemoData: hexEncode(destinationAddressClean),
    },
  },
  {
    Memo: {
      MemoType: hexEncode('destination_chain'),
      MemoData: hexEncode(xrplEvmChain.axelarChainId),
    },
  },
  {
    Memo: {
      MemoType: hexEncode('gas_fee_amount'),
      MemoData: hexEncode(gasFeeAmount),
    },
  },
];

console.log('🔐 AXELAR MEMOS (AFTER HEX ENCODING):');
console.log('─────────────────────────────────────────────────────────────');
axelarMemosEncoded.forEach((memo, index) => {
  console.log(`Field ${index + 1}:`);
  console.log(`  MemoType:  ${memo.Memo.MemoType}`);
  console.log(`  MemoData:  ${memo.Memo.MemoData}`);
  console.log('');
});

// Step 5: JSON stringify for NEAR withdrawal params
const memosJsonString = JSON.stringify(axelarMemosEncoded);

console.log('📦 MEMOS AS JSON STRING (for NEAR withdrawal):');
console.log('─────────────────────────────────────────────────────────────');
console.log(memosJsonString);
console.log('');
console.log(`Length: ${memosJsonString.length} characters`);
console.log('');

// Step 6: Show the complete withdrawal parameters sent to NEAR
console.log('🚀 NEAR WITHDRAWAL PARAMETERS:');
console.log('─────────────────────────────────────────────────────────────');
const withdrawalParams = {
  assetId: `nep141:${xrpToken}`,
  amount: amountInSmallestUnits,
  destinationAddress: axelarGateway,
  destinationMemo: memosJsonString,
  feeInclusive: false,
  routeConfig: {
    type: 'PoaBridge',
    chain: 'XRPL',
  },
};

console.log(JSON.stringify(withdrawalParams, null, 2));
console.log('');

// Step 7: Explain what happens on XRPL
console.log('💡 WHAT HAPPENS ON XRPL:');
console.log('─────────────────────────────────────────────────────────────');
console.log('1. POA bridge receives the withdrawal from NEAR');
console.log('2. POA bridge creates XRPL transaction with:');
console.log(`   Destination: ${axelarGateway}`);
console.log(`   Amount: ${amountInSmallestUnits} drops`);
console.log('   Memos: (see below)');
console.log('');
console.log('3. XRPL transaction structure:');
const xrplTx = {
  TransactionType: 'Payment',
  Account: '<POA_BRIDGE_ADDRESS>',
  Destination: axelarGateway,
  Amount: amountInSmallestUnits, // In drops
  Memos: axelarMemosEncoded,
};
console.log(JSON.stringify(xrplTx, null, 2));
console.log('');

// Step 8: Decode one memo to show the process
console.log('🔍 DECODING EXAMPLE (Field 2 - destination_address):');
console.log('─────────────────────────────────────────────────────────────');
console.log(`Encoded MemoType:  ${axelarMemosEncoded[1].Memo.MemoType}`);
console.log(`Decoded MemoType:  "${Buffer.from(axelarMemosEncoded[1].Memo.MemoType, 'hex').toString('utf-8')}"`);
console.log('');
console.log(`Encoded MemoData:  ${axelarMemosEncoded[1].Memo.MemoData}`);
console.log(`Decoded MemoData:  "${Buffer.from(axelarMemosEncoded[1].Memo.MemoData, 'hex').toString('utf-8')}"`);
console.log('');

// Step 9: Final outcome
console.log('✨ FINAL OUTCOME:');
console.log('─────────────────────────────────────────────────────────────');
console.log('1. Axelar relayers detect the XRPL transaction');
console.log('2. They read the Memos to understand:');
console.log(`   - Type: interchain_transfer`);
console.log(`   - Destination: ${SIMULATION_INPUT.destinationAddress} (on XRPL EVM)`);
console.log(`   - Chain: ${xrplEvmChain.axelarChainId}`);
console.log(`   - Gas: ${gasFeeAmount} (paid by relayers if 0)`);
console.log('3. Axelar bridges the XRP to XRPL EVM');
console.log(`4. User receives ${SIMULATION_INPUT.amount} XRP at ${SIMULATION_INPUT.destinationAddress}`);
console.log('   on XRPL EVM Mainnet (Chain ID: 1440000)');
console.log('');

console.log('═══════════════════════════════════════════════════════════════');
console.log('SIMULATION COMPLETE');
console.log('═══════════════════════════════════════════════════════════════');
