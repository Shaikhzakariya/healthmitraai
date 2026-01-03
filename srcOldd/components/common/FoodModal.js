// src/pages/FoodTracker/FoodModal.js
import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';

// --- Modal Component (Optimized for Mobile) ---
const FoodModal = ({ isOpen, onClose, onSubmit, initialData, editingId }) => {
    const [name, setName] = useState('');
    const [carbohydrates, setCarbohydrates] = useState('');
    const [calories, setCalories] = useState('');
    const [sugars, setSugars] = useState('');
    const [protein, setProtein] = useState('');
    const [fat, setFat] = useState('');
    const [mealType, setMealType] = useState('Snack');
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (isOpen) {
            if (initialData) {
                setName(initialData.name || '');
                setCarbohydrates(initialData.carbohydrates || '');
                setCalories(initialData.calories || '');
                setSugars(initialData.sugars || '');
                setProtein(initialData.protein || '');
                setFat(initialData.fat || '');
                setMealType(initialData.mealType || 'Snack');
                setDate(initialData.date || new Date().toISOString().slice(0, 10));
                setTime(initialData.time || new Date().toTimeString().slice(0, 5));
                setNotes(initialData.notes || '');
            } else {
                setName(''); setCarbohydrates(''); setCalories(''); setSugars(''); setProtein(''); setFat('');
                setMealType('Snack');
                setDate(new Date().toISOString().slice(0, 10));
                setTime(new Date().toTimeString().slice(0, 5));
                setNotes('');
            }
        }
    }, [initialData, isOpen]);

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({ name, carbohydrates, calories, sugars, protein, fat, mealType, date, time, notes });
    };

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-2 z-50">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg m-2 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="flex-shrink-0 flex justify-between items-center p-4 sm:p-6 border-b border-gray-200">
                    <h3 className="text-xl sm:text-2xl font-bold text-gray-800">
                        {editingId ? 'Edit Food Entry' : 'Add Food Entry'}
                    </h3>
                    <button
                        onClick={onClose}
                        className="p-2 rounded-full text-gray-500 hover:bg-gray-100"
                    >
                        <X />
                    </button>
                </div>

                {/* Form Wrapper */}
                <form onSubmit={handleSubmit} className="flex-grow flex flex-col overflow-hidden">
                    {/* Scrollable Form Fields */}
                    <div className="flex-grow overflow-y-auto p-4 sm:p-6 space-y-4">
                        {/* Name & Meal Type */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Food/Meal Name</label>
                                <input
                                    type="text"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                    placeholder="e.g., Apple, Salad"
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Meal Type</label>
                                <select
                                    value={mealType}
                                    onChange={(e) => setMealType(e.target.value)}
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                >
                                    <option>Breakfast</option>
                                    <option>Lunch</option>
                                    <option>Dinner</option>
                                    <option>Snack</option>
                                </select>
                            </div>
                        </div>

                        {/* Macros */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Calories (kcal)</label>
                                <input
                                    type="number"
                                    value={calories}
                                    onChange={(e) => setCalories(e.target.value)}
                                    placeholder="150"
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Carbs (g)</label>
                                <input
                                    type="number"
                                    value={carbohydrates}
                                    onChange={(e) => setCarbohydrates(e.target.value)}
                                    placeholder="30"
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Protein (g)</label>
                                <input
                                    type="number"
                                    value={protein}
                                    onChange={(e) => setProtein(e.target.value)}
                                    placeholder="10"
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Fat (g)</label>
                                <input
                                    type="number"
                                    value={fat}
                                    onChange={(e) => setFat(e.target.value)}
                                    placeholder="8"
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                />
                            </div>
                        </div>

                        {/* Sugars */}
                        <div>
                            <label className="block text-sm font-medium text-gray-600 mb-1">Sugars (g)</label>
                            <input
                                type="number"
                                value={sugars}
                                onChange={(e) => setSugars(e.target.value)}
                                placeholder="15"
                                className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                            />
                        </div>

                        {/* Date & Time */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Date</label>
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-600 mb-1">Time</label>
                                <input
                                    type="time"
                                    value={time}
                                    onChange={(e) => setTime(e.target.value)}
                                    className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                                    required
                                />
                            </div>
                        </div>

                        {/* Notes */}
                        <div>
                            <label className="block text-sm font-medium text-gray-600 mb-1">Notes</label>
                            <textarea
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                                rows="3"
                                placeholder="e.g., Post-workout snack..."
                                className="w-full p-3 bg-gray-50 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 transition"
                            ></textarea>
                        </div>
                    </div>

                    {/* Footer with Submit Button */}
                    <div className="flex-shrink-0 p-4 sm:p-6 border-t border-gray-200 bg-gray-50/50">
                        <button
                            type="submit"
                            className="w-full bg-orange-500 hover:bg-orange-600 text-white font-bold py-3 px-4 rounded-lg shadow-md hover:shadow-lg transition flex items-center justify-center text-lg"
                        >
                            {editingId ? 'Update Entry' : 'Save Entry'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default FoodModal;