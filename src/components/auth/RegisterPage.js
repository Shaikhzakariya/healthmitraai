import React, { useState } from 'react';
import axios from 'axios';
import { UserPlus, Check, CheckCircle, User, Star, Crown } from 'lucide-react';

/* ---------------- PLAN CARD (UNCHANGED) ---------------- */

const PlanCard = ({ title, tokens, features, selected, onClick, icon: Icon }) => (
    <div
        onClick={onClick}
        className={`relative w-full p-5 rounded-xl border-2 cursor-pointer transition-all duration-300 ${selected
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
                    <Check className="w-3 h-3 text-green-600 mt-0.5" />
                    <span>{f}</span>
                </li>
            ))}
        </ul>
    </div>
);

/* ---------------- REGISTER PAGE ---------------- */

const RegisterPage = ({ onNavigate, onRegister, onGoogleLogin }) => {
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [city, setCity] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [plan, setPlan] = useState('Basic');

    const [otp, setOtp] = useState('');
    const [verificationId, setVerificationId] = useState('');
    const [otpSent, setOtpSent] = useState(false);
    const [verified, setVerified] = useState(false);

    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    /* ---------------- SEND OTP ---------------- */

    const sendOtp = async () => {
        setError('');
        setLoading(true);

        try {
            const res = await fetch("/.netlify/functions/sendOtp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ mobileNumber: phone })
            });

            setVerificationId(res.data.verificationId);
            setOtpSent(true);
        } catch {
            setError('Failed to send OTP');
        } finally {
            setLoading(false);
        }
    };

    /* ---------------- VERIFY OTP ---------------- */

    const verifyOtp = async () => {
        setError('');
        setLoading(true);

        try {
            const res = await fetch("/.netlify/functions/verifyOtp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ verificationId, otp })
            });

            if (res.data.verificationStatus === 'VERIFICATION_COMPLETED') {
                setVerified(true);
            } else {
                setError('Invalid OTP');
            }
        } catch {
            setError('OTP verification failed');
        } finally {
            setLoading(false);
        }
    };

    /* ---------------- FINAL REGISTER ---------------- */

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!verified) {
            setError('Please verify your mobile number');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match');
            return;
        }

        try {
            await onRegister(email, password, name, phone, city, plan);
            onNavigate('login');
        } catch (err) {
            setError(err.message);
        }
    };

    /* ---------------- UI ---------------- */

    return (
        <div className="min-h-screen bg-gray-100 flex justify-center items-center px-4">
            <div className="bg-white p-8 rounded-2xl shadow-xl w-full max-w-md">

                <div className="text-center mb-6">
                    <UserPlus className="w-12 h-12 text-green-600 mx-auto mb-3" />
                    <h2 className="text-3xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                        Create Account
                    </h2>
                </div>

                {error && (
                    <div className="bg-red-100 text-red-700 p-3 rounded-lg mb-4 text-sm">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">

                    <input placeholder="Full Name" value={name} onChange={e => setName(e.target.value)} required className="input" />
                    <input placeholder="City" value={city} onChange={e => setCity(e.target.value)} required className="input" />
                    <input placeholder="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} required className="input" />

                    {/* PHONE + OTP */}
                    <input placeholder="Phone Number" value={phone} onChange={e => setPhone(e.target.value)} required className="input" />

                    {!otpSent && (
                        <button type="button" onClick={sendOtp} disabled={loading} className="btn-primary">
                            Send OTP
                        </button>
                    )}

                    {otpSent && !verified && (
                        <>
                            <input placeholder="Enter OTP" value={otp} onChange={e => setOtp(e.target.value)} className="input" />
                            <button type="button" onClick={verifyOtp} disabled={loading} className="btn-primary">
                                Verify OTP
                            </button>
                        </>
                    )}

                    {verified && (
                        <div className="flex items-center text-green-600 text-sm">
                            <CheckCircle className="w-5 h-5 mr-2" />
                            Phone verified
                        </div>
                    )}

                    {/* PASSWORD */}
                    <input type="password" placeholder="Password" value={password} onChange={e => setPassword(e.target.value)} required className="input" />
                    <input type="password" placeholder="Confirm Password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)} required className="input" />

                    {/* PLANS */}
                    <PlanCard title="Basic" tokens={100000} features={['Core features']} selected={plan === 'Basic'} onClick={() => setPlan('Basic')} icon={User} />
                    <PlanCard title="Premium" tokens={250000} features={['AI tools']} selected={plan === 'Premium'} onClick={() => setPlan('Premium')} icon={Star} />
                    <PlanCard title="Royal" tokens={500000} features={['All access']} selected={plan === 'Royal'} onClick={() => setPlan('Royal')} icon={Crown} />

                    <button type="submit" disabled={!verified} className="btn-success">
                        Register
                    </button>

                    <button type="button" onClick={() => onGoogleLogin(plan)} className="btn-google">
                        Sign up with Google
                    </button>

                </form>

            </div>
        </div>
    );
};

export default RegisterPage;
