import React, { useState, useEffect, useContext, useCallback } from "react";
import {
  doc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
} from "firebase/firestore";
import AppContext from "../../contexts/AppContext";
import {
  User,
  Edit,
  Save,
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
  AlertTriangle,
  Calendar,
  Hash,
  ArrowRight,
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
    nextPlan,
    nextPlanExpiry,
  } = useContext(AppContext);

  const [userData, setUserData] = useState({
    name: "",
    email: "",
    phone: "",
    city: "",
    createdAt: null,
    uid: "",
  });

  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [tempData, setTempData] = useState({});
  const [themeColor, setThemeColor] = useState(
    localStorage.getItem("themeColor") || "#ffffff"
  );

  const [maxTokens, setMaxTokens] = useState(100000);
  const [challengesTokenCredits, setChallengesTokenCredits] = useState(0);
  const [totalTokensUsed, setTotalTokensUsed] = useState(0);
  const [totalTokens, setTotalTokens] = useState(100000);
  const [remainingTokens, setRemainingTokens] = useState(100000);

  const PLAN_MAX_TOKENS = {
    Basic: 100000,
    Premium: 250000,
    Royal: 500000,
  };

  // Check if user already has 2 plans (Current + Upcoming)
  const hasTwoPlans = !!nextPlan;

  const syncTokenCalculations = useCallback((data) => {
    const baseMax = data.maxTokens || PLAN_MAX_TOKENS[data.membershipPlan] || 100000;
    const challenges = data.challengesTokenCredits || 0;
    const used = data.totalTokensUsed || 0;

    const calculatedTotal = baseMax + challenges;
    const remaining = Math.max(0, calculatedTotal - used);

    setMaxTokens(baseMax);
    setChallengesTokenCredits(challenges);
    setTotalTokensUsed(used);
    setTotalTokens(calculatedTotal);
    setRemainingTokens(remaining);
  }, []);

  useEffect(() => {
    if (!userId || !db) {
      setIsLoading(false);
      return;
    }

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
          uid: data.uid || userId,
        });

        syncTokenCalculations(data);
      }
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, [userId, db, syncTokenCalculations]);

  const isPlanActive = () => {
    if (!planExpiry) return false;
    try {
      return new Date(planExpiry) > new Date();
    } catch (e) {
      return false;
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    try {
      return new Date(dateString).toLocaleDateString('en-IN', { 
        day: 'numeric', 
        month: 'long', 
        year: 'numeric' 
      });
    } catch (e) {
      return dateString;
    }
  };

  const tokenPercentage = totalTokens > 0 ? Math.min((totalTokensUsed / totalTokens) * 100, 100) : 0;

  const handleEditToggle = () => {
    setIsEditing(!isEditing);
    if (!isEditing) {
      setTempData({
        name: userData.name,
        phone: userData.phone,
        city: userData.city,
      });
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setTempData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = async () => {
    if (!db || !userId) return;
    setIsSaving(true);
    try {
      const userDocRef = doc(db, `users/${userId}`);
      await updateDoc(userDocRef, {
        name: tempData.name,
        phone: tempData.phone,
        city: tempData.city,
        updatedAt: serverTimestamp(),
      });
      setUserData((prev) => ({
        ...prev,
        name: tempData.name,
        phone: tempData.phone,
        city: tempData.city,
      }));
      setIsEditing(false);
      showCustomModal("Profile updated successfully!");
    } catch (error) {
      showCustomModal("Failed to update profile.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center">Loading profile...</div>;
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">My Profile</h1>
        <p className="text-gray-500">Manage your account & subscription</p>
      </div>

      {/* Current Plan */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 mb-6">
        <div className="flex justify-between items-start mb-4">
          <div>
            <p className="text-sm text-gray-500">Current Plan</p>
            <p className="text-3xl font-bold text-purple-600">{userPlan}</p>
          </div>
          <div className={`px-4 py-1 rounded-full text-sm font-medium ${isPlanActive() ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
            {isPlanActive() ? 'Active' : 'Expired'}
          </div>
        </div>

        {planExpiry && (
          <p className="text-sm text-gray-600 mb-4">
            Valid until: <span className="font-medium">{formatDate(planExpiry)}</span>
          </p>
        )}

        {/* Upcoming Plan */}
        {nextPlan && nextPlanExpiry && (
          <div className="mt-6 p-5 bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-300 rounded-2xl">
            <div className="flex items-center gap-3 mb-3">
              <ArrowRight className="w-6 h-6 text-amber-600" />
              <p className="font-semibold text-amber-700 text-lg">Upcoming Plan</p>
            </div>
            <p className="text-2xl font-bold text-amber-800">{nextPlan}</p>
            <p className="text-amber-600 mt-2">
              Starts on <span className="font-medium">{formatDate(planExpiry)}</span>
            </p>
            <p className="text-xs text-amber-500 mt-1">
              Valid until {formatDate(nextPlanExpiry)}
            </p>
            <p className="text-xs text-amber-500 mt-3">
              After your current {userPlan} plan expires
            </p>
          </div>
        )}

        {/* Warning for 3rd Plan */}
        {hasTwoPlans && (
          <div className="mt-4 p-4 bg-red-50 border border-red-300 rounded-2xl flex gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <div>
              <p className="font-medium text-red-700">You already have two plans active.</p>
              <p className="text-sm text-red-600">You cannot purchase another plan until the upcoming plan starts.</p>
            </div>
          </div>
        )}

        <div className="flex gap-3 mt-8">
          <button 
            onClick={() => renewPlan('Premium')} 
            disabled={hasTwoPlans}
            className={`flex-1 py-3.5 rounded-2xl font-semibold transition ${hasTwoPlans 
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed' 
              : 'bg-purple-600 hover:bg-purple-700 text-white'}`}
          >
            Renew Premium - ₹149 (30 days)
          </button>
          <button 
            onClick={() => renewPlan('Royal')} 
            disabled={hasTwoPlans}
            className={`flex-1 py-3.5 rounded-2xl font-semibold transition ${hasTwoPlans 
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed' 
              : 'bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white'}`}
          >
            Renew Royal - ₹299 (30 days)
          </button>
        </div>
      </div>

      {/* Personal Information */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 mb-6">
        <h2 className="text-xl font-semibold flex items-center gap-2 mb-5">
          <User className="w-5 h-5" /> Personal Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div className="flex items-start gap-3">
            <User className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-gray-500">NAME</p>
              <p className="font-medium">{userData.name}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Mail className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-gray-500">EMAIL</p>
              <p className="font-medium break-all">{userData.email}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Phone className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-gray-500">PHONE</p>
              <p className="font-medium">{userData.phone}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-gray-500">CITY</p>
              <p className="font-medium">{userData.city}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-gray-500">MEMBER SINCE</p>
              <p className="font-medium">
                {userData.createdAt ? userData.createdAt.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Hash className="w-5 h-5 text-gray-400 mt-0.5" />
            <div>
              <p className="text-gray-500">USER ID</p>
              <p className="font-medium text-xs break-all text-gray-600">{userData.uid}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Tokens Earned from Challenges */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 mb-6 text-center">
        <h2 className="text-xl font-semibold flex items-center justify-center gap-2 mb-4">
          <Trophy className="w-5 h-5 text-amber-500" />
          Tokens Earned from Challenges
        </h2>
        <p className="text-5xl font-extrabold text-amber-600 mb-1">{challengesTokenCredits.toLocaleString()}</p>
        <p className="text-sm text-gray-500">Bonus AI credits awarded for completing challenges</p>
      </div>

      {/* AI Usage Stats */}
      <div className="bg-white border border-gray-200 rounded-3xl shadow p-6 text-center">
        <h2 className="text-xl font-semibold flex items-center justify-center gap-2 mb-6">
          <Award className="w-5 h-5 text-blue-500" />
          AI Usage Stats
        </h2>

        <div className="relative h-3 bg-gray-200 rounded-full overflow-hidden mb-6">
          <div 
            className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 transition-all duration-700" 
            style={{ width: `${tokenPercentage}%` }} 
          />
        </div>

        <p className="text-4xl sm:text-5xl font-bold text-blue-600 mb-1">
          {totalTokensUsed.toLocaleString()} / {totalTokens.toLocaleString()}
        </p>
        <p className="text-sm text-gray-500 mb-4">Total AI Credits Used</p>

        <div className="text-2xl font-semibold text-emerald-600">
          Remaining: <span className="font-bold">{remainingTokens.toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;