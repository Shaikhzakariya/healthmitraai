import React, { useState } from 'react';
import { LogIn, AlertCircle } from 'lucide-react';

const LoginPage = ({ onNavigate, onLogin, onGoogleLogin, onResendVerification }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [emailNeedsVerification, setEmailNeedsVerification] = useState(false);
  const [verificationEmail, setVerificationEmail] = useState('');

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
    setError('');
    await onResendVerification(verificationEmail);
  };

  return (
    <div className="p-8 text-center min-h-[500px] flex flex-col justify-center items-center">
      <LogIn className="w-20 h-20 text-purple-400 mb-6" />
      <h2 className="text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 tracking-wide mb-4">
        Login
      </h2>
      <p className="text-gray-300 mb-6">Welcome back! Sign in to access your data.</p>

      {error && !emailNeedsVerification && (
        <div className="bg-red-800 bg-opacity-50 text-red-200 p-3 rounded-lg mb-4 flex items-center gap-2 max-w-sm">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {emailNeedsVerification && (
        <div className="bg-yellow-900 bg-opacity-70 border border-yellow-600 text-yellow-100 p-5 rounded-xl mb-6 max-w-md">
          <div className="flex items-center gap-3 mb-3">
            <AlertCircle className="w-8 h-8 flex-shrink-0" />
            <p className="font-bold text-lg">Email Verification Required</p>
          </div>
          <p className="text-sm mb-4">
            Your email <strong>{verificationEmail}</strong> is not yet verified. 
            Please check your inbox (and spam/junk folder) for the verification email.
          </p>
          <button
            onClick={handleResend}
            className="w-full bg-yellow-600 hover:bg-yellow-700 text-white font-bold py-3 rounded-lg transition"
          >
            Resend Verification Email
          </button>
        </div>
      )}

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
        Don't have an account?{' '}
        <button onClick={() => onNavigate('register')} className="text-purple-400 hover:text-purple-300">
          Register
        </button>
      </div>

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
    </div>
  );
};

export default LoginPage;