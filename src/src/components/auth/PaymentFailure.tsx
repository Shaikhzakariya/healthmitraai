// New Component: PaymentFailure.tsx
// Similar to PaymentSuccess but for failure cases (if you want a separate route).
// Instamojo can have a separate failure_url, but for simplicity, use the same redirect_url and check status.
// If needed, set failure_url in backend to /payment-failure.

import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { AlertCircle } from 'lucide-react';

const PaymentFailure = ({ onNavigate }) => {
  const location = useLocation();

  useEffect(() => {
    sessionStorage.removeItem('pendingRegistration');
    setTimeout(() => onNavigate('register'), 5000);
  }, [onNavigate]);

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
        <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-gray-900">Payment Failed</h2>
        <p className="text-gray-500 mt-2">Something went wrong with your payment. Please try again.</p>
        <p className="text-gray-500 mt-4">Redirecting back to registration...</p>
      </div>
    </div>
  );
};

export default PaymentFailure;