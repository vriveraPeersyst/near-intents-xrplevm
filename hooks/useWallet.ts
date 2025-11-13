'use client';

import { useState, useEffect } from 'react';
import { WalletSelector, Action } from '@near-wallet-selector/core';
import { setupWallet } from '@/lib/wallet';

interface WalletState {
  accountId: string | null;
  isConnected: boolean;
  isLoading: boolean;
  selector: WalletSelector | null;
}

export function useWallet(): WalletState & {
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  signAndSendTransaction: (params: {
    receiverId: string;
    actions: any[];
  }) => Promise<any>;
} {
  const [state, setState] = useState<WalletState>({
    accountId: null,
    isConnected: false,
    isLoading: true,
    selector: null,
  });
  const [modal, setModal] = useState<any>(null);

  useEffect(() => {
    initWallet();
  }, []);

  const initWallet = async () => {
    try {
      const { selector: walletSelector, modal: walletModal } = await setupWallet();
      setModal(walletModal);

      const isSignedIn = walletSelector.isSignedIn();
      if (isSignedIn) {
        const accounts = await walletSelector.store.getState().accounts;
        const accountId = accounts[0]?.accountId || null;
        setState({
          accountId,
          isConnected: !!accountId,
          isLoading: false,
          selector: walletSelector,
        });
      } else {
        setState({
          accountId: null,
          isConnected: false,
          isLoading: false,
          selector: walletSelector,
        });
      }

      // Subscribe to wallet state changes
      walletSelector.store.observable.subscribe(async (storeState: any) => {
        const accountId = storeState.accounts[0]?.accountId || null;
        setState(prev => ({
          ...prev,
          accountId,
          isConnected: !!accountId,
          isLoading: false,
        }));
      });
    } catch (error) {
      console.error('Failed to initialize wallet:', error);
      setState({
        accountId: null,
        isConnected: false,
        isLoading: false,
        selector: null,
      });
    }
  };

  const signIn = async () => {
    if (!modal) return;
    modal.show();
  };

  const signOut = async () => {
    if (!state.selector) return;
    try {
      const wallet = await state.selector.wallet();
      await wallet.signOut();
      setState(prev => ({
        ...prev,
        accountId: null,
        isConnected: false,
      }));
    } catch (error) {
      console.error('Error signing out:', error);
      setState(prev => ({
        ...prev,
        accountId: null,
        isConnected: false,
      }));
    }
  };

  const signAndSendTransaction = async (params: {
    receiverId: string;
    actions: Array<{
      type: 'FunctionCall';
      params: {
        methodName: string;
        args: Record<string, any>;
        gas: string;
        deposit: string;
      };
    }>;
  }) => {
    if (!state.selector || !state.accountId) {
      throw new Error('Wallet not connected');
    }

    const wallet = await state.selector.wallet();
    
    // Convert actions to NEAR wallet selector format with enum field
    const nearActions: Action[] = params.actions.map(action => ({
      enum: 'functionCall',
      functionCall: {
        methodName: action.params.methodName,
        args: Buffer.from(JSON.stringify(action.params.args)), // Convert args to Uint8Array
        gas: BigInt(action.params.gas), // Convert to bigint
        deposit: BigInt(action.params.deposit), // Convert to bigint
      },
    } as Action));
    
    const transactions = [{
      signerId: state.accountId,
      receiverId: params.receiverId,
      actions: nearActions,
    }];
    
    return wallet.signAndSendTransactions({ transactions });
  };

  return {
    ...state,
    signIn,
    signOut,
    signAndSendTransaction,
  };
}
