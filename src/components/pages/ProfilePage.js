import React, { useState, useEffect, useContext, useCallback } from "react";
import {
  doc,
  updateDoc,
  setDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import AppContext from "../../contexts/AppContext";
import {
  User,
  Phone,
  MapPin,
  Mail,
  Award,
  Loader2,
  Palette,
  Shield,
  Trophy,
  CreditCard,
  Clock,
  Calendar,
  Hash,
} from "lucide-react";

const ProfilePage = ({ showCustomModal }) => {
  const {
    db,
    userId,
    isAuthenticated,
    userPlan,
    totalTokensUsed: contextTokensUsed,
    renewPlan,
    planExpiry,
  } = useContext(AppContext);

  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    createdAt: null,
  });

  const [isLoading, setIsLoading] = useState(true);
  const [themeColor, setThemeColor] = useState(
    localStorage.getItem("themeColor") || "#ffffff"
  );

  // Token States
  const [maxTokens, setMaxTokens] = useState(100000);
  const [challengesTokenCredits, setChallengesTokenCredits] = useState(0);
  const [totalTokensUsed, setTotalTokensUsed] = useState(0);
  const [totalTokens, setTotalTokens] = useState(100000);
  const [remainingTokens, setRemainingTokens] = useState(100000);

  const [nextPlan, setNextPlan] = useState(null);
  const [nextPlanExpiry, setNextPlanExpiry] = useState(null);

  const PLAN_MAX_TOKENS = {
    "Basic": 100000,
    "Premium": 250000,
    "Royal": 500000,
  };

  const isActive = planExpiry ? new Date(planExpiry) > new Date() : false;

  const syncTokenCalculations = useCallback(async () => {
    if (!db || !userId) return;

    const calculatedTotal = maxTokens + challengesTokenCredits;
    const calculatedRemaining = calculatedTotal - totalTokensUsed;

    try {
      const userDocRef = doc(db, `users/${userId}`);
      await updateDoc(userDocRef, {
        totalTokens: calculatedTotal,
        remainingTokens: calculatedRemaining,
        remainingTokensLastUpdated: serverTimestamp(),
      });
      setTotalTokens(calculatedTotal);
      setRemainingTokens(calculatedRemaining);
    } catch (error) {
      console.error("Error syncing token calculations:", error);
    }
  }, [db, userId, maxTokens, challengesTokenCredits, totalTokensUsed]);

  useEffect(() => {
    if (!db || !userId || !isAuthenticated) return;

    const userDocRef = doc(db, `users/${userId}`);

    const unsubscribe = onSnapshot(userDocRef, async (docSnap) => {
      try {
        let data = docSnap.data() || {};

        let baseMaxTokens = data.maxTokens ||
          PLAN_MAX_TOKENS[userPlan] ||
          100000;

        const fetchedChallengesCredits = data.challengesTokenCredits ?? 0;
        const fetchedTokensUsed = data.totalTokensUsed ?? contextTokensUsed ?? 0;

        setMaxTokens(baseMaxTokens);
        setChallengesTokenCredits(fetchedChallengesCredits);
        setTotalTokensUsed(fetchedTokensUsed);
        setNextPlan(data.nextPlan || null);
        setNextPlanExpiry(data.nextPlanExpiry || null);

        const calcTotalTokens = baseMaxTokens + fetchedChallengesCredits;
        const calcRemaining = calcTotalTokens - fetchedTokensUsed;

        setTotalTokens(calcTotalTokens);
        setRemainingTokens(calcRemaining);

        setUserData({
          name: data.name || data.displayName || "",
          email: data.email || "",
          phone: data.phone || "",
          city: data.city || "",
          createdAt: data.createdAt?.toDate?.() || null,
        });
      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
  }, [db, userId, isAuthenticated, contextTokensUsed, userPlan]);

  useEffect(() => {
    syncTokenCalculations();
  }, [syncTokenCalculations]);

  const handleThemeChange = (e) => {
    const color = e.target.value;
    setThemeColor(color);
    localStorage.setItem("themeColor", color);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-gray-100 px-4">
        <Loader2 className="animate-spin w-10 h-10 text-blue-600" />
      </div>
    );
  }

  const tokenPercentage = totalTokens > 0 ? (totalTokensUsed / totalTokens) * 100 : 0;

  return (
    <div className="min-h-screen py-6 px-4 sm:py-10 font-inter transition-all duration-500" 
         style={{ backgroundColor: themeColor }}>
      <div className="max-w-3xl mx-auto space-y-6 sm:space-y-10">

        {/* Header */}
        <div className="text-center space-y-3">
          <div className="mx-auto w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 shadow-lg flex items-center justify-center">
            <User className="w-10 h-10 sm:w-12 sm:h-12 text-white" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-800">Your Profile</h1>
          <p className="text-gray-500 text-sm sm:text-base">Manage your account & subscription</p>
        </div>

        {/* Current Plan */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4 mb-5">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold flex items-center gap-2">
                <Shield className="w-5 h-5 sm:w-6 sm:h-6 text-purple-600" />
                Current Plan: <span className="text-purple-600">{userPlan}</span>
              </h2>
              <p className="text-gray-600 mt-1 text-sm sm:text-base">
                {isActive
                  ? `Valid until ${new Date(planExpiry).toLocaleDateString()}`
                  : "Plan has expired"}
              </p>
            </div>
            <div className={`px-4 py-1 rounded-full text-sm font-medium self-start ${isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {isActive ? 'Active' : 'Expired'}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <button
              onClick={() => renewPlan('Premium')}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-4 px-6 rounded-xl font-semibold hover:from-purple-700 hover:to-indigo-700 transition flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              <CreditCard className="w-5 h-5" />
              Renew Premium - ₹1 (30 days)
            </button>
            <button
              onClick={() => renewPlan('Royal')}
              className="bg-gradient-to-r from-amber-600 to-orange-600 text-white py-4 px-6 rounded-xl font-semibold hover:from-amber-700 hover:to-orange-700 transition flex items-center justify-center gap-2 text-sm sm:text-base"
            >
              <CreditCard className="w-5 h-5" />
              Renew Royal - ₹2 (30 days)
            </button>
          </div>
        </div>

        {/* Upcoming Plan */}
        {nextPlan && (
          <div className="bg-white border border-amber-200 rounded-2xl shadow-md p-5 sm:p-6">
            <div className="flex items-center gap-3 text-amber-600 mb-3">
              <Clock className="w-5 h-5" />
              <h3 className="font-semibold text-lg">Upcoming Plan</h3>
            </div>
            <p className="text-base font-medium">{nextPlan} Plan will start after current plan expires</p>
            <p className="text-sm text-gray-500 mt-2">
              Valid from {new Date(planExpiry).toLocaleDateString()} to {new Date(nextPlanExpiry).toLocaleDateString()}
            </p>
          </div>
        )}

        {/* Personal Information */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-5 sm:p-6">
          <h2 className="text-2xl font-semibold flex items-center gap-2 text-gray-800 mb-6">
            <User className="w-5 h-5 text-blue-500" />
            Personal Information
          </h2>

          <div className="space-y-6 text-gray-700">
            {[
              { icon: User, label: "Name", value: userData.name || "Not set" },
              { icon: Mail, label: "Email", value: userData.email },
              { icon: Phone, label: "Phone", value: userData.phone || "Not set" },
              { icon: MapPin, label: "City", value: userData.city || "Not set" },
              { 
                icon: Calendar, 
                label: "Member Since", 
                value: userData.createdAt 
                  ? userData.createdAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) 
                  : "Not available" 
              },
              { icon: Hash, label: "User ID", value: userId, isMono: true },
            ].map((item, index) => (
              <div key={index} className="flex items-start gap-3">
                <item.icon className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-gray-400 uppercase tracking-wider">{item.label}</p>
                  <p className={`text-sm sm:text-base font-semibold break-words ${item.isMono ? 'font-mono text-gray-600' : ''}`}>
                    {item.value}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Challenge Credits */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 text-center space-y-4">
          <h2 className="text-2xl font-semibold flex items-center justify-center gap-2 text-gray-800">
            <Trophy className="w-5 h-5 text-amber-500" />
            Tokens Earned from Challenges
          </h2>
          <p className="text-5xl font-extrabold text-amber-600 tracking-tighter">
            {challengesTokenCredits.toLocaleString()}
          </p>
          <p className="text-sm text-gray-500 max-w-xs mx-auto">
            Bonus AI credits awarded for completing challenges
          </p>
        </div>

        {/* AI Usage Stats */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 text-center space-y-6">
          <h2 className="text-2xl font-semibold flex items-center justify-center gap-2 text-gray-800">
            <Award className="w-5 h-5 text-blue-500" />
            AI Usage Stats
          </h2>

          <div className="space-y-5">
            <div className="relative w-full h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600 transition-all duration-700"
                style={{ width: `${Math.min(tokenPercentage, 100)}%` }}
              />
            </div>

            <p className="text-4xl sm:text-5xl font-extrabold text-blue-600 tracking-tighter">
              {totalTokensUsed.toLocaleString()} / {totalTokens.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Total AI Credits Used</p>

            <div className="text-xl sm:text-2xl font-semibold text-green-600">
              Remaining : <span className="font-bold">{remainingTokens.toLocaleString()}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;