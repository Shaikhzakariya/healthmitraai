import React, { useState, useEffect } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
  updateProfile, // UPDATED: Added for updating displayName
} from "firebase/auth";
import { doc, setDoc, getDoc, serverTimestamp, increment, updateDoc } from "firebase/firestore"; // UPDATED: Added increment, updateDoc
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
  User, // NEW: For profile icon
  Flame, // NEW: For calories
  Apple, // NEW: For carbs/fruits
  Candy, // NEW: For sugars
  Drumstick, // NEW: For loading screen
  Carrot, // NEW: For loading screen
} from "lucide-react";
import { motion, AnimatePresence } from 'framer-motion'; 
import { auth, db } from "./firebase/config";
import AppContext from "./contexts/AppContext";
import LoginPage from "./components/auth/LoginPage";
import RegisterPage from "./components/auth/RegisterPage";
import ProfilePage from "./components/pages/ProfilePage"; // NEW: Import ProfilePage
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
import ReportsPage from "./components/pages/ReportsPage";
import MedicationTracker from "./components/pages/MedicationTracker/MedicationTracker";
import MealPlannerPage from "./components/pages/MealPlannerPage";
import AI_Coach from "./components/pages/AI_CoachPage";
import ContactFeedbackPage from "./components/pages/ContactFeedbackPage";

// Theme presets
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

