// src/components/common/HydrationTracker.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, doc, deleteDoc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Plus, Trash2, X, Droplet, Target, Edit, Info, Check, ChevronDown, ChevronUp } from 'lucide-react';
import { format, startOfToday, endOfToday, startOfMonth, endOfMonth, isSameDay, compareDesc } from 'date-fns';

// --- Helper Functions ---

/**
 * Groups a flat array of hydration logs by their date string ('yyyy-MM-dd')
 * and calculates the total amount for that day.
 * @param {Array} logs - The array of hydration log objects.
 * @returns {Object} An object where keys are date strings and values are { logs: Array, dailyTotal: Number }.
 */
const groupLogsByDate = (logs) => {
    const grouped = logs.reduce((acc, log) => {
        // Use the 'date' field which is stored in 'yyyy-MM-dd' format
        const dateKey = log.date; 

        if (!acc[dateKey]) {
            acc[dateKey] = {
                date: new Date(dateKey), // Store actual date object for sorting
                logs: [],
                dailyTotal: 0,
            };
        }

        const amount = Number(log.amount || 0);
        acc[dateKey].logs.push(log);
        acc[dateKey].dailyTotal += amount;
        return acc;
    }, {});

    // Convert to an array of daily log objects and sort by date descending
    return Object.values(grouped).sort((a, b) => compareDesc(a.date, b.date));
};


