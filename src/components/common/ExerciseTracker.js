import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import { Loader2, Plus, Edit, Trash2, X, HeartPulse, BookText, Calendar, Clock, Timer, Flame, TrendingUp, User, BarChart2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

// In your project, you would use your actual context import: import AppContext from "../../contexts/AppContext";
import AppContext from "../../contexts/AppContext";

// --- Helper Functions & Constants ---

// MET (Metabolic Equivalent of Task) values for calorie calculation.
// A simplified map for common activities.
const MET_VALUES = {
    running: 11.0,
    jogging: 7.0,
    walking: 3.8,
    cycling: 7.5,
    swimming: 8.0,
    lifting: 5.0,
    yoga: 2.5,
    hiit: 12.0
};

// Fallback MET values based on user-selected intensity.
const INTENSITY_MET = {
    Low: 3.0,
    Medium: 5.0,
    High: 8.0,
};

/**
 * Calculates estimated calories burned.
 * Formula: (MET value * Body Weight in kg * 3.5) / 200 * Duration in minutes
 * @param {string} type - The type of exercise.
 * @param {string} intensity - The intensity of the exercise ('Low', 'Medium', 'High').
 * @param {number} durationMinutes - Duration of the exercise in minutes.
 * @param {number} weightKg - User's body weight in kilograms.
 * @returns {number} - Estimated calories burned, rounded to the nearest integer.
 */
const calculateCaloriesBurned = (type, intensity, durationMinutes, weightKg) => {
    const lowercasedType = type.toLowerCase();
    let metValue = INTENSITY_MET[intensity] || INTENSITY_MET['Medium'];

    // Try to find a more specific MET value from the type
    for (const key in MET_VALUES) {
        if (lowercasedType.includes(key)) {
            metValue = MET_VALUES[key];
            break;
        }
    }
    
    if (!weightKg || weightKg <= 0 || !durationMinutes || durationMinutes <= 0) {
        return 0;
    }

    const calories = (metValue * weightKg * 3.5) / 200 * durationMinutes;
    return Math.round(calories);
};


// --- Child Components ---

// Modal Component for Adding/Editing Exercise Entries (Enhanced)
const ExerciseModal = ({ isOpen, onClose, onSubmit, initialData, editingId }) => {
    const [type, setType] = useState('');
    const [duration, setDuration] = useState('');
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
    const [intensity, setIntensity] = useState('Medium');
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setType(initialData.type || '');
                setDuration(initialData.duration || '');
                setDate(initialData.date || new Date().toISOString().slice(0, 10));
                setTime(initialData.time || new Date().toTimeString().slice(0, 5));
                setIntensity(initialData.intensity || 'Medium');
                setNotes(initialData.notes || '');
            } else {
                setType('');
                setDuration('');
                setDate(new Date().toISOString().slice(0, 10));
                setTime(new Date().toTimeString().slice(0, 5));
                setIntensity('Medium');
                setNotes('');
            }
        }
    }, [initialData, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({ type, duration, date, time, intensity, notes });
    };

    return (
       <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 z-50">
    <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg m-2 flex flex-col max-h-[90vh]">
        {/* Header (Stays Fixed) */}
        <div className="flex-shrink-0 flex justify-between items-center p-4 sm:p-6 border-b border-gray-200">
            <h3 className="text-xl sm:text-2xl font-bold text-gray-800">{editingId ? 'Edit Exercise Entry' : 'Add Exercise Entry'}</h3>
            <button onClick={onClose} className="p-2 rounded-full text-gray-500 hover:bg-gray-100"><X /></button>
        </div>

        {/* Form Wrapper */}
        <form onSubmit={handleSubmit} className="flex-grow flex flex-col overflow-hidden">
            {/* Scrollable Area for Form Fields */}
            <div className="flex-grow overflow-y-auto p-4 sm:p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Exercise Type</label>
                        <input type="text" value={type} onChange={(e) => setType(e.target.value)} placeholder="e.g., Running" className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 transition" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Duration (minutes)</label>
                        <input type="number" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="30" className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 transition" required/>
                    </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Date</label>
                        <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 transition" required/>
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-600 mb-1">Time</label>
                        <input type="time" value={time} onChange={(e) => setTime(e.target.value)} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 transition" required />
                    </div>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Intensity</label>
                    <select value={intensity} onChange={(e) => setIntensity(e.target.value)} className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 transition">
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                    </select>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-600 mb-1">Notes</label>
                    <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows="3" placeholder="e.g., Morning run, felt great..." className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 transition"></textarea>
                </div>
            </div>

            {/* Footer with Submit Button (Stays Fixed) */}
            <div className="flex-shrink-0 p-4 sm:p-6 border-t border-gray-200 bg-gray-50/50">
                <button type="submit" className="w-full bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-4 rounded-lg shadow-md hover:shadow-lg transition flex items-center justify-center text-lg">
                    {editingId ? 'Update Entry' : 'Save Entry'}
                </button>
            </div>
        </form>
    </div>
</div>
    );
};

