import React, { useState, useEffect } from 'react';
import { X, Trash2 } from 'lucide-react';

const ProfileModal = ({ onSubmit, onClose, userProfile, onDelete }) => {
    const [name, setName] = useState('');
    const [age, setAge] = useState('');
    const [restrictions, setRestrictions] = useState('');
    const [goal, setGoal] = useState('');

    useEffect(() => {
        if (userProfile) {
            setName(userProfile.name || '');
            setAge(userProfile.age || '');
            setRestrictions(userProfile.restrictions || '');
            setGoal(userProfile.goal || '');
        }
    }, [userProfile]);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({ name, age, restrictions, goal });
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-50 p-4 animate-fade-in">
            <div className="bg-gray-800 border border-purple-600 rounded-xl shadow-2xl w-full max-w-md relative overflow-hidden">
                {/* Header */}
                <div className="p-4 border-b border-purple-700/50 flex justify-between items-center bg-gray-900/50">
                    <h2 className="text-xl font-bold text-white">Your Health Profile</h2>
                    <button
                        onClick={onClose}
                        className="text-gray-400 hover:text-white transition-colors p-1 rounded-full hover:bg-gray-700"
                    >
                        <X className="w-5 h-5" />
                    </button>
                </div>

                {/* Body */}
                <form onSubmit={handleSubmit} className="p-3 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-purple-300 mb-1">Name</label>
                        <input
                            type="text"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
                            placeholder="Your name"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-purple-300 mb-1">Age</label>
                        <input
                            type="number"
                            value={age}
                            onChange={(e) => setAge(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all"
                            placeholder="Your age"
                            required
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-purple-300 mb-1">Dietary Restrictions</label>
                        <textarea
                            value={restrictions}
                            onChange={(e) => setRestrictions(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all resize-none h-20"
                            placeholder="e.g., Vegan, Gluten-free, Nut allergy..."
                        />
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-purple-300 mb-1">Health Goal</label>
                        <textarea
                            value={goal}
                            onChange={(e) => setGoal(e.target.value)}
                            className="w-full bg-gray-700 border border-gray-600 rounded-lg px-4 py-2 text-white focus:ring-2 focus:ring-purple-500 focus:border-transparent outline-none transition-all resize-none h-20"
                            placeholder="e.g., Weight loss, Muscle gain, Better digestion..."
                        />
                    </div>

                    {/* Actions */}
                    <div className="pt-4 flex items-center justify-between gap-3">
                         {onDelete && (
                            <button
                                type="button"
                                onClick={onDelete}
                                className="flex items-center justify-center px-4 py-2 bg-red-900/50 text-red-400 rounded-lg hover:bg-red-800/50 border border-red-800 transition-all text-sm font-medium"
                                title="Delete Profile Data"
                            >
                                <Trash2 className="w-4 h-4 mr-1.5" />
                                Delete
                            </button>
                        )}
                        
                        <div className="flex gap-3 ml-auto">
                             <button
                                type="button"
                                onClick={onClose}
                                className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-500 transition-colors text-sm font-medium"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                className="px-6 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-lg hover:from-purple-700 hover:to-indigo-700 transition-all transform hover:scale-105 shadow-lg text-sm font-medium"
                            >
                                Save Profile
                            </button>
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ProfileModal;