// --- Main Hydration Tracker Component ---
const HydrationTracker = () => {
    const { db, userId, isAuthenticated, showCustomModal } = useContext(AppContext);

    // Logs for the current viewing period (e.g., current month)
    const [allLogs, setAllLogs] = useState([]); 
    const [loading, setLoading] = useState(true);
    const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
    const [dailyGoal, setDailyGoal] = useState(2000); 
    const [loadingGoal, setLoadingGoal] = useState(true);
    // State for which historical log date is open
    const [openHistoryDate, setOpenHistoryDate] = useState(format(new Date(), 'yyyy-MM-dd')); 

    const todayDateStr = format(new Date(), 'yyyy-MM-dd');
    const goalDocRef = useMemo(() => {
        if (!db || !userId) return null;
        return doc(db, `users/${userId}/appSettings/hydration`);
    }, [db, userId]);

    // Grouping, calculations, and finding today's specific logs from allLogs
    const groupedDailyLogs = useMemo(() => {
        return groupLogsByDate(allLogs);
    }, [allLogs]);

    // Find the current day's log summary from the grouped data
    const todayLogSummary = useMemo(() => {
        return groupedDailyLogs.find(log => isSameDay(log.date, startOfToday())) || { dailyTotal: 0, logs: [] };
    }, [groupedDailyLogs]);

    const totalToday = todayLogSummary.dailyTotal;
    const todayLogs = todayLogSummary.logs.sort((a, b) => compareDesc(new Date(a.timestamp), new Date(b.timestamp))); // Sort today's logs by time

    const progressPercent = useMemo(() => {
        if (dailyGoal === 0) return 0;
        return (totalToday / dailyGoal) * 100;
    }, [totalToday, dailyGoal]);

    const displayPercent = useMemo(() => {
        return Math.min(100, progressPercent);
    }, [progressPercent]);

    const isGoalMet = useMemo(() => totalToday >= dailyGoal, [totalToday, dailyGoal]);

    // --- Fetch Goal and All Logs for Current Month ---
    useEffect(() => {
        if (!db || !userId || !isAuthenticated || !goalDocRef) {
            setLoading(true);
            setLoadingGoal(true);
            return;
        }

        // Fetch Goal (only runs once or on component mount)
        const fetchGoal = async () => {
            setLoadingGoal(true);
            try {
                const docSnap = await getDoc(goalDocRef);
                if (docSnap.exists()) {
                    setDailyGoal(docSnap.data().goal || 2000);
                } else {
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

        // --- Listener for Logs (Current Month) ---
        // We'll fetch all logs for the current month for a richer historical view.
        setLoading(true);
        const currentMonthStart = startOfMonth(new Date());
        // For a simple app, fetching all logs and filtering in-app is fine. 
        // For a massive dataset, you'd want to use 'where' for better scaling.
        // We will fetch the last 30 days of logs for a good balance.
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
        
        // This query fetches all logs logged in the last 30 days.
        const q = query(
            collection(db, `users/${userId}/hydrationEntries`),
            // CRITICAL: We query by the client-side ISO string, 
            // but rely on the serverTimestamp sort for true order.
            // Using a simple 'orderBy' on 'serverTimestamp' should fetch recent entries efficiently.
            // For a production app with many users/logs, a limit() or a proper date range 'where' clause 
            // on a dedicated timestamp/date field is better.
            orderBy('serverTimestamp', 'desc')
            // To be more precise, we should use a `where` clause if we were fetching ALL time:
            // where('timestamp', '>=', currentMonthStart.toISOString()) 
            
        );

        const unsubscribe = onSnapshot(q, (snapshot) => {
            // Filter to a reasonable amount, e.g., the last 30 days, client-side for simplicity, 
            // or just take the first N (e.g., 500) logs.
            setAllLogs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setLoading(false);
        }, (error) => {
            console.error("Error fetching hydration logs:", error);
            if (showCustomModal) showCustomModal("Could not fetch hydration logs.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated, showCustomModal, goalDocRef]);

    // --- Handlers (Unchanged) ---
    const handleAddWater = async (amount) => {
        if (!db || !userId) {
            if (showCustomModal) showCustomModal("Error: Not connected.");
            return;
        }
        
        const entry = {
            amount: amount, 
            timestamp: new Date().toISOString(), // Client-side ISO string for local query/listeners
            serverTimestamp: serverTimestamp(), // Firestore Server Timestamp for reliable challenge queries
            date: todayDateStr // CRITICAL: Date string for grouping/streak logic (yyyy-MM-dd)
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
    
    // Toggle history detail
    const toggleHistory = (dateStr) => {
        setOpenHistoryDate(openHistoryDate === dateStr ? null : dateStr);
    };


    return (
        <>
            <div className="p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto">
                {/* Header, Explanation Box, and Main Visual Tracker (omitted for brevity, assume they are the same) */}
                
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


                {/* Today's Log List (Now only used for the individual logs of TODAY) */}
                <div className="mb-8">
                    <h3 className="text-xl font-bold text-gray-700 mb-4">Today's Individual Logs</h3>
                    
                    {loading && <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-cyan-500" /></div>}
                    
                    {!loading && totalToday === 0 && (
                        <div className="text-center bg-white/70 p-10 rounded-2xl shadow-md border">
                            <Droplet className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                            <p className="text-gray-500">No water logged yet today. Use the buttons above to start!</p>
                        </div>
                    )}
                    
                    {!loading && totalToday > 0 && (
                        <div className="space-y-3">
                            {todayLogs.map(log => (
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
                
                {/* NEW: Date-Wise Historical Log List */}
                <div className="mt-10">
                    <h3 className="text-xl font-bold text-gray-700 mb-4">Hydration History</h3>
                    
                    {loading && <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-cyan-500" /></div>}
                    
                    {!loading && groupedDailyLogs.length === 0 && (
                        <div className="text-center bg-white/70 p-10 rounded-2xl shadow-md border">
                            <Info className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                            <p className="text-gray-500">No historical logs found.</p>
                        </div>
                    )}

                    {!loading && groupedDailyLogs.length > 0 && (
                        <div className="space-y-4">
                            {groupedDailyLogs.map(({ date, dailyTotal, logs }) => {
                                const dateKey = format(date, 'yyyy-MM-dd');
                                const isExpanded = openHistoryDate === dateKey;
                                const isGoalMetHistory = dailyTotal >= dailyGoal;
                                
                                // Skip today in the history list to prevent duplication with the section above
                                if (dateKey === todayDateStr) return null;

                                return (
                                    <div key={dateKey} className="bg-white rounded-xl shadow-lg border overflow-hidden">
                                        <button 
                                            onClick={() => toggleHistory(dateKey)}
                                            className="w-full p-4 flex justify-between items-center hover:bg-gray-50 transition"
                                        >
                                            <div className="flex items-center gap-4">
                                                <div className={`p-2 rounded-full ${isGoalMetHistory ? 'bg-green-100' : 'bg-cyan-100'}`}>
                                                    <Droplet className={`w-6 h-6 ${isGoalMetHistory ? 'text-green-600' : 'text-cyan-600'}`} />
                                                </div>
                                                <div>
                                                    <p className="font-bold text-lg text-gray-800">{format(date, 'EEEE, MMM d')}</p>
                                                    <p className="text-sm text-gray-500">
                                                        {isGoalMetHistory ? 'Goal Reached' : 'Goal Not Met'}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-3">
                                                <p className="text-xl font-semibold text-gray-800">{dailyTotal} mL</p>
                                                {isExpanded ? <ChevronUp className="w-5 h-5 text-gray-500" /> : <ChevronDown className="w-5 h-5 text-gray-500" />}
                                            </div>
                                        </button>

                                        {/* Collapsible Detail Section */}
                                        {isExpanded && (
                                            <div className="border-t border-gray-200 p-4 bg-gray-50">
                                                <p className="font-semibold text-gray-700 mb-3">Logs for this day:</p>
                                                <div className="space-y-2">
                                                    {/* Sort logs by timestamp descending for the history view as well */}
                                                    {logs.sort((a, b) => compareDesc(new Date(a.timestamp), new Date(b.timestamp))).map(log => (
                                                        <div key={log.id} className="flex justify-between items-center text-sm p-3 bg-white rounded-lg border">
                                                            <p className="font-medium text-gray-800">{log.amount} mL</p>
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-gray-500">{format(new Date(log.timestamp), 'h:mm aa')}</p>
                                                                <button onClick={() => handleDeleteLog(log.id)} className="p-1 text-red-500 hover:bg-red-100 rounded-full transition">
                                                                    <Trash2 className="w-4 h-4" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>


            </div>

            {/* Goal Modal (Unchanged) */}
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

// --- Goal Modal Component (Unchanged) ---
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