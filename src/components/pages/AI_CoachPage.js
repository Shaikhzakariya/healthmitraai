// src/pages/AI_CoachPage.js
import React, { useState, useEffect, useContext } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Sparkles, BrainCircuit, HeartPulse, ShieldAlert, Droplet, Utensils } from 'lucide-react';

const AI_CoachPage = ({ showCustomModal }) => {
    // UPDATED: Get token info and userPlan from context
    const { 
        db, 
        userId, 
        isAuthenticated, 
        updateUserTokens, 
        hasExceededLimit,
        userPlan // Get userPlan from context
    } = useContext(AppContext);
    
    const [insights, setInsights] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchDataForAI = async () => {
        if (!db || !userId) return null;

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const sevenDaysAgoISO = sevenDaysAgo.toISOString();

        // UPDATED: Conditionally build paths based on userPlan
        const paths = {
            glucose: `users/${userId}/glucoseReadings`,
            food: `users/${userId}/foodEntries`,
            exercise: `users/${userId}/exerciseEntries`,
            imageFood: `users/${userId}/imageAnalysisHistory` // Keep image food for all
        };

        // Only add symptoms and hydration for 'Royal' (or non-Basic/Premium) plans
        if (userPlan !== 'Basic' && userPlan !== 'Premium') {
            paths.symptoms = `users/${userId}/symptomEntries`;
            paths.hydration = `users/${userId}/hydrationEntries`;
        }

        const dataPromises = Object.entries(paths).map(async ([key, path]) => {
            const q = query(
                collection(db, path),
                where('timestamp', '>=', sevenDaysAgoISO),
                orderBy('timestamp', 'desc')
            );
            const snapshot = await getDocs(q);
            return { [key]: snapshot.docs.map(doc => doc.data()) };
        });

        const results = await Promise.all(dataPromises);
        return Object.assign({}, ...results);
    }; //

    const generateInsights = async () => {
        setLoading(true);
        setError(null);
        setInsights(null);

        if (hasExceededLimit) {
                    showCustomModal("You have exceeded your monthly AI Credit limit. Please select any plan to continue using this feature.");
            setLoading(false);
            return;
        }

        const healthData = await fetchDataForAI();
        if (!healthData) {
            setError("Could not fetch user data.");
            setLoading(false);
            return;
        }

        // UPDATED: Prompt now asks for detailed, multi-sentence answers and emphasizes correlations
        const prompt = `
            You are an AI Health Coach for an app called healthmitrai.
            Analyze the following user health data from the last 7 days.
            The user is tracking their health, likely for managing a condition like diabetes.
            Provide supportive, encouraging, and informative insights. DO NOT PROVIDE MEDICAL ADVICE.
            Do not make diagnoses. Frame suggestions gently (e.g., "You might consider...", "It could be helpful to...").
            Provide detailed, multi-sentence explanations for each field. Be specific and use data points from the user's logs to back up your insights.

            User Data (Last 7 Days):
            - Glucose Readings (mg/dL): ${JSON.stringify(healthData.glucose?.slice(0, 10).map(r => ({value: r.value, time: r.time})) || [])}
            - Food Entries (Manual): ${JSON.stringify(healthData.food?.slice(0, 10).map(f => ({name: f.name, carbs: f.carbohydrates, cals: f.calories})) || [])}
            - Food Entries (Image Scan): ${JSON.stringify(healthData.imageFood?.slice(0, 5).map(f => ({title: f.title, items: f.foodItems?.length, goal_selected: f.goal_selected})) || [])}
            - Exercise Sessions: ${JSON.stringify(healthData.exercise?.slice(0, 5).map(e => ({type: e.type, duration: e.duration})) || [])}
            - Symptoms Logged: ${JSON.stringify(healthData.symptoms?.slice(0, 5).map(s => ({name: s.name, severity: s.severity, time: s.time})) || [])}
            - Hydration Logs: ${JSON.stringify(healthData.hydration?.slice(0, 10).map(h => ({amount: h.amount, time: h.timestamp.split('T')[1].slice(0,5)})) || [])}

            Key Task: Your most important job is to find and clearly explain correlations. 
            For example: "I noticed on [Date] you logged 'Headache' (Symptom). This was on a day where your 'Hydration' log was 1000mL below your goal. This might be a connection to explore."
            If Symptom or Hydration logs are empty or not provided (because the user is on a Basic/Premium plan), focus on correlations between food, exercise, and glucose.

            Based on this data, generate a JSON object with the following structure.
        `;

        // UPDATED: Conditionally build the schema
        const schemaProperties = {
            "weeklySummary": { "type": "STRING", "description": "A brief, encouraging overview of the week's activity." },
            "correlationDeepDive": { "type": "STRING", "description": "A detailed, multi-sentence explanation of the most significant correlation found this week (e.g., between food/hydration and symptoms/glucose). Use specific examples from the data." },
            "glucoseInsight": { "type": "STRING", "description": "A specific insight about glucose patterns (e.g., 'Glucose seems stable after exercise.')." },
            "foodInsight": { "type": "STRING", "description": "A specific insight about food/carb intake (e.g., 'Carb intake was highest on...')." },
            "positiveHighlight": { "type": "STRING", "description": "A detailed, multi-sentence call-out of something the user did well." },
            "actionableSuggestion": { "type": "STRING", "description": "One detailed, gentle, and non-prescriptive suggestion for the upcoming week, based on the correlationDeepDive." }
        };

        const requiredProperties = ["weeklySummary", "correlationDeepDive", "glucoseInsight", "foodInsight", "positiveHighlight", "actionableSuggestion"];

        // Add premium features only for relevant plans
        if (userPlan !== 'Basic' && userPlan !== 'Premium') {
            schemaProperties["hydrationInsight"] = { "type": "STRING", "description": "A specific insight about hydration (e.g., 'Hydration goal was met 3 times.')." };
            schemaProperties["symptomInsight"] = { "type": "STRING", "description": "A specific insight about symptom patterns (e.g., 'You logged 'Fatigue' most often in the afternoons.')." };
            requiredProperties.push("hydrationInsight", "symptomInsight");
        }

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: schemaProperties,
                    required: requiredProperties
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

            setInsights(JSON.parse(jsonString));
        } catch (err) {
            console.error("AI Insight Generation Error:", err);
            setError(`Failed to generate insights: ${err.message}`);
            if (showCustomModal) showCustomModal(`Analysis failed. Please try again later.`);
        } finally {
            setLoading(false);
        }
    };
    
    // Auto-generate insights on component load
    useEffect(() => {
        if (isAuthenticated) {
            generateInsights();
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isAuthenticated, userPlan]); // Re-run if plan changes

    // --- Render (UPDATED) ---
    return (
        <div className="space-y-6 px-4 py-6 max-w-4xl mx-auto">
            <div className="text-center">
                <BrainCircuit className="mx-auto w-12 h-12 text-blue-600" />
                <h1 className="text-2xl font-extrabold mt-2">Your AI Health Coach</h1>
                <p className="text-sm text-gray-500">Personalized insights based on your last 7 days of activity.</p>
            </div>
            
            <div className="flex justify-center">
                <button 
                    onClick={generateInsights} 
                    disabled={loading}
                    className="bg-blue-600 text-white font-bold py-2 px-6 rounded-lg shadow-md hover:bg-blue-700 flex items-center gap-2 disabled:bg-gray-400"
                >
                    {loading ? <Loader2 className="animate-spin w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                    {loading ? 'Analyzing...' : 'Generate New Insights'}
                </button>
            </div>

            {error && <div className="p-4 bg-red-50 text-red-700 rounded-lg text-center">{error}</div>}

            {insights && (
                <div className="space-y-4 animate-fade-in">
                    {/* Weekly Summary Card */}
                    <InsightCard title="Weekly Summary" icon={<HeartPulse className="text-pink-500"/>} content={insights.weeklySummary} />

                    {/* New Detailed Insight Section */}
                    <h3 className="text-xl font-bold text-gray-800 mt-6 mb-3">Key Insights</h3>
                    <div className="space-y-4">
                        {/* Special Card for Deep Dive */}
                        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-5 rounded-lg shadow-sm border border-blue-200">
                            <div className="flex items-center gap-3 mb-2">
                                <div className="p-2 bg-white rounded-full shadow-md">
                                    <Sparkles className="w-6 h-6 text-blue-600"/>
                                </div>
                                <h3 className="font-bold text-lg text-blue-800">Your AI Correlation Insight</h3>
                            </div>
                            <p className="text-gray-700 leading-relaxed">{insights.correlationDeepDive}</p>
                        </div>

                        <InsightCard title="Glucose" icon={<Droplet className="text-blue-500"/>} content={insights.glucoseInsight} />
                        <InsightCard title="Food & Carbs" icon={<Utensils className="text-orange-500"/>} content={insights.foodInsight} />
                        
                        {/* CONDITIONAL RENDERING */}
                        {insights.hydrationInsight && (
                            <InsightCard title="Hydration" icon={<Droplet className="text-cyan-500"/>} content={insights.hydrationInsight} />
                        )}
                        {insights.symptomInsight && (
                            <InsightCard title="Symptoms" icon={<ShieldAlert className="text-red-500"/>} content={insights.symptomInsight} />
                        )}
                    </div>
                    
                    {/* Coach's Notes Section */}
                    <h3 className="text-xl font-bold text-gray-800 mt-6 mb-3">Your Coach's Notes</h3>
                    <div className="space-y-4">
                        <InsightCard title="Positive Highlight" icon={<Sparkles className="text-green-500"/>} content={insights.positiveHighlight} />
                        <InsightCard title="Actionable Suggestion" icon={<Sparkles className="text-blue-500"/>} content={insights.actionableSuggestion} />
                    </div>
                </div>
            )}
            
            <div className="p-4 bg-yellow-50 border-l-4 border-yellow-400 text-yellow-800 rounded-r-lg mt-8">
                <div className="flex items-center gap-3">
                    <ShieldAlert className="w-8 h-8 flex-shrink-0" />
                    <div>
                        <h4 className="font-bold">Disclaimer</h4>
                        <p className="text-sm">AI-generated insights are for informational purposes only and are not a substitute for professional medical advice. Always consult with your healthcare provider.</p>
                    </div>
                </div>
            </div>
        </div>
    );
};

const InsightCard = ({ icon, title, content }) => (
    <div className="bg-white p-5 rounded-lg shadow-sm border">
        <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-gray-100 rounded-full">{icon}</div>
            <h3 className="font-bold text-lg">{title}</h3>
        </div>
        <p className="text-gray-700 leading-relaxed">{content}</p>
    </div>
);

export default AI_CoachPage;

