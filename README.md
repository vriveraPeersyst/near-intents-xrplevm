# NEAR to XRPL EVM Bridge

A Next.js decentralized application for withdrawing XRP from NEAR Protocol to XRPL EVM sidechains via the Axelar bridge on XRP Ledger.

## ⚠️ Current Test Configuration

**TEST MODE**: This application is currently configured to send XRP to a test address (`rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc`) instead of the Axelar gateway. See **[TEST_ADDRESS_CONFIG.md](./TEST_ADDRESS_CONFIG.md)** for details.

## Features

- 🔐 **NEAR Wallet Integration**: Connect with NEAR Mobile Wallet, MyNearWallet, and other NEAR wallets via WalletConnect
- 🌉 **Cross-Chain Bridge**: Withdraw XRP from NEAR to XRPL EVM sidechains
- 🔗 **Axelar Integration**: Uses Axelar's Interchain Token Service (ITS) for bridging
- 📱 **Mobile Support**: Full support for NEAR Mobile Wallet via WalletConnect
- 🎯 **XRPL EVM Chains**: Support for Mainnet, Devnet, and Sidechain
- ⚡ **POA Bridge**: Leverages NEAR's Proof-of-Authority bridge to XRPL
- 🎨 **Modern UI**: Built with Next.js 15, React 19, and Tailwind CSS v4
- 📊 **Transaction Tracking**: Parse and display XRPL bridge memos for complete visibility
- 🏗️ **NEAR Mobile Architecture**: Controller-based withdrawal system inspired by NEAR mobile app

## 📚 Documentation

- **[NEAR Mobile Implementation](./NEAR_MOBILE_IMPLEMENTATION.md)** - 🏗️ NEW: Controller-based architecture
- **[TEST ADDRESS CONFIG](./TEST_ADDRESS_CONFIG.md)** - ⚠️ Current test setup and monitoring
- **[XRPL Memo Quick Reference](./XRPL_MEMO_QUICK_REFERENCE.md)** - Quick reference for parsing bridge memos
- **[XRPL Memo Guide](./XRPL_MEMO_GUIDE.md)** - Comprehensive guide to XRPL bridge memo structure
- **[Implementation Details](./XRPL_BRIDGE_MEMO_IMPLEMENTATION.md)** - Architecture and implementation
- **[Bridge Flow](./BRIDGE_FLOW.md)** - Complete bridge flow documentation
- **[Testing Guide](./TESTING.md)** - How to test the integration

## How It Works

1. **User initiates withdrawal** from NEAR Protocol
2. **NEAR intent created** with Axelar gateway as destination on XRPL
3. **POA bridge executes** Payment transaction to Axelar multisig on XRPL (with structured memos)
4. **Axelar relayers** detect the ITS transfer via memo fields
5. **XRPL EVM receives** bridged XRP on destination chain

**Important**: Bridge transactions use **structured memos** (not simple destination tags) to encode routing information. See [XRPL Memo Guide](./XRPL_MEMO_GUIDE.md) for details.

## 🌐 Supported Networks

### Source Chain (NEAR)
- NEAR Protocol Mainnet/Testnet
- Bridged XRP token: `xrp.omft.near`

### Intermediate Bridge (XRPL)
- XRP Ledger Mainnet
- Axelar Gateway Multisig Address

### Destination Chains (XRPL EVM)
- **XRPL EVM Mainnet**: Chain ID 1440000
- **XRPL EVM Devnet**: Chain ID 1440002  
- **XRPL EVM Sidechain**: Chain ID 1440001

## 🚀 Getting Started

### Prerequisites

- **Node.js**: 18.x or higher
- **npm**: 9.x or higher
- **NEAR Wallet**: For source transactions
- **MetaMask**: For XRPL EVM destination

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/near-xrplevm.git
cd near-xrplevm

# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your configuration
```

### Environment Variables

Create a `.env.local` file:

```env
# NEAR Configuration
NEXT_PUBLIC_NEAR_NETWORK=mainnet
NEXT_PUBLIC_NEAR_CONTRACT_ID=v1.intents-marketplace.near

# WalletConnect (for NEAR Mobile Wallet)
# Get your project ID from https://cloud.walletconnect.com
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_project_id_here

# Axelar Gateway on XRPL
NEXT_PUBLIC_AXELAR_GATEWAY_MAINNET=rAxelarGatewayAddress

