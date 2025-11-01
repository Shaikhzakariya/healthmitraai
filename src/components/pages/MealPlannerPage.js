// src/pages/MealPlannerPage.js
import React, { useState, useEffect, useContext } from 'react';
import { collection, query, where, getDocs, orderBy, addDoc } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Utensils, Lightbulb, ChefHat, PlusCircle } from 'lucide-react';
import FoodModal from '../common/FoodModal'; // Adjust the path as needed

const MealPlannerPage = ({ showCustomModal }) => {
    // UPDATED: Get token info and update function from context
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
    
    const [isFoodModalOpen, setIsFoodModalOpen] = useState(false);
    const [mealToLog, setMealToLog] = useState(null);

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) return;
        
        const fetchPrerequisites = async () => {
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
            const foodQuery = query(collection(db, `users/${userId}/foodEntries`), orderBy('timestamp', 'desc'), where('timestamp', '>=', new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString()));
            const foodSnapshot = await getDocs(foodQuery);
            const foods = foodSnapshot.docs.map(doc => doc.data().name);
            setRecentFoods([...new Set(foods)]);
        };
        fetchPrerequisites();
    }, [db, userId, isAuthenticated]); //

    const generateMealPlan = async () => {
        setLoading(true);
        setError(null);
        setMealPlan(null);

        // UPDATED: Check token limit before making API call
        if (hasExceededLimit) {
            setError("You have exceeded your AI token limit. Please upgrade your plan to use this feature.");
            setLoading(false);
            return;
        }

        const calorieTarget = userGoals?.dailyCalories || 2000;
        const carbTarget = userGoals?.dailyCarbs || 250;

        const prompt = `
            You are an AI Meal Planner for a health app.
            The user's goals are approximately ${calorieTarget} calories and ${carbTarget} grams of carbs per day.
            They have recently eaten these foods, which may indicate their preferences: ${recentFoods.slice(0, 15).join(', ')}.
            
            Create a simple one-day meal plan (Breakfast, Lunch, Dinner).
            For each meal, provide a meal name and your best estimate for calories and carbs.
            The total calories and carbs for the day should be close to the user's targets.
            Focus on generally healthy, balanced meals suitable for someone managing their health.
            
            Respond ONLY with a JSON object with the specified structure. Do not include any other text.
        `;
        
        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        "breakfast": { "type": "OBJECT", "properties": { "name": { "type": "STRING" }, "calories": { "type": "NUMBER" }, "carbs": { "type": "NUMBER" }}},
                        "lunch": { "type": "OBJECT", "properties": { "name": { "type": "STRING" }, "calories": { "type": "NUMBER" }, "carbs": { "type": "NUMBER" }}},
                        "dinner": { "type": "OBJECT", "properties": { "name": { "type": "STRING" }, "calories": { "type": "NUMBER" }, "carbs": { "type": "NUMBER" }}},
                        "summary": { "type": "STRING", "description": "A brief, encouraging summary of the meal plan."}
                    },
                    required: ["breakfast", "lunch", "dinner", "summary"]
                }
            }
        }; //

        try {
            const response = await fetch("/.netlify/functions/generateContent", {
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
            }); //
            if (!response.ok) throw new Error(`API error: ${response.status}`);
            
            const result = await response.json();
            const jsonString = result.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!jsonString) throw new Error("Empty response from AI.");

            // UPDATED: Add token tracking
            if (result.usageMetadata && updateUserTokens) {
                const promptTokens = result.usageMetadata.promptTokenCount || 0;
                const completionTokens = result.usageMetadata.candidatesTokenCount || 0;
                const additionalTokens = promptTokens + completionTokens;
                if (additionalTokens > 0) {
                    updateUserTokens(additionalTokens);
                }
            }

            setMealPlan(JSON.parse(jsonString));
        } catch (err) {
            setError(`Failed to generate a meal plan: ${err.message}`);
        } finally {
            setLoading(false);
        }
    };
    
    // Function to handle logging a meal (no change)
    const handleOpenLogModal = (meal, mealType) => {
        setMealToLog({
            name: meal.name,
            calories: meal.calories,
            carbohydrates: meal.carbs,
            mealType: mealType,
        });
        setIsFoodModalOpen(true);
    }; //
    
    // Function to save the meal to Firestore (no change)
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
    }; //

    const totalPlanCalories = mealPlan ? mealPlan.breakfast.calories + mealPlan.lunch.calories + mealPlan.dinner.calories : 0;
    const totalPlanCarbs = mealPlan ? mealPlan.breakfast.carbs + mealPlan.lunch.carbs + mealPlan.dinner.carbs : 0;

    // --- Render (no change) ---
    return (
        <>
            <div className="space-y-6 px-4 py-6 max-w-4xl mx-auto">
                <div className="text-center">
                    <ChefHat className="mx-auto w-12 h-12 text-green-600" />
                    <h1 className="text-2xl font-extrabold mt-2">AI Smart Meal Planner</h1>
                    <p className="text-sm text-gray-500">Get meal ideas tailored to your health goals.</p>
                </div>

                <div className="p-4 bg-gray-50 rounded-lg text-center">
                    <p className="font-semibold">Your Active Goals:</p>
                    <p className="text-sm text-gray-600">
                        Calories: ~{userGoals?.dailyCalories || '2000'} kcal | Carbs: ~{userGoals?.dailyCarbs || '250'} g
                    </p>
                    <p className="text-xs text-gray-400 mt-1">Set targets in the 'Goals' page to customize your plan.</p>
                </div>
                
                <div className="flex justify-center">
                    <button 
                        onClick={generateMealPlan} 
                        disabled={loading}
                        className="bg-green-600 text-white font-bold py-2 px-6 rounded-lg shadow-md hover:bg-green-700 flex items-center gap-2 disabled:bg-gray-400"
                    >
                        {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Lightbulb className="w-5 h-5" />}
                        {loading ? 'Planning...' : 'Generate Today\'s Plan'}
                    </button>
                </div>

                {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg text-center">{error}</div>}

                {mealPlan && (
                    <div className="space-y-4 animate-fade-in">
                        <div className="p-4 bg-blue-50 text-blue-800 rounded-lg text-center">
                            <p>{mealPlan.summary}</p>
                            <p className="font-bold mt-2">Total: ~{totalPlanCalories} kcal | ~{totalPlanCarbs}g Carbs</p>
                        </div>
                        <MealCard meal={mealPlan.breakfast} type="Breakfast" onLog={() => handleOpenLogModal(mealPlan.breakfast, "Breakfast")} />
                        <MealCard meal={mealPlan.lunch} type="Lunch" onLog={() => handleOpenLogModal(mealPlan.lunch, "Lunch")} />
                        <MealCard meal={mealPlan.dinner} type="Dinner" onLog={() => handleOpenLogModal(mealPlan.dinner, "Dinner")} />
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

const MealCard = ({ meal, type, onLog }) => (
    <div className="bg-white p-4 rounded-lg shadow-sm border">
        <div className="flex justify-between items-start">
            <div>
                <p className="text-xs font-semibold text-gray-400">{type}</p>
                <h3 className="font-bold text-lg">{meal.name}</h3>
                <p className="text-sm text-gray-600 mt-1">~{meal.calories} kcal  •  ~{meal.carbs}g carbs</p>
            </div>
            <button onClick={onLog} className="flex items-center gap-1 text-sm bg-gray-100 text-gray-700 font-semibold px-3 py-2 rounded-lg hover:bg-gray-200">
                <PlusCircle className="w-4 h-4" /> Log
            </button>
        </div>
    </div>
);

export default MealPlannerPage;