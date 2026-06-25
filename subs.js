no dont do basic as will charge for it in future, so like user register today for premium and then 30 days pass sow what give me complete code and implementation and also handle everything like before plan expires if user tries to register it will show already email and phone is registered and what if plan expires and then user try to register like handle everything.



1)createRazorpayOrder:

const Razorpay = require('razorpay');



const razorpay = new Razorpay({

    key_id: process.env.RAZORPAY_KEY_ID,

    key_secret: process.env.RAZORPAY_KEY_SECRET,

});



exports.handler = async (event) => {

    if (event.httpMethod !== 'POST') {

        return { statusCode: 405, body: 'Method Not Allowed' };

    }



    const { plan, amount } = JSON.parse(event.body);



    try {

        const options = {

            amount: amount * 100,           // paise

            currency: "INR",

            receipt: `receipt_${Date.now()}`,

            payment_capture: 1,

        };



        const order = await razorpay.orders.create(options);



        return {

            statusCode: 200,

            body: JSON.stringify({

                success: true,

                key: process.env.RAZORPAY_KEY_ID,

                orderId: order.id,

                amount: order.amount,

                currency: order.currency,

                plan

            })



        };

    } catch (error) {

        return {

            statusCode: 500,

            body: JSON.stringify({ success: false, error: error.message })

        };

    }

};



2)verifyRazorpayPayment:

const crypto = require("crypto");



exports.handler = async (event) => {

  if (event.httpMethod !== "POST") {

    return {

      statusCode: 405,

      body: "Method Not Allowed",

    };

  }



  try {

    const {

      razorpay_payment_id,

      razorpay_order_id,

      razorpay_signature,

    } = JSON.parse(event.body);



    const generatedSignature = crypto

      .createHmac(

        "sha256",

        process.env.RAZORPAY_KEY_SECRET

      )

      .update(

        `${razorpay_order_id}|${razorpay_payment_id}`

      )

      .digest("hex");



    const isValid =

      generatedSignature === razorpay_signature;



    return {

      statusCode: 200,

      body: JSON.stringify({

        success: isValid,

      }),

    };



  } catch (error) {

    return {

      statusCode: 500,

      body: JSON.stringify({

        success: false,

        error: error.message,

      }),

    };

  }

};



3)App.js:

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

  getDocs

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

  BarChart2,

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

  Clock

} from "lucide-react";

import { motion, AnimatePresence } from 'framer-motion';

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

import AI_Coach from "./components/pages/AI_CoachPage";

import ContactFeedbackPage from "./components/pages/ContactFeedbackPage";

import SymptomTracker from "./components/common/SmyptomTracker";

import HydrationTracker from "./components/common/HydrationTracker";

import ChallengesPage from "./components/pages/ChallengesPage";

import DiabeticAnalysis from "./components/pages/DiabeticAnalysis";

import LabelDecrypter from "./components/chat/features/LabelDecrypter";



// Theme presets (unchanged)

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



// --- PlanCard Component ---

const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (

  <div

    onClick={onClick}

    className={`relative w-full p-4 rounded-xl border-2 cursor-pointer transition-all duration-300 ${selected

      ? 'border-purple-500 bg-purple-50 shadow-md'

      : 'border-gray-300 bg-white hover:bg-gray-50'

      }`}

  >

    {selected && (

      <div className="absolute -top-2 -right-2 w-5 h-5 bg-purple-500 rounded-full flex items-center justify-center border-2 border-white">

        <Check className="w-3 h-3 text-white" />

      </div>

    )}



    <div className="flex items-center mb-2">

      {Icon && (

        <div className="bg-purple-100 p-1.5 rounded-full mr-2">

          <Icon className="w-4 h-4 text-purple-600" />

        </div>

      )}

      <h3 className="text-base font-bold text-gray-900">{title}</h3>

    </div>



    <p className="text-xs font-medium text-purple-600 mb-2">

      Max {tokens.toLocaleString()} Tokens

    </p>



    <ul className="text-[10px] text-gray-600 space-y-1">

      {features.map((f, i) => (

        <li key={i} className="flex items-start space-x-1">

          <Check className="w-3 h-3 text-green-600 flex-shrink-0" />

          <span>{f}</span>

        </li>

      ))}

    </ul>

  </div>

);



// === LOGOUT CONFIRM MODAL ===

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

          <button

            onClick={onClose}

            className="px-5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"

          >

            Cancel

          </button>

          <button

            onClick={onConfirm}

            className="px-6 py-2 bg-gradient-to-r from-orange-600 to-red-600 text-white font-bold rounded-lg hover:from-orange-700 hover:to-red-700 transition"

          >

            Logout

          </button>

        </div>

      </div>

    </div>

  );

};



// === UPDATED: Complete Profile Modal ===

