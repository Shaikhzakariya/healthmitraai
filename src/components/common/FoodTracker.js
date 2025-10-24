import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc, increment } from 'firebase/firestore';
import { Loader2, Candy, Plus, Edit, Trash2, X, Utensils, Zap, BarChart, BookText, Calendar, Clock, Flame, BrainCircuit, Pizza, Wheat, Drumstick } from 'lucide-react';
import { ResponsiveContainer, BarChart as RechartsBarChart, Bar, XAxis, YAxis, Tooltip, PieChart, Pie, Cell, Legend } from 'recharts';

import AppContext from "../../contexts/AppContext";
import FoodModal from './FoodModal'; // Assuming it's in the same folder
// --- Modal Component (Optimized for Mobile) ---
// const FoodModal = ({ isOpen, onClose, onSubmit, initialData, editingId }) => {
//     const [name, setName] = useState('');
//     const [carbohydrates, setCarbohydrates] = useState('');
//     const [calories, setCalories] = useState('');
//     const [sugars, setSugars] = useState('');
//     const [protein, setProtein] = useState('');
//     const [fat, setFat] = useState('');
//     const [mealType, setMealType] = useState('Snack');
//     const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
//     const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
//     const [notes, setNotes] = useState('');

//     useEffect(() => {
//         if (isOpen) {
//             if (initialData) {
//                 setName(initialData.name || '');
//                 setCarbohydrates(initialData.carbohydrates || '');
//                 setCalories(initialData.calories || '');
//                 setSugars(initialData.sugars || '');
//                 setProtein(initialData.protein || '');
//                 setFat(initialData.fat || '');
//                 setMealType(initialData.mealType || 'Snack');
//                 setDate(initialData.date || new Date().toISOString().slice(0, 10));
//                 setTime(initialData.time || new Date().toTimeString().slice(0, 5));
//                 setNotes(initialData.notes || '');
//             } else {
//                 setName(''); setCarbohydrates(''); setCalories(''); setSugars(''); setProtein(''); setFat('');
//                 setMealType('Snack');
//                 setDate(new Date().toISOString().slice(0, 10));
//                 setTime(new Date().toTimeString().slice(0, 5));
//                 setNotes('');
//             }
//         }
//     }, [initialData, isOpen]);

//     if (!isOpen) return null;

//     const handleSubmit = (e) => {
//         e.preventDefault();
//         onSubmit({ name, carbohydrates, calories, sugars, protein, fat, mealType, date, time, notes });
//     };

//     return (
//         <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 z-50">
//             <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg m-2 flex flex-col max-h-[90vh]">
//                 {/* Header */}
//                 <div className="flex-shrink-0 flex justify-between items-center p-4 sm:p-6 border-b border-gray-200">
//                     <h3 className="text-xl sm:text-2xl font-bold text-gray-800">
//                         {editingId ? 'Edit Food Entry' : 'Add Food Entry'}
//                     </h3>
//                     <button
//                         onClick={onClose}
//                         className="p-2 rounded-full text-gray-500 hover:bg-gray-100"
//                     >
//                         <X />
//                     </button>
//                 </div>

//                 {/* Form Wrapper */}
//                 <form onSubmit={handleSubmit} className="flex-grow flex flex-col overflow-hidden">
//                     {/* Scrollable Form Fields */}
//                     <div className="flex-grow overflow-y-auto p-4 sm:p-6 space-y-4">
//                         {/* Name & Meal Type */}
//                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Food/Meal Name</label>
//                                 <input
//                                     type="text"
//                                     value={name}
//                                     onChange={(e) => setName(e.target.value)}
//                                     placeholder="e.g., Apple, Salad"
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                     required
//                                 />
//                             </div>
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Meal Type</label>
//                                 <select
//                                     value={mealType}
//                                     onChange={(e) => setMealType(e.target.value)}
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                 >
//                                     <option>Breakfast</option>
//                                     <option>Lunch</option>
//                                     <option>Dinner</option>
//                                     <option>Snack</option>
//                                 </select>
//                             </div>
//                         </div>

