import React, { useState, useContext } from 'react';
import { ChevronLeft, FileText, TrendingUp, AlertTriangle, Search, ClipboardPaste, RefreshCw, Sparkles, Trophy, Utensils, AlertOctagon } from 'lucide-react';
import { retryWithExponentialBackoff } from '../../../utils/apiUtils';
import AppContext from '../../../contexts/AppContext';

const MenuDecoder = ({ onGoBack }) => {
    const { updateUserTokens, hasExceededLimit } = useContext(AppContext);
    const [menuText, setMenuText] = useState('');
    const [goal, setGoal] = useState('Healthy Balanced');
    const [result, setResult] = useState(null); // This will now store the parsed JSON object
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const goals = [
        { id: "Healthy Balanced", icon: "🥗" },
        { id: "High Protein", icon: "💪" },
        { id: "Low Calorie", icon: "🔥" },
        { id: "Low Carb / Keto", icon: "🥑" },
        { id: "Vegan", icon: "🌱" }
    ];

    const handlePaste = async () => {
        try {
            if (navigator.clipboard && navigator.clipboard.readText) {
                const text = await navigator.clipboard.readText();
                setMenuText(text);
            } else {
                setError("Automatic paste not supported. Please paste manually.");
            }
        } catch (err) {
            setError("Could not read clipboard. Please paste manually.");
        }
    };

    const analyzeMenu = async () => {
        if (!menuText.trim()) { setError("Please paste some menu text."); return; }
        if (hasExceededLimit) { setError("Token limit exceeded."); return; }

        setIsLoading(true);
        setError(null);
        setResult(null);

        try {
            // New prompt requests structured JSON data for better UI rendering
            const prompt = `Analyze this menu text for the goal: "${goal}".
            Menu Text: "${menuText.substring(0, 2000)}" (truncated).
            
            Return a valid JSON object with:
            1. "topPicks": Array of exactly 3 objects, each having:
               - "rank": Number (1, 2, or 3)
               - "dish": String (Name of the dish)
               - "why": String (1 short sentence explaining why it fits the goal)
               - "calories": String (Estimated calories, e.g., "~450 kcal" or "N/A")
            2. "trap": Object having:
               - "dish": String (Name of the deceptive unhealthy dish)
               - "warning": String (Why it's a trap)
            `;

            // Define the strict JSON schema
            const responseSchema = {
                type: "OBJECT",
                properties: {
                    "topPicks": {
                        type: "ARRAY",
                        items: {
                            type: "OBJECT",
                            properties: {
                                "rank": { type: "NUMBER" },
                                "dish": { type: "STRING" },
                                "why": { type: "STRING" },
                                "calories": { type: "STRING" }
                            },
                            required: ["rank", "dish", "why", "calories"]
                        }
                    },
                    "trap": {
                        type: "OBJECT",
                        properties: {
                            "dish": { type: "STRING" },
                            "warning": { type: "STRING" }
                        },
                        required: ["dish", "warning"]
                    }
                },
                required: ["topPicks", "trap"]
            };

            const payload = {
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: {
                    responseMimeType: "application/json",
                    responseSchema: responseSchema
                }
            };

            const response = await retryWithExponentialBackoff(async () => {
                const res = await fetch("/.netlify/functions/generateContent", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
                if (!res.ok) throw new Error(`API error: ${res.status}`);
                return res.json();
            });

            if (response.candidates?.[0]?.content?.parts?.[0]?.text) {
                if (response.usageMetadata && updateUserTokens) {
                    updateUserTokens((response.usageMetadata.promptTokenCount || 0) + (response.usageMetadata.candidatesTokenCount || 0));
                }
                const jsonText = response.candidates[0].content.parts[0].text;
                let jsonResult;
                try {
                    jsonResult = JSON.parse(jsonText);
                } catch (e) {
                    // Fallback for failed JSON parsing - show raw text with error
                    console.error("JSON Parsing failed, attempting to render raw text.");
                    setError("Analysis failed: Could not interpret AI response. Try simplifying the menu.");
                    setResult({ raw: jsonText }); // Store raw text for inspection/debugging
                    return;
                }
                setResult(jsonResult);
            }
        } catch (err) {
            console.error("AI Generation or JSON Parse Error:", err);
            setError("Failed to analyze the menu. Please try again with shorter text.");
        } finally {
            setIsLoading(false);
        }
    };

    // --- FIX: Add robust checks for array access ---
    const topPick1 = result?.topPicks?.length > 0 ? result.topPicks[0] : null;
    const runnersUp = result?.topPicks?.length > 1 ? result.topPicks.slice(1) : [];

    return (
        <div className="flex flex-col h-full bg-transparent">
            {/* Header */}
            <div className="flex-shrink-0 flex items-center justify-between border-b border-purple-700/50 p-4 pb-2">
                <button onClick={onGoBack} className="p-2 -ml-2 rounded-full hover:bg-gray-700/50 transition-colors">
                    <ChevronLeft size={24} className="text-gray-400 hover:text-purple-400" />
                </button>
                <h2 className="text-lg sm:text-xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-green-400 to-teal-400 flex items-center gap-2">
                    <FileText size={20} className="sm:w-6 sm:h-6" /> <span>Menu Decoder</span>
                </h2>
                <div className="w-8"></div>
            </div>

            {/* Scrollable Content */}
            <div className="flex-grow overflow-y-auto custom-scrollbar p-4 sm:p-6">
                {!result && !isLoading && (
                    <div className="flex flex-col h-full animate-fade-in space-y-6">
                        {/* Input Section */}
                        <div className="bg-gray-800/60 p-5 rounded-3xl border border-green-500/20 shadow-lg backdrop-blur-sm">
                            <div className="flex justify-between items-center mb-3">
                                <label className="text-gray-200 text-sm font-semibold flex items-center gap-2">
                                    <Utensils size={16} className="text-green-400"/> Paste Menu Text
                                </label>
                                <button 
                                    onClick={handlePaste}
                                    className="text-xs bg-green-500/10 text-green-400 px-3 py-1.5 rounded-full border border-green-500/30 hover:bg-green-500/20 flex items-center gap-1 transition-colors"
                                >
                                    <ClipboardPaste size={12}/> Paste
                                </button>
                            </div>
                            <textarea
                                value={menuText}
                                onChange={(e) => setMenuText(e.target.value)}
                                placeholder="Paste text here... (e.g. Grilled Salmon, Caesar Salad, Double Burger...)"
                                className="w-full h-32 p-4 rounded-2xl bg-gray-900/50 text-white border border-gray-700 focus:border-green-500 focus:ring-1 focus:ring-green-500 outline-none placeholder-gray-500 resize-none text-base transition-all"
                            />
                        </div>

                        {/* Goal Selection */}
                        <div>
                            <label className="block text-gray-300 text-sm font-semibold mb-3 pl-1">Select Your Goal</label>
                            <div className="flex overflow-x-auto gap-3 pb-2 -mx-4 px-4 custom-scrollbar-horizontal">
                                {goals.map(g => (
                                    <button
                                        key={g.id}
                                        onClick={() => setGoal(g.id)}
                                        className={`
                                            flex-shrink-0 px-4 py-3 rounded-xl text-sm font-medium transition-all border flex items-center gap-2
                                            ${goal === g.id 
                                                ? 'bg-green-500 text-white border-green-400 shadow-lg shadow-green-500/20 scale-105' 
                                                : 'bg-gray-800 text-gray-400 border-gray-700 hover:bg-gray-700'}
                                        `}
                                    >
                                        <span>{g.icon}</span> {g.id}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Action Button */}
                        <button 
                            onClick={analyzeMenu}
                            className="w-full py-4 bg-gradient-to-r from-green-600 to-teal-600 text-white font-bold rounded-2xl shadow-xl hover:shadow-green-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2 text-lg mt-auto"
                        >
                            <Search size={22} /> Decode Menu
                        </button>
                    </div>
                )}

                {/* Loading State */}
                {isLoading && (
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-6">
                        <div className="relative">
                            <div className="absolute inset-0 bg-green-500 blur-xl opacity-20 animate-pulse"></div>
                            <TrendingUp size={64} className="relative z-10 animate-bounce text-green-400" />
                        </div>
                        <div>
                            <p className="text-lg font-medium text-white mb-1">Analyzing Menu...</p>
                            <p className="text-sm text-gray-400">Finding the best options for {goal}</p>
                        </div>
                    </div>
                )}

                {/* Error State */}
                {error && (
                    <div className="p-4 bg-red-900/50 text-red-200 rounded-2xl text-center border border-red-700/50 flex items-center justify-center gap-2 shadow-lg">
                        <AlertTriangle size={20}/> {error}
                    </div>
                )}

                {/* Results State - Beautiful UI (FIXED to prevent 'undefined' error) */}
                {result && !result.raw && (
                    <div className="animate-fade-in space-y-5 pb-4">
                        
                        {/* Winner Card (Rank 1) */}
                        {topPick1 && (
                            <div className="relative bg-gradient-to-br from-green-900/80 to-teal-900/80 p-6 rounded-3xl border border-green-500/40 shadow-2xl overflow-hidden">
                                <div className="absolute -right-6 -top-6 bg-green-500/20 w-32 h-32 rounded-full blur-2xl"></div>
                                <div className="relative z-10">
                                    <div className="flex justify-between items-start mb-2">
                                        <span className="bg-yellow-500/20 text-yellow-300 border border-yellow-500/50 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                                            <Trophy size={12} className="fill-yellow-300" /> #1 Top Pick
                                        </span>
                                        {/* FIX: Use optional chaining */}
                                        <span className="text-green-300 text-xs font-mono bg-green-950/50 px-2 py-1 rounded-lg">
                                            {topPick1.calories}
                                        </span>
                                    </div>
                                    <h3 className="text-2xl font-bold text-white mb-2 leading-tight">{topPick1.dish}</h3>
                                    <p className="text-gray-200 text-sm leading-relaxed">{topPick1.why}</p>
                                </div>
                            </div>
                        )}

                        {/* Runners Up (Rank 2 & 3) */}
                        {runnersUp.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {runnersUp.map((pick) => (
                                    <div key={pick.rank} className="bg-gray-800/80 p-4 rounded-2xl border border-gray-700 shadow-lg">
                                        <div className="flex justify-between items-center mb-2">
                                            <span className={`text-xs font-bold px-2 py-1 rounded-md border ${pick.rank === 2 ? 'bg-gray-200/10 text-gray-300 border-gray-500' : 'bg-orange-900/30 text-orange-300 border-orange-700'}`}>
                                                #{pick.rank} Option
                                            </span>
                                            {/* FIX: Use optional chaining */}
                                            <span className="text-gray-400 text-xs">{pick.calories}</span>
                                        </div>
                                        <h4 className="font-bold text-green-400 mb-1 truncate">{pick.dish}</h4>
                                        <p className="text-gray-400 text-xs leading-snug line-clamp-3">{pick.why}</p>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* The Trap Warning */}
                        {result.trap && (
                            <div className="bg-red-900/20 p-5 rounded-2xl border-l-4 border-red-500 relative overflow-hidden">
                                <div className="flex items-start gap-3 relative z-10">
                                    <AlertOctagon className="text-red-500 shrink-0 mt-1" size={24} />
                                    <div>
                                        <h4 className="font-bold text-red-400 mb-1">The Trap: {result.trap.dish}</h4>
                                        <p className="text-red-200/80 text-sm leading-relaxed">{result.trap.warning}</p>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Footer Buttons */}
                        <div className="flex gap-3 pt-2">
                            <button 
                                onClick={() => setResult(null)} 
                                className="flex-1 py-3.5 bg-gray-700 hover:bg-gray-600 text-white font-medium rounded-xl border border-gray-600 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                            >
                                <RefreshCw size={18} /> Reset
                            </button>
                            <button 
                                onClick={() => { setResult(null); setMenuText(''); }} 
                                className="flex-1 py-3.5 bg-gradient-to-r from-gray-700 to-gray-600 hover:from-gray-600 hover:to-gray-500 text-white font-medium rounded-xl border border-gray-500/50 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                            >
                                <Sparkles size={18} /> New Menu
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default MenuDecoder;