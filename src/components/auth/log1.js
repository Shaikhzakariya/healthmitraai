import React, { useState } from 'react';
import { LogIn, AlertCircle, Loader2, Mail, ArrowLeft } from 'lucide-react';
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../firebase/config"; 

const LoginPage = ({ onNavigate, onLogin, onGoogleLogin, onResendVerification }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [emailNeedsVerification, setEmailNeedsVerification] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');
  
  // Forgot Password Modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetLoading, setResetLoading] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [resetCooldown, setResetCooldown] = useState(0);

  // Resend verification states
  const [resending, setResending] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setEmailNeedsVerification(false);
    setVerificationEmail('');

    try {
      await onLogin(email, password);
    } catch (err) {
      if (err.code === 'auth/email-not-verified') {
        setEmailNeedsVerification(true);
        setVerificationEmail(email);
      } else {
        setError(err.message || 'Login failed.');
      }
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) return;
    setError('');
    setResending(true);
    try {
      await onResendVerification(verificationEmail, password);
      let cooldown = 60;
      setResendCooldown(cooldown);
      const interval = setInterval(() => {
        cooldown -= 1;
        setResendCooldown(cooldown);
        if (cooldown <= 0) clearInterval(interval);
      }, 1000);
    } catch (err) {
      setResendCooldown(30);
    } finally {
      setResending(false);
    }
  };

  const handleForgotPassword = async () => {
    if (!resetEmail.trim() || resetCooldown > 0) return;
    setResetLoading(true);
    setError('');
    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setResetSuccess(true);
      setResetCooldown(60);
    } catch (err) {
      setError('Failed to send reset email.');
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="min-h-screen h-screen flex flex-col items-center justify-center p-4 bg-gray-900 overflow-hidden">
      
      {/* Header - Compact */}
      <div className="text-center mb-6">
        <h2 className="text-3xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500">
          Welcome Back
        </h2>
        <p className="text-gray-400 text-sm">Sign in to Health MitrAI</p>
      </div>

      {/* Main Card */}
      <div className="w-full max-w-sm bg-gray-800/50 backdrop-blur-md p-6 rounded-2xl border border-gray-700 shadow-xl">
        
        {/* Error Messages */}
        {error && !emailNeedsVerification && !showForgotModal && (
          <div className="mb-4 bg-red-900/40 text-red-200 text-xs p-2 rounded flex items-center gap-2">
            <AlertCircle className="w-4 h-4" /> {error}
          </div>
        )}

        {/* Verification Alert */}
        {emailNeedsVerification && (
          <div className="mb-4 bg-yellow-900/40 border border-yellow-700 p-3 rounded-lg text-center">
            <p className="text-yellow-100 text-xs mb-2">Verify email sent to {verificationEmail}</p>
            <button
              onClick={handleResend}
              disabled={resending || resendCooldown > 0}
              className="text-xs bg-yellow-600 px-3 py-1 rounded text-white font-bold w-full"
            >
              {resending ? "Sending..." : resendCooldown > 0 ? `Wait ${resendCooldown}s` : "Resend Email"}
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="w-full p-3 rounded-xl bg-gray-700/50 border border-gray-600 text-white placeholder-gray-400 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition-all text-sm"
            required
          />
          <div className="relative">
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full p-3 rounded-xl bg-gray-700/50 border border-gray-600 text-white placeholder-gray-400 focus:border-purple-500 focus:outline-none focus:ring-1 focus:ring-purple-500 transition-all text-sm"
              required
            />
            <button 
              type="button"
              onClick={() => setShowForgotModal(true)} 
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-purple-400 hover:text-purple-300"
            >
              Forgot?
            </button>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-purple-600 to-pink-600 text-white p-3 rounded-xl shadow-lg hover:shadow-purple-500/25 font-bold transition-all active:scale-95"
          >
            Sign In
          </button>
        </form>

        <div className="flex items-center my-4">
          <div className="h-px bg-gray-700 flex-1" />
          <span className="px-3 text-xs text-gray-500">OR</span>
          <div className="h-px bg-gray-700 flex-1" />
        </div>

        <button
          onClick={onGoogleLogin}
          className="w-full flex items-center justify-center p-2.5 rounded-xl bg-gray-700 text-white hover:bg-gray-600 text-sm font-medium transition-all"
        >
          <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-4 h-4 mr-2" />
          Continue with Google
        </button>

        <p className="mt-6 text-center text-xs text-gray-400">
          New here?{' '}
          <button onClick={() => onNavigate('register')} className="text-purple-400 font-bold hover:underline">
            Create Account
          </button>
        </p>
      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-2xl w-full max-w-sm p-6 border border-gray-700">
            <h3 className="text-xl font-bold text-white mb-2">Reset Password</h3>
            
            {resetSuccess ? (
              <div className="text-center">
                <p className="text-green-400 mb-4">Link sent to {resetEmail}!</p>
                <button onClick={() => setShowForgotModal(false)} className="w-full bg-gray-700 text-white py-2 rounded-lg text-sm">Close</button>
              </div>
            ) : (
              <>
                <p className="text-gray-400 text-sm mb-4">Enter your email to receive a reset link.</p>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Your email"
                  className="w-full p-3 mb-3 rounded-lg bg-gray-900 border border-gray-600 text-white text-sm"
                />
                <div className="flex gap-2">
                  <button onClick={() => setShowForgotModal(false)} className="flex-1 py-2 text-gray-400 text-sm">Cancel</button>
                  <button 
                    onClick={handleForgotPassword}
                    disabled={resetLoading}
                    className="flex-1 bg-purple-600 text-white rounded-lg text-sm font-bold"
                  >
                    {resetLoading ? <Loader2 className="w-4 h-4 animate-spin mx-auto"/> : "Send"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;