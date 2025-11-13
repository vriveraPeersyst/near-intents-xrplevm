'use client';

import { useState, useEffect } from 'react';
import { Card } from '@/components/ui/card';
import { parseXRPLBridgeMemos, fetchXRPLTransactionMemos, type ParsedBridgeMemos } from '@/lib/xrplMemos';

interface TransactionStatusProps {
  nearTxHash: string | null;
  xrplTxHash: string | null;
  destinationChain: string;
  destinationAddress: string;
}

export function TransactionStatus({
  nearTxHash,
  xrplTxHash,
  destinationChain,
  destinationAddress,
}: TransactionStatusProps) {
  const [bridgeMemos, setBridgeMemos] = useState<ParsedBridgeMemos | null>(null);
  const [loadingMemos, setLoadingMemos] = useState(false);

  useEffect(() => {
    if (xrplTxHash) {
      setLoadingMemos(true);
      fetchXRPLTransactionMemos(xrplTxHash)
        .then(setBridgeMemos)
        .catch(console.error)
        .finally(() => setLoadingMemos(false));
    }
  }, [xrplTxHash]);

  if (!nearTxHash) return null;

  return (
    <Card className="p-6 bg-white/10 backdrop-blur-lg border-white/20 mt-4">
      <h3 className="text-lg font-bold text-white mb-4">Transaction Status</h3>

      <div className="space-y-4">
        {/* NEAR Transaction */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-slate-300">NEAR Transaction</span>
            <span className="text-xs text-green-400">✓ Confirmed</span>
          </div>
          <a
            href={`https://nearblocks.io/txns/${nearTxHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-sm text-blue-400 hover:text-blue-300 font-mono break-all"
          >
            {nearTxHash}
          </a>
        </div>

        {/* XRPL Bridge Transaction */}
        {xrplTxHash ? (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-slate-300">XRPL Bridge Transaction</span>
              <span className="text-xs text-green-400">✓ Executed</span>
            </div>
            <a
              href={`https://livenet.xrpl.org/transactions/${xrplTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="block text-sm text-blue-400 hover:text-blue-300 font-mono break-all"
            >
              {xrplTxHash}
            </a>

            {/* Bridge Memos */}
            {loadingMemos ? (
              <div className="text-xs text-slate-400">Loading bridge details...</div>
            ) : bridgeMemos ? (
              <div className="mt-3 p-3 bg-black/20 rounded-lg space-y-2">
                <div className="text-xs font-semibold text-slate-200 mb-2">Bridge Details:</div>
                
                {bridgeMemos.type && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Type:</span>
                    <span className="text-white font-mono">{bridgeMemos.type}</span>
                  </div>
                )}
                
                {bridgeMemos.destinationChain && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Destination Chain:</span>
                    <span className="text-white font-mono">{bridgeMemos.destinationChain}</span>
                  </div>
                )}
                
                {bridgeMemos.destinationAddress && (
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="text-slate-400">Recipient Address:</span>
                    <span className="text-white font-mono break-all">{bridgeMemos.destinationAddress}</span>
                  </div>
                )}
                
                {bridgeMemos.gasFeeAmount && (
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">Bridge Gas Fee:</span>
                    <span className="text-white font-mono">
                      {parseFloat(bridgeMemos.gasFeeAmount) / 1_000_000} XRP
                    </span>
                  </div>
                )}
                
                {bridgeMemos.payload && (
                  <div className="flex flex-col gap-1 text-xs">
                    <span className="text-slate-400">GMP Payload:</span>
                    <span className="text-white font-mono break-all text-[10px]">
                      {bridgeMemos.payload.substring(0, 40)}...
                    </span>
                  </div>
                )}
              </div>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-sm font-medium text-slate-300">XRPL Bridge Transaction</span>
              <span className="text-xs text-yellow-400">⏳ Pending</span>
            </div>
            <div className="text-xs text-slate-400">
              Waiting for POA bridge to process withdrawal...
            </div>
          </div>
        )}

        {/* Axelar Bridge Status */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-slate-300">Axelar Cross-Chain Bridge</span>
            {xrplTxHash ? (
              <span className="text-xs text-yellow-400">⏳ Processing</span>
            ) : (
              <span className="text-xs text-slate-400">⏳ Waiting</span>
            )}
          </div>
          {xrplTxHash && (
            <>
              <a
                href="https://axelarscan.io"
                target="_blank"
                rel="noopener noreferrer"
                className="block text-sm text-blue-400 hover:text-blue-300"
              >
                Track on Axelarscan →
              </a>
              <div className="text-xs text-slate-400">
                Axelar is bridging your XRP to {destinationChain}
              </div>
            </>
          )}
        </div>

        {/* XRPL EVM Receipt */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-sm font-medium text-slate-300">XRPL EVM Receipt</span>
            <span className="text-xs text-slate-400">⏳ Pending</span>
          </div>
          <div className="text-xs text-slate-400">
            Waiting for Axelar to complete the bridge...
          </div>
          <div className="text-xs text-slate-400">
            Expected time: 2-3 minutes
          </div>
        </div>

        {/* Progress Timeline */}
        <div className="mt-4 pt-4 border-t border-white/10">
          <div className="text-xs text-slate-400 space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-green-400">✓</span>
              <span>Withdrawal submitted on NEAR</span>
            </div>
            {xrplTxHash && (
              <div className="flex items-center gap-2">
                <span className="text-green-400">✓</span>
                <span>POA Bridge executed on XRPL</span>
              </div>
            )}
            <div className="flex items-center gap-2">
              <span className={xrplTxHash ? 'text-yellow-400' : 'text-slate-500'}>
                {xrplTxHash ? '⏳' : '○'}
              </span>
              <span className={xrplTxHash ? '' : 'text-slate-500'}>
                Axelar relaying to {destinationChain}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-slate-500">○</span>
              <span className="text-slate-500">Funds received at {destinationAddress.slice(0, 10)}...</span>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}
