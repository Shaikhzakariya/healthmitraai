import React, { useState, useContext } from 'react';
import { ChevronLeft, Cloudy, Sparkles, Sun, CloudRain, Snowflake } from 'lucide-react';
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
import AppContext from '../../../contexts/AppContext'; // UPDATED: Correct context name

const WeatherFoodSuggestions = ({ onGoBack }) => {
     // UPDATED: Get token info from context
     const { db, userId, isAuthenticated, updateUserTokens, hasExceededLimit } = useContext(AppContext);
    const [location, setLocation] = useState('');
    const [weather, setWeather] = useState(null);
    const [suggestions, setSuggestions] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    // This is a new state to hold the introductory paragraph
    const [intro, setIntro] = useState('');

    const getMockWeather = (condition) => {
        const conditions = {
            "Hot Day": { temp: 32, condition: "Sunny", icon: "☀️" },
            "Rainy Day": { temp: 22, condition: "Rainy", icon: "🌧️" },
            "Cold Day": { temp: 8, condition: "Chilly", icon: "❄️" },
        };
        return conditions[condition] || conditions["Hot Day"];
    };

    const getSuggestions = async (loc, cond) => {
        if (!loc) {
            setError("Please enter a location.");
            return;
        }

        // UPDATED: Check token limit before making API call
        if (hasExceededLimit) {
            setError("You have exceeded your AI token limit. Please upgrade your plan to use this feature.");
            return;
        }

        setLocation(loc);
        setIsLoading(true);
        setError(null);
        setSuggestions(null);
        setIntro(''); // Reset intro

        try {
            const weatherData = getMockWeather(cond);
            setWeather(weatherData);

            const prompt = `The weather in ${loc} is a ${weatherData.condition} day with a temperature around ${weatherData.temp}°C. Start with a short, engaging introductory paragraph (2-3 sentences, no markdown). Then, suggest healthy food/drink ideas for breakfast, lunch, dinner, and a snack. Use markdown for the food list with clear headings and bullet points. Use "|||" as a separator between the intro paragraph and the markdown list.`;

            const chatHistory = [{ role: "user", parts: [{ text: prompt }] }];
            const payload = { contents: chatHistory };

            const response = await retryWithExponentialBackoff(async () => {
                const res = await fetch("/.netlify/functions/generateContent", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                if (!res.ok) throw new Error(`API error: ${res.status}`);
                return res.json();
            });

            if (response.candidates && response.candidates.length > 0) {
                const fullText = response.candidates[0].content.parts[0].text;

                // UPDATED: Use context function to update tokens
                if (response.usageMetadata && updateUserTokens) {
                    const promptTokens = response.usageMetadata.promptTokenCount || 0;
                    const completionTokens = response.usageMetadata.candidatesTokenCount || 0;
                    const additionalTokens = promptTokens + completionTokens;
                    if (additionalTokens > 0) {
                        updateUserTokens(additionalTokens); // Use context function
                    }
                }

                // Split the text into intro and main content
                const parts = fullText.split('|||');
                if (parts.length > 1) {
                    setIntro(parts[0].trim());
                    setSuggestions(parts[1].trim());
                } else {
                    setSuggestions(fullText); // Fallback if separator isn't found
                }

            } else {
                throw new Error("Failed to get suggestions from the API.");
            }

        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="p-1 sm:p-6 flex flex-col min-h-[500px] bg-gradient-to-br from-gray-900 to-purple-900/50 rounded-lg">
            {/* Header */}
            <div className="flex-shrink-0 flex items-center justify-between border-b border-purple-700/50 pb-4 mb-6">
                <button onClick={onGoBack} className="text-gray-400 hover:text-purple-400 transition-colors">
                    <ChevronLeft size={24} />
                </button>
                <h2 className="text-xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 flex items-center space-x-2">
                    <Cloudy size={24} className="text-cyan-400" />
                    <span>Weather-Based Food Ideas</span>
                </h2>
                <div className="w-6"></div>
            </div>

            {/* Content Area */}
            <div className="flex-grow overflow-y-auto custom-scrollbar">
                {/* Initial State */}
                {!suggestions && !isLoading && !error && (
                    <div className="flex flex-col items-center justify-center text-center h-full animate-fade-in space-y-6 p-4">
                        <Cloudy className="w-16 h-16 text-purple-400 animate-pulse" />
                        <p className="text-gray-300 max-w-sm">
                            Get food ideas tailored to the weather. Enter your city and select a weather type to begin.
                        </p>
                        <div className="w-full max-w-xs flex flex-col space-y-4">
                            <input
                                type="text"
                                value={location}
                                onChange={(e) => setLocation(e.target.value)}
                                placeholder="Enter your city..."
                                className="w-full p-3 rounded-full bg-gray-800 text-white border border-purple-600/50 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                            />
                            <div className="grid grid-cols-1 gap-4">
                                <button onClick={() => getSuggestions(location, "Hot Day")} className="flex items-center justify-center space-x-2 bg-yellow-500/80 text-white px-4 py-3 rounded-full hover:bg-yellow-600 transition-all duration-200 shadow-lg transform hover:scale-105">
                                    <Sun size={20} /> <span>Hot Day</span>
                                </button>
                                <button onClick={() => getSuggestions(location, "Rainy Day")} className="flex items-center justify-center space-x-2 bg-blue-500/80 text-white px-4 py-3 rounded-full hover:bg-blue-600 transition-all duration-200 shadow-lg transform hover:scale-105">
                                    <CloudRain size={20} /> <span>Rainy Day</span>
                                </button>
                                <button onClick={() => getSuggestions(location, "Cold Day")} className="flex items-center justify-center space-x-2 bg-cyan-500/80 text-white px-4 py-3 rounded-full hover:bg-cyan-600 transition-all duration-200 shadow-lg transform hover:scale-105">
                                    <Snowflake size={20} /> <span>Cold Day</span>
                                </button>
                            </div>
                        </div>
                    </div>
                )}
                {/* Loading State */}
                {isLoading && (
                    <div className="flex flex-col items-center justify-center h-full space-y-4">
                        <div className="animate-spin h-10 w-10 text-purple-400">
                            <Sparkles size={40} />
                        </div>
                        <p className="text-gray-300">Checking the weather and brewing up ideas...</p>
                    </div>
                )}
                {/* Error State */}
                {error && (
                    <div className="p-4 bg-red-800 bg-opacity-50 text-red-200 rounded-xl shadow-lg border border-red-700">
                        <p className="font-bold">Error:</p>
                        <p>{error}</p>
                    </div>
                )}
                {/* Suggestions Display */}
                {(suggestions || intro) && weather && (
                    <div className="w-full text-left animate-fade-in p-4 sm:p-6 bg-gray-800/60 rounded-xl shadow-lg border border-purple-600/50">
                        <div className="text-center mb-4 p-3 bg-gray-900/50 rounded-lg">
                            <h3 className="text-xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-500">
                                Ideas for a {weather.condition} Day in {location} {weather.icon}
                            </h3>
                        </div>

                        {/* CHANGED: Optimized Answer Layout */}
                        {intro && (
                            <p className="mb-4 text-gray-300">{intro}</p>
                        )}
                        {suggestions && intro && (
                            <hr className="my-4 border-purple-700/50" />
                        )}
                        {suggestions && (
                            <div className="prose prose-invert max-w-none bot-prose">
                                {renderBotMessage(suggestions)}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Footer */}
            {suggestions && (
                <div className="flex-shrink-0 pt-1 flex justify-center">
                    {/* CHANGED: Responsive button size */}
                    <button
                        onClick={() => { setSuggestions(null); setWeather(null); setLocation(''); setIntro(''); }}
                        className="bg-gray-700 text-white px-4 py-2 text-sm sm:px-6 sm:py-3 sm:text-base rounded-full shadow-lg hover:bg-gray-600 transition-all duration-300 transform hover:scale-105 active:scale-95"
                    >
                        Start Over
                    </button>
                </div>
            )}
        </div>
    );
};

export default WeatherFoodSuggestions;