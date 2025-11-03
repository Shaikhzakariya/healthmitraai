// src/pages/AI_CoachPage.js
import React, { useState, useEffect, useContext } from 'react';
import { collection, query, where, getDocs, orderBy } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Sparkles, BrainCircuit, HeartPulse, ShieldAlert } from 'lucide-react';

const AI_CoachPage = ({ showCustomModal }) => {
    // UPDATED: Get token info and update function from context
    const { 
        db, 
        userId, 
        isAuthenticated, 
        updateUserTokens, 
        hasExceededLimit 
    } = useContext(AppContext);
    
    const [insights, setInsights] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const fetchDataForAI = async () => {
        if (!db || !userId) return null;

        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
        const sevenDaysAgoISO = sevenDaysAgo.toISOString();

        const paths = {
            glucose: `users/${userId}/glucoseReadings`,
            food: `users/${userId}/foodEntries`,
            exercise: `users/${userId}/exerciseEntries`,
            symptoms: `users/${userId}/symptomEntries`
        };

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

        // UPDATED: Check token limit before making API call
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

        const prompt = `
            You are an AI Health Coach for an app called healthmitrai.
            Analyze the following user health data from the last 7 days.
            The user is tracking their health, likely for managing a condition like diabetes.
            Provide supportive, encouraging, and informative insights. DO NOT PROVIDE MEDICAL ADVICE.
            Do not make diagnoses or prescribe treatments. Frame suggestions gently (e.g., "You might consider...", "It could be helpful to...").

            User Data:
            - Glucose Readings (mg/dL): ${JSON.stringify(healthData.glucose?.slice(0, 15).map(r => ({value: r.value, time: r.time})) || [])}
            - Food Entries: ${JSON.stringify(healthData.food?.slice(0, 15).map(f => ({name: f.name, carbs: f.carbohydrates, cals: f.calories})) || [])}
            - Exercise Sessions: ${JSON.stringify(healthData.exercise?.slice(0, 10).map(e => ({type: e.type, duration: e.duration})) || [])}
            - Symptoms Logged: ${JSON.stringify(healthData.symptoms?.slice(0, 10).map(s => ({name: s.name, severity: s.severity})) || [])}

            Based on this data, generate a JSON object with the following structure.
            Keep each text field concise (1-3 sentences).
        `;

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        "weeklySummary": { "type": "STRING", "description": "A brief, encouraging overview of the week's activity." },
                        "keyObservation": { "type": "STRING", "description": "The single most important pattern or correlation you noticed." },
                        "positiveHighlight": { "type": "STRING", "description": "Something the user did well, like consistent exercise or stable glucose levels." },
                        "actionableSuggestion": { "type": "STRING", "description": "One gentle, non-prescriptive suggestion for the upcoming week." }
                    },
                    required: ["weeklySummary", "keyObservation", "positiveHighlight", "actionableSuggestion"]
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
    }, [isAuthenticated]); //

    // --- Render (no change) ---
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
                    <InsightCard title="Weekly Summary" icon={<HeartPulse className="text-pink-500"/>} content={insights.weeklySummary} />
                    <InsightCard title="Key Observation" icon={<Sparkles className="text-yellow-500"/>} content={insights.keyObservation} />
                    <InsightCard title="Positive Highlight" icon={<Sparkles className="text-green-500"/>} content={insights.positiveHighlight} />
                    <InsightCard title="Actionable Suggestion" icon={<Sparkles className="text-blue-500"/>} content={insights.actionableSuggestion} />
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