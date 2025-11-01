// src/components/common/ExerciseTracker.js
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import {
    collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc, serverTimestamp
} from 'firebase/firestore';
import {
    Loader2, Plus, Edit, Trash2, X, HeartPulse, BarChart2, Flame, Timer, Rowing, Activity,
    Download, Moon, Sun, Zap, Target, Calendar, Clock, Search, User, BarChart
} from 'lucide-react';

import {
  FaRunning, FaWalking, FaBiking, FaSwimmer, FaDumbbell, FaLeaf, FaMusic,
  FaInfinity, FaFistRaised, FaMountain, FaFootballBall, FaHiking, FaSkiing,
  FaBasketballBall, FaVolleyballBall, FaTableTennis, FaSeedling
} from 'react-icons/fa';

import { GiShuttlecock, GiJumpingRope } from 'react-icons/gi';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, CartesianGrid, Legend, BarChart as ReBarChart } from 'recharts';

import Confetti from 'react-confetti';
import jsPDF from 'jspdf';
import { saveAs } from 'file-saver';
import { motion } from 'framer-motion';
import AppContext from '../../contexts/AppContext';
import ExerciseModal from './ExerciseModal.js';

/* --------------------------
   Activity library (icons + METs)
   -------------------------- */
const ACTIVITY_LIBRARY = [
    // --- Original Activities ---
    { name: 'Running', icon: <FaRunning className="w-5 h-5 text-orange-600" />, met: 11.0 },
    { name: 'Jogging', icon: <FaRunning className="w-5 h-5 text-orange-500" />, met: 7.0 },
    { name: 'Walking', icon: <FaWalking className="w-5 h-5 text-green-600" />, met: 3.8 },
    { name: 'Cycling', icon: <FaBiking className="w-5 h-5 text-blue-600" />, met: 7.5 },
    { name: 'Swimming', icon: <FaSwimmer className="w-5 h-5 text-cyan-600" />, met: 8.0 },
    { name: 'Weight Lifting', icon: <FaDumbbell className="w-5 h-5 text-red-600" />, met: 5.0 },
    { name: 'Yoga', icon: <FaLeaf className="w-5 h-5 text-indigo-600" />, met: 2.5 },
    { name: 'HIIT', icon: <Zap className="w-5 h-5 text-yellow-500" />, met: 12.0 },
    { name: 'Pilates', icon: <FaLeaf className="w-5 h-5 text-green-700" />, met: 3.0 },
    { name: 'Dance', icon: <FaMusic className="w-5 h-5 text-pink-600" />, met: 6.0 },
    { name: 'Jump Rope', icon: <FaInfinity className="w-5 h-5 text-orange-500" />, met: 10.0 },
    { name: 'Boxing', icon: <FaFistRaised className="w-5 h-5 text-red-700" />, met: 10.0 },
    { name: 'Climbing', icon: <FaMountain className="w-5 h-5 text-gray-700" />, met: 9.0 },
    { name: 'Cricket', icon: <FaFootballBall className="w-5 h-5 text-green-700" />, met: 5.0 },
    { name: 'Skipping', icon: <GiJumpingRope className="w-5 h-5 text-orange-500" />, met: 10.0 },
    // --- New Additions ---
    { name: "Stair Climbing", icon: <Activity className="w-5 h-5 text-gray-600" />, met: 9.0 },
    { name: 'Hiking', icon: <FaHiking className="w-5 h-5 text-green-800" />, met: 6.0 },
    { name: 'Basketball', icon: <FaBasketballBall className="w-5 h-5 text-orange-700" />, met: 8.0 },
    { name: 'Soccer', icon: <FaFootballBall className="w-5 h-5 text-gray-900" />, met: 7.0 },
    { name: 'Tennis', icon: <FaTableTennis className="w-5 h-5 text-lime-500" />, met: 7.0 },
    { name: 'Volleyball', icon: <FaVolleyballBall className="w-5 h-5 text-yellow-600" />, met: 6.0 },
    { name: 'Gardening', icon: <FaSeedling className="w-5 h-5 text-green-600" />, met: 3.5 },
    { name: 'Calisthenics', icon: <Flame className="w-5 h-5 text-red-500" />, met: 6.0 },
    { name: 'Skiing', icon: <FaSkiing className="w-5 h-5 text-cyan-500" />, met: 7.0 },
    { name: 'Elliptical', icon: <Activity className="w-5 h-5 text-blue-500" />, met: 5.0 },
    { name: 'Martial Arts', icon: <FaFistRaised className="w-5 h-5 text-gray-800" />, met: 10.0 },
    { name: 'Badminton', icon: <GiShuttlecock className="w-5 h-5 text-gray-400" />, met: 7.0 }, // Remember to import FaShuttlecock
];