//                         {/* Macros */}
//                         <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Calories (kcal)</label>
//                                 <input
//                                     type="number"
//                                     value={calories}
//                                     onChange={(e) => setCalories(e.target.value)}
//                                     placeholder="150"
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                     required
//                                 />
//                             </div>
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Carbs (g)</label>
//                                 <input
//                                     type="number"
//                                     value={carbohydrates}
//                                     onChange={(e) => setCarbohydrates(e.target.value)}
//                                     placeholder="30"
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                     required
//                                 />
//                             </div>
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Protein (g)</label>
//                                 <input
//                                     type="number"
//                                     value={protein}
//                                     onChange={(e) => setProtein(e.target.value)}
//                                     placeholder="10"
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                 />
//                             </div>
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Fat (g)</label>
//                                 <input
//                                     type="number"
//                                     value={fat}
//                                     onChange={(e) => setFat(e.target.value)}
//                                     placeholder="8"
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                 />
//                             </div>
//                         </div>

//                         {/* Sugars */}
//                         <div>
//                             <label className="block text-sm font-medium text-gray-600 mb-1">Sugars (g)</label>
//                             <input
//                                 type="number"
//                                 value={sugars}
//                                 onChange={(e) => setSugars(e.target.value)}
//                                 placeholder="15"
//                                 className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                             />
//                         </div>

//                         {/* Date & Time */}
//                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Date</label>
//                                 <input
//                                     type="date"
//                                     value={date}
//                                     onChange={(e) => setDate(e.target.value)}
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                     required
//                                 />
//                             </div>
//                             <div>
//                                 <label className="block text-sm font-medium text-gray-600 mb-1">Time</label>
//                                 <input
//                                     type="time"
//                                     value={time}
//                                     onChange={(e) => setTime(e.target.value)}
//                                     className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                                     required
//                                 />
//                             </div>
//                         </div>

//                         {/* Notes */}
//                         <div>
//                             <label className="block text-sm font-medium text-gray-600 mb-1">Notes</label>
//                             <textarea
//                                 value={notes}
//                                 onChange={(e) => setNotes(e.target.value)}
//                                 rows="3"
//                                 placeholder="e.g., Post-workout snack..."
//                                 className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
//                             ></textarea>
//                         </div>
//                     </div>

//                     {/* Footer with Submit Button */}
//                     <div className="flex-shrink-0 p-4 sm:p-6 border-t border-gray-200 bg-gray-50/50">
//                         <button
//                             type="submit"
//                             className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-lg shadow-md hover:shadow-lg transition flex items-center justify-center text-lg"
//                         >
//                             {editingId ? 'Update Entry' : 'Save Entry'}
//                         </button>
//                     </div>
//                 </form>
//             </div>
//         </div>
//     );
// };

