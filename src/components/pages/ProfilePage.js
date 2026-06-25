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

  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [tempData, setTempData] = useState({});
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

  // =============================================
  // Sync totalTokens & remainingTokens to Firestore
  // =============================================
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

  // =============================================
  // Main Firestore Listener
  // =============================================
  useEffect(() => {
    if (!db || !userId || !isAuthenticated) return;

    const userDocRef = doc(db, `users/${userId}`);

    const unsubscribe = onSnapshot(userDocRef, async (docSnap) => {
      try {
        let data = docSnap.data() || {};

        // Determine base max tokens
        let baseMaxTokens = data.maxTokens ||
          PLAN_MAX_TOKENS[userPlan] ||
          100000;

        const fetchedChallengesCredits = data.challengesTokenCredits ?? 0;
        const fetchedTokensUsed = data.totalTokensUsed ?? contextTokensUsed ?? 0;

        // Update states
        setMaxTokens(baseMaxTokens);
        setChallengesTokenCredits(fetchedChallengesCredits);
        setTotalTokensUsed(fetchedTokensUsed);
        setNextPlan(data.nextPlan || null);
        setNextPlanExpiry(data.nextPlanExpiry || null);

        // Calculate derived values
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

        // === Migration / Initialization for old users ===
        if (!docSnap.exists() ||
          data.totalTokens === undefined ||
          data.remainingTokens === undefined) {

          await setDoc(userDocRef, {
            totalTokens: calcTotalTokens,
            remainingTokens: calcRemaining,
            remainingTokensLastUpdated: serverTimestamp(),
            challengesTokenCredits: fetchedChallengesCredits,
            maxTokens: baseMaxTokens,
          }, { merge: true });
        }

      } catch (error) {
        console.error("Error fetching profile:", error);
      } finally {
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
  }, [db, userId, isAuthenticated, contextTokensUsed, userPlan]);

  // Auto-sync whenever token values change
  useEffect(() => {
    syncTokenCalculations();
  }, [syncTokenCalculations]);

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

  const handleThemeChange = (e) => {
    const color = e.target.value;
    setThemeColor(color);
    localStorage.setItem("themeColor", color);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-gray-100">
        <Loader2 className="animate-spin w-10 h-10 text-blue-600" />
      </div>
    );
  }

  const tokenPercentage = totalTokens > 0 ? (totalTokensUsed / totalTokens) * 100 : 0;

  return (
    <div className="min-h-screen py-10 px-4 font-inter transition-all duration-500" style={{ backgroundColor: themeColor }}>
      <div className="max-w-3xl mx-auto space-y-10">

        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-purple-500 to-indigo-600 shadow-lg flex items-center justify-center">
            <User className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-800">Your Profile</h1>
          <p className="text-gray-500 text-sm">Manage your account & subscription</p>
        </div>

        {/* Current Plan */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6">
          <div className="flex justify-between items-start mb-4">
            <div>
              <h2 className="text-2xl font-semibold flex items-center gap-2">
                <Shield className="w-6 h-6 text-purple-600" />
                Current Plan: <span className="text-purple-600">{userPlan}</span>
              </h2>
              <p className="text-gray-600 mt-1">
                {isActive
                  ? `Valid until ${new Date(planExpiry).toLocaleDateString()}`
                  : "Plan has expired"}
              </p>
            </div>
            <div className={`px-4 py-1 rounded-full text-sm font-medium ${isActive ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {isActive ? 'Active' : 'Expired'}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
            <button
              onClick={() => renewPlan('Premium')}
              className="bg-gradient-to-r from-purple-600 to-indigo-600 text-white py-4 rounded-xl font-semibold hover:from-purple-700 hover:to-indigo-700 transition flex items-center justify-center gap-2"
            >
              <CreditCard className="w-5 h-5" />
              Renew Premium - ₹1 (30 days)
            </button>
            <button
              onClick={() => renewPlan('Royal')}
              className="bg-gradient-to-r from-amber-600 to-orange-600 text-white py-4 rounded-xl font-semibold hover:from-amber-700 hover:to-orange-700 transition flex items-center justify-center gap-2"
            >
              <CreditCard className="w-5 h-5" />
              Renew Royal - ₹2 (30 days)
            </button>
          </div>
        </div>

        {/* Upcoming Plan */}
        {nextPlan && (
          <div className="bg-white border border-amber-200 rounded-2xl shadow-md p-6">
            <div className="flex items-center gap-3 text-amber-600 mb-2">
              <Clock className="w-5 h-5" />
              <h3 className="font-semibold">Upcoming Plan</h3>
            </div>
            <p className="text-lg font-medium">{nextPlan} Plan will start after current plan expires</p>
            <p className="text-sm text-gray-500 mt-1">
              Valid from {new Date(planExpiry).toLocaleDateString()} to {new Date(nextPlanExpiry).toLocaleDateString()}
            </p>
          </div>
        )}

        {/* Personal Information */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-2xl font-semibold flex items-center gap-2 text-gray-800">
              <User className="w-5 h-5 text-blue-500" />
              Personal Information
            </h2>
            <button
              onClick={handleEditToggle}
              disabled={isSaving}
              className="flex items-center gap-2 px-3 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              <Edit className="w-4 h-4" />
              {isEditing ? "Cancel" : "Edit"}
            </button>
          </div>

          <div className="space-y-5 text-gray-700">
            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Name</p>
                {isEditing ? (
                  <input type="text" name="name" value={tempData.name || ""} onChange={handleInputChange} className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none" />
                ) : (
                  <p className="text-sm font-semibold">{userData.name || "Not set"}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Email</p>
                <p className="text-sm font-semibold">{userData.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Phone</p>
                {isEditing ? (
                  <input type="tel" name="phone" value={tempData.phone || ""} onChange={handleInputChange} className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none" />
                ) : (
                  <p className="text-sm font-semibold">{userData.phone || "Not set"}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">City</p>
                {isEditing ? (
                  <input type="text" name="city" value={tempData.city || ""} onChange={handleInputChange} className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none" />
                ) : (
                  <p className="text-sm font-semibold">{userData.city || "Not set"}</p>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="flex gap-3 pt-3">
                <button onClick={handleSave} disabled={isSaving} className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition flex items-center justify-center gap-2">
                  {isSaving ? <Loader2 className="animate-spin w-4 h-4" /> : <Save className="w-4 h-4" />}
                  Save Changes
                </button>
                <button onClick={handleEditToggle} className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-md hover:bg-gray-300 transition">Cancel</button>
              </div>
            )}
          </div>
        </div>

        {/* Challenge Credits */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 text-center space-y-6">
          <h2 className="text-2xl font-semibold flex items-center justify-center gap-2 text-gray-800">
            <Trophy className="w-5 h-5 text-amber-500" />
            Tokens Earned from Challenges
          </h2>
          <p className="text-4xl font-extrabold text-amber-600">
            {challengesTokenCredits.toLocaleString()}
          </p>
          <p className="text-sm text-gray-500">
            Bonus AI credits awarded for completing challenges
          </p>
        </div>

        {/* AI Usage Stats */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 text-center space-y-6">
          <h2 className="text-2xl font-semibold flex items-center justify-center gap-2 text-gray-800">
            <Award className="w-5 h-5 text-blue-500" />
            AI Usage Stats
          </h2>

          <div className="space-y-4">
            <div className="relative w-full h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600 transition-all duration-700"
                style={{ width: `${Math.min(tokenPercentage, 100)}%` }}
              />
            </div>

            <p className="text-4xl font-extrabold text-blue-600">
              {totalTokensUsed.toLocaleString()} / {totalTokens.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Total AI Credits Used</p>

            <div className="text-lg font-semibold text-red-600 flex justify-center items-center">
              <span>Remaining</span>
              <span className="mx-2">:</span>
              <span>{remainingTokens.toLocaleString()}</span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;