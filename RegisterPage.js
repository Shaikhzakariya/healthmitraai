import React, { useState, useEffect } from 'react';
import { UserPlus, Check, CheckCircle, User, Star, Crown, Phone, Mail, ArrowRight, ShieldAlert, Lock, MapPin, Globe, AlertTriangle, Loader2 } from 'lucide-react';
// Import Firebase SDKs
import { 
    getAuth, 
    signInWithPhoneNumber, 
    RecaptchaVerifier, 
    updateProfile,
    linkWithCredential, 
    EmailAuthProvider,
    fetchSignInMethodsForEmail,
    sendEmailVerification
} from "firebase/auth";
import { 
    getFirestore, 
    collection, 
    query, 
    where, 
    getDocs,
    setDoc,
    doc
} from "firebase/firestore";

// --- PlanCard Component (Unchanged) ---
const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (
    <div
        onClick={onClick}
        className={`relative w-full p-5 rounded-xl border-2 cursor-pointer transition-all duration-300 ${
            selected 
                ? 'border-purple-500 bg-purple-50 shadow-md' 
                : 'border-gray-300 bg-white hover:bg-gray-50'
        }`}
    >
        {selected && (
            <div className="absolute -top-3 -right-3 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center border-2 border-white">
                <Check className="w-4 h-4 text-white" />
            </div>
        )}
        <div className="flex items-center mb-3">
            {Icon && (
                <div className="bg-purple-100 p-2 rounded-full mr-3">
                    <Icon className="w-5 h-5 text-purple-600" />
                </div>
            )}
            <h3 className="text-lg font-bold text-gray-900">{title}</h3>
        </div>
        <p className="text-sm font-medium text-purple-600 mb-3">
            Max {tokens.toLocaleString()} AI Tokens
        </p>
        <ul className="text-xs text-gray-600 space-y-2">
            {features.map((f, i) => (
                <li key={i} className="flex items-start space-x-2">
                    <Check className="w-3 h-3 text-green-600 flex-shrink-0 mt-0.5" />
                    <span>{f}</span>
                </li>
            ))}
        </ul>
    </div>
);

