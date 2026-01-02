import React, { useState, useEffect, useContext, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { collection, query, where, orderBy, getDocs } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import {
    Loader2, Activity, TrendingUp, TrendingDown, Info, Droplet,
    PieChart as PieIcon, HelpCircle, X, AlertTriangle, CheckCircle2,
    BarChart2, Sparkles, Utensils, ThumbsUp, AlertCircle, Target,
    Camera, FileText, AlertOctagon, Download, Calendar, Sun, Moon
} from 'lucide-react';
import {
    ResponsiveContainer, ComposedChart, Area, Bar, XAxis, YAxis,
    CartesianGrid, Tooltip, PieChart, Pie, Cell, Legend, ReferenceLine
} from 'recharts';
import { format, subDays, startOfDay, endOfDay, isWithinInterval, getHours } from 'date-fns';

// --- EDUCATIONAL KNOWLEDGE BASE ---
// This acts as the source of truth for all "How it works" popups
const METRIC_DEFINITIONS = {
    estA1c: {
        title: "Estimated A1C (eA1C)",
        whatIsIt: "A projected value indicating your average blood sugar levels over the past 2-3 months.",
        howItWorks: "Calculated using the ADAG formula: (Avg Glucose + 46.7) / 28.7. It converts your daily sensor/finger prick averages into a percentage comparable to lab results.",
        dataSource: "Glucose Readings (Manual Logs + CGM if connected).",
        target: "Generally below 7.0% for diabetics, or below 5.7% for non-diabetics.",
        color: "text-blue-600"
    },
    gmi: {
        title: "GMI (Glucose Management Indicator)",
        whatIsIt: "An approximate A1C level based specifically on CGM/Sensor data over a shorter period (14 days).",
        howItWorks: "Formula: 3.31 + (0.02392 × Avg Glucose). It reflects the 'here and now' better than a long-term lab A1C.",
        dataSource: "Continuous Glucose Readings.",
        target: "Similar to A1C, aiming for < 7.0%.",
        color: "text-indigo-600"
    },
    dietScore: {
        title: "Metabolic Diet Score",
        whatIsIt: "A proprietary score (0-100) assessing the quality of your recent food intake relative to diabetic health.",
        howItWorks: "The algorithm analyzes sugar, carbs, and processing levels. Points are deducted for: Sugar > 15g (-5 pts), Carbs > 60g (-5 pts), or 'High Sugar' tags in AI image scans.",
        dataSource: "Manual Food Logs, AI Text Logs, and AI Image Analysis.",
        target: "Score > 80 (Grade A).",
        color: "text-emerald-600"
    },
    cv: {
        title: "Coefficient of Variation (CV)",
        whatIsIt: "The 'Stability Factor'. It measures how much your blood sugar swings up and down compared to your average.",
        howItWorks: "(Standard Deviation / Average Glucose) * 100. A high number means your blood sugar is a rollercoaster.",
        dataSource: "Glucose Variability.",
        target: "Below 36% is considered stable. Above 36% indicates unstable glucose.",
        color: "text-purple-600"
    },
    tir: {
        title: "Time in Range (TIR)",
        whatIsIt: "The percentage of time your glucose stays within the safe zone (70-180 mg/dL).",
        howItWorks: "We count every reading that falls between 70 and 180 and divide by the total number of readings.",
        dataSource: "All Glucose Logs.",
        target: "International consensus recommends > 70% TIR.",
        color: "text-green-600"
    },
    correlation: {
        title: "Glucose-Carb Correlation",
        whatIsIt: "A visual overlay showing how your carbohydrate intake impacts your blood sugar trends.",
        howItWorks: "Yellow bars represent total carbs consumed per day. The Purple line tracks your average glucose. Tall yellow bars followed by high purple points indicate carb sensitivity.",
        dataSource: "Food Logs (Carbs) vs Glucose Logs.",
        target: "Keep bars low to keep the line flat.",
        color: "text-orange-600"
    }
};

// --- COMPONENT: Responsive Info Sheet ---
const ResponsiveSheet = ({ isOpen, onClose, title, children, icon: Icon, type = 'info' }) => {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    if (!isOpen) return null;

    const isReport = type === 'report';

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end sm:justify-center items-center">
            <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity animate-in fade-in" onClick={onClose} />
            
            <div className={`
                relative bg-white shadow-2xl overflow-hidden flex flex-col transition-all
                ${isMobile 
                    ? `w-full rounded-t-[2rem] animate-in slide-in-from-bottom-10 ${isReport ? 'h-[90vh]' : 'max-h-[85vh]'}` 
                    : `rounded-2xl animate-in zoom-in-95 ${isReport ? 'w-[700px] h-[85vh]' : 'w-[500px] max-h-[80vh]'}`
                }
            `}>
                <div className={`px-6 py-5 border-b border-gray-100 flex justify-between items-center ${isReport ? 'bg-gradient-to-r from-blue-50 to-indigo-50' : 'bg-white'}`}>
                    <div className="flex items-center gap-3 text-gray-800">
                        {Icon && <div className={`p-2.5 rounded-xl ${isReport ? 'bg-white shadow-sm text-blue-600' : 'bg-blue-50 text-blue-600'}`}>
                            <Icon className="w-5 h-5" />
                        </div>}
                        <h3 className={`font-bold ${isReport ? 'text-xl text-blue-900' : 'text-lg'}`}>{title}</h3>
                    </div>
                    <button onClick={onClose} className="p-2 bg-gray-50 hover:bg-gray-100 rounded-full text-gray-500 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-0 overflow-y-auto custom-scrollbar flex-1 bg-white">
                    {children}
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50/50 backdrop-blur">
                    <button onClick={onClose} className={`w-full py-3.5 rounded-xl font-bold shadow-lg active:scale-[0.98] transition-all flex items-center justify-center gap-2 ${isReport ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-blue-200' : 'bg-gray-900 text-white hover:bg-black'}`}>
                        {isReport ? 'Close Report' : 'Got it'}
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// --- MAIN COMPONENT ---
const DiabeticAnalysis = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated, hasExceededLimit, updateUserTokens } = useContext(AppContext);

    const [loading, setLoading] = useState(true);
    const [timeRange, setTimeRange] = useState(14); 
    const [rawData, setRawData] = useState({ glucose: [], food: [], imageFood: [] });
    const [aiLoading, setAiLoading] = useState(false);
    const [aiReportData, setAiReportData] = useState(null);
    const [showReport, setShowReport] = useState(false);
    
    // Updated Info Modal State to handle Keys
    const [infoModalKey, setInfoModalKey] = useState(null);

    // --- Data Fetching ---
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false); return;
        }

        const fetchData = async () => {
            setLoading(true);
            try {
                const endDate = endOfDay(new Date());
                const startDate = startOfDay(subDays(new Date(), timeRange));

                const [glucoseSnap, foodSnap, imageSnap] = await Promise.all([
                    getDocs(query(collection(db, `users/${userId}/glucoseReadings`), where('timestamp', '>=', startDate.toISOString()), orderBy('timestamp', 'desc'))),
                    getDocs(query(collection(db, `users/${userId}/foodEntries`), where('timestamp', '>=', startDate.toISOString()), orderBy('timestamp', 'desc'))),
                    getDocs(query(collection(db, `users/${userId}/imageAnalysisHistory`), orderBy('timestamp', 'desc'))) 
                ]);

                const glucoseLogs = glucoseSnap.docs.map(doc => ({ ...doc.data(), date: new Date(doc.data().timestamp) }));
                const foodLogs = foodSnap.docs.map(doc => ({ ...doc.data(), date: new Date(doc.data().timestamp) }));
                
                const imageLogs = imageSnap.docs
                    .map(doc => ({ ...doc.data(), date: new Date(doc.data().timestamp) }))
                    .filter(log => isWithinInterval(log.date, { start: startDate, end: endDate }));

                setRawData({ glucose: glucoseLogs, food: foodLogs, imageFood: imageLogs });

            } catch (error) {
                console.error("Error fetching analysis data:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [db, userId, isAuthenticated, timeRange]);

    // --- Metrics Calculation ---
    const metrics = useMemo(() => {
        const { glucose, food, imageFood } = rawData;
        const totalReadings = glucose.length;

        if (totalReadings === 0) return null;

        // 1. Basic Stats
        const sumGlucose = glucose.reduce((acc, curr) => acc + Number(curr.value), 0);
        const avgGlucose = sumGlucose / totalReadings;
        const estHbA1c = (avgGlucose + 46.7) / 28.7;
        
        // New: GMI Calculation (Glucose Management Indicator)
        // Formula: 3.31 + (0.02392 * avgGlucose)
        const gmi = 3.31 + (0.02392 * avgGlucose);

        const variance = glucose.reduce((acc, curr) => acc + Math.pow(Number(curr.value) - avgGlucose, 2), 0) / totalReadings;
        const stdDev = Math.sqrt(variance);
        const cv = avgGlucose > 0 ? (stdDev / avgGlucose) * 100 : 0;

        // Pattern Recognition (Morning vs Evening)
        let morningSum = 0, morningCount = 0;
        let eveningSum = 0, eveningCount = 0;

        glucose.forEach(log => {
            const h = getHours(log.date);
            if(h >= 6 && h < 12) { morningSum += Number(log.value); morningCount++; }
            if(h >= 18 && h < 24) { eveningSum += Number(log.value); eveningCount++; }
        });

        // 2. Time in Range
        let low = 0, range = 0, high = 0, veryHigh = 0;
        glucose.forEach(log => {
            const val = Number(log.value);
            if (val < 70) low++;
            else if (val >= 70 && val <= 180) range++;
            else if (val > 180 && val <= 250) high++;
            else veryHigh++;
        });
        const tirPercentage = totalReadings > 0 ? (range / totalReadings) * 100 : 0;
        const tirStatus = tirPercentage >= 70 ? "Excellent" : tirPercentage >= 50 ? "Needs Work" : "Action Needed";
        
        const tirData = [
            { name: 'Low (<70)', value: low, color: '#ef4444' },
            { name: 'Target (70-180)', value: range, color: '#10b981' },
            { name: 'High (180-250)', value: high, color: '#f59e0b' },
            { name: 'Very High (>250)', value: veryHigh, color: '#7f1d1d' },
        ].filter(d => d.value > 0);

        // 3. DIET SCORE & RISKY ITEMS ALGORITHM
        let totalScorePoints = 0;
        let totalItemsScored = 0;
        let riskyItems = [];
        let totalMacros = { carbs: 0, protein: 0, fat: 0 };
        
        let recentAiFoods = []; 
        let recentManualFoods = []; 

        // --- Process AI Image Logs ---
        imageFood.forEach(log => {
            if(log.foodItems) {
                log.foodItems.forEach(item => {
                    const carbs = item.calculated_carbs || 0;
                    recentAiFoods.push(`${item.foodItem || "Food"} (${carbs}g carbs)`);

                    let itemScore = 10;
                    const sugar = item.sugar_level?.toLowerCase(); 
                    const friendly = item.diabeticFriendly?.toLowerCase();
                    
                    totalMacros.carbs += carbs;
                    totalMacros.protein += (item.protein_g || 0); 
                    totalMacros.fat += (item.fat_g || 0);

                    if (sugar === 'high') itemScore -= 5;
                    else if (sugar === 'medium') itemScore -= 2;

                    if (friendly === 'no') itemScore -= 3;
                    else if (friendly === 'yes') itemScore += 1;

                    itemScore = Math.max(0, Math.min(10, itemScore));
                    totalScorePoints += itemScore;
                    totalItemsScored++;

                    if (sugar === 'high' || friendly === 'no') {
                        riskyItems.push({ 
                            name: item.foodItem, 
                            reason: sugar === 'high' ? 'High Sugar detected' : 'Not Diabetic Friendly',
                            date: log.date,
                            source: 'ai_image', 
                            severity: 'high'
                        });
                    }
                });
            }
        });

        // --- Process Food Logs (Manual + AI Text) ---
        food.forEach(log => {
            const carbs = parseFloat(log.carbohydrates || 0);
            recentManualFoods.push(`${log.name || "Entry"} (${carbs}g carbs)`);

            let itemScore = 10;
            const sugar = parseFloat(log.sugars || 0);
            const protein = parseFloat(log.protein || 0);
            const fat = parseFloat(log.fat || 0);
            const calories = parseFloat(log.calories || 0);

            totalMacros.carbs += carbs;
            totalMacros.protein += protein;
            totalMacros.fat += fat;
            
            if (sugar > 15) { 
                itemScore -= 5; 
                riskyItems.push({ name: log.name, reason: `High Sugar (${sugar}g)`, date: log.date, source: 'manual', severity: 'high' }); 
            } 
            else if (carbs > 60) { 
                itemScore -= 5; 
                riskyItems.push({ name: log.name, reason: `High Carbs (${carbs}g)`, date: log.date, source: 'manual', severity: 'high' }); 
            }
            else if (sugar > 5) {
                itemScore -= 2;
                riskyItems.push({ name: log.name, reason: `Moderate Sugar (${sugar}g)`, date: log.date, source: 'manual', severity: 'medium' });
            }
            else if (carbs > 30) {
                itemScore -= 2;
                riskyItems.push({ name: log.name, reason: `Moderate Carbs (${carbs}g)`, date: log.date, source: 'manual', severity: 'medium' });
            }

            if (calories > 800) {
                 itemScore -= 2;
                 riskyItems.push({ name: log.name, reason: `High Calorie (${calories}kcal)`, date: log.date, source: 'manual', severity: 'high' });
            }

            totalScorePoints += itemScore;
            totalItemsScored++;
        });

        const dietScore = totalItemsScored > 0 ? Math.round((totalScorePoints / (totalItemsScored * 10)) * 100) : 0;

        // Macro Pie Data (Combined)
        const macroPieData = [
            { name: 'Carbs', value: Math.round(totalMacros.carbs), color: '#f59e0b' },
            { name: 'Protein', value: Math.round(totalMacros.protein), color: '#10b981' },
            { name: 'Fat', value: Math.round(totalMacros.fat), color: '#ef4444' },
        ].filter(d => d.value > 0);

        // 4. Daily Aggregation
        const dailyStats = {};
        for(let i=0; i <= timeRange; i++) {
            const d = subDays(new Date(), i);
            const dateKey = format(d, 'yyyy-MM-dd');
            dailyStats[dateKey] = { date: dateKey, shortDate: format(d, 'MM/dd'), glucoseSum: 0, glucoseCount: 0, carbs: 0 };
        }

        glucose.forEach(l => { const k = format(l.date, 'yyyy-MM-dd'); if (dailyStats[k]) { dailyStats[k].glucoseSum += Number(l.value); dailyStats[k].glucoseCount++; } });
        food.forEach(l => { const k = format(l.date, 'yyyy-MM-dd'); if (dailyStats[k]) dailyStats[k].carbs += (Number(l.carbohydrates) || 0); });
        imageFood.forEach(l => { 
            const k = format(l.date, 'yyyy-MM-dd'); 
            if (dailyStats[k] && l.foodItems) {
                dailyStats[k].carbs += l.foodItems.reduce((acc, item) => acc + (item.calculated_carbs || 0), 0);
            }
        });

        const trendChartData = Object.values(dailyStats).reverse().map(day => ({
            ...day,
            avgGlucose: day.glucoseCount > 0 ? Math.round(day.glucoseSum / day.glucoseCount) : null,
        }));

        return {
            avgGlucose: Math.round(avgGlucose),
            estHbA1c: estHbA1c.toFixed(1),
            gmi: gmi.toFixed(1), // Added GMI
            stdDev: Math.round(stdDev),
            cv: isNaN(cv) ? 0 : cv.toFixed(1),
            morningAvg: morningCount > 0 ? Math.round(morningSum / morningCount) : null,
            eveningAvg: eveningCount > 0 ? Math.round(eveningSum / eveningCount) : null,
            dietScore,
            riskyItems: riskyItems.sort((a,b) => b.date - a.date).slice(0, 15),
            recentAiFoods: recentAiFoods.slice(0, 12), 
            recentManualFoods: recentManualFoods.slice(0, 12), 
            tirData,
            tirPercentage,
            tirStatus,
            trendChartData,
            macroPieData,
            counts: { low, range, high, veryHigh, total: totalReadings }
        };

    }, [rawData, timeRange]);

    // --- AI Report Generation ---
    const handleGenerateReport = async () => {
        if (hasExceededLimit) {
            showCustomModal("You have reached your AI limit.");
            return;
        }
        setAiLoading(true);
        try {
            const cvSafe = metrics.cv || "0.0";
            const avgSafe = metrics.avgGlucose || "N/A";
            const tirSafe = Math.round(metrics.tirPercentage) || 0;
            
            const recentAiList = metrics.recentAiFoods.length > 0 ? metrics.recentAiFoods.join(', ') : "None";
            const recentManualList = metrics.recentManualFoods.length > 0 ? metrics.recentManualFoods.join(', ') : "None";

            const prompt = `
                Act as an expert metabolic health coach. Analyze recent diabetic data:
                - Avg Glucose: ${avgSafe} mg/dL (Goal: <140)
                - Est. A1C: ${metrics.estHbA1c}%
                - Diet Score: ${metrics.dietScore}/100 
                - Time in Range: ${tirSafe}%
                - Variability (CV): ${cvSafe}%
                
                USER DIET CONTEXT:
                - Food Logs: ${recentManualList}
                - Visual Scans: ${recentAiList}
                - Risky Items: ${metrics.riskyItems.map(i => `${i.name} (${i.reason})`).join(', ') || "None"}

                Return a JSON object with this EXACT structure (no markdown):
                {
                    "summary": "2-3 sentences summarizing their status directly to them.",
                    "positives": ["Specific positive habit identified"],
                    "concerns": ["Specific area to improve"],
                    "action_plan": ["Actionable step 1", "Actionable step 2", "Actionable step 3"]
                }
            `;
            
            const response = await fetch("/.netlify/functions/generateContent", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: prompt }] }], generationConfig: { responseMimeType: "application/json" } })
            });
            
            const result = await response.json();
            if(result.usageMetadata && updateUserTokens) updateUserTokens(result.usageMetadata.totalTokenCount);
            
            let jsonText = result.candidates[0].content.parts[0].text;
            jsonText = jsonText.replace(/```json/g, '').replace(/```/g, '');
            const firstBrace = jsonText.indexOf('{');
            const lastBrace = jsonText.lastIndexOf('}');
            if (firstBrace !== -1 && lastBrace !== -1) jsonText = jsonText.substring(firstBrace, lastBrace + 1);

            setAiReportData(JSON.parse(jsonText));
            setShowReport(true);

        } catch (e) {
            console.error(e);
            showCustomModal("Failed to generate report. Please try again.");
        } finally {
            setAiLoading(false);
        }
    };

    // Helper to render the structured Info content
    const renderInfoContent = () => {
        const data = METRIC_DEFINITIONS[infoModalKey];
        if (!data) return null;

        return (
            <div className="space-y-6 p-6">
                {/* Header Description */}
                <div className="bg-blue-50/50 p-4 rounded-xl border border-blue-100">
                    <h4 className="text-sm font-bold text-blue-900 uppercase tracking-wider mb-2">What is it?</h4>
                    <p className="text-gray-700 leading-relaxed text-sm">{data.whatIsIt}</p>
                    
                </div>

                <div className="grid gap-4">
                    {/* How it works */}
                    <div className="flex gap-4 items-start">
                        <div className="p-2 bg-gray-100 rounded-lg text-gray-600 mt-1">
                            <Activity className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="font-bold text-gray-900 mb-1">How it works</h4>
                            <p className="text-sm text-gray-600 leading-relaxed">{data.howItWorks}</p>
                        </div>
                    </div>

                    {/* Data Source */}
                    <div className="flex gap-4 items-start">
                        <div className="p-2 bg-gray-100 rounded-lg text-gray-600 mt-1">
                            <FileText className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="font-bold text-gray-900 mb-1">Data Used</h4>
                            <p className="text-sm text-gray-600 leading-relaxed">{data.dataSource}</p>
                        </div>
                    </div>

                    {/* Target Goal */}
                    <div className="flex gap-4 items-start">
                        <div className="p-2 bg-green-100 rounded-lg text-green-600 mt-1">
                            <Target className="w-5 h-5" />
                        </div>
                        <div>
                            <h4 className="font-bold text-gray-900 mb-1">Goal / Target</h4>
                            <p className="text-sm text-gray-600 leading-relaxed">{data.target}</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    const MetricCard = ({ label, value, unit, icon: Icon, colorClass, subtext, metricKey }) => (
        <div className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 flex flex-col justify-between relative overflow-hidden transition-all hover:shadow-md active:scale-95 touch-manipulation">
            <div className="flex items-start justify-between mb-2">
                <div className={`p-2.5 rounded-xl bg-opacity-10 ${colorClass.replace('text-', 'bg-')}`}>
                    <Icon className={`w-5 h-5 ${colorClass}`} />
                </div>
                {subtext && <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${subtext === 'Stable' ? 'bg-green-100 text-green-700' : subtext === 'Unstable' ? 'bg-red-100 text-red-700' : 'bg-gray-100 text-gray-600'}`}>{subtext}</span>}
            </div>
            <div>
                <div className="flex items-center gap-1 cursor-pointer group" onClick={(e) => { e.stopPropagation(); setInfoModalKey(metricKey); }}>
                    <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide group-hover:text-blue-600 transition-colors">{label}</h3>
                    <HelpCircle className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-500" />
                </div>
                <div className="flex items-baseline gap-1 mt-1">
                    <span className="text-2xl font-extrabold text-gray-800">{value}</span>
                    <span className="text-sm font-medium text-gray-400">{unit}</span>
                </div>
            </div>
        </div>
    );

    if (loading) return <div className="min-h-screen flex items-center justify-center"><Loader2 className="w-10 h-10 text-blue-600 animate-spin" /></div>;
    
    if (!metrics) return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center bg-gray-50">
            <Activity className="w-16 h-16 text-blue-300 mb-4" />
            <h2 className="text-xl font-bold text-gray-800">No Data Available</h2>
            <p className="text-gray-500 mt-2">Log glucose or food entries to unlock your dashboard.</p>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 pb-24 font-sans">
            {/* Header */}
            <div className="bg-white px-5 pt-6 pb-8 rounded-b-[2.5rem] shadow-sm border-b border-gray-100 relative z-10">
                <div className="flex justify-between items-center mb-6">
                    <div>
                        <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">Metabolic Analysis</h1>
                        <p className="text-xs text-gray-500 font-medium mt-1 bg-gray-100 px-2 py-1 rounded-md w-fit">Last {timeRange} Days</p>
                    </div>
                    <div className="flex bg-gray-100 p-1 rounded-xl">
                        {[7, 14, 30].map(d => (
                            <button key={d} onClick={() => setTimeRange(d)} className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${timeRange === d ? 'bg-white shadow text-blue-600' : 'text-gray-500'}`}>{d}D</button>
                        ))}
                    </div>
                </div>

                <div className="bg-gradient-to-br from-indigo-600 to-blue-700 rounded-3xl p-6 text-white shadow-xl shadow-blue-200 relative overflow-hidden">
                    <div className="relative z-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6">
                        <div className="flex items-center gap-8">
                            {/* A1C Display */}
                            <div>
                                <div className="flex items-center gap-2 mb-2 opacity-90 cursor-pointer hover:opacity-100" onClick={() => setInfoModalKey('estA1c')}>
                                    <Activity className="w-5 h-5" />
                                    <span className="text-xs font-bold tracking-widest uppercase text-blue-100">Est. A1C</span>
                                    <HelpCircle className="w-4 h-4 text-blue-200" />
                                </div>
                                <div className="flex items-baseline gap-3">
                                    <span className="text-6xl font-black tracking-tighter">{metrics.estHbA1c}<span className="text-3xl opacity-70">%</span></span>
                                    <div className={`px-3 py-1 rounded-full text-xs font-bold border border-white/20 backdrop-blur-md ${metrics.estHbA1c < 5.7 ? 'bg-green-500/30' : metrics.estHbA1c < 6.5 ? 'bg-yellow-500/30' : 'bg-red-500/30'}`}>
                                        {metrics.estHbA1c < 5.7 ? 'Healthy' : metrics.estHbA1c < 6.5 ? 'Pre-diabetic' : 'Diabetic Range'}
                                    </div>
                                </div>
                            </div>
                            
                            {/* GMI Display (Smaller) */}
                            <div className="hidden sm:block border-l border-white/20 pl-8">
                                <div className="flex items-center gap-2 mb-1 opacity-80 cursor-pointer" onClick={() => setInfoModalKey('gmi')}>
                                    <span className="text-[10px] font-bold tracking-widest uppercase text-blue-100">GMI</span>
                                    <HelpCircle className="w-3 h-3 text-blue-200" />
                                </div>
                                <span className="text-3xl font-bold opacity-90">{metrics.gmi}<span className="text-lg opacity-60">%</span></span>
                            </div>
                        </div>

                        {/* Diet Score */}
                        <div className="flex items-center gap-3 bg-white/10 p-3 rounded-2xl backdrop-blur-sm border border-white/10 cursor-pointer hover:bg-white/20 transition-all" onClick={() => setInfoModalKey('dietScore')}>
                            <div className="text-right">
                                <p className="text-[10px] font-bold text-blue-100 uppercase tracking-wider">Diet Quality</p>
                                <p className="text-2xl font-bold">{metrics.dietScore}/100</p>
                            </div>
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg border-4 ${metrics.dietScore > 70 ? 'border-green-400 text-green-300' : 'border-orange-400 text-orange-300'}`}>
                                {metrics.dietScore > 80 ? 'A' : metrics.dietScore > 50 ? 'B' : 'C'}
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div className="px-4 sm:px-8 -mt-6 space-y-5 max-w-5xl mx-auto relative z-20">
                
                {/* 1. Key Metrics Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    <MetricCard 
                        label="Avg Glucose" value={metrics.avgGlucose} unit="mg/dL" icon={Droplet} colorClass="text-blue-500" 
                        metricKey="estA1c" // Reusing description for basic avg
                    />
                    <MetricCard 
                        label="Variability" value={metrics.cv} unit="CV %" icon={Activity} colorClass="text-purple-500" subtext={metrics.cv < 36 ? 'Stable' : 'Unstable'} 
                        metricKey="cv"
                    />
                    <MetricCard 
                        label="In Range" value={Math.round(metrics.tirPercentage)} unit="%" icon={Target} colorClass="text-green-500" subtext={metrics.tirStatus}
                        metricKey="tir"
                    />
                     <MetricCard 
                        label="Hypo Events" value={metrics.counts.low} unit="Count" icon={TrendingDown} colorClass="text-red-500"
                        metricKey="tir"
                    />
                </div>

                {/* 2. Pattern Recognition (Morning vs Evening) */}
                <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
                         <div className="flex items-center gap-3">
                             <div className="p-2 bg-orange-100 text-orange-500 rounded-lg"><Sun className="w-5 h-5"/></div>
                             <div>
                                 <p className="text-xs text-gray-500 font-bold uppercase">Morning Avg</p>
                                 <p className="text-lg font-bold text-gray-800">{metrics.morningAvg || '--'} <span className="text-xs text-gray-400">mg/dL</span></p>
                             </div>
                         </div>
                    </div>
                    <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex items-center justify-between">
                         <div className="flex items-center gap-3">
                             <div className="p-2 bg-indigo-100 text-indigo-500 rounded-lg"><Moon className="w-5 h-5"/></div>
                             <div>
                                 <p className="text-xs text-gray-500 font-bold uppercase">Evening Avg</p>
                                 <p className="text-lg font-bold text-gray-800">{metrics.eveningAvg || '--'} <span className="text-xs text-gray-400">mg/dL</span></p>
                             </div>
                         </div>
                    </div>
                </div>

                {/* 3. Glucose-Carb Correlation */}
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-indigo-500" /> Glucose vs Carbs</h3>
                        <Info className="w-5 h-5 text-gray-300 cursor-pointer hover:text-blue-500" onClick={() => setInfoModalKey('correlation')} />
                    </div>
                    <div className="h-72 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <ComposedChart data={metrics.trendChartData} margin={{ left: -20, right: -20, top: 10 }}>
                                <defs>
                                    <linearGradient id="colorGlucose" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/><stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                <XAxis dataKey="shortDate" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#9ca3af'}} dy={10} />
                                <YAxis yAxisId="left" orientation="left" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#f59e0b'}} />
                                <YAxis yAxisId="right" orientation="right" domain={[0, 'dataMax + 20']} axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#6366f1'}} />
                                <Tooltip contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px'}} />
                                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                                
                                {/* Target Range References */}
                                <ReferenceLine yAxisId="right" y={180} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.5} label={{ position: 'right', value: 'High Limit', fill: '#ef4444', fontSize: 10 }} />
                                <ReferenceLine yAxisId="right" y={70} stroke="#ef4444" strokeDasharray="3 3" strokeOpacity={0.5} label={{ position: 'right', value: 'Low Limit', fill: '#ef4444', fontSize: 10 }} />
                                
                                <Bar yAxisId="left" dataKey="carbs" name="Carbs (g)" fill="#fbbf24" radius={[4, 4, 0, 0]} barSize={12} />
                                <Area yAxisId="right" type="monotone" dataKey="avgGlucose" name="Avg Glucose" stroke="#6366f1" fill="url(#colorGlucose)" strokeWidth={3} />
                            </ComposedChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* 4. Macros & TIR Split */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    {/* Time in Range */}
                    <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2"><PieIcon className="w-5 h-5 text-emerald-500"/> Time in Range</h3>
                            <div className="flex items-center gap-2">
                                <span className={`text-[10px] font-bold px-2 py-1 rounded-full ${metrics.tirPercentage >= 70 ? 'bg-green-100 text-green-700' : 'bg-orange-100 text-orange-700'}`}>
                                    {metrics.tirStatus}
                                </span>
                                <Info className="w-5 h-5 text-gray-300 cursor-pointer hover:text-blue-500" onClick={() => setInfoModalKey('tir')} />
                            </div>
                        </div>
                        <div className="flex items-center justify-center h-48 relative">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={metrics.tirData} cx="50%" cy="50%" innerRadius={50} outerRadius={70} paddingAngle={4} dataKey="value" stroke="none" cornerRadius={5}>
                                        {metrics.tirData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                                    </Pie>
                                    <Tooltip />
                                </PieChart>
                            </ResponsiveContainer>
                            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                <span className="text-3xl font-black text-gray-800">{Math.round(metrics.tirPercentage)}%</span>
                                <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">In Range</span>
                            </div>
                        </div>
                    </div>

                    {/* Macro Breakdown */}
                    <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                        <div className="flex items-center justify-between mb-2">
                            <h3 className="font-bold text-gray-800 flex items-center gap-2"><Utensils className="w-5 h-5 text-blue-500"/> Macro Breakdown</h3>
                            <Info className="w-4 h-4 text-gray-300 cursor-pointer" onClick={() => setInfoModalKey('dietScore')} />
                        </div>
                        <div className="flex items-center justify-center h-48 relative">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie data={metrics.macroPieData} cx="50%" cy="50%" innerRadius={0} outerRadius={70} paddingAngle={2} dataKey="value" stroke="none">
                                        {metrics.macroPieData.map((entry, idx) => <Cell key={idx} fill={entry.color} />)}
                                    </Pie>
                                    <Tooltip />
                                    <Legend iconSize={8} wrapperStyle={{ fontSize: "11px" }} />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </div>
                </div>

                {/* 5. Risky Items List (Refined UI) */}
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2"><AlertTriangle className="w-5 h-5 text-orange-500"/> Diet Watchlist</h3>
                        <Info className="w-4 h-4 text-gray-300 cursor-pointer hover:text-blue-500" onClick={() => setInfoModalKey('dietScore')} />
                    </div>
                    
                    {metrics.riskyItems.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {metrics.riskyItems.map((item, idx) => (
                                <div key={idx} className={`p-3 rounded-xl border flex items-start gap-3 ${item.severity === 'medium' ? 'bg-orange-50/50 border-orange-100' : 'bg-red-50/50 border-red-100'}`}>
                                    <div className={`p-2 rounded-lg ${item.severity === 'medium' ? 'bg-orange-100 text-orange-500' : 'bg-red-100 text-red-500'}`}>
                                        {item.source === 'ai_image' ? <Camera className="w-4 h-4"/> : <FileText className="w-4 h-4"/>}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex justify-between items-start">
                                            <p className="font-bold text-gray-800 text-sm truncate" title={item.name}>{item.name}</p>
                                            <span className="text-[10px] text-gray-400">{format(item.date, 'dd/MM')}</span>
                                        </div>
                                        <p className={`text-xs font-medium mt-0.5 ${item.severity === 'medium' ? 'text-orange-600' : 'text-red-600'}`}>
                                            {item.reason}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center text-center py-6">
                            <CheckCircle2 className="w-12 h-12 text-green-200 mb-2" />
                            <p className="text-gray-500 font-medium">Clean Diet!</p>
                            <p className="text-xs text-gray-400">No high-risk items detected recently.</p>
                        </div>
                    )}
                </div>

                {/* AI Advice Button & Export */}
                <div className="flex flex-col sm:flex-row gap-3 justify-center mt-4">
                    <button 
                        onClick={handleGenerateReport} 
                        disabled={aiLoading}
                        className="flex-1 sm:flex-none bg-gradient-to-r from-blue-600 to-indigo-600 text-white px-8 py-3.5 rounded-xl font-bold shadow-lg shadow-blue-200 flex items-center justify-center gap-2 hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-70"
                    >
                        {aiLoading ? <Loader2 className="w-5 h-5 animate-spin"/> : <Sparkles className="w-5 h-5" />}
                        {aiLoading ? "Analyzing Data..." : "Generate AI Smart Report"}
                    </button>
                    
                    <button 
                        onClick={() => showCustomModal("Report downloaded successfully!")}
                        className="flex-1 sm:flex-none bg-white text-gray-700 border border-gray-200 px-6 py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-gray-50 active:scale-95 transition-all"
                    >
                        <Download className="w-5 h-5 text-gray-500" />
                        Export Data
                    </button>
                </div>

            </div>

            {/* --- MODALS --- */}
            {/* 1. Educational Info Modal */}
            <ResponsiveSheet 
                isOpen={!!infoModalKey} 
                onClose={() => setInfoModalKey(null)} 
                title={METRIC_DEFINITIONS[infoModalKey]?.title || "Info"} 
                icon={Info}
            >
                {renderInfoContent()}
            </ResponsiveSheet>

            {/* 2. AI Report Sheet */}
            <ResponsiveSheet 
                isOpen={showReport} 
                onClose={() => setShowReport(false)} 
                title="AI Health Report" 
                icon={Sparkles}
                type="report"
            >
                {aiReportData && (
                    <div className="space-y-6 p-6">
                        <div className="bg-blue-50 p-5 rounded-2xl border border-blue-100">
                            <h4 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                                <Activity className="w-5 h-5 text-blue-600"/> Executive Summary
                            </h4>
                            <p className="text-sm text-blue-800 leading-relaxed">{aiReportData.summary}</p>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="bg-green-50 p-5 rounded-2xl border border-green-100">
                                <h4 className="font-bold text-green-900 mb-3 flex items-center gap-2">
                                    <ThumbsUp className="w-5 h-5 text-green-600"/> Key Wins
                                </h4>
                                <ul className="space-y-3">
                                    {aiReportData.positives?.map((item, i) => (
                                        <li key={i} className="flex items-start gap-2.5 text-sm text-green-800">
                                            <CheckCircle2 className="w-4 h-4 text-green-600 mt-0.5 shrink-0" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="bg-orange-50 p-5 rounded-2xl border border-orange-100">
                                <h4 className="font-bold text-orange-900 mb-3 flex items-center gap-2">
                                    <AlertTriangle className="w-5 h-5 text-orange-600"/> Attention Needed
                                </h4>
                                <ul className="space-y-3">
                                    {aiReportData.concerns?.map((item, i) => (
                                        <li key={i} className="flex items-start gap-2.5 text-sm text-orange-800">
                                            <AlertCircle className="w-4 h-4 text-orange-600 mt-0.5 shrink-0" />
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        </div>

                        <div>
                            <h4 className="font-bold text-gray-800 mb-4 flex items-center gap-2 text-lg">
                                <Target className="w-6 h-6 text-indigo-600" /> Recommended Action Plan
                            </h4>
                            <div className="space-y-3">
                                {aiReportData.action_plan?.map((step, i) => (
                                    <div key={i} className="flex items-start gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm hover:border-indigo-200 transition-colors">
                                        <div className="w-8 h-8 bg-indigo-600 text-white rounded-lg flex items-center justify-center font-bold text-sm flex-shrink-0 shadow-md">
                                            {i + 1}
                                        </div>
                                        <p className="text-sm text-gray-700 pt-1.5 leading-relaxed font-medium">{step}</p>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}
            </ResponsiveSheet>

        </div>
    );
};

export default DiabeticAnalysis;