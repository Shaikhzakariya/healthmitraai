// src/pages/MealPlannerPage.js
import React, { useState, useEffect, useContext } from 'react';
import { collection, query, where, getDocs, orderBy, addDoc } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Utensils, Lightbulb, ChefHat, PlusCircle, Info } from 'lucide-react';
import FoodModal from '../common/FoodModal';

const MealPlannerPage = ({ showCustomModal }) => {
    const { 
        db, 
        userId, 
        isAuthenticated, 
        updateUserTokens, 
        hasExceededLimit 
    } = useContext(AppContext);
    
    const [mealPlan, setMealPlan] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [userGoals, setUserGoals] = useState(null);
    const [recentFoods, setRecentFoods] = useState([]);
    const [preferIndianMeals, setPreferIndianMeals] = useState(true); // Default: ON
    
    const [isFoodModalOpen, setIsFoodModalOpen] = useState(false);
    const [mealToLog, setMealToLog] = useState(null);

    // Auto-detect Indian food preference from recent entries
    useEffect(() => {
        if (recentFoods.length === 0) return;

        const indianFoodKeywords = [
            'roti', 'dal', 'paratha', 'sabzi', 'rice', 'curd', 'paneer', 'chutney',
            'idli', 'dosa', 'sambar', 'poha', 'upma', 'biryani', 'rajma', 'chole',
            'aloo', 'gobi', 'bhindi', 'palak', 'masala', 'tadka', 'jeera', 'raita'
        ];

        const hasIndianFood = recentFoods.some(food =>
            indianFoodKeywords.some(keyword => 
                food.toLowerCase().includes(keyword)
            )
        );

        if (hasIndianFood) {
            setPreferIndianMeals(true);
        }
    }, [recentFoods]);

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) return;
        
        const fetchPrerequisites = async () => {
            try {
                // Fetch active goals
                const goalsQuery = query(collection(db, `users/${userId}/goals`), where('active', '==', true));
                const goalsSnapshot = await getDocs(goalsQuery);
                const goals = goalsSnapshot.docs.reduce((acc, doc) => {
                    const data = doc.data();
                    acc[data.type] = data.targetValue;
                    return acc;
                }, {});
                setUserGoals(goals);

                // Fetch recent food entries (last 14 days)
                const foodQuery = query(
                    collection(db, `users/${userId}/foodEntries`),
                    orderBy('timestamp', 'desc'),
                    where('timestamp', '>=', new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString())
                );
                const foodSnapshot = await getDocs(foodQuery);
                const foods = foodSnapshot.docs.map(doc => doc.data().name);
                setRecentFoods([...new Set(foods)]);
            } catch (err) {
                console.error("Error fetching prerequisites:", err);
            }
        };
        fetchPrerequisites();
    }, [db, userId, isAuthenticated]);

    const generateMealPlan = async () => {
        setLoading(true);
        setError(null);
        setMealPlan(null);

        if (hasExceededLimit) {
            setError("You have exceeded your AI token limit. Please upgrade your plan to use this feature.");
            setLoading(false);
            return;
        }

        const calorieTarget = userGoals?.dailyCalories || 2000;
        const carbTarget = userGoals?.dailyCarbs || 250;

        const prompt = `
You are an AI Meal Planner for a health app in India.
User's goals: ~${calorieTarget} calories, ~${carbTarget}g carbs per day.
Recent foods (to infer taste): ${recentFoods.slice(0, 15).join(', ') || 'None'}.

${
  preferIndianMeals
    ? `INSTRUCTIONS: Generate a realistic, balanced INDIAN meal plan using common home-cooked foods.
       Use BILINGUAL names: Hindi + English (e.g., "Aloo Paratha + Dahi", "Dal Tadka + Jeera Rice").
       Include roti, rice, dal, sabzi, curd, salad, paneer, etc. NO Western/fancy ingredients.
       Estimate calories & carbs based on standard Indian portion sizes (e.g., 1 roti ≈ 80kcal, 15g carbs).
       Keep meals simple, tasty, and practical for daily cooking.`
    : `INSTRUCTIONS: Generate a simple, healthy global-style meal plan in clear English.
       Focus on balance, variety, and user's calorie/carb goals.`
}

