// src/pages/MealPlannerPage.js
import React, { useState, useEffect, useContext } from 'react';
import { collection, query, where, getDocs, orderBy, addDoc } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Utensils, Lightbulb, ChefHat, PlusCircle, Info, CalendarDays, FileText } from 'lucide-react'; // Added FileText
import FoodModal from '../common/FoodModal';

const MealPlannerPage = ({ showCustomModal }) => {
    const {
        db,
        userId,
        isAuthenticated,
        updateUserTokens,
        hasExceededLimit
    } = useContext(AppContext);

    const [mealPlans, setMealPlans] = useState([]); 
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [userGoals, setUserGoals] = useState(null);
    const [recentFoods, setRecentFoods] = useState([]);
    const [preferIndianMeals, setPreferIndianMeals] = useState(true);
    const [numPlans, setNumPlans] = useState(1); 
    const [isFoodModalOpen, setIsFoodModalOpen] = useState(false);
    const [mealToLog, setMealToLog] = useState(null);

    // Auto-detect Indian food preference (No changes here)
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

    // Fetch prerequisites (No changes here)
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

                // Fetch recent food entries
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
        setMealPlans([]); 

        if (hasExceededLimit) {
            showCustomModal("You have exceeded your monthly AI Credit limit. Please select any plan to continue using this feature.");
            setLoading(false);
            return;
        }

        const calorieTarget = userGoals?.dailyCalories || 2000;
        const carbTarget = userGoals?.dailyCarbs || 250;

        // UPDATED: Prompt now asks for a 'note'
        const prompt = `
You are an AI Meal Planner for a health app in India.
User's goals: ~${calorieTarget} calories, ~${carbTarget}g carbs per day.
Recent foods (to infer taste): ${recentFoods.slice(0, 15).join(', ') || 'None'}.

${preferIndianMeals
                ? `INSTRUCTIONS: Generate a realistic, balanced INDIAN meal plan using common home-cooked foods.
       Use BILINGUAL names: Hindi + English (e.g., "Aloo Paratha + Dahi", "Dal Tadka + Jeera Rice").
       Include roti, rice, dal, sabzi, curd, salad, paneer, etc. NO Western/fancy ingredients.
       Estimate calories & carbs based on standard Indian portion sizes (e.g., 1 roti ≈ 80kcal, 15g carbs).
       Keep meals simple, tasty, and practical for daily cooking. Add variety between days.`
                : `INSTRUCTIONS: Generate a simple, healthy global-style meal plan in clear English.
       Focus on balance, variety, and user's calorie/carb goals.`
            }

Output a ${numPlans}-day plan. Assign a 'day' number (1, 2, ...) to each plan.
For each meal: name (bilingual if Indian), calories, carbs, protein, fat, sugars, and a 'note'.
The 'note' must explain the portion size estimation (e.g., "Estimate based on 1 bowl dal and 2 rotis.") and add a disclaimer that values are estimates.
Optional: nameHindi (for tooltip).
Total should be close to targets for each day.

Respond ONLY with valid JSON. No explanations.

