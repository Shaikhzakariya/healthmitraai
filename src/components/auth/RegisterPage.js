// components/auth/RegisterPage.jsx
import React, { useState, useEffect } from 'react';
import {
  UserPlus, Check, User, Star, Crown,
  Loader2, CheckCircle2, AlertCircle, X, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { PLAN_CONFIG, DURATIONS, calculatePlanPrice, calculateTotalTokens } from "../../config/plans";
import { PLAN_FEATURES_DETAILED } from "../../config/planFeatures";

const PlanCard = ({
  title,
  tokens,
  features,
  selected,
  onClick,
  icon: Icon,
  price,
  duration
}) => {
  const planData = PLAN_FEATURES_DETAILED[title] || { details: [] };
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div
      onClick={onClick}
      className={`relative w-full p-5 rounded-3xl border-2 cursor-pointer transition-all duration-300 active:scale-[0.985] group ${selected
        ? 'border-purple-600 bg-purple-50 shadow-xl scale-[1.01]'
        : 'border-gray-200 bg-white hover:border-purple-300 hover:shadow-md'
        }`}
    >
      {selected && (
        <div className="absolute -top-3 -right-3 w-7 h-7 bg-purple-600 rounded-full flex items-center justify-center border-2 border-white shadow-md z-10">
          <Check className="w-4 h-4 text-white" />
        </div>
      )}

      <div className="flex items-start mb-4">
        {Icon && (
          <div className="bg-purple-100 p-3 rounded-2xl mr-4 flex-shrink-0">
            <Icon className="w-6 h-6 text-purple-600" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <h3 className="text-xl font-bold text-gray-900">{title}</h3>
          <p className="text-sm text-purple-600 font-medium mt-0.5">Max {tokens.toLocaleString()} Tokens</p>
        </div>
      </div>

      {price > 0 && (
        <p className="text-xl font-bold text-green-600 mb-4">
          ₹{price} / {duration} {duration > 1 ? 'Months' : 'Month'}
        </p>
      )}

      <ul className="text-sm text-gray-600 space-y-2.5 mb-5">
        {features.map((f, i) => (
          <li key={i} className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <button
        onClick={(e) => { e.stopPropagation(); setShowDetails(!showDetails); }}
        className="text-purple-600 hover:text-purple-700 text-sm font-medium flex items-center gap-1 w-full text-left"
      >
        {showDetails ? 'Hide Details ▲' : 'See Full Features ▼'}
      </button>

      <AnimatePresence>
        {showDetails && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="border-t pt-4 space-y-4 text-sm overflow-hidden"
          >
            {planData.details.map((detail, idx) => (
              <div key={idx} className="flex gap-3 bg-white/80 p-4 rounded-2xl border border-gray-100">
                <div className="text-2xl flex-shrink-0 mt-0.5">{detail.icon}</div>
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-800 text-base">{detail.title}</h4>
                  <p className="text-gray-600 text-xs leading-relaxed mt-1.5">{detail.desc}</p>
                </div>
              </div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const RegisterPage = ({ onNavigate, onRegister, onGoogleLogin }) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [plan, setPlan] = useState('Basic');
  const [durationMonths, setDurationMonths] = useState(1);

  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [verificationId, setVerificationId] = useState('');

  const [otpExpiryTime, setOtpExpiryTime] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  // OTP Timer
  useEffect(() => {
    if (isOtpSent && otpExpiryTime > 0) {
      const timer = setTimeout(() => setOtpExpiryTime(otpExpiryTime - 1), 1000);
      return () => clearTimeout(timer);
    } else if (otpExpiryTime === 0 && isOtpSent) {
      setError('OTP has expired. Please request a new one.');
      setIsOtpSent(false);
      setOtp('');
      setResendCooldown(60);
    }
  }, [otpExpiryTime, isOtpSent]);

  // Resend Cooldown Timer
  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleResetPhone = () => {
    setIsVerified(false);
    setIsOtpSent(false);
    setOtp('');
    setVerificationId('');
    setOtpExpiryTime(0);
    setResendCooldown(0);
    setError('');
  };

const handleSendOtp = async (e) => {
  e.preventDefault();
  if (!phone || phone.length !== 10) {
    setError('Please enter a valid 10-digit phone number.');
    return;
  }
  if (resendCooldown > 0) {
    setError(`Please wait ${resendCooldown} seconds before requesting a new OTP.`);
    return;
  }

  setOtpLoading(true);
  setError('');

  try {
    // 1. Check if user already exists
    const checkResponse = await fetch('/.netlify/functions/checkUserExists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, email: email.trim() || null }),
    });

    const checkData = await checkResponse.json();

    if (checkData.exists) {
      setError(checkData.message || 'This phone number or email is already registered.');
      setOtpLoading(false);
      return;
    }

    // 2. Send OTP via MSG91
    const response = await fetch('/.netlify/functions/sendWhatsappOtp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone }),
    });

    const data = await response.json();

    if (response.ok && data.success && (data.reqId || data.verificationId)) {
      setVerificationId(data.reqId || data.verificationId);
      setIsOtpSent(true);
      setOtpExpiryTime(60);           // adjust if your widget expiry is different
      setError('');
      setOtp('');
    } else {
      setError(data.error || 'Failed to send OTP. Please try again.');
      setResendCooldown(15);
    }
  } catch (err) {
    console.error("OTP Send Error:", err);
    setError('Network error. Please try again.');
    setResendCooldown(15);
  } finally {
    setOtpLoading(false);
  }
};
const handleVerifyOtp = async (e) => {
  e.preventDefault();
  if (!otp || otp.length < 4) {          // MSG91 can be 4 or 6 digits depending on widget setting
    setError('Please enter the complete OTP.');
    return;
  }

  setOtpLoading(true);
  setError('');

  try {
    const response = await fetch('/.netlify/functions/verifyWhatsappOtp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        phone,
        otp,
        verificationId,   // still works
        reqId: verificationId,
      }),
    });

    const data = await response.json();

    if (
      response.ok &&
      (data.success === true || data.responseCode === 200) &&
      (data.data?.verificationStatus === 'VERIFICATION_COMPLETED' || data.verified === true)
    ) {
      setIsVerified(true);
      setIsOtpSent(false);
      setOtpExpiryTime(0);
      setError('');
    } else {
      const msg = data.error || data.message || 'Invalid OTP.';
      setError(msg);
      if (msg.toLowerCase().includes('expired') || msg.toLowerCase().includes('invalid')) {
        setResendCooldown(60);
        setIsOtpSent(false);
        setOtp('');
      }
    }
  } catch (err) {
    setError('Verification failed. Please try again.');
    setResendCooldown(15);
  } finally {
    setOtpLoading(false);
  }
};

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!isVerified) {
      setError("Please verify your phone number first.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (!name.trim() || !email.trim() || !city.trim()) {
      setError("Please fill in all required fields.");
      return;
    }

    setLoading(true);

    try {
      const finalDuration = plan === "Basic" ? 1 : durationMonths;
      const amount = calculatePlanPrice(plan, finalDuration);

      if (amount > 0) {
        const orderRes = await fetch('/.netlify/functions/createRazorpayOrder', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            plan,
            durationMonths: finalDuration,
            amount
          })
        });

        const orderData = await orderRes.json();

        if (!orderData.success) {
          setError("Failed to create payment order. Please try again.");
          setLoading(false);
          return;
        }

        const options = {
          key: orderData.key,
          amount: orderData.amount,
          currency: orderData.currency,
          name: "Health Mitrai",
          description: `${plan} Plan - ${finalDuration} Month${finalDuration > 1 ? 's' : ''}`,
          order_id: orderData.orderId,

          handler: async function (response) {
            try {
              const verifyRes = await fetch("/.netlify/functions/verifyRazorpayPayment", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_signature: response.razorpay_signature
                })
              });

              const verifyData = await verifyRes.json();

              if (!verifyData.success) {
                setError("Payment verification failed.");
                setLoading(false);
                return;
              }

              await completeRegistration(
                response.razorpay_payment_id,
                response.razorpay_order_id,
                finalDuration
              );
            } catch (err) {
              console.error(err);
              setError("Unable to verify payment.");
              setLoading(false);
            }
          },

          modal: { ondismiss: () => setLoading(false) },
          prefill: { name, email, contact: phone },
          theme: { color: "#7c3aed" }
        };

        const rzp = new window.Razorpay(options);
        rzp.open();
        return;
      }

      await completeRegistration(null, null, 1);
      setLoading(false);

    } catch (err) {
      console.error(err);
      setError(err.message || "Registration failed.");
      setLoading(false);
    }
  };

  const completeRegistration = async (paymentId = null, orderId = null, finalDuration = 1) => {
    await onRegister(
      email.trim(),
      password,
      name.trim(),
      phone.trim(),
      city.trim(),
      plan,
      finalDuration,
      paymentId,
      orderId
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 text-gray-900 flex flex-col py-8 px-4 sm:px-6 overflow-x-hidden">
      <div className="w-full max-w-lg mx-auto">
        <div className="bg-white rounded-3xl shadow-xl overflow-hidden border border-gray-100">
          <div className="px-5 pt-8 pb-10 sm:px-8">

            {/* Header - Icon + Title Side by Side */}
            <div className="flex items-center gap-4 mb-8">
              <div className="bg-white p-3 rounded-3xl shadow-sm flex-shrink-0">
                <UserPlus className="w-10 h-10 text-green-600" />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 via-violet-600 to-pink-600 tracking-tighter">
                  Create Account
                </h2>
                <p className="text-gray-500 mt-1 text-base">Join Health Mitrai and transform your wellness journey</p>
              </div>
            </div>

            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-2xl mb-6 text-sm flex items-start gap-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-7">
              {/* Personal Details */}
              <div className="space-y-4">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Full Name"
                  className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 text-base"
                  required
                />

                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Email Address"
                  className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 text-base"
                  required
                />

                {/* Phone Verification - Fully Restored */}
                <div className="relative">
                  {isVerified ? (
                    <div className="flex items-center gap-3">
                      <div className="relative flex-1">
                        <input
                          type="tel"
                          value={phone}
                          disabled
                          className="w-full px-5 py-4 pl-12 rounded-2xl bg-green-50 border-2 border-green-400 text-green-800 font-semibold text-base"
                        />
                        <CheckCircle2 className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-green-600" />
                        <span className="absolute right-5 top-1/2 -translate-y-1/2 text-xs font-bold text-green-600 tracking-widest">VERIFIED</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleResetPhone}
                        className="p-4 bg-gray-100 hover:bg-gray-200 active:bg-gray-300 rounded-2xl text-gray-600 transition-colors"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  ) : isOtpSent ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 w-full">
                        <input
                          type="text"
                          value={otp}
                          onChange={(e) =>
                            setOtp(e.target.value.replace(/\D/g, "").slice(0, 4))
                          }
                          placeholder="Enter OTP"
                          maxLength={4}
                          autoFocus
                          className="
      flex-1
      min-w-0
      px-4
      py-4
      text-center
      text-1xl
      tracking-[4px]
      sm:tracking-[8px]
      font-mono
      rounded-2xl
      border-2
      border-purple-400
      focus:border-purple-500
      focus:ring-2
      focus:ring-purple-200
    "
                        />

                        <button
                          type="button"
                          onClick={handleVerifyOtp}
                          disabled={otpLoading || otp.length !== 4}
                          className=" flex-shrink-0
      px-4
      sm:px-6
      py-4
      min-w-[84px]
      sm:min-w-[110px]
      bg-purple-600
      hover:bg-purple-700
      active:bg-purple-800
      text-white
      rounded-2xl
      font-semibold
      text-sm
      disabled:opacity-60
      transition-all
      flex
      items-center
      justify-center
    "
                        >
                          {otpLoading ? (
                            <Loader2 className="animate-spin w-5 h-5" />
                          ) : (
                            "Verify"
                          )}
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-sm px-1">
                        <div className="flex items-center gap-2 text-gray-600">
                          <Clock className="w-4 h-4" />
                          <span>Expires in <strong className="font-mono">{otpExpiryTime}</strong>s</span>
                        </div>
                        {resendCooldown > 0 ? (
                          <span className="text-orange-600 font-medium">Resend in {resendCooldown}s</span>
                        ) : (
                          <button
                            type="button"
                            onClick={handleSendOtp}
                            className="text-purple-600 hover:text-purple-700 font-medium underline-offset-4 hover:underline"
                          >
                            Resend OTP
                          </button>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        placeholder="10-digit Phone Number"
                        className="w-full px-5 py-4 pr-36 rounded-2xl bg-gray-50 border border-gray-200 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 text-base transition-all"
                        maxLength={10}
                      />
                      <button
                        type="button"
                        onClick={handleSendOtp}
                        disabled={otpLoading || phone.length !== 10 || resendCooldown > 0}
                        className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-3 bg-purple-100 hover:bg-purple-200 active:bg-purple-300 text-purple-700 text-sm font-bold rounded-xl disabled:opacity-60 transition-all"
                      >
                        {otpLoading ? <Loader2 className="animate-spin w-5 h-5" /> : resendCooldown > 0 ? `${resendCooldown}s` : 'Send OTP'}
                      </button>
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 text-base"
                  required
                />
              </div>

              {/* Plan Selection */}
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-3">Choose Plan & Duration</label>

                {plan !== "Basic" && (
                  <div className="mb-5">
                    <label className="block text-xs uppercase tracking-widest text-gray-500 mb-2">Duration</label>
                    <select value={durationMonths} onChange={(e) => setDurationMonths(Number(e.target.value))}
                      className="w-full px-5 py-4 rounded-2xl border border-gray-200 focus:border-purple-400 bg-white text-base">
                      {DURATIONS.map((d) => (
                        <option key={d.months} value={d.months}>{d.label} {d.discount > 0 && `• ${d.discount * 100}% OFF`}</option>
                      ))}
                    </select>
                  </div>
                )}

                {/* Compact 3-Column Selector */}
                <div className="grid grid-cols-3 gap-3 mb-6">
                  {Object.keys(PLAN_CONFIG).map((planName) => {
                    const isSelected = plan === planName;
                    const price = calculatePlanPrice(planName, planName === "Basic" ? 1 : durationMonths);
                    return (
                      <div
                        key={planName}
                        onClick={() => { setPlan(planName); if (planName === "Basic") setDurationMonths(1); }}
                        className={`p-4 rounded-2xl border-2 text-center cursor-pointer transition-all active:scale-95 ${isSelected ? 'border-purple-600 bg-purple-50' : 'border-gray-200 hover:border-purple-300'
                          }`}
                      >
                        <div className="flex justify-center mb-2">
                          {planName === "Basic" && <User className="w-6 h-6" />}
                          {planName === "Premium" && <Star className="w-6 h-6 text-amber-500" />}
                          {planName === "Royal" && <Crown className="w-6 h-6 text-purple-600" />}
                        </div>
                        <p className="font-bold text-sm">{planName}</p>
                        <p className="text-xs text-green-600">₹{price}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Full Rich PlanCard for Selected Plan */}
                <PlanCard
                  title={plan}
                  tokens={calculateTotalTokens(plan, plan === "Basic" ? 1 : durationMonths)}
                  features={
                    plan === "Basic" ? ["Core trackers", "Limited AI features"] :
                      plan === "Premium" ? ["AI Assistant", "Meal Planner", "Smart Reminders"] :
                        ["Full AI Access", "Priority Support", "All Tools"]
                  }
                  selected={true}
                  onClick={() => { }}
                  icon={plan === "Basic" ? User : plan === "Premium" ? Star : Crown}
                  price={calculatePlanPrice(plan, plan === "Basic" ? 1 : durationMonths)}
                  duration={plan === "Basic" ? 1 : durationMonths}
                />
              </div>

              {/* Password Fields */}
              <div className="space-y-4">
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create Password (min 6 chars)"
                  className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 text-base" required />
                <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm Password"
                  className="w-full px-5 py-4 rounded-2xl bg-gray-50 border border-gray-200 focus:border-purple-400 focus:ring-2 focus:ring-purple-200 text-base" required />
              </div>

              {/* Submit */}
              <div className="space-y-6 pt-2">
                <button type="submit" disabled={loading || !isVerified}
                  className="w-full py-4 bg-gradient-to-r from-green-600 via-emerald-600 to-teal-500 text-white rounded-2xl font-bold text-lg shadow-lg active:scale-[0.985] disabled:opacity-60 flex items-center justify-center">
                  {loading ? <Loader2 className="animate-spin w-6 h-6" /> : 'Create My Account'}
                </button>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-px bg-gray-200"></div>
                  <span className="text-xs text-gray-400 font-medium tracking-widest">OR</span>
                  <div className="flex-1 h-px bg-gray-200"></div>
                </div>

                <button type="button" onClick={onGoogleLogin}
                  className="w-full flex items-center justify-center gap-3 py-4 bg-white border border-gray-300 rounded-2xl hover:bg-gray-50 active:bg-gray-100 font-semibold">
                  <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
                  Continue with Google
                </button>
              </div>
            </form>

            <p className="text-center text-sm text-gray-500 mt-8">
              Already have an account?{' '}
              <button onClick={() => onNavigate('login')} className="font-semibold text-purple-600 hover:text-purple-700">
                Sign in
              </button>
            </p>
          </div>
        </div>
      </div>

      <div className="h-12"></div>
    </div>
  );
};

export default RegisterPage;