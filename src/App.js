import React, { useState, useEffect } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  updateProfile,
  applyActionCode,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
  increment,
  updateDoc,
  collection,
  query,
  where,
  getDocs,
  arrayUnion,
} from "firebase/firestore";
import {
  Calendar,
  Utensils,
  Activity,
  Droplet,
  History,
  Home,
  Loader2,
  Camera,
  Target,
  Trophy,
  Bot,
  UserPlus,
  LogIn,
  LogOut,
  Pill,
  BrainCircuit,
  MessageSquare,
  X,
  Menu,
  Check,
  User,
  Flame,
  Apple,
  Candy,
  Drumstick,
  Carrot,
  Images,
  AlertTriangle,
  GlassWater,
  ScanText,
  Phone,
  CheckCircle2,
  Star,
  Crown,
  Clock,
} from "lucide-react";
import { motion, AnimatePresence } from 'framer-motion';
import { PLAN_CONFIG, DURATIONS, calculatePlanPrice, calculateTotalTokens } from "./config/plans";
import { PLAN_FEATURES_DETAILED } from "./config/planFeatures";
import { auth, db } from "./firebase/config";
import AppContext from "./contexts/AppContext";
import LoginPage from "./components/auth/LoginPage";
import RegisterPage from "./components/auth/RegisterPage";
import ProfilePage from "./components/pages/ProfilePage";
import CustomModal from "./components/common/CustomModal";
import Dashboard from "./components/pages/Dashboard";
import GlucoseTracker from "./components/common/GlucoseTracker";
import FoodTracker from "./components/common/FoodTracker";
import ExerciseTracker from "./components/common/ExerciseTracker";
import HistoryPage from "./components/common/HistoryPage";
import ImageAnalysis from "./components/common/ImageAnalysis";
import ImageAnalysisHistory from "./components/common/ImageAnalysisHistory";
import GoalsPage from "./components/common/GoalsPage";
import NutriBotApp from "./components/chat/NutriBotApp";
import MedicationTracker from "./components/pages/MedicationTracker/MedicationTracker";
import MealPlannerPage from "./components/pages/MealPlannerPage";
import DiabeticAnalysis from "./components/pages/DiabeticAnalysis";
import AI_Coach from "./components/pages/AI_CoachPage";
import ContactFeedbackPage from "./components/pages/ContactFeedbackPage";
import SymptomTracker from "./components/common/SmyptomTracker";
import HydrationTracker from "./components/common/HydrationTracker";
import ChallengesPage from "./components/pages/ChallengesPage";
import LabelDecrypter from "./components/chat/features/LabelDecrypter";

// ===================== THEME & LOADING HELPERS =====================
const themeColors = [
  { name: "blue", color: "bg-blue-500" },
  { name: "green", color: "bg-green-500" },
  { name: "indigo", color: "bg-indigo-500" },
  { name: "rose", color: "bg-rose-500" },
  { name: "amber", color: "bg-amber-500" },
];

const themeHexColors = {
  blue: { thumb: "#60a5fa", hover: "#3b82f6" },
  green: { thumb: "#4ade80", hover: "#22c55e" },
  indigo: { thumb: "#818cf8", hover: "#6366f1" },
  rose: { thumb: "#f472b6", hover: "#e11d48" },
  amber: { thumb: "#fbbf24", hover: "#f59e0b" },
};

const getThemeHeaderClass = (color) => ({
  blue: "from-blue-600 to-blue-800",
  green: "from-green-600 to-green-800",
  indigo: "from-indigo-600 to-indigo-800",
  rose: "from-rose-600 to-rose-800",
  amber: "from-amber-600 to-amber-800",
}[color] || "from-blue-600 to-blue-800");

const getThemeTextClass = (color) => ({
  blue: "text-blue-600",
  green: "text-green-600",
  indigo: "text-indigo-600",
  rose: "text-rose-600",
  amber: "text-amber-600",
}[color] || "text-blue-600");

const getThemeBgClass = (color) => ({
  blue: "bg-blue-50",
  green: "bg-green-50",
  indigo: "bg-indigo-50",
  rose: "bg-rose-50",
  amber: "bg-amber-50",
}[color] || "bg-blue-50");

const loadingItems = [
  { icon: <Carrot className="w-16 h-16 text-orange-400" />, text: "Vitamins" },
  { icon: <Apple className="w-16 h-16 text-green-500" />, text: "Carbs" },
  { icon: <Candy className="w-16 h-16 text-rose-500" />, text: "Sugars" },
  { icon: <Flame className="w-16 h-16 text-orange-500" />, text: "Calories" },
  { icon: <Drumstick className="w-16 h-16 text-yellow-700" />, text: "Protein" },
  { icon: <Activity className="w-16 h-16 text-blue-500" />, text: "Activity" }
];

