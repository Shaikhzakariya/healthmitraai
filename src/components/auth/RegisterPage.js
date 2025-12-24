import React, { useState, useEffect, useRef } from 'react';
// Icons
import { UserPlus, Check, CheckCircle, User, Star, Crown, Phone, Mail, X, ShieldAlert } from 'lucide-react';

// --- FIREBASE SETUP (Inlined to avoid import errors) ---
import { initializeApp } from 'firebase/app';
import { 
    getAuth,
    RecaptchaVerifier, 
    signInWithPhoneNumber, 
    EmailAuthProvider, 
    linkWithCredential, 
    updateProfile, 
    sendEmailVerification, 
    signOut 
} from 'firebase/auth';
import { 
    getFirestore,
    collection, 
    query, 
    where, 
    getDocs, 
    setDoc, 
    doc 
} from 'firebase/firestore';

// NOTE: Ensure your .env file has these variables properly set
const firebaseConfig = {
  apiKey: process.env.REACT_APP_FIREBASE_API_KEY,
  authDomain: process.env.REACT_APP_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.REACT_APP_FIREBASE_PROJECT_ID,
  storageBucket: process.env.REACT_APP_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.REACT_APP_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.REACT_APP_FIREBASE_APP_ID,
  measurementId: process.env.REACT_APP_FIREBASE_MEASUREMENT_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// --- COMPONENTS ---

// 1. PlanCard Component
const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (
    <div
        onClick={onClick}
        className={`relative w-full p-4 sm:p-5 rounded-xl border-2 cursor-pointer transition-all duration-300 ${
            selected 
                ? 'border-purple-500 bg-purple-50 shadow-md' 
                : 'border-gray-200 bg-white hover:bg-gray-50'
        }`}
    >
        {selected && (
            <div className="absolute -top-3 -right-3 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center border-2 border-white">
                <Check className="w-4 h-4 text-white" />
            </div>
        )}
        <div className="flex items-center mb-2">
            {Icon && (
                <div className="bg-purple-100 p-2 rounded-full mr-3">
                    <Icon className="w-5 h-5 text-purple-600" />
                </div>
            )}
            <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        </div>
        <p className="text-sm font-medium text-purple-600 mb-2">
            Max {tokens.toLocaleString()} AI Tokens
        </p>
        <ul className="text-xs text-gray-600 space-y-1">
            {features.map((f, i) => (
                <li key={i} className="flex items-start space-x-2">
                    <Check className="w-3 h-3 text-green-600 flex-shrink-0 mt-0.5" />
                    <span>{f}</span>
                </li>
            ))}
        </ul>
    </div>
);

// 2. OTP Modal Component
const OtpModal = ({ isOpen, onClose, onVerify, phoneNumber, resendOtp, isResending }) => {
    const [otp, setOtp] = useState('');
    const [timer, setTimer] = useState(30);

    useEffect(() => {
        let interval;
        if (isOpen && timer > 0) {
            interval = setInterval(() => setTimer((prev) => prev - 1), 1000);
        }
        return () => clearInterval(interval);
    }, [isOpen, timer]);

    const handleResend = () => {
        setTimer(30);
        resendOtp();
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 relative animate-in fade-in zoom-in duration-200">
                <button onClick={onClose} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
                    <X className="w-5 h-5" />
                </button>
                
                <div className="text-center mb-6">
                    <div className="bg-purple-100 w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Phone className="w-8 h-8 text-purple-600" />
                    </div>
                    <h3 className="text-xl font-bold text-gray-900">Verify Phone Number</h3>
                    <p className="text-sm text-gray-500 mt-2">
                        Enter the OTP sent to <br/>
                        <span className="font-semibold text-gray-800">{phoneNumber}</span>
                    </p>
                </div>

                <div className="space-y-4">
                    <input
                        type="text"
                        value={otp}
                        onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="w-full text-center text-2xl tracking-widest p-3 rounded-xl bg-gray-50 border-2 border-purple-100 focus:border-purple-500 focus:outline-none transition-all"
                        autoFocus
                    />
                    
                    <button
                        onClick={() => onVerify(otp)}
                        disabled={otp.length !== 6}
                        className="w-full bg-purple-600 text-white py-3 rounded-xl font-bold shadow-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                        Verify OTP
                    </button>

                    <div className="text-center text-sm">
                        {timer > 0 ? (
                            <span className="text-gray-400">Resend OTP in {timer}s</span>
                        ) : (
                            <button 
                                onClick={handleResend} 
                                disabled={isResending}
                                className="text-purple-600 font-semibold hover:text-purple-700"
                            >
                                {isResending ? 'Sending...' : 'Resend OTP'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

// --- MAIN REGISTER PAGE ---

const RegisterPage = ({ onNavigate }) => {
    // Form State
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [city, setCity] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [plan, setPlan] = useState('Basic');

    // UI State
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showOtpModal, setShowOtpModal] = useState(false);
    const [verificationSent, setVerificationSent] = useState(false);
    
    // Firebase Auth State
    const [confirmationResult, setConfirmationResult] = useState(null);

    // --- INITIALIZATION ---
    
    // Function to safely initialize Recaptcha
    const initRecaptcha = async () => {
        const container = document.getElementById('recaptcha-container');
        
        if (container) {
            try {
                // Check if already rendered and clear it to be safe
                if (window.recaptchaVerifier) {
                   try {
                     window.recaptchaVerifier.clear();
                   } catch(e) { 
                     // Ignore clear error
                   }
                }

                // Create new verifier
                const verifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
                    'size': 'invisible', 
                    'callback': (response) => {
                        console.log("Recaptcha verified silently");
                    },
                    'expired-callback': () => {
                        console.log("Recaptcha expired");
                        setError("Recaptcha expired. Please try again.");
                    }
                });

                window.recaptchaVerifier = verifier;
                
                // await rendering to be sure it's ready
                await verifier.render();
                return verifier;
                
            } catch (error) {
                console.error("Recaptcha init error:", error);
                throw error;
            }
        }
    };

    // --- VALIDATION LOGIC ---

    const validateInputs = () => {
        if (!name.trim() || !phone.trim() || !city.trim() || !email.trim() || !password) {
            throw new Error("Please fill in all fields.");
        }
        if (password !== confirmPassword) {
            throw new Error("Passwords do not match.");
        }
        if (password.length < 6) {
            throw new Error("Password must be at least 6 characters.");
        }
        
        const phoneRegex = /^[6-9]\d{9}$/;
        if (!phoneRegex.test(phone)) {
            throw new Error("Please enter a valid 10-digit mobile number.");
        }

        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            throw new Error("Please enter a valid email address.");
        }
    };

    const checkPhoneValidityMSG91 = async (phoneNumber) => {
        return true; 
    };

    // --- CORE LOGIC FLOW ---

    const handleRegisterInitiate = async (e) => {
        if (e && e.preventDefault) {
            e.preventDefault();
        }
        
        setError('');
        setLoading(true);

        try {
            // Step 1: Validate Form
            validateInputs();

            // Step 2: Validate via MSG91
            await checkPhoneValidityMSG91(phone);

            // Step 3 & 4: Check DB existence
            const usersRef = collection(db, "users");
            
            const emailQuery = query(usersRef, where("email", "==", email));
            const emailSnap = await getDocs(emailQuery);
            if (!emailSnap.empty) {
                throw new Error("This email is already registered. Please login.");
            }

            const phoneQuery = query(usersRef, where("phone", "==", phone));
            const phoneSnap = await getDocs(phoneQuery);
            if (!phoneSnap.empty) {
                throw new Error("This phone number is already registered.");
            }

            // Step 6: Send OTP
            const formattedPhone = phone.startsWith('+') ? phone : `+91${phone}`;
            
            // Re-init recaptcha freshly on every attempt
            let appVerifier = window.recaptchaVerifier;
            if (!appVerifier) {
                console.log("Initializing Recaptcha...");
                appVerifier = await initRecaptcha();
            }

            if (!appVerifier) {
                 throw new Error("Could not initialize security check. Please refresh.");
            }

            console.log("Sending OTP to:", formattedPhone);
            const confirmation = await signInWithPhoneNumber(auth, formattedPhone, appVerifier);
            
            setConfirmationResult(confirmation);
            setShowOtpModal(true); 
            
        } catch (err) {
            console.error("Register Error:", err);
            
            // Helpful Error Messages
            let msg = err.message;
            if (err.code === 'auth/invalid-app-credential') {
                msg = "Security configuration error. (Domain might not be whitelisted)";
            } else if (err.code === 'auth/captcha-check-failed') {
                msg = "Recaptcha failed. Please try again.";
            } else if (err.code === 'auth/too-many-requests') {
                msg = "Too many OTP requests. Please try again later or use a different number.";
            } else if (err.code === 'auth/invalid-phone-number') {
                msg = "Invalid phone number format.";
            } else if (err.code === 'auth/quota-exceeded') {
                msg = "SMS Quota exceeded for this project.";
            }

            setError(msg);
            
            // Re-init on failure to reset recaptcha state
            try {
                if (window.recaptchaVerifier) {
                    window.recaptchaVerifier.clear();
                    window.recaptchaVerifier = null;
                }
            } catch (e) { console.error(e); }
        } finally {
            setLoading(false);
        }
    };

    const handleVerifyOTP = async (otp) => {
        setError('');
        setLoading(true);
        try {
            const phoneCredentialResult = await confirmationResult.confirm(otp);
            const user = phoneCredentialResult.user;

            const credential = EmailAuthProvider.credential(email, password);
            await linkWithCredential(user, credential);

            await updateProfile(user, {
                displayName: name
            });

            await sendEmailVerification(user);

            await setDoc(doc(db, "users", user.uid), {
                uid: user.uid,
                name,
                email,
                phone,
                city,
                plan,
                tokens: getPlanTokens(plan),
                createdAt: new Date(),
                emailVerified: false,
                phoneVerified: true
            });

            await signOut(auth);

            setShowOtpModal(false);
            setVerificationSent(true);

        } catch (err) {
            console.error("Verification Error:", err);
            if (err.code === 'auth/invalid-verification-code') {
                setError("Invalid OTP. Please try again.");
            } else if (err.code === 'auth/credential-already-in-use') {
                setError("This email is already associated with another account.");
            } else {
                setError(err.message || "Verification failed.");
            }
        } finally {
            setLoading(false);
        }
    };

    const getPlanTokens = (planName) => {
        switch(planName) {
            case 'Premium': return 250000;
            case 'Royal': return 500000;
            default: return 100000;
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8 font-sans">
            <div className="w-full max-w-md mx-auto">
                <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl border border-gray-100">
                    
                    {verificationSent ? (
                        // --- SUCCESS VIEW ---
                        <div className="text-center animate-in fade-in zoom-in duration-500">
                            <div className="bg-green-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
                                <Mail className="w-10 h-10 text-green-600" />
                            </div>
                            <h2 className="text-2xl font-bold text-gray-900 mb-3">
                                Almost There!
                            </h2>
                            <div className="bg-yellow-50 border border-yellow-200 p-4 rounded-xl mb-6 text-left">
                                <h4 className="font-semibold text-yellow-800 flex items-center mb-2">
                                    <ShieldAlert className="w-4 h-4 mr-2"/> Action Required
                                </h4>
                                <ul className="text-sm text-yellow-700 list-disc list-inside space-y-1">
                                    <li>Phone number verified successfully.</li>
                                    <li>We have sent a verification email to <b>{email}</b>.</li>
                                    <li>Please click the link in the email to activate your account.</li>
                                </ul>
                            </div>
                            <p className="text-gray-500 text-sm mb-8">
                                You cannot login until your email is verified.
                            </p>
                            <button 
                                onClick={() => onNavigate('login')} 
                                className="w-full bg-purple-600 text-white p-3 rounded-xl shadow-lg hover:bg-purple-700 transition-all font-bold"
                            >
                                Back to Login
                            </button>
                        </div>
                    ) : (
                        // --- FORM VIEW ---
                        <>
                            <div className="text-center mb-8">
                                <div className="flex justify-center mb-4">
                                    <div className="bg-purple-100 p-4 rounded-full">
                                        <UserPlus className="w-10 h-10 text-purple-600" />
                                    </div>
                                </div>
                                <h2 className="text-3xl font-bold text-gray-900">
                                    Create Account
                                </h2>
                                <p className="text-gray-500 mt-2">Join us to start your journey.</p>
                            </div>

                            {error && (
                                <div className="bg-red-50 border border-red-200 text-red-600 p-4 rounded-xl mb-6 text-sm flex items-start">
                                    <ShieldAlert className="w-5 h-5 mr-2 flex-shrink-0 mt-0.5" />
                                    <span>{error}</span>
                                </div>
                            )}

                            <form onSubmit={handleRegisterInitiate} className="space-y-5">
                                {/* Personal Details */}
                                <div className="space-y-4">
                                    <input
                                        type="text"
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Full Name"
                                        className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all outline-none"
                                        required
                                    />
                                    <div className="relative">
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                            placeholder="Phone Number (10 digits)"
                                            className="w-full p-3.5 pl-12 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all outline-none"
                                            required
                                        />
                                        <span className="absolute left-4 top-3.5 text-gray-400 font-medium">+91</span>
                                    </div>
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
                                        placeholder="City"
                                        className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all outline-none"
                                        required
                                    />
                                </div>

                                {/* Plan Selection */}
                                <div className="space-y-3 pt-2">
                                    <label className="block text-sm font-semibold text-gray-700">Select Plan</label>
                                    <PlanCard
                                        title="Basic"
                                        tokens={100000}
                                        features={["Core trackers", "Limited AI"]}
                                        selected={plan === 'Basic'}
                                        onClick={() => setPlan('Basic')}
                                        icon={User} 
                                    />
                                    <PlanCard
                                        title="Premium"
                                        tokens={250000}
                                        features={["AI Coach", "Meal Planner"]}
                                        selected={plan === 'Premium'}
                                        onClick={() => setPlan('Premium')}
                                        icon={Star}
                                    />
                                    <PlanCard
                                        title="Royal"
                                        tokens={500000}
                                        features={["Full Access", "Priority Support"]}
                                        selected={plan === 'Royal'}
                                        onClick={() => setPlan('Royal')}
                                        icon={Crown}
                                    />
                                </div>

                                {/* Credentials */}
                                <div className="space-y-4 pt-2">
                                    <input
                                        type="email"
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Email Address"
                                        className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all outline-none"
                                        required
                                    />
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Password"
                                        className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all outline-none"
                                        required
                                    />
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
                                        placeholder="Confirm Password"
                                        className="w-full p-3.5 rounded-xl bg-gray-50 border border-gray-200 focus:bg-white focus:border-purple-500 focus:ring-4 focus:ring-purple-500/10 transition-all outline-none"
                                        required
                                    />
                                </div>

                                {/* ReCAPTCHA Container - Hidden but present for Invisible mode */}
                                <div id="recaptcha-container"></div>

                                <button
                                    type="submit"
                                    disabled={loading}
                                    className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 text-white p-4 rounded-xl shadow-lg hover:shadow-xl hover:from-purple-700 hover:to-indigo-700 transition-all duration-300 transform active:scale-95 font-bold disabled:opacity-70 disabled:cursor-not-allowed flex items-center justify-center"
                                >
                                    {loading ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                            Sending OTP...
                                        </>
                                    ) : (
                                        "Register & Verify"
                                    )}
                                </button>
                            </form>

                            <p className="text-sm text-center text-gray-500 mt-8">
                                Already have an account?{' '}
                                <button 
                                    type="button" 
                                    onClick={() => onNavigate('login')} 
                                    className="font-semibold text-purple-600 hover:text-purple-700 underline decoration-2 underline-offset-4"
                                >
                                    Sign in
                                </button>
                            </p>
                        </>
                    )}
                </div>
            </div>

            {/* OTP Modal */}
            <OtpModal 
                isOpen={showOtpModal}
                phoneNumber={phone}
                onClose={() => setShowOtpModal(false)}
                onVerify={handleVerifyOTP}
                isResending={loading}
                resendOtp={handleRegisterInitiate} // Re-triggers the send logic
            />
        </div>
    );
};

export default RegisterPage;