// components/auth/RegisterPage.jsx
import React, { useState, useEffect } from 'react';
import {
  UserPlus, Check, User, Star, Crown,
  Loader2, CheckCircle2, AlertCircle, X, Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

import { PLAN_CONFIG, DURATIONS, calculatePlanPrice, calculateTotalTokens } from "../../config/plans";
import { PLAN_FEATURES_DETAILED } from "../../config/planFeatures";

// ===================== DETAILED PLAN FEATURES =====================
// const PLAN_FEATURES_DETAILED = {
//   Basic: {
//     details: [
//       {
//         icon: "📊",
//         title: "Core Trackers",
//         desc: "Track daily glucose levels, log meals with basic nutrition info, and record exercise sessions."
//       },
//       {
//         icon: "🤖",
//         title: "Limited AI Features",
//         desc: "Basic image analysis for food items and simple health queries. Limited to 100k tokens/month."
//       },
//       {
//         icon: "📖",
//         title: "History & Reports",
//         desc: "View past logs and generate simple weekly summaries."
//       }
//     ]
//   },
//   Premium: {
//     details: [
//       {
//         icon: "🤖",
//         title: "AI Assistant (NutriBot)",
//         desc: "Full conversational AI for personalized nutrition advice, diet plans, and health queries."
//       },
//       {
//         icon: "🍽️",
//         title: "Meal Planner",
//         desc: "Generate weekly customized meal plans based on your goals, preferences & health conditions."
//       },
//       {
//         icon: "⏰",
//         title: "Smart Reminders",
//         desc: "Medication, hydration, exercise & meal reminders via WhatsApp & in-app notifications."
//       },
//       {
//         icon: "📸",
//         title: "Advanced Analysis",
//         desc: "Unlimited food label decryption, detailed diabetic analysis & image-based calorie estimation."
//       }
//     ]
//   },
//   Royal: {
//     details: [
//       {
//         icon: "👑",
//         title: "Full AI Access",
//         desc: "Unlimited access to AI Coach, advanced image analysis, symptom checker & predictive health insights."
//       },
//       {
//         icon: "⭐",
//         title: "Priority Support",
//         desc: "Dedicated chat support with faster response from health experts."
//       },
//       {
//         icon: "🏆",
//         title: "Challenges & Rewards",
//         desc: "Participate in health challenges to earn extra tokens & badges."
//       },
//       {
//         icon: "🔧",
//         title: "All Tools",
//         desc: "Access to every feature including Label Decrypter, Hydration Tracker, Medication AI, etc."
//       }
//     ]
//   }
// };

// --- Enhanced PlanCard ---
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
      className={`relative w-full p-5 rounded-2xl border-2 cursor-pointer transition-all duration-300 group ${
        selected
          ? 'border-purple-600 bg-purple-50 shadow-lg scale-[1.02]'
          : 'border-gray-200 bg-white hover:border-purple-300 hover:shadow'
      }`}
    >
      {selected && (
        <div className="absolute -top-3 -right-3 w-7 h-7 bg-purple-600 rounded-full flex items-center justify-center border-2 border-white shadow">
          <Check className="w-4 h-4 text-white" />
        </div>
      )}

      <div className="flex items-center mb-4">
        {Icon && (
          <div className="bg-purple-100 p-3 rounded-2xl mr-4">
            <Icon className="w-6 h-6 text-purple-600" />
          </div>
        )}
        <div>
          <h3 className="text-2xl font-bold text-gray-900">{title}</h3>
          <p className="text-sm text-purple-600 font-medium">Max {tokens.toLocaleString()} Tokens</p>
        </div>
      </div>

      {price > 0 && (
        <p className="text-2xl font-bold text-green-600 mb-4">
          ₹{price} for {duration} {duration > 1 ? 'Months' : 'Month'}
        </p>
      )}

      {/* Short Features */}
      <ul className="text-sm text-gray-600 space-y-2 mb-4">
        {features.map((f, i) => (
          <li key={i} className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
            <span>{f}</span>
          </li>
        ))}
      </ul>

      {/* Learn More Button */}
      <button
        onClick={(e) => { e.stopPropagation(); setShowDetails(!showDetails); }}
        className="text-purple-600 hover:text-purple-700 text-sm font-medium flex items-center gap-1 underline-offset-2 hover:underline mb-3"
      >
        {showDetails ? 'Hide Details ▲' : 'See Full Features ▼'}
      </button>

      {/* Detailed Explanation */}
      <AnimatePresence>
        {showDetails && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="border-t pt-4 space-y-4 text-sm"
          >
            {planData.details.map((detail, idx) => (
              <div key={idx} className="flex gap-3 bg-white/70 p-3 rounded-xl border border-gray-100">
                <div className="text-2xl flex-shrink-0 mt-0.5">{detail.icon}</div>
                <div>
                  <h4 className="font-semibold text-gray-800">{detail.title}</h4>
                  <p className="text-gray-600 text-xs leading-relaxed mt-1">{detail.desc}</p>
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
  // --- Form States ---
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [plan, setPlan] = useState('Basic');
  const [durationMonths, setDurationMonths] = useState(1);

  // --- Verification States ---
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [verificationId, setVerificationId] = useState('');

  // --- Timer & Resend States ---
  const [otpExpiryTime, setOtpExpiryTime] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);

  // --- UI States ---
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

      const response = await fetch('/.netlify/functions/sendWhatsappOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });

      const data = await response.json();

      if (response.ok && data.success && data.verificationId) {
        setVerificationId(data.verificationId);
        setIsOtpSent(true);
        setOtpExpiryTime(60);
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
    if (!otp || otp.length !== 4) {
      setError('Please enter the complete 4-digit OTP.');
      return;
    }

    setOtpLoading(true);
    setError('');

    try {
      const response = await fetch('/.netlify/functions/verifyWhatsappOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, otp, verificationId }),
      });

      const data = await response.json();

      if (response.ok && data.responseCode === 200 && data.data?.verificationStatus === 'VERIFICATION_COMPLETED') {
        setIsVerified(true);
        setIsOtpSent(false);
        setOtpExpiryTime(0);
        setError('');
      } else {
        const msg = data.message || 'Invalid OTP.';
        setError(msg);
        if (msg.includes('expired') || msg.includes('invalid')) {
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

      // Basic Plan - Free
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
    <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
      <div className="w-full max-w-md mx-auto">
        <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">

          <div className="text-center mb-8">
            <div className="flex justify-center mb-4">
              <div className="bg-green-100 p-4 rounded-full">
                <UserPlus className="w-12 h-12 text-green-600" />
              </div>
            </div>
            <h2 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 tracking-wide">
              Create Account
            </h2>
            <p className="text-gray-500 mt-2">Start your health journey today.</p>
          </div>

          {error && (
            <div className="bg-red-100/80 border border-red-300 text-red-700 p-3 rounded-lg mb-6 text-sm flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">

            {/* Personal Details */}
            <div className="space-y-4">
              <input 
                type="text" 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="Full Name" 
                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                required 
              />

              <input 
                type="email" 
                value={email} 
                onChange={(e) => setEmail(e.target.value)} 
                placeholder="Email Address" 
                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                required 
              />

              {/* Phone Verification */}
              <div className="relative">
                {isVerified ? (
                  <div className="flex items-center gap-2">
                    <div className="relative w-full">
                      <input type="tel" value={phone} disabled className="w-full p-3 pl-10 rounded-xl bg-green-50 border-2 border-green-400 text-green-800 font-bold" />
                      <CheckCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-600" />
                      <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-green-600 uppercase tracking-wider">Verified</span>
                    </div>
                    <button type="button" onClick={handleResetPhone} className="p-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600" title="Change phone">
                      <X className="w-5 h-5" />
                    </button>
                  </div>
                ) : isOtpSent ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2">
                      <input 
                        type="text" 
                        value={otp} 
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))} 
                        placeholder="Enter 4-digit OTP" 
                        className="w-full p-3 rounded-xl bg-white border-2 border-purple-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                        maxLength={4} 
                        autoFocus 
                      />
                      <button 
                        type="button" 
                        onClick={handleVerifyOtp} 
                        disabled={otpLoading || otp.length !== 4} 
                        className="px-5 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 disabled:opacity-50 shadow-md"
                      >
                        {otpLoading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Verify'}
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <div className="flex items-center gap-2 text-gray-600">
                        <Clock className="w-4 h-4" />
                        <span>OTP expires in <strong>{otpExpiryTime}s</strong></span>
                      </div>
                      {resendCooldown > 0 && <span className="text-orange-600 font-medium">Resend in {resendCooldown}s</span>}
                    </div>
                  </div>
                ) : (
                  <div className="relative">
                    <input 
                      type="tel" 
                      value={phone} 
                      onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} 
                      placeholder="Phone Number (10 digits)" 
                      className="w-full p-3 pr-32 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                      maxLength={10} 
                    />
                    <button 
                      type="button" 
                      onClick={handleSendOtp} 
                      disabled={otpLoading || phone.length !== 10 || resendCooldown > 0} 
                      className="absolute right-1 top-1 bottom-1 px-4 bg-purple-100 text-purple-700 text-sm font-bold rounded-lg hover:bg-purple-200 disabled:opacity-50 transition-colors"
                    >
                      {otpLoading ? <Loader2 className="animate-spin w-4 h-4" /> : resendCooldown > 0 ? `${resendCooldown}s` : 'Send OTP'}
                    </button>
                  </div>
                )}
              </div>

              <input 
                type="text" 
                value={city} 
                onChange={(e) => setCity(e.target.value)} 
                placeholder="City" 
                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                required 
              />
            </div>

            {/* Plan Selection */}
            <div className="space-y-3 pt-2">
              <label className="block text-sm font-medium text-gray-700 text-left mb-2">Choose your plan & duration:</label>
              
              {plan !== "Basic" && (
                <div className="mb-4">
                  <label className="block text-sm font-medium text-gray-700 mb-2">Duration</label>
                  <select 
                    value={durationMonths} 
                    onChange={(e) => setDurationMonths(Number(e.target.value))} 
                    className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-purple-500"
                  >
                    {DURATIONS.map((d) => (
                      <option key={d.months} value={d.months}>
                        {d.label} {d.discount > 0 && `(${d.discount * 100}% OFF)`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <PlanCard 
                title="Basic" 
                tokens={100000} 
                features={["Core trackers", "Limited AI features"]} 
                selected={plan === 'Basic'} 
                onClick={() => { setPlan('Basic'); setDurationMonths(1); }} 
                icon={User} 
                price={0} 
                duration={1} 
              />

              <PlanCard 
                title="Premium" 
                tokens={calculateTotalTokens('Premium', durationMonths)} 
                features={["AI Assistant", "Meal Planner", "Reminders"]} 
                selected={plan === 'Premium'} 
                onClick={() => setPlan('Premium')} 
                icon={Star} 
                price={calculatePlanPrice('Premium', durationMonths)} 
                duration={durationMonths} 
              />

              <PlanCard 
                title="Royal" 
                tokens={calculateTotalTokens('Royal', durationMonths)} 
                features={["Full AI access", "Priority Support", "All Tools"]} 
                selected={plan === 'Royal'} 
                onClick={() => setPlan('Royal')} 
                icon={Crown} 
                price={calculatePlanPrice('Royal', durationMonths)} 
                duration={durationMonths} 
              />
            </div>

            {/* Password Fields */}
            <div className="space-y-4">
              <input 
                type="password" 
                value={password} 
                onChange={(e) => setPassword(e.target.value)} 
                placeholder="Create Password" 
                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                required 
              />
              <input 
                type="password" 
                value={confirmPassword} 
                onChange={(e) => setConfirmPassword(e.target.value)} 
                placeholder="Confirm Password" 
                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" 
                required 
              />
            </div>

            <div className="space-y-6 pt-2">
              <button 
                type="submit" 
                disabled={loading || !isVerified} 
                className="w-full bg-gradient-to-r from-green-600 to-teal-500 text-white p-3 rounded-xl shadow-lg hover:from-green-700 hover:to-teal-600 font-bold disabled:opacity-50"
              >
                {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : 'Complete Registration'}
              </button>

              <div className="flex items-center">
                <div className="flex-grow border-t border-gray-300"></div>
                <span className="flex-shrink mx-4 text-gray-500 text-sm">OR</span>
                <div className="flex-grow border-t border-gray-300"></div>
              </div>

              <button 
                type="button" 
                onClick={() => onGoogleLogin()} 
                className="w-full flex items-center justify-center p-3 rounded-xl bg-white text-gray-700 border border-gray-300 shadow-sm hover:bg-gray-50 font-bold"
              >
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 mr-3" />
                Sign up with Google
              </button>
            </div>
          </form>

          <p className="text-sm text-center text-gray-500 mt-8">
            Already have an account?{' '}
            <button 
              type="button" 
              onClick={() => onNavigate('login')} 
              className="font-medium text-purple-600 hover:text-purple-500 underline"
            >
              Sign in here
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default RegisterPage;