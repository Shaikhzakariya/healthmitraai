import React, { useState, useContext } from 'react';
import { ChevronLeft, Globe, Search, Sparkles, HelpCircle, RefreshCw, Wand2 } from 'lucide-react';
import { retryWithExponentialBackoff } from '../../../utils/apiUtils';
import { renderBotMessage } from '../../../utils/messageRenderer';
import {
    doc,
    setDoc,
    getDoc,
    collection,
    addDoc,
    onSnapshot,
    query,
    orderBy,
    serverTimestamp,
    deleteDoc,
    updateDoc,
    increment,
    getDocs
} from 'firebase/firestore';
import AppCont from '../../../contexts/AppContext';
const CulturalFoodExplorer = ({ onGoBack }) => {
  const { db, userId, isAuthenticated } = useContext(AppCont);
  const [query, setQuery] = useState('');
  const [result, setResult] = useState(null);
  const [isTruncated, setIsTruncated] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const exampleDishes = [
    'Sushi (Japan)',
    'Pasta Carbonara (Italy)',
    'Beef Tacos (Mexico)',
    'Pad Thai (Thailand)',
    'Poutine (Canada)',
    'Chicken Shawarma (Middle East)',
  ];

  const fetchWithTimeout = (promise, ms = 30000) =>
    Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Request timed out. Please try again.')), ms)
      ),
    ]);

  const handleConvertDish = async (dish = query) => {
    if (!dish || dish.trim().length === 0) {
      setError('Please enter an international dish name.');
      return;
    }

    setQuery(dish);
    setIsLoading(true);
    setResult(null);
    setError(null);
    setIsTruncated(false);
    setIsExpanded(false);

    try {
      const prompt = `Convert the international dish "${dish}" into a healthy Indian version.
Keep response under 700 words and structured clearly:
1) Short origin & main ingredients (1–2 lines)
2) Common health concerns
3) Healthy Indian version:
   - Name
   - Ingredients (for 2–3 servings)
   - Simple 5-step method
   - Health tips
   - Nutrition (approx calories, protein, carbs, fat)
   - Veg/vegan options
Keep it practical, simple, and concise.`;

      const chatHistory = [{ role: 'user', parts: [{ text: prompt }] }];
      const payload = { contents: chatHistory };

      const response = await fetchWithTimeout(
        retryWithExponentialBackoff(async () => {
          const res = await fetch('/.netlify/functions/generateContent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!res.ok) {
            const errorBody = await res.json().catch(() => ({}));
            throw new Error(`API error: ${res.status} - ${JSON.stringify(errorBody)}`);
          }
          return res.json();
        }),
        30000 // 30-second timeout
      );

      const text = response?.candidates?.[0]?.content?.parts?.[0]?.text || null;

      // UPDATED: Track token usage if available in response
      if (response.usageMetadata && db && userId) {
        const promptTokens = response.usageMetadata.promptTokenCount || 0;
        const completionTokens = response.usageMetadata.candidatesTokenCount || 0;
        const additionalTokens = promptTokens + completionTokens;
        if (additionalTokens > 0) {
          const userDocRef = doc(db, `users/${userId}`);
          await updateDoc(userDocRef, {
            totalTokensUsed: increment(additionalTokens)
          }).catch(console.error);
        }
      }

      if (!text || text.trim().length === 0) throw new Error('No valid response received.');

      setResult(text);
      // Check if truncation is needed
      if (text.length > 1500) { // Using a character count for truncation
        setIsTruncated(true);
        setIsExpanded(false);
      }

    } catch (err) {
      console.error('Dish conversion error:', err);
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // CHANGED: Improved padding and spacing for mobile
    <div className="p-4 sm:p-6 flex flex-col min-h-[520px] bg-gradient-to-br from-gray-900 to-indigo-900/50 rounded-lg">
      {/* Header */}
      <div className="flex-shrink-0 flex items-center justify-between border-b border-indigo-700/40 pb-1 mb-1">
        <button onClick={onGoBack} className="text-gray-400 hover:text-indigo-300 transition-colors">
          <ChevronLeft size={24} />
        </button>
        <h2 className="text-lg sm:text-xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-teal-400 flex items-center space-x-2 text-center">
          <Globe size={22} className="text-yellow-400 flex-shrink-0" />
          <span>Int'l Dish → Healthy Indian Version</span>
        </h2>
        <div className="w-6" />
      </div>

      {/* Main Content */}
      <div className="flex-grow overflow-y-auto custom-scrollbar pr-2">
        {/* Initial Screen */}
        {!result && !isLoading && !error && (
          <div className="flex flex-col items-center justify-center text-center h-full space-y-6 p-2">
            <Globe className="w-16 h-16 text-indigo-400 animate-pulse" />
            <p className="text-gray-300 max-w-md">
              Enter any international dish to get a quick healthy Indian version.
            </p>
            <div className="w-full max-w-md flex flex-col space-y-4">
              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g., 'Sushi' or 'Pasta Carbonara'"
                  className="flex-grow p-3 rounded-full bg-gray-800 text-white border border-indigo-600/50 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all duration-300"
                />
                <button
                  onClick={() => handleConvertDish()}
                  className="bg-gradient-to-r from-indigo-600 to-teal-500 text-white p-3 rounded-full shadow-lg hover:from-indigo-700 hover:to-teal-600 transition-all duration-300 transform hover:scale-105 active:scale-95"
                >
                  <Search size={20} />
                </button>
              </div>
              <div className="text-gray-400 text-sm pt-2">Try one of these:</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {exampleDishes.map((d) => (
                  <button
                    key={d}
                    onClick={() => handleConvertDish(d)}
                    className="w-full text-left bg-gray-700/80 text-gray-200 p-3 rounded-lg hover:bg-gray-600 transition-colors shadow-md flex items-center space-x-3"
                  >
                    <HelpCircle className="text-indigo-400 flex-shrink-0" size={20} />
                    <span>{d}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Loading */}
        {isLoading && (
          <div className="flex flex-col items-center justify-center h-full space-y-4">
            <Sparkles size={40} className="animate-spin text-indigo-400" />
            <p className="text-gray-300">Generating your healthy version...</p>
          </div>
        )}

        {/* Error */}
        {error && (
          <div className="p-4 bg-red-800/50 text-red-200 rounded-xl shadow-lg border border-red-700">
            <p className="font-bold">Error:</p>
            <p>{error}</p>
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="animate-fade-in w-full text-left p-4 sm:p-6 bg-gray-800/60 rounded-xl shadow-lg border border-indigo-600/50">
            {/* CHANGED: Switched to a more responsive gradient-fade truncation */}
            <div
              className={`relative transition-all duration-300 ${isTruncated && !isExpanded ? 'max-h-96 overflow-hidden' : ''
                }`}
            >
              <div className="prose prose-invert max-w-none bot-prose">
                {renderBotMessage(result)}
              </div>
              {/* This gradient fades the text out at the bottom */}
              {isTruncated && !isExpanded && (
                <div className="absolute bottom-0 left-0 right-0 h-24 bg-gradient-to-t from-gray-800 to-transparent pointer-events-none" />
              )}
            </div>

            {isTruncated && (
              <div className="mt-4 text-center">
                <button
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="text-sm text-indigo-400 hover:text-teal-300 underline transition-colors"
                >
                  {isExpanded ? 'Show less' : 'Show full answer'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      {result && (
        <div className="flex-shrink-0 pt-2">
          {/* CHANGED: Optimized footer layout for mobile */}
          <div className="flex flex-col sm:flex-row items-center sm:justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setResult(null);
                  setQuery('');
                  setError(null);
                  setIsTruncated(false);
                  setIsExpanded(false);
                }}
                className="flex items-center gap-2 bg-gray-700 text-white px-4 py-2 text-sm sm:px-5 sm:py-2.5 rounded-full shadow-lg hover:bg-gray-600 transition-all duration-300 transform hover:scale-105 active:scale-95"
              >
                <RefreshCw size={16} />
                <span>Try another</span>
              </button>
              <button
                onClick={() => handleConvertDish(query)}
                className="flex items-center gap-2 bg-gradient-to-r from-teal-600 to-indigo-500 text-white px-4 py-2 text-sm sm:px-5 sm:py-2.5 rounded-full shadow-lg hover:from-teal-700 hover:to-indigo-600 transition-all duration-300 transform hover:scale-105 active:scale-95"
              >
                <Wand2 size={16} />
                <span>Regenerate</span>
              </button>
            </div>
            <p className="text-xs text-gray-400 text-center sm:text-right">
              Tip: Ask for vegetarian variants too!
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default CulturalFoodExplorer;