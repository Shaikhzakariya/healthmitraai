import React, { useState, useEffect, useRef } from "react"; // --- IMPORTED: Added useRef ---
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  signOut,
} from "firebase/auth";
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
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
  // --- REMOVED: ChevronDown is no longer needed ---
} from "lucide-react";

import { auth, db } from "./firebase/config";
import AppContext from "./contexts/AppContext";
import LoginPage from "./components/auth/LoginPage";
import RegisterPage from "./components/auth/RegisterPage";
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

// --- Theme Colors ---
const themeColors = [
  { name: "blue", color: "bg-blue-500" },
  { name: "green", color: "bg-green-500" },
  { name: "indigo", color: "bg-indigo-500" },
  { name: "rose", color: "bg-rose-500" },
  { name: "amber", color: "bg-amber-500" },
];

// --- UPDATED: Added Hex codes for the dynamic scrollbar style ---
const themeHexColors = {
  blue: { thumb: '#60a5fa', hover: '#3b82f6' }, // blue-400, blue-600
  green: { thumb: '#4ade80', hover: '#22c55e' }, // green-400, green-600
  indigo: { thumb: '#818cf8', hover: '#6366f1' }, // indigo-400, indigo-600
  rose: { thumb: '#f472b6', hover: '#e11d48' }, // rose-400, rose-600
  amber: { thumb: '#fbbf24', hover: '#f59e0b' }, // amber-400, amber-600
};


const getThemeHeaderClass = (color) => {
  switch (color) {
    case "green":
      return "from-green-600 to-green-800";
    case "indigo":
      return "from-indigo-600 to-indigo-800";
    case "rose":
      return "from-rose-600 to-rose-800";
    case "amber":
      return "from-amber-600 to-amber-800";
    default:
      return "from-blue-600 to-blue-800";
  }
};

const getThemeTextClass = (color) => {
  switch (color) {
    case "green":
      return "text-green-600";
    case "indigo":
      return "text-indigo-600";
    case "rose":
      return "text-rose-600";
    case "amber":
      return "text-amber-600";
    default:
      return "text-blue-600";
  }
};

