import React, { useState, useContext, useMemo } from 'react';
import {
  ChevronLeft, ScanBarcode, Upload, Info,
  Camera, X, Activity
} from 'lucide-react';
import { motion } from "framer-motion";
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
  const [mode, setMode] = useState("diabetic");

  const handleImageChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setPreview(reader.result);
      setImage(reader.result.split(',')[1]);
    };
    reader.readAsDataURL(file);
  };

  const clearImage = () => {
    setImage(null);
    setPreview(null);
    setAnalysis(null);
    setError(null);
  };

  /* =======================
     MODE-AWARE PROMPT
  ======================= */
  const advancedPrompt = useMemo(() => {
    if (mode === "diabetic") {
      return `
You are a medical-grade nutrition analysis AI.

STRICT RULES:
- Use ONLY visible label data.
- If sugar, protein, ingredients, or GI are not visible, explicitly state "NOT AVAILABLE".
- Do NOT assume numeric sugar values.
- You MAY give probabilistic inference using phrases like "likely" or "suggests", never certainty.

Focus Priority: DIABETES SAFETY

Analyze and return a structured report with:
1. Carbohydrate Profile
   - Total Carbs
   - Fiber
   - Sugars (if visible, else NOT AVAILABLE)
   - Net Carbs
2. Glycemic Risk (state if inferred)
3. Heart Risk (saturated fat focus)
4. Sodium + Fat Risk
5. Hidden Additives (only if ingredients visible)
6. Allergens (only if visible)
7. Final Verdict for DIABETES (High / Moderate / Low risk)
8. Confidence Note (what is unknown or inferred)

Tone: clinical, cautious, non-alarmist.
`;
    }

    return `
You are a medical-grade nutrition analysis AI.

STRICT RULES:
- Use ONLY visible label data.
- Explicitly mark missing data as "NOT AVAILABLE".
- Avoid diabetes-specific language unless directly relevant.
- Do NOT assume sugar values.

Focus Priority: GENERAL HEALTH

Analyze and return:
1. Calories & Energy Density
2. Carbs, Fiber, Sugars (if visible)
3. Fat Quality (especially saturated fat)
4. Sodium Risk
5. Nutritional Density (fiber/protein presence)
6. Hidden Additives (only if ingredients visible)
7. Allergens (only if visible)
8. Final Verdict for GENERAL HEALTH
9. Confidence Note (missing data)

Tone: neutral, evidence-based, consumer-friendly.
`;
  }, [mode]);

  const analyzeLabel = async () => {
    if (!image) return setError("Please upload a food label image.");
    if (hasExceededLimit) return setError("Daily analysis limit exceeded.");

    setError(null);
    setIsLoading(true);

    try {
      const payload = {
        contents: [
          {
            role: "user",
            parts: [
              { text: advancedPrompt },
              { inlineData: { mimeType: "image/jpeg", data: image } }
            ]
          }
        ]
      };

      const response = await retryWithExponentialBackoff(async () => {
        const res = await fetch("/.netlify/functions/generateContent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`API Error ${res.status}`);
        return res.json();
      });

      const text =
        response?.candidates?.[0]?.content?.parts?.[0]?.text;

      if (!text) {
        throw new Error("No readable nutrition data detected");
      }

      setAnalysis(text);

      if (response.usageMetadata && updateUserTokens) {
        const totalTokens =
          (response.usageMetadata.promptTokenCount || 0) +
          (response.usageMetadata.candidatesTokenCount || 0);
        updateUserTokens(totalTokens);
      }

    } catch (err) {
      setError(
        "Unable to read nutrition facts clearly. Please upload a clearer, well-lit label image."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full bg-pink">

      {/* HEADER */}
      <div className="flex items-center justify-between p-3 border-b bg-white">
        <button onClick={onGoBack} className="text-gray-700">
          <ChevronLeft />
        </button>

        <h2 className="text-sm sm:text-base font-bold text-gray-800 flex items-center gap-2">
          <ScanBarcode size={18} /> Label Decrypter
        </h2>

        {/* MODE TOGGLE */}
        <div className="flex bg-gray-100 rounded-full p-1">
          <button
            onClick={() => setMode("diabetic")}
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              mode === "diabetic"
                ? "bg-blue-600 text-white"
                : "text-gray-500"
            }`}
          >
            Diabetic
          </button>
          <button
            onClick={() => setMode("general")}
            className={`px-3 py-1 rounded-full text-xs font-semibold ${
              mode === "general"
                ? "bg-green-600 text-white"
                : "text-gray-500"
            }`}
          >
            General
          </button>
        </div>
      </div>

      {/* BODY */}
      <div className="flex-grow overflow-y-auto px-3 py-4 sm:px-6">

        {!analysis && !isLoading && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center justify-center min-h-[65vh] gap-5"
          >
            <div className="w-full max-w-sm rounded-2xl p-1 bg-gradient-to-br from-blue-400 to-green-400">
              {preview ? (
                <div className="relative bg-white rounded-xl p-2">
                  <img
                    src={preview}
                    alt="Label preview"
                    className="rounded-lg w-full object-contain max-h-[260px]"
                  />
                  <button
                    onClick={clearImage}
                    className="absolute -top-3 -right-3 bg-red-600 p-1.5 rounded-full text-white"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center py-10 cursor-pointer bg-white rounded-xl">
                  <Camera className="w-9 h-9 text-gray-700 mb-2" />
                  <span className="text-gray-800 text-sm font-medium">
                    Upload Food Label
                  </span>
                  <span className="text-gray-500 text-xs mt-1">
                    Camera or Gallery
                  </span>
                  <input
                    type="file"
                    hidden
                    accept="image/*"
                    onChange={handleImageChange}
                  />
                </label>
              )}
            </div>

            <button
              onClick={analyzeLabel}
              disabled={!image}
              className={`w-full max-w-sm py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition ${
                image
                  ? "bg-blue-600 hover:bg-blue-700 text-white"
                  : "bg-gray-300 text-gray-600"
              }`}
            >
              <ScanBarcode size={18} /> Analyze Food Safety
            </button>
          </motion.div>
        )}

        {isLoading && (
          <div className="flex flex-col items-center justify-center h-full gap-4 mt-20">
            <Activity className="w-12 h-12 animate-pulse text-blue-600" />
            <p className="text-gray-700 text-sm">
              Scanning Nutrition Data…
            </p>
          </div>
        )}

        {error && (
          <div className="bg-red-100 text-red-700 p-3 rounded-lg text-center text-sm">
            {error}
          </div>
        )}

        {analysis && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-5">
            <div className="bg-gradient-to-br from-[#d45d73] to-[#f571c4] border rounded-xl p-4 shadow-sm">
              <h3 className="flex items-center gap-2 text-base font-bold text-gray-800 mb-3">
                <Info size={18} /> AI Health Report
              </h3>
              <div className="prose prose-sm max-w-none text-gray-700">
                {renderBotMessage(analysis)}
              </div>
            </div>

            <button
              onClick={clearImage}
              className="w-full py-3 bg-green-600 text-white rounded-xl text-sm flex items-center justify-center gap-2"
            >
              <Upload size={16} /> Scan Another Product
            </button>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default LabelDecrypter;
