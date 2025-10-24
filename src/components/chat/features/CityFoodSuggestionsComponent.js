import React, { useState, useContext } from 'react';
import { ChevronLeft, Utensils, MapPin, Sparkles } from 'lucide-react';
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

const CityFoodSuggestionsComponent = ({ onGoBack }) => {
    const { db, userId, isAuthenticated } = useContext(AppCont);
    const [selectedCity, setSelectedCity] = useState('');
    const [suggestions, setSuggestions] = useState(null);
    const [intro, setIntro] = useState(''); // State for the intro paragraph
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const indianCities = [
        "Agra", "Ahmedabad", "Amritsar", "Bengaluru", "Chennai", "Delhi",
        "Goa", "Hyderabad", "Jaipur", "Kolkata", "Lucknow", "Mumbai", "Pune", "Varanasi"
    ];

    const featuredCities = ["Mumbai", "Delhi", "Bengaluru", "Kolkata"];

    const getSuggestions = async (city) => {
        if (!city) {
            setError("Please select a city first.");
            return;
        }
        setSelectedCity(city);
        setIsLoading(true);
        setError(null);
        setSuggestions(null);
        setIntro(''); // Reset intro

        try {
            // UPDATED: The prompt and response handling are now split
            const fullText = await generateFoodSuggestions(city);
            const parts = fullText.split('|||');
            if (parts.length > 1) {
                setIntro(parts[0].trim());
                setSuggestions(parts[1].trim());
            } else {
                setSuggestions(fullText); // Fallback
            }
        } catch (err) {
            console.error(err);
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    const generateFoodSuggestions = async (city) => {
        // UPDATED: Prompt now asks the AI to separate the intro from the main content
        const prompt = `Act as a travel and food blogger. Start with a short, engaging introductory paragraph (2-3 sentences, no markdown) about the culinary scene in ${city}, India. Then, provide a detailed summary of the best dishes, popular street foods, and famous restaurants. Use markdown for the food list with clear headings and bullet points. Use "|||" as a separator between the intro paragraph and the markdown list.`;

        const chatHistory = [{ role: "user", parts: [{ text: prompt }] }];
        const payload = { contents: chatHistory };

        const makeApiCall = async () => {
            const response = await fetch("/.netlify/functions/generateContent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            if (!response.ok) throw new Error(`API failed with status: ${response.status}`);
            return await response.json();
        };

        const responseData = await retryWithExponentialBackoff(makeApiCall);

        if (responseData?.candidates?.[0]?.content?.parts?.[0]?.text) {
            const text = responseData.candidates[0].content.parts[0].text;
        
        // UPDATED: Track token usage if available in response
        if (responseData.usageMetadata) {
            const promptTokens = responseData.usageMetadata.promptTokenCount || 0;
            const completionTokens = responseData.usageMetadata.candidatesTokenCount || 0;
            const additionalTokens = promptTokens + completionTokens;
            if (additionalTokens > 0 && db && userId) {
                const userDocRef = doc(db, `users/${userId}`);
                await updateDoc(userDocRef, {
                    totalTokensUsed: increment(additionalTokens)
                }).catch(console.error);
            }
        }
        
        return text;
        } else {
            throw new Error("Failed to get a valid response from the API.");
        }
    };

    return (
        // CHANGED: Improved layout with min-height, flexbox, and background gradient
        <div className="p-4 sm:p-6 flex flex-col min-h-[500px] bg-gradient-to-br from-gray-900 to-purple-900/50 rounded-lg">
            {/* Header */}
            <div className="flex-shrink-0 flex items-center justify-between border-b border-purple-700/50 pb-1 mb-2">
                <button onClick={onGoBack} className="text-gray-400 hover:text-purple-400 transition-colors">
                    <ChevronLeft size={24} />
                </button>
                <h2 className="text-xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 flex items-center space-x-2">
                    <Utensils size={24} className="text-yellow-400" />
                    <span>Indian City Food Guide</span>
                </h2>
                <div className="w-6"></div>
            </div>

            {/* Content Area: This div now grows and scrolls */}
            <div className="flex-grow overflow-y-auto custom-scrollbar pr-1">
                {/* Initial State */}
                {!suggestions && !isLoading && !error && (
                    <div className="flex flex-col items-center justify-center text-center h-full animate-fade-in space-y-6 p-4">
                        <MapPin className="w-16 h-16 text-purple-400 animate-pulse" />
                        <p className="text-gray-300 max-w-sm">
                            Select an Indian city to get food recommendations and a guide to its culinary scene.
                        </p>
                        <div className="w-full max-w-xs flex flex-col space-y-4">
                            <select
                                value={selectedCity}
                                onChange={(e) => getSuggestions(e.target.value)}
                                className="w-full p-3 rounded-full bg-gray-800 text-white border border-purple-600/50 focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all duration-300"
                            >
                                <option value="" disabled>Select a City</option>
                                {indianCities.map(city => (
                                    <option key={city} value={city}>{city}</option>
                                ))}
                            </select>
                        </div>
                        <div className="w-full max-w-xs">
                            <p className="text-gray-400 text-sm mb-3">Or try a featured city:</p>
                            <div className="grid grid-cols-2 gap-3">
                                {featuredCities.map(city => (
                                    <button key={city} onClick={() => getSuggestions(city)} className="bg-gray-700/80 text-gray-200 px-4 py-2 rounded-full hover:bg-gray-600 transition-colors shadow-md transform hover:scale-105">
                                        {city}
                                    </button>
                                ))}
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
                        <p className="text-gray-300">Finding the best food in {selectedCity}...</p>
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
                {(suggestions || intro) && (
                    <div className="w-full text-left animate-fade-in p-4 sm:p-6 bg-gray-800/60 rounded-xl shadow-lg border border-purple-600/50">
                        <h3 className="text-xl font-bold text-center text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-500 mb-4">
                            A Culinary Guide to {selectedCity}
                        </h3>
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
            {(suggestions || intro) && (
                <div className="flex-shrink-0 pt-1 flex justify-center">
                    {/* CHANGED: Responsive button size */}
                    <button
                        onClick={() => { setSuggestions(null); setSelectedCity(''); setIntro(''); }}
                        className="bg-gray-700 text-white px-4 py-2 text-sm sm:px-6 sm:py-3 sm:text-base rounded-full shadow-lg hover:bg-gray-600 transition-all duration-300 transform hover:scale-105 active:scale-95"
                    >
                        Choose another city
                    </button>
                </div>
            )}
        </div>
    );
};

export default CityFoodSuggestionsComponent;