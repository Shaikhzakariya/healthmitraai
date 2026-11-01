// components/pages/ProfilePage.jsx
import React, { useState, useEffect, useContext, useCallback } from "react";
import {
  doc,
  onSnapshot,
} from "firebase/firestore";
import AppContext from "../../contexts/AppContext";
import {
  User,
  Trophy,
  Award,
  CreditCard,
  ArrowRight,
  AlertTriangle,
  Phone,
  Mail,
  MapPin,
  Calendar,
  CalendarCheck,
  Hash,
} from "lucide-react";

import { PLAN_CONFIG, DURATIONS, calculatePlanPrice, calculateTotalTokens } from "../../config/plans";

const ProfilePage = ({ showCustomModal }) => {
  const {
    db,
    userId,
    userPlan,
    planExpiry,
    nextPlan,
    nextPlanExpiry,
    purchasePlan,
  } = useContext(AppContext);

  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    createdAt: null,
  });

  const [maxTokens, setMaxTokens] = useState(100000);
  const [challengesTokenCredits, setChallengesTokenCredits] = useState(0);
  const [totalTokensUsed, setTotalTokensUsed] = useState(0);
  const [totalTokens, setTotalTokens] = useState(100000);
  const [remainingTokens, setRemainingTokens] = useState(100000);

  const [selectedPlan, setSelectedPlan] = useState("Premium");
  const [selectedDuration, setSelectedDuration] = useState(1);

  const hasTwoPlans = !!nextPlan;

  const syncTokenCalculations = useCallback((data) => {
  const baseMax = data.maxTokens || calculateTotalTokens(data.membershipPlan || 'Basic', 1);
  const challenges = data.challengesTokenCredits || 0;
  const used = data.totalTokensUsed || 0;

  const calculatedTotal = baseMax + challenges;
  const remaining = Math.max(0, calculatedTotal - used);

  setMaxTokens(baseMax);
  setChallengesTokenCredits(challenges);
  setTotalTokensUsed(used);
  setTotalTokens(calculatedTotal);
  setRemainingTokens(data.remainingTokens);
}, []);

  useEffect(() => {
    if (!userId || !db) return;

    const userRef = doc(db, "users", userId);
    const unsubscribe = onSnapshot(userRef, (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        setUserData({
          name: data.name || data.displayName || "User",
          email: data.email || "",
          phone: data.phone || "",
          city: data.city || "",
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : null,
        });
        syncTokenCalculations(data);
      }
    });

    return () => unsubscribe();
  }, [userId, db, syncTokenCalculations]);

  const isPlanActive = () => planExpiry && new Date(planExpiry) > new Date();

  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  };

  const tokenPercentage = totalTokens > 0 ? Math.min((totalTokensUsed / totalTokens) * 100, 100) : 0;

  const handlePurchase = async () => {
    if (!purchasePlan) {
      showCustomModal("Purchase function not available.");
      return;
    }
    await purchasePlan(selectedPlan, selectedDuration);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8 min-h-screen pb-24">
      {/* Header */}
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-bold text-gray-900">My Profile</h1>
        <p className="text-gray-500 mt-1 text-sm">Manage your subscription</p>
      </div>

      {/* Current Plan */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 mb-8">
        <div className="flex flex-col sm:flex-row justify-between items-start gap-4 mb-6">
          <div>
            <p className="text-sm text-gray-500">Current Plan</p>
            <p className="text-4xl font-bold text-purple-600">{userPlan}</p>
          </div>
          <div className={`px-5 py-2 rounded-full text-sm font-medium whitespace-nowrap ${isPlanActive() ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
            {isPlanActive() ? 'Active' : 'Expired'}
          </div>
        </div>

        {planExpiry && (
          <p className="text-base text-gray-600">
            Valid until: <span className="font-semibold">{formatDate(planExpiry)}</span>
          </p>
        )}

        {nextPlan && nextPlanExpiry && (
          <div className="mt-6 p-5 bg-amber-50 border border-amber-300 rounded-2xl">
            <div className="flex items-center gap-3 mb-3">
              <ArrowRight className="w-5 h-5 text-amber-600" />
              <p className="font-semibold text-amber-700">Upcoming: {nextPlan}</p>
            </div>
            <p className="text-sm text-amber-600">Starts on {formatDate(planExpiry)}</p>
            <p className="text-sm text-amber-600">Ends on {formatDate(nextPlanExpiry)}</p>
          </div>
        )}

        {hasTwoPlans && (
          <div className="mt-6 p-4 bg-red-50 border border-red-300 rounded-2xl text-sm flex gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>You already have two plans active. Wait for the current one to end.</div>
          </div>
        )}
      </div>

      {/* Plan Purchase - Mobile First */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 mb-8">
        <h3 className="text-1xl font-semibold mb-4 flex items-center gap-2">
          <CalendarCheck  className="w-6 h-6" />For Next Plan 
        </h3><hr/>
        <h3 className="text-1xl font-semibold mb-6 text-blue-800 mt-3 flex items-center gap-2">
          Will Start When Current Expires. 
        </h3>
        <h2 className="text-1xl font-semibold mb-6 text-purple-800 flex items-center gap-2">
          <CreditCard className="w-6 h-6" /> Upgrade / Renew
        </h2>

        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-600 mb-2">Duration</label>
          <select
            value={selectedDuration}
            onChange={(e) => setSelectedDuration(Number(e.target.value))}
            className="w-full p-3 text-md border border-gray-300 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            {DURATIONS.map((d) => (
              <option key={d.months} value={d.months}>
                {d.label} {d.discount > 0 && `(${d.discount * 100}% OFF)`}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-4">
          {Object.keys(PLAN_CONFIG).filter(p => p !== "Basic").map((planName) => {
            const price = calculatePlanPrice(planName, selectedDuration);
            return (
              <div
                key={planName}
                className={`p-3 border-2 rounded-3xl transition-all ${selectedPlan === planName ? 'border-purple-600 bg-purple-50' : 'border-gray-200'}`}
                onClick={() => setSelectedPlan(planName)}
              >
                <div className="flex justify-between items-center">
                  <h4 className="text-1xl font-bold">{planName}</h4>
                  <p className="text-1xl font-bold text-green-600">₹{price}</p>
                </div>

                <button
                  onClick={handlePurchase}
                  disabled={hasTwoPlans}
                  className={`mt-2 rounded-lg w-full py-2 rounded-1xl font-bold text-md ${
                    hasTwoPlans 
                      ? 'bg-gray-300 text-gray-500 cursor-not-allowed' 
                      : 'bg-purple-600 hover:bg-purple-700 text-white'
                  }`}
                >
                  {userPlan === planName ? "Renew" : "Upgrade to"} {planName}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Personal Info - Read Only */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 mb-8">
        <h2 className="text-xl font-semibold mb-6">Personal Information</h2>
        <div className="space-y-6 text-[15px]">
          <div className="flex gap-4">
            <User className="w-6 h-6 text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-gray-500 text-xs">NAME</p>
              <p className="font-medium">{userData.name}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <Mail className="w-6 h-6 text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-gray-500 text-xs">EMAIL</p>
              <p className="font-medium break-all">{userData.email}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <Phone className="w-6 h-6 text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-gray-500 text-xs">PHONE</p>
              <p className="font-medium">{userData.phone}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <MapPin className="w-6 h-6 text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-gray-500 text-xs">CITY</p>
              <p className="font-medium">{userData.city}</p>
            </div>
          </div>

          <div className="flex gap-4">
            <Calendar className="w-6 h-6 text-gray-400 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <p className="text-gray-500 text-xs">MEMBER SINCE</p>
              <p className="font-medium">
                {userData.createdAt ? userData.createdAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tokens Section */}
      <div className="space-y-6">
        <div className="bg-white border border-gray-200 rounded-3xl shadow p-5 text-center">
          <Trophy className="w-8 h-8 text-amber-500 mx-auto mb-4" />
          <p className="text-3xl font-extrabold text-amber-600 mb-1">{challengesTokenCredits.toLocaleString()}</p>
          <p className="text-gray-600">Challenge Tokens</p>
        </div>

        <div className="bg-white border border-gray-200 rounded-3xl shadow p-8 text-center">
          <Award className="w-8 h-8 text-blue-500 mx-auto mb-4" />
          <h3 className="text-xl font-semibold mb-6">AI Usage</h3>

       

          <p className="text-3xl font-bold text-blue-600 mb-1">
            {totalTokensUsed.toLocaleString()} / {totalTokens.toLocaleString()}
          </p>
          <p className="text-emerald-600 text-2xl font-semibold mt-2">
            Remaining: {remainingTokens.toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;