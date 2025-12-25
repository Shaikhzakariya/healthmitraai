import React, { useState } from 'react';
// Icons remain the same
import { 
  UserPlus, Check, CheckCircle, User, Star, Crown,
  Phone, MessageCircle, CheckCircle2, AlertCircle, Loader2, ArrowLeft
} from 'lucide-react';

// Updated PlanCard for the light theme (unchanged)
const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (
    <div
        onClick={onClick}
        className={`relative w-full p-5 rounded-xl border-2 cursor-pointer transition-all duration-300 ${
            selected 
                ? 'border-purple-500 bg-purple-50 shadow-md' // Selected: Light purple bg
                : 'border-gray-300 bg-white hover:bg-gray-50' // Default: White bg
        }`}
    >
        {/* Selected checkmark badge (border matches the new card bg) */}
        {selected && (
            <div className="absolute -top-3 -right-3 w-6 h-6 bg-purple-500 rounded-full flex items-center justify-center border-2 border-white">
                <Check className="w-4 h-4 text-white" />
            </div>
        )}
        
        {/* Plan Icon and Title */}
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
        
        {/* Features list with checkmarks */}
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
    // States for phone verification
    const [step, setStep] = useState('phone'); // 'phone' | 'otp' | 'form'
    const [phone, setPhone] = useState('');
    const [otp, setOtp] = useState('');
    const [verifiedPhone, setVerifiedPhone] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // States for full form
    const [name, setName] = useState('');
    const [city, setCity] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [plan, setPlan] = useState('Basic');

    // Handle phone input change (only digits, max 10)
    const handlePhoneChange = (e) => {
        setPhone(e.target.value.replace(/\D/g, '').slice(0, 10));
        setError('');
    };

    // Handle OTP input change (only digits, max 6)
    const handleOtpChange = (e) => {
        setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
        setError('');
    };

    // Send OTP via WhatsApp
    const handleSendOtp = async (e) => {
        e.preventDefault();
        if (!phone || phone.length !== 10) {
            setError('Enter a valid 10-digit phone number');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const response = await fetch('/.netlify/functions/sendWhatsappOtp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone }),
            });
            const text = await response.text();
            if (response.ok) {
                setStep('otp');
                // Optionally parse text for success message if JSON
            } else {
                setError(`Send failed: ${text}`);
            }
        } catch (err) {
            setError(`Error: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    // Verify OTP
    const handleVerifyOtp = async (e) => {
        e.preventDefault();
        if (!otp || otp.length < 4) {
            setError('Enter a valid 4-6 digit OTP');
            return;
        }
        setLoading(true);
        setError('');
        try {
            const response = await fetch('/.netlify/functions/verifyWhatsappOtp', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, otp }),
            });
            const data = await response.json();
            if (response.ok && data.responseCode === 200 && data.verificationStatus === 'VERIFICATION_COMPLETED') {
                setVerifiedPhone(phone);
                setStep('form');
            } else {
                setError(`Verify failed: ${data.message || 'Invalid OTP'}`);
            }
        } catch (err) {
            setError(`Error: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    // Handle form input changes
    const handleInputChange = (e) => {
        const { name, value } = e.target;
        if (name === 'name') setName(value);
        if (name === 'city') setCity(value);
        if (name === 'email') setEmail(value);
        if (name === 'password') setPassword(value);
        if (name === 'confirmPassword') setConfirmPassword(value);
        setError('');
    };

    // Validate form
    const validateForm = () => {
        if (!name.trim()) return 'Name is required';
        if (!city.trim()) return 'City is required';
        if (!email.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) return 'Valid email is required';
        if (password.length < 6) return 'Password must be at least 6 characters';
        if (password !== confirmPassword) return 'Passwords do not match';
        return null;
    };

    // Handle full registration submission
    const handleSubmit = async (e) => {
        e.preventDefault();
        const validationError = validateForm();
        if (validationError) {
            setError(validationError);
            return;
        }
        setLoading(true);
        setError('');
        try {
            await onRegister(email, password, name, verifiedPhone, city, plan);
            // Assuming onRegister handles success (e.g., email verification)
        } catch (err) {
            setError(err.message || 'Registration failed');
        } finally {
            setLoading(false);
        }
    };

    // Phone Verification Step
    if (step === 'phone') {
        return (
            <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
                <div className="w-full max-w-md mx-auto">
                    <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                        {/* Header */}
                        <div className="text-center mb-8">
                            <div className="flex justify-center mb-4">
                                <div className="bg-green-100 p-4 rounded-full">
                                    <UserPlus className="w-12 h-12 text-green-600" />
                                </div>
                            </div>
                            <h2 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 tracking-wide">
                                Verify Phone
                            </h2>
                            <p className="text-gray-500 mt-2">Enter your phone number to receive WhatsApp OTP.</p>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="bg-red-100/80 border border-red-300 text-red-700 p-3 rounded-lg mb-6 text-sm flex items-center gap-2">
                                <AlertCircle className="w-4 h-4" />
                                {error}
                            </div>
                        )}

                        {/* Phone Form */}
                        <form onSubmit={handleSendOtp} className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">Phone Number (+91)</label>
                                <div className="relative">
                                    <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={handlePhoneChange}
                                        placeholder="7788266537"
                                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                        required
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={loading || !phone}
                                className="w-full bg-gradient-to-r from-green-600 to-teal-500 text-white p-3 rounded-xl shadow-lg hover:from-green-700 hover:to-teal-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold disabled:bg-gray-400"
                            >
                                {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : <MessageCircle className="w-5 h-5 mx-auto" />}
                                Send OTP via WhatsApp
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        );
    }

    // OTP Verification Step
    if (step === 'otp') {
        return (
            <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
                <div className="w-full max-w-md mx-auto">
                    <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                        {/* Back button */}
                        <button
                            onClick={() => setStep('phone')}
                            className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-6"
                        >
                            <ArrowLeft className="w-5 h-5" />
                            Change Phone
                        </button>

                        {/* Header */}
                        <div className="text-center mb-8">
                            <div className="flex justify-center mb-4">
                                <div className="bg-green-100 p-4 rounded-full">
                                    <MessageCircle className="w-12 h-12 text-green-600" />
                                </div>
                            </div>
                            <h2 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 tracking-wide">
                                Enter OTP
                            </h2>
                            <p className="text-gray-500 mt-2">Sent to WhatsApp: +91 {phone}</p>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="bg-red-100/80 border border-red-300 text-red-700 p-3 rounded-lg mb-6 text-sm flex items-center gap-2">
                                <AlertCircle className="w-4 h-4" />
                                {error}
                            </div>
                        )}

                        {/* OTP Form */}
                        <form onSubmit={handleVerifyOtp} className="space-y-6">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">OTP Code</label>
                                <div className="relative">
                                    <MessageCircle className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                    <input
                                        type="text"
                                        value={otp}
                                        onChange={handleOtpChange}
                                        placeholder="123456"
                                        className="w-full pl-10 pr-4 py-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                        required
                                    />
                                </div>
                            </div>
                            <button
                                type="submit"
                                disabled={loading || !otp}
                                className="w-full bg-gradient-to-r from-green-600 to-teal-500 text-white p-3 rounded-xl shadow-lg hover:from-green-700 hover:to-teal-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold disabled:bg-gray-400"
                            >
                                {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : <CheckCircle2 className="w-5 h-5 mx-auto" />}
                                Verify OTP
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        );
    }

    // Full Form Step
    return (
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md mx-auto">
                {/* Main card set to white */}
                <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                    {/* Back button to OTP */}
                    <button
                        onClick={() => {
                            setStep('otp');
                            setVerifiedPhone(null);
                        }}
                        className="flex items-center gap-2 text-gray-600 hover:text-gray-800 mb-6"
                    >
                        <ArrowLeft className="w-5 h-5" />
                        Change Phone
                    </button>

                    {/* Header Section */}
                    <div className="text-center mb-8">
                        <div className="flex justify-center mb-4">
                            <div className="bg-green-100 p-4 rounded-full">
                                <UserPlus className="w-12 h-12 text-green-600" />
                            </div>
                        </div>
                        {/* Gradient text darkened for visibility on light bg */}
                        <h2 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-pink-600 tracking-wide">
                            Create Account
                        </h2>
                        <p className="text-gray-500 mt-2">Phone verified: +91 {verifiedPhone}</p>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-100/80 border border-red-300 text-red-700 p-3 rounded-lg mb-6 text-sm">
                            {error}
                        </div>
                    )}

                    {/* Form */}
                    <form onSubmit={handleSubmit} className="space-y-6">
                        
                        {/* --- User Details Fields --- */}
                        <div className="space-y-4">
                            <input
                                type="text"
                                name="name"
                                value={name}
                                onChange={handleInputChange}
                                placeholder="Full Name"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                                autoComplete="name"
                            />
                            <input
                                type="text"
                                name="city"
                                value={city}
                                onChange={handleInputChange}
                                placeholder="City"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                                autoComplete="address-level2"
                            />
                        </div>

                        {/* --- Membership Plan Selection --- */}
                        <div className="space-y-3 pt-2">
                            <label className="block text-sm font-medium text-gray-700 text-left mb-2">
                                Choose your plan:
                            </label>
                            <PlanCard
                                title="Basic"
                                tokens={100000}
                                features={["Core trackers (Food, Glucose, Exercise)", "Limited AI features"]}
                                selected={plan === 'Basic'}
                                onClick={() => setPlan('Basic')}
                                icon={User} 
                            />
                            <PlanCard
                                title="Premium"
                                tokens={250000}
                                features={["All Basic features", "AI Assistant, Meal Planner, AI Coach", "Medication Reminders"]}
                                selected={plan === 'Premium'}
                                onClick={() => setPlan('Premium')}
                                icon={Star}
                            />
                            <PlanCard
                                title="Royal"
                                tokens={500000}
                                features={["All Premium features", "Full access to all current & future AI tools"]}
                                selected={plan === 'Royal'}
                                onClick={() => setPlan('Royal')}
                                icon={Crown}
                            />
                        </div>

                        {/* --- Auth Fields --- */}
                        <div className="space-y-4">
                            <input
                                type="email"
                                name="email"
                                value={email}
                                onChange={handleInputChange}
                                placeholder="Email"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                                autoComplete="email"
                            />
                            <input
                                type="password"
                                name="password"
                                value={password}
                                onChange={handleInputChange}
                                placeholder="Password"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                                autoComplete="new-password"
                            />
                            <input
                                type="password"
                                name="confirmPassword"
                                value={confirmPassword}
                                onChange={handleInputChange}
                                placeholder="Confirm Password"
                                className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                required
                                autoComplete="new-password"
                            />
                        </div>
                        
                        {/* --- Action Buttons --- */}
                        <div className="space-y-6 pt-2">
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full bg-gradient-to-r from-green-600 to-teal-500 text-white p-3 rounded-xl shadow-lg hover:from-green-700 hover:to-teal-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold disabled:bg-gray-400"
                            >
                                {loading ? <Loader2 className="animate-spin w-5 h-5 mx-auto" /> : 'Register'}
                            </button>

                            <div className="flex items-center">
                                <div className="flex-grow border-t border-gray-300"></div>
                                <span className="flex-shrink mx-4 text-gray-500 text-sm">OR</span>
                                <div className="flex-grow border-t border-gray-300"></div>
                            </div>
                            
                            {/* Google button updated for light theme */}
                            <button
                                type="button" 
                                onClick={() => onGoogleLogin(plan)}
                                className="w-full flex items-center justify-center p-3 rounded-xl bg-white text-gray-700 border border-gray-300 shadow-sm hover:bg-gray-50 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold"
                            >
                                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google logo" className="w-5 h-5 mr-3" />
                                Sign up with Google
                            </button>
                        </div>
                    </form>

                    {/* --- Sign In Link --- */}
                    <p className="text-sm text-center text-gray-500 mt-8">
                        Already have an account?{' '}
                        <button 
                            type="button" 
                            onClick={() => onNavigate('login')} 
                            className="font-medium text-purple-600 hover:text-purple-500"
                        >
                            Sign in
                        </button>
                    </p>
                </div>
            </div>
        </div>
    );
};

export default RegisterPage;