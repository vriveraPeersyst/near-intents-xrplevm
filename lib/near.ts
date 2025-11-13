import { providers } from 'near-api-js';

export type NEAREnvironment = 'production' | 'stage';

export const NEAR_CONFIG = {
  production: {
    networkId: 'mainnet',
    nodeUrl: 'https://rpc.mainnet.near.org',
    walletUrl: 'https://app.mynearwallet.com',
    helperUrl: 'https://helper.mainnet.near.org',
    explorerUrl: 'https://nearblocks.io',
  },
  stage: {
    networkId: 'testnet',
    nodeUrl: 'https://rpc.testnet.near.org',
    walletUrl: 'https://testnet.mynearwallet.com',
    helperUrl: 'https://helper.testnet.near.org',
    explorerUrl: 'https://testnet.nearblocks.io',
  },
} as const;

// XRP token on NEAR - different for each environment
export const XRP_TOKEN_NEAR = {
  production: 'xrp.omft.near', // XRP Omni-bridge token on mainnet
  stage: 'xrp.token.testnet', // Update with actual testnet token contract
} as const;

// NEAR Intents contract addresses
export const INTENTS_CONTRACT = {
  production: 'intents.near', // Production Intents/Verifier contract
  stage: 'intents.testnet', // Testnet Intents/Verifier contract
} as const;

export function getNearProvider(env: NEAREnvironment): providers.JsonRpcProvider {
  const config = NEAR_CONFIG[env];
  return new providers.JsonRpcProvider({ url: config.nodeUrl });
}

export async function viewNearContract<T>(
  env: NEAREnvironment,
  contractId: string,
  method: string,
  args: Record<string, any> = {}
): Promise<T> {
  const provider = getNearProvider(env);
  const argsBase64 = Buffer.from(JSON.stringify(args)).toString('base64');

  const result = await provider.query({
    request_type: 'call_function',
    finality: 'final',
    account_id: contractId,
    method_name: method,
    args_base64: argsBase64,
  });

  const data = (result as any).result;
  return JSON.parse(Buffer.from(data).toString());
}

export async function getNearAccountBalance(
  env: NEAREnvironment,
  accountId: string
): Promise<string> {
  try {
    const provider = getNearProvider(env);
    const account = await provider.query({
      request_type: 'view_account',
      finality: 'final',
      account_id: accountId,
    });

    return (account as any).amount;
  } catch (error) {
    console.error('Error fetching NEAR account balance:', error);
    return '0';
  }
}

/**
 * Get user's XRP balance from the Intents Verifier contract
 * Uses NEP-245 Multi Token Standard (mt_balance_of)
 * 
 * @param accountId - NEAR account ID (e.g., "alice.near")
 * @param env - NEAR environment (production/stage)
 * @param contractId - Intents contract (default: intents.near)
 * @returns Balance as a string (in smallest units, 6 decimals for XRP)
 */
export async function getXRPBalance(
  accountId: string,
  env: NEAREnvironment = 'production',
  contractId: string = INTENTS_CONTRACT.production
): Promise<string> {
  try {
    const xrpToken = XRP_TOKEN_NEAR[env];
    // Token ID format: nep141:token_contract_id
    const tokenId = `nep141:${xrpToken}`;

    const balance = await viewNearContract<string>(
      env,
      contractId,
      'mt_balance_of',
      {
        account_id: accountId,
        token_id: tokenId,
      }
    );

    return balance;
  } catch (error) {
    console.error('Error fetching XRP balance from Intents contract:', error);
    return '0';
  }
}
