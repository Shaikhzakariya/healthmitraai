import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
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

export default ExerciseModal;
