// src/pages/MedicationTracker/MedicationModal.js
import React, { useState, useContext } from 'react';
import { collection, addDoc } from 'firebase/firestore';
import AppContext from '../../../contexts/AppContext';
import { X, Clock, Plus } from 'lucide-react';

const MedicationModal = ({ isOpen, onClose, showCustomModal }) => {
    const { db, userId } = useContext(AppContext);
    const [name, setName] = useState('');
    const [dosage, setDosage] = useState('');
    const [times, setTimes] = useState(['08:00']);

    if (!isOpen) return null;

    const addTime = () => setTimes([...times, '20:00']);
    const removeTime = (index) => setTimes(times.filter((_, i) => i !== index));
    const handleTimeChange = (index, value) => {
        const newTimes = [...times];
        newTimes[index] = value;
        setTimes(newTimes);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!name || !dosage || times.length === 0) {
            showCustomModal("Please fill all fields and add at least one time.");
            return;
        }
        try {
            await addDoc(collection(db, `users/${userId}/medications`), { name, dosage, times });
            showCustomModal("Medication saved!");
            onClose();
        } catch (err) {
            showCustomModal("Failed to save medication.");
            console.error(err);
        }
    };
    
    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-lg shadow-xl w-full max-w-md">
                <div className="flex justify-between items-center p-4 border-b">
                    <h3 className="text-lg font-bold">Add New Medication</h3>
                    <button onClick={onClose} className="p-1 rounded-full hover:bg-gray-100"><X /></button>
                </div>
                <form onSubmit={handleSubmit} className="p-4 space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Medication Name</label>
                        <input type="text" value={name} onChange={e => setName(e.target.value)} placeholder="e.g., Metformin" className="mt-1 w-full p-2 border rounded-md" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700">Dosage</label>
                        <input type="text" value={dosage} onChange={e => setDosage(e.target.value)} placeholder="e.g., 500mg" className="mt-1 w-full p-2 border rounded-md" required />
                    </div>
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">Intake Times</label>
                        <div className="space-y-2">
                            {times.map((time, index) => (
                                <div key={index} className="flex items-center gap-2">
                                    <Clock className="w-5 h-5 text-gray-500" />
                                    <input type="time" value={time} onChange={e => handleTimeChange(index, e.target.value)} className="w-full p-2 border rounded-md" />
                                    <button type="button" onClick={() => removeTime(index)} className="p-2 text-red-500 hover:bg-red-100 rounded-full"><X className="w-4 h-4"/></button>
                                </div>
                            ))}
                        </div>
                        <button type="button" onClick={addTime} className="mt-2 text-sm text-blue-600 flex items-center gap-1"><Plus className="w-4 h-4"/>Add another time</button>
                    </div>
                    <div className="pt-2 flex justify-end">
                        <button type="submit" className="bg-green-600 text-white font-bold py-2 px-6 rounded-lg">Save</button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default MedicationModal;