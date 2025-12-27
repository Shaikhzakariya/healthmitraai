import React, { useState } from 'react';
import { LogIn, AlertCircle, Loader2, Mail } from 'lucide-react';
import { sendPasswordResetEmail } from "firebase/auth";
import { auth } from "../../firebase/config"; // Adjust path if needed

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
        setError(err.message || 'Login failed. Please try again.');
      }
    }
  };

  const handleResend = async () => {
    if (resendCooldown > 0) {
      setError(`Please wait ${resendCooldown}s before resending.`);
      return;
    }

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
    if (!resetEmail.trim()) {
      setError('Please enter your email address.');
      return;
    }

    if (resetCooldown > 0) {
      setError(`Please wait ${resetCooldown}s before trying again.`);
      return;
    }

    setResetLoading(true);
    setError('');

    try {
      await sendPasswordResetEmail(auth, resetEmail.trim());
      setResetSuccess(true);

      // Start 60-second cooldown
      let cooldown = 60;
      setResetCooldown(cooldown);
      const interval = setInterval(() => {
        cooldown -= 1;
        setResetCooldown(cooldown);
        if (cooldown <= 0) clearInterval(interval);
      }, 1000);
    } catch (err) {
      let message = 'Failed to send reset email.';
      if (err.code === 'auth/user-not-found') {
        message = 'No account found with this email.';
      } else if (err.code === 'auth/invalid-email') {
        message = 'Invalid email address.';
      } else if (err.code === 'auth/too-many-requests') {
        message = 'Too many requests. Try again later.';
      }
      setError(message);
      setResetCooldown(30);
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <div className="p-8 text-center min-h-[500px] flex flex-col justify-center items-center">
      <LogIn className="w-20 h-20 text-purple-400 mb-6" />
      <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 tracking-wide mb-4">
        Login
      </h2>
      <p className="text-gray-300 mb-6">Welcome back! Sign in to access your data.</p>

      {/* General Error */}
      {error && !emailNeedsVerification && !showForgotModal && (
        <div className="bg-red-800 bg-opacity-50 text-red-200 p-3 rounded-lg mb-4 flex items-center gap-2 max-w-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Verification Required */}
      {emailNeedsVerification && (
        <div className="bg-yellow-900 bg-opacity-70 border border-yellow-600 text-yellow-100 p-5 rounded-xl mb-6 max-w-md">
          <div className="flex items-center gap-3 mb-3">
            <AlertCircle className="w-8 h-8 flex-shrink-0" />
            <p className="font-bold text-lg">Verification Required</p>
          </div>
          <p className="text-sm mb-4">
            Pls verify your email by clicking on the link sent to <strong>{verificationEmail}</strong>.
            <br />Check inbox & spam.
          </p>
          <button
            onClick={handleResend}
            disabled={resending || resendCooldown > 0}
            className="w-full bg-yellow-600 hover:bg-yellow-700 disabled:opacity-60 text-white font-bold py-3 rounded-lg transition flex items-center justify-center gap-2"
          >
            {resending ? (
              <>
                <Loader2 className="animate-spin w-5 h-5" />
                Sending...
              </>
            ) : resendCooldown > 0 ? (
              <>Resend in {resendCooldown}s</>
            ) : (
              "Resend Verification Email"
            )}
          </button>
        </div>
      )}

      {/* Login Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Email"
          className="w-full p-3 rounded-xl bg-gray-700 border border-purple-600/50 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
          required
          disabled={emailNeedsVerification}
        />
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Password"
          className="w-full p-3 rounded-xl bg-gray-700 border border-purple-600/50 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
          required
          disabled={emailNeedsVerification}
        />
        <button
          type="submit"
          disabled={emailNeedsVerification}
          className="w-full bg-gradient-to-r from-purple-600 to-pink-500 text-white p-3 rounded-xl shadow-lg hover:from-purple-700 hover:to-pink-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold disabled:opacity-50"
        >
          Sign In
        </button>
      </form>

      <div className="mt-4 text-sm text-gray-400">
        <button onClick={() => setShowForgotModal(true)} className="text-yellow-400 hover:text-yellow-300 underline">
          Forgot Password?
        </button>
        <br /><br />
        Don't have an account?{' '}
        <button onClick={() => onNavigate('register')} className="text-purple-400 hover:text-purple-300">
          Register
        </button>
      </div>

      {/* Google Sign In */}
      <div className="flex items-center my-6 w-full max-w-sm">
        <div className="flex-grow border-t border-gray-600"></div>
        <span className="flex-shrink mx-4 text-gray-400">OR</span>
        <div className="flex-grow border-t border-gray-600"></div>
      </div>

      <button
        onClick={onGoogleLogin}
        className="w-full max-w-sm flex items-center justify-center p-3 rounded-xl bg-gray-700 text-white shadow-lg hover:bg-gray-600 transition-all duration-300 transform hover:scale-105 active:scale-95 font-bold"
      >
        <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google logo" className="w-5 h-5 mr-3" />
        Sign in with Google
      </button>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-gray-800 rounded-2xl shadow-2xl w-full max-w-md p-8">
            <div className="flex items-center gap-3 mb-6">
              <Mail className="w-10 h-10 text-yellow-500" />
              <h3 className="text-2xl font-bold text-white">Reset Password</h3>
            </div>

            {resetSuccess ? (
              <div className="text-center py-6">
                <div className="text-green-400 text-6xl mb-4">✓</div>
                <p className="text-white text-lg mb-2">Check your email!</p>
                <p className="text-gray-300 text-sm">
                  A password reset link has been sent to <strong>{resetEmail}</strong>.
                  <br />Follow the instructions to reset your password.
                </p>
                <button
                  onClick={() => {
                    setShowForgotModal(false);
                    setResetSuccess(false);
                    setResetEmail('');
                  }}
                  className="mt-8 w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 rounded-lg"
                >
                  Back to Login
                </button>
              </div>
            ) : (
              <>
                <p className="text-gray-300 mb-6">
                  Enter your email and we'll send you a link to reset your password.
                </p>

                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Your email"
                  className="w-full p-3 rounded-xl bg-gray-700 border border-gray-600 text-white focus:outline-none focus:ring-2 focus:ring-yellow-500 mb-4"
                  autoFocus
                />

                {error && (
                  <div className="bg-red-900 bg-opacity-50 text-red-200 p-3 rounded-lg mb-4 text-sm">
                    {error}
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowForgotModal(false);
                      setError('');
                      setResetEmail('');
                      setResetSuccess(false);
                    }}
                    className="flex-1 py-3 border border-gray-600 rounded-lg text-gray-300 hover:bg-gray-700 transition"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleForgotPassword}
                    disabled={resetLoading || resetCooldown > 0}
                    className="flex-1 bg-yellow-600 hover:bg-yellow-700 disabled:opacity-60 text-white font-bold py-3 rounded-lg transition flex items-center justify-center gap-2"
                  >
                    {resetLoading ? (
                      <>
                        <Loader2 className="animate-spin w-5 h-5" />
                        Sending...
                      </>
                    ) : resetCooldown > 0 ? (
                      `Wait ${resetCooldown}s`
                    ) : (
                      "Send Reset Link"
                    )}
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