const CompleteProfileModal = ({ user, db, onComplete }) => {

  const [phone, setPhone] = useState("");

  const [city, setCity] = useState("");

  const [plan, setPlan] = useState("Basic"); // Default, but user can change

  const [otp, setOtp] = useState("");

  const [isOtpSent, setIsOtpSent] = useState(false);

  const [verificationId, setVerificationId] = useState("");

  const [loading, setLoading] = useState(false);



  // OTP Timers

  const [otpExpiryTime, setOtpExpiryTime] = useState(0);

  const [resendCooldown, setResendCooldown] = useState(0);



  // Local state for inline feedback

  const [message, setMessage] = useState({ type: "", text: "" });



  // Timer Logic

  useEffect(() => {

    let timer;

    if (isOtpSent && otpExpiryTime > 0) {

      timer = setTimeout(() => setOtpExpiryTime(prev => prev - 1), 1000);

    } else if (otpExpiryTime === 0 && isOtpSent) {

      setMessage({ type: "error", text: "OTP expired. Please resend." });

    }

    return () => clearTimeout(timer);

  }, [otpExpiryTime, isOtpSent]);



  useEffect(() => {

    let timer;

    if (resendCooldown > 0) {

      timer = setTimeout(() => setResendCooldown(prev => prev - 1), 1000);

    }

    return () => clearTimeout(timer);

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

      console.error("OTP Error:", e);

      setMessage({ type: "error", text: "Network error. Please try again." });

    } finally {

      setLoading(false);

    }

  };



  const handleVerifyAndSave = async () => {

    setMessage({ type: "", text: "" });

    if (!otp) return setMessage({ type: "error", text: "Please enter the OTP." });

    if (!city) return setMessage({ type: "error", text: "Please enter your City." });

    if (otpExpiryTime === 0) return setMessage({ type: "error", text: "OTP expired. Please resend." });



    setLoading(true);

    try {

      const response = await fetch('/.netlify/functions/verifyWhatsappOtp', {

        method: 'POST',

        headers: { 'Content-Type': 'application/json' },

        body: JSON.stringify({ phone, otp, verificationId }),

      });

      const data = await response.json();



      if (response.ok && data.responseCode === 200 && data.data?.verificationStatus === 'VERIFICATION_COMPLETED') {



        // 1. Calculate new limits

        let maxTokens = 100000;

        if (plan === 'Premium') maxTokens = 250000;

        else if (plan === 'Royal') maxTokens = 500000;



        // 2. Save to Firestore

        const userRef = doc(db, "users", user.uid);

        await updateDoc(userRef, {

          phone: phone,

          city: city,

          membershipPlan: plan, // Overwrite the default 'Basic'

          maxTokens: maxTokens

        });



        // 3. Callback to update App.js State IMMEDIATELY

        onComplete(plan, maxTokens);

      } else {

        setMessage({ type: "error", text: "Invalid OTP." });

      }

    } catch (e) {

      setMessage({ type: "error", text: "Verification failed. Please try again." });

    } finally {

      setLoading(false);

    }

  };



  return (

    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[60] overflow-y-auto">

      <div className="bg-white p-6 rounded-2xl shadow-2xl w-full max-w-md animate-fadeIn my-auto">

        <div className="flex justify-center mb-4">

          <div className="bg-purple-100 p-3 rounded-full">

            <UserPlus className="w-8 h-8 text-purple-600" />

          </div>

        </div>

        <h2 className="text-2xl font-bold text-center text-gray-800 mb-2">Complete Profile</h2>

        <p className="text-center text-gray-500 mb-6 text-sm">Verify details to continue.</p>



        {message.text && (

          <div className={`mb-4 p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${message.type === 'error' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-green-50 text-green-700 border border-green-200'

            }`}>

            {message.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}

            {message.text}

          </div>

        )}



        <div className="space-y-4">

          {/* Plan Selection */}

          <div>

            <label className="block text-sm font-medium text-gray-700 mb-2">Select Plan</label>

            <div className="grid grid-cols-1 gap-2 max-h-48 overflow-y-auto pr-1">

              <PlanCard title="Basic" tokens={100000} features={["Core trackers", "Limited AI"]} selected={plan === 'Basic'} onClick={() => setPlan('Basic')} icon={User} />

              <PlanCard title="Premium" tokens={250000} features={["AI Assistant", "Meal Planner"]} selected={plan === 'Premium'} onClick={() => setPlan('Premium')} icon={Star} />

              <PlanCard title="Royal" tokens={500000} features={["Full Access", "Priority Support"]} selected={plan === 'Royal'} onClick={() => setPlan('Royal')} icon={Crown} />

            </div>

          </div>



          <div>

            <label className="block text-sm font-medium text-gray-700 mb-1">City</label>

            <input

              value={city}

              onChange={e => setCity(e.target.value)}

              placeholder="Enter your city"

              className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none transition-all"

            />

          </div>



          <div>

            <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>

            <div className="flex gap-2">

              <input

                value={phone}

                onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}

                placeholder="10-digit number"

                className="w-full p-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none transition-all"

                disabled={isOtpSent}

              />

              {!isOtpSent && (

                <button

                  type="button"

                  onClick={handleSendOtp}

                  disabled={loading || phone.length !== 10}

                  className="bg-purple-600 hover:bg-purple-700 text-white px-4 rounded-xl font-medium disabled:opacity-50 transition-colors whitespace-nowrap"

                >

                  {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : "Send OTP"}

                </button>

              )}

            </div>

          </div>



          {isOtpSent && (

            <div className="animate-fadeIn">

              <label className="block text-sm font-medium text-gray-700 mb-1 mt-2">Enter OTP</label>

              <input

                value={otp}

                onChange={e => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}

                placeholder="Enter 4-digit OTP"

                className="w-full p-3 rounded-xl border border-purple-300 focus:ring-2 focus:ring-purple-500 outline-none"

              />



              {/* Timer & Resend */}

              <div className="flex justify-between items-center mt-2 text-xs">

                <div className="flex items-center gap-1 text-gray-600">

                  <Clock className="w-3 h-3" />

                  <span>Expires in {otpExpiryTime}s</span>

                </div>

                <button

                  type="button"

                  onClick={handleSendOtp}

                  disabled={resendCooldown > 0 || loading}

                  className={`font-medium ${resendCooldown > 0 ? 'text-gray-400 cursor-not-allowed' : 'text-purple-600 hover:underline'}`}

                >

                  {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend OTP"}

                </button>

              </div>



              <button

                type="button"

                onClick={handleVerifyAndSave}

                disabled={loading || otpExpiryTime === 0}

                className="w-full mt-4 bg-green-600 hover:bg-green-700 text-white p-3 rounded-xl font-bold shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"

              >

                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <> <CheckCircle2 className="w-5 h-5" /> Verify & Save </>}

              </button>

            </div>

          )}

        </div>

      </div>

    </div>

  );

};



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



  // === NEW STATE: Profile Completion Check ===

  const [isProfileComplete, setIsProfileComplete] = useState(true);



  const [userPlan, setUserPlan] = useState('Basic');

  const [totalTokensUsed, setTotalTokensUsed] = useState(0);

  const [maxTokens, setMaxTokens] = useState(100000);



  const [showLogoutModal, setShowLogoutModal] = useState(false);



  const openLogoutModal = () => setShowLogoutModal(true);

  const closeLogoutModal = () => setShowLogoutModal(false);

  const confirmLogout = async () => {

    closeLogoutModal();

    await signOut(auth);

  };



  // Loading animation

  useEffect(() => {

    let interval;

    if (loading) {

      interval = setInterval(() => {

        setLoadingIndex(prevIndex => (prevIndex + 1) % loadingItems.length);

      }, 1800);

    }

    return () => clearInterval(interval);

  }, [loading]);



  // IMPROVED: Robust profile creation & update to prevent data loss

  const ensureUserProfile = async (user, registrationData = {}) => {

    const userDocRef = doc(db, `users/${user.uid}`);

    const userDocSnap = await getDoc(userDocRef);



    let profileData;

    let needsUpdate = false;

    const updates = {};



    if (!userDocSnap.exists()) {

      const membershipPlan = registrationData.plan || 'Basic';

      let maxTokens = 100000;

      if (membershipPlan === 'Premium') maxTokens = 250000;

      else if (membershipPlan === 'Royal') maxTokens = 500000;



      profileData = {

        uid: user.uid,

        email: user.email || '',

        displayName: registrationData.name || user.displayName || null,

        name: registrationData.name?.trim() || null,

        phone: registrationData.phone?.trim() || null,

        city: registrationData.city?.trim() || null,

        totalTokensUsed: 0,

        provider: user.providerData[0]?.providerId || 'email',

        createdAt: serverTimestamp(),

        membershipPlan: membershipPlan,

        maxTokens: maxTokens,

        isPaid: membershipPlan !== "Basic",

        paymentId:

          registrationData.paymentId || null,

        orderId:

          registrationData.orderId || null,

      };



      await setDoc(userDocRef, profileData);

      return profileData;

    } else {

      profileData = userDocSnap.data();



      // Fix missing fields (this is the key to preventing disappearance)

      if (!profileData.name && registrationData.name) {

        updates.name = registrationData.name.trim();

        updates.displayName = registrationData.name.trim();

        needsUpdate = true;

      }

      if (!profileData.phone && registrationData.phone) {

        updates.phone = registrationData.phone.trim();

        needsUpdate = true;

      }

      if (!profileData.city && registrationData.city) {

        updates.city = registrationData.city.trim();

        needsUpdate = true;

      }

      if (!profileData.membershipPlan && registrationData.plan) {

        updates.membershipPlan = registrationData.plan;

        needsUpdate = true;

      }



      if (needsUpdate) {

        await updateDoc(userDocRef, updates);

        profileData = { ...profileData, ...updates };

      }

    }



    return profileData;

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

      await sendEmailVerification(userCredential.user, {

        url: 'https://healthmitrai.netlify.app',

      });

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



  const handleRegister = async (

    email,

    password,

    name,

    phone,

    city,

    plan,

    paymentId,

    orderId,

    signature

  ) => {

    try {

      const userCredential = await createUserWithEmailAndPassword(

        auth,

        email,

        password

      );



      const user = userCredential.user;



      await updateProfile(user, {

        displayName: name,

      });



      await ensureUserProfile(user, {

        name,

        phone,

        city,

        plan,

        paymentId,

        orderId,

        signature,

        isPaid: !!paymentId,

      });



      await sendEmailVerification(user, {

        url: "https://healthmitrai.netlify.app",

      });



      // ADD THIS

      await signOut(auth);



      showCustomModal(

        `Registration successful! 🎉



Verification email sent to ${email}.



Please verify your email before logging in.`,

        () => setCurrentPage("login")

      );



    } catch (error) {

      console.error(error);

      throw error;

    }

  };



  const handleGoogleLogin = async (plan = 'Basic') => {

    const provider = new GoogleAuthProvider();

    const userCredential = await signInWithPopup(auth, provider);

    const user = userCredential.user;



    const profileData = await ensureUserProfile(user, { plan });



    setUserPlan(profileData.membershipPlan || 'Basic');

    setTotalTokensUsed(profileData.totalTokensUsed || 0);

    setMaxTokens(profileData.maxTokens || 100000);

  };



  const updateUserTokens = async (additionalTokens) => {

    if (!userId) return;

    try {

      const userDocRef = doc(db, `users/${userId}`);

      await updateDoc(userDocRef, {

        totalTokensUsed: increment(additionalTokens)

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



  // ==================== MAIN AUTH LISTENER ====================

  useEffect(() => {

    const unsubscribe = onAuthStateChanged(auth, async (user) => {

      if (user) {

        await user.reload();



        // Handle email verification link

        const urlParams = new URLSearchParams(window.location.search);

        const mode = urlParams.get('mode');

        const oobCode = urlParams.get('oobCode');



        if (mode === 'verifyEmail' && oobCode) {

          try {

            await applyActionCode(auth, oobCode);

            window.history.replaceState({}, document.title, "/");

            showCustomModal(

              "Email verified successfully! 🎉\n\nYou can now log in.",

              () => setCurrentPage("login")

            );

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



          showCustomModal(

            "Please verify your email before logging in."

          );



          setLoading(false);

          return;

        }



        // CRITICAL: Always ensure profile is complete (fixes missing data on login)

        const profileData = await ensureUserProfile(user, {

          // Pass any known data (from registration or elsewhere)

          name: user.displayName || null,

          // phone and city can only be from registration, so if missing, they stay null

        });



        // === Check for Incomplete Profile (e.g., Google Sign-In) ===

        if (!profileData.phone || !profileData.city) {

          setIsProfileComplete(false);

        } else {

          setIsProfileComplete(true);

        }



        setIsAuthenticated(true);

        setUserId(user.uid);

        setCurrentPage("dashboard");

        setUserPlan(profileData.membershipPlan || 'Basic');

        setTotalTokensUsed(profileData.totalTokensUsed || 0);

        setMaxTokens(profileData.maxTokens || 100000);

      } else {

        setIsAuthenticated(false);

        setUserId(null);

        setCurrentPage("login");

        setUserPlan('Basic');

        setTotalTokensUsed(0);

        setMaxTokens(100000);

        setIsProfileComplete(true); // Reset to avoid showing modal on login page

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

    { page: "Ai_Coach", label: "AI Coach", icon: <BrainCircuit className="w-5 h-5" /> },

    { page: "symptomTracker", label: "Symptoms", icon: <AlertTriangle className="w-5 h-5" /> },

    { page: "hydrationTracker", label: "Hydration", icon: <GlassWater className="w-5 h-5" /> },

    { page: "challengesPage", label: "Challenges", icon: <Trophy className="w-5 h-5" /> },

    { page: "diabeticAnalysis", label: "DiabeticAnalysis", icon: <Trophy className="w-5 h-5" /> },

    { page: "Labeldecrypter", label: "LabelDecrypter", icon: <ScanText className="w-5 h-5" /> },

    { page: "profile", label: "Profile", icon: <User className="w-5 h-5" /> },

    { page: "contactFeedbackPage", label: "Contact & Feedback", icon: <MessageSquare className="w-5 h-5" /> },

  ];



  const navLinks = allNavLinks.filter(link => {

    if (userPlan === 'Basic') {

      const hiddenForBasic = ['chatbot', 'mealplannerpage', 'Ai_Coach', 'hydrationTracker', 'symptomTracker', 'challengesPage', 'Labeldecrypter'];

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

        <RegisterPage

          onNavigate={setCurrentPage}

          onRegister={handleRegister}

          onGoogleLogin={(plan) => handleGoogleLogin(plan)}

          checkUserExists={checkUserExists}

        />

      ) : (

        <LoginPage

          onNavigate={setCurrentPage}

          onLogin={handleLogin}

          onGoogleLogin={() => handleGoogleLogin()}

          onResendVerification={handleResendVerification}

        />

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

      case "profile": return <ProfilePage showCustomModal={showCustomModal} isAuthenticated={isAuthenticated} userId={userId} />;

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

          <motion.h1

            className={`text-4xl font-bold tracking-wide ${getThemeTextClass(themeColor)}`}

            initial={{ opacity: 0, y: -20 }}

            animate={{ opacity: 1, y: 0 }}

            transition={{ duration: 0.6 }}

          >

            Health Mitra

          </motion.h1>

          <div className="relative h-28 w-full flex items-center justify-center">

            <AnimatePresence mode="wait">

              <motion.div

                key={loadingIndex}

                className="flex flex-col items-center justify-center space-y-4"

                initial={{ opacity: 0, scale: 0.8 }}

                animate={{ opacity: 1, scale: 1 }}

                exit={{ opacity: 0, scale: 0.8 }}

                transition={{ duration: 0.4, ease: "easeInOut" }}

              >

                {currentItem.icon}

                <p className="text-lg text-gray-600">{currentItem.text}</p>

              </motion.div>

            </AnimatePresence>

          </div>

          <div className="text-sm text-gray-500 italic pt-4">

            Tip: A balanced diet is the key to wellness!

          </div>

        </div>

      </div>

    );

  }



  return (

    <AppContext.Provider value={{

      db, auth, userId, showCustomModal, isAuthenticated, themeColor, userPlan,

      updateUserTokens, totalTokensUsed, maxTokens, hasExceededLimit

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

        {/* Side Drawer */}

        <div className={`fixed inset-0 z-50 flex transition-all duration-500 ${isDrawerOpen ? "opacity-100 translate-x-0" : "opacity-0 -translate-x-full pointer-events-none"}`}>

          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-gray-900 shadow-2xl border-r border-gray-200 dark:border-gray-700 rounded-r-3xl flex flex-col overflow-hidden">

            <div className="flex items-center justify-between p-4 border-b border-white/30">

              <h2 className={`text-2xl font-bold mr-2 ${getThemeTextClass(themeColor)}`}>Menu</h2>

              <div className="flex items-center gap-3">

                {themeColors.map((theme) => (

                  <button

                    key={theme.name}

                    onClick={() => setThemeColor(theme.name)}

                    className={`relative w-5 h-5 rounded-full ${theme.color} transition-transform duration-300 shadow-md hover:scale-110 ${themeColor === theme.name ? "ring-2 ring-white scale-110" : "opacity-80"}`}

                  >

                    {themeColor === theme.name && (

                      <Check className="w-4 h-4 text-white absolute inset-0 m-auto" />

                    )}

                  </button>

                ))}

                <button onClick={() => setIsDrawerOpen(false)} className="p-2 hover:bg-gray-200/40 rounded-full transition">

                  <X className="w-6 h-6" />

                </button>

              </div>

            </div>



            <nav className="p-4 flex-1 overflow-y-auto custom-scrollbar">

              {(isAuthenticated ? navLinks : authLinks).map((link) => (

                <button

                  key={link.page}

                  onClick={() => {

                    setCurrentPage(link.page);

                    setIsDrawerOpen(false);

                  }}

                  className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${currentPage === link.page

                    ? `${getThemeBgClass(themeColor)} ${getThemeTextClass(themeColor)} shadow-inner font-semibold`

                    : "text-gray-600 hover:bg-gray-200/60 hover:shadow-sm"

                    }`}

                >

                  {link.icon}

                  <span>{link.label}</span>

                </button>

              ))}

            </nav>

          </aside>

          <div className="flex-grow bg-black/40 backdrop-blur-sm" onClick={() => setIsDrawerOpen(false)} />

        </div>



        {/* Header */}

        <header className={`sticky top-0 z-40 bg-gradient-to-r ${getThemeHeaderClass(themeColor)} text-white p-4 shadow-xl backdrop-blur-xl`}>

          <div className="container mx-auto flex justify-between items-center">

            <div className="flex items-center gap-4">

              <button onClick={() => setIsDrawerOpen(true)} className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition">

                <Menu className="w-6 h-6" />

              </button>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-wide">Health Mitra</h1>

            </div>



            {isAuthenticated && (

              <button

                onClick={openLogoutModal}

                className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition"

                title="Logout"

              >

                <LogOut className="w-5 h-5" />

              </button>

            )}

          </div>

        </header>



        <main className="flex-grow container mx-auto sm:px-6 transition-all duration-300">

          {renderPage()}

        </main>



        {showModal && (

          <CustomModal content={modalContent} onConfirm={modalAction} onCancel={closeCustomModal} />

        )}



        <LogoutConfirmModal

          isOpen={showLogoutModal}

          onClose={closeLogoutModal}

          onConfirm={confirmLogout}

        />



        {/* Show Modal if profile is incomplete (e.g. Google Login missing Phone/City) */}

        {isAuthenticated && !isProfileComplete && (

          <CompleteProfileModal

            user={auth.currentUser}

            db={db}

            onComplete={(newPlan, newTokens) => {

              setIsProfileComplete(true);

              // CRITICAL FIX: Update state IMMEDIATELY so UI reflects the change

              setUserPlan(newPlan);

              setMaxTokens(newTokens);

            }}

          />

        )}

      </div>

    </AppContext.Provider>

  );

};



export default App;



4)LoginPage:

import React, { useState } from 'react';

import { LogIn, AlertCircle, Loader2, Mail } from 'lucide-react';

import { sendPasswordResetEmail } from "firebase/auth";

import { auth } from "../../firebase/config"; // Adjust path if needed



const LoginPage = ({ onNavigate, onLogin, onGoogleLogin, onResendVerification }) => {

  const [email, setEmail] = useState('');

  const [password, setPassword] = useState('');

  const [error, setError] = useState('');

  const [emailNeedsVerification, setEmailNeedsVerification] = useState(false);

  const [verificationEmail, setVerificationEmail] = useState('');

  

  // Forgot Password Modal

  const [showForgotModal, setShowForgotModal] = useState(false);

  const [resetEmail, setResetEmail] = useState('');

  const [resetLoading, setResetLoading] = useState(false);

  const [resetSuccess, setResetSuccess] = useState(false);

  const [resetCooldown, setResetCooldown] = useState(0);



  // Resend verification states

  const [resending, setResending] = useState(false);

  const [resendCooldown, setResendCooldown] = useState(0);



  const handleSubmit = async (e) => {

    e.preventDefault();

    setError('');

    setEmailNeedsVerification(false);

    setVerificationEmail('');



    try {

      await onLogin(email, password);

    } catch (err) {

      if (err.code === 'auth/email-not-verified') {

        setEmailNeedsVerification(true);

        setVerificationEmail(email);

      } else {

        setError(err.message || 'Login failed. Please try again.');

      }

    }

  };



  const handleResend = async () => {

    if (resendCooldown > 0) {

      setError(`Please wait ${resendCooldown}s before resending.`);

      return;

    }



    setError('');

    setResending(true);



    try {

      await onResendVerification(verificationEmail, password);

      let cooldown = 60;

      setResendCooldown(cooldown);

      const interval = setInterval(() => {

        cooldown -= 1;

        setResendCooldown(cooldown);

        if (cooldown <= 0) clearInterval(interval);

      }, 1000);

    } catch (err) {

      setResendCooldown(30);

    } finally {

      setResending(false);

    }

  };



  const handleForgotPassword = async () => {

    if (!resetEmail.trim()) {

      setError('Please enter your email address.');

      return;

    }



    if (resetCooldown > 0) {

      setError(`Please wait ${resetCooldown}s before trying again.`);

      return;

    }



    setResetLoading(true);

    setError('');



    try {

      await sendPasswordResetEmail(auth, resetEmail.trim());

      setResetSuccess(true);



      // Start 60-second cooldown

      let cooldown = 60;

      setResetCooldown(cooldown);

      const interval = setInterval(() => {

        cooldown -= 1;

        setResetCooldown(cooldown);

        if (cooldown <= 0) clearInterval(interval);

      }, 1000);

    } catch (err) {

      let message = 'Failed to send reset email.';

      if (err.code === 'auth/user-not-found') {

        message = 'No account found with this email.';

      } else if (err.code === 'auth/invalid-email') {

        message = 'Invalid email address.';

      } else if (err.code === 'auth/too-many-requests') {

        message = 'Too many requests. Try again later.';

      }

      setError(message);

      setResetCooldown(30);

    } finally {

      setResetLoading(false);

    }

  };



  return (

    <div className="p-8 text-center min-h-[500px] flex flex-col justify-center items-center">

      <LogIn className="w-20 h-20 text-purple-400 mb-6" />

      <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 tracking-wide mb-4">

        Login

      </h2>

      <p className="text-gray-300 mb-6">Welcome back! Sign in to access your data.</p>



      {/* General Error */}

      {error && !emailNeedsVerification && !showForgotModal && (

        <div className="bg-red-800 bg-opacity-50 text-red-200 p-3 rounded-lg mb-4 flex items-center gap-2 max-w-sm">

          <AlertCircle className="w-5 h-5 flex-shrink-0" />

          <span>{error}</span>

        </div>

      )}



      {/* Verification Required */}

      {emailNeedsVerification && (

        <div className="bg-yellow-900 bg-opacity-70 border border-yellow-600 text-yellow-100 p-5 rounded-xl mb-6 max-w-md">

          <div className="flex items-center gap-3 mb-3">

            <AlertCircle className="w-8 h-8 flex-shrink-0" />

            <p className="font-bold text-lg">Verification Required</p>

          </div>

          <p className="text-sm mb-4">

            Pls verify your email by clicking on the link sent to <strong>{verificationEmail}</strong>.

            <br />Check inbox & spam.

          </p>

          <button

            onClick={handleResend}

            disabled={resending || resendCooldown > 0}

            className="w-full bg-yellow-600 hover:bg-yellow-700 disabled:opacity-60 text-white font-bold py-3 rounded-lg transition flex items-center justify-center gap-2"

          >

            {resending ? (

              <>

                <Loader2 className="animate-spin w-5 h-5" />

                Sending...

              </>

            ) : resendCooldown > 0 ? (

              <>Resend in {resendCooldown}s</>

            ) : (

              "Resend Verification Email"

            )}

          </button>

        </div>

      )}



      {/* Login Form */}

      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">

        <input

          type="email"

          value={email}

          onChange={(e) => setEmail(e.target.value)}

          placeholder="Email"

          className="w-full p-3 rounded-xl bg-gray-700 border border-purple-600/50 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"

          required

          disabled={emailNeedsVerification}

        />

        <input

          type="password"

          value={password}

          onChange={(e) => setPassword(e.target.value)}

          placeholder="Password"

          className="w-full p-3 rounded-xl bg-gray-700 border border-purple-600/50 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"

          required

          disabled={emailNeedsVerification}

        />

        <button

          type="submit"

          disabled={emailNeedsVerification}

          className="w-full bg-gradient-to-r from-purple-600 to-pink-500 text-white p-3 rounded-xl shadow-lg hover:from-purple-700 hover:to-pink-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold disabled:opacity-50"

        >

          Sign In

        </button>

      </form>



      <div className="mt-4 text-sm text-gray-400">

        <button onClick={() => setShowForgotModal(true)} className="text-red-400 hover:text-red-300 underline">

          Forgot Password?

        </button>

        <br /><br />

        Don't have an account?{' '}

        <button onClick={() => onNavigate('register')} className="text-purple-400 hover:text-purple-300">

          Register

        </button>

      </div>



      {/* Google Sign In */}

      <div className="flex items-center my-6 w-full max-w-sm">

        <div className="flex-grow border-t border-gray-600"></div>

        <span className="flex-shrink mx-4 text-gray-400">OR</span>

        <div className="flex-grow border-t border-gray-600"></div>

      </div>



      <button

        onClick={onGoogleLogin}

        className="w-full max-w-sm flex items-center justify-center p-3 rounded-xl bg-gray-700 text-white shadow-lg hover:bg-gray-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold"

      >

        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google logo" className="w-5 h-5 mr-3" />

        Sign in with Google

      </button>



      {/* Forgot Password Modal */}

      {showForgotModal && (

        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">

          <div className="bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-8">

            <div className="flex items-center gap-3 mb-6">

              <Mail className="w-10 h-10 text-yellow-500" />

              <h3 className="text-2xl font-bold text-white">Reset Password</h3>

            </div>



            {resetSuccess ? (

              <div className="text-center py-6">

                <div className="text-green-400 text-6xl mb-4">✓</div>

                <p className="text-white text-lg mb-2">Check your email!</p>

                <p className="text-gray-300 text-sm">

                  A password reset link has been sent to <strong>{resetEmail}</strong>.

                  <br />Follow the instructions to reset your password.

                </p>

                <button

                  onClick={() => {

                    setShowForgotModal(false);

                    setResetSuccess(false);

                    setResetEmail('');

                  }}

                  className="mt-8 w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-lg"

                >

                  Back to Login

                </button>

              </div>

            ) : (

              <>

                <p className="text-gray-300 mb-6">

                  Enter your email and we'll send you a link to reset your password.

                </p>



                <input

                  type="email"

                  value={resetEmail}

                  onChange={(e) => setResetEmail(e.target.value)}

                  placeholder="Your email"

                  className="w-full p-3 rounded-xl bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 mb-4"

                  autoFocus

                />



                {error && (

                  <div className="bg-red-900 bg-opacity-50 text-red-200 p-3 rounded-lg mb-4 text-sm">

                    {error}

                  </div>

                )}



                <div className="flex gap-3">

                  <button

                    onClick={() => {

                      setShowForgotModal(false);

                      setError('');

                      setResetEmail('');

                      setResetSuccess(false);

                    }}

                    className="flex-1 py-3 border border-gray-600 rounded-lg text-gray-300 hover:bg-gray-700 transition"

                  >

                    Cancel

                  </button>

                  <button

                    onClick={handleForgotPassword}

                    disabled={resetLoading || resetCooldown > 0}

                    className="flex-1 bg-yellow-600 hover:bg-yellow-700 disabled:opacity-60 text-white font-bold py-3 rounded-lg transition flex items-center justify-center gap-2"

                  >

                    {resetLoading ? (

                      <>

                        <Loader2 className="animate-spin w-5 h-5" />

                        Sending...

                      </>

                    ) : resetCooldown > 0 ? (

                      `Wait ${resetCooldown}s`

                    ) : (

                      "Send Reset Link"

                    )}

                  </button>

                </div>

              </>

            )}

          </div>

        </div>

      )}

    </div>

  );

};



export default LoginPage;



5)RegisterPage:

import React, { useState, useEffect } from 'react';

import {

  UserPlus, Check, User, Star, Crown,

  Loader2, CheckCircle2, AlertCircle, X, Clock

} from 'lucide-react';



// --- PlanCard Component ---

const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (

  <div

    onClick={onClick}

    className={`relative w-full p-5 rounded-xl border-2 cursor-pointer transition-all duration-300 ${selected

      ? 'border-purple-500 bg-purple-50 shadow-md'

      : 'border-gray-300 bg-white hover:bg-gray-50'

      }`}

  >

    {selected && (

      <div className="absolute -top-3 -right-3 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center border-2 border-white">

        <Check className="w-4 h-4 text-white" />

      </div>

    )}



    <div className="flex items-center mb-3">

      {Icon && (

        <div className="bg-purple-100 p-2 rounded-full mr-3">

          <Icon className="w-5 h-5 text-purple-600" />

        </div>

      )}

      <h3 className="text-lg font-bold text-gray-900">{title}</h3>

    </div>



    <p className="text-sm font-medium text-purple-600 mb-3">

      Max {tokens.toLocaleString()} AI Tokens

    </p>



    <ul className="text-xs text-gray-600 space-y-2">

      {features.map((f, i) => (

        <li key={i} className="flex items-start space-x-2">

          <Check className="w-3 h-3 text-green-600 flex-shrink-0 mt-0.5" />

          <span>{f}</span>

        </li>

      ))}

    </ul>

  </div>

);



const RegisterPage = ({ onNavigate, onRegister, onGoogleLogin }) => {

  // --- Form States ---

  const [name, setName] = useState('');

  const [phone, setPhone] = useState('');

  const [city, setCity] = useState('');

  const [email, setEmail] = useState('');

  const [password, setPassword] = useState('');

  const [confirmPassword, setConfirmPassword] = useState('');

  const [plan, setPlan] = useState('Basic');



  // --- Verification States ---

  const [otp, setOtp] = useState('');

  const [isOtpSent, setIsOtpSent] = useState(false);

  const [isVerified, setIsVerified] = useState(false);

  const [verificationId, setVerificationId] = useState('');



  // --- Timer & Resend States ---

  const [otpExpiryTime, setOtpExpiryTime] = useState(0); // seconds left until OTP expires

  const [resendCooldown, setResendCooldown] = useState(0); // seconds until user can resend

  const [lastSentTime, setLastSentTime] = useState(0);



  // --- UI States ---

  const [error, setError] = useState('');

  const [loading, setLoading] = useState(false);

  const [otpLoading, setOtpLoading] = useState(false);



  // OTP Timer (60 seconds)

  useEffect(() => {

    if (isOtpSent && otpExpiryTime > 0) {

      const timer = setTimeout(() => setOtpExpiryTime(otpExpiryTime - 1), 1000);

      return () => clearTimeout(timer);

    } else if (otpExpiryTime === 0 && isOtpSent) {

      // OTP expired

      setError('OTP has expired. Please request a new one.');

      setIsOtpSent(false);

      setOtp('');

      // Start 30-second resend cooldown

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



  // --- Reset phone verification ---

  const handleResetPhone = () => {

    setIsVerified(false);

    setIsOtpSent(false);

    setOtp('');

    setVerificationId('');

    setOtpExpiryTime(0);

    setResendCooldown(0);

    setError('');

  };



  // --- Send OTP ---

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

        setOtpExpiryTime(60); // 60 seconds validity

        setLastSentTime(Date.now());

        setError('');

        setOtp(''); // Clear previous OTP

      } else {

        setError(data.error || 'Failed to send OTP. Please try again.');

        setResendCooldown(15); // Short cooldown on failure

      }

    } catch (err) {

      console.error("OTP Send Error:", err);

      setError('Network error. Please try again.');

      setResendCooldown(15);

    } finally {

      setOtpLoading(false);

    }

  };



  // --- Verify OTP ---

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

        setError(msg.includes('expired') ? 'OTP has expired. Please request a new one.' : msg);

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

      const planPricing = {

        Basic: { price: 0, tokens: 100000 },

        Premium: { price: 1, tokens: 250000 }, // Test

        Royal: { price: 2, tokens: 500000 }    // Test

      };



      const selectedPlan = planPricing[plan];



      // Paid Plan

      if (selectedPlan.price > 0) {



        const orderRes = await fetch(

          '/.netlify/functions/createRazorpayOrder',

          {

            method: 'POST',

            headers: {

              'Content-Type': 'application/json'

            },

            body: JSON.stringify({

              plan,

              amount: selectedPlan.price

            })

          }

        );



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

          name: "Health Mitra",

          description: `${plan} Plan Subscription`,

          order_id: orderData.orderId,



          handler: async function (response) {



            try {



              const verifyRes = await fetch(

                "/.netlify/functions/verifyRazorpayPayment",

                {

                  method: "POST",

                  headers: {

                    "Content-Type": "application/json"

                  },

                  body: JSON.stringify({

                    razorpay_payment_id:

                      response.razorpay_payment_id,



                    razorpay_order_id:

                      response.razorpay_order_id,



                    razorpay_signature:

                      response.razorpay_signature

                  })

                }

              );



              const verifyData = await verifyRes.json();



              if (!verifyData.success) {

                setError("Payment verification failed.");

                setLoading(false);

                return;

              }



              await completeRegistration(

                response.razorpay_payment_id,

                response.razorpay_order_id,

                response.razorpay_signature

              );



              setLoading(false);



            } catch (err) {



              console.error(err);



              setError("Unable to verify payment.");

              setLoading(false);

            }

          },



          modal: {

            ondismiss: function () {

              setLoading(false);

            }

          },



          prefill: {

            name,

            email,

            contact: phone

          },



          theme: {

            color: "#7c3aed"

          }

        };



        const rzp = new window.Razorpay(options);



        rzp.on("payment.failed", function (response) {



          setError(

            response.error.description ||

            "Payment failed."

          );



          setLoading(false);

        });



        rzp.open();



        return;

      }



      // Basic Plan

      await completeRegistration();



      setLoading(false);



    } catch (err) {



      console.error(err);



      setError(

        err.message || "Registration failed."

      );



      setLoading(false);

    }

  };



  // New function to finish registration

  const completeRegistration = async (paymentId = null, orderId = null, signature = null) => {

    await onRegister(

      email.trim(),

      password,

      name.trim(),

      phone.trim(),

      city.trim(),

      plan,

      paymentId,     // pass these for verification

      orderId,

      signature

    );

  };



  const showLoginLink = error && (

    error.toLowerCase().includes('exists') ||

    error.toLowerCase().includes('registered') ||

    error.toLowerCase().includes('already')

  );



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

            <div className="bg-red-100/80 border border-red-300 text-red-700 p-3 rounded-lg mb-6 text-sm flex items-center justify-between">

              <div className="flex items-center gap-2">

                <AlertCircle className="w-4 h-4 flex-shrink-0" />

                <span>{error}</span>

              </div>

              {showLoginLink && (

                <button onClick={() => onNavigate('login')} className="text-xs font-bold underline hover:text-red-900">

                  Login now →

                </button>

              )}

            </div>

          )}



          <form onSubmit={handleSubmit} className="space-y-6">



            <div className="space-y-4">

              <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Full Name" className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" required />



              <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email Address" className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" required />



              {/* PHONE VERIFICATION SECTION */}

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



                    {/* Timer & Resend Info */}

                    <div className="flex items-center justify-between text-sm">

                      <div className="flex items-center gap-2 text-gray-600">

                        <Clock className="w-4 h-4" />

                        <span>OTP expires in <strong>{otpExpiryTime}s</strong></span>

                      </div>

                      {resendCooldown > 0 && (

                        <span className="text-orange-600 font-medium">

                          Resend in {resendCooldown}s

                        </span>

                      )}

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



              <input type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" required />

            </div>



            <div className="space-y-3 pt-2">

              <label className="block text-sm font-medium text-gray-700 text-left mb-2">Choose your plan:</label>

              <PlanCard title="Basic" tokens={100000} features={["Core trackers", "Limited AI features"]} selected={plan === 'Basic'} onClick={() => setPlan('Basic')} icon={User} />

              <PlanCard title="Premium" tokens={250000} features={["All Basic + AI Assistant", "Meal Planner", "Reminders"]} selected={plan === 'Premium'} onClick={() => setPlan('Premium')} icon={Star} />

              <PlanCard title="Royal" tokens={500000} features={["Full AI access", "All future tools"]} selected={plan === 'Royal'} onClick={() => setPlan('Royal')} icon={Crown} />

            </div>



            <div className="space-y-4">

              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Create Password" className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" required />

              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} placeholder="Confirm Password" className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500" required />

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



              <button type="button" onClick={() => onGoogleLogin(plan)} className="w-full flex items-center justify-center p-3 rounded-xl bg-white text-gray-700 border border-gray-300 shadow-sm hover:bg-gray-50 font-bold">

                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 mr-3" />

                Sign up with Google

              </button>

            </div>

          </form>



          <p className="text-sm text-center text-gray-500 mt-8">

            Already have an account?{' '}

            <button type="button" onClick={() => onNavigate('login')} className="font-medium text-purple-600 hover:text-purple-500 underline">

              Sign in here

            </button>

          </p>

        </div>

      </div>

    </div>

  );

};



export default RegisterPage;