Output a one-day plan: Breakfast, Lunch, Dinner.
For each meal: name (bilingual if Indian), calories, carbs.
Optional: nameHindi (for tooltip).
Total should be close to targets.

Respond ONLY with valid JSON. No explanations.

Example (Indian):
{
  "breakfast": { "name": "2 Aloo Paratha + Dahi", "nameHindi": "आलू पराठा + दही", "calories": 520, "carbs": 68 },
  ...
}
`;

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        "breakfast": {
                            type: "OBJECT",
                            properties: {
                                "name": { type: "STRING" },
                                "nameHindi": { type: "STRING" },
                                "calories": { type: "NUMBER" },
                                "carbs": { type: "NUMBER" }
                            },
                            required: ["name", "calories", "carbs"]
                        },
                        "lunch": {
                            type: "OBJECT",
                            properties: {
                                "name": { type: "STRING" },
                                "nameHindi": { type: "STRING" },
                                "calories": { type: "NUMBER" },
                                "carbs": { type: "NUMBER" }
                            },
                            required: ["name", "calories", "carbs"]
                        },
                        "dinner": {
                            type: "OBJECT",
                            properties: {
                                "name": { type: "STRING" },
                                "nameHindi": { type: "STRING" },
                                "calories": { type: "NUMBER" },
                                "carbs": { type: "NUMBER" }
                            },
                            required: ["name", "calories", "carbs"]
                        },
                        "summary": { type: "STRING" }
                    },
                    required: ["breakfast", "lunch", "dinner", "summary"]
                }
            }
        };

        try {
            const response = await fetch("/.netlify/functions/generateContent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (!response.ok) throw new Error(`API error: ${response.status}`);
            const result = await response.json();
            const jsonString = result.candidates?.[0]?.content?.parts?.[0]?.text;

            if (!jsonString) throw new Error("Empty response from AI.");

            // Token tracking
            if (result.usageMetadata && updateUserTokens) {
                const promptTokens = result.usageMetadata.promptTokenCount || 0;
                const completionTokens = result.usageMetadata.candidatesTokenCount || 0;
                const additionalTokens = promptTokens + completionTokens;
                if (additionalTokens > 0) {
                    updateUserTokens(additionalTokens);
                }
            }

            const parsed = JSON.parse(jsonString);
            setMealPlan(parsed);
        } catch (err) {
            setError(`Failed to generate plan: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    const handleOpenLogModal = (meal, mealType) => {
        setMealToLog({
            name: meal.name,
            calories: meal.calories,
            carbohydrates: meal.carbs,
            mealType: mealType,
        });
        setIsFoodModalOpen(true);
    };

    const handleSaveLoggedMeal = async (data) => {
        try {
            const entryData = {
                ...data,
                sugars: data.sugars || 0,
                protein: data.protein || 0,
                fat: data.fat || 0,
                date: new Date().toISOString().slice(0, 10),
                time: new Date().toTimeString().slice(0, 5),
                timestamp: new Date().toISOString(),
            };
            await addDoc(collection(db, `users/${userId}/foodEntries`), entryData);
            showCustomModal(`${data.name} has been logged!`);
            setIsFoodModalOpen(false);
            setMealToLog(null);
        } catch (error) {
            showCustomModal("Failed to log meal.");
            console.error(error);
        }
    };

    const totalPlanCalories = mealPlan
        ? mealPlan.breakfast.calories + mealPlan.lunch.calories + mealPlan.dinner.calories
        : 0;
    const totalPlanCarbs = mealPlan
        ? mealPlan.breakfast.carbs + mealPlan.lunch.carbs + mealPlan.dinner.carbs
        : 0;

    return (
        <>
            <div className="space-y-6 px-4 py-6 max-w-4xl mx-auto">
                <div className="text-center">
                    <ChefHat className="mx-auto w-12 h-12 text-green-600" />
                    <h1 className="text-2xl font-extrabold mt-2">AI Smart Meal Planner</h1>
                    <p className="text-sm text-gray-500">Personalized meals based on your goals & taste.</p>
                </div>

                <div className="p-4 bg-gray-50 rounded-lg text-center">
                    <p className="font-semibold">Your Active Goals:</p>
                    <p className="text-sm text-gray-600">
                        Calories: ~{userGoals?.dailyCalories || '2000'} kcal | 
                        Carbs: ~{userGoals?.dailyCarbs || '250'} g
                    </p>
                    <p className="text-xs text-gray-400 mt-1">Set targets in the 'Goals' page.</p>
                </div>

                {/* Indian Meals Toggle */}
                <div className="flex justify-center items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        id="indian-meals"
                        checked={preferIndianMeals}
                        onChange={(e) => setPreferIndianMeals(e.target.checked)}
                        className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                    />
                    <label htmlFor="indian-meals" className="text-gray-700 font-medium">
                        Prefer Indian Meals (Roti, Dal, Sabzi, etc.)
                    </label>
                </div>

                <div className="flex justify-center">
                    <button 
                        onClick={generateMealPlan} 
                        disabled={loading}
                        className="bg-green-600 text-white font-bold py-2 px-6 rounded-lg shadow-md hover:bg-green-700 flex items-center gap-2 disabled:bg-gray-400 transition"
                    >
                        {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Lightbulb className="w-5 h-5" />}
                        {loading ? 'Planning...' : "Generate Today's Plan"}
                    </button>
                </div>

                {error && (
                    <div className="p-4 bg-red-50 text-red-700 rounded-lg text-center text-sm">
                        {error}
                    </div>
                )}

                {mealPlan && (
                    <div className="space-y-4 animate-fade-in">
                        <div className="p-4 bg-blue-50 text-blue-800 rounded-lg text-center text-sm">
                            <p>{mealPlan.summary}</p>
                            <p className="font-bold mt-2">
                                Total: ~{totalPlanCalories} kcal | ~{totalPlanCarbs}g Carbs
                            </p>
                        </div>

                        <MealCard 
                            meal={mealPlan.breakfast} 
                            type="Breakfast" 
                            onLog={() => handleOpenLogModal(mealPlan.breakfast, "Breakfast")} 
                        />
                        <MealCard 
                            meal={mealPlan.lunch} 
                            type="Lunch" 
                            onLog={() => handleOpenLogModal(mealPlan.lunch, "Lunch")} 
                        />
                        <MealCard 
                            meal={mealPlan.dinner} 
                            type="Dinner" 
                            onLog={() => handleOpenLogModal(mealPlan.dinner, "Dinner")} 
                        />
                    </div>
                )}
            </div>
            
            {isFoodModalOpen && (
                <FoodModal 
                    isOpen={isFoodModalOpen}
                    onClose={() => setIsFoodModalOpen(false)}
                    onSubmit={handleSaveLoggedMeal}
                    initialData={mealToLog}
                />
            )}
        </>
    );
};

// Enhanced MealCard with Hindi tooltip
const MealCard = ({ meal, type, onLog }) => (
    <div className="bg-white p-4 rounded-lg shadow-sm border hover:shadow transition">
        <div className="flex justify-between items-start">
            <div className="flex-1">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">{type}</p>
                <div className="flex items-center gap-1 mt-1">
                    <h3 className="font-bold text-lg text-gray-800">{meal.name}</h3>
                    {meal.nameHindi && (
                        <span 
                            className="text-xs text-gray-500 cursor-help" 
                            title={meal.nameHindi}
                        >
                            <Info className="w-3.5 h-3.5 inline" />
                        </span>
                    )}
                </div>
                <p className="text-sm text-gray-600 mt-1">
                    ~{meal.calories} kcal • ~{meal.carbs}g carbs
                </p>
            </div>
            <button 
                onClick={onLog} 
                className="flex items-center gap-1 text-sm bg-green-100 text-green-700 font-semibold px-3 py-2 rounded-lg hover:bg-green-200 transition"
            >
                <PlusCircle className="w-4 h-4" /> Log
            </button>
        </div>
    </div>
);

export default MealPlannerPage;