// --- Main Food Tracker Component ---
const FoodTracker = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);

    const [foodEntries, setFoodEntries] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingEntry, setEditingEntry] = useState(null);
    const [aiQuery, setAiQuery] = useState('');
    const [isAiLoading, setIsAiLoading] = useState(false);
    const [activeChart, setActiveChart] = useState('Calories'); // State for active chart tab

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false); return;
        }

        setLoading(true);
        const userFoodPath = `users/${userId}/foodEntries`;
        const q = query(collection(db, userFoodPath), orderBy('timestamp', 'desc'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            setFoodEntries(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setLoading(false);
        }, (error) => {
            console.error("Error fetching food entries:", error);
            if (showCustomModal) showCustomModal("Could not fetch food data.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated, showCustomModal]);

    // --- AI Quick Add ---
    const handleAiSubmit = async () => {
        if (!aiQuery.trim()) {
            showCustomModal("Please enter a food description."); return;
        }
        setIsAiLoading(true);

        const prompt = `Analyze the following meal description: "${aiQuery}". Provide your best estimate for its nutritional content for a single serving. Combine all items into one total. If no quantity is specified, assume a standard portion size. Respond ONLY with a JSON object.`;

        const payload = {
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: {
                responseMimeType: "application/json",
                responseSchema: {
                    type: "OBJECT",
                    properties: {
                        "name": { "type": "STRING" }, "calories": { "type": "NUMBER" }, "carbohydrates": { "type": "NUMBER" },
                        "sugars": { "type": "NUMBER" }, "protein": { "type": "NUMBER" }, "fat": { "type": "NUMBER" },
                        "notes": { "type": "STRING" }
                    },
                    required: ["name", "calories", "carbohydrates"]
                }
            }
        };

        try {
            const response = await fetch("/.netlify/functions/generateContent", { // Replace with your actual API endpoint
                method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload)
            });
            if (!response.ok) {
                const errorBody = await response.json().catch(() => ({}));
                throw new Error(`API error: ${response.status} - ${JSON.stringify(errorBody)}`);
            }

            const result = await response.json();
            const jsonString = result.candidates?.[0]?.content?.parts?.[0]?.text;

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

            if (!jsonString) throw new Error("Empty response from AI.");

            const parsedData = JSON.parse(jsonString);
            setEditingEntry(parsedData);
            setIsModalOpen(true);
            setAiQuery(''); 
        } catch (err) {
            console.error("AI Quick Add Error:", err);
            showCustomModal(`AI analysis failed: ${err.message}. Please try manual entry.`);
        } finally {
            setIsAiLoading(false);
        }
    };

    const handleSubmit = async (data) => {
        if (!data.name || data.carbohydrates === '' || data.calories === '') {
            if (showCustomModal) showCustomModal("Please fill in at least the name, carbs, and calories."); return;
        }

        const entryData = {
            name: data.name,
            mealType: data.mealType,
            carbohydrates: parseFloat(data.carbohydrates) || 0,
            calories: parseFloat(data.calories) || 0,
            sugars: parseFloat(data.sugars) || 0,
            protein: parseFloat(data.protein) || 0,
            fat: parseFloat(data.fat) || 0,
            date: data.date, time: data.time, notes: data.notes,
            timestamp: new Date(`${data.date}T${data.time}`).toISOString()
        };

        const userFoodPath = `users/${userId}/foodEntries`;
        try {
            if (editingEntry?.id) {
                await updateDoc(doc(db, userFoodPath, editingEntry.id), entryData);
                if (showCustomModal) showCustomModal("Food entry updated!");
            } else {
                await addDoc(collection(db, userFoodPath), entryData);
                if (showCustomModal) showCustomModal("Food entry added!");
            }
            closeModal();
        } catch (error) {
            console.error("Error saving food entry:", error);
            if (showCustomModal) showCustomModal("Failed to save food entry.");
        }
    };

    const handleEdit = (entry) => {
        setEditingEntry(entry); setIsModalOpen(true);
    };

    const handleDelete = (id) => {
        showCustomModal("Are you sure you want to delete this food entry?", async () => {
            try {
                await deleteDoc(doc(db, `users/${userId}/foodEntries`, id));
                showCustomModal("Food entry deleted!");
            } catch (error) {
                console.error("Error deleting food entry:", error);
                showCustomModal("Failed to delete food entry.");
            }
        });
    };

    const openModal = () => {
        setEditingEntry(null); setIsModalOpen(true);
    };

    const closeModal = () => {
        setEditingEntry(null); setIsModalOpen(false);
    };

    // --- Data Processing for Charts and Groups ---
    const processedData = useMemo(() => {
        const today = new Date().toISOString().slice(0, 10);
        const todayEntries = foodEntries.filter(e => e.date === today);
        const todayTotals = todayEntries.reduce((acc, curr) => {
            acc.calories += curr.calories || 0;
            acc.carbs += curr.carbohydrates || 0;
            acc.protein += curr.protein || 0;
            acc.fat += curr.fat || 0;
            acc.sugars += curr.sugars || 0;
            return acc;
        }, { calories: 0, carbs: 0, protein: 0, fat: 0, sugars: 0 });

        const macroData = [
            { name: 'Carbs', value: todayTotals.carbs },
            { name: 'Protein', value: todayTotals.protein },
            { name: 'Fat', value: todayTotals.fat }
        ].filter(d => d.value > 0);

        const sevenDays = Array.from({ length: 7 }, (_, i) => {
            const d = new Date(); d.setDate(d.getDate() - i); return d.toISOString().slice(0, 10);
        }).reverse();

        const weeklyCaloriesData = sevenDays.map(day => ({
            name: new Date(day).toLocaleDateString('en-US', { weekday: 'short' }),
            value: foodEntries.filter(e => e.date === day).reduce((sum, e) => sum + (e.calories || 0), 0),
        }));

        const weeklyCarbsData = sevenDays.map(day => ({
            name: new Date(day).toLocaleDateString('en-US', { weekday: 'short' }),
            value: foodEntries.filter(e => e.date === day).reduce((sum, e) => sum + (e.carbohydrates || 0), 0),
        }));

        const groupedEntries = foodEntries.reduce((acc, entry) => {
            (acc[entry.date] = acc[entry.date] || []).push(entry);
            return acc;
        }, {});

        return { todayTotals, macroData, weeklyCaloriesData, weeklyCarbsData, groupedEntries };
    }, [foodEntries]);

    const MACRO_COLORS = ['#3b82f6', '#10b981', '#f59e0b'];

    return (
        <>
            <style>{` body { background-color: #f9fafb; } `}</style>
            <div className="min-h-screen p-4 sm:p-6 lg:p-8 font-sans">
                <div className="max-w-6xl mx-auto">
                    {/* --- Header --- */}
                    <header className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                        <div className="text-center sm:text-left">
                            <h1 className="text-3xl lg:text-4xl font-bold text-gray-800 flex items-center justify-center sm:justify-start"><Utensils className="mr-3 text-orange-500" />Food Dashboard</h1>
                            <p className="text-gray-500 mt-1">Log meals, track nutrients, and view your daily progress.</p>
                        </div>
                        <div className="flex flex-col sm:flex-row items-center gap-2 w-full sm:w-auto">
                            <div className="relative w-full sm:w-64">
                                <BrainCircuit className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                                <input type="text" value={aiQuery} onChange={e => setAiQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && handleAiSubmit()} placeholder="AI Quick Add: '2 eggs and toast'" className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-orange-400" />
                            </div>
                            <div className="flex w-full gap-2">
                                <button onClick={handleAiSubmit} disabled={isAiLoading} className="w-full sm:w-auto flex-1 bg-gray-700 hover:bg-gray-800 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2">
                                    {isAiLoading ? <Loader2 className="animate-spin w-5 h-5" /> : <Zap className="w-5 h-5" />} AI Log
                                </button>
                                <button onClick={openModal} className="w-full sm:w-auto flex-1 bg-orange-500 hover:bg-orange-600 text-white font-bold py-2 px-4 rounded-lg flex items-center justify-center gap-2">
                                    <Plus className="w-5 h-5" /> Manual
                                </button>
                            </div>
                        </div>
                    </header>

                    {/* --- Today's Dashboard & Weekly Chart --- */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
                        <div className="lg:col-span-2 bg-white p-6 rounded-xl shadow-sm border">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-lg font-semibold text-gray-700 flex items-center"><BarChart className="w-5 h-5 mr-2 text-orange-500" />Weekly Trends</h3>
                                <div className="flex gap-1 bg-gray-100 p-1 rounded-lg">
                                    <button onClick={() => setActiveChart('Calories')} className={`px-3 py-1 text-sm font-medium rounded-md ${activeChart === 'Calories' ? 'bg-white shadow-sm text-orange-600' : 'text-gray-500'}`}>Calories</button>
                                    <button onClick={() => setActiveChart('Carbs')} className={`px-3 py-1 text-sm font-medium rounded-md ${activeChart === 'Carbs' ? 'bg-white shadow-sm text-blue-600' : 'text-gray-500'}`}>Carbs</button>
                                </div>
                            </div>
                            <div className="h-64">
                                <ResponsiveContainer width="100%" height="100%">
                                    <RechartsBarChart data={activeChart === 'Calories' ? processedData.weeklyCaloriesData : processedData.weeklyCarbsData}>
                                        <XAxis dataKey="name" tick={{ fill: '#6b7280' }} fontSize={12} />
                                        <YAxis tick={{ fill: '#6b7280' }} fontSize={12} />
                                        <Tooltip contentStyle={{ background: '#fff', border: '1px solid #ddd', borderRadius: '0.5rem' }} />
                                        <Bar dataKey="value" fill={activeChart === 'Calories' ? '#ff7f50' : '#3b82f6'} radius={[4, 4, 0, 0]} />
                                    </RechartsBarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                        <div className="bg-white p-6 rounded-xl shadow-sm border">
                            <h3 className="text-lg font-semibold text-gray-700 mb-4">Today's Macros</h3>
                            <div className="h-40">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie data={processedData.macroData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={40} outerRadius={60} fill="#8884d8" paddingAngle={5}>
                                            {processedData.macroData.map((entry, index) => <Cell key={`cell-${index}`} fill={MACRO_COLORS[index % MACRO_COLORS.length]} />)}
                                        </Pie>
                                        <Tooltip />
                                        <Legend iconSize={10} wrapperStyle={{ fontSize: "12px" }} />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="text-center mt-4">
                                <span className="text-3xl font-bold text-gray-800">{Math.round(processedData.todayTotals.calories)}</span>
                                <span className="text-gray-500"> kcal</span>
                            </div>
                        </div>
                    </div>

                    {/* --- Food Entries Log --- */}
                    {loading && <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-orange-500" /></div>}

                    {!loading && foodEntries.length === 0 && (
                        <div className="text-center bg-white/70 p-10 rounded-2xl shadow-md">
                            <p className="text-gray-500">No food entries yet. Use the buttons above to log your first meal!</p>
                        </div>
                    )}

                    {!loading && Object.keys(processedData.groupedEntries).length > 0 && Object.keys(processedData.groupedEntries).sort((a, b) => b.localeCompare(a)).map(date => {
                        const dayEntries = processedData.groupedEntries[date];
                        const dayTotals = dayEntries.reduce((acc, curr) => {
                            acc.calories += curr.calories || 0; acc.carbs += curr.carbohydrates || 0; return acc;
                        }, { calories: 0, carbs: 0 });

                        return (
                            <div key={date} className="mb-8">
                                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-4 pb-2 border-b">
                                    <h2 className="text-xl sm:text-2xl font-bold text-gray-700">{new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</h2>
                                    <div className="text-left sm:text-right mt-2 sm:mt-0">
                                        <p className="font-semibold text-gray-600">{Math.round(dayTotals.calories)} kcal</p>
                                        <p className="text-sm text-gray-500">{Math.round(dayTotals.carbs)}g carbs</p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                    {dayEntries.map((entry) => (
                                        <div key={entry.id} className="bg-white p-5 rounded-xl shadow-sm border flex flex-col justify-between">
                                            <div>
                                                <div className="flex justify-between items-start">
                                                    <div>
                                                        <h3 className="text-lg font-bold text-gray-800 break-words pr-2">{entry.name}</h3>
                                                        <p className="text-xs text-white font-semibold bg-orange-400 px-2 py-0.5 rounded-full inline-block mt-1">{entry.mealType}</p>
                                                    </div>
                                                    <div className="flex space-x-1 flex-shrink-0">
                                                        <button onClick={() => handleEdit(entry)} className="p-2 rounded-full text-blue-600 hover:bg-blue-100 transition"><Edit className="w-4 h-4" /></button>
                                                        <button onClick={() => handleDelete(entry.id)} className="p-2 rounded-full text-red-600 hover:bg-red-100 transition"><Trash2 className="w-4 h-4" /></button>
                                                    </div>
                                                </div>
                                                <div className="flex items-center text-xs text-gray-500 mt-2">
                                                    <Clock className="w-3 h-3 mr-1" />{entry.time}
                                                </div>
                                                <div className="mt-4 space-y-2 text-sm border-t pt-3">
                                                    <p className="flex justify-between items-center text-gray-700"><span><Flame className="inline w-4 h-4 mr-1 text-red-500" />Calories</span> <span className="font-semibold">{entry.calories || 0} kcal</span></p>
                                                    <p className="flex justify-between items-center text-gray-700"><span><Wheat className="inline w-4 h-4 mr-1 text-yellow-600" />Carbs</span> <span className="font-semibold">{entry.carbohydrates} g</span></p>
                                                    <p className="flex justify-between items-center text-gray-700"><span><Candy className="inline w-4 h-4 mr-1 text-violet-500" />Sugar</span> <span className="font-semibold">{entry.sugars || 0} g</span></p>
                                                    <p className="flex justify-between items-center text-gray-700"><span><Drumstick className="inline w-4 h-4 mr-1 text-pink-500" />Protein</span> <span className="font-semibold">{entry.protein || 0} g</span></p>
                                                    <p className="flex justify-between items-center text-gray-700"><span><Pizza className="inline w-4 h-4 mr-1 text-green-500" />Fat</span> <span className="font-semibold">{entry.fat || 0} g</span></p>
                                                </div>
                                            </div>
                                            {entry.notes && (
                                                <div className="mt-3 pt-3 border-t">
                                                    <p className="text-gray-600 text-xs flex items-start"><BookText className="w-3 h-3 mr-2 mt-0.5 flex-shrink-0" /> {entry.notes}</p>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )
                    })}
                </div>

                <FoodModal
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

export default FoodTracker;