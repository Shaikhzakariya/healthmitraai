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
  applyActionCode, // ← Added for email verification link handling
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
  ScanText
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

  const handleRegister = async (email, password, name, phone, city, plan) => {
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      await updateProfile(user, { displayName: name });

      // Save full profile during registration
      await ensureUserProfile(user, { name, phone, city, plan });

      await sendEmailVerification(user, {
        url: 'https://healthmitrai.netlify.app',
      });

      showCustomModal(
        `Registration successful! 🎉\n\nA verification email has been sent to ${email}.\n\nPlease check your inbox (and spam folder) and click the link to activate your account.`,
        () => setCurrentPage("login")
      );
    } catch (error) {
      let message = error.message;
      if (error.code === 'auth/email-already-in-use') {
        message = 'This email is already registered. Please log in.';
      }
      showCustomModal(`Error: ${message}`);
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
          setUserPlan('Basic');
          setTotalTokensUsed(0);
          setMaxTokens(100000);
          setLoading(false);
          return;
        }

        // CRITICAL: Always ensure profile is complete (fixes missing data on login)
        const profileData = await ensureUserProfile(user, {
          // Pass any known data (from registration or elsewhere)
          name: user.displayName || null,
          // phone and city can only be from registration, so if missing, they stay null
        });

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
      </div>
    </AppContext.Provider>
  );
};

export default App;