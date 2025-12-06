import React, { useState } from 'react';
// Icons remain the same
import { UserPlus, Check, CheckCircle, User, Star, Crown } from 'lucide-react';

// Updated PlanCard for the light theme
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
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [city, setCity] =useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [verificationSent, setVerificationSent] = useState(false);
    const [plan, setPlan] = useState('Basic'); 

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (password !== confirmPassword) {
            setError("Passwords do not match.");
            return;
        }
        if (!name.trim() || !phone.trim() || !city.trim()) {
            setError("Please fill in all fields.");
            return;
        }
        try {
            await onRegister(email, password, name, phone, city, plan);
            setVerificationSent(true);
        } catch (err) {
            setError(err.message);
        }
    };

    return (
        // Page background set to light gray
        <div className="min-h-screen bg-gray-100 text-gray-900 flex flex-col justify-center py-12 px-4 sm:px-6 lg:px-8">
            <div className="w-full max-w-md mx-auto">
                {/* Main card set to white */}
                <div className="bg-white p-8 sm:p-10 rounded-2xl shadow-xl">
                    {verificationSent ? (
                        // --- VERIFICATION SENT VIEW ---
                        <div className="text-center">
                            <CheckCircle className="w-16 h-16 text-green-600 mx-auto mb-4" />
                            <h2 className="text-2xl font-bold text-green-700 mb-3">
                                Verification Email Sent!
                            </h2>
                            <p className="text-gray-600 mb-6">
                                Please check your inbox and click the verification link.
                            </p>
                            <button 
                                onClick={() => onNavigate('login')} 
                                className="w-full bg-purple-600 text-white p-3 rounded-xl shadow-lg hover:bg-purple-700 transition-all duration-300 font-bold"
                            >
                                Go to Login
                            </button>
                        </div>
                    ) : (
                        // --- REGISTRATION FORM VIEW ---
                        <>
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
                                <p className="text-gray-500 mt-2">Start your health journey today.</p>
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
                                        value={name}
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Full Name"
                                        className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                        required
                                        autoComplete="name"
                                    />
                                    <input
                                        type="tel"
                                        value={phone}
                                        onChange={(e) => setPhone(e.target.value)}
                                        placeholder="Phone Number"
                                        className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                        required
                                        autoComplete="tel"
                                    />
                                    <input
                                        type="text"
                                        value={city}
                                        onChange={(e) => setCity(e.target.value)}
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
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Email"
                                        className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                        required
                                        autoComplete="email"
                                    />
                                    <input
                                        type="password"
                                        value={password}
                                        onChange={(e) => setPassword(e.target.value)}
                                        placeholder="Password"
                                        className="w-full p-3 rounded-xl bg-gray-50 border border-gray-300 text-gray-900 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                                        required
                                        autoComplete="new-password"
                                    />
                                    <input
                                        type="password"
                                        value={confirmPassword}
                                        onChange={(e) => setConfirmPassword(e.target.value)}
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
                                        className="w-full bg-gradient-to-r from-green-600 to-teal-500 text-white p-3 rounded-xl shadow-lg hover:from-green-700 hover:to-teal-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold"
                                    >
                                        Register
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
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default RegisterPage;