const RegisterPage = ({ onNavigate }) => {
    // --- State Management ---
    const [plan, setPlan] = useState('Basic');
    const [currentDomain, setCurrentDomain] = useState('');
    
    // Form Fields
    const [name, setName] = useState('');
    const [city, setCity] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [otp, setOtp] = useState('');
    
    // Status & Feedback
    const [error, setError] = useState('');
    const [statusMsg, setStatusMsg] = useState(''); // To show "Checking email..."
    const [showDomainHelp, setShowDomainHelp] = useState(false);
    const [loading, setLoading] = useState(false);
    const [verificationSent, setVerificationSent] = useState(false);
    const [otpSent, setOtpSent] = useState(false);
    const [confirmationResult, setConfirmationResult] = useState(null);

    const auth = getAuth();
    const db = getFirestore();

    // --- Firebase Recaptcha Setup ---
    useEffect(() => {
        setCurrentDomain(window.location.hostname);

        const initRecaptcha = () => {
            const container = document.getElementById('recaptcha-container');
            if (container) {
                if (window.recaptchaVerifier) {
                    try { window.recaptchaVerifier.clear(); } catch (e) {}
                    window.recaptchaVerifier = null;
                }
                window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
                    'size': 'invisible',
                    'callback': (response) => {
                        // reCAPTCHA solved
                    },
                    'expired-callback': () => {
                        setError("Recaptcha expired. Please refresh.");
                    }
                });
            }
        };

        const timer = setTimeout(initRecaptcha, 500);
        return () => {
            clearTimeout(timer);
            if (window.recaptchaVerifier) {
                try { window.recaptchaVerifier.clear(); } catch (e) {}
                window.recaptchaVerifier = null;
            }
        };
    }, [auth]);

    // --- NEW: Existence Checks ---
    const checkUserExists = async (emailToCheck, phoneToCheck) => {
        setStatusMsg("Checking database...");
        
        // 1. Check Email in Firebase Auth
        try {
            const signInMethods = await fetchSignInMethodsForEmail(auth, emailToCheck);
            if (signInMethods.length > 0) {
                throw new Error("This email is already registered. Please login.");
            }
        } catch (err) {
            // If error is strictly about existence, throw it. 
            // Note: If 'Email enumeration protection' is ON in console, this always returns empty []
            if (err.message.includes("already registered")) throw err;
            console.warn("Email check warning:", err);
        }

        // 2. Check Phone in Firestore 'users' collection
        // Assuming you store users in a collection named 'users'
        // WARNING: This requires a Firestore Index if your collection is large, 
        // and appropriate Security Rules to allow querying.
        try {
            const usersRef = collection(db, "users");
            const q = query(usersRef, where("phone", "==", phoneToCheck));
            const querySnapshot = await getDocs(q);
            
            if (!querySnapshot.empty) {
                throw new Error("This phone number is already linked to an account.");
            }
        } catch (err) {
            console.error("Firestore Check Error:", err);
            // If checking fails (e.g. permission denied), we might warn or proceed 
            // depending on strictness. Here we proceed but log it.
            if (err.message.includes("already linked")) throw err;
        }
        
        setStatusMsg("");
    };

    // --- Validation ---
    const validateFields = () => {
        if (!name.trim() || !city.trim() || !email.trim() || !phone.trim()) {
            setError("Please fill in all fields.");
            return false;
        }
        
        // Email Regex
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            setError("Please enter a valid email address.");
            return false;
        }

        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return false;
        }
        if (password.length < 6) {
            setError("Password must be at least 6 characters.");
            return false;
        }
        
        const sanitizedPhone = phone.replace(/[\s-()]/g, '');
        const phoneRegex = /^\+[1-9]\d{6,14}$/;
        
        if (!phoneRegex.test(sanitizedPhone)) {
            setError("Enter valid phone number with country code (e.g., +15555555555).");
            return false;
        }
        return true;
    };

    // 1. Send OTP (Start Registration)
    const handleSendOtp = async (e) => {
        e.preventDefault();
        setError('');
        setStatusMsg('');
        setShowDomainHelp(false);
        
        if (!validateFields()) return;

        setLoading(true);
        const sanitizedPhone = phone.replace(/[\s-()]/g, '');

        try {
            // STEP 1: Check if Email/Phone exists in DB/Auth
            await checkUserExists(email, sanitizedPhone);

            // STEP 2: Initialize Recaptcha if needed
            if (!window.recaptchaVerifier) {
                try {
                    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
                        'size': 'invisible'
                    });
                } catch (e) {
                    throw new Error("Recaptcha could not be initialized. Please refresh.");
                }
            }
            
            const appVerifier = window.recaptchaVerifier;

            // STEP 3: Send Phone OTP
            setStatusMsg("Sending OTP to phone...");
            const confirmation = await signInWithPhoneNumber(auth, sanitizedPhone, appVerifier);
            setConfirmationResult(confirmation);
            setOtpSent(true); 
            setStatusMsg('');
        } catch (err) {
            console.error("Process Error:", err);
            let msg = "Failed to process request.";
            
            if (err.message) {
                msg = err.message;
            }
            
            if (err.code === 'auth/invalid-phone-number') {
                msg = "Invalid phone number.";
            } else if (err.code === 'auth/too-many-requests') {
                msg = "Too many attempts. Try again later.";
            } else if (err.code === 'auth/invalid-app-credential') {
                msg = "Configuration blocked. Check domain settings.";
                setShowDomainHelp(true);
            }
            
            setError(msg);
            
            if (window.recaptchaVerifier) {
                try { window.recaptchaVerifier.clear(); } catch(e) {}
                window.recaptchaVerifier = null;
            }
        } finally {
            setLoading(false);
            setStatusMsg('');
        }
    };

    // 2. Verify OTP & Create User
    const handleRegister = async (e) => {
        e.preventDefault();
        setError('');
        setStatusMsg("Verifying OTP...");
        setLoading(true);

        try {
            // 1. Verify Phone OTP
            const result = await confirmationResult.confirm(otp);
            const user = result.user;
            
            setStatusMsg("Linking Email...");
            
            // 2. Link Email/Password credential
            const emailCredential = EmailAuthProvider.credential(email, password);
            await linkWithCredential(user, emailCredential);
            
            // 3. Update Profile
            await updateProfile(user, { displayName: name });

            // 4. Save extra data to Firestore
            // Important: We save phone here so our checkUserExists works for future users
            await setDoc(doc(db, "users", user.uid), {
                name: name,
                email: email,
                phone: user.phoneNumber, // format: +1234567890
                city: city,
                plan: plan,
                createdAt: new Date().toISOString()
            });

            // 5. Send Email Verification (Since we can't send OTP code easily without backend)
            setStatusMsg("Sending Email Verification...");
            await sendEmailVerification(user);

            setVerificationSent(true);
        } catch (err) {
            console.error("Registration Error:", err);
            if (err.code === 'auth/invalid-verification-code') {
                setError("Invalid OTP code.");
            } else if (err.code === 'auth/email-already-in-use') {
                setError("This email is already associated with another account.");
            } else if (err.code === 'auth/credential-already-in-use') {
                setError("This email/phone is already linked to another user.");
            } else {
                setError("Registration failed: " + err.message);
            }
        } finally {
            setLoading(false);
            setStatusMsg('');
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md mx-auto">
                
                {/* --- CONFIG INFO --- */}
                <div className="flex justify-between items-center text-xs text-gray-400 mb-2 px-2">
                    <span>Active: {currentDomain}</span>
                    <span>Secure Registration</span>
                </div>

                <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                    
                    {/* --- SUCCESS STATE --- */}
                    {verificationSent ? (
                        <div className="text-center animate-fade-in">
                            <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
                            <h2 className="text-2xl font-bold text-green-700 mb-3">
                                Registration Complete!
                            </h2>
                            <p className="text-gray-600 mb-6">
                                Your account is created. We've sent a verification link to <strong>{email}</strong>.
                                <br/><br/>
                                You can now login.
                            </p>
                            <button 
                                onClick={() => onNavigate('login')} 
                                className="w-full bg-purple-600 text-white p-3 rounded-xl shadow-lg hover:bg-purple-700 transition-all duration-300 font-bold"
                            >
                                Go to Login
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* --- HEADER --- */}
                            <div className="text-center mb-6">
                                <div className="flex justify-center mb-4">
                                    <div className="bg-green-100 p-4 rounded-full">
                                        <UserPlus className="w-10 h-10 text-green-600" />
                                    </div>
                                </div>
                                <h2 className="text-3xl font-bold text-gray-900 tracking-tight">
                                    Create Account
                                </h2>
                                <p className="text-gray-500 mt-2">
                                    {otpSent ? "Verify your phone" : "Join us with Email & Phone"}
                                </p>
                            </div>

                            {/* --- ERROR & STATUS DISPLAY --- */}
                            {statusMsg && (
                                <div className="flex items-center justify-center bg-blue-50 text-blue-700 p-3 rounded-lg mb-4 text-sm animate-pulse">
                                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                    {statusMsg}
                                </div>
                            )}

                            {error && (
                                <div className="flex flex-col items-start bg-red-50 border border-red-200 text-red-700 p-3 rounded-lg mb-6 text-sm break-all">
                                    <div className="flex items-center">
                                        <ShieldAlert className="w-5 h-5 mr-2 flex-shrink-0" />
                                        <span className="font-bold">{error}</span>
                                    </div>
                                    
                                    {/* --- DOMAIN HELP BOX --- */}
                                    {showDomainHelp && (
                                        <div className="mt-3 text-xs bg-white p-3 rounded border border-red-200 text-gray-700 w-full">
                                            <p className="font-semibold text-red-600 mb-1 flex items-center">
                                                <AlertTriangle className="w-3 h-3 mr-1"/>
                                                Setup required:
                                            </p>
                                            <ol className="list-decimal pl-4 space-y-1">
                                                <li>Go to Firebase Console &gt; Auth.</li>
                                                <li>Add Phone 'Test Number'.</li>
                                                <li>Ensure domain is whitelisted.</li>
                                            </ol>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* --- FORM --- */}
                            <form onSubmit={otpSent ? handleRegister : handleSendOtp} className="space-y-4">
                                
                                {/* Personal Info Group */}
                                <div className={`space-y-4 transition-all duration-300 ${otpSent ? 'opacity-50 pointer-events-none hidden' : 'block'}`}>
                                    <div className="grid grid-cols-1 gap-4">
                                        <div className="relative">
                                            <User className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                                            <input
                                                type="text"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                placeholder="Full Name"
                                                className="w-full pl-10 p-3 rounded-xl bg-gray-50 border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none"
                                            />
                                        </div>
                                        <div className="relative">
                                            <MapPin className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                                            <input
                                                type="text"
                                                value={city}
                                                onChange={(e) => setCity(e.target.value)}
                                                placeholder="City"
                                                className="w-full pl-10 p-3 rounded-xl bg-gray-50 border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none"
                                            />
                                        </div>
                                    </div>

                                    {/* Contact Group */}
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="Email Address"
                                            className="w-full pl-10 p-3 rounded-xl bg-gray-50 border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none"
                                        />
                                    </div>
                                    
                                    <div className="relative">
                                        <Phone className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder="Phone (+1234567890)"
                                            className="w-full pl-10 p-3 rounded-xl bg-gray-50 border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none"
                                        />
                                    </div>

                                    {/* Password Group */}
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="relative">
                                            <Lock className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                                            <input
                                                type="password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                placeholder="Password"
                                                className="w-full pl-10 p-3 rounded-xl bg-gray-50 border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none"
                                            />
                                        </div>
                                        <div className="relative">
                                            <Lock className="absolute left-3 top-3.5 w-5 h-5 text-gray-400" />
                                            <input
                                                type="password"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                placeholder="Confirm"
                                                className="w-full pl-10 p-3 rounded-xl bg-gray-50 border border-gray-300 focus:ring-2 focus:ring-purple-500 outline-none"
                                            />
                                        </div>
                                    </div>

                                    {/* Plan Selection */}
                                    <div className="pt-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-2">
                                            Select Plan
                                        </label>
                                        <div className="grid grid-cols-1 gap-3 max-h-40 overflow-y-auto pr-1 custom-scrollbar">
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
                                                features={["AI Assistant", "Meal Planner"]}
                                                selected={plan === 'Premium'}
                                                onClick={() => setPlan('Premium')}
                                                icon={Star}
                                            />
                                        </div>
                                    </div>
                                    
                                </div>

                                {/* --- OTP SECTION --- */}
                                {otpSent && (
                                    <div className="animate-fade-in bg-purple-50 p-6 rounded-xl border border-purple-100">
                                        <h3 className="text-center font-semibold text-purple-900 mb-2">Verification Code</h3>
                                        <p className="text-center text-sm text-gray-600 mb-4">
                                            Enter the 6-digit code sent to <br/>
                                            <span className="font-bold text-gray-900">{phone}</span>
                                        </p>
                                        <input
                                            type="text"
                                            value={otp}
                                            onChange={(e) => setOtp(e.target.value)}
                                            placeholder="000000"
                                            className="w-full p-4 text-center text-3xl tracking-[0.5em] font-bold rounded-xl bg-white border border-purple-300 focus:ring-2 focus:ring-purple-500 outline-none mb-4"
                                            maxLength={6}
                                            autoFocus
                                        />
                                        <div className="text-center">
                                            <button 
                                                type="button" 
                                                onClick={() => setOtpSent(false)} 
                                                className="text-sm text-gray-500 hover:text-purple-600 underline"
                                            >
                                                Change Phone / Resend
                                            </button>
                                        </div>
                                    </div>
                                )}
                                
                                {/* --- SUBMIT BUTTON --- */}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className={`w-full flex items-center justify-center p-3.5 rounded-xl shadow-lg transition-all duration-300 transform hover:scale-[1.02] active:scale-95 font-bold text-white text-lg ${
                                        loading 
                                            ? 'bg-gray-400 cursor-not-allowed' 
                                            : 'bg-gradient-to-r from-green-600 to-teal-500 hover:from-green-700 hover:to-teal-600'
                                    }`}
                                >
                                    {loading ? 'Processing...' : (
                                        <>
                                            {otpSent ? 'Verify & Register' : 'Validate & Send OTP'}
                                            {!loading && <ArrowRight className="w-5 h-5 ml-2" />}
                                        </>
                                    )}
                                </button>
                            </form>
                            
                            <div id="recaptcha-container"></div>

                            <p className="text-sm text-center text-gray-500 mt-6">
                                Already have an account?{' '}
                                <button 
                                    type="button" 
                                    onClick={() => onNavigate('login')} 
                                    className="font-medium text-purple-600 hover:text-purple-500"
                                >
                                    Sign in
                                </button>
                            </p>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RegisterPage;