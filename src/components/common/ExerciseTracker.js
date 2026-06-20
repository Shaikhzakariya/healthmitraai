import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import {
    collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc, serverTimestamp
} from 'firebase/firestore';
import {
    Loader2, Plus, Edit, Trash2, Activity, Zap, Calendar, Mic, Sparkles, 
    BrainCircuit, Lightbulb, ArrowRight, TrendingUp, Timer, Flame, Settings
} from 'lucide-react';
import {
    FaRunning, FaWalking, FaBiking, FaSwimmer, FaDumbbell, FaLeaf, FaMusic,
    FaFistRaised, FaHiking, FaBasketballBall, FaFootballBall, FaTableTennis
} from 'react-icons/fa';
import { GiShuttlecock, GiJumpingRope } from 'react-icons/gi';
import {
    ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip as ReTooltip,
    CartesianGrid, PieChart as RePieChart, Pie, Cell, Legend
} from 'recharts';

import Confetti from 'react-confetti';
import { motion, AnimatePresence } from 'framer-motion';
import AppContext from '../../contexts/AppContext';
import ExerciseModal from './ExerciseModal.js';

/* --------------------------
   1. MET Library (Scientific Data)
   -------------------------- */
const ACTIVITY_LIBRARY = [
    { name: 'Running', icon: <FaRunning />, met: 9.8, color: '#f97316' },
    { name: 'Jogging', icon: <FaRunning />, met: 7.0, color: '#fb923c' },
    { name: 'Walking', icon: <FaWalking />, met: 3.8, color: '#16a34a' },
    { name: 'Cycling', icon: <FaBiking />, met: 7.5, color: '#2563eb' },
    { name: 'Swimming', icon: <FaSwimmer />, met: 8.0, color: '#06b6d4' },
    { name: 'Weight Lifting', icon: <FaDumbbell />, met: 5.0, color: '#dc2626' },
    { name: 'HIIT', icon: <Zap />, met: 11.0, color: '#eab308' },
    { name: 'Yoga', icon: <FaLeaf />, met: 2.5, color: '#4f46e5' },
    { name: 'Dance', icon: <FaMusic />, met: 5.0, color: '#db2777' },
    { name: 'Boxing', icon: <FaFistRaised />, met: 12.0, color: '#b91c1c' },
    { name: 'Hiking', icon: <FaHiking />, met: 6.0, color: '#166534' },
    { name: 'Basketball', icon: <FaBasketballBall />, met: 8.0, color: '#c2410c' },
    { name: 'Soccer', icon: <FaFootballBall />, met: 7.0, color: '#1f2937' },
    { name: 'Tennis', icon: <FaTableTennis />, met: 7.0, color: '#84cc16' },
    { name: 'Badminton', icon: <GiShuttlecock />, met: 5.5, color: '#9ca3af' },
    { name: 'Skipping', icon: <GiJumpingRope />, met: 11.0, color: '#f97316' },
];

const COLORS = ['#6366f1', '#ec4899', '#10b981', '#f59e0b', '#3b82f6'];

/* --------------------------
   2. Helper Functions
   -------------------------- */
const calculateAccurateCalories = (type, intensity, durationMin, weightKg) => {
    if (!durationMin || !weightKg) return 0;

    // Find MET value
    const activity = ACTIVITY_LIBRARY.find(a => a.name.toLowerCase() === type.toLowerCase());
    let met = activity ? activity.met : 4.0; // Default to moderate activity

    // Adjust MET for Intensity
    if (intensity === 'Low') met *= 0.8;
    if (intensity === 'High') met *= 1.2;

    // Formula: Calories = (MET * 3.5 * Weight(kg) / 200) * Duration(min)
    const totalBurn = (met * 3.5 * weightKg / 200) * durationMin;
    return Math.round(totalBurn);
};

const formatDate = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));

/* --------------------------
   3. Main Component
   -------------------------- */