Example (Indian, 2 days):
{
  "plans": [
    {
      "day": 1,
      "breakfast": { "name": "2 Aloo Paratha + Dahi", "nameHindi": "आलू पराठा + दही", "calories": 520, "carbs": 68, "protein": 10, "fat": 8, "sugars": 5, "note": "Estimate based on 2 medium parathas and 1 bowl curd. Nutritional values can vary." },
      "lunch": { "name": "Rajma Chawal + Salad", "nameHindi": "राजमा चावल + सलाद", "calories": 600, "carbs": 90, "protein": 15, "fat": 10, "sugars": 7, "note": "Estimate based on 1 bowl rajma, 1 bowl rice, and salad. Nutritional values are estimates." },
      "dinner": { "name": "Paneer Sabzi + 2 Roti", "nameHindi": "पनीर सब्ज़ी + 2 रोटी", "calories": 480, "carbs": 55, "protein": 20, "fat": 15, "sugars": 6, "note": "Estimate based on 1 bowl paneer sabzi and 2 rotis. Nutritional values can vary." },
      "summary": "A balanced day with classic Indian comfort food."
    },
    {
      "day": 2,
      "breakfast": { "name": "Oats Upma + Curd", "nameHindi": "ओट्स उपमा + दही", "calories": 450, "carbs": 60, "protein": 12, "fat": 10, "sugars": 4, "note": "Estimate based on 1 large bowl of upma. Nutritional values are estimates." },
      "lunch": { "name": "Dal Tadka, Rice, Bhindi", "nameHindi": "दाल तड़का, चावल, भिंडी", "calories": 550, "carbs": 85, "protein": 14, "fat": 12, "sugars": 5, "note": "Estimate based on 1 bowl dal, 1 bowl rice, and 1 bowl bhindi. Nutritional values can vary." },
      "dinner": { "name": "Chicken Curry + 2 Roti", "nameHindi": "चिकन करी + 2 रोटी", "calories": 520, "carbs": 50, "protein": 25, "fat": 18, "sugars": 6, "note": "Estimate based on 2 pieces chicken curry and 2 rotis. Nutritional values are estimates." }
    }
  ]
}
`;
        // UPDATED: 'note' field added to mealSchema
        const mealSchema = {
            type: "OBJECT",
            properties: {
                "name": { type: "STRING" },
                "nameHindi": { type: "STRING" },
                "calories": { type: "NUMBER" },
                "carbs": { type: "NUMBER" },
                "protein": { type: "NUMBER" },
                "fat": { type: "NUMBER" },
                "sugars": { type: "NUMBER" },
                "note": { type: "STRING" }
            },
            required: ["name", "calories", "carbs", "protein", "fat", "sugars", "note"]
        };

        const planSchema = {
            type: "OBJECT",
            properties: {
                "day": { type: "NUMBER" },
                "breakfast": mealSchema,
                "lunch": mealSchema,
                "dinner": mealSchema,
                "summary": { type: "STRING" }
            },
            required: ["day", "breakfast", "lunch", "dinner", "summary"]
        };

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        "plans": {
                            type: "ARRAY",
                            items: planSchema
                        }
                    },
                    required: ["plans"]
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

            if (result.usageMetadata && updateUserTokens) {
                const promptTokens = result.usageMetadata.promptTokenCount || 0;
                const completionTokens = result.usageMetadata.candidatesTokenCount || 0;
                const additionalTokens = promptTokens + completionTokens;
                if (additionalTokens > 0) {
                    updateUserTokens(additionalTokens);
                }
            }

            const parsed = JSON.parse(jsonString);
            
            setMealPlans(parsed.plans || []); 
            if (!parsed.plans || parsed.plans.length === 0) {
                throw new Error("AI returned an empty plan list.");
            }

        } catch (err) {
            setError(`Failed to generate plan: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };

    // UPDATED: Now passes 'note' (as 'notes') to the modal
    const handleOpenLogModal = (meal, mealType) => {
        setMealToLog({
            name: meal.name,
            calories: meal.calories,
            carbohydrates: meal.carbs,
            protein: meal.protein,
            fat: meal.fat,
            sugars: meal.sugars,
            notes: meal.note, // Pass the note from the AI here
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

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center p-4 bg-white rounded-lg shadow-sm border">
                    <div className="flex justify-center md:justify-start items-center gap-2 text-sm">
                        <input
                            type="checkbox"
                            id="indian-meals"
                            checked={preferIndianMeals}
                            onChange={(e) => setPreferIndianMeals(e.target.checked)}
                            className="w-4 h-4 text-green-600 rounded focus:ring-green-500"
                        />
                        <label htmlFor="indian-meals" className="text-gray-700 font-medium">
                            Prefer Indian Meals
                        </label>
                    </div>

                    <div className="flex justify-center md:justify-end items-center gap-2 text-sm">
                        <label htmlFor="num-plans" className="text-gray-700 font-medium">
                            Plan for:
                        </label>
                        <select
                            id="num-plans"
                            value={numPlans}
                            onChange={(e) => setNumPlans(Number(e.target.value))}
                            className="border-gray-300 rounded-md shadow-sm focus:border-green-500 focus:ring-green-500"
                        >
                            <option value={1}>1 Day</option>
                            <option value={2}>2 Days</option>
                            <option value={3}>3 Days</option>
                        </select>
                    </div>
                </div>

                <div className="flex justify-center">
                    <button
                        onClick={generateMealPlan}
                        disabled={loading}
                        className="bg-green-600 text-white font-bold py-2 px-6 rounded-lg shadow-md hover:bg-green-700 flex items-center gap-2 disabled:bg-gray-400 transition"
                    >
                        {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Lightbulb className="w-5 h-5" />}
                        {loading ? 'Planning...' : `Generate ${numPlans > 1 ? `${numPlans}-Day` : 'Today\'s'} Plan`}
                    </button>
                </div>

                {error && (
                    <div className="p-4 bg-red-50 text-red-700 rounded-lg text-center text-sm">
                        {error}
                    </div>
                )}

                {mealPlans.length > 0 && (
                    <div className="space-y-8 animate-fade-in">
                        {mealPlans.map((plan, index) => {
                            const totalPlanCalories = plan.breakfast.calories + plan.lunch.calories + plan.dinner.calories;
                            const totalPlanCarbs = plan.breakfast.carbs + plan.lunch.carbs + plan.dinner.carbs;
                            
                            return (
                                <div key={index} className="space-y-4 pt-4 border-t border-dashed first:border-t-0">
                                    <h2 className="text-xl font-bold text-green-700 flex items-center justify-center gap-2">
                                        <CalendarDays className="w-5 h-5" />
                                        Day {plan.day || index + 1}
                                    </h2>
                                    
                                    <div className="p-4 bg-blue-50 text-blue-800 rounded-lg text-center text-sm">
                                        <p>{plan.summary}</p>
                                        <p className="font-bold mt-2">
                                            Total: ~{totalPlanCalories} kcal | ~{totalPlanCarbs}g Carbs
                                        </p>
                                    </div>

                                    <MealCard
                                        meal={plan.breakfast}
                                        type="Breakfast"
                                        onLog={() => handleOpenLogModal(plan.breakfast, "Breakfast")}
                                    />
                                    <MealCard
                                        meal={plan.lunch}
                                        type="Lunch"
                                        onLog={() => handleOpenLogModal(plan.lunch, "Lunch")}
                                    />
                                    <MealCard
                                        meal={plan.dinner}
                                        type="Dinner"
                                        onLog={() => handleOpenLogModal(plan.dinner, "Dinner")}
                                    />
                                </div>
                            );
                        })}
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

// UPDATED: MealCard component now displays the note
const MealCard = ({ meal, type, onLog }) => (
    <div className="bg-white p-4 rounded-lg shadow-sm border hover:shadow transition">
        <div className="flex justify-between items-start">
            <div className="flex-1 pr-4">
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
                    ~{meal.calories} kcal • ~{meal.carbs}g carbs • ~{meal.protein}g protein
                </p>
                {/* This is the new part, just like your screenshot */}
                {meal.note && (
                    <div className="flex items-start gap-1.5 mt-2 text-xs text-gray-500 italic">
                        <FileText className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                        <p>{meal.note}</p>
                    </div>
                )}
            </div>
            <button
                onClick={onLog}
                className="flex-shrink-0 flex items-center gap-1 text-sm bg-green-100 text-green-700 font-semibold px-3 py-2 rounded-lg hover:bg-green-200 transition"
            >
                <PlusCircle className="w-4 h-4" /> Log
            </button>
        </div>
    </div>
);

export default MealPlannerPage;