import React, { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { AlertCircle, ArrowRight, Boxes, BarChart3, ShieldCheck } from 'lucide-react';
import { auth, googleProvider } from '../services/firebase';

export const AuthScreen: React.FC = () => {
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setErrorMessage(null);
    setIsSigningIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to sign in with Google.';
      if (msg.includes('popup-closed-by-user')) {
        setErrorMessage('Sign-in was cancelled. Click the button below to try again.');
      } else if (msg.includes('popup-blocked')) {
        setErrorMessage('Your browser blocked the sign-in popup. Please allow popups for this site and retry.');
      } else {
        setErrorMessage(msg);
      }
      setIsSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-white flex flex-col lg:flex-row">
      {/* Left Brand Panel */}
      <div className="lg:w-[46%] bg-[#0B1535] text-white p-8 sm:p-12 lg:p-16 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center">
              <Boxes className="w-5 h-5 text-white" />
            </div>
            <span className="font-display text-xl font-bold tracking-tight text-white">
              StockPilot
            </span>
          </div>

          <div className="mt-12 lg:mt-20 max-w-md">
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight leading-tight text-white [text-wrap:balance]">
              Inventory control built for operational clarity.
            </h1>
            <p className="mt-4 text-slate-300 text-base leading-relaxed">
              Manage your product catalog, track every incoming and outgoing stock movement, and monitor low-stock thresholds in real time.
            </p>
          </div>
        </div>

        <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 gap-6 pt-8 border-t border-white/10">
          <div>
            <div className="flex items-center gap-2 text-indigo-300 text-sm font-medium mb-1.5">
              <ShieldCheck className="w-4 h-4" />
              <span>Validated Movements</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Transactional stock updates prevent negative inventory and log every unit change.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-indigo-300 text-sm font-medium mb-1.5">
              <BarChart3 className="w-4 h-4" />
              <span>Live Analytics</span>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Category valuation, stock distribution, and exportable low-stock reports.
            </p>
          </div>
        </div>
      </div>

      {/* Right Sign-In Panel */}
      <div className="flex-1 flex items-center justify-center p-8 sm:p-12 bg-slate-50/50">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 shadow-[0_1px_3px_rgba(15,23,42,0.06)]">
          <h2 className="font-display text-2xl font-semibold text-slate-900">
            Sign in to StockPilot
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Access your private inventory workspace with your verified Google account. Realistic sample products are prepared automatically on first sign-in.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-sm text-rose-800"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSigningIn}
            className="mt-6 w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <span>{isSigningIn ? 'Signing in...' : 'Continue with Google'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <p className="mt-5 text-xs text-slate-500 leading-relaxed">
            Your inventory records and stock movement logs are persisted securely in Firebase Firestore under your account.
          </p>
        </div>
      </div>
    </div>
  );
};