// ===================== PLAN CARD =====================
// Enhanced PlanCard with detailed explanation
const PlanCard = ({
  title,
  tokens,
  features,
  selected,
  onClick,
  icon: Icon,
  price,
  duration = 1
}) => {
  const planData = PLAN_FEATURES_DETAILED[title] || { details: [] };
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div
      onClick={onClick}
      className={`relative w-full p-3 rounded-2xl border-2 cursor-pointer transition-all duration-300 group ${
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
          <h3 className="text-1xl font-bold text-gray-900">{title}</h3>
          <p className="text-sm text-purple-600 font-medium">Max {tokens.toLocaleString()} Tokens</p>
        </div>
      </div>

      {price > 0 && (
        <p className="text-2xl font-bold text-green-600 mb-4">
          ₹{price} for {duration} {duration > 1 ? 'Months' : 'Month'}
        </p>
      )}

      {/* <ul className="text-sm text-gray-600 space-y-2 mb-4">
        {features.map((f, i) => (
          <li key={i} className="flex items-start gap-2">
            <Check className="w-4 h-4 text-green-600 flex-shrink-0 mt-0.5" />
            <span>{f}</span>
          </li>
        ))}
      </ul> */}

      <button
        onClick={(e) => { e.stopPropagation(); setShowDetails(!showDetails); }}
        className="text-purple-600 hover:text-purple-700 text-sm font-medium flex items-center gap-1 underline-offset-2 hover:underline mb-3"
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
// ===================== LOGOUT CONFIRM MODAL =====================
const LogoutConfirmModal = ({ isOpen, onClose, onConfirm }) => {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-orange-100 rounded-full">
            <LogOut className="w-6 h-6 text-orange-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-800 dark:text-white">Logout?</h3>
        </div>
        <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
          Are you sure you want to log out? You'll need to sign in again to access your data.
        </p>
        <div className="flex gap-3 justify-end">
          <button onClick={onClose} className="px-5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition">Cancel</button>
          <button onClick={onConfirm} className="px-6 py-2 bg-gradient-to-r from-orange-600 to-red-600 text-white font-bold rounded-lg hover:from-orange-700 hover:to-red-700 transition">Logout</button>
        </div>
      </div>
    </div>
  );
};

// ===================== COMPLETE PROFILE MODAL =====================
const CompleteProfileModal = ({ user, db, onComplete }) => {
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [plan, setPlan] = useState("Basic");
  const [durationMonths, setDurationMonths] = useState(1);
  const [otp, setOtp] = useState("");
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [verificationId, setVerificationId] = useState("");
  const [loading, setLoading] = useState(false);
  const [otpExpiryTime, setOtpExpiryTime] = useState(0);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [message, setMessage] = useState({ type: "", text: "" });

  // Timers
  useEffect(() => {
    if (isOtpSent && otpExpiryTime > 0) {
      const timer = setTimeout(() => setOtpExpiryTime(otpExpiryTime - 1), 1000);
      return () => clearTimeout(timer);
    } else if (otpExpiryTime === 0 && isOtpSent) {
      setMessage({ type: "error", text: "OTP expired. Please resend." });
      setIsOtpSent(false);
      setOtp("");
    }
  }, [otpExpiryTime, isOtpSent]);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  const handleSendOtp = async () => {
    setMessage({ type: "", text: "" });
    if (!phone || phone.length !== 10) {
      setMessage({ type: "error", text: "Please enter a valid 10-digit phone number." });
      return;
    }
    if (resendCooldown > 0) {
      setMessage({ type: "error", text: `Please wait ${resendCooldown}s before resending.` });
      return;
    }

    setLoading(true);
    try {
      const usersRef = collection(db, "users");
      const q = query(usersRef, where("phone", "==", phone));
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        setMessage({ type: "error", text: "This phone number is already linked to another account." });
        setLoading(false);
        return;
      }

      const response = await fetch('/.netlify/functions/sendWhatsappOtp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone }),
      });
      const data = await response.json();

      if (response.ok && data.success) {
        setVerificationId(data.verificationId);
        setIsOtpSent(true);
        setOtpExpiryTime(60);
        setResendCooldown(90);
        setMessage({ type: "success", text: "OTP sent! Check your WhatsApp." });
      } else {
        setMessage({ type: "error", text: data.error || "Failed to send OTP." });
      }
    } catch (e) {
      setMessage({ type: "error", text: "Network error. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    setMessage({ type: "", text: "" });
    if (!otp || otp.length !== 4) {
      setMessage({ type: "error", text: "Please enter the complete 4-digit OTP." });
      return;
    }
    if (!city.trim()) {
      setMessage({ type: "error", text: "Please enter your City." });
      return;
    }
    if (otpExpiryTime === 0) {
      setMessage({ type: "error", text: "OTP expired. Please resend." });
      return;
    }

    setLoading(true);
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
        setMessage({ type: "success", text: "Phone verified successfully!" });
      } else {
        setMessage({ type: "error", text: "Invalid OTP. Please try again." });
      }
    } catch (e) {
      setMessage({ type: "error", text: "Verification failed. Please try again." });
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteProfile = async () => {
    if (!isVerified || !city.trim()) {
      setMessage({ type: "error", text: "Please verify phone number and enter city first." });
      return;
    }

    const finalDuration = plan === "Basic" ? 1 : durationMonths;
    const amount = calculatePlanPrice(plan, finalDuration);

    if (amount === 0) {
      await saveProfile(finalDuration);
      return;
    }

    setLoading(true);
    try {
      const orderRes = await fetch('/.netlify/functions/createRazorpayOrder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan, durationMonths: finalDuration, amount })
      });

      const orderData = await orderRes.json();
      if (!orderData.success) throw new Error("Failed to create order");

      const options = {
        key: orderData.key,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Health Mitra",
        description: `${plan} Plan - ${finalDuration} Month${finalDuration > 1 ? 's' : ''}`,
        order_id: orderData.orderId,
        handler: async (response) => {
          const verifyRes = await fetch('/.netlify/functions/verifyRazorpayPayment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature
            })
          });

          const verifyData = await verifyRes.json();
          if (verifyData.success) {
            await saveProfile(finalDuration, response.razorpay_payment_id, response.razorpay_order_id);
          } else {
            setMessage({ type: "error", text: "Payment verification failed." });
          }
        },
        prefill: {
          name: user.displayName || "",
          email: user.email || "",
          contact: phone
        },
        theme: { color: "#7c3aed" }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error(err);
      setMessage({ type: "error", text: "Payment failed. Please try again." });
    } finally {
      setLoading(false);
    }
  };
  const saveProfile = async (duration = 1, paymentId = null, orderId = null) => {
    try {
      const userRef = doc(db, "users", user.uid);
      const maxTokensVal = calculateTotalTokens(plan, duration);
      const newExpiry = new Date(Date.now() + duration * 30 * 24 * 60 * 60 * 1000).toISOString();

      const paymentEntry = {
        id: paymentId || `google_${Date.now()}`,
        orderId: orderId || null,
        plan: plan,
        durationMonths: duration,
        amount: calculatePlanPrice(plan, duration),
        timestamp: new Date().toISOString(),
        type: "new"
      };

      await updateDoc(userRef, {
        phone: phone.trim(),
        city: city.trim(),
        membershipPlan: plan,
        maxTokens: maxTokensVal,
        totalTokens: maxTokensVal,
        remainingTokens: maxTokensVal,
        totalTokensUsed: 0,
        isPaid: plan !== "Basic",
        paymentId,
        orderId,
        planExpiry: newExpiry,
        planStartDate: new Date().toISOString(),
        paymentHistory: arrayUnion(paymentEntry)   // ← Fixed: Now stores in history
      });

      onComplete(plan, maxTokensVal, newExpiry);
      setMessage({ type: "success", text: "Profile completed successfully!" });
    } catch (e) {
      console.error(e);
      setMessage({ type: "error", text: "Failed to save profile." });
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 z-[60]">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl max-h-[95vh] flex flex-col overflow-hidden">
        
        {/* Fixed Header */}
        <div className="px-5 pt-3 pb-3 border-b border-gray-100 text-center">
          <div className="flex justify-center mb-3">
            <div className="bg-purple-100 p-3 rounded-2xl">
              <UserPlus className="w-9 h-9 text-purple-600" />
            </div>
          </div>
          <h2 className="text-2xl font-bold">Complete Profile</h2>
          <p className="text-gray-500 text-sm mt-1">Choose plan & verify details</p>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-6 custom-scroll">
          {message.text && (
            <div className={`p-4 rounded-2xl text-sm flex gap-3 ${
              message.type === 'error' ? 'bg-red-50 text-red-700 border border-red-100' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'
            }`}>
              {message.type === 'error' ? <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" /> : <CheckCircle2 className="w-5 h-5 flex-shrink-0 mt-0.5" />}
              {message.text}
            </div>
          )}

          {/* Compact 3-Column Plan Selector */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <label className="font-semibold text-gray-800">Choose Your Plan</label>
              {plan !== "Basic" && (
                <select
                  value={durationMonths}
                  onChange={(e) => setDurationMonths(Number(e.target.value))}
                  className="text-sm bg-white border border-gray-300 rounded-lg px-3 py-1.5"
                >
                  {DURATIONS.map(d => (
                    <option key={d.months} value={d.months}>{d.label}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="grid grid-cols-3 gap-3">
              {Object.keys(PLAN_CONFIG).map((planName) => {
                const isSelected = plan === planName;
                const price = calculatePlanPrice(planName, planName === "Basic" ? 1 : durationMonths);
                const tokens = calculateTotalTokens(planName, planName === "Basic" ? 1 : durationMonths);

                return (
                  <div
                    key={planName}
                    onClick={() => {
                      setPlan(planName);
                      if (planName === "Basic") setDurationMonths(1);
                    }}
                    className={`p-1 rounded-2xl border-2 text-center transition-all active:scale-95 cursor-pointer ${
                      isSelected ? 'border-purple-600 bg-purple-50 shadow-sm' : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <div className="flex justify-center mb-1.5">
                      {planName === "Basic" && <User className="w-6 h-6 text-gray-600" />}
                      {planName === "Premium" && <Star className="w-6 h-6 text-amber-500" />}
                      {planName === "Royal" && <Crown className="w-6 h-6 text-purple-600" />}
                    </div>
                    <p className="font-bold text-sm">{planName}</p>
                    <p className="text-xs text-green-600 font-medium">₹{price}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Full Beautiful PlanCard for Selected Plan */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">Selected Plan Details</label>
            <PlanCard
              title={plan}
              tokens={calculateTotalTokens(plan, plan === "Basic" ? 1 : durationMonths)}
              features={
                plan === "Basic"
                  ? ["Core trackers", "Limited AI"]
                  : plan === "Premium"
                    ? ["AI Assistant", "Meal Planner", "Reminders"]
                    : ["Full AI access", "Priority Support", "All Tools"]
              }
              selected={true}
              onClick={() => {}} // Not clickable here
              icon={plan === "Basic" ? User : plan === "Premium" ? Star : Crown}
              price={calculatePlanPrice(plan, plan === "Basic" ? 1 : durationMonths)}
            />
          </div>

          {/* City */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">City</label>
            <input
              value={city}
              onChange={e => setCity(e.target.value)}
              placeholder="Enter your city"
              className="w-full px-5 py-4 rounded-2xl border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100"
            />
          </div>

          {/* Phone */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Phone Number</label>
            <div className="flex gap-2">
              <input
                value={phone}
                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                placeholder="10 digit number"
                className="flex-1 px-5 py-4 rounded-2xl border border-gray-200 focus:border-purple-500 focus:ring-2 focus:ring-purple-100 disabled:bg-gray-100"
                disabled={isOtpSent || isVerified}
              />
              {!isOtpSent && !isVerified && (
                <button
                  onClick={handleSendOtp}
                  disabled={loading || phone.length !== 10}
                  className="px-7 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl text-1xl font-medium disabled:opacity-60 transition-colors"
                >
                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Send OTP"}
                </button>
              )}
            </div>
          </div>

          {/* OTP Section */}
          {isOtpSent && !isVerified && (
            <div className="bg-purple-50 border border-purple-100 rounded-3xl p-5 space-y-4">
              <p className="font-medium text-center text-purple-900">Enter OTP sent on WhatsApp</p>
              <input
                value={otp}
                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder="••••"
                maxLength={4}
                className="w-full py-6 text-4xl tracking-[12px] text-center font-mono rounded-2xl border-2 border-purple-300 focus:border-purple-600"
              />
              <div className="flex justify-between text-xs">
                <span className="text-gray-600">Expires in <strong>{otpExpiryTime}s</strong></span>
                <button
                  onClick={handleSendOtp}
                  disabled={resendCooldown > 0 || loading}
                  className="text-purple-600 disabled:text-gray-400 font-medium"
                >
                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend"}
                </button>
              </div>
              <button
                onClick={handleVerifyOtp}
                disabled={loading || otp.length !== 4}
                className="w-full py-3.5 bg-purple-600 hover:bg-purple-700 text-white rounded-2xl font-semibold disabled:opacity-60"
              >
                {loading ? <Loader2 className="animate-spin mx-auto w-6 h-6" /> : "Verify OTP"}
              </button>
            </div>
          )}
        </div>

        {/* Sticky Footer Button */}
        <div className="p-5 border-t bg-white rounded-b-3xl">
          <button
            onClick={handleCompleteProfile}
            disabled={loading || !isVerified || !city.trim()}
            className="w-full py-4 bg-gradient-to-r from-green-600 to-teal-500 hover:from-green-700 hover:to-teal-600 text-white rounded-2xl font-bold text-lg active:scale-[0.985] disabled:opacity-60 transition-all flex items-center justify-center"
          >
            {loading ? <Loader2 className="animate-spin w-6 h-6" /> : `Complete ${plan} Profile`}
          </button>
        </div>
      </div>
    </div>
  );
};

// ===================== MAIN APP =====================
const App = () => {
  const [userId, setUserId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState("login");
  const [showModal, setShowModal] = useState(false);
  const [modalContent, setModalContent] = useState("");
  const [modalAction, setModalAction] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [themeColor, setThemeColor] = useState("blue");
  const [loadingIndex, setLoadingIndex] = useState(0);
  const [isProfileComplete, setIsProfileComplete] = useState(true);

  const [userPlan, setUserPlan] = useState('Basic');
  const [totalTokensUsed, setTotalTokensUsed] = useState(0);
  const [maxTokens, setMaxTokens] = useState(100000);
  const [planExpiry, setPlanExpiry] = useState(null);
  const [nextPlan, setNextPlan] = useState(null);
  const [nextPlanExpiry, setNextPlanExpiry] = useState(null);

  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [pendingGoogleUser, setPendingGoogleUser] = useState(null);

  const openLogoutModal = () => setShowLogoutModal(true);
  const closeLogoutModal = () => setShowLogoutModal(false);
  const confirmLogout = async () => {
    closeLogoutModal();
    await signOut(auth);
  };

  const ensureUserProfile = async (user, registrationData = {}) => {
    const userDocRef = doc(db, `users/${user.uid}`);
    const userDocSnap = await getDoc(userDocRef);

    let membershipPlan = registrationData.plan || 'Basic';
    let durationMonths = membershipPlan === 'Basic' ? 1 : (registrationData.durationMonths || 1);
    let maxTokensVal = calculateTotalTokens(membershipPlan, durationMonths);
    let planStartDate = new Date().toISOString();
    let planExpiry = new Date(Date.now() + durationMonths * 30 * 24 * 60 * 60 * 1000).toISOString();

    const paymentEntry = {
      id: registrationData.paymentId || `reg_${Date.now()}`,
      orderId: registrationData.orderId || null,
      plan: membershipPlan,
      durationMonths: durationMonths,
      amount: calculatePlanPrice(membershipPlan, durationMonths),
      timestamp: new Date().toISOString(),
      type: "new"
    };

    const profileData = {
      uid: user.uid,
      email: user.email || '',
      displayName: registrationData.name || user.displayName || null,
      name: registrationData.name?.trim() || null,
      phone: registrationData.phone?.trim() || null,
      city: registrationData.city?.trim() || null,
      totalTokensUsed: 0,
      challengesTokenCredits: 0,
      totalTokens: maxTokensVal,
      remainingTokens: maxTokensVal,
      remainingTokensLastUpdated: serverTimestamp(),
      provider: user.providerData[0]?.providerId || 'email',
      createdAt: serverTimestamp(),
      membershipPlan,
      maxTokens: maxTokensVal,
      planStartDate,
      planExpiry,
      nextPlan: null,
      nextPlanStartDate: null,
      nextPlanExpiry: null,
      isPaid: membershipPlan !== "Basic",
      paymentId: registrationData.paymentId || null,
      orderId: registrationData.orderId || null,
      paymentHistory: [paymentEntry]   // Store initial plan
    };

    if (!userDocSnap.exists()) {
      await setDoc(userDocRef, profileData);
      return profileData;
    } else {
      const existing = userDocSnap.data();
      const updates = {};

      if (registrationData.plan && registrationData.plan !== 'Basic') {
        updates.membershipPlan = registrationData.plan;
        updates.maxTokens = maxTokensVal;
        updates.planStartDate = planStartDate;
        updates.planExpiry = planExpiry;
        updates.totalTokens = maxTokensVal;
        updates.totalTokensUsed = 0;
        updates.remainingTokens = maxTokensVal;
        updates.remainingTokensLastUpdated = serverTimestamp();
        updates.isPaid = true;
        updates.paymentId = registrationData.paymentId || existing.paymentId;
        updates.orderId = registrationData.orderId || existing.orderId;

        // Add current plan to history
        updates.paymentHistory = arrayUnion({
          id: registrationData.paymentId || `reg_${Date.now()}`,
          orderId: registrationData.orderId || null,
          plan: registrationData.plan,
          durationMonths: durationMonths,
          amount: calculatePlanPrice(registrationData.plan, durationMonths),
          timestamp: new Date().toISOString(),
          type: "new"
        });
      }

      if (Object.keys(updates).length > 0) {
        await updateDoc(userDocRef, updates);
        return { ...existing, ...updates };
      }
      return existing;
    }
  };

  const purchasePlan = async (targetPlan, durationMonths = 1) => {
    if (!userId) {
      showCustomModal("Please login first");
      return;
    }
    if (nextPlan) {
      showCustomModal("You already have an upcoming plan scheduled.");
      return;
    }

    const amount = calculatePlanPrice(targetPlan, durationMonths);

    try {
      const orderRes = await fetch('/.netlify/functions/createRazorpayOrder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: targetPlan, durationMonths, amount })
      });

      const orderData = await orderRes.json();
      if (!orderData.success) throw new Error("Failed to create order");

      const options = {
        key: orderData.key,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "Health Mitrai",
        description: `${targetPlan} Plan - ${durationMonths} Month${durationMonths > 1 ? 's' : ''}`,
        order_id: orderData.orderId,
        handler: async (response) => {
          const verifyRes = await fetch('/.netlify/functions/verifyRazorpayPayment', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_signature: response.razorpay_signature
            })
          });

          const verifyData = await verifyRes.json();
          if (verifyData.success) {
            await activatePlanAfterPayment(targetPlan, durationMonths, response.razorpay_payment_id, response.razorpay_order_id);
          }
        },
        prefill: { name: "User", email: "user@healthmitrai.com", contact: "" },
        theme: { color: "#7c3aed" }
      };

      const rzp = new window.Razorpay(options);
      rzp.open();
    } catch (err) {
      console.error(err);
      showCustomModal("Payment failed. Please try again.");
    }
  };

  const activatePlanAfterPayment = async (targetPlan, durationMonths, paymentId, orderId) => {
    const userRef = doc(db, "users", userId);
    const now = new Date();
    const currentExpiryDate = planExpiry ? new Date(planExpiry) : now;

    const paymentEntry = {
      id: paymentId,
      orderId,
      plan: targetPlan,
      durationMonths,
      amount: calculatePlanPrice(targetPlan, durationMonths),
      timestamp: now.toISOString(),
      type: (userPlan === targetPlan) ? "renew" : "upgrade"
    };

    if (currentExpiryDate > now && userPlan !== "Basic") {
      // Upgrade / Renew with Next Plan
      const newStartDate = currentExpiryDate;
      const newExpiryDate = new Date(currentExpiryDate.getTime() + durationMonths * 30 * 24 * 60 * 60 * 1000);

      await updateDoc(userRef, {
        nextPlan: targetPlan,
        nextPlanStartDate: newStartDate.toISOString(),
        nextPlanExpiry: newExpiryDate.toISOString(),
        paymentHistory: arrayUnion(paymentEntry)   // Store next plan
      });

      setNextPlan(targetPlan);
      setNextPlanExpiry(newExpiryDate.toISOString());
      showCustomModal(`🎉 ${targetPlan} plan scheduled! It will activate after current plan expires.`);
    } else {
      // Immediate Activation
      const newStartDate = now;
      const newExpiryDate = new Date(now.getTime() + durationMonths * 30 * 24 * 60 * 60 * 1000);
      const newMaxTokens = calculateTotalTokens(targetPlan, durationMonths);
      await updateDoc(userRef, {
        membershipPlan: targetPlan,
        planStartDate: newStartDate.toISOString(),
        planExpiry: newExpiryDate.toISOString(),
        nextPlan: null,
        nextPlanStartDate: null,
        nextPlanExpiry: null,
        maxTokens: newMaxTokens,
        totalTokens: newMaxTokens,
        remainingTokens: newMaxTokens,
        totalTokensUsed: 0,
        isPaid: true,
        paymentId,
        orderId,
        paymentHistory: arrayUnion(paymentEntry)   // Store current plan
      });

      setUserPlan(targetPlan);
      setPlanExpiry(newExpiryDate.toISOString());
      setMaxTokens(newMaxTokens);
      setTotalTokensUsed(0);
      setNextPlan(null);
      setNextPlanExpiry(null);

      showCustomModal(`🎉 ${targetPlan} Plan activated for ${durationMonths} month${durationMonths > 1 ? 's' : ''}!`);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const userCredential = await signInWithPopup(auth, provider);
      const user = userCredential.user;
      setPendingGoogleUser(user);
      setIsProfileComplete(false);
    } catch (error) {
      console.error("Google login error:", error);
      showCustomModal("Google sign in failed. Please try again.");
    }
  };

  const checkUserExists = async (value, type) => {
    try {
      const usersRef = collection(db, "users");
      const q = query(usersRef, where(type, "==", value));
      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (error) {
      console.error("Error checking user existence:", error);
      return false;
    }
  };

  const handleLogin = async (email, password) => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    if (!user.emailVerified) {
      await signOut(auth);
      const error = new Error("Email not verified");
      error.code = 'auth/email-not-verified';
      throw error;
    }
  };

  const handleResendVerification = async (email, password) => {
    if (!email || !password) {
      showCustomModal("Email and password are required.");
      return;
    }
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(userCredential.user, { url: 'https://healthmitrai.netlify.app' });
      await signOut(auth);
      showCustomModal("Verification email sent successfully! Please check your inbox.");
    } catch (error) {
      let message = "Failed to send email.";
      if (error.code === 'auth/wrong-password') message = "Incorrect password.";
      else if (error.code === 'auth/user-not-found') message = "No account found with this email.";
      else if (error.code === 'auth/too-many-requests') message = "Too many requests. Please try again in a few minutes.";
      showCustomModal(`Error: ${message}`);
      throw error;
    }
  };

  const handleRegister = async (email, password, name, phone, city, plan, durationMonths = 1, paymentId, orderId) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;
      await updateProfile(user, { displayName: name });

      await ensureUserProfile(user, {
        name,
        phone,
        city,
        plan,
        durationMonths: plan === "Basic" ? 1 : durationMonths,
        paymentId,
        orderId
      });

      await sendEmailVerification(user, { url: "https://healthmitrai.netlify.app" });
      await signOut(auth);

      showCustomModal(`Registration successful! 🎉\n\nVerification email sent to ${email}.`, () => setCurrentPage("login"));
    } catch (error) {
      console.error(error);
      throw error;
    }
  };

  const updateUserTokens = async (additionalTokens) => {
    if (!userId) return;
    try {
      const userDocRef = doc(db, `users/${userId}`);
      const snap = await getDoc(userDocRef);
      const data = snap.data();

      const totalTokens =
        (data.maxTokens || 0) +
        (data.challengesTokenCredits || 0);

      const newUsed =
        (data.totalTokensUsed || 0) + additionalTokens;

      const remaining =
        Math.max(0, totalTokens - newUsed);

      await updateDoc(userDocRef, {
        totalTokensUsed: newUsed,
        remainingTokens: remaining,
        remainingTokensLastUpdated: serverTimestamp(),
      });
      setTotalTokensUsed(prev => prev + additionalTokens);
    } catch (error) {
      console.error('Error updating tokens:', error);
    }
  };

  const showCustomModal = (content, action = null) => {
    setModalContent(content);
    setModalAction(() => action);
    setShowModal(true);
  };

  const closeCustomModal = () => {
    setShowModal(false);
    setModalContent("");
    setModalAction(null);
  };

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        await user.reload();
        const urlParams = new URLSearchParams(window.location.search);
        const mode = urlParams.get('mode');
        const oobCode = urlParams.get('oobCode');

        if (mode === 'verifyEmail' && oobCode) {
          try {
            await applyActionCode(auth, oobCode);
            window.history.replaceState({}, document.title, "/");
            showCustomModal("Email verified successfully! 🎉\n\nYou can now log in.", () => setCurrentPage("login"));
          } catch (error) {
            showCustomModal("Verification failed. The link may be invalid or already used.");
          }
        }

        if (!user.emailVerified) {
          await signOut(auth);
          setIsAuthenticated(false);
          setUserId(null);
          setCurrentPage("login");
          setUserPlan("Basic");
          setTotalTokensUsed(0);
          setMaxTokens(100000);
          setLoading(false);
          return;
        }

        const profileData = await ensureUserProfile(user, { name: user.displayName || null });

        let effectivePlan = profileData.membershipPlan || 'Basic';
        let effectiveExpiry = profileData.planExpiry;
        let effectiveMaxTokens = profileData.maxTokens || 100000;

        if (profileData.nextPlan && profileData.planExpiry && new Date(profileData.planExpiry) <= new Date()) {
          effectivePlan = profileData.nextPlan;
          effectiveExpiry = profileData.nextPlanExpiry;
          effectiveMaxTokens = calculateTotalTokens(effectivePlan, 1);

          const userRef = doc(db, "users", user.uid);
          const newTotalTokens = effectiveMaxTokens + (profileData.challengesTokenCredits || 0);

          await updateDoc(userRef, {
            membershipPlan: effectivePlan,
            planExpiry: effectiveExpiry,
            maxTokens: effectiveMaxTokens,
            totalTokens: newTotalTokens,
            totalTokensUsed: 0,
            remainingTokens: newTotalTokens,
            remainingTokensLastUpdated: serverTimestamp(),
            nextPlan: null,
            nextPlanExpiry: null,
          });

          setMaxTokens(effectiveMaxTokens);
          setTotalTokensUsed(0);
        }

        setIsAuthenticated(true);
        setUserId(user.uid);
        setCurrentPage("dashboard");
        setUserPlan(effectivePlan);
        setTotalTokensUsed(profileData.totalTokensUsed || 0);
        setMaxTokens(effectiveMaxTokens);
        setPlanExpiry(effectiveExpiry);
        setNextPlan(profileData.nextPlan || null);
        setNextPlanExpiry(profileData.nextPlanExpiry || null);

        if (!profileData.phone || !profileData.city) {
          setIsProfileComplete(false);
        } else {
          setIsProfileComplete(true);
        }
      } else {
        setIsAuthenticated(false);
        setUserId(null);
        setCurrentPage("login");
        setUserPlan('Basic');
        setTotalTokensUsed(0);
        setMaxTokens(100000);
        setPlanExpiry(null);
        setNextPlan(null);
        setNextPlanExpiry(null);
        setIsProfileComplete(true);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const allNavLinks = [
    { page: "dashboard", label: "Dashboard", icon: <Home className="w-5 h-5" /> },
    { page: "food", label: "Food", icon: <Utensils className="w-5 h-5" /> },
    { page: "glucose", label: "Glucose", icon: <Droplet className="w-5 h-5" /> },
    { page: "exercise", label: "Exercise", icon: <Activity className="w-5 h-5" /> },
    { page: "imageAnalysis", label: "Analyze Food", icon: <Camera className="w-5 h-5" /> },
    { page: "imageAnalysisHistory", label: "Image Dashboard", icon: <Images className="w-5 h-5" /> },
    { page: "goals", label: "Goals", icon: <Target className="w-5 h-5" /> },
    { page: "chatbot", label: "AI Assistant", icon: <Bot className="w-5 h-5" /> },
    { page: "history", label: "History", icon: <History className="w-5 h-5" /> },
    { page: "medicationtracker", label: "Meds", icon: <Pill className="w-5 h-5" /> },
    { page: "mealplannerpage", label: "Meal Plan", icon: <Utensils className="w-5 h-5" /> },
    { page: "diabeticAnalysis", label: "Diabetic Analysis", icon: <Candy className="w-5 h-5" /> },
    { page: "Ai_Coach", label: "AI Coach", icon: <BrainCircuit className="w-5 h-5" /> },
    { page: "symptomTracker", label: "Symptoms", icon: <AlertTriangle className="w-5 h-5" /> },
    { page: "hydrationTracker", label: "Hydration", icon: <GlassWater className="w-5 h-5" /> },
    { page: "challengesPage", label: "Challenges", icon: <Trophy className="w-5 h-5" /> },
    { page: "Labeldecrypter", label: "LabelDecrypter", icon: <ScanText className="w-5 h-5" /> },
    { page: "profile", label: "Profile", icon: <User className="w-5 h-5" /> },
    { page: "contactFeedbackPage", label: "Contact & Feedback", icon: <MessageSquare className="w-5 h-5" /> },
  ];

  const navLinks = allNavLinks.filter(link => {
    if (userPlan === 'Basic') {
      const hiddenForBasic = ['chatbot', 'mealplannerpage','diabeticAnalysis', 'Ai_Coach', 'hydrationTracker', 'symptomTracker', 'challengesPage', 'Labeldecrypter'];
      return !hiddenForBasic.includes(link.page);
    }
    return true;
  });

  const authLinks = [
    { page: "login", label: "Login", icon: <LogIn className="w-5 h-5" /> },
    { page: "register", label: "Register", icon: <UserPlus className="w-5 h-5" /> },
  ];

  const renderPage = () => {
    if (!isAuthenticated) {
      return currentPage === "register" ? (
        <RegisterPage onNavigate={setCurrentPage} onRegister={handleRegister} onGoogleLogin={handleGoogleLogin} checkUserExists={checkUserExists} />
      ) : (
        <LoginPage onNavigate={setCurrentPage} onLogin={handleLogin} onGoogleLogin={handleGoogleLogin} onResendVerification={handleResendVerification} />
      );
    }

    switch (currentPage) {
      case "dashboard": return <Dashboard />;
      case "glucose": return <GlucoseTracker showCustomModal={showCustomModal} />;
      case "food": return <FoodTracker showCustomModal={showCustomModal} />;
      case "exercise": return <ExerciseTracker showCustomModal={showCustomModal} />;
      case "history": return <HistoryPage showCustomModal={showCustomModal} />;
      case "medicationtracker": return <MedicationTracker showCustomModal={showCustomModal} />;
      case "mealplannerpage": return <MealPlannerPage showCustomModal={showCustomModal} />;
      case "Ai_Coach": return <AI_Coach showCustomModal={showCustomModal} />;
      case "imageAnalysis": return <ImageAnalysis showCustomModal={showCustomModal} />;
      case "imageAnalysisHistory": return <ImageAnalysisHistory showCustomModal={showCustomModal} />;
      case "goals": return <GoalsPage showCustomModal={showCustomModal} />;
      case "symptomTracker": return <SymptomTracker showCustomModal={showCustomModal} />;
      case "hydrationTracker": return <HydrationTracker showCustomModal={showCustomModal} />;
      case "challengesPage": return <ChallengesPage showCustomModal={showCustomModal} />;
      case "diabeticAnalysis": return <DiabeticAnalysis showCustomModal={showCustomModal} />;
      case "Labeldecrypter": return <LabelDecrypter showCustomModal={showCustomModal} />;
      case "chatbot": return <NutriBotApp isAuthenticated={isAuthenticated} userId={userId} />;
      case "profile": return <ProfilePage showCustomModal={showCustomModal} />;
      case "contactFeedbackPage": return <ContactFeedbackPage showCustomModal={showCustomModal} isAuthenticated={isAuthenticated} userId={userId} />;
      default: return <Dashboard />;
    }
  };

  const hasExceededLimit = totalTokensUsed >= maxTokens;

  if (loading) {
    const currentItem = loadingItems[loadingIndex];
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 px-4">
        <div className="text-center space-y-8 max-w-md mx-auto">
          <motion.h1 className={`text-4xl font-bold tracking-wide ${getThemeTextClass(themeColor)}`} initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>Health Mitrai</motion.h1>
          <div className="relative h-28 w-full flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.div key={loadingIndex} className="flex flex-col items-center justify-center space-y-4" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.4, ease: "easeInOut" }}>
                {currentItem.icon}
                <p className="text-lg text-gray-600">{currentItem.text}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="text-sm text-gray-500 italic pt-4">Tip: A balanced diet is the key to wellness!</div>
        </div>
      </div>
    );
  }

  return (
    <AppContext.Provider value={{
      db, auth, userId, showCustomModal, isAuthenticated, themeColor, userPlan,
      updateUserTokens, totalTokensUsed, maxTokens, hasExceededLimit, planExpiry,
      purchasePlan, nextPlan, nextPlanExpiry
    }}>
      <style>{`
        :root {
          --theme-color-thumb: ${themeHexColors[themeColor].thumb};
          --theme-color-hover: ${themeHexColors[themeColor].hover};
        }
        .custom-scrollbar::-webkit-scrollbar { width: 10px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: #f1f5f9; border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background-color: var(--theme-color-thumb); border-radius: 10px; border: 2px solid #f1f5f9; transition: background-color 0.3s ease; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background-color: var(--theme-color-hover); }
      `}</style>

      <div className="min-h-screen flex flex-col font-inter bg-gradient-to-b from-gray-50 to-gray-100 text-gray-800">
        <div className={`fixed inset-0 z-50 flex transition-all duration-500 ${isDrawerOpen ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-full pointer-events-none"}`}>
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-gray-900 shadow-2xl border-r border-gray-200 dark:border-gray-700 rounded-r-3xl flex flex-col overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-white/30">
              <h2 className={`text-2xl font-bold mr-2 ${getThemeTextClass(themeColor)}`}>Menu</h2>
              <div className="flex items-center gap-3">
                {themeColors.map((theme) => (
                  <button key={theme.name} onClick={() => setThemeColor(theme.name)} className={`relative w-5 h-5 rounded-full ${theme.color} transition-transform duration-300 shadow-md hover:scale-110 ${themeColor === theme.name ? "ring-2 ring-white scale-110" : "opacity-80"}`}>
                    {themeColor === theme.name && <Check className="w-4 h-4 text-white absolute inset-0 m-auto" />}
                  </button>
                ))}
                <button onClick={() => setIsDrawerOpen(false)} className="p-2 hover:bg-gray-200/40 rounded-full transition">
                  <X className="w-6 h-6" />
                </button>
              </div>
            </div>
            <nav className="p-4 flex-1 overflow-y-auto custom-scrollbar">
              {(isAuthenticated ? navLinks : authLinks).map((link) => (
                <button key={link.page} onClick={() => { setCurrentPage(link.page); setIsDrawerOpen(false); }} className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${currentPage === link.page ? `${getThemeBgClass(themeColor)} ${getThemeTextClass(themeColor)} shadow-inner font-semibold` : "text-gray-600 hover:bg-gray-200/60 hover:shadow-sm"}`}>
                  {link.icon}
                  <span>{link.label}</span>
                </button>
              ))}
            </nav>
          </aside>
          <div className="flex-grow bg-black/40 backdrop-blur-sm" onClick={() => setIsDrawerOpen(false)} />
        </div>

        <header className={`sticky top-0 z-40 bg-gradient-to-r ${getThemeHeaderClass(themeColor)} text-white p-4 shadow-xl backdrop-blur-xl`}>
          <div className="container mx-auto flex justify-between items-center">
            <div className="flex items-center gap-4">
              <button onClick={() => setIsDrawerOpen(true)} className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition">
                <Menu className="w-6 h-6" />
              </button>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-wide">Health Mitrai</h1>
            </div>
            {isAuthenticated && (
              <button onClick={openLogoutModal} className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition" title="Logout">
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-grow container mx-auto sm:px-6 transition-all duration-300">
          {renderPage()}
        </main>

        {showModal && <CustomModal content={modalContent} onConfirm={modalAction} onCancel={closeCustomModal} />}
        <LogoutConfirmModal isOpen={showLogoutModal} onClose={closeLogoutModal} onConfirm={confirmLogout} />

        {isAuthenticated && !isProfileComplete && (
          <CompleteProfileModal
            user={auth.currentUser}
            db={db}
            onComplete={(newPlan, newTokens, newExpiry) => {
              setIsProfileComplete(true);
              setUserPlan(newPlan);
              setMaxTokens(newTokens);
              setPlanExpiry(newExpiry);
              setTotalTokensUsed(0);
            }}
          />
        )}
      </div>
    </AppContext.Provider>
  );
};

export default App;