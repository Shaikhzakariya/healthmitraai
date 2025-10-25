import React, { useState, useEffect, useContext } from 'react';
import { collection, addDoc, doc, setDoc, updateDoc, increment } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Camera, Utensils, AlertCircle, Info, ShieldCheck } from 'lucide-react';
import heic2any from 'heic2any'; // ✅ Import HEIC conversion library

const ImageAnalysis = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);

    const [selectedImage, setSelectedImage] = useState(null);
    const [imagePreview, setImagePreview] = useState(null);
    const [analysisResult, setAnalysisResult] = useState(null);
    const [analysisDocId, setAnalysisDocId] = useState(null);
    const [loadingAnalysis, setLoadingAnalysis] = useState(false);
    const [error, setError] = useState(null);
    const [foodAmounts, setFoodAmounts] = useState({});
    const [instantNutrientMode, setInstantNutrientMode] = useState(false);
    const [goalUpdate, setGoalUpdate] = useState(false);
    const [displayedOverallSummary, setDisplayedOverallSummary] = useState('');
    const [displayedRecommendations, setDisplayedRecommendations] = useState({});
    const TYPING_SPEED_MS = 20;

    // ✅ Handles HEIC/normal image uploads with conversion
    const handleImageChange = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        try {
            let processedFile = file;

            // Convert HEIC/HEIF to JPEG
            if (file.type === 'image/heic' || file.name.toLowerCase().endsWith('.heic')) {
                const blob = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.9 });
                processedFile = new File([blob], file.name.replace(/\.heic$/i, '.jpg'), { type: 'image/jpeg' });
            }

            setSelectedImage(processedFile);
            setImagePreview(URL.createObjectURL(processedFile));
            setAnalysisResult(null);
            setAnalysisDocId(null);
            setDisplayedOverallSummary('');
            setDisplayedRecommendations({});
            setFoodAmounts({});
            setError(null);
        } catch (err) {
            console.error('HEIC conversion failed:', err);
            setError('Unable to process HEIC image. Please use JPG or PNG.');
        }
    };

    const handleAmountChange = (itemId, value) => {
        const amount = parseFloat(value) || 0;
        setFoodAmounts((prev) => ({
            ...prev,
            [itemId]: amount >= 0 ? amount : 0,
        }));
    };

    const calculateNutrition = (valuePer100g, amount) => {
        if (!amount || amount <= 0) return valuePer100g;
        return ((valuePer100g * amount) / 100).toFixed(1);
    };

    const toggleInstantNutrientMode = () => {
        setInstantNutrientMode((prev) => !prev);
    };

    useEffect(() => {
        if (!analysisResult || instantNutrientMode) return;

        const animate = () => {
            if (analysisResult.foodItems && analysisResult.foodItems.length > 0) {
                let itemIndex = 0;
                const typeRecommendations = () => {
                    if (itemIndex < analysisResult.foodItems.length) {
                        const item = analysisResult.foodItems[itemIndex];
                        let charIndex = 0;
                        const interval = setInterval(() => {
                            setDisplayedRecommendations((prev) => ({
                                ...prev,
                                [item.id]: item.recommendation.substring(0, charIndex + 1),
                            }));
                            charIndex++;
                            if (charIndex === item.recommendation.length) {
                                clearInterval(interval);
                                itemIndex++;
                                typeRecommendations();
                            }
                        }, TYPING_SPEED_MS);
                    } else {
                        typeSummary();
                    }
                };
                typeRecommendations();
            } else if (analysisResult.overallSummaryForDiabetics) {
                typeSummary();
            }
        };

        const typeSummary = () => {
            let summaryIndex = 0;
            const summaryInterval = setInterval(() => {
                setDisplayedOverallSummary(
                    analysisResult.overallSummaryForDiabetics.substring(0, summaryIndex + 1)
                );
                summaryIndex++;
                if (summaryIndex === analysisResult.overallSummaryForDiabetics.length) {
                    clearInterval(summaryInterval);
                }
            }, TYPING_SPEED_MS);
        };

        animate();
    }, [analysisResult, instantNutrientMode]);

    useEffect(() => {
        const timer = setTimeout(async () => {
            if (!db || !userId || !analysisDocId || !analysisResult || !analysisResult.foodItems) return;

            const updatedFoodItems = analysisResult.foodItems.map((item) => ({
                ...item,
                user_amount: foodAmounts[item.id] || 100,
                calculated_carbs: parseFloat(calculateNutrition(item.carbohydrates_g, foodAmounts[item.id] || 100)),
                calculated_calories: parseFloat(calculateNutrition(item.calories_kcal, foodAmounts[item.id] || 100)),
            }));

            try {
                await setDoc(
                    doc(db, `users/${userId}/imageAnalysisHistory/${analysisDocId}`),
                    { foodItems: updatedFoodItems },
                    { merge: true }
                );
            } catch (err) {
                console.error('Error updating history:', err);
            }
        }, 1000);

        return () => clearTimeout(timer);
    }, [foodAmounts, db, userId, analysisDocId, analysisResult]);

    const analyzeImage = async () => {
        if (!selectedImage) {
            showCustomModal('Please select an image first.');
            return;
        }

        setLoadingAnalysis(true);
        setAnalysisResult(null);
        setAnalysisDocId(null);
        setDisplayedOverallSummary('');
        setDisplayedRecommendations({});
        setFoodAmounts({});
        setError(null);

        const reader = new FileReader();
        reader.readAsDataURL(selectedImage);
        reader.onloadend = async () => {
            const base64ImageData = reader.result.split(',')[1];

            const prompt = `Analyze the food item(s) in this image for a diabetic patient...`;

            const payload = {
                contents: [{ role: 'user', parts: [{ text: prompt }, { inlineData: { mimeType: selectedImage.type, data: base64ImageData } }] }],
                generationConfig: {
                    responseMimeType: 'application/json',
                    responseSchema: {
                        type: 'OBJECT',
                        properties: {
                            foodItems: {
                                type: 'ARRAY',
                                items: {
                                    type: 'OBJECT',
                                    properties: {
                                        foodItem: { type: 'STRING' },
                                        indianName: { type: 'STRING' },
                                        carbohydrates_g: { type: 'NUMBER' },
                                        sugar_level: { type: 'STRING' },
                                        calories_kcal: { type: 'NUMBER' },
                                        diabeticSuitability: { type: 'STRING' },
                                        diabeticFriendly: { type: 'STRING' },
                                        recommendation: { type: 'STRING' },
                                    },
                                },
                            },
                            otherItems: { type: 'ARRAY', items: { type: 'STRING' } },
                            overallSummaryForDiabetics: { type: 'STRING' },
                        },
                    },
                },
            };

            try {
                const response = await fetch('/.netlify/functions/generateContent', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(payload),
                });

                if (!response.ok) throw new Error(`API error: ${response.status}`);

                const result = await response.json();
                // UPDATED: Track token usage if available in response
                if (result.usageMetadata && db && userId) {
                    const promptTokens = result.usageMetadata.promptTokenCount || 0;
                    const completionTokens = result.usageMetadata.candidatesTokenCount || 0;
                    const additionalTokens = promptTokens + completionTokens;
                    if (additionalTokens > 0) {
                        const userDocRef = doc(db, `users/${userId}`);
                        await updateDoc(userDocRef, {
                            totalTokensUsed: increment(additionalTokens)
                        }).catch(console.error);
                    }
                }
                const jsonString = result.candidates?.[0]?.content?.parts?.[0]?.text;
                if (!jsonString) throw new Error('Empty response from AI.');

                const parsedJson = JSON.parse(jsonString);
                const foodItemsWithIds = parsedJson.foodItems
                    ? parsedJson.foodItems.map((item) => ({
                        ...item,
                        id: Math.random().toString(36).substr(2, 9),
                        user_amount: 100,
                        calculated_carbs: item.carbohydrates_g,
                        calculated_calories: item.calories_kcal,
                    }))
                    : [];

                const finalResult = { ...parsedJson, foodItems: foodItemsWithIds };
                setAnalysisResult(finalResult);
                const initialAmounts = foodItemsWithIds.reduce((acc, item) => ({ ...acc, [item.id]: 100 }), {});
                setFoodAmounts(initialAmounts);

                if (db && userId && isAuthenticated) {
                    const docRef = await addDoc(collection(db, `users/${userId}/imageAnalysisHistory`), {
                        timestamp: new Date().toISOString(),
                        title: finalResult.foodItems?.[0]?.foodItem || 'Food Analysis',
                        goal_selected: goalUpdate,
                        ...finalResult,
                    });
                    setAnalysisDocId(docRef.id);

                    showCustomModal(
                        goalUpdate
                            ? 'Analysis saved! The nutritional data will be applied to your goals.'
                            : 'Analysis saved to your history.'
                    );
                }
            } catch (err) {
                console.error('Error during analysis:', err);
                setError(`An error occurred: ${err.message}`);
                showCustomModal(`Analysis failed: ${err.message}`);
            } finally {
                setLoadingAnalysis(false);
            }
        };
    };

    const getSugarColor = (level) => {
        const sugarLevel = level?.toLowerCase();
        if (sugarLevel === 'high') return 'text-red-600';
        if (sugarLevel === 'medium') return 'text-yellow-600';
        if (sugarLevel === 'low') return 'text-green-600';
        return 'text-gray-700';
    };

    return (
        <div className="min-h-screen bg-gradient-to-b from-blue-50 to-gray-100 flex flex-col items-center p-4 sm:p-8">
            <div className="w-full max-w-2xl">
                <h2 className="text-4xl font-extrabold text-gray-800 mb-8 text-center flex items-center justify-center gap-2">
                    <Utensils className="w-8 h-8 text-blue-600" /> Food Image Analysis
                </h2>

                <div className="bg-white p-6 rounded-2xl shadow-lg border border-gray-200 transition-all duration-300 hover:shadow-xl">
                    <div className="flex flex-col items-center space-y-6">
                        <label htmlFor="imageUpload" className="cursor-pointer bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-8 rounded-full shadow-md flex items-center justify-center gap-2 transition-all duration-300">
                            <Camera className="w-6 h-6" /> Upload Food Image
                            <input type="file" id="imageUpload" accept="image/*" onChange={handleImageChange} className="hidden" />
                        </label>

                        {imagePreview && (
                            <div className="w-full max-w-md border-2 border-gray-200 p-2 rounded-xl overflow-hidden shadow-inner transition-transform duration-300 hover:scale-105 flex justify-center">
                                <img src={imagePreview} alt="Preview" className="w-72 h-72 object-cover rounded-lg" />
                            </div>
                        )}

                        <button
                            onClick={analyzeImage}
                            disabled={!selectedImage || loadingAnalysis}
                            className="w-full max-w-md py-3 px-8 rounded-full shadow-md flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold disabled:bg-gray-400 disabled:cursor-not-allowed transition-all duration-300"
                        >
                            {loadingAnalysis && <Loader2 className="animate-spin w-6 h-6" />}
                            {loadingAnalysis ? 'Analyzing...' : 'Analyze Image'}
                        </button>
                    </div>
                </div>

                {error && (
                    <div className="mt-6 bg-red-50 border border-red-200 text-red-700 px-6 py-4 rounded-xl flex items-center gap-2">
                        <AlertCircle className="w-6 h-6" />
                        <span><strong>Error:</strong> {error}</span>
                    </div>
                )}

                {analysisResult && (
                    <div className="mt-8 bg-white p-4 rounded-2xl shadow-lg border border-gray-200 space-y-6">
                        <h3 className="text-2xl font-semibold text-gray-800 flex items-center gap-2">
                            <Utensils className="w-6 h-6 text-blue-600" /> Analysis Results
                        </h3>
                        {/* ...rest of the rendering remains the same */}
                    </div>
                )}
            </div>
        </div>
    );
};

export default ImageAnalysis;