const getThemeBgClass = (color) => {
  switch (color) {
    case "green":
      return "bg-green-50";
    case "indigo":
      return "bg-indigo-50";
    case "rose":
      return "bg-rose-50";
    case "amber":
      return "bg-amber-50";
    default:
      return "bg-blue-50";
  }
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

  // --- REMOVED: State and Ref for scroll detection ---
  // const [isScrolledToBottom, setIsScrolledToBottom] = useState(false);
  // const navRef = useRef(null);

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

  // --- REMOVED: Effect to handle sidebar scroll detection ---
  // useEffect(() => { ... }, [isDrawerOpen]); 

  const checkOrCreateUserProfile = async (firestore, user) => {
    const userDocRef = doc(firestore, `users/${user.uid}`);
    const userDocSnap = await getDoc(userDocRef);
    if (!userDocSnap.exists()) {
      await setDoc(userDocRef, {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName || null,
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

  const handleRegister = async (email, password) => {
    const userCredential = await createUserWithEmailAndPassword(auth, email, password);
    await sendEmailVerification(userCredential.user);
  };

  const handleGoogleLogin = async () => {
    const provider = new GoogleAuthProvider();
    await signInWithPopup(auth, provider);
  };

  const handleLogout = async () => await signOut(auth);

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
    { page: "contactFeedbackPage", label: "Contact & Feedback", icon: <MessageSquare className="w-5 h-5" /> },
  ];

  const authLinks = [
    { page: "login", label: "Login", icon: <LogIn className="w-5 h-5" /> },
    { page: "register", label: "Register", icon: <UserPlus className="w-5 h-5" /> },
  ];

  const renderPage = () => {
    if (!isAuthenticated) {
      return currentPage === "register" ? (
        <RegisterPage onNavigate={setCurrentPage} onRegister={handleRegister} onGoogleLogin={handleGoogleLogin} />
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
      case "contactFeedbackPage": return <ContactFeedbackPage showCustomModal={showCustomModal} isAuthenticated={isAuthenticated} userId={userId} />;
      default: return <Dashboard />;
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <Loader2 className={`animate-spin ${getThemeTextClass(themeColor)} w-12 h-12`} />
      </div>
    );
  }

  return (
    <AppContext.Provider value={{ db, auth, userId, showCustomModal, isAuthenticated, themeColor }}>
      {/* --- UPDATED: Dynamic Scrollbar Style --- */}
      <style>{`
        :root {
          /* Create CSS variables from the theme state */
          --theme-color-thumb: ${themeHexColors[themeColor].thumb};
          --theme-color-hover: ${themeHexColors[themeColor].hover};
        }
        .custom-scrollbar::-webkit-scrollbar {
          width: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: #f1f5f9; /* bg-slate-100 */
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background-color: var(--theme-color-thumb); /* Use theme color */
          border-radius: 10px;
          border: 2px solid #f1f5f9; /* "padding" effect */
          transition: background-color 0.3s ease;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background-color: var(--theme-color-hover); /* Use theme hover color */
        }
        /* For Firefox */
        .custom-scrollbar {
           scrollbar-width: thin;
           scrollbar-color: var(--theme-color-thumb) #f1f5f9;
        }
      `}</style>

      <div className="min-h-screen bg-gray-50 text-gray-800 flex flex-col font-inter">
        {/* Side Drawer */}
        <div className={`fixed inset-0 z-50 flex transition-transform duration-300 ${isDrawerOpen ? "translate-x-0" : "-translate-x-full"}`}>
          <aside className="relative w-72 max-w-[80vw] bg-white shadow-2xl flex flex-col rounded-r-3xl border-r border-gray-100">
            <div className="flex items-center justify-between p-4 border-b border-gray-200">
              <h2 className={`text-2xl font-bold ${getThemeTextClass(themeColor)}`}>Menu</h2>
              <button onClick={() => setIsDrawerOpen(false)} className="p-2 rounded-full hover:bg-gray-100 transition">
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* --- UPDATED: Navigation Wrapper with Scroll Hint --- */}
            <div className="relative flex-grow overflow-hidden">
              
              {/* The scrollable list */}
              <nav 
                // ref={navRef} // --- REMOVED: Ref no longer needed ---
                className="absolute inset-0 p-4 space-y-2 overflow-y-auto custom-scrollbar"
              >
                {(isAuthenticated ? navLinks : authLinks).map(link => (
                  <button
                    key={link.page}
                    onClick={() => {
                      setCurrentPage(link.page);
                      setIsDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 ${
                      currentPage === link.page
                        ? `${getThemeBgClass(themeColor)} ${getThemeTextClass(themeColor)} shadow-inner font-semibold`
                        : "text-gray-600 hover:bg-gray-100 hover:shadow-sm"
                    }`}
                  >
                    {link.icon}
                    <span>{link.label}</span>
                  </button>
                ))}
              </nav>

              {/* --- REMOVED: Animated Scroll Hint --- */}
              {/* The gradient fade and bouncing arrow have been removed. */}

            </div>

            <div className="p-4 border-t border-gray-200">
              <h3 className="text-xs font-semibold text-gray-500 uppercase mb-2">Theme</h3>
              <div className="flex justify-around">
                {themeColors.map((theme) => (
                  <button
                    key={theme.name}
                    onClick={() => setThemeColor(theme.name)}
                    className={`w-8 h-8 rounded-full ${theme.color} ${
                      themeColor === theme.name
                        ? "ring-2 ring-offset-2 ring-gray-400"
                        : "opacity-75 hover:opacity-100"
                    }`}
                  >
                    {themeColor === theme.name && <Check className="w-5 h-5 m-auto text-white" />}
                  </button>
                ))}
              </div>
            </div>
          </aside>

          <div className="flex-grow bg-black bg-opacity-50" onClick={() => setIsDrawerOpen(false)} />
        </div>

        {/* Header */}
        <header className={`bg-gradient-to-r ${getThemeHeaderClass(themeColor)} text-white p-4 shadow-lg sticky top-0 z-40`}>
          <div className="container mx-auto flex justify-between items-center">
            <div className="flex items-center gap-4">
              <button onClick={() => setIsDrawerOpen(true)} className="p-2 rounded-full bg-white bg-opacity-20 hover:bg-opacity-30">
                <Menu className="w-6 h-6" />
              </button>
              <h1 className="text-2xl sm:text-3xl font-bold">Health Mitra</h1>
            </div>
            {isAuthenticated && (
              <button onClick={handleLogout} className="p-2 rounded-full bg-white bg-opacity-20 hover:bg-opacity-30">
                <LogOut className="w-5 h-5" />
              </button>
            )}
          </div>
        </header>

        <main className="flex-grow container mx-auto md:p-6">{renderPage()}</main>

        {showModal && <CustomModal content={modalContent} onConfirm={modalAction} onCancel={closeCustomModal} />}
      </div>
    </AppContext.Provider>
  );
};

export default App;

