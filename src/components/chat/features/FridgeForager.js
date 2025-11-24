import React, { useState, useContext } from 'react';
import { ChevronLeft, Refrigerator, ChefHat, Sparkles, Plus, X, Clock, Leaf, Flame, Zap, Heart } from 'lucide-react';
import { retryWithExponentialBackoff } from '../../../utils/apiUtils';
import { renderBotMessage } from '../../../utils/messageRenderer';
import AppContext from '../../../contexts/AppContext';

const FridgeForager = ({ onGoBack }) => {
    const { updateUserTokens, hasExceededLimit } = useContext(AppContext);
    const [ingredients, setIngredients] = useState([]);
    const [currentInput, setCurrentInput] = useState('');
    const [recipes, setRecipes] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const addIngredient = () => {
        if (currentInput.trim() && !ingredients.includes(currentInput.trim())) {
            setIngredients([...ingredients, currentInput.trim()]);
            setCurrentInput('');
        }
    };

    const removeIngredient = (ing) => {
        setIngredients(ingredients.filter(i => i !== ing));
    };

    const handleKeyDown = (e) => {
        if (e.key === 'Enter') addIngredient();
    };

    const findRecipes = async () => {
        if (ingredients.length === 0) { setError("Add at least one ingredient."); return; }
        if (hasExceededLimit) { setError("Token limit exceeded."); return; }

        setIsLoading(true);
        setError(null);
        setRecipes(null);

        try {
            const prompt = `I have these ingredients: ${ingredients.join(', ')}. 
            Suggest 2 creative, healthy recipes I can make. 
            Assume I have basic pantry staples (oil, salt, pepper, basic spices).
            Format nicely with Markdown. Title each recipe clearly.`;

            const payload = { contents: [{ role: "user", parts: [{ text: prompt }] }] };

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
                    const tokens = (response.usageMetadata.promptTokenCount || 0) + (response.usageMetadata.candidatesTokenCount || 0);
                    if (tokens > 0) updateUserTokens(tokens);
                }
                setRecipes(response.candidates[0].content.parts[0].text);
            }
        } catch (err) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        // Changed h-[500px] to h-full for responsive container filling
        <div className="flex flex-col h-full bg-transparent">
            {/* Header */}
            <div className="flex-shrink-0 flex items-center justify-between border-b border-purple-700/50 p-4 pb-2">
                <button onClick={onGoBack} className="p-2 -ml-2 rounded-full hover:bg-gray-700/50 transition-colors">
                    <ChevronLeft size={24} className="text-gray-400 hover:text-purple-400" />
                </button>
                <h2 className="text-lg sm:text-xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-blue-400 to-cyan-500 flex items-center gap-2">
                    <Refrigerator size={20} className="sm:w-6 sm:h-6" /> <span>Fridge Forager</span>
                </h2>
                <div className="w-8"></div> {/* Spacer for alignment */}
            </div>

            {/* Scrollable Content */}
            <div className="flex-grow overflow-y-auto custom-scrollbar p-4 sm:p-6">
                {!recipes && !isLoading && (
                    <div className="flex flex-col items-center h-full animate-fade-in">
                        <div className="bg-gray-800/60 p-5 sm:p-6 rounded-2xl w-full max-w-lg border border-blue-500/30 shadow-lg backdrop-blur-sm">
                            <h3 className="text-center text-gray-200 mb-4 font-medium text-lg">What's in your kitchen?</h3>

                            {/* Input Group */}
                            <div className="flex gap-2 mb-4">
                                <input
                                    type="text"
                                    value={currentInput}
                                    onChange={(e) => setCurrentInput(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    placeholder="e.g. Eggs, Spinach..."
                                    className="flex-grow p-3 sm:p-4 rounded-xl bg-gray-700/80 text-white border border-gray-600 focus:ring-2 focus:ring-blue-500 outline-none placeholder-gray-400 text-base"
                                />
                                <button 
                                    onClick={addIngredient} 
                                    className="bg-blue-600 hover:bg-blue-700 text-white px-4 sm:px-5 rounded-xl transition-all active:scale-95 shadow-lg flex items-center justify-center"
                                >
                                    <Plus size={24} />
                                </button>
                            </div>

                            {/* Chips Container */}
                            <div className="flex flex-wrap gap-2 mb-6 min-h-[60px] content-start bg-gray-900/30 p-3 rounded-xl border border-gray-700/50">
                                {ingredients.length === 0 && (
                                    <div className="w-full text-center py-4">
                                        <span className="text-gray-500 text-sm italic">No ingredients added yet.</span>
                                    </div>
                                )}
                                {ingredients.map(ing => (
                                    <span key={ing} className="bg-gradient-to-r from-gray-700 to-gray-800 text-blue-300 px-3 py-2 rounded-lg text-sm flex items-center gap-2 border border-blue-500/30 animate-scale-in shadow-sm">
                                        {ing} 
                                        <button onClick={() => removeIngredient(ing)} className="p-0.5 rounded-full hover:bg-white/10 active:bg-white/20 transition-colors">
                                            <X size={14} className="text-blue-200/70" />
                                        </button>
                                    </span>
                                ))}
                            </div>

                            <button 
                                onClick={findRecipes} 
                                disabled={ingredients.length === 0} 
                                className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 text-white py-4 rounded-xl font-bold shadow-lg hover:shadow-cyan-500/25 disabled:opacity-50 disabled:shadow-none transition-all transform active:scale-[0.98] flex justify-center items-center gap-2 text-base sm:text-lg"
                            >
                                <ChefHat size={22} /> Find Recipes
                            </button>
                        </div>
                    </div>
                )}

                {isLoading && (
                    <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                        <div className="relative">
                             <div className="absolute inset-0 bg-blue-500 blur-xl opacity-20 animate-pulse"></div>
                             <Sparkles size={48} className="relative z-10 animate-spin text-blue-400 duration-[3000ms]" />
                        </div>
                        <p className="text-gray-300 animate-pulse">Chef AI is creating recipes...</p>
                    </div>
                )}

                {error && <div className="p-4 bg-red-900/50 text-red-200 rounded-xl text-center border border-red-700/50">{error}</div>}

                {recipes && (
                    <div className="space-y-6 animate-fade-in pb-4">
                        {(() => {
                            const recipeBlocks = recipes.split('##').filter(block => block.trim());
                            return recipeBlocks.map((block, index) => {
                                const lines = block.trim().split('\n').filter(line => line.trim());
                                const title = lines[0]?.replace(/\*\*|##/g, '').trim() || `Recipe ${index + 1}`;
                                const body = lines.slice(1).join('\n');

                                const timeMatch = body.match(/⏰\s*([\w\s]+)/i);
                                const difficultyMatch = body.match(/(easy|medium|hard)/i);
                                const servingsMatch = body.match(/(\d+)\s*(servings?|people)/i);

                                const cookingTime = timeMatch ? timeMatch[1].trim() : "15–25 min";
                                const difficulty = difficultyMatch ? difficultyMatch[1].trim() : "Medium";
                                const servings = servingsMatch ? servingsMatch[1] : "2";

                                const difficultyColor =
                                    difficulty.toLowerCase() === 'easy' ? 'bg-green-500/10 text-green-300 border-green-500/30' :
                                        difficulty.toLowerCase() === 'hard' ? 'bg-red-500/10 text-red-300 border-red-500/30' :
                                            'bg-yellow-500/10 text-yellow-300 border-yellow-500/30';

                                return (
                                    <div
                                        key={index}
                                        className="relative bg-gray-800/80 rounded-2xl overflow-hidden border border-purple-500/20 shadow-xl backdrop-blur-sm"
                                    >
                                        <div className="p-5 sm:p-8">
                                            {/* Header Section */}
                                            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
                                                <div className="flex-1">
                                                    <h6 className=" font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-300 via-pink-300 to-cyan-300 leading-tight">
                                                        {title}
                                                    </h6>
                                                    {/* Metadata Badges - Scrollable on very small screens */}
                                                    <div className="flex flex-wrap gap-2 mt-3">
                                                        <span className="px-3 py-1 rounded-full bg-gray-700/50 border border-gray-600 text-gray-300 text-xs font-medium flex items-center gap-1.5 whitespace-nowrap">
                                                            <Clock className="w-3.5 h-3.5" /> {cookingTime}
                                                        </span>
                                                        <span className={`px-3 py-1 rounded-full ${difficultyColor} border text-xs font-medium flex items-center gap-1.5 whitespace-nowrap`}>
                                                            {difficulty === 'Easy' ? <Leaf className="w-3.5 h-3.5" /> :
                                                                difficulty === 'Hard' ? <Flame className="w-3.5 h-3.5" /> :
                                                                    <Zap className="w-3.5 h-3.5" />}
                                                            {difficulty}
                                                        </span>
                                                        <span className="px-3 py-1 rounded-full bg-gray-700/50 border border-gray-600 text-gray-300 text-xs font-medium whitespace-nowrap">
                                                            Serves {servings}
                                                        </span>
                                                    </div>
                                                </div>

                                            </div>

                                            {/* Recipe Content */}
                                            <div className="prose prose-invert prose-sm sm:prose-base max-w-none bot-prose text-gray-300 leading-relaxed">
                                                {renderBotMessage(body)}
                                            </div>
                                        </div>
                                    </div>
                                );
                            });
                        })()}

                        {/* Action Buttons - Stacked on mobile */}
                        <div className="flex flex-col gap-3 pt-4">
                            <button
                                onClick={() => setRecipes(null)}
                                className="w-full py-3.5 bg-gradient-to-r from-purple-600 to-pink-600 text-white font-bold rounded-xl shadow-lg hover:shadow-purple-500/25 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                            >
                                <Sparkles size={20} /> Generate New Recipes
                            </button>

                            <button
                                onClick={onGoBack}
                                className="w-full py-3.5 bg-gray-700/80 hover:bg-gray-700 text-white font-medium rounded-xl border border-gray-600 active:bg-gray-600 transition-all flex items-center justify-center gap-2"
                            >
                                <ChefHat size={20} /> Back to Features
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default FridgeForager;