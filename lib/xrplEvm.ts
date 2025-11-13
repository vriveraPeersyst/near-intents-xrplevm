// XRPL EVM Chain Configuration
// Official XRPL EVM Mainnet and Testnet Configuration

export type XRPLEVMChainName = 'mainnet' | 'testnet';

export interface XRPLEVMChain {
  name: string;
  chainId: number;
  rpcUrl: string;
  explorerUrl: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  axelarChainId: string; // Axelar's identifier for this chain
}

/**
 * XRPL EVM Chain Configurations
 */
export const XRPL_EVM_CHAINS: Record<XRPLEVMChainName, XRPLEVMChain> = {
  mainnet: {
    name: 'XRPL EVM',
    chainId: 1440000,
    rpcUrl: 'https://rpc.xrplevm.org/',
    explorerUrl: 'https://explorer.xrplevm.org',
    nativeCurrency: {
      name: 'XRP',
      symbol: 'XRP',
      decimals: 18,
    },
    axelarChainId: 'xrpl-evm', // Axelar's chain identifier
  },
  testnet: {
    name: 'XRPL EVM Testnet',
    chainId: 1449000,
    rpcUrl: 'https://rpc.testnet.xrplevm.org/',
    explorerUrl: 'https://explorer.testnet.xrplevm.org',
    nativeCurrency: {
      name: 'XRP',
      symbol: 'XRP',
      decimals: 18,
    },
    axelarChainId: 'xrpl-evm-testnet',
  },
};

/**
 * Get XRPL EVM chain configuration
 */
export function getXRPLEVMChain(chainName: XRPLEVMChainName): XRPLEVMChain {
  const chain = XRPL_EVM_CHAINS[chainName];
  if (!chain) {
    throw new Error(`Unsupported XRPL EVM chain: ${chainName}`);
  }
  return chain;
}

/**
 * Check if a chain ID is a valid XRPL EVM chain
 */
export function isXRPLEVMChain(chainId: number): boolean {
  return Object.values(XRPL_EVM_CHAINS).some(
    (chain) => chain.chainId === chainId
  );
}

/**
 * Get chain name from chain ID
 */
export function getChainNameFromId(chainId: number): XRPLEVMChainName | null {
  for (const [name, chain] of Object.entries(XRPL_EVM_CHAINS)) {
    if (chain.chainId === chainId) {
      return name as XRPLEVMChainName;
    }
  }
  return null;
}

/**
 * MetaMask chain parameters for adding XRPL EVM network
 */
export function getMetaMaskChainParams(chainName: XRPLEVMChainName) {
  const chain = getXRPLEVMChain(chainName);
  
  return {
    chainId: `0x${chain.chainId.toString(16)}`,
    chainName: chain.name,
    nativeCurrency: chain.nativeCurrency,
    rpcUrls: [chain.rpcUrl],
    blockExplorerUrls: [chain.explorerUrl],
  };
}