// Main Exercise Tracker Component (Enhanced)
const ExerciseTracker = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);

    const [exerciseEntries, setExerciseEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [userWeight, setUserWeight] = useState(() => localStorage.getItem('userWeight') || '70');

    // Persist user weight in local storage
    useEffect(() => {
        localStorage.setItem('userWeight', userWeight);
    }, [userWeight]);

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false);
            return;
        }

        setLoading(true);
        const userExercisePath = `users/${userId}/exerciseEntries`;
        const q = query(collection(db, userExercisePath), orderBy('timestamp', 'desc'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            const fetchedEntries = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            setExerciseEntries(fetchedEntries);
            setLoading(false);
        }, (error) => {
            console.error("Error fetching exercise entries:", error);
            if (showCustomModal) showCustomModal("Could not fetch exercise data. Please try again.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated, showCustomModal]);
    
    // Calculate weekly stats and chart data using useMemo for performance
    const { weeklyStats, chartData } = useMemo(() => {
        const today = new Date();
        const oneWeekAgo = new Date(today.setDate(today.getDate() - 7));
        today.setDate(today.getDate() + 7); // Reset today's date

        const recentEntries = exerciseEntries.filter(e => new Date(e.timestamp) > oneWeekAgo);
        
        const stats = {
            sessions: recentEntries.length,
            totalMinutes: recentEntries.reduce((sum, entry) => sum + (entry.duration || 0), 0),
            totalCalories: recentEntries.reduce((sum, entry) => sum + (entry.caloriesBurned || 0), 0),
        };

        const days = Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - i);
            return d;
        });

        const data = days.map(day => {
            const dayStr = day.toISOString().slice(0, 10);
            const entriesForDay = exerciseEntries.filter(e => e.date === dayStr);
            const totalDuration = entriesForDay.reduce((sum, e) => sum + e.duration, 0);
            return {
                name: day.toLocaleDateString('en-US', { weekday: 'short' }),
                duration: totalDuration,
            };
        }).reverse();

        return { weeklyStats: stats, chartData: data };
    }, [exerciseEntries]);


    const handleSubmit = async (data) => {
        if (!data.type || !data.duration || !data.date || !data.time) {
            if (showCustomModal) showCustomModal("Please fill in all required fields.");
            return;
        }
        const durationNum = parseFloat(data.duration);
        if (isNaN(durationNum) || durationNum <= 0) {
            if (showCustomModal) showCustomModal("Duration must be a positive number.");
            return;
        }
        
        const calories = calculateCaloriesBurned(data.type, data.intensity, durationNum, parseFloat(userWeight));

        const entryData = {
            type: data.type,
            duration: durationNum,
            date: data.date,
            time: data.time,
            intensity: data.intensity,
            notes: data.notes,
            caloriesBurned: calories,
            timestamp: new Date(`${data.date}T${data.time}`).toISOString()
        };

        const userExercisePath = `users/${userId}/exerciseEntries`;
        try {
            if (editingEntry) {
                await updateDoc(doc(db, userExercisePath, editingEntry.id), entryData);
                if (showCustomModal) showCustomModal("Exercise entry updated successfully!");
            } else {
                await addDoc(collection(db, userExercisePath), entryData);
                if (showCustomModal) showCustomModal("Exercise entry added successfully!");
            }
            closeModal();
        } catch (error) {
            console.error("Error adding/updating exercise entry:", error);
            if (showCustomModal) showCustomModal("Failed to save exercise entry. Please try again.");
        }
    };

    const handleEdit = (entry) => {
        setEditingEntry(entry);
        setIsModalOpen(true);
    };

    const handleDelete = (id) => {
        if (showCustomModal) {
            showCustomModal("Are you sure you want to delete this exercise entry?", async () => {
                try {
                    await deleteDoc(doc(db, `users/${userId}/exerciseEntries`, id));
                    if (showCustomModal) showCustomModal("Exercise entry deleted successfully!");
                } catch (error) {
                    console.error("Error deleting exercise entry:", error);
                    if (showCustomModal) showCustomModal("Failed to delete exercise entry. Please try again.");
                }
            });
        }
    };

    const openModal = () => {
        setEditingEntry(null);
        setIsModalOpen(true);
    };

    const closeModal = () => setIsModalOpen(false);

    return (
        <>
            <style>{` body { background-color: #f0f4f8; } `}</style>
            <div className="min-h-screen p-4 sm:p-6 lg:p-8 font-sans">
                <div className="max-w-5xl mx-auto">
                    <header className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                        <div className="text-center sm:text-left">
                            <h1 className="text-4xl font-bold text-gray-800 flex items-center justify-center sm:justify-start"><HeartPulse className="mr-3 text-purple-500"/>Exercise Dashboard</h1>
                            <p className="text-gray-500 mt-1">Track workouts, calories, and weekly progress.</p>
                        </div>
                         <div className="flex items-center gap-4">
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input type="number" value={userWeight} onChange={(e) => setUserWeight(e.target.value)} className="pl-10 pr-12 py-2 w-36 bg-white border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-400" placeholder="70"/>
                                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500">kg</span>
                            </div>
                            <button onClick={openModal} className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-5 rounded-lg shadow-md hover:shadow-lg transition flex items-center justify-center">
                                <Plus className="w-5 h-5 mr-2" />
                                <span>Add&nbsp;Exercise</span>
                            </button>
                        </div>
                    </header>

                    {/* Weekly Summary Cards */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
                        <div className="bg-white p-5 rounded-xl shadow-sm border"><h4 className="text-sm text-gray-500">Sessions this Week</h4><p className="text-3xl font-bold text-gray-800 mt-2">{weeklyStats.sessions}</p></div>
                        <div className="bg-white p-5 rounded-xl shadow-sm border"><h4 className="text-sm text-gray-500">Total Time (min)</h4><p className="text-3xl font-bold text-gray-800 mt-2">{weeklyStats.totalMinutes}</p></div>
                        <div className="bg-white p-5 rounded-xl shadow-sm border"><h4 className="text-sm text-gray-500">Calories Burned</h4><p className="text-3xl font-bold text-gray-800 mt-2">{weeklyStats.totalCalories}</p></div>
                    </div>

                    {/* 7-Day Chart */}
                    <div className="bg-white p-5 rounded-xl shadow-sm border mb-8">
                        <h3 className="text-lg font-semibold text-gray-700 mb-4 flex items-center"><BarChart2 className="w-5 h-5 mr-2 text-purple-500"/>Last 7 Days Activity (minutes)</h3>
                        <div className="h-64">
                            <ResponsiveContainer width="100%" height="100%">
                                <BarChart data={chartData} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="name" tick={{ fill: '#6b7280' }} />
                                    <YAxis tick={{ fill: '#6b7280' }} />
                                    <Tooltip contentStyle={{ background: '#fff', border: '1px solid #ddd', borderRadius: '0.5rem' }} />
                                    <Bar dataKey="duration" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {loading && <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-purple-500" /></div>}

                    {!loading && exerciseEntries.length === 0 && (
                        <div className="text-center bg-white/70 p-10 rounded-2xl shadow-md">
                            <p className="text-gray-500">No activities logged yet. Tap 'Add Exercise' to get started!</p>
                        </div>
                    )}

                    {!loading && exerciseEntries.length > 0 && (
                        <div className="space-y-4">
                            {exerciseEntries.map((entry) => (
                                <div key={entry.id} className="bg-white p-5 rounded-2xl shadow-sm border hover:border-purple-300 transition-colors duration-300">
                                    <div className="flex flex-col sm:flex-row sm:justify-between">
                                        <div className="flex-1">
                                            <div className="flex justify-between items-start">
                                                <h3 className="text-xl font-bold text-gray-800">{entry.type}</h3>
                                                <div className="sm:hidden flex space-x-2">
                                                    <button onClick={() => handleEdit(entry)} className="p-2 rounded-full text-blue-600 bg-blue-100 hover:bg-blue-200 transition"><Edit className="w-4 h-4" /></button>
                                                    <button onClick={() => handleDelete(entry.id)} className="p-2 rounded-full text-red-600 bg-red-100 hover:bg-red-200 transition"><Trash2 className="w-4 h-4" /></button>
                                                </div>
                                            </div>
                                            <div className="flex flex-wrap items-center text-sm text-gray-500 mt-2 gap-x-4 gap-y-1">
                                                <span className="flex items-center"><Calendar className="w-4 h-4 mr-1.5 text-gray-400"/>{entry.date}</span>
                                                <span className="flex items-center"><Clock className="w-4 h-4 mr-1.5 text-gray-400"/>{entry.time}</span>
                                                <span className="flex items-center font-semibold text-purple-600"><Timer className="w-4 h-4 mr-1.5"/>{entry.duration} min</span>
                                                <span className="flex items-center font-semibold text-orange-600"><Flame className="w-4 h-4 mr-1.5"/>{entry.caloriesBurned} kcal</span>
                                                <span className="flex items-center"><TrendingUp className="w-4 h-4 mr-1.5 text-gray-400"/>{entry.intensity} Intensity</span>
                                            </div>
                                            {entry.notes && (
                                                <div className="mt-3 pt-3 border-t border-gray-100">
                                                    <p className="text-gray-600 text-sm flex items-start"><BookText className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0 text-gray-400"/> {entry.notes}</p>
                                                </div>
                                            )}
                                        </div>
                                        <div className="hidden sm:flex items-center space-x-2 pl-4">
                                            <button onClick={() => handleEdit(entry)} className="p-2 rounded-full text-blue-600 bg-blue-100 hover:bg-blue-200 transition"><Edit className="w-4 h-4" /></button>
                                            <button onClick={() => handleDelete(entry.id)} className="p-2 rounded-full text-red-600 bg-red-100 hover:bg-red-200 transition"><Trash2 className="w-4 h-4" /></button>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <ExerciseModal 
                    isOpen={isModalOpen} 
                    onClose={closeModal}
                    onSubmit={handleSubmit}
                    initialData={editingEntry}
                    editingId={editingEntry?.id}
                />
            </div>
        </>
    );
};

export default ExerciseTracker;