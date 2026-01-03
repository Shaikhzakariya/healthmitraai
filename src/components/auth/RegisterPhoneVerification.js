// nutri/src/components/auth/RegisterPhoneVerification.js
import React, { useState } from 'react';
import { Phone, MessageCircle, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import AppContext from '../../contexts/AppContext'; // Your context

const RegisterPhoneVerification = ({ onVerified, showCustomModal }) => { // onVerified: callback to proceed to full register
  const { isAuthenticated } = useContext(AppContext); // Add if needed for auth check
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [step, setStep] = useState('phone'); // 'phone' | 'otp'
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sentPhone, setSentPhone] = useState(null); // Track phone for OTP step

  const handleSendOtp = async () => {
    if (!phone || phone.length !== 10 || !/^\d+$/.test(phone)) {
      setError('Enter a valid 10-digit phone number');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/.netlify/functions/sendWhatsappOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const text = await response.text();
      if (response.ok) {
        setStep('otp');
        setSentPhone(phone);
        showCustomModal('OTP sent to WhatsApp! Check your messages.');
      } else {
        setError(`Send failed: ${text}`);
      }
    } catch (err) {
      setError(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length < 4) {
      setError('Enter a valid 4-6 digit OTP');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/.netlify/functions/verifyWhatsappOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: sentPhone, otp }),
      });
      const data = await response.json();
      if (response.ok && data.responseCode === 200 && data.verificationStatus === 'VERIFICATION_COMPLETED') {
        onVerified(phone); // Proceed to full registration (e.g., save to Firebase)
        showCustomModal('Phone verified successfully!');
      } else {
        setError(`Verify failed: ${data.message || 'Invalid OTP'}`);
      }
    } catch (err) {
      setError(`Error: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handlePhoneChange = (e) => {
    setPhone(e.target.value.replace(/\D/g, '').slice(0, 10)); // Only digits, max 10
    setError(null);
  };

  const handleOtpChange = (e) => {
    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6)); // Only digits, max 6
    setError(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-lg border border-gray-200">
        <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">
          Verify Phone via WhatsApp
        </h2>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            {error}
          </div>
        )}

        {step === 'phone' ? (
          <>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-700">Phone Number (+91)</label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={handlePhoneChange}
                  placeholder="7788266537"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            <button
              onClick={handleSendOtp}
              disabled={loading || !phone}
              className="w-full mt-6 py-3 px-4 bg-green-600 hover:bg-green-700 text-white font-semibold rounded-lg disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <MessageCircle className="w-5 h-5" />}
              Send OTP
            </button>
          </>
        ) : (
          <>
            <div className="space-y-4">
              <label className="block text-sm font-medium text-gray-700">Enter OTP (sent to {sentPhone})</label>
              <div className="relative">
                <MessageCircle className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  value={otp}
                  onChange={handleOtpChange}
                  placeholder="123456"
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
              </div>
            </div>
            <button
              onClick={handleVerifyOtp}
              disabled={loading || !otp}
              className="w-full mt-6 py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg disabled:bg-gray-400 flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
              Verify OTP
            </button>
            <button
              onClick={() => { setStep('phone'); setOtp(''); }}
              className="w-full mt-2 text-sm text-blue-600 hover:text-blue-700"
            >
              Change Phone Number
            </button>
          </>
        )}
      </div>
    </div>
  );
};

export default RegisterPhoneVerification;