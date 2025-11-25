import React, { useState, useContext } from 'react';
import { ChevronLeft, ScanBarcode, Upload, AlertTriangle, CheckCircle, Info, Camera, X } from 'lucide-react';
import { retryWithExponentialBackoff } from '../../../utils/apiUtils';
import { renderBotMessage } from '../../../utils/messageRenderer';
import AppContext from '../../../contexts/AppContext';

const LabelDecrypter = ({ onGoBack }) => {
    const { updateUserTokens, hasExceededLimit } = useContext(AppContext);
    const [image, setImage] = useState(null);
    const [preview, setPreview] = useState(null);
    const [analysis, setAnalysis] = useState(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState(null);

    const handleImageChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onloadend = () => {
                setPreview(reader.result);
                setImage(reader.result.split(',')[1]); // Base64 sans prefix
            };
            reader.readAsDataURL(file);
        }
    };

    const clearImage = () => {
        setImage(null);
        setPreview(null);
        setAnalysis(null);
        setError(null);
    }

    const analyzeLabel = async () => {
        if (!image) { setError("Please upload an image."); return; }
        if (hasExceededLimit) { setError("Token limit exceeded."); return; }

        setIsLoading(true);
        setError(null);

        try {
            // *** ADVANCED PROMPT FOR DIABETES ***
            const prompt = `Analyze this nutrition label/ingredients list with a focus on diabetes and general health. 
1) **Diabetes Impact**: Identify and quantify Total Carbohydrates, Added Sugars, and Fiber. Calculate an estimated **Net Carb** count (Total Carbs - Fiber - Sugar Alcohols, if present). Comment on the **Glycemic Index** (HI/MOD/LOW) risk based on ingredients (e.g., refined grains). 
2) **Hidden Risks**: Highlight hidden sugars (e.g., dextrose, maltodextrin), harmful additives, or major allergens.
3) **Verdict**: Give a concise verdict (Diabetes-Friendly/Moderate/Not Recommended) and a brief justification for both general health and diabetes management.`;
            // **********************************
            
            const payload = {
                contents: [{
                    role: "user",
                    parts: [
                        { text: prompt },
                        { inlineData: { mimeType: "image/jpeg", data: image } }
                    ]
                }]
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
                setAnalysis(response.candidates[0].content.parts[0].text);
            }
        } catch (err) {
            setError("Failed to analyze image. Ensure it's a clear photo.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        // Changed container to full height flex
        <div className="flex flex-col h-full bg-transparent">
             {/* Header */}
             <div className="flex items-center justify-center relative border-b border-purple-700/50 p-4 pb-2">
                <h2 className=" text-lg sm:text-xl font-semibold text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-red-500 flex items-center gap-2">
                    <ScanBarcode size={20} className="sm:w-6 sm:h-6" /> <span className="leading-none">Label Decrypter</span>

                </h2>
                <div className="w-8"></div>
            </div>

            {/* Scrollable Area */}
            <div className="flex-grow overflow-y-auto custom-scrollbar p-4 sm:p-6">
                {!analysis && !isLoading && (
                    <div className="flex flex-col items-center justify-center min-h-[50vh] text-center space-y-6">
                        {/* Upload Container */}
                        <div className={`
                            relative w-full max-w-md p-1 
                            rounded-3xl transition-all duration-300
                            ${preview ? 'bg-transparent border-0' : 'bg-gradient-to-br from-pink-700 to-purple-800 border-2 border-dashed border-gray-600 hover:border-orange-500'}
                        `}>
                            {preview ? (
                                <div className="relative group">
                                    <img 
                                        src={preview} 
                                        alt="Label" 
                                        className="w-full h-auto max-h-[320px] object-contain rounded-2xl shadow-2xl border border-gray-600" 
                                    />
                                    <button 
                                        onClick={clearImage} 
                                        className="absolute -top-3 -right-3 bg-red-500 text-white rounded-full p-2 shadow-lg hover:bg-red-600 transition-colors transform hover:scale-110 active:scale-95"
                                    >
                                        <X size={20}/>
                                    </button>
                                </div>
                            ) : (
                                <label className="flex flex-col items-center justify-center py-12 px-4 cursor-pointer active:scale-[0.98] transition-transform">
                                    <div className="w-16 h-16 bg-gray-800 rounded-full flex items-center justify-center mb-4 shadow-inner">
                                        <Camera className="w-8 h-8 text-orange-400" />
                                    </div>
                                    <span className="text-gray-200 text-base ">Upload Label Photo</span>
                                    <span className="text-gray-400 text-sm mt-2">Take a photo or choose from gallery</span>
                                    <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
                                </label>
                            )}
                        </div>
                        
                        {/* Analyze Button */}
                        <button 
                            onClick={analyzeLabel} 
                            disabled={!image}
                            className={`
                                w-full max-w-md py-2 rounded-xl font-bold shadow-lg 
                                flex items-center justify-center gap-2 text-base
                                transition-all duration-300 transform active:scale-[0.98]
                                ${image 
                                    ? 'bg-gradient-to-r from-orange-600 to-red-600 text-white hover:shadow-orange-500/25' 
                                    : 'bg-pink-700 text-gray-500 cursor-not-allowed opacity-50'}
                            `}
                        >
                            <ScanBarcode size={24} />
                            Analyze Safety
                        </button>
                        
                        {!image && (
                            <p className="text-xs text-gray-500 max-w-xs">
                                Tip: Ensure text on the ingredient list is clear and readable.
                            </p>
                        )}
                    </div>
                )}

                {isLoading && (
                     <div className="flex flex-col items-center justify-center h-full text-center space-y-6">
                        <div className="relative">
                            <div className="absolute inset-0 bg-orange-500 blur-xl opacity-20 animate-pulse"></div>
                            <ScanBarcode size={64} className="relative z-10 animate-bounce text-orange-400" />
                        </div>
                        <div>
                            <p className="text-lg font-medium text-white mb-1">Scanning...</p>
                            <p className="text-sm text-gray-400">Detecting hidden sugars & additives</p>
                        </div>
                    </div>
                )}

                {error && <div className="p-4 bg-red-900/50 text-red-200 rounded-xl text-center border border-red-700/50 shadow-lg">{error}</div>}

                {analysis && (
                    <div className="animate-fade-in space-y-6">
                        {/* Result Card */}
                        <div className="bg-pink-800/80 p-5 sm:p-6 rounded-2xl border border-orange-500/30 shadow-xl backdrop-blur-sm">
                             <div className="flex items-center gap-3 mb-4 border-b border-gray-700/50 pb-3">
                                <div className="p-2 bg-orange-500/20 rounded-lg">
                                    <Info size={24} className="text-orange-400"/>
                                </div>
                                <h3 className="text-xl font-bold text-gray-100">Analysis Result</h3>
                             </div>
                             
                             <div className="prose prose-invert prose-sm sm:prose-base max-w-none bot-prose text-gray-300 leading-relaxed">
                                {renderBotMessage(analysis)}
                            </div>
                        </div>

                        {/* Reset Button */}
                        <div className="flex justify-center pb-4">
                            <button 
                                onClick={clearImage} 
                                className="w-full sm:w-auto px-8 py-3 bg-blue-700 hover:bg-gray-600 text-white font-medium rounded-full shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2"
                            >
                                <Upload size={18} /> Scan Another Label
                            </button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default LabelDecrypter;