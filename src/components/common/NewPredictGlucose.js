import React, { useState, useEffect, useContext, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc, getDocs, where } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import {
    Loader2,
    Plus,
    Edit2,
    Trash2,
    BrainCircuit,
    TrendingUp,
    Utensils,
    ChevronRight,
    Activity,
    Droplet,
    Clock,
    RefreshCw,
    Calendar,
    Zap,
    ShieldAlert,
    Info,
    X,
    CheckCircle2,
    HelpCircle
} from 'lucide-react';
import { startOfDay, format } from 'date-fns';

// --- CONFIGURATION ---
const CARB_SENSITIVITY_FACTOR = 3.5;
const DEFAULT_BASELINE = 100;
const DAILY_WATER_GOAL_L = 2;
const DEHYDRATION_PENALTY_PER_L = 50;
const EXERCISE_REDUCTION_FACTOR = 0.05;
const SYMPTOM_SCORES = { 'Mild': 5, 'Moderate': 10, 'Severe': 20 };

// --- COMPONENT: Responsive Info Sheet ---
const ResponsiveSheet = ({ isOpen, onClose, title, children }) => {
    const [isMobile, setIsMobile] = useState(false);

    useEffect(() => {
        const checkMobile = () => setIsMobile(window.innerWidth < 768);
        checkMobile();
        window.addEventListener('resize', checkMobile);
        return () => window.removeEventListener('resize', checkMobile);
    }, []);

    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9999] flex flex-col justify-end sm:justify-center items-center">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-gray-900/60 backdrop-blur-sm transition-opacity animate-in fade-in" onClick={onClose} />

            {/* Sheet Content */}
            <div className={`
                relative bg-white shadow-2xl overflow-hidden flex flex-col transition-all z-50
                ${isMobile
                    ? 'w-full rounded-t-[2rem] animate-in slide-in-from-bottom-10 h-[85vh]'
                    : 'rounded-2xl animate-in zoom-in-95 w-[600px] max-h-[80vh]'
                }
            `}>
                <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center bg-white sticky top-0 z-10">
                    <div className="flex items-center gap-3 text-gray-800">
                        <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
                            <BrainCircuit className="w-5 h-5" />
                        </div>
                        <h3 className="font-bold text-xl text-indigo-900">{title}</h3>
                    </div>
                    <button onClick={onClose} className="p-2 bg-gray-50 hover:bg-gray-100 rounded-full text-gray-500 transition-colors">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="p-0 overflow-y-auto custom-scrollbar flex-1 bg-white">
                    {children}
                </div>

                <div className="p-4 border-t border-gray-100 bg-gray-50/50 backdrop-blur">
                    <button onClick={onClose} className="w-full py-3.5 rounded-xl font-bold shadow-lg bg-indigo-600 text-white hover:bg-indigo-700 active:scale-[0.98] transition-all">
                        Got it
                    </button>
                </div>
            </div>
        </div>,
        document.body
    );
};

