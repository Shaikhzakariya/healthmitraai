import React, { useState, useEffect } from 'react';
import { UserPlus, Check, CheckCircle, User, Star, Crown, Phone, Mail, ArrowRight, ShieldAlert, Lock, MapPin, Globe, AlertTriangle, Loader2, Link as LinkIcon } from 'lucide-react';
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

// --- PlanCard Component (Improved Selection) ---
const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (
    <div
        onClick={onClick}
        role="button"
        className={`relative w-full p-4 rounded-xl border-2 cursor-pointer transition-all duration-200 ${
            selected 
                ? 'border-purple-600 bg-purple-50 ring-2 ring-purple-200 shadow-md transform scale-[1.01]' 
                : 'border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50'
        }`}
    >
        {selected && (
            <div className="absolute -top-2 -right-2 w-6 h-6 bg-purple-600 rounded-full flex items-center justify-center border-2 border-white shadow-sm z-10">
                <Check className="w-3.5 h-3.5 text-white" />
            </div>
        )}
        <div className="flex items-center justify-between mb-2">
            <div className="flex items-center">
                {Icon && (
                    <div className={`p-2 rounded-lg mr-3 ${selected ? 'bg-purple-200 text-purple-700' : 'bg-gray-100 text-gray-500'}`}>
                        <Icon className="w-5 h-5" />
                    </div>
                )}
                <h3 className={`text-lg font-bold ${selected ? 'text-purple-900' : 'text-gray-700'}`}>{title}</h3>
            </div>
            {selected && <span className="text-xs font-bold text-purple-600 bg-purple-100 px-2 py-1 rounded-full">Selected</span>}
        </div>
        <p className="text-sm font-medium text-purple-600 mb-2 pl-1">
            Max {tokens.toLocaleString()} AI Tokens
        </p>
        <ul className="text-xs text-gray-500 space-y-1 pl-1">
            {features.map((f, i) => (
                <li key={i} className="flex items-center space-x-2">
                    <div className="w-1 h-1 rounded-full bg-gray-400"></div>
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
    const [statusMsg, setStatusMsg] = useState(''); 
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
                    'callback': (response) => { /* reCAPTCHA solved */ },
                    'expired-callback': () => setError("Recaptcha expired. Please refresh.")
                });
            }
        };
        const timer = setTimeout(initRecaptcha, 500);
        return () => clearTimeout(timer);
    }, [auth]);

    // --- NEW: Existence Checks ---
    const checkUserExists = async (emailToCheck, phoneToCheck) => {
        setStatusMsg("Checking database...");
        try {
            const signInMethods = await fetchSignInMethodsForEmail(auth, emailToCheck);
            if (signInMethods.length > 0) {
                throw new Error("This email is already registered. Please login.");
            }
        } catch (err) {
            if (err.message.includes("already registered")) throw err;
            // Ignore other errors (like protection ON)
        }

        try {
            const usersRef = collection(db, "users");
            const q = query(usersRef, where("phone", "==", phoneToCheck));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                throw new Error("This phone number is already linked to an account.");
            }
        } catch (err) {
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
            await checkUserExists(email, sanitizedPhone);

            if (!window.recaptchaVerifier) {
                window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', { 'size': 'invisible' });
            }
            
            const appVerifier = window.recaptchaVerifier;
            setStatusMsg("Sending SMS Code...");
            const confirmation = await signInWithPhoneNumber(auth, sanitizedPhone, appVerifier);
            setConfirmationResult(confirmation);
            setOtpSent(true); 
            setStatusMsg('');
        } catch (err) {
            console.error("Process Error:", err);
            let msg = err.message || "Failed to process request.";
            if (err.code === 'auth/invalid-phone-number') msg = "Invalid phone number.";
            else if (err.code === 'auth/invalid-app-credential') setShowDomainHelp(true);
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
        setStatusMsg("Verifying SMS Code...");
        setLoading(true);

        try {
            // A. Verify Phone OTP
            const result = await confirmationResult.confirm(otp);
            const user = result.user;
            
            setStatusMsg("Finalizing Account...");
            
            // B. Link Email Credentials
            const emailCredential = EmailAuthProvider.credential(email, password);
            await linkWithCredential(user, emailCredential);
            
            // C. Update Profile
            await updateProfile(user, { displayName: name });

            // D. Save to Firestore (Ensure PLAN is saved correctly)
            console.log("Saving Plan:", plan); // Debug
            await setDoc(doc(db, "users", user.uid), {
                name: name,
                email: email,
                phone: user.phoneNumber,
                city: city,
                plan: plan, // Explicitly using state 'plan'
                createdAt: new Date().toISOString(),
                emailVerified: false // Flag for UI
            });

            // E. Send Email Link (Not OTP Code, but Verification Link)
            setStatusMsg("Sending Email Link...");
            try {
                await sendEmailVerification(user);
            } catch (emailErr) {
                console.warn("Email sending failed:", emailErr);
                // Don't block registration success, just warn
            }

            setVerificationSent(true);
        } catch (err) {
            console.error("Registration Error:", err);
            if (err.code === 'auth/invalid-verification-code') setError("Invalid SMS Code.");
            else if (err.code === 'auth/email-already-in-use') setError("Email already used.");
            else if (err.code === 'auth/credential-already-in-use') setError("Phone/Email already linked.");
            else setError("Error: " + err.message);
        } finally {
            setLoading(false);
            setStatusMsg('');
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md mx-auto">
                <div className="flex justify-between items-center text-xs text-gray-400 mb-2 px-2">
                    <span>Active: {currentDomain}</span>
                    <span>Secure Registration</span>
                </div>

                <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                    
                    {/* --- SUCCESS STATE --- */}
                    {verificationSent ? (
                        <div className="text-center animate-fade-in">
                            <div className="relative inline-block">
                                <CheckCircle className="w-20 h-20 text-green-600 mx-auto mb-4" />
                                <div className="absolute bottom-4 right-0 bg-white rounded-full p-1 border border-green-100 shadow-sm">
                                    <Mail className="w-6 h-6 text-blue-500" />
                                </div>
                            </div>
                            
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">
                                Account Created!
                            </h2>
                            
                            <div className="bg-gray-50 rounded-lg p-4 mb-6 border border-gray-100">
                                <div className="flex justify-between text-sm mb-2 border-b border-gray-200 pb-2">
                                    <span className="text-gray-500">Plan Selected:</span>
                                    <span className="font-bold text-purple-600 uppercase tracking-wider">{plan}</span>
                                </div>
                                <div className="flex justify-between text-sm">
                                    <span className="text-gray-500">Phone Status:</span>
                                    <span className="font-bold text-green-600 flex items-center">
                                        <Check className="w-3 h-3 mr-1" /> Verified
                                    </span>
                                </div>
                            </div>

                            <div className="bg-blue-50 border border-blue-100 p-4 rounded-xl mb-6 text-left">
                                <h4 className="font-bold text-blue-800 flex items-center mb-1">
                                    <LinkIcon className="w-4 h-4 mr-2" />
                                    One Last Step:
                                </h4>
                                <p className="text-sm text-blue-700">
                                    We sent a <strong>Verification Link</strong> to <span className="font-semibold">{email}</span>.
                                    <br/>
                                    Please check your inbox (and spam) and click the link to fully activate your email features.
                                </p>
                            </div>

                            <button 
                                onClick={() => onNavigate('login')} 
                                className="w-full bg-gray-900 text-white p-3 rounded-xl shadow-lg hover:bg-black transition-all duration-300 font-bold"
                            >
                                Go to Login
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* --- HEADER --- */}
                            <div className="text-center mb-6">
                                <h2 className="text-3xl font-bold text-gray-900 tracking-tight">
                                    Create Account
                                </h2>
                                <p className="text-gray-500 mt-2 text-sm">
                                    {otpSent ? "Enter the code sent to your phone" : "Start your AI journey today"}
                                </p>
                            </div>

                            {/* --- STATUS --- */}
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
                                    {showDomainHelp && (
                                        <div className="mt-3 text-xs bg-white p-3 rounded border border-red-200 text-gray-700 w-full">
                                            <p className="font-semibold text-red-600 mb-1">Setup Check:</p>
                                            <p>Go to Firebase Console &gt; Auth &gt; Settings and ensure your domain is authorized.</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* --- FORM --- */}
                            <form onSubmit={otpSent ? handleRegister : handleSendOtp} className="space-y-5">
                                
                                {/* --- STEP 1: DETAILS (Hidden during OTP) --- */}
                                <div className={`space-y-4 transition-all duration-300 ${otpSent ? 'hidden' : 'block'}`}>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="relative group">
                                            <User className="absolute left-3 top-3.5 w-4 h-4 text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                                            <input
                                                type="text"
                                                value={name}
                                                onChange={(e) => setName(e.target.value)}
                                                placeholder="Full Name"
                                                className="w-full pl-9 p-3 text-sm rounded-xl bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition-all"
                                            />
                                        </div>
                                        <div className="relative group">
                                            <MapPin className="absolute left-3 top-3.5 w-4 h-4 text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                                            <input
                                                type="text"
                                                value={city}
                                                onChange={(e) => setCity(e.target.value)}
                                                placeholder="City"
                                                className="w-full pl-9 p-3 text-sm rounded-xl bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition-all"
                                            />
                                        </div>
                                    </div>

                                    <div className="relative group">
                                        <Mail className="absolute left-3 top-3.5 w-4 h-4 text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                                        <input
                                            type="email"
                                            value={email}
                                            onChange={(e) => setEmail(e.target.value)}
                                            placeholder="Email Address"
                                            className="w-full pl-9 p-3 text-sm rounded-xl bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition-all"
                                        />
                                    </div>
                                    
                                    <div className="relative group">
                                        <Phone className="absolute left-3 top-3.5 w-4 h-4 text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value)}
                                            placeholder="Phone (+91...)"
                                            className="w-full pl-9 p-3 text-sm rounded-xl bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition-all"
                                        />
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="relative group">
                                            <Lock className="absolute left-3 top-3.5 w-4 h-4 text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                                            <input
                                                type="password"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                placeholder="Password"
                                                className="w-full pl-9 p-3 text-sm rounded-xl bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition-all"
                                            />
                                        </div>
                                        <div className="relative group">
                                            <Lock className="absolute left-3 top-3.5 w-4 h-4 text-gray-400 group-focus-within:text-purple-500 transition-colors" />
                                            <input
                                                type="password"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                placeholder="Confirm"
                                                className="w-full pl-9 p-3 text-sm rounded-xl bg-gray-50 border border-gray-200 focus:ring-2 focus:ring-purple-500 focus:bg-white outline-none transition-all"
                                            />
                                        </div>
                                    </div>

                                    {/* --- PLAN SELECTION --- */}
                                    <div className="pt-2">
                                        <label className="block text-xs font-bold text-gray-500 uppercase tracking-wide mb-2 pl-1">
                                            Choose Membership
                                        </label>
                                        <div className="grid grid-cols-1 gap-3">
                                            <PlanCard
                                                title="Basic"
                                                tokens={100000}
                                                features={["Core Features", "Standard Support"]}
                                                selected={plan === 'Basic'}
                                                onClick={() => setPlan('Basic')}
                                                icon={User} 
                                            />
                                            <PlanCard
                                                title="Premium"
                                                tokens={250000}
                                                features={["Priority Access", "Advanced Tools"]}
                                                selected={plan === 'Premium'}
                                                onClick={() => setPlan('Premium')}
                                                icon={Crown}
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* --- STEP 2: OTP ENTRY --- */}
                                {otpSent && (
                                    <div className="animate-fade-in">
                                        <div className="bg-purple-50 p-6 rounded-xl border border-purple-100 mb-4">
                                            <h3 className="text-center font-bold text-purple-900 mb-1">Verify Phone Number</h3>
                                            <p className="text-center text-xs text-gray-500 mb-4">
                                                We sent a code to <span className="font-bold text-gray-900">{phone}</span>
                                            </p>
                                            
                                            <div className="flex justify-center mb-4">
                                                <input
                                                    type="text"
                                                    value={otp}
                                                    onChange={(e) => setOtp(e.target.value)}
                                                    placeholder="123456"
                                                    className="w-48 p-3 text-center text-2xl tracking-[0.4em] font-bold rounded-xl bg-white border-2 border-purple-200 focus:border-purple-500 focus:ring-4 focus:ring-purple-100 outline-none transition-all"
                                                    maxLength={6}
                                                    autoFocus
                                                />
                                            </div>
                                            
                                            <div className="text-center">
                                                <button 
                                                    type="button" 
                                                    onClick={() => setOtpSent(false)} 
                                                    className="text-xs text-gray-500 hover:text-purple-600 hover:underline transition-colors"
                                                >
                                                    Incorrect number? Go back
                                                </button>
                                            </div>
                                        </div>

                                        <div className="bg-blue-50 p-3 rounded-lg border border-blue-100 flex items-start">
                                            <Mail className="w-4 h-4 text-blue-500 mt-0.5 mr-2 flex-shrink-0" />
                                            <p className="text-xs text-blue-700">
                                                <strong>Note:</strong> After phone verification, we will send a confirmation link to your email <strong>{email}</strong>.
                                            </p>
                                        </div>
                                    </div>
                                )}
                                
                                {/* --- MAIN ACTION BUTTON --- */}
                                <button
                                    type="submit"
                                    disabled={loading}
                                    className={`w-full flex items-center justify-center p-4 rounded-xl shadow-lg transition-all duration-300 transform font-bold text-white text-lg ${
                                        loading 
                                            ? 'bg-gray-400 cursor-not-allowed scale-100' 
                                            : 'bg-gray-900 hover:bg-black active:scale-95'
                                    }`}
                                >
                                    {loading ? (
                                        <span className="flex items-center">
                                            <Loader2 className="w-5 h-5 mr-2 animate-spin" /> 
                                            Processing...
                                        </span>
                                    ) : (
                                        <>
                                            {otpSent ? 'Confirm & Create Account' : 'Continue'}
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
                                    className="font-bold text-gray-900 hover:underline"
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
