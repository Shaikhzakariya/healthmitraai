import React, { useState, useEffect } from 'react';
import {
  UserPlus, Check, User, Star, Crown,
  Loader2, CheckCircle2, AlertCircle, X, Clock
} from 'lucide-react';

// --- Compact Plan Component ---
const CompactPlan = ({ title, tokens, selected, onClick, icon: Icon }) => (
  <div
    onClick={onClick}
    className={`relative flex flex-col items-center justify-center p-3 rounded-lg border cursor-pointer transition-all h-24 ${
      selected
        ? 'border-purple-500 bg-purple-50 ring-1 ring-purple-500'
        : 'border-gray-200 bg-white hover:border-purple-300'
    }`}
  >
    {selected && (
      <div className="absolute top-1 right-1 w-4 h-4 bg-purple-500 rounded-full flex items-center justify-center">
        <Check className="w-2.5 h-2.5 text-white" />
      </div>
    )}
    <Icon className={`w-5 h-5 mb-1 ${selected ? 'text-purple-600' : 'text-gray-400'}`} />
    <span className="text-xs font-bold text-gray-900">{title}</span>
    <span className="text-[10px] text-purple-600 font-medium">{(tokens/1000)}k Tokens</span>
  </div>
);

const RegisterPage = ({ onNavigate, onRegister, onGoogleLogin }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [plan, setPlan] = useState('Basic');
  
  // Verification & UI States
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [verificationId, setVerificationId] = useState('');
  const [otpExpiryTime, setOtpExpiryTime] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  // Timer Effects
  useEffect(() => {
    if (isOtpSent && otpExpiryTime > 0) {
      const timer = setTimeout(() => setOtpExpiryTime(prev => prev - 1), 1000);
      return () => clearTimeout(timer);
    } else if (otpExpiryTime === 0 && isOtpSent) {
      setError('OTP expired. Resend.');
      setIsOtpSent(false);
      setOtp('');
      setResendCooldown(30);
    }
  }, [otpExpiryTime, isOtpSent]);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(prev => prev - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleResetPhone = () => {
    setIsVerified(false);
    setIsOtpSent(false);
    setOtp('');
    setVerificationId('');
    setOtpExpiryTime(0);
  };

  const handleSendOtp = async () => {
    if (!phone || phone.length !== 10) return setError('Enter 10-digit phone');
    if (resendCooldown > 0) return;
    
    setOtpLoading(true);
    setError('');
    
    // Simulate API calls for UI demo - replace with your actual fetch logic
    try {
        // Your existing fetch logic here...
        // Assuming success:
        setVerificationId('demo_id');
        setIsOtpSent(true);
        setOtpExpiryTime(60);
        setResendCooldown(60);
    } catch (err) {
        setError('Failed to send OTP');
    } finally {
        setOtpLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp || otp.length !== 4) return setError('Enter 4-digit OTP');
    setOtpLoading(true);
    // Replace with your actual verify logic
    setTimeout(() => {
        setIsVerified(true);
        setIsOtpSent(false);
        setOtpLoading(false);
    }, 1000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isVerified) return setError("Verify phone first.");
    if (password !== confirmPassword) return setError("Passwords mismatch.");
    
    setLoading(true);
    try {
      await onRegister(email, password, name, phone, city, plan);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen h-screen flex flex-col bg-gray-50 overflow-y-auto sm:overflow-hidden">
      <div className="flex-1 flex flex-col justify-center px-4 py-2 sm:px-6 lg:px-8 max-w-md mx-auto w-full">
        
        {/* Compact Header */}
        <div className="text-center mb-4">
          <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600">
            Create Account
          </h2>
          <p className="text-xs text-gray-500">Join Health MitrAI today</p>
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 text-red-600 px-3 py-2 rounded-lg mb-3 text-xs flex items-center gap-2">
            <AlertCircle className="w-3 h-3" /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-2.5">
          
          {/* Row 1: Name & City */}
          <div className="flex gap-2">
            <input 
              type="text" value={name} onChange={(e) => setName(e.target.value)} 
              placeholder="Full Name" 
              className="flex-1 p-2.5 rounded-lg border border-gray-300 bg-white text-sm focus:ring-1 focus:ring-purple-500 outline-none" 
              required 
            />
            <input 
              type="text" value={city} onChange={(e) => setCity(e.target.value)} 
              placeholder="City" 
              className="w-1/3 p-2.5 rounded-lg border border-gray-300 bg-white text-sm focus:ring-1 focus:ring-purple-500 outline-none" 
              required 
            />
          </div>

          {/* Row 2: Email */}
          <input 
            type="email" value={email} onChange={(e) => setEmail(e.target.value)} 
            placeholder="Email Address" 
            className="w-full p-2.5 rounded-lg border border-gray-300 bg-white text-sm focus:ring-1 focus:ring-purple-500 outline-none" 
            required 
          />

          {/* Row 3: Phone & OTP Logic (Compact) */}
          <div className="relative">
            {isVerified ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 relative">
                  <input type="tel" value={phone} disabled className="w-full p-2.5 pl-8 rounded-lg bg-green-50 border border-green-400 text-green-800 text-sm font-bold" />
                  <CheckCircle2 className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-green-600" />
                </div>
                <button type="button" onClick={handleResetPhone} className="p-2.5 bg-gray-200 rounded-lg text-gray-600 hover:bg-gray-300"><X className="w-4 h-4"/></button>
              </div>
            ) : isOtpSent ? (
              <div className="flex gap-2">
                <input
                  type="text" value={otp} 
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="OTP"
                  className="w-24 p-2.5 rounded-lg border-2 border-purple-400 text-center text-sm font-bold outline-none"
                  autoFocus
                />
                <button 
                  type="button" onClick={handleVerifyOtp} disabled={otpLoading}
                  className="flex-1 bg-purple-600 text-white rounded-lg text-sm font-bold"
                >
                  {otpLoading ? <Loader2 className="w-4 h-4 animate-spin mx-auto"/> : "Verify"}
                </button>
                <div className="flex flex-col justify-center text-[10px] text-gray-500 leading-tight">
                    <span>Exp: {otpExpiryTime}s</span>
                    {resendCooldown === 0 && <button type="button" onClick={handleSendOtp} className="text-purple-600 font-bold underline">Resend</button>}
                </div>
              </div>
            ) : (
              <div className="relative">
                <input 
                  type="tel" value={phone} 
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} 
                  placeholder="Phone (10 digits)" 
                  className="w-full p-2.5 pr-24 rounded-lg border border-gray-300 bg-white text-sm focus:ring-1 focus:ring-purple-500 outline-none" 
                  maxLength={10} 
                />
                <button 
                  type="button" onClick={handleSendOtp} 
                  disabled={otpLoading || phone.length !== 10 || resendCooldown > 0}
                  className="absolute right-1 top-1 bottom-1 px-3 bg-purple-100 text-purple-700 text-xs font-bold rounded hover:bg-purple-200 disabled:opacity-50"
                >
                  {otpLoading ? <Loader2 className="animate-spin w-3 h-3" /> : resendCooldown > 0 ? `${resendCooldown}s` : 'Send OTP'}
                </button>
              </div>
            )}
          </div>

          {/* Row 4: Plan Selection (Grid) */}
          <div className="grid grid-cols-3 gap-2 py-1">
             <CompactPlan title="Basic" tokens={100000} selected={plan === 'Basic'} onClick={() => setPlan('Basic')} icon={User} />
             <CompactPlan title="Premium" tokens={250000} selected={plan === 'Premium'} onClick={() => setPlan('Premium')} icon={Star} />
             <CompactPlan title="Royal" tokens={500000} selected={plan === 'Royal'} onClick={() => setPlan('Royal')} icon={Crown} />
          </div>

          {/* Row 5: Passwords */}
          <div className="flex gap-2">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" 
              className="w-1/2 p-2.5 rounded-lg border border-gray-300 bg-white text-sm focus:ring-1 focus:ring-purple-500 outline-none" required />
            <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm" 
              className="w-1/2 p-2.5 rounded-lg border border-gray-300 bg-white text-sm focus:ring-1 focus:ring-purple-500 outline-none" required />
          </div>

          <button
            type="submit"
            disabled={loading || !isVerified}
            className="w-full bg-gradient-to-r from-green-600 to-teal-600 text-white p-3 rounded-xl shadow-lg hover:shadow-green-500/25 font-bold text-sm transition-transform active:scale-95 disabled:opacity-50 disabled:active:scale-100 mt-2"
          >
            {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : 'Create Account'}
          </button>
        </form>

        <div className="mt-3 space-y-3">
          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-gray-200"></div>
            <span className="flex-shrink mx-2 text-gray-400 text-[10px]">OR</span>
            <div className="flex-grow border-t border-gray-200"></div>
          </div>
          
          <button type="button" onClick={() => onGoogleLogin(plan)} className="w-full flex items-center justify-center p-2.5 rounded-xl border border-gray-300 bg-white text-gray-700 text-xs font-bold hover:bg-gray-50">
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4 mr-2" />
            Sign up with Google
          </button>

          <p className="text-xs text-center text-gray-500">
            Have an account? <button onClick={() => onNavigate('login')} className="font-bold text-purple-600 hover:underline">Login</button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;