const ExerciseTracker = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated, updateUserTokens, hasExceededLimit } = useContext(AppContext);

    // --- State ---
    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    
    // User Profile (Local State with Persistence)
    const [weight, setWeight] = useState(() => localStorage.getItem('userWeight') || '70');
    const [height, setHeight] = useState(() => localStorage.getItem('userHeight') || '170');
    
    // AI & Input
    const [smartInput, setSmartInput] = useState('');
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [showConfetti, setShowConfetti] = useState(false);
    
    const recognitionRef = useRef(null);

    // --- Persist User Settings ---
    useEffect(() => {
        localStorage.setItem('userWeight', weight);
        localStorage.setItem('userHeight', height);
    }, [weight, height]);

    // --- Firestore Listener ---
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) { setLoading(false); return; }
        
        const path = `users/${userId}/exerciseEntries`;
        const q = query(collection(db, path), orderBy('timestamp', 'desc'));
        
        const unsubscribe = onSnapshot(q, snap => {
            const docs = snap.docs.map(d => ({
                id: d.id,
                ...d.data(),
                // Ensure numeric types
                duration: Number(d.data().duration || 0),
                caloriesBurned: Number(d.data().caloriesBurned || 0)
            }));
            setEntries(docs);
            setLoading(false);
        }, (err) => {
            console.error("Firestore Error:", err);
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated]);

    // --- Analytics Engine ---
    const analytics = useMemo(() => {
        if (!entries.length) return { 
            totalMin: 0, totalCal: 0, totalWorkouts: 0, 
            chartData: [], pieData: [], streak: 0, weeklyProgress: 0 
        };

        const now = new Date();
        const startOfWeek = new Date();
        startOfWeek.setDate(now.getDate() - 6); // Last 7 days

        let totalMin = 0, totalCal = 0, totalWorkouts = 0;
        const intensityCount = {};
        const dailyStats = {};
        
        // Initialize last 7 days chart data
        for (let i = 0; i < 7; i++) {
            const d = new Date();
            d.setDate(now.getDate() - i);
            const dateStr = formatDate(d);
            dailyStats[dateStr] = 0;
        }

        entries.forEach(e => {
            // Totals
            totalMin += e.duration;
            totalCal += e.caloriesBurned;
            totalWorkouts++;

            // Chart Data (Only matching dates)
            if (dailyStats.hasOwnProperty(e.date)) {
                dailyStats[e.date] += e.duration;
            }

            // Pie Data
            const type = e.type || 'Other';
            intensityCount[type] = (intensityCount[type] || 0) + 1;
        });

        // Format Chart Data
        const chartData = Object.keys(dailyStats).sort().map(date => ({
            name: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
            minutes: dailyStats[date]
        }));

        // Format Pie Data
        const pieData = Object.keys(intensityCount).map(k => ({
            name: k, value: intensityCount[k]
        }));

        // Calculate Streak
        let streak = 0;
        const todayStr = formatDate(now);
        const uniqueDates = new Set(entries.map(e => e.date));
        
        // Simple streak logic: check back from today
        for (let i = 0; i < 365; i++) {
            const d = new Date(); d.setDate(now.getDate() - i);
            if (uniqueDates.has(formatDate(d))) streak++;
            else if (i === 0 && !uniqueDates.has(todayStr)) continue; // Allow missing today if it's early
            else break;
        }

        const weeklyGoal = 150; // Standard WHO recommendation
        const last7DaysMins = Object.values(dailyStats).reduce((a,b)=>a+b, 0);
        const weeklyProgress = Math.min(100, Math.round((last7DaysMins / weeklyGoal) * 100));

        return { totalMin, totalCal, totalWorkouts, chartData, pieData, streak, weeklyProgress };
    }, [entries]);

    // --- AI Logic ---
    const handleSmartLog = async (e) => {
        e.preventDefault();
        if (!smartInput.trim()) return;

        // 1. Check Limits
        if (hasExceededLimit) {
            showCustomModal("You have exceeded your monthly AI Credit limit.");
            return;
        }

        setIsAiLoading(true);

        // 2. Build Prompt
        const prompt = `
            Extract exercise details from: "${smartInput}".
            Return a JSON object with:
            - "type": Best match from [Running, Walking, Cycling, Swimming, Weight Lifting, HIIT, Yoga, Dance, Boxing, Hiking, Basketball, Soccer, Tennis, Badminton, Skipping]. Default to "Running" if unclear.
            - "duration": Number in minutes. If user says "5k run", estimate duration based on 6min/km pace. Default 30.
            - "intensity": "Low", "Medium", or "High".
            - "notes": A short fun summary.
            RETURN ONLY JSON.
        `;

        try {
            // 3. Call API
            const response = await fetch("/.netlify/functions/generateContent", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [{ role: "user", parts: [{ text: prompt }] }],
                    generationConfig: { responseMimeType: "application/json" }
                })
            });

            const result = await response.json();
            
            // 4. Update Tokens
            if (result.usageMetadata && updateUserTokens) {
                const totalTokens = (result.usageMetadata.promptTokenCount || 0) + (result.usageMetadata.candidatesTokenCount || 0);
                updateUserTokens(totalTokens);
            }

            // 5. Parse Data
            const jsonText = result.candidates?.[0]?.content?.parts?.[0]?.text;
            if (!jsonText) throw new Error("AI returned empty response");
            
            const parsed = JSON.parse(jsonText);

            // 6. Pre-calculate Calories
            const estimatedCals = calculateAccurateCalories(parsed.type, parsed.intensity, parsed.duration, weight);

            // 7. Open Modal with AI Data
            setEditingEntry({
                ...parsed,
                caloriesBurned: estimatedCals,
                date: formatDate(new Date()),
                time: new Date().toTimeString().slice(0, 5)
            });
            setModalOpen(true);
            setSmartInput('');

        } catch (err) {
            console.error("AI Log Error:", err);
            showCustomModal("AI couldn't understand that. Please try manual entry.");
        } finally {
            setIsAiLoading(false);
        }
    };

    // --- Form Handlers ---
    const handleSave = async (data) => {
        // Re-calculate calories on save to ensure accuracy if user changed duration/type manually
        const finalCals = calculateAccurateCalories(data.type, data.intensity, Number(data.duration), Number(weight));

        const entryPayload = {
            ...data,
            duration: Number(data.duration),
            caloriesBurned: finalCals,
            timestamp: data.id ? undefined : serverTimestamp(), // Only add timestamp on create
            // If updating, preserve original timestamp or allow date update? 
            // Simplified: We rely on the date string for grouping usually.
        };

        // If it's a new entry (no ID in data passed from modal) or we are editing existing?
        // The modal returns the data state.
        
        try {
            if (editingEntry?.id) {
                // Update
                await updateDoc(doc(db, `users/${userId}/exerciseEntries`, editingEntry.id), entryPayload);
                showCustomModal("Workout updated successfully!");
            } else {
                // Create
                await addDoc(collection(db, `users/${userId}/exerciseEntries`), {
                    ...entryPayload,
                    timestamp: serverTimestamp()
                });
                setShowConfetti(true);
                setTimeout(() => setShowConfetti(false), 4000);
                showCustomModal(`Logged! You burned ~${finalCals} kcal 🔥`);
            }
            setModalOpen(false);
            setEditingEntry(null);
        } catch (err) {
            console.error(err);
            showCustomModal("Failed to save entry.");
        }
    };

    const handleDelete = (id) => {
        showCustomModal("Delete this workout record?", async () => {
            try {
                await deleteDoc(doc(db, `users/${userId}/exerciseEntries`, id));
            } catch(e) { console.error(e); }
        });
    };

    // --- Voice Input ---
    const toggleVoice = () => {
        if (isRecording) {
            recognitionRef.current?.stop();
            setIsRecording(false);
        } else {
            if (!('webkitSpeechRecognition' in window)) {
                return showCustomModal('Voice input is not supported in this browser.');
            }
            const rec = new window.webkitSpeechRecognition();
            rec.lang = 'en-US';
            rec.onresult = (e) => setSmartInput(e.results[0][0].transcript);
            rec.onend = () => setIsRecording(false);
            rec.start();
            recognitionRef.current = rec;
            setIsRecording(true);
        }
    };

    // --- Render ---
    return (
        <div className="min-h-screen bg-gray-50/50 p-4 lg:p-8 font-sans">
            {showConfetti && <Confetti recycle={false} numberOfPieces={300} />}

            <div className="max-w-7xl mx-auto space-y-8">

                {/* Header & Settings Bar */}
                <header className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
                    <div>
                        <h1 className="text-4xl font-extrabold flex items-center gap-3 text-gray-900">
                            <span className="bg-gradient-to-r from-blue-600 to-indigo-600 text-transparent bg-clip-text">
                                FitTrack Pro
                            </span>
                            <BrainCircuit className="text-indigo-600 w-8 h-8" />
                        </h1>
                        <p className="text-gray-500 mt-1 font-medium">AI-Powered Performance Analytics</p>
                    </div>

                    {/* Quick Profile Settings */}
                    <div className="bg-white p-2 rounded-xl shadow-sm border border-gray-200 flex items-center gap-4 text-sm">
                        <div className="flex items-center gap-2 px-3 border-r border-gray-100">
                            <Settings className="w-4 h-4 text-gray-400" />
                            <span className="font-bold text-gray-700">Calorie Params</span>
                        </div>
                        <div className="flex flex-col">
                            <label className="text-[10px] text-gray-400 font-bold uppercase">Weight (kg)</label>
                            <input 
                                type="number" 
                                value={weight} 
                                onChange={e => setWeight(e.target.value)} 
                                className="w-12 font-bold text-indigo-600 bg-transparent outline-none focus:border-b border-indigo-200"
                            />
                        </div>
                        <div className="flex flex-col px-2">
                            <label className="text-[10px] text-gray-400 font-bold uppercase">Height (cm)</label>
                            <input 
                                type="number" 
                                value={height} 
                                onChange={e => setHeight(e.target.value)} 
                                className="w-12 font-bold text-indigo-600 bg-transparent outline-none focus:border-b border-indigo-200"
                            />
                        </div>
                    </div>
                </header>

                {/* AI Input Section */}
                <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 shadow-xl text-white p-6 lg:p-10">
                    <div className="relative z-10 grid lg:grid-cols-2 gap-8 items-center">
                        <div>
                            <div className="inline-flex items-center gap-2 bg-white/10 px-3 py-1 rounded-full text-xs font-semibold mb-4 border border-white/20">
                                <Sparkles className="w-3 h-3 text-yellow-300" /> 
                                <span>AI Powered Logging</span>
                            </div>
                            <h2 className="text-3xl font-bold mb-4">Just say it. We track it.</h2>
                            <p className="text-indigo-100 mb-6 text-lg leading-relaxed">
                                Describe your workout naturally. Our AI analyzes intensity, duration, and type to calculate precise metabolic burn.
                            </p>
                            
                            <form onSubmit={handleSmartLog} className="relative max-w-lg">
                                <input 
                                    type="text" 
                                    value={smartInput}
                                    onChange={e => setSmartInput(e.target.value)}
                                    placeholder='e.g., "Ran 5k in 25 mins feeling great"'
                                    className="w-full pl-5 pr-24 py-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 text-white placeholder-indigo-200 focus:outline-none focus:bg-white/20 focus:ring-2 ring-white/30 transition-all shadow-inner"
                                />
                                <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1">
                                    <button 
                                        type="button" 
                                        onClick={toggleVoice}
                                        className={`p-2 rounded-xl transition-all ${isRecording ? 'bg-red-500 text-white animate-pulse' : 'text-indigo-200 hover:bg-white/10'}`}
                                    >
                                        <Mic className="w-5 h-5" />
                                    </button>
                                    <button 
                                        type="submit" 
                                        disabled={isAiLoading}
                                        className="p-2 bg-white text-indigo-600 rounded-xl hover:bg-indigo-50 disabled:opacity-50 transition-colors"
                                    >
                                        {isAiLoading ? <Loader2 className="w-5 h-5 animate-spin"/> : <ArrowRight className="w-5 h-5" />}
                                    </button>
                                </div>
                            </form>
                        </div>
                        
                        {/* Stats Summary overlay on the banner */}
                        <div className="hidden lg:grid grid-cols-2 gap-4">
                            <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-orange-500/20 rounded-lg"><Flame className="w-5 h-5 text-orange-300"/></div>
                                    <span className="text-sm font-medium text-indigo-100">Calories</span>
                                </div>
                                <div className="text-2xl font-bold">{analytics.totalCal.toLocaleString()}</div>
                                <div className="text-xs text-indigo-200 mt-1">Total Burned</div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-sm p-4 rounded-2xl border border-white/10">
                                <div className="flex items-center gap-3 mb-2">
                                    <div className="p-2 bg-emerald-500/20 rounded-lg"><TrendingUp className="w-5 h-5 text-emerald-300"/></div>
                                    <span className="text-sm font-medium text-indigo-100">Streak</span>
                                </div>
                                <div className="text-2xl font-bold">{analytics.streak} Days</div>
                                <div className="text-xs text-indigo-200 mt-1">Consistency</div>
                            </div>
                        </div>
                    </div>
                    {/* Decorative Background Elements */}
                    <div className="absolute top-0 right-0 w-96 h-96 bg-white/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 pointer-events-none"></div>
                    <div className="absolute bottom-0 left-0 w-64 h-64 bg-indigo-900/50 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2 pointer-events-none"></div>
                </div>

                {/* Dashboard Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    
                    {/* Chart Section */}
                    <div className="lg:col-span-2 bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                <Activity className="w-5 h-5 text-indigo-500" /> Weekly Volume
                            </h3>
                            <div className="flex items-center gap-2 text-sm text-gray-500">
                                <div className="w-3 h-3 rounded-full bg-indigo-500"></div> Active Minutes
                            </div>
                        </div>
                        <div className="h-[300px]">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={analytics.chartData}>
                                    <defs>
                                        <linearGradient id="colorMin" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                                            <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f3f4f6" />
                                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} dy={10} />
                                    <YAxis axisLine={false} tickLine={false} tick={{fill: '#9ca3af', fontSize: 12}} />
                                    <ReTooltip 
                                        contentStyle={{borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'}}
                                        cursor={{ stroke: '#6366f1', strokeWidth: 1, strokeDasharray: '4 4' }}
                                    />
                                    <Area type="monotone" dataKey="minutes" stroke="#6366f1" strokeWidth={3} fill="url(#colorMin)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {/* Stats & Pie Chart Column */}
                    <div className="space-y-6">
                        {/* Weekly Goal Card */}
                        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100">
                            <h3 className="text-lg font-bold text-gray-800 mb-2">Weekly Goal</h3>
                            <div className="flex justify-between items-end mb-2">
                                <span className="text-3xl font-extrabold text-gray-900">{analytics.totalMin}</span>
                                <span className="text-sm text-gray-500 mb-1">/ 150 min</span>
                            </div>
                            <div className="w-full bg-gray-100 rounded-full h-3 overflow-hidden">
                                <div 
                                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-full transition-all duration-1000 ease-out"
                                    style={{ width: `${analytics.weeklyProgress}%` }}
                                ></div>
                            </div>
                            <p className="text-xs text-gray-400 mt-3">
                                {analytics.weeklyProgress >= 100 ? "Goal crushed! 🚀" : "Keep pushing, you're getting there!"}
                            </p>
                        </div>

                        {/* Pie Chart */}
                        <div className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex-1">
                             <h3 className="text-lg font-bold text-gray-800 mb-4">Distribution</h3>
                             <div className="h-[200px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <RePieChart>
                                        <Pie 
                                            data={analytics.pieData} 
                                            innerRadius={60} 
                                            outerRadius={80} 
                                            paddingAngle={5} 
                                            dataKey="value"
                                        >
                                            {analytics.pieData.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <ReTooltip />
                                        <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={8} wrapperStyle={{fontSize: '11px'}}/>
                                    </RePieChart>
                                </ResponsiveContainer>
                             </div>
                        </div>
                    </div>
                </div>

                {/* Recent Activity Feed */}
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                    <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                        <h3 className="text-xl font-bold text-gray-800">Recent Workouts</h3>
                        <button 
                            onClick={() => { setEditingEntry(null); setModalOpen(true); }}
                            className="flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50 px-3 py-1.5 rounded-lg transition-colors"
                        >
                            <Plus className="w-4 h-4" /> Manual Add
                        </button>
                    </div>
                    
                    <div className="divide-y divide-gray-50">
                        {loading ? (
                            <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-indigo-600"/></div>
                        ) : entries.length === 0 ? (
                            <div className="p-10 text-center text-gray-400">No workouts logged yet. Try the AI log above!</div>
                        ) : (
                            <AnimatePresence>
                                {entries.map((entry) => {
                                    const meta = ACTIVITY_LIBRARY.find(a => a.name === entry.type) || { icon: <Activity/>, color: '#6b7280' };
                                    return (
                                        <motion.div 
                                            key={entry.id}
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, height: 0 }}
                                            className="p-5 flex items-center justify-between hover:bg-gray-50 transition-colors group"
                                        >
                                            <div className="flex items-center gap-5">
                                                <div className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shadow-sm" style={{ backgroundColor: meta.color }}>
                                                    <span className="text-xl">{meta.icon}</span>
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-gray-900 text-lg">{entry.type}</h4>
                                                    <div className="flex items-center gap-4 text-sm text-gray-500 mt-1">
                                                        <span className="flex items-center gap-1"><Calendar className="w-3 h-3"/> {entry.date}</span>
                                                        <span className="flex items-center gap-1"><Timer className="w-3 h-3"/> {entry.duration} min</span>
                                                        {entry.intensity && (
                                                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide
                                                                ${entry.intensity === 'High' ? 'bg-red-100 text-red-600' : 
                                                                  entry.intensity === 'Medium' ? 'bg-orange-100 text-orange-600' : 
                                                                  'bg-green-100 text-green-600'}`}>
                                                                {entry.intensity}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-6">
                                                <div className="text-right hidden sm:block">
                                                    <div className="text-xl font-bold text-gray-900">{entry.caloriesBurned}</div>
                                                    <div className="text-xs font-bold text-gray-400 uppercase">kcal</div>
                                                </div>
                                                <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <button onClick={() => { setEditingEntry(entry); setModalOpen(true); }} className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-full">
                                                        <Edit className="w-4 h-4" />
                                                    </button>
                                                    <button onClick={() => handleDelete(entry.id)} className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-full">
                                                        <Trash2 className="w-4 h-4" />
                                                    </button>
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </AnimatePresence>
                        )}
                    </div>
                </div>
            </div>

            {/* Edit/Add Modal */}
            <ExerciseModal 
                isOpen={modalOpen} 
                onClose={() => { setModalOpen(false); setEditingEntry(null); }} 
                onSubmit={handleSave}
                initialData={editingEntry}
                activityLibrary={ACTIVITY_LIBRARY}
            />
        </div>
    );
};

export default ExerciseTracker;