// ### UPDATED LOADING ITEMS ###
const loadingItems = [
  { icon: <Carrot className="w-16 h-16 text-orange-400" />, text: "Vitamins" },
  { icon: <Apple className="w-16 h-16 text-green-500" />, text: "Carbs" },
  { icon: <Candy className="w-16 h-16 text-rose-500" />, text: "Sugars" },
  { icon: <Flame className="w-16 h-16 text-orange-500" />, text: "Calories" },
  { icon: <Drumstick className="w-16 h-16 text-yellow-700" />, text: "Protein" },
  { icon: <Activity className="w-16 h-16 text-blue-500" />, text: "Activity" }
];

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

  // Firebase user auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setIsAuthenticated(true);
        setUserId(user.uid);
        setCurrentPage("dashboard");
        await checkOrCreateUserProfile(db, user);
      } else {
        setIsAuthenticated(false);
        setUserId(null);
        setCurrentPage("login");
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // Loading animation effect
  useEffect(() => {
    let interval;
    if (loading) {
      interval = setInterval(() => {
        setLoadingIndex(prevIndex => (prevIndex + 1) % loadingItems.length);
      }, 1800); 
    }
    return () => clearInterval(interval);
  }, [loading]); 

  // UPDATED: Enhanced checkOrCreateUserProfile to include new fields and tokens
  const checkOrCreateUserProfile = async (firestore, user, additionalData = {}) => {
    const userDocRef = doc(firestore, `users/${user.uid}`);
    const userDocSnap = await getDoc(userDocRef);
    if (!userDocSnap.exists()) {
      await setDoc(userDocRef, {
        uid: user.uid,
        email: user.email,
        displayName: additionalData.name || user.displayName || null, // UPDATED: Use provided name
        name: additionalData.name || null, // NEW: Store name separately
        phone: additionalData.phone || null, // NEW
        city: additionalData.city || null, // NEW
        totalTokensUsed: 0, // NEW: Initialize tokens
        provider: user.providerData[0].providerId,
        createdAt: serverTimestamp(),
      });
    }
  };

  const handleLogin = async (email, password) => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    if (!userCredential.user.emailVerified) {
      throw { code: "auth/email-not-verified", message: "Email not verified." };
    }
  };

  // UPDATED: handleRegister to accept name, phone, city and update profile
  const handleRegister = async (email, password, name, phone, city) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    const user = userCredential.user;
    
    // NEW: Update Firebase Auth displayName
    await updateProfile(user, { displayName: name });
    
    // NEW: Send verification
    await sendEmailVerification(user);
    
    // UPDATED: Pass additional data to profile creation
    await checkOrCreateUserProfile(db, user, { name, phone, city });
  };

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const handleLogout = async () => await signOut(auth);

  // NEW: Helper function to update tokens after AI call (to be called in AI components)
  const updateUserTokens = async (additionalTokens) => {
    if (!userId) return;
    try {
      const userDocRef = doc(db, `users/${userId}`);
      await updateDoc(userDocRef, {
        totalTokensUsed: increment(additionalTokens)
      });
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

  // UPDATED: navLinks to include profile
  const navLinks = [
    { page: "dashboard", label: "Dashboard", icon: <Home className="w-5 h-5" /> },
    { page: "food", label: "Food", icon: <Utensils className="w-5 h-5" /> },
    { page: "glucose", label: "Glucose", icon: <Droplet className="w-5 h-5" /> },
    { page: "exercise", label: "Exercise", icon: <Activity className="w-5 h-5" /> },
    { page: "imageAnalysis", label: "Analyze Food", icon: <Camera className="w-5 h-5" /> },
    { page: "imageAnalysisHistory", label: "Image Dashboard", icon: <Camera className="w-5 h-5" /> },
    { page: "goals", label: "Goals", icon: <Target className="w-5 h-5" /> },
    { page: "chatbot", label: "AI Assistant", icon: <Bot className="w-5 h-5" /> },
    { page: "history", label: "History", icon: <History className="w-5 h-5" /> },
    { page: "reportspage", label: "Reports", icon: <BarChart2 className="w-5 h-5" /> },
    { page: "medicationtracker", label: "Meds", icon: <Pill className="w-5 h-5" /> },
    { page: "mealplannerpage", label: "Meal Plan", icon: <Utensils className="w-5 h-5" /> },
    { page: "Ai_Coach", label: "AI Coach", icon: <BrainCircuit className="w-5 h-5" /> },
    { page: "profile", label: "Profile", icon: <User className="w-5 h-5" /> }, // NEW
    { page: "contactFeedbackPage", label: "Contact & Feedback", icon: <MessageSquare className="w-5 h-5" /> },
  ];

  const authLinks = [
    { page: "login", label: "Login", icon: <LogIn className="w-5 h-5" /> },
    { page: "register", label: "Register", icon: <UserPlus className="w-5 h-5" /> },
  ];

  // UPDATED: renderPage to include profile
  const renderPage = () => {
    if (!isAuthenticated) {
      return currentPage === "register" ? (
        <RegisterPage onNavigate={setCurrentPage} onRegister={(email, password, name, phone, city) => handleRegister(email, password, name, phone, city)} onGoogleLogin={handleGoogleLogin} /> // UPDATED: Pass additional params
      ) : (
        <LoginPage onNavigate={setCurrentPage} onLogin={handleLogin} onGoogleLogin={handleGoogleLogin} />
      );
    }
    switch (currentPage) {
      case "dashboard": return <Dashboard />;
      case "glucose": return <GlucoseTracker showCustomModal={showCustomModal} />;
      case "food": return <FoodTracker showCustomModal={showCustomModal} />;
      case "exercise": return <ExerciseTracker showCustomModal={showCustomModal} />;
      case "history": return <HistoryPage showCustomModal={showCustomModal} />;
      case "reportspage": return <ReportsPage showCustomModal={showCustomModal} />;
      case "medicationtracker": return <MedicationTracker showCustomModal={showCustomModal} />;
      case "mealplannerpage": return <MealPlannerPage showCustomModal={showCustomModal} />;
      case "Ai_Coach": return <AI_Coach showCustomModal={showCustomModal} />;
      case "imageAnalysis": return <ImageAnalysis showCustomModal={showCustomModal} />;
      case "imageAnalysisHistory": return <ImageAnalysisHistory showCustomModal={showCustomModal} />;
      case "goals": return <GoalsPage showCustomModal={showCustomModal} />;
      case "chatbot": return <NutriBotApp isAuthenticated={isAuthenticated} userId={userId} />;
      case "profile": return <ProfilePage showCustomModal={showCustomModal} isAuthenticated={isAuthenticated} userId={userId} />; // NEW
      case "contactFeedbackPage": return <ContactFeedbackPage showCustomModal={showCustomModal} isAuthenticated={isAuthenticated} userId={userId} />;
      default: return <Dashboard />;
    }
  };

  // ##################################################################
  // ## UPDATED CREATIVE LOADING SCREEN
  // ##################################################################
  if (loading) {
    const currentItem = loadingItems[loadingIndex];
    
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-b from-gray-50 to-gray-100 px-4">
        <div className="text-center space-y-8 max-w-md mx-auto">
          
          {/* Animated Title */}
          <motion.h1 
            className={`text-4xl font-bold tracking-wide ${getThemeTextClass(themeColor)}`}
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            Health Mitra
          </motion.h1>

          {/* Animated Icon Area */}
          <div className="relative h-28 w-full flex items-center justify-center">
            <AnimatePresence mode="wait">
              <motion.div
                key={loadingIndex} // Key change triggers the animation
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

          {/* ### "Loading..." DOTS ANIMATION REMOVED ### */}

          {/* Fun Tip */}
          <div className="text-sm text-gray-500 italic pt-4">
            Tip: A balanced diet is the key to wellness! 🍎
          </div>
        </div>
      </div>
    );
  }
  // ##################################################################
  // ## END OF UPDATED LOADING SCREEN
  // ##################################################################

  return (
    <AppContext.Provider value={{ db, auth, userId, showCustomModal, isAuthenticated, themeColor, updateUserTokens }}> {/* UPDATED: Added updateUserTokens to context */}
      <style>{`
        :root {
          --theme-color-thumb: ${themeHexColors[themeColor].thumb};
          --theme-color-hover: ${themeHexColors[themeColor].hover};
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f5f9;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: var(--theme-color-thumb);
          border-radius: 10px;
          border: 2px solid #f1f5f9;
          transition: background-color 0.3s ease;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: var(--theme-color-hover);
        }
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
                    className={`relative w-5 h-5 rounded-full ${theme.color} transition-transform duration-300 shadow-md hover:scale-110 ${
                      themeColor === theme.name ? "ring-2 ring-white scale-110" : "opacity-80"
                    }`}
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
                  className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${
                    currentPage === link.page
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
              <button onClick={handleLogout} className="p-2 rounded-full bg-white/20 hover:bg-white/30 transition">
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-grow container mx-auto  sm:px-6  transition-all duration-300">{renderPage()}</main>

        {showModal && (
          <CustomModal content={modalContent} onConfirm={modalAction} onCancel={closeCustomModal} />
        )}
      </div>
    </AppContext.Provider>
  );
};

export default App;