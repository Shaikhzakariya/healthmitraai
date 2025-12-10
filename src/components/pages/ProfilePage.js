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
    totalTokensUsed,
    totalTokens,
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

  // State to track real-time token info from Firestore
  const [firestoreTokensUsed, setFirestoreTokensUsed] = useState(totalTokensUsed);
  const [firestoreMaxTokens, setFirestoreMaxTokens] = useState(totalTokens);
  const [challengesTokenCredits, setChallengesTokenCredits] = useState(0);

  // ==========================================================
  // FUNCTION: CALCULATE AND UPDATE REMAINING TOKENS IN FIREBASE
  // ==========================================================
  const updateRemainingTokensInFirestore = useCallback(async (
    currentMaxTokens,
    currentTokensUsed
  ) => {
    if (!db || !userId) return;

    const calculatedRemainingTokens = currentMaxTokens - currentTokensUsed;

    try {
      const userDocRef = doc(db, `users/${userId}`);

      await updateDoc(userDocRef, {
        remainingTokens: calculatedRemainingTokens, 
        remainingTokensLastUpdated: serverTimestamp(),
      });
    } catch (error) {
      console.error("Error saving remaining tokens:", error);
    }
  }, [db, userId]);


  // --------------------- FETCH USER PROFILE & INITIALIZE (FIXED TOKEN INIT) ---------------------
  useEffect(() => {
    if (!db || !userId || !isAuthenticated) return;

    const fetchUserProfile = async () => {
      try {
        const userDocRef = doc(db, `users/${userId}`);
        const userDocSnap = await getDoc(userDocRef);

        const defaultMaxTokens = totalTokens || 50000;
        const defaultTokensUsed = totalTokensUsed || 0;
        const defaultChallengeCredits = 0;

        if (userDocSnap.exists()) {
          const data = userDocSnap.data();

          // Read existing values or use defaults
          const tokensUsed = data.totalTokensUsed || data.tokensUsed || defaultTokensUsed;
          // IMPORTANT: totalTokens is the maximum credit limit (base + challenge rewards)
          const maxTokens = data.totalTokens || defaultMaxTokens; 
          const challengesCredits = data.challengesTokenCredits || defaultChallengeCredits;

          // Update local state for token display
          setFirestoreTokensUsed(tokensUsed);
          setFirestoreMaxTokens(maxTokens);
          setChallengesTokenCredits(challengesCredits);
          
          // Check for and initialize missing fields (including the new challenge field)
          if (!data.totalTokens || !data.totalTokensUsed || !data.plan || data.challengesTokenCredits === undefined) {
            await updateDoc(userDocRef, {
              totalTokens: maxTokens,
              totalTokensUsed: tokensUsed, 
              plan: userPlan || "Free",
              challengesTokenCredits: challengesCredits,
              createdAt: data.createdAt || serverTimestamp(),
            }, { merge: true }); // Use merge to avoid overwriting unrelated fields
          }

          // CRITICAL: Calculate & store remaining tokens upon initial fetch
          await updateRemainingTokensInFirestore(maxTokens, tokensUsed);

          setUserData({
            name: data.displayName || data.name || "",
            email: data.email || "",
            phone: data.phone || "",
            city: data.city || "",
            createdAt: data.createdAt?.toDate
              ? data.createdAt.toDate()
              : null,
          });
          setTempData({
            name: data.displayName || data.name || "",
            phone: data.phone || "",
            city: data.city || "",
          });
        } else {
          // If user doc doesn't exist, create it with defaults
          await setDoc(userDocRef, {
            name: "",
            email: userData.email,
            phone: "",
            city: "",
            plan: userPlan || "Free",
            totalTokens: defaultMaxTokens,
            totalTokensUsed: defaultTokensUsed,
            challengesTokenCredits: 0, // Initialize new field
            remainingTokens: defaultMaxTokens, 
            createdAt: serverTimestamp(),
          });

          setUserData({
            name: "",
            email: userData.email,
            phone: "",
            city: "",
            createdAt: null,
          });
          
          setFirestoreTokensUsed(defaultTokensUsed);
          setFirestoreMaxTokens(defaultMaxTokens);
          setChallengesTokenCredits(0);
        }
      } catch (error) {
        console.error("Error fetching profile:", error);
        showCustomModal("Failed to load profile data.");
      } finally {
        setIsLoading(false);
      }
    };

    // Note: Removed the challengesCredit parameter from the dependency list 
    // for updateRemainingTokensInFirestore as it's passed during the call, not used for memoization here.
    fetchUserProfile();
  }, [db, userId, isAuthenticated, showCustomModal, userPlan, userData.email, totalTokens, totalTokensUsed, updateRemainingTokensInFirestore]); 
  
  // --------------------- Real-time listener for token updates (DISPLAY ONLY) ---------------------
  useEffect(() => {
    if (!db || !userId || !isAuthenticated) return;
    
    const userDocRef = doc(db, `users/${userId}`);
    const unsubscribe = onSnapshot(userDocRef, (docSnap) => {
        if (docSnap.exists()) {
            const data = docSnap.data();
            
            // Read all fields necessary for display
            const currentMax = data.totalTokens || totalTokens || 50000;
            const currentUsed = data.totalTokensUsed || 0;
            const currentChallenges = data.challengesTokenCredits || 0;

            // Update local state for display purposes
            setFirestoreTokensUsed(currentUsed);
            setFirestoreMaxTokens(currentMax);
            setChallengesTokenCredits(currentChallenges); 

            // Trigger the remaining token calculation *if* used/max tokens changed, 
            // but not on every single doc snapshot to prevent potential loops. 
            // The initial fetch handles the first calculation.
        }
    });

    return () => unsubscribe();
  }, [db, userId, isAuthenticated, totalTokens]);
  // --------------------- END OF FETCH USER PROFILE ---------------------


  // --------------------- HANDLERS ---------------------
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
        plan: userPlan || "Free",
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

  // --------------------- LOADING ---------------------
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[400px] bg-gray-100">
        <Loader2 className="animate-spin w-10 h-10 text-blue-600" />
      </div>
    );
  }

  // --------------------- TOKEN CALCULATION (FOR DISPLAY ONLY) ---------------------
  const tokensUsedDisplay = firestoreTokensUsed;
  const maxTokensDisplay = firestoreMaxTokens;
  const tokenPercentage = (tokensUsedDisplay / maxTokensDisplay) * 100;
  // --------------------- UI RENDER ---------------------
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

        {/* Profile Info Card */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 transition">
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
            {/* Membership Plan */}
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">
                  Membership Plan
                </p>
                <p className="text-sm font-semibold">{userPlan}</p>
              </div>
            </div>

            {/* Email */}
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Email</p>
                <p className="text-sm font-semibold">{userData.email}</p>
              </div>
            </div>

            {/* Name */}
            <div className="flex items-center gap-3">
              <User className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Name</p>
                {isEditing ? (
                  <input
                    type="text"
                    name="name"
                    value={tempData.name}
                    onChange={handleInputChange}
                    className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none"
                  />
                ) : (
                  <p className="text-sm font-semibold">
                    {userData.name || "Not set"}
                  </p>
                )}
              </div>
            </div>

            {/* Phone */}
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">Phone</p>
                {isEditing ? (
                  <input
                    type="tel"
                    name="phone"
                    value={tempData.phone}
                    onChange={handleInputChange}
                    className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none"
                  />
                ) : (
                  <p className="text-sm font-semibold">
                    {userData.phone || "Not set"}
                  </p>
                )}
              </div>
            </div>

            {/* City */}
            <div className="flex items-center gap-3">
              <MapPin className="w-5 h-5 text-blue-500" />
              <div className="flex-1">
                <p className="text-xs text-gray-400 uppercase">City</p>
                {isEditing ? (
                  <input
                    type="text"
                    name="city"
                    value={tempData.city}
                    onChange={handleInputChange}
                    className="w-full p-2 mt-1 rounded-md border border-gray-300 focus:ring-2 focus:ring-blue-400 outline-none"
                  />
                ) : (
                  <p className="text-sm font-semibold">
                    {userData.city || "Not set"}
                  </p>
                )}
              </div>
            </div>

            {/* Save / Cancel Buttons */}
            {isEditing && (
              <div className="flex gap-3 pt-3">
                <button
                  onClick={handleSave}
                  disabled={isSaving}
                  className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 transition flex items-center justify-center gap-2"
                >
                  {isSaving ? (
                    <Loader2 className="animate-spin w-4 h-4" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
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
        
        {/* NEW: Challenge Tokens Earned (Now correctly updated by ChallengesPage.js) */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 text-center space-y-6">
          <h2 className="text-2xl font-semibold flex items-center justify-center gap-2 text-gray-800">
            <Trophy className="w-5 h-5 text-amber-500" />
            Tokens Earned from Challenges
          </h2>
          <p className="text-4xl font-extrabold text-amber-600">
            {challengesTokenCredits.toLocaleString()}
          </p>
          <p className="text-sm text-gray-500">Total AI Credits Awarded for Completed Challenges</p>
        </div>

        {/* Usage Stats */}
        <div className="bg-white border border-gray-200 rounded-2xl shadow-md p-6 text-center space-y-6">
          <h2 className="text-2xl font-semibold flex items-center justify-center gap-2 text-gray-800">
            <Award className="w-5 h-5 text-blue-500" />
            AI Usage Stats
          </h2>

          <div className="space-y-4">
            <div className="relative w-full h-4 bg-gray-200 rounded-full overflow-hidden">
              <div
                className="absolute top-0 left-0 h-full bg-gradient-to-r from-blue-400 via-indigo-500 to-purple-600"
                style={{
                  width: `${Math.min(tokenPercentage, 100)}%`,
                }}
              ></div>
            </div>

            <p className="text-4xl font-extrabold text-blue-600">
              {tokensUsedDisplay.toLocaleString()} / {maxTokensDisplay.toLocaleString()}
            </p>
            <p className="text-sm text-gray-500">Total AI Credits Used</p>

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
            Credits represent your AI activity.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ProfilePage;