# XRPL EVM Networks
NEXT_PUBLIC_XRPL_EVM_MAINNET_RPC=https://rpc.xrplevm.org
NEXT_PUBLIC_XRPL_EVM_DEVNET_RPC=https://rpc-devnet.xrplevm.org
```

**Important**: Get a WalletConnect project ID from [cloud.walletconnect.com](https://cloud.walletconnect.com) to enable NEAR Mobile Wallet support.

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## 📋 Transaction Flow

### Understanding Bridge Memos

**Important**: When bridging to XRPL EVM, the XRPL transaction does NOT use a simple destination tag. Instead, it uses **structured memos** that encode all bridge routing information:

```typescript
// XRPL Transaction Memos for Axelar Bridge
Memos: [
  {
    Memo: {
      MemoType: "74797065",  // hex("type")
      MemoData: "696e746572636861696e5f7472616e73666572"  // hex("interchain_transfer")
    }
  },
  {
    Memo: {
      MemoType: "64657374696e6174696f6e5f61646472657373",  // hex("destination_address")
      MemoData: "30413930633041663142303766364143333466333532303334384462666165373342446133353845"
      // ^ hex("0A90c0Af1B07f6AC34f3520348Dbfae73BDa358E") - your EVM address
    }
  },
  {
    Memo: {
      MemoType: "64657374696E6174696F6E5F636861696E",  // hex("destination_chain")
      MemoData: "7872706c2d65766d"  // hex("xrpl-evm")
    }
  },
  {
    Memo: {
      MemoType: "6761735f6665655f616d6f756e74",  // hex("gas_fee_amount")
      MemoData: "31373030303030"  // hex("1700000") - 1.7 XRP
    }
  }
]
```

### Parsing XRPL Bridge Memos

Use the provided utility to parse XRPL transaction memos:

```typescript
import { parseXRPLBridgeMemos, fetchXRPLTransactionMemos } from '@/lib/xrplMemos';

// Option 1: Parse memos from transaction object
const memos = parseXRPLBridgeMemos(xrplTransaction.Memos);
console.log('Destination:', memos.destinationAddress);
console.log('Chain:', memos.destinationChain);
console.log('Gas Fee:', memos.gasFeeAmount);

// Option 2: Fetch and parse directly by transaction hash
const memos = await fetchXRPLTransactionMemos('XRPL_TX_HASH');
```

See [XRPL_MEMO_GUIDE.md](./XRPL_MEMO_GUIDE.md) for complete documentation.

### 1. Withdrawal Parameters
```typescript
{
  assetId: "nep141:xrp.omft.near",
  amount: "1000000",  // 1 XRP in 6 decimals
  destinationAddress: "rAxelar...",  // Axelar gateway on XRPL
  destinationMemo: JSON.stringify(axelarMemos),
  feeInclusive: false,
  routeConfig: createDefaultRoute()
}
```

### 2. Axelar Memos on XRPL
```json
[
  {
    "Memo": {
      "MemoType": "74797065",  // hex("type")
      "MemoData": "696e746572636861696e5f7472616e73666572"  // hex("interchain_transfer")
    }
  },
  {
    "Memo": {
      "MemoType": "64657374696e6174696f6e5f61646472657373",  // hex("destination_address")
      "MemoData": "30783061393063304166314230376636414333346633353230333438446266616537334244613335384500"
    }
  },
  {
    "Memo": {
      "MemoType": "64657374696E6174696F6E5F636861696E",  // hex("destination_chain")
      "MemoData": "7872706c2d65766d2d6d61696e6e6574"  // hex("xrpl-evm-mainnet")
    }
  },
  {
    "Memo": {
      "MemoType": "6761735f6665655f616d6f756e74",  // hex("gas_fee_amount")
      "MemoData": "30"  // hex("0")
    }
  }
]
```

### 3. XRPL Payment Transaction
```json
{
  "TransactionType": "Payment",
  "Account": "rPOABridge...",
  "Destination": "rAxelarGateway...",
  "Amount": "1000000",
  "Memos": [...]
}
```

## 🛠️ Technical Architecture

### Components
- **WithdrawForm**: Main UI for initiating withdrawals
- **AxelarMemoEncoder**: Encodes cross-chain transfer data
- **WithdrawService**: Handles NEAR transaction creation
- **StatusTracker**: Monitors cross-chain transaction status

### Libraries
- **@defuse-protocol/intents-sdk**: NEAR withdrawal intents
- **ripple-address-codec**: XRPL address validation
- **viem**: XRPL EVM interaction
- **near-api-js**: NEAR blockchain integration

## 📖 API Reference

### Main Functions

#### `createAxelarWithdrawal`
Creates a withdrawal from NEAR to XRPL EVM via Axelar.

```typescript
async function createAxelarWithdrawal(params: {
  amount: string;
  destinationChain: 'xrpl-evm-mainnet' | 'xrpl-evm-devnet' | 'xrpl-evm-sidechain';
  destinationAddress: `0x${string}`;
  gasFeeAmount?: string;
}): Promise<{ intentHash: string }>;
```

#### `encodeAxelarMemos`
Encodes Axelar interchain transfer memos for XRPL.

```typescript
function encodeAxelarMemos(params: {
  destinationAddress: string;
  destinationChain: string;
  gasFeeAmount: string;
  payload?: string;
}): Array<{ Memo: { MemoType: string; MemoData: string } }>;
```

## 🔐 Security Considerations

- ✅ Address validation for both NEAR and XRPL EVM
- ✅ Amount limits and balance checks
- ✅ Transaction signing via user wallets
- ✅ No private key storage
- ✅ Read-only smart contract calls
- ⚠️ Always verify destination addresses
- ⚠️ Test with small amounts first

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🔗 Links

- [NEAR Protocol](https://near.org)
- [XRPL EVM](https://xrplevm.org)
- [Axelar Network](https://axelar.network)
- [Defuse Protocol](https://defuse.org)

## 💬 Support

For support, please join our [Discord](https://discord.gg/defuse) or open an issue on GitHub.
