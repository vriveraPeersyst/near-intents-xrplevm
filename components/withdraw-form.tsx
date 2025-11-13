'use client';

import { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { useWallet } from '@/hooks/useWallet';
import { useXRPBalance } from '@/hooks/useXRPBalance';
import {
  withdrawToXRPL,
  withdrawToXRPLEVM,
  withdrawToXRPLWithAxelarMemoTest,
  validateWithdrawalParams,
  type WithdrawToXRPLParams,
  type WithdrawToXRPLEVMParams,
} from '@/lib/withdrawDefuse';
import { validateXRPLAddress, formatAmountToSmallestUnit } from '@/lib/wallet';
import type { XRPLEVMChainName } from '@/lib/xrplEvm';

export function WithdrawForm() {
  const { accountId, isConnected, signIn, selector } = useWallet();
  const { balanceFormatted, isLoading: isLoadingBalance, refetch: refetchBalance } = useXRPBalance(accountId);
  const [amount, setAmount] = useState('');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [destinationChain, setDestinationChain] = useState<XRPLEVMChainName>('mainnet');
  const [testMode, setTestMode] = useState(true); // Toggle between test (simple XRPL) and bridge mode
  const [testAxelarMemo, setTestAxelarMemo] = useState(false); // Test Axelar memo on XRPL address
  const [testDestinationTag, setTestDestinationTag] = useState(false); // Test simple destination tag
  const [destinationTag, setDestinationTag] = useState('12345'); // Default test tag
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleWithdraw = async () => {
    if (!isConnected || !accountId || !selector) {
      setError('Please connect your NEAR wallet first');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);

      const formattedAmount = formatAmountToSmallestUnit(amount, 6);

      let result;

      if (testMode) {
        // Simple XRPL withdrawal without Axelar bridge (for testing)
        if (!validateXRPLAddress(destinationAddress)) {
          setError('Invalid XRPL address format');
          return;
        }

        if (testDestinationTag) {
          // TEST: Simple numeric destination tag
          const { withdrawXRPWithDestinationTagTest } = await import('@/lib/intents/defuseSDK');
          const sdk = await (await import('@/lib/intents/defuseSDK')).initializeDefuseSDK(selector, accountId);
          
          result = await withdrawXRPWithDestinationTagTest(sdk, {
            amount: formattedAmount,
            xrplAddress: destinationAddress,
            destinationTag: parseInt(destinationTag),
            tokenId: 'xrp.omft.near',
          });
          
          setSuccess(`TEST: Withdrawal with destination tag ${destinationTag}! Check XRPL tx. Intent: ${result.intentHash}`);
          return;
        }

        if (testAxelarMemo) {
          // TEST: Send to XRPL address but with Axelar memos
          // This will send to the XRPL address with Axelar-formatted memos
          // to test if POA bridge correctly creates the XRPL transaction
          const testEvmAddress = '0x742d35Cc6634C0532925a3b8D84B2021F90a51A3'; // Example EVM address for memo
          
          result = await withdrawToXRPLWithAxelarMemoTest(
            {
              amount: formattedAmount,
              xrplAddress: destinationAddress, // XRPL address receives the funds
              destinationAddress: testEvmAddress, // EVM address in the memo
              destinationChain, // Chain ID in the memo
              nearEnv: 'production',
            },
            selector,
            accountId
          );
          setSuccess(`TEST: Withdrawal with Axelar memo! Check XRPL tx for memo fields. Intent: ${result.intentHash}`);
          return;
        }

        const params: WithdrawToXRPLParams = {
          amount: formattedAmount,
          destinationAddress: destinationAddress,
          nearEnv: 'production',
        };

        result = await withdrawToXRPL(params, selector, accountId);
      } else {
        // Full Axelar bridge flow to XRPL EVM
        const params: WithdrawToXRPLEVMParams = {
          amount: formattedAmount,
          destinationAddress: destinationAddress as `0x${string}`,
          destinationChain,
          nearEnv: 'production',
        };

        const validation = validateWithdrawalParams(params);
        if (!validation.valid) {
          setError(validation.errors.join(', '));
          return;
        }

        result = await withdrawToXRPLEVM(params, selector, accountId);
      }
      
      setSuccess(`Withdrawal initiated! Transaction: ${result.transactionHash || result.intentHash}`);
      setAmount('');
      setDestinationAddress('');
      
      // Refetch balance after successful withdrawal
      setTimeout(() => refetchBalance(), 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create withdrawal');
      console.error('Withdrawal error:', err);
    } finally {
      setLoading(false);
    }
  };

  const isValidForm = isConnected && amount && parseFloat(amount) > 0 && destinationAddress.length > 0;

  return (
    <Card className="p-6 bg-white/10 backdrop-blur-lg border-white/20">
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Withdraw XRP</h2>
            <p className="text-sm text-slate-300">
              {testMode 
                ? 'From NEAR Protocol to XRPL (Test Mode)' 
                : 'From NEAR Protocol to XRPL EVM via Axelar Bridge'}
            </p>
          </div>
          {isConnected && accountId ? (
            <div className="text-sm text-white">{accountId.substring(0, 8)}...{accountId.slice(-6)}</div>
          ) : (
            <Button onClick={signIn} variant="default">Connect NEAR Wallet</Button>
          )}
        </div>

        {/* Test Mode Toggle */}
        <div className="p-4 bg-blue-500/20 border border-blue-500/30 rounded-lg">
          <label className="flex items-center gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={testMode}
              onChange={(e) => setTestMode(e.target.checked)}
              className="w-4 h-4"
            />
            <div>
              <div className="text-sm font-medium text-white">Test Mode (Simple XRPL Withdrawal)</div>
              <div className="text-xs text-blue-200">
                {testMode 
                  ? 'Sends directly to XRPL address without Axelar bridge memos' 
                  : 'Uses full Axelar bridge flow with encoded memos'}
              </div>
            </div>
          </label>
        </div>

        {/* Test Axelar Memo Option (only in test mode) */}
        {testMode && (
          <>
            <div className="p-4 bg-purple-500/10 border border-purple-500/30 rounded-lg">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testDestinationTag}
                  onChange={(e) => {
                    setTestDestinationTag(e.target.checked);
                    if (e.target.checked) setTestAxelarMemo(false);
                  }}
                  className="w-5 h-5 rounded border-white/20"
                />
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">Test Simple Destination Tag</div>
                  <div className="text-xs text-slate-300 mt-1">
                    Tests if POA bridge supports basic XRPL destination tags (numeric only)
                  </div>
                </div>
              </label>
              {testDestinationTag && (
                <div className="mt-3">
                  <Input
                    type="number"
                    value={destinationTag}
                    onChange={(e) => setDestinationTag(e.target.value)}
                    placeholder="Destination Tag (0-4294967295)"
                    className="bg-white/5"
                  />
                </div>
              )}
            </div>

            <div className="p-4 bg-blue-500/10 border border-blue-500/30 rounded-lg">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={testAxelarMemo}
                  onChange={(e) => {
                    setTestAxelarMemo(e.target.checked);
                    if (e.target.checked) setTestDestinationTag(false);
                  }}
                  className="w-5 h-5 rounded border-white/20"
                />
                <div className="flex-1">
                  <div className="text-sm font-medium text-white">Test Axelar Memo Format</div>
                  <div className="text-xs text-slate-300 mt-1">
                    Sends to XRPL address but includes Axelar-formatted memos.
                    Check the XRPL transaction to verify memo structure.
                  </div>
                </div>
              </label>
            </div>
          </>
        )}

        {!isConnected && (
          <div className="p-4 bg-yellow-500/20 border border-yellow-500/30 rounded-lg">
            <p className="text-sm text-yellow-200">Please connect your NEAR wallet to continue</p>
          </div>
        )}

        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <label className="text-sm font-medium text-white">Amount (XRP)</label>
            {isConnected && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">
                  Balance: {isLoadingBalance ? '...' : balanceFormatted} XRP
                </span>
                <button
                  type="button"
                  onClick={() => setAmount(balanceFormatted)}
                  className="text-xs text-blue-400 hover:text-blue-300"
                  disabled={loading || isLoadingBalance}
                >
                  Max
                </button>
              </div>
            )}
          </div>
          <Input
            type="number"
            placeholder="0.0"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="bg-white/5 border-white/10 text-white placeholder:text-slate-400"
            disabled={loading || !isConnected}
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-white">
            {testMode ? 'Destination Address (XRPL)' : 'Destination Address (XRPL EVM)'}
          </label>
          <Input
            type="text"
            placeholder={testMode ? 'rDnK79ffMFf4qZsGrwyxoeSotCUfbwUjyc' : '0x...'}
            value={destinationAddress}
            onChange={(e) => setDestinationAddress(e.target.value)}
            className="bg-white/5 border-white/10 text-white placeholder:text-slate-400 font-mono"
            disabled={loading || !isConnected}
          />
          <p className="text-xs text-slate-400">
            {testMode 
              ? 'Enter an XRPL address (starts with r)' 
              : 'Enter an EVM address (starts with 0x)'}
          </p>
        </div>

        {!testMode && (
          <div className="space-y-2">
            <label className="text-sm font-medium text-white">Destination Chain</label>
            <Select
              value={destinationChain}
              onChange={(value) => setDestinationChain(value as XRPLEVMChainName)}
              options={[
                { value: 'mainnet', label: 'XRPL EVM Mainnet' },
                { value: 'testnet', label: 'XRPL EVM Testnet' },
              ]}
              className="bg-white/5 border-white/10 text-white"
              disabled={loading || !isConnected}
            />
          </div>
        )}

        {error && (
          <div className="p-4 bg-red-500/20 border border-red-500/30 rounded-lg">
            <p className="text-sm text-red-200">{error}</p>
          </div>
        )}

        {success && (
          <div className="p-4 bg-green-500/20 border border-green-500/30 rounded-lg">
            <p className="text-sm text-green-200">{success}</p>
          </div>
        )}

        <Button
          onClick={handleWithdraw}
          disabled={!isValidForm || loading}
          className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600"
        >
          {loading ? 'Processing...' : 'Withdraw to XRPL EVM'}
        </Button>

        <div className="text-xs text-slate-400 space-y-1">
          <p>• Your XRP will be bridged from NEAR → XRPL → XRPL EVM via Axelar</p>
          <p>• Intents contract: {process.env.NEXT_PUBLIC_NEAR_CONTRACT_ID || 'intents.near'}</p>
        </div>
      </div>
    </Card>
  );
}
