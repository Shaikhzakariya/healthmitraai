// New Component: PaymentSuccess.tsx
// This component handles the post-payment redirect from Instamojo.
// - Uses useEffect to check query params (payment_request_id, payment_id, payment_status).
// - If status is 'Successful', retrieves form data from sessionStorage.
// - Optionally verifies payment with backend (calls /verifyInstamojoPayment).
// - If verified/successful, calls onRegister to create user in Firebase (which should update your database).
// - Clears sessionStorage.
// - Navigates to home or dashboard on success.
// - If failed, sets error and navigates back to register.
// - Assumes you have routing (e.g., react-router) to handle /payment-success?params...
// - Props: onNavigate, onRegister (same as RegisterPage).
// - Import and add to your app's router or navigation handler.
// - For security, always verify on backend if possible.

import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom'; // Assume react-router; adjust if using different navigation.
import { CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

const PaymentSuccess = ({ onNavigate, onRegister }) => {
  const [status, setStatus] = useState('processing');
  const [error, setError] = useState('');
  const location = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const paymentStatus = params.get('payment_status');
    const paymentId = params.get('payment_id');
    const paymentRequestId = params.get('payment_request_id');

    const pendingData = sessionStorage.getItem('pendingRegistration');
    if (!pendingData) {
      setStatus('error');
      setError('No registration data found. Please try again.');
      setTimeout(() => onNavigate('register'), 3000);
      return;
    }

    const formData = JSON.parse(pendingData);

    if (paymentStatus !== 'Successful') {
      setStatus('error');
      setError('Payment failed or was cancelled. Please try again.');
      sessionStorage.removeItem('pendingRegistration');
      setTimeout(() => onNavigate('register'), 3000);
      return;
    }

    // Optional: Verify payment on backend
    verifyPayment(paymentId, paymentRequestId, formData);
  }, [location, onNavigate, onRegister]);

  const verifyPayment = async (paymentId, paymentRequestId, formData) => {
    try {
      const response = await fetch('/.netlify/functions/verifyInstamojoPayment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ payment_id: paymentId, payment_request_id: paymentRequestId }),
      });

      const data = await response.json();

      if (response.ok && data.success && data.status === 'Successful') {
        // Payment verified, proceed to register
        await onRegister(
          formData.email,
          formData.password,
          formData.name,
          formData.phone,
          formData.city,
          formData.plan
        );
        setStatus('success');
        sessionStorage.removeItem('pendingRegistration');
        setTimeout(() => onNavigate('home'), 3000); // Adjust to your dashboard route
      } else {
        setStatus('error');
        setError(data.error || 'Payment verification failed.');
        sessionStorage.removeItem('pendingRegistration');
        setTimeout(() => onNavigate('register'), 3000);
      }
    } catch (err) {
      setStatus('error');
      setError('Network error during verification.');
      sessionStorage.removeItem('pendingRegistration');
      setTimeout(() => onNavigate('register'), 3000);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center">
      <div className="bg-white p-8 rounded-2xl shadow-xl max-w-md w-full text-center">
        {status === 'processing' && (
          <>
            <Loader2 className="animate-spin w-12 h-12 text-purple-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900">Processing Payment...</h2>
            <p className="text-gray-500 mt-2">Please wait while we verify your payment.</p>
          </>
        )}
        {status === 'success' && (
          <>
            <CheckCircle2 className="w-12 h-12 text-green-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900">Payment Successful!</h2>
            <p className="text-gray-500 mt-2">Your account is being created. Redirecting...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <AlertCircle className="w-12 h-12 text-red-600 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-gray-900">Payment Error</h2>
            <p className="text-red-500 mt-2">{error}</p>
            <p className="text-gray-500 mt-2">Redirecting back to registration...</p>
          </>
        )}
      </div>
    </div>
  );
};

export default PaymentSuccess;