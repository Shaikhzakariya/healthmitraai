import React, { useState } from 'react';
import { 
  UserPlus, Check, User, Star, Crown, 
  Loader2, CheckCircle2, AlertCircle, X, LogIn
} from 'lucide-react';

// --- PlanCard Component ---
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

const RegisterPage = ({ onNavigate, onRegister, onGoogleLogin }) => {
    // --- Form States ---
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [city, setCity] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [plan, setPlan] = useState('Basic');
    
    // --- Verification States ---
    const [otp, setOtp] = useState('');
    const [isOtpSent, setIsOtpSent] = useState(false);
    const [isVerified, setIsVerified] = useState(false);
    const [verificationId, setVerificationId] = useState('');
    
    // --- UI States ---
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [otpLoading, setOtpLoading] = useState(false);

    // --- Reset phone verification ---
    const handleResetPhone = () => {
        setIsVerified(false);
        setIsOtpSent(false);
        setOtp('');
        setVerificationId('');
        setError('');
    };

    // --- Send OTP with pre-existence check ---
    const handleSendOtp = async (e) => {
        e.preventDefault();
        
        if (!phone || phone.length !== 10) {
            setError('Please enter a valid 10-digit phone number.');
            return;
        }
        
        setOtpLoading(true);
        setError('');

        try {
            const checkResponse = await fetch('/.netlify/functions/checkUserExists', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, email: email.trim() || null }),
            });
            
            const checkData = await checkResponse.json();

            if (checkData.exists) {
                setError(checkData.message || 'This phone number or email is already registered.');
                setOtpLoading(false);
                return; 
            }

            // Send OTP only if user is new
            const response = await fetch('/.netlify/functions/sendWhatsappOtp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone }),
            });

            const data = await response.json();

            if (response.ok && data.success && data.verificationId) {
                setVerificationId(data.verificationId);
                setIsOtpSent(true);
                setError('');
            } else {
                setError(data.error || 'Failed to send OTP. Please try again.');
            }

        } catch (err) {
            console.error("OTP Process Error:", err);
            setError('Network error. Please check your connection and try again.');
        } finally {
            setOtpLoading(false);
        }
    };

    // --- Verify OTP ---
    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        if (!otp || otp.length !== 4) {
            setError('Please enter the complete 4-digit OTP.');
            return;
        }

        setOtpLoading(true);
        setError('');
        try {
            const response = await fetch('/.netlify/functions/verifyWhatsappOtp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, otp, verificationId }),
            });

            const data = await response.json();

            if (response.ok && data.responseCode === 200 && data.data?.verificationStatus === 'VERIFICATION_COMPLETED') {
                setIsVerified(true);
                setIsOtpSent(false);
                setError('');
            } else {
                setError(data.message || 'Invalid or expired OTP. Please try again.');
            }
        } catch (err) {
            setError('Verification failed. Please try again.');
        } finally {
            setOtpLoading(false);
        }
    };

    // --- Final Submit with double-check ---
    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        
        if (!isVerified) {
            setError("Please verify your phone number first.");
            return;
        }
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        if (!name.trim() || !city.trim() || !email.trim()) {
            setError("Please fill in all required fields.");
            return;
        }

        setLoading(true);

        try {
            // Final safety check before registration
            const checkResponse = await fetch('/.netlify/functions/checkUserExists', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim(), phone }),
            });

            const checkData = await checkResponse.json();

            if (checkData.exists) {
                setError(checkData.message || 'This email or phone is already registered.');
                setLoading(false);
                return;
            }

            await onRegister(email.trim(), password, name.trim(), phone, city.trim(), plan);

        } catch (err) {
            setError(err.message || 'Registration failed. Please try again.');
        } finally {
            setLoading(false);
        }
    };

    const showLoginLink = error && (
        error.toLowerCase().includes('exists') || 
        error.toLowerCase().includes('registered') || 
        error.toLowerCase().includes('already')
    );

    return (
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md mx-auto">
                <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                    
                    <div className="text-center mb-8">
                        <div className="flex justify-center mb-4">
                            <div className="bg-green-100 p-4 rounded-full">
                                <UserPlus className="w-12 h-12 text-green-600" />
                            </div>
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 tracking-wide">
                            Create Account
                        </h2>
                        <p className="text-gray-500 mt-2">Start your health journey today.</p>
                    </div>

                    {error && (
                        <div className="bg-red-100/80 border border-red-300 text-red-700 p-3 rounded-lg mb-6 text-sm flex items-center justify-between animate-fadeIn">
                            <div className="flex items-center gap-2">
                                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                                <span>{error}</span>
                            </div>
                            {showLoginLink && (
                                <button 
                                    onClick={() => onNavigate('login')}
                                    className="text-xs font-bold underline hover:text-red-900 whitespace-nowrap"
                                >
                                    Login now →
                                </button>
                            )}
                        </div>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-6">
                        
                        <div className="space-y-4">
                            <input
                                type="text"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="Full Name"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                            />

                            <input
                                type="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="Email Address"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                            />

                            {/* PHONE VERIFICATION SECTION */}
                            <div className="relative">
                                {isVerified ? (
                                    <div className="flex items-center gap-2">
                                        <div className="relative w-full">
                                            <input
                                                type="tel"
                                                value={phone}
                                                disabled
                                                className="w-full p-3 pl-10 rounded-xl bg-green-50 border-2 border-green-400 text-green-800 font-bold focus:outline-none"
                                            />
                                            <CheckCircle2 className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-green-600" />
                                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-green-600 uppercase tracking-wider">Verified</span>
                                        </div>
                                        <button 
                                            type="button" 
                                            onClick={handleResetPhone}
                                            className="p-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-600 transition-colors"
                                            title="Change phone number"
                                        >
                                            <X className="w-5 h-5" />
                                        </button>
                                    </div>
                                ) : isOtpSent ? (
                                    <div className="flex items-center gap-2 animate-fadeIn">
                                        <input
                                            type="text"
                                            value={otp}
                                            onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                            placeholder="Enter 4-digit OTP"
                                            className="w-full p-3 rounded-xl bg-white border-2 border-purple-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500"
                                            maxLength={4}
                                            autoFocus
                                        />
                                        <button
                                            type="button"
                                            onClick={handleVerifyOtp}
                                            disabled={otpLoading || otp.length !== 4}
                                            className="px-5 py-3 bg-purple-600 text-white rounded-xl font-bold hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-md"
                                        >
                                            {otpLoading ? <Loader2 className="animate-spin w-5 h-5" /> : 'Verify'}
                                        </button>
                                    </div>
                                ) : (
                                    <div className="relative">
                                        <input
                                            type="tel"
                                            value={phone}
                                            onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                                            placeholder="Phone Number (10 digits)"
                                            className="w-full p-3 pr-24 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                            maxLength={10}
                                        />
                                        <button
                                            type="button"
                                            onClick={handleSendOtp}
                                            disabled={otpLoading || phone.length !== 10}
                                            className="absolute right-1 top-1 bottom-1 px-4 bg-purple-100 text-purple-700 text-sm font-bold rounded-lg hover:bg-purple-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                        >
                                            {otpLoading ? <Loader2 className="animate-spin w-4 h-4" /> : 'Send OTP'}
                                        </button>
                                    </div>
                                )}
                            </div>

                            <input
                                type="text"
                                value={city}
                                onChange={(e) => setCity(e.target.value)}
                                placeholder="City"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                            />
                        </div>

                        <div className="space-y-3 pt-2">
                            <label className="block text-sm font-medium text-gray-700 text-left mb-2">
                                Choose your plan:
                            </label>
                            <PlanCard title="Basic" tokens={100000} features={["Core trackers", "Limited AI features"]} selected={plan === 'Basic'} onClick={() => setPlan('Basic')} icon={User} />
                            <PlanCard title="Premium" tokens={250000} features={["All Basic features", "AI Assistant, Meal Planner", "Medication Reminders"]} selected={plan === 'Premium'} onClick={() => setPlan('Premium')} icon={Star} />
                            <PlanCard title="Royal" tokens={500000} features={["All Premium features", "Full access to AI tools"]} selected={plan === 'Royal'} onClick={() => setPlan('Royal')} icon={Crown} />
                        </div>

                        <div className="space-y-4">
                            <input
                                type="password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Create Password"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                            />
                            <input
                                type="password"
                                value={confirmPassword}
                                onChange={(e) => setConfirmPassword(e.target.value)}
                                placeholder="Confirm Password"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                            />
                        </div>
                        
                        <div className="space-y-6 pt-2">
                            <button
                                type="submit"
                                disabled={loading || !isVerified}
                                className="w-full bg-gradient-to-r from-green-600 to-teal-500 text-white p-3 rounded-xl shadow-lg hover:from-green-700 hover:to-teal-600 transition-all duration-300 font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : 'Complete Registration'}
                            </button>

                            <div className="flex items-center">
                                <div className="flex-grow border-t border-gray-300"></div>
                                <span className="flex-shrink mx-4 text-gray-500 text-sm">OR</span>
                                <div className="flex-grow border-t border-gray-300"></div>
                            </div>
                            
                            <button 
                                type="button" 
                                onClick={() => onGoogleLogin(plan)} 
                                className="w-full flex items-center justify-center p-3 rounded-xl bg-white text-gray-700 border border-gray-300 shadow-sm hover:bg-gray-50 transition-all duration-300 font-bold"
                            >
                                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google logo" className="w-5 h-5 mr-3" />
                                Sign up with Google
                            </button>
                        </div>
                    </form>

                    <p className="text-sm text-center text-gray-500 mt-8">
                        Already have an account? {' '}
                        <button type="button" onClick={() => onNavigate('login')} className="font-medium text-purple-600 hover:text-purple-500 underline">
                            Sign in here
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default RegisterPage;