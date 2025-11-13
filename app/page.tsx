'use client';

import { useState, useEffect } from 'react';
import { WithdrawForm } from '@/components/withdraw-form';
import { Footer } from '@/components/footer';

export default function Home() {
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <main className="flex flex-col min-h-screen w-full">
        <div className="flex-grow flex items-center justify-center">
          <div className="animate-pulse">Loading...</div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex flex-col min-h-screen w-full bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      <div className="flex-grow flex items-center justify-center p-4">
        <div className="w-full max-w-2xl">
          <div className="text-center mb-8">
            <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">
              NEAR → XRPL EVM Bridge
            </h1>
            <p className="text-lg text-slate-300">
              Withdraw XRP to XRPL EVM sidechains via Axelar
            </p>
          </div>
          <WithdrawForm />
        </div>
      </div>
      <Footer />
    </main>
  );
}