const MET_VALUES = Object.fromEntries(ACTIVITY_LIBRARY.map(a => [a.name.toLowerCase(), a.met]));
const INTENSITY_MULTIPLIER = { Low: 0.8, Medium: 1.0, High: 1.3 };

const calculateCalories = (type, intensity, duration, weight) => {
    const baseMET = MET_VALUES[type.toLowerCase()] || 5.0;
    const met = baseMET * (INTENSITY_MULTIPLIER[intensity] || 1.0);
    if (!weight || !duration) return 0;
    return Math.round((met * weight * 3.5 / 200) * duration);
};

const formatDate = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d).slice(0, 10));
const todayISO = () => formatDate(new Date());

/* --------------------------
   Component
   -------------------------- */
const ExerciseTracker = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);

    const [entries, setEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [weight, setWeight] = useState(() => localStorage.getItem('userWeight') || '70');
    const [darkMode, setDarkMode] = useState(() => localStorage.getItem('darkMode') === 'true');
    const [search, setSearch] = useState('');
    const [filterIntensity, setFilterIntensity] = useState('All');
    const [weeklyGoal, setWeeklyGoal] = useState(() => parseInt(localStorage.getItem('weeklyGoal') || '150', 10));
    const [showConfetti, setShowConfetti] = useState(false);
    const [voiceNote, setVoiceNote] = useState('');
    const recognitionRef = useRef(null);

    // persist settings
    useEffect(() => {
        localStorage.setItem('userWeight', weight);
        localStorage.setItem('darkMode', darkMode);
        localStorage.setItem('weeklyGoal', weeklyGoal);
    }, [weight, darkMode, weeklyGoal]);

    useEffect(() => { document.body.classList.toggle('dark', darkMode); }, [darkMode]);

    // ---------------------
    // Listen to Firestore entries
    // ---------------------
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) { setLoading(false); return; }
        const path = `users/${userId}/exerciseEntries`;
        const q = query(collection(db, path), orderBy('timestamp', 'desc'));
        const unsub = onSnapshot(q, snap => {
            const docs = snap.docs.map(d => {
                const raw = d.data();
                // Normalize and ensure numeric types & client-side date/time fallback
                const ts = raw.timestamp;
                let tsDate = null;
                try {
                    if (ts?.toDate) tsDate = ts.toDate();
                    else if (typeof ts === 'number') tsDate = new Date(ts);
                    else if (typeof ts === 'string') tsDate = new Date(ts);
                } catch (e) { tsDate = null; }
                const dateStr = raw.date || (tsDate ? formatDate(tsDate) : todayISO());
                const timeStr = raw.time || (tsDate ? tsDate.toTimeString().slice(0, 5) : new Date().toTimeString().slice(0, 5));

                return {
                    id: d.id,
                    ...raw,
                    // ensure numeric fields
                    duration: Number(raw.duration || 0),
                    caloriesBurned: Number(raw.caloriesBurned || 0),
                    date: dateStr,
                    time: timeStr,
                    _tsDate: tsDate, // useful for sorting if present
                };
            });
            // Sort - newest first (use timestamp if possible then date/time)
            docs.sort((a, b) => {
                const aTime = a._tsDate ? a._tsDate.getTime() : (new Date(`${a.date}T${(a.time || '00:00')}`)).getTime();
                const bTime = b._tsDate ? b._tsDate.getTime() : (new Date(`${b.date}T${(b.time || '00:00')}`)).getTime();
                return bTime - aTime;
            });
            setEntries(docs);
            setLoading(false);
        }, err => {
            console.error(err);
            showCustomModal('Failed to load exercises.');
            setLoading(false);
        });
        return unsub;
    }, [db, userId, isAuthenticated, showCustomModal]);

    // ---------------------
    // Derived metrics: weekly totals, streak, chart
    // ---------------------
    const { stats, chartData, streak, progress } = useMemo(() => {
        // default
        if (!entries) return { stats: { sessions: 0, totalMin: 0, totalCal: 0 }, chartData: [], streak: 0, progress: 0 };

        // Build 7-day window (including today)
        const today = new Date();
        const days = [];
        for (let i = 6; i >= 0; i--) {
            const d = new Date(); d.setDate(today.getDate() - i);
            days.push(formatDate(d));
        }

        // Group entries by date (use date string stored on entry)
        const grouped = {};
        entries.forEach(e => {
            const dt = e.date || formatDate(e._tsDate || new Date());
            if (!grouped[dt]) grouped[dt] = [];
            // ensure numeric
            grouped[dt].push({ ...e, duration: Number(e.duration || 0), caloriesBurned: Number(e.caloriesBurned || 0) });
        });

        // Chart data & weekly totals (only include the 7-day window)
        let totalMin = 0;
        let totalCal = 0;
        const chart = days.map(day => {
            const items = grouped[day] || [];
            const duration = items.reduce((s, it) => s + Number(it.duration || 0), 0);
            const calories = items.reduce((s, it) => s + Number(it.caloriesBurned || 0), 0);
            totalMin += duration;
            totalCal += calories;
            return { name: new Date(day).toLocaleDateString('en', { weekday: 'short' }), date: day, duration, calories };
        });

        // Sessions in last 7 days
        const sessions = days.reduce((s, day) => s + (grouped[day] ? grouped[day].length : 0), 0);

        // Streak: consecutive days (backwards) where duration > 0
        let streak = 0;
        for (let i = 0; i < 30; i++) {
            const check = new Date(); check.setDate(today.getDate() - i);
            const ds = formatDate(check);
            const dayTotal = (grouped[ds] || []).reduce((s, it) => s + Number(it.duration || 0), 0);
            if (dayTotal > 0) streak++; else if (i > 0) break;
        }

        const progress = weeklyGoal > 0 ? Math.min(100, Math.round((totalMin / weeklyGoal) * 100)) : 0;

        return { stats: { sessions, totalMin, totalCal }, chartData: chart, streak, progress };
    }, [entries, weeklyGoal]);

    // Confetti when hitting weekly goal (limit local celebrations)
    useEffect(() => {
        if (progress >= 100) {
            const key = `exerciseGoal_${userId}_${weeklyGoal}`;
            const count = Number(localStorage.getItem(key) || 0);
            if (count < 3) {
                setShowConfetti(true);
                localStorage.setItem(key, String(count + 1));
                const t = setTimeout(() => setShowConfetti(false), 5000);
                return () => clearTimeout(t);
            }
        } else {
            // reset celebration count when below goal, so later achievements re-trigger
            const key = `exerciseGoal_${userId}_${weeklyGoal}`;
            localStorage.removeItem(key);
        }
    }, [progress, userId, weeklyGoal]);

    // ---------------------
    // Voice helpers
    // ---------------------
    const startVoice = () => {
        if (!('webkitSpeechRecognition' in window)) return showCustomModal('Voice not supported.');
        const rec = new window.webkitSpeechRecognition();
        rec.lang = 'en-US';
        rec.onresult = e => setVoiceNote(prev => (prev ? prev + ' ' : '') + e.results[0][0].transcript);
        rec.start();
        recognitionRef.current = rec;
    };
    const stopVoice = () => recognitionRef.current?.stop();

    // ---------------------
    // Save entry (ensure numeric and date/time captured)
    // ---------------------
    const saveEntry = async (payload) => {
        // Ensure numeric values
        const durationNum = Number(payload.duration || 0);
        const weightNum = Number(weight || 0);
        const calories = calculateCalories(payload.type, payload.intensity, durationNum, weightNum);

        // Prefer client-side date/time (so we can reliably group & show immediately)
        // If the modal provides date/time, keep it; otherwise derive from now.
        const now = new Date();
        const dateStr = payload.date || formatDate(now);
        const timeStr = payload.time || now.toTimeString().slice(0, 5);

        const entry = {
            ...payload,
            duration: durationNum,
            caloriesBurned: calories,
            date: dateStr,
            time: timeStr,
            timestamp: serverTimestamp(), // keep server timestamp as source-of-truth too
            voiceNote: (payload.voiceNote || voiceNote || '').trim(),
        };

        try {
            const path = `users/${userId}/exerciseEntries`;
            if (editing) {
                await updateDoc(doc(db, path, editing.id), entry);
                showCustomModal('Updated!');
            } else {
                await addDoc(collection(db, path), entry);
                showCustomModal('Logged!');
            }
            setVoiceNote('');
            setModalOpen(false);
            setEditing(null);
        } catch (err) {
            console.error('saveEntry err', err);
            showCustomModal('Save failed.');
        }
    };

    const deleteEntry = (id) => {
        showCustomModal('Delete this entry?', async () => {
            try {
                await deleteDoc(doc(db, `users/${userId}/exerciseEntries`, id));
                showCustomModal('Deleted.');
            } catch (err) {
                console.error(err);
                showCustomModal('Delete failed.');
            }
        });
    };

    // Exports
    const exportCSV = () => {
        const headers = ['Date', 'Time', 'Type', 'Duration', 'Intensity', 'Calories', 'Notes'];
        const rows = entries.map(e => [e.date, e.time, e.type, e.duration, e.intensity, e.caloriesBurned, e.notes || '']);
        const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
        saveAs(new Blob([csv], { type: 'text/csv' }), 'exercise-log.csv');
    };

    const exportPDF = () => {
        const docFile = new jsPDF();
        docFile.setFontSize(16); docFile.text('Exercise Log', 15, 15);
        docFile.setFontSize(10); docFile.text(`Generated: ${new Date().toLocaleString()}`, 15, 25);
        let y = 40;
        entries.slice(0, 50).forEach(e => {
            docFile.text(`${e.date} ${e.time} | ${e.type} | ${e.duration}min | ${e.caloriesBurned}kcal`, 15, y);
            y += 8;
            if (y > 270) { docFile.addPage(); y = 20; }
        });
        docFile.save('exercise-log.pdf');
    };

    // Filtered list for rendering (sorted newest-first already by listener)
    const filtered = entries
        .filter(e => e.type.toLowerCase().includes(search.toLowerCase()))
        .filter(e => filterIntensity === 'All' ? true : e.intensity === filterIntensity);

    // ---------------------
    // Render
    // ---------------------
    return (
        <>
            {showConfetti && <Confetti recycle={false} numberOfPieces={300} />}

            <div className={`min-h-screen p-4 sm:p-6 lg:p-8 transition-colors ${darkMode ? 'bg-gray-900 text-white' : 'bg-gray-50'}`}>
                <div className="max-w-6xl mx-auto">

                    {/* Header */}
                    <header className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
                        <div>
                            <h1 className="text-3xl sm:text-4xl font-bold flex items-center gap-3">
                                <HeartPulse className="text-purple-500" />
                                Exercise Tracker
                            </h1>
                            <p className="text-sm opacity-80 mt-1">Log workouts, hit goals, earn streaks</p>
                        </div>

                        <div className="flex items-center gap-3 flex-wrap">

                            <div className="flex items-center gap-2 bg-white dark:bg-gray-800 px-3 py-2 rounded-lg">
                                <User className="w-4 h-4 text-gray-500" />
                                <input type="number" value={weight} onChange={e => setWeight(e.target.value)} className="w-16 bg-transparent outline-none" /> kg
                            </div>

                            <button onClick={() => { setEditing(null); setModalOpen(true); }} className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded-lg flex items-center gap-2">
                                <Plus className="w-5 h-5" /> Add
                            </button>
                        </div>
                    </header>

                    {/* Weekly Goal */}
                    <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm mb-6">
                        <div className="flex justify-between items-center mb-2">
                            <div className="flex items-center gap-2">
                                <Target className="w-5 h-5 text-purple-500" />
                                <span className="font-semibold">Weekly Goal: {weeklyGoal} min</span>
                            </div>
                            <input type="number" value={weeklyGoal} onChange={e => setWeeklyGoal(parseInt(e.target.value) || 0)} className="w-20 px-2 py-1 border rounded dark:bg-gray-700" />
                        </div>

                        <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-3">
                            <div className="bg-purple-600 h-3 rounded-full transition-all" style={{ width: `${progress}%` }} />
                        </div>
                        <p className="text-sm mt-1">{stats.totalMin} / {weeklyGoal} min ({progress.toFixed(0)}%)</p>
                    </div>

                    {/* Summary cards */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
                        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm">
                            <p className="text-sm opacity-70">Sessions</p>
                            <p className="text-2xl font-bold">{stats.sessions}</p>
                        </div>
                        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm">
                            <p className="text-sm opacity-70">Minutes</p>
                            <p className="text-2xl font-bold">{stats.totalMin}</p>
                        </div>
                        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm">
                            <p className="text-sm opacity-70">Calories</p>
                            <p className="text-2xl font-bold">{stats.totalCal}</p>
                        </div>
                        <div className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow-sm">
                            <p className="text-sm opacity-70">Streak</p>
                            <p className="text-2xl font-bold flex items-center gap-1">{streak} <Zap className="w-5 h-5 text-yellow-500" /></p>
                        </div>
                    </div>

                    {/* 7-day chart: composed (bar = duration, line = calories) */}
                    {/* <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm mb-6">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2"><BarChart2 className="w-5 h-5 text-purple-500" /> 7-Day Activity</h3>
                        <div style={{ width: '100%', height: 260 }}>
                            <ResponsiveContainer>
                                <ComposedChart data={chartData}>
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="name" />
                                    <YAxis yAxisId="left" orientation="left" />
                                    <YAxis yAxisId="right" orientation="right" />
                                    <Tooltip formatter={(value, name) => [value, name]} />
                                    <Legend />
                                    <Bar yAxisId="left" dataKey="duration" name="Duration (min)" stackId="a" fill="#8b5cf6" barSize={22} />
                                    <Line yAxisId="right" type="monotone" dataKey="calories" name="Calories" stroke="#ec4899" strokeWidth={3} dot />
                                </ComposedChart>
                            </ResponsiveContainer>
                        </div>
                    </div> */}
                    {/* 7-day chart: side-by-side bars for duration & calories */}
                    {/* 7-day chart: side-by-side bars for duration & calories */}
                    <div className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm mb-6">
                        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
                            <BarChart2 className="w-5 h-5 text-purple-500" /> 7-Day Activity
                        </h3>
                        <div style={{ width: '100%', height: 260 }}>
                            <ResponsiveContainer>
                                <ReBarChart
                                    data={chartData}
                                    margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
                                >
                                    <CartesianGrid strokeDasharray="3 3" />
                                    <XAxis dataKey="name" />
                                    <YAxis />
                                    <Tooltip formatter={(v, n) => [`${v}`, n === 'duration' ? 'Minutes' : 'Calories']} />
                                    <Legend />
                                    <Bar dataKey="duration" name="Minutes" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                                    <Bar dataKey="calories" name="Calories" fill="#ec4899" radius={[6, 6, 0, 0]} />
                                </ReBarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>


                    {/* Search / Filter / Exports */}
                    <div className="flex flex-col sm:flex-row gap-3 mb-4">
                        <div className="flex-1 relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input type="text" placeholder="Search exercises..." value={search} onChange={e => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 border rounded-lg dark:bg-gray-800" />
                        </div>

                        <select value={filterIntensity} onChange={e => setFilterIntensity(e.target.value)} className="px-4 py-2 border rounded-lg dark:bg-gray-800">
                            <option value="All">All Intensity</option>
                            <option>Low</option>
                            <option>Medium</option>
                            <option>High</option>
                        </select>

                        <div className="flex gap-2">
                            <button onClick={exportCSV} className="px-4 py-2 bg-green-600 text-white rounded-lg flex items-center gap-2"><Download className="w-4 h-4" /> CSV</button>
                            <button onClick={exportPDF} className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2"><Download className="w-4 h-4" /> PDF</button>
                        </div>
                    </div>

                    {/* Entries list (newest first) */}
                    {loading ? (
                        <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin" /></div>
                    ) : filtered.length === 0 ? (
                        <div className="text-center py-12 bg-white dark:bg-gray-800 rounded-xl">
                            <p className="text-lg">No exercises found.</p>
                            <p className="text-sm mt-1 opacity-70">Try adding one!</p>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {filtered.map(entry => {
                                // only show the user-entered activity name (no duplication)
                                const activityIcon = (ACTIVITY_LIBRARY.find(a => a.name.toLowerCase() === (entry.type || '').toLowerCase()) || {}).icon || null;
                                return (
                                    <motion.div key={entry.id} layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="bg-white dark:bg-gray-800 p-5 rounded-xl shadow-sm border hover:border-purple-400 transition">
                                        <div className="flex justify-between items-start">
                                            <div className="flex-1">
                                                <h3 className="text-xl font-bold flex items-center gap-3">
                                                    {activityIcon}
                                                    <span className="truncate">{entry.type}</span>
                                                </h3>

                                                <div className="flex flex-wrap gap-3 text-sm mt-2 opacity-80 items-center">
                                                    <span className="flex items-center gap-1"><Calendar className="w-4 h-4" />{entry.date}</span>
                                                    <span className="flex items-center gap-1"><Clock className="w-4 h-4" />{entry.time}</span>
                                                    <span className="flex items-center gap-1"><Timer className="w-4 h-4" />{Number(entry.duration)} min</span>
                                                    <span className="flex items-center gap-1"><Flame className="w-4 h-4" />{Number(entry.caloriesBurned)} kcal</span>
                                                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${entry.intensity === 'High' ? 'bg-red-100 text-red-700' : entry.intensity === 'Medium' ? 'bg-purple-100 text-purple-700' : 'bg-green-100 text-green-700'}`}>
                                                        {entry.intensity}
                                                    </span>
                                                </div>

                                                {entry.notes && <p className="mt-3 text-sm opacity-70">{entry.notes}</p>}
                                                {entry.voiceNote && <p className="mt-2 italic text-xs opacity-60">Voice: {entry.voiceNote}</p>}
                                            </div>

                                            <div className="flex gap-2 ml-4">
                                                <button onClick={() => { setEditing(entry); setModalOpen(true); }} className="p-2 rounded-full bg-blue-100 text-blue-600 hover:bg-blue-200">
                                                    <Edit className="w-4 h-4" />
                                                </button>
                                                <button onClick={() => deleteEntry(entry.id)} className="p-2 rounded-full bg-red-100 text-red-600 hover:bg-red-200">
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    )}

                </div>

                {/* Modal */}
                <ExerciseModal
                    isOpen={modalOpen}
                    onClose={() => { setModalOpen(false); setEditing(null); setVoiceNote(''); }}
                    onSubmit={saveEntry}
                    initialData={editing}
                    weight={Number(weight)}
                    voiceNote={voiceNote}
                    onVoiceStart={startVoice}
                    onVoiceStop={stopVoice}
                />
            </div>
        </>
    );
};

export default ExerciseTracker;