// --- MAIN COMPONENT ---
const NewPredictGlucose = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);

    // --- Form State ---
    const [glucoseValue, setGlucoseValue] = useState('');
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
    const [notes, setNotes] = useState('');
    const [readings, setReadings] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editingId, setEditingId] = useState(null);
    const [isFormOpen, setIsFormOpen] = useState(false);

    // --- Prediction State ---
    const [prediction, setPrediction] = useState(null);
    const [predicting, setPredicting] = useState(false);
    const [isInfoOpen, setIsInfoOpen] = useState(false);

    // --- 1. Real-time Listener ---
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false); return;
        }

        setLoading(true);
        const q = query(collection(db, `users/${userId}/glucoseReadings`), orderBy('timestamp', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            setReadings(snapshot.docs.map(doc => ({
                id: doc.id, ...doc.data(),
                timestampDate: doc.data().timestamp ? new Date(doc.data().timestamp) : new Date()
            })));
            setLoading(false);
        }, (error) => {
            console.error(error);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated]);

    // --- 2. Advanced Prediction Engine ---
    const generatePrediction = useCallback(async () => {
        if (!db || !userId) return;
        setPredicting(true);
        setPrediction(null);

        try {
            const now = new Date();
            const searchStartTime = startOfDay(now); // Start of Today (00:00:00)
            const todayStr = format(now, 'yyyy-MM-dd'); // "2024-01-06"

            // Baseline Logic
            let baseline = DEFAULT_BASELINE;
            let baselineSource = "Assumed Fasting (No logs today)";

            const recentReading = readings.find(r => {
                const readingTime = new Date(r.timestamp || r.timestampDate);
                return readingTime >= searchStartTime;
            });

            if (recentReading) {
                baseline = parseFloat(recentReading.value);
                baselineSource = `Last Reading today at ${recentReading.time}`;
            }

            // Fetch Data
            const [foodSnap, imageSnap, symptomSnap, exerciseSnap, hydrationSnap] = await Promise.all([
                getDocs(query(collection(db, `users/${userId}/foodEntries`), orderBy('timestamp', 'desc'))),
                getDocs(query(collection(db, `users/${userId}/imageAnalysisHistory`), orderBy('timestamp', 'desc'))),
                getDocs(query(collection(db, `users/${userId}/symptomEntries`), orderBy('timestamp', 'desc'))),
                getDocs(query(collection(db, `users/${userId}/exerciseEntries`), orderBy('timestamp', 'desc'))),
                getDocs(query(collection(db, `users/${userId}/hydrationEntries`), orderBy('serverTimestamp', 'desc')))
            ]);

            // Aggregate Data (Strict "Today" Filtering)
            let totalActiveCarbs = 0, totalCaloriesBurned = 0, totalWaterML = 0, symptomScore = 0, symptomCount = 0;
            let itemsConsumed = [];

            // 1. Manual Food
            foodSnap.docs.forEach(doc => {
                const data = doc.data();
                if (data.date === todayStr) {
                    const c = parseFloat(data.carbohydrates || 0);
                    if (c > 0) { totalActiveCarbs += c; itemsConsumed.push({ name: data.name, val: `${Math.round(c)}g`, type: 'manual' }); }
                }
            });

            // 2. AI Food (Timestamp filter)
            imageSnap.docs.forEach(doc => {
                const data = doc.data();
                const t = data.timestamp ? new Date(data.timestamp) : null;
                if (t && t >= searchStartTime && data.foodItems) {
                    data.foodItems.forEach(item => {
                        const c = parseFloat(item.calculated_carbs || item.carbohydrates_g || 0);
                        if (c > 0) { totalActiveCarbs += c; itemsConsumed.push({ name: item.foodItem, val: `${Math.round(c)}g`, type: 'ai' }); }
                    });
                }
            });

            // 3. Exercise
            exerciseSnap.docs.forEach(doc => {
                const data = doc.data();
                if (data.date === todayStr) totalCaloriesBurned += parseFloat(data.caloriesBurned || 0);
            });

            // 4. Hydration
            hydrationSnap.docs.forEach(doc => {
                const data = doc.data();
                if (data.date === todayStr) totalWaterML += parseFloat(data.amount || 0);
            });
            const totalWaterL = totalWaterML / 1000;

            // 5. Symptoms
            symptomSnap.docs.forEach(doc => {
                const data = doc.data();
                if (data.date === todayStr) {
                    symptomScore += (SYMPTOM_SCORES[data.severity] || 5);
                    symptomCount++;
                }
            });

            // Algorithm
            const estimatedRise = totalActiveCarbs * CARB_SENSITIVITY_FACTOR;
            const exerciseReduction = totalCaloriesBurned * EXERCISE_REDUCTION_FACTOR;

            const hoursPassed = Math.max(1, now.getHours() - 6);
            const currentTarget = Math.min(DAILY_WATER_GOAL_L, hoursPassed * (DAILY_WATER_GOAL_L / 16));
            let dehydrationPenalty = 0;
            if (totalWaterL < currentTarget) {
                dehydrationPenalty = (currentTarget - totalWaterL) * 30;
            }

            const netImpact = estimatedRise + dehydrationPenalty + symptomScore - exerciseReduction;
            const predictedValue = Math.round(baseline + netImpact);

            setPrediction({
                baseline,
                baselineSource,
                finalValue: Math.min(600, Math.max(40, predictedValue)),
                netImpact: Math.round(netImpact),
                totalCarbs: Math.round(totalActiveCarbs),
                riseFromCarbs: Math.round(estimatedRise),
                totalCaloriesBurned: Math.round(totalCaloriesBurned),
                dropFromExercise: Math.round(exerciseReduction),
                totalWaterL: totalWaterL.toFixed(1),
                penaltyFromWater: Math.round(dehydrationPenalty),
                symptomCount,
                riseFromSymptoms: Math.round(symptomScore),
                recentItems: itemsConsumed.slice(0, 8)
            });

        } catch (error) {
            console.error(error);
            if (showCustomModal) showCustomModal("Failed to generate prediction.");
        } finally {
            setPredicting(false);
        }
    }, [db, userId, readings, showCustomModal]);

    // --- 3. CRUD ---
    const handleSubmit = async (e) => {
        e.preventDefault();
        const readingData = { value: parseFloat(glucoseValue), date, time, notes: notes || '', timestamp: new Date(`${date}T${time}`).toISOString() };
        try {
            if (editingId) await updateDoc(doc(db, `users/${userId}/glucoseReadings`, editingId), readingData);
            else await addDoc(collection(db, `users/${userId}/glucoseReadings`), readingData);
            resetForm();
            if (showCustomModal) showCustomModal("Saved!");
        } catch (e) { console.error(e); }
    };
    const resetForm = () => { setGlucoseValue(''); setNotes(''); setEditingId(null); setIsFormOpen(false); setDate(new Date().toISOString().slice(0, 10)); setTime(new Date().toTimeString().slice(0, 5)); };
    const handleEdit = (r) => { setEditingId(r.id); setGlucoseValue(r.value.toString()); setDate(r.date); setTime(r.time); setNotes(r.notes || ''); setIsFormOpen(true); };
    const handleDelete = async (id) => { if (window.confirm("Delete?")) await deleteDoc(doc(db, `users/${userId}/glucoseReadings`, id)); };

    // --- RENDER HELPERS ---
    const renderInfoContent = () => {
        if (!prediction) return null;

        return (
            <div className="space-y-6 p-6">
               

               
                {/* Visual Equation */}
                <div className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-2xl border border-gray-100 mb-2">
                    <div className="flex items-center gap-2 text-lg font-mono font-bold text-gray-700">
                        <span>{prediction.baseline}</span>
                        <span className="text-gray-400">+</span>
                        <span className={prediction.netImpact > 0 ? "text-orange-600" : "text-green-600"}>
                            {prediction.netImpact > 0 ? "+" : ""}{prediction.netImpact}
                        </span>
                        <span className="text-gray-400">=</span>
                        <span className="text-indigo-600">{prediction.finalValue}</span>
                    </div>
                    <div className="flex gap-8 text-[10px] text-gray-400 uppercase tracking-widest mt-1">
                        <span>Baseline</span>
                        <span>Net Impact</span>
                        <span>Predicted</span>
                    </div>
                </div>
             <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                    <h4 className="font-bold text-indigo-900 mb-2 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5" />1. What is Net Impact?
                    </h4>
                    <p className="text-sm text-indigo-800 leading-relaxed">
                        Net Impact is the calculated estimated change in your blood sugar based on your lifestyle choices today. It takes your baseline (last reading) and adds/subtracts derived values.
                    </p>
                    <div className="mt-3 bg-white p-3 rounded-lg border border-indigo-100 text-xs font-mono text-indigo-700">
                        Predicton = Baseline + Net Impact
                    </div>
                </div>
                {/* 1. Baseline Explanation */}
                <div className="bg-blue-50 p-4 rounded-xl border border-blue-100">
                    <h4 className="font-bold text-blue-900 mb-2 flex items-center gap-2">
                        <Activity className="w-5 h-5" /> 2. The Baseline
                    </h4>
                    <p className="text-sm text-blue-800 leading-relaxed">
                        This is the starting point for today's calculation.
                    </p>
                    <div className="mt-2 bg-white/60 p-2 rounded-lg text-xs font-semibold text-blue-900">
                        Source: {prediction.baselineSource}
                    </div>
                </div>

                {/* 2. Impact Breakdown */}
                <div className="bg-indigo-50 p-4 rounded-xl border border-indigo-100">
                    <h4 className="font-bold text-indigo-900 mb-3 flex items-center gap-2">
                        <TrendingUp className="w-5 h-5" /> 3. The Net Impact Breakdown
                    </h4>
                    <ul className="space-y-2 text-sm text-indigo-900">
                        <li className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><Utensils className="w-4 h-4" /> Food ({prediction.totalCarbs}g carbs)</span>
                            <span className="font-mono font-bold text-green-600">+{prediction.riseFromCarbs}</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><Activity className="w-4 h-4" /> Exercise ({prediction.totalCaloriesBurned} kcal)</span>
                            <span className="font-mono font-bold text-blue-600">{prediction.dropFromExercise === 0 ? "0" : `-${prediction.dropFromExercise}`}</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><Droplet className="w-4 h-4" /> Hydration Penalty</span>
                            <span className="font-mono font-bold text-yellow-600">+{prediction.penaltyFromWater}</span>
                        </li>
                        <li className="flex justify-between items-center">
                            <span className="flex items-center gap-2"><ShieldAlert className="w-4 h-4" /> Symptoms ({prediction.symptomCount})</span>
                            <span className="font-mono font-bold text-orange-600">+{prediction.riseFromSymptoms}</span>
                        </li>
                        <li className="flex justify-between border-t border-indigo-200 pt-2 mt-2 font-bold text-base">
                            <span>Total Net Impact</span>
                            <span>{prediction.netImpact > 0 ? "+" : ""}{prediction.netImpact}</span>
                        </li>
                    </ul>
                </div>
                 <div className="space-y-4">
                    <h4 className="font-bold text-gray-800 text-lg">How we calculate it:</h4>

                    {/* Carbs */}
                    <div className="flex gap-4">
                        <div className="p-2 bg-green-100 rounded-lg h-fit text-green-600"><Utensils className="w-5 h-5" /></div>
                        <div>
                            <p className="font-bold text-gray-800">Carbohydrates (Raises Sugar)</p>
                            <p className="text-sm text-gray-500 mt-1">We estimate a rise of <strong>+{CARB_SENSITIVITY_FACTOR} mg/dL</strong> for every 1 gram of active carbs consumed today.</p>
                        </div>
                    </div>

                    {/* Exercise */}
                    <div className="flex gap-4">
                        <div className="p-2 bg-blue-100 rounded-lg h-fit text-blue-600"><Activity className="w-5 h-5" /></div>
                        <div>
                            <p className="font-bold text-gray-800">Exercise (Lowers Sugar)</p>
                            <p className="text-sm text-gray-500 mt-1">Physical activity burns glucose. We estimate a drop of <strong>-{EXERCISE_REDUCTION_FACTOR} mg/dL</strong> for every calorie burned.</p>
                        </div>
                    </div>

                    {/* Hydration */}
                    <div className="flex gap-4">
                        <div className="p-2 bg-yellow-100 rounded-lg h-fit text-yellow-600"><Droplet className="w-5 h-5" /></div>
                        <div>
                            <p className="font-bold text-gray-800">Hydration (Penalty)</p>
                            <p className="text-sm text-gray-500 mt-1">Dehydration concentrates blood sugar. If you are behind on your water goal, a small penalty is added.</p>
                        </div>
                    </div>

                    {/* Symptoms */}
                    <div className="flex gap-4">
                        <div className="p-2 bg-orange-100 rounded-lg h-fit text-orange-600"><ShieldAlert className="w-5 h-5" /></div>
                        <div>
                            <p className="font-bold text-gray-800">Symptoms (Stress Factor)</p>
                            <p className="text-sm text-gray-500 mt-1">Symptoms like stress or pain release cortisol, which can raise glucose. We add a buffer of +5 to +20 depending on severity.</p>
                        </div>
                    </div>
                </div>
            </div>
        );
    };

    if (loading) return <div className="flex justify-center p-12"><Loader2 className="animate-spin text-blue-500 w-8 h-8" /></div>;

    return (
        <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white p-4 sm:p-6 pb-20 space-y-6 max-w-4xl mx-auto">
            <div className="text-center mb-8">
                <h1 className="text-3xl sm:text-4xl font-black bg-gradient-to-r from-blue-600 to-purple-600 bg-clip-text text-transparent mb-2">Glucose Monitor</h1>
                <p className="text-gray-600 text-lg max-w-md mx-auto">Track readings & get AI predictions</p>
            </div>

            {/* PREDICTION CARD */}
            <div className="bg-white rounded-3xl p-6 shadow-xl border border-gray-100">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <div className="p-3 bg-indigo-600 rounded-2xl shadow-lg shadow-indigo-200"><BrainCircuit className="w-6 h-6 text-white" /></div>
                        <div><h3 className="text-xl font-bold text-gray-900">AI Glucose Predictor</h3><p className="text-sm text-gray-500">Based on Today's Activity</p></div>
                    </div>
                    {/* INFO BUTTON */}
                    <button onClick={() => setIsInfoOpen(true)} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors">
                        <Info className="w-6 h-6" />
                    </button>
                </div>

                {!prediction ? (
                    <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                        <TrendingUp className="w-12 h-12 text-gray-300 mx-auto mb-4" />
                        <p className="text-gray-500 mb-6">Analyze logs to predict glucose.</p>
                        <button onClick={generatePrediction} disabled={predicting} className="bg-indigo-600 text-white font-bold py-3 px-8 rounded-xl shadow-lg flex items-center justify-center gap-2 mx-auto disabled:opacity-70">
                            {predicting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5 fill-current" />}
                            {predicting ? 'Analyzing...' : 'Generate Prediction'}
                        </button>
                    </div>
                ) : (
                    <div className="animate-in fade-in slide-in-from-bottom-4 space-y-6">
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 p-6 rounded-2xl border border-emerald-100 flex flex-col sm:flex-row justify-between items-center gap-4">
                            <div>
                                <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider mb-1">PREDICTED GLUCOSE</p>
                                <div className="flex items-baseline gap-2"><span className="text-5xl font-black text-gray-900">{prediction.finalValue}</span><span className="text-xl font-bold text-gray-400">mg/dL</span></div>
                                <p className="text-xs text-gray-400 mt-1 font-medium">= {prediction.baseline} (Baseline) {prediction.netImpact >= 0 ? '+' : ''} {prediction.netImpact} (Impact)</p>
                            </div>
                            <div className="text-right">
                                <div className={`inline-flex items-center gap-1 px-4 py-2 rounded-xl text-sm font-bold text-white shadow-md ${prediction.netImpact > 0 ? 'bg-orange-500' : 'bg-green-500'}`}>
                                    {prediction.netImpact > 0 ? '+' : ''}{prediction.netImpact} net impact
                                </div>
                                <div className="text-[10px] text-emerald-600/70 mt-1 font-medium cursor-pointer underline decoration-dotted" onClick={() => setIsInfoOpen(true)}>See calculation</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
                                <p className="text-2xl font-bold text-gray-800">{prediction.totalCarbs}g</p><p className="text-[10px] font-bold text-gray-400 uppercase mb-2">CARBS</p>
                                <div className="text-xs font-bold text-green-600 bg-green-50 py-1 px-2 rounded-md inline-block">+{prediction.riseFromCarbs} Impact</div>
                            </div>
                            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
                                <p className="text-2xl font-bold text-gray-800">{prediction.totalCaloriesBurned}kcal</p><p className="text-[10px] font-bold text-gray-400 uppercase mb-2">EXERCISE</p>
                                <div className="text-xs font-bold text-blue-600 bg-blue-50 py-1 px-2 rounded-md inline-block">-{prediction.dropFromExercise} Impact</div>
                            </div>
                            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
                                <p className="text-2xl font-bold text-gray-800">{prediction.totalWaterL}L</p><p className="text-[10px] font-bold text-gray-400 uppercase mb-2">WATER</p>
                                <div className="text-xs font-bold text-yellow-600 bg-yellow-50 py-1 px-2 rounded-md inline-block">+{prediction.penaltyFromWater} Dehydration</div>
                            </div>
                            <div className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 text-center">
                                <p className="text-2xl font-bold text-gray-800">+{prediction.symptomCount}</p><p className="text-[10px] font-bold text-gray-400 uppercase mb-2">SYMPTOMS</p>
                                <div className="text-xs font-bold text-orange-600 bg-orange-50 py-1 px-2 rounded-md inline-block">+{prediction.riseFromSymptoms} Stress</div>
                            </div>
                        </div>

                        <button onClick={generatePrediction} className="w-full py-3 bg-gray-100 hover:bg-gray-200 text-gray-600 font-semibold rounded-xl flex items-center justify-center gap-2 text-sm"><RefreshCw className="w-4 h-4" /> Recalculate</button>
                    </div>
                )}
            </div>

            {/* FORM & HISTORY (Standard Code) */}
            <div className="bg-white rounded-3xl shadow-xl border border-gray-100 overflow-hidden">
                <button onClick={() => setIsFormOpen(!isFormOpen)} className="w-full p-6 flex items-center justify-between bg-gradient-to-r from-blue-50 to-indigo-50">
                    <span className="font-bold text-xl text-gray-800 flex items-center gap-3"><Plus className="w-7 h-7 text-blue-600" /> Log New Reading</span>
                    <ChevronRight className={`w-7 h-7 text-gray-500 transition-transform ${isFormOpen ? 'rotate-90' : ''}`} />
                </button>
                {isFormOpen && (
                    <div className="p-6 space-y-5 animate-in slide-in-from-top-4">
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="relative"><input type="number" value={glucoseValue} onChange={(e) => setGlucoseValue(e.target.value)} placeholder="e.g. 120" className="w-full pl-4 pr-16 py-4 text-xl font-bold bg-gray-50 border-2 rounded-2xl" required /><span className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500">mg/dL</span></div>
                            <div className="grid grid-cols-2 gap-4">
                                <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full px-4 py-3 border rounded-xl" required />
                                <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full px-4 py-3 border rounded-xl" required />
                            </div>
                            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows="2" placeholder="Notes" className="w-full px-4 py-3 border rounded-xl" />
                            <div className="flex gap-3">
                                {editingId && <button type="button" onClick={resetForm} className="flex-1 py-4 bg-gray-100 font-bold rounded-2xl">Cancel</button>}
                                <button type="submit" className="flex-1 py-4 bg-blue-600 text-white font-bold rounded-2xl shadow-lg">{editingId ? 'Update' : 'Save'}</button>
                            </div>
                        </form>
                    </div>
                )}
            </div>

            <div className="space-y-4">
                <h3 className="text-2xl font-bold text-gray-900 flex items-center gap-2 px-2"><Activity className="w-8 h-8 text-blue-600" /> Recent Readings</h3>
                {readings.length === 0 ? <p className="text-center py-8 text-gray-400">No readings yet.</p> : (
                    <div className="space-y-3">
                        {readings.slice(0, 10).map((r) => (
                            <div key={r.id} className="bg-white p-6 rounded-2xl shadow-sm border flex justify-between items-center">
                                <div className="flex items-center gap-4">
                                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-black ${r.value > 180 ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>{r.value}</div>
                                    <div><p className="text-sm text-gray-500">{new Date(r.date).toLocaleDateString()} {r.time}</p><p className="font-semibold">{r.notes}</p></div>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={() => handleEdit(r)} className="p-2 text-blue-600 bg-blue-50 rounded-xl"><Edit2 className="w-5 h-5" /></button>
                                    <button onClick={() => handleDelete(r.id)} className="p-2 text-red-600 bg-red-50 rounded-xl"><Trash2 className="w-5 h-5" /></button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* INFO SHEET MODAL */}
            <ResponsiveSheet isOpen={isInfoOpen} onClose={() => setIsInfoOpen(false)} title="Understanding Predictions">
                {renderInfoContent()}
            </ResponsiveSheet>
        </div>
    );
};

export default NewPredictGlucose;