import React, { useState, useEffect } from 'react';
import { UserPlus, Check, CheckCircle, User, Star, Crown, Phone, Mail, ArrowRight, ShieldAlert, Lock, MapPin, Globe, AlertTriangle } from 'lucide-react';
// Import Firebase SDKs
import { 
    getAuth, 
    signInWithPhoneNumber, 
    RecaptchaVerifier, 
    updateProfile,
    linkWithCredential, 
    EmailAuthProvider
} from "firebase/auth";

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
    const [showDomainHelp, setShowDomainHelp] = useState(false); // New state for targeted help
    const [loading, setLoading] = useState(false);
    const [verificationSent, setVerificationSent] = useState(false); // Success state
    const [otpSent, setOtpSent] = useState(false); // Phase 2: OTP Entry
    const [confirmationResult, setConfirmationResult] = useState(null); // Stores Firebase phone auth result

    const auth = getAuth(); // Initialize Auth

    // --- Firebase Recaptcha Setup ---
    useEffect(() => {
        // Capture current domain for debugging
        setCurrentDomain(window.location.hostname);

        const initRecaptcha = () => {
            const container = document.getElementById('recaptcha-container');
            
            if (container) {
                // Clear any existing verifier to prevent conflicts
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

        // Delay init slightly to ensure DOM is ready
        const timer = setTimeout(initRecaptcha, 500);

        return () => {
            clearTimeout(timer);
            if (window.recaptchaVerifier) {
                try { window.recaptchaVerifier.clear(); } catch (e) {}
                window.recaptchaVerifier = null;
            }
        };
    }, [auth]);

    // --- Validation ---
    const validateFields = () => {
        if (!name.trim() || !city.trim() || !email.trim() || !phone.trim()) {
            setError("Please fill in all fields.");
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
        
        // Improved sanitization: remove spaces, dashes, AND PARENTHESES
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
        setShowDomainHelp(false);
        
        if (!validateFields()) return;

        setLoading(true);

        try {
            if (!window.recaptchaVerifier) {
                // Try to re-init if missing
                try {
                    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
                        'size': 'invisible'
                    });
                } catch (e) {
                    throw new Error("Recaptcha could not be initialized. Please refresh.");
                }
            }
            
            const appVerifier = window.recaptchaVerifier;
            // Sanitize again before sending
            const sanitizedPhone = phone.replace(/[\s-()]/g, '');

            // Initiate Phone Auth
            const confirmation = await signInWithPhoneNumber(auth, sanitizedPhone, appVerifier);
            setConfirmationResult(confirmation);
            setOtpSent(true); 
            setError('');
        } catch (err) {
            console.error("Phone Auth Error:", err);
            let msg = "Failed to send SMS.";
            
            if (err.code === 'auth/invalid-phone-number') {
                msg = "Invalid phone number. Check country code (e.g. +1) and length.";
            } else if (err.code === 'auth/too-many-requests') {
                msg = "Too many attempts. Try again later.";
            } else if (err.code === 'auth/invalid-app-credential') {
                msg = "Configuration blocked by Firebase. See solution below.";
                setShowDomainHelp(true); // Trigger the help box
            } else if (err.message && err.message.includes("Recaptcha")) {
                msg = err.message;
            }
            
            setError(msg);
            
            if (window.recaptchaVerifier) {
                try { window.recaptchaVerifier.clear(); } catch(e) {}
                window.recaptchaVerifier = null;
            }
        } finally {
            setLoading(false);
        }
    };

    // 2. Verify OTP & Link Email
    const handleRegister = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const result = await confirmationResult.confirm(otp);
            const user = result.user;
            const emailCredential = EmailAuthProvider.credential(email, password);
            await linkWithCredential(user, emailCredential);
            await updateProfile(user, { displayName: name });
            setVerificationSent(true);
        } catch (err) {
            console.error("Registration Error:", err);
            if (err.code === 'auth/invalid-verification-code') {
                setError("Invalid OTP code.");
            } else if (err.code === 'auth/email-already-in-use') {
                setError("This email is already associated with another account.");
            } else if (err.code === 'auth/credential-already-in-use') {
                setError("This email is already linked to another user.");
            } else {
                setError("Registration failed: " + err.message);
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md mx-auto">
                
                {/* --- CONFIG INFO --- */}
                <div className="flex justify-between items-center text-xs text-gray-400 mb-2 px-2">
                    <span>Active: {currentDomain}</span>
                    <span>Firebase Auth</span>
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
                                Your account has been verified and created successfully. You can now login using either your email or phone number.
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
                                    {otpSent ? "Verify your phone to finish" : "Join us with Email & Phone"}
                                </p>
                            </div>

                            {/* --- ERROR DISPLAY --- */}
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
                                                How to fix for development:
                                            </p>
                                            <p className="mb-2">Your browser's preview environment is blocking the security check.</p>
                                            <ol className="list-decimal pl-4 space-y-1">
                                                <li>Go to <strong>Firebase Console &gt; Auth &gt; Sign-in method</strong>.</li>
                                                <li>Edit <strong>Phone</strong> provider.</li>
                                                <li>Open <strong>"Phone numbers for testing"</strong>.</li>
                                                <li>Add: <code>+1 555 555 5555</code> (Code: <code>123456</code>).</li>
                                                <li>Retry here with that number.</li>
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
                                            placeholder="Phone Number (+1234567890)"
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

                                {/* --- OTP SECTION (Visible only after sending) --- */}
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
                                        <button 
                                            type="button" 
                                            onClick={() => setOtpSent(false)} 
                                            className="w-full text-sm text-gray-500 hover:text-purple-600 underline"
                                        >
                                            Incorrect number? Edit details
                                        </button>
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
                                            {otpSent ? 'Verify & Complete Registration' : 'Send Verification Code'}
                                            {!loading && <ArrowRight className="w-5 h-5 ml-2" />}
                                        </>
                                    )}
                                </button>
                            </form>
                            
                            {/* --- MOVED RECAPTCHA CONTAINER --- */}
                            {/* Placed here so it is never hidden by CSS or unmounted by conditional rendering */}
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