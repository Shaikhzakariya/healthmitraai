// src/components/common/HydrationTracker.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, doc, deleteDoc, where, getDocs, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Plus, Trash2, X, Droplet, Target, Edit, Info, Check } from 'lucide-react';
import { format, startOfToday, endOfToday } from 'date-fns';

// --- Main Hydration Tracker Component ---
const HydrationTracker = () => {
    const { db, userId, isAuthenticated, showCustomModal } = useContext(AppContext);

    const [dailyLogs, setDailyLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
    const [dailyGoal, setDailyGoal] = useState(2000); // Default 2000 mL
    const [loadingGoal, setLoadingGoal] = useState(true);

    const todayDateStr = format(new Date(), 'yyyy-MM-dd');
    const goalDocRef = useMemo(() => {
        if (!db || !userId) return null;
        return doc(db, `users/${userId}/appSettings/hydration`);
    }, [db, userId]);

    // --- Fetch Goal and Today's Logs ---
    useEffect(() => {
        if (!db || !userId || !isAuthenticated || !goalDocRef) {
            setLoading(true);
            setLoadingGoal(true);
            return;
        }

        // Fetch Goal
        const fetchGoal = async () => {
            setLoadingGoal(true);
            try {
                const docSnap = await getDoc(goalDocRef);
                if (docSnap.exists()) {
                    setDailyGoal(docSnap.data().goal || 2000);
                } else {
                    // Set default goal in DB if it doesn't exist
                    await setDoc(goalDocRef, { goal: 2000 });
                    setDailyGoal(2000);
                }
            } catch (error) {
                console.error("Error fetching goal:", error);
                if (showCustomModal) showCustomModal("Could not fetch hydration goal.");
            }
            setLoadingGoal(false);
        };

        fetchGoal();

        // --- Listener for Today's Logs ---
        setLoading(true);
        const todayStart = startOfToday();
        const todayEnd = endOfToday();

        const q = query(
            collection(db, `users/${userId}/hydrationEntries`),
            where('timestamp', '>=', todayStart.toISOString()),
            where('timestamp', '<=', todayEnd.toISOString()),
            orderBy('timestamp', 'desc')
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            setDailyLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setLoading(false);
        }, (error) => {
            console.error("Error fetching hydration logs:", error);
            if (showCustomModal) showCustomModal("Could not fetch hydration logs.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated, showCustomModal, todayDateStr, goalDocRef]);

    // --- Calculations ---
    const totalToday = useMemo(() => {
        // Ensure log amounts are treated as numbers
        return dailyLogs.reduce((sum, entry) => sum + Number(entry.amount || 0), 0);
    }, [dailyLogs]);

    const progressPercent = useMemo(() => {
        if (dailyGoal === 0) return 0;
        return (totalToday / dailyGoal) * 100;
    }, [totalToday, dailyGoal]);

    // This ensures the bottle visual never overflows, capping at 100%
    const displayPercent = useMemo(() => {
        return Math.min(100, progressPercent);
    }, [progressPercent]);

    const isGoalMet = useMemo(() => totalToday >= dailyGoal, [totalToday, dailyGoal]);

    // --- Handlers ---
    const handleAddWater = async (amount) => {
        if (!db || !userId) {
            if (showCustomModal) showCustomModal("Error: Not connected.");
            return;
        }
        
        // CRITICAL: Storing both client-side date/time/ISO AND serverTimestamp for challenges
        const entry = {
            amount: amount, // CRITICAL: Ensure amount is stored as a number for the new challenge
            timestamp: new Date().toISOString(), // Client-side ISO string for local query/listeners
            serverTimestamp: serverTimestamp(), // Firestore Server Timestamp for reliable challenge queries
            date: todayDateStr // CRITICAL: Date string for streak logic
        };

        try {
            await addDoc(collection(db, `users/${userId}/hydrationEntries`), entry);
        } catch (error) {
            console.error("Error adding water log:", error);
            if (showCustomModal) showCustomModal("Failed to log water.");
        }
    };

    const handleDeleteLog = async (id) => {
        if (!db || !userId) return;
        try {
            await deleteDoc(doc(db, `users/${userId}/hydrationEntries`, id));
        } catch (error) {
            console.error("Error deleting log:", error);
            if (showCustomModal) showCustomModal("Failed to delete log.");
        }
    };

    const handleSaveGoal = async (newGoal) => {
        if (!goalDocRef) return;

        const goalAmount = Number(newGoal);
        // Add a minimum goal to prevent the UI issue from the screenshot
        if (goalAmount < 100) {
            if (showCustomModal) showCustomModal("Goal must be at least 100 mL.");
            return;
        }
        
        try {
            await setDoc(goalDocRef, { goal: goalAmount });
            setDailyGoal(goalAmount);
            setIsGoalModalOpen(false);
            if (showCustomModal) showCustomModal("Goal updated!");
        } catch (error) {
            console.error("Error saving goal:", error);
            if (showCustomModal) showCustomModal("Failed to save goal.");
        }
    };

    return (
        <>
            <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto">
                {/* Header */}
                <header className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                    <div className="text-center sm:text-left">
                        <h1 className="text-3xl lg:text-4xl font-bold text-gray-800 flex items-center justify-center sm:justify-start">
                            <Droplet className="mr-3 text-cyan-500" />
                            Hydration Tracker
                        </h1>
                        <p className="text-gray-500 mt-1">Log your daily water intake.</p>
                    </div>
                    <button
                        onClick={() => setIsGoalModalOpen(true)}
                        className="w-full sm:w-auto bg-gray-100 hover:bg-gray-200 text-gray-700 font-bold py-2 px-6 rounded-lg flex items-center justify-center gap-2 shadow-sm flex-shrink-0"
                    >
                        <Target className="w-5 h-5" /> Set Goal
                    </button>
                </header>

                {/* Explanation Box */}
                <div className="mb-6 p-4 bg-cyan-50 border border-cyan-200 rounded-lg flex items-start gap-3">
                    <Info className="w-5 h-5 text-cyan-600 flex-shrink-0 mt-0.5" />
                    <div>
                        <h3 className="font-semibold text-cyan-800">Why track water?</h3>
                        <p className="text-sm text-cyan-700">
                            Proper hydration is key for managing energy, blood sugar, and hunger. Logging your water helps your AI Coach find connections between your hydration and symptoms like 'Headache' or 'Fatigue'.
                        </p>
                    </div>
                </div>

                {/* Main Visual Tracker */}
                <div className="bg-white p-6 rounded-2xl shadow-lg border mb-8">
                    {/* Use flex-col on mobile, md:flex-row on medium screens and up */}
                    <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-8">
                        {/* Visual Bottle - made responsive */}
                        <div className="w-28 h-56 sm:w-32 sm:h-64 border-4 border-gray-300 rounded-t-3xl rounded-b-lg rounded-t-lg relative flex items-end flex-shrink-0">
                            {/* Water Fill - uses displayPercent (max 100) */}
                            <div 
                                className="bg-gradient-to-t from-cyan-400 to-blue-500 w-full rounded-b-md rounded-t-md transition-all duration-1000"
                                style={{ height: `${displayPercent}%` }}
                            ></div>
                            {/* Target Line - only shows if goal is not met */}
                            {!isGoalMet && (
                                <div className="absolute top-0 w-full border-t-2 border-dashed border-gray-500" style={{ bottom: '100%' }}>
                                    <span className="absolute -top-3 -right-8 text-xs text-gray-500">Goal</span>
                                </div>
                            )}
                        </div>

                        {/* Controls & Stats - centers on mobile, left-aligns on desktop */}
                        <div className="flex-1 w-full text-center md:text-left">
                            <p className="text-gray-500">Today's Progress</p>
                            <div className="flex items-baseline justify-center md:justify-start">
                                <p className="text-4xl sm:text-5xl font-bold text-gray-800">{totalToday}</p>
                                <p className="text-xl sm:text-2xl text-gray-500 ml-1"> / {dailyGoal} mL</p>
                            </div>
                            
                            {/* Shows different message when goal is met */}
                            {isGoalMet ? (
                                <p className="text-lg font-semibold text-green-600 flex items-center justify-center md:justify-start gap-2 mt-1">
                                    <Check className="w-6 h-6" />
                                    Goal Reached! ({progressPercent.toFixed(0)}%)
                                </p>
                            ) : (
                                <p className="text-lg font-semibold text-cyan-600 mt-1">
                                    {progressPercent.toFixed(0)}% Complete
                                </p>
                            )}
                            
                            <p className="text-sm font-medium text-gray-600 mt-6 mb-2">Quick Add:</p>
                            {/* Grid uses 2 cols on mobile, 3 on larger screens */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                <button onClick={() => handleAddWater(250)} className="p-3 bg-blue-100 text-blue-700 font-semibold rounded-lg hover:bg-blue-200 transition text-sm sm:text-base">
                                    + 250 mL <span className="text-xs">(Glass)</span>
                                </button>
                                <button onClick={() => handleAddWater(350)} className="p-3 bg-blue-100 text-blue-700 font-semibold rounded-lg hover:bg-blue-200 transition text-sm sm:text-base">
                                    + 350 mL <span className="text-xs">(Can)</span>
                                </button>
                                <button onClick={() => handleAddWater(500)} className="p-3 bg-blue-100 text-blue-700 font-semibold rounded-lg hover:bg-blue-200 transition text-sm sm:text-base">
                                    + 500 mL <span className="text-xs">(Bottle)</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Today's Log List */}
                <div>
                    <h3 className="text-xl font-bold text-gray-700 mb-4">Today's Log ({todayDateStr})</h3>
                    {loading && <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-cyan-500" /></div>}
                    
                    {!loading && dailyLogs.length === 0 && (
                        <div className="text-center bg-white/70 p-10 rounded-2xl shadow-md border">
                            <Droplet className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                            <p className="text-gray-500">No water logged yet today. Use the buttons above to start!</p>
                        </div>
                    )}
                    
                    {!loading && dailyLogs.length > 0 && (
                        <div className="space-y-3">
                            {dailyLogs.map(log => (
                                <div key={log.id} className="bg-white p-4 rounded-lg shadow-sm border flex justify-between items-center">
                                    <div className="flex items-center gap-3">
                                        <div className="p-2 bg-cyan-100 rounded-full">
                                            <Droplet className="w-5 h-5 text-cyan-600" />
                                        </div>
                                        <div>
                                            <p className="font-semibold text-gray-800">{log.amount} mL</p>
                                            <p className="text-xs text-gray-500">{format(new Date(log.timestamp), 'h:mm aa')}</p>
                                        </div>
                                    </div>
                                    <button onClick={() => handleDeleteLog(log.id)} className="p-2 text-red-500 hover:bg-red-100 rounded-full transition">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {/* Goal Modal */}
            {isGoalModalOpen && (
                <GoalModal
                    currentGoal={dailyGoal}
                    onClose={() => setIsGoalModalOpen(false)}
                    onSave={handleSaveGoal}
                />
            )}
        </>
    );
};

// --- Goal Modal Component ---
const GoalModal = ({ currentGoal, onClose, onSave }) => {
    const [goal, setGoal] = useState(currentGoal);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSave(goal);
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm p-6 relative animate-fade-in">
                <button onClick={onClose} className="absolute top-4 right-4 p-2 text-gray-500 hover:bg-gray-100 rounded-full">
                    <X className="w-5 h-5" />
                </button>
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <Target className="w-6 h-6 text-gray-700" />
                    Set Daily Goal
                </h2>
                
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Daily Goal (mL)</label>
                        <input
                            type="number"
                            value={goal}
                            onChange={(e) => setGoal(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded-lg"
                            placeholder="e.g., 2000"
                            min="100" // Add min attribute for browser validation
                        />
                    </div>
                    
                    <div className="flex justify-end gap-3 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50">
                            Cancel
                        </button>
                        <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 flex items-center gap-2">
                            <Check className="w-5 h-5" />
                            Save
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default HydrationTracker;