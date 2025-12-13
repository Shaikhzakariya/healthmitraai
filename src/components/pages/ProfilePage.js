import React, { useState, useEffect, useContext, useCallback } from "react";
import {
  doc,
  getDoc,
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
} from "lucide-react";

const ProfilePage = ({ showCustomModal }) => {
  const {
    db,
    userId,
    isAuthenticated,
    userPlan,
    totalTokensUsed: contextTokensUsed, // This might be from auth/context (fallback)
    totalTokens: contextTotalTokens,   // Possibly pre-calculated total from context (fallback)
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

  // Firestore-synced values
  const [maxTokens, setMaxTokens] = useState(50000); // Base from plan
  const [challengesTokenCredits, setChallengesTokenCredits] = useState(0);
  const [totalTokensUsed, setTotalTokensUsed] = useState(0);
  const [totalTokens, setTotalTokens] = useState(50000); // max + challenges
  const [remainingTokens, setRemainingTokens] = useState(50000);

  // Plan-based base tokens mapping
  const PLAN_MAX_TOKENS = {
    "Free": 50000,
    "Premium": 250000,
    "Royal": 500000, // Adjust as per your plans
    // Add more plans if needed
  };

  // ==========================================================
  // Recalculate and update totalTokens + remainingTokens in Firestore
  // ==========================================================
  const syncTokenCalculations = useCallback(async () => {
    if (!db || !userId) return;

    const calculatedTotalTokens = maxTokens + challengesTokenCredits;
    const calculatedRemaining = calculatedTotalTokens - totalTokensUsed;

    try {
      const userDocRef = doc(db, `users/${userId}`);
      await updateDoc(userDocRef, {
        totalTokens: calculatedTotalTokens,
        remainingTokens: calculatedRemaining,
        remainingTokensLastUpdated: serverTimestamp(),
      });

      // Update local state for immediate UI reflection
      setTotalTokens(calculatedTotalTokens);
      setRemainingTokens(calculatedRemaining);
    } catch (error) {
      console.error("Error syncing token calculations:", error);
    }
  }, [db, userId, maxTokens, challengesTokenCredits, totalTokensUsed]);

  // ==========================================================
  // Initial fetch + initialization
  // ==========================================================
  useEffect(() => {
    if (!db || !userId || !isAuthenticated) return;

    const userDocRef = doc(db, `users/${userId}`);

    const unsubscribe = onSnapshot(userDocRef, async (docSnap) => {
      try {
        let data = docSnap.data() || {};

        // Determine base max tokens: from Firestore > context > plan mapping > default
        let baseMaxTokens = data.maxTokens ||
                           contextTotalTokens ||
                           PLAN_MAX_TOKENS[userPlan] ||
                           50000;

        // Read values with fallbacks
        const fetchedMaxTokens = baseMaxTokens;
        const fetchedChallengesCredits = data.challengesTokenCredits ?? 0;
        const fetchedTokensUsed = data.totalTokensUsed ?? contextTokensUsed ?? 0;

        const fetchedName = data.displayName || data.name || "";
        const fetchedEmail = data.email || "";
        const fetchedPhone = data.phone || "";
        const fetchedCity = data.city || "";
        const fetchedCreatedAt = data.createdAt?.toDate() || null;

        // Update local state
        setMaxTokens(fetchedMaxTokens);
        setChallengesTokenCredits(fetchedChallengesCredits);
        setTotalTokensUsed(fetchedTokensUsed);

        // Calculate derived values
        const calcTotalTokens = fetchedMaxTokens + fetchedChallengesCredits;
        const calcRemaining = calcTotalTokens - fetchedTokensUsed;

        setTotalTokens(calcTotalTokens);
        setRemainingTokens(calcRemaining);

        setUserData({
          name: fetchedName,
          email: fetchedEmail,
          phone: fetchedPhone,
          city: fetchedCity,
          createdAt: fetchedCreatedAt,
        });

        setTempData({
          name: fetchedName,
          phone: fetchedPhone,
          city: fetchedCity,
        });

        // === FIRST-TIME INITIALIZATION OR MIGRATION ===
        if (!docSnap.exists() || 
            data.maxTokens === undefined || 
            data.challengesTokenCredits === undefined ||
            data.totalTokens === undefined) {

          await setDoc(userDocRef, {
            name: fetchedName,
            email: fetchedEmail,
            phone: fetchedPhone,
            city: fetchedCity,
            plan: userPlan || "Free",
            maxTokens: baseMaxTokens,
            challengesTokenCredits: 0,
            totalTokensUsed: 0,
            totalTokens: baseMaxTokens,
            remainingTokens: baseMaxTokens,
            createdAt: serverTimestamp(),
          }, { merge: true });
        }

        // Ensure plan-based maxTokens is up-to-date (e.g., user upgraded)
        if (data.maxTokens !== baseMaxTokens) {
          await updateDoc(userDocRef, { maxTokens: baseMaxTokens });
        }

      } catch (error) {
        console.error("Error in snapshot listener:", error);
        showCustomModal("Failed to sync profile data.");
      } finally {
        setIsLoading(false);
      }
    });

    return () => unsubscribe();
  }, [db, userId, isAuthenticated, contextTotalTokens, contextTokensUsed, userPlan, showCustomModal]);

  // Sync totalTokens & remainingTokens whenever relevant values change
  useEffect(() => {
    syncTokenCalculations();
  }, [syncTokenCalculations]);

  // ==========================================================
  // Handlers
  // ==========================================================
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
      console.error("Error saving profile:", error);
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

  // ==========================================================
  // Loading
  // ==========================================================
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-gray-100">
        <Loader2 className="animate-spin w-10 h-10 text-blue-600" />
      </div>
    );
  }

  // ==========================================================
  // Calculations for UI
  // ==========================================================
  const tokenPercentage = totalTokens > 0 ? (totalTokensUsed / totalTokens) * 100 : 0;

  // ==========================================================
  // Render
  // ==========================================================
  return (
    <div
      className="min-h-screen py-10 px-4 font-inter transition-all duration-500"
      style={{ backgroundColor: themeColor }}
    >
      <div className="max-w-3xl mx-auto space-y-10">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="mx-auto w-24 h-24 rounded-full bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg flex items-center justify-center">
            <User className="w-12 h-12 text-white" />
          </div>
          <h1 className="text-4xl font-bold text-gray-800">Your Profile</h1>
          <p className="text-gray-500 text-sm">
            Manage your personal information & AI usage insights.
          </p>
        </div>

        {/* Theme Picker */}
        <div className="flex justify-center items-center gap-3">
          <Palette className="text-blue-600 w-5 h-5" />
          <label className="text-gray-700 font-medium">Choose Theme:</label>
          <input
            type="color"
            value={themeColor}
            onChange={handleThemeChange}
            className="w-10 h-8 border-2 border-gray-400 rounded-md cursor-pointer"
          />
        </div>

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
              <Shield className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Membership Plan</p>
                <p className="text-sm font-semibold">{userPlan || "Free"}</p>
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
              <User className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Name</p>
                {isEditing ? (
                  <input
                    type="text"
                    name="name"
                    value={tempData.name || ""}
                    onChange={handleInputChange}
                    className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none"
                  />
                ) : (
                  <p className="text-sm font-semibold">{userData.name || "Not set"}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Phone</p>
                {isEditing ? (
                  <input
                    type="tel"
                    name="phone"
                    value={tempData.phone || ""}
                    onChange={handleInputChange}
                    className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none"
                  />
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
                  <input
                    type="text"
                    name="city"
                    value={tempData.city || ""}
                    onChange={handleInputChange}
                    className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none"
                  />
                ) : (
                  <p className="text-sm font-semibold">{userData.city || "Not set"}</p>
                )}
              </div>
            </div>

            {isEditing && (
              <div className="flex gap-3 pt-3">
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition flex items-center justify-center gap-2"
                >
                  {isSaving ? <Loader2 className="animate-spin w-4 h-4" /> : <Save className="w-4 h-4" />}
                  Save Changes
                </button>
                <button
                  onClick={handleEditToggle}
                  className="flex-1 bg-gray-200 text-gray-800 py-2 px-4 rounded-md hover:bg-gray-300 transition"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Challenge Credits Earned */}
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

            <div className="text-sm text-gray-600">
              <p>Base Limit: {maxTokens.toLocaleString()}</p>
              <p>+ Challenge Bonus: {challengesTokenCredits.toLocaleString()}</p>
              <p className="font-semibold mt-2">
                Remaining: {remainingTokens.toLocaleString()}
              </p>
            </div>

            {userData.createdAt && (
              <div className="pt-2">
                <p className="text-sm text-gray-500">Member Since</p>
                <p className="font-medium text-gray-800">
                  {userData.createdAt.toLocaleDateString()}
                </p>
              </div>
            )}
          </div>

          <p className="text-xs text-gray-500">
            Credits represent your AI generation activity.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;