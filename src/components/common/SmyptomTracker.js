// src/components/common/SymptomTracker.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, orderBy, onSnapshot, addDoc, updateDoc, doc, deleteDoc } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Plus, Edit, Trash2, X, ShieldAlert, Thermometer, Smile, Meh, Frown, Calendar, Clock, Search, BookText, Wind, Brain, Info } from 'lucide-react';

// --- Predefined Symptom Suggestions ---
const symptomSuggestions = [
    { name: 'Headache', icon: <Brain /> },
    { name: 'Fatigue', icon: <Wind /> },
    { name: 'Bloating', icon: <Wind /> },
    { name: 'Nausea', icon: <Frown /> },
    { name: 'Dizziness', icon: <Loader2 /> },
    { name: 'Stomach Pain', icon: <Frown /> },
    { name: 'Irritability', icon: <Meh /> },
    { name: 'Cravings', icon: <Smile /> },
    { name: 'Skin Issue', icon: <ShieldAlert /> },
    { name: 'Joint Pain', icon: <Thermometer /> },
];

const severityLevels = [
    { name: 'Mild', icon: <Smile className="text-green-500" />, color: 'text-green-600', bg: 'bg-green-100' },
    { name: 'Moderate', icon: <Meh className="text-yellow-500" />, color: 'text-yellow-600', bg: 'bg-yellow-100' },
    { name: 'Severe', icon: <Frown className="text-red-500" />, color: 'text-red-600', bg: 'bg-red-100' },
];

// --- Symptom Modal (defined in the same file) ---
const SymptomModal = ({ isOpen, onClose, onSubmit, initialData, showCustomModal }) => {
    const [name, setName] = useState('');
    const [severity, setSeverity] = useState('Mild');
    const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
    const [time, setTime] = useState(new Date().toTimeString().slice(0, 5));
    const [notes, setNotes] = useState('');
    const [customName, setCustomName] = useState('');
    const [isCustom, setIsCustom] = useState(false);

    useEffect(() => {
        if (initialData) {
            const isPredefined = symptomSuggestions.some(s => s.name === initialData.name);
            setName(initialData.name);
            setSeverity(initialData.severity);
            setDate(initialData.date);
            setTime(initialData.time);
            setNotes(initialData.notes || '');
            setIsCustom(!isPredefined);
            if (!isPredefined) {
                setCustomName(initialData.name);
            }
        } else {
            resetForm();
        }
    }, [initialData, isOpen]);

    const resetForm = () => {
        setName(symptomSuggestions[0].name);
        setSeverity('Mild');
        setDate(new Date().toISOString().slice(0, 10));
        setTime(new Date().toTimeString().slice(0, 5));
        setNotes('');
        setCustomName('');
        setIsCustom(false);
    };

    const handleNameChange = (newName) => {
        if (newName === 'Other') {
            setIsCustom(true);
            setName('Other');
        } else {
            setIsCustom(false);
            setName(newName);
            setCustomName('');
        }
    };

    const handleSubmit = async (e) => { // Make this async
        e.preventDefault();
        const finalName = isCustom ? customName : name;
        if (!finalName) {
            if (showCustomModal) {
                showCustomModal("Please enter a symptom name.");
            } else {
                alert("Please enter a symptom name.");
            }
            return;
        }
        
        // Await the parent's submit logic.
        // It will be responsible for closing the modal on success.
        await onSubmit({ 
            name: finalName,
            severity,
            date,
            time,
            notes
        });
        // onClose(); // REMOVED. Parent will handle closing on success.
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg p-6 relative animate-fade-in">
                <button onClick={onClose} className="absolute top-4 right-4 p-2 text-gray-500 hover:bg-gray-100 rounded-full">
                    <X className="w-5 h-5" />
                </button>
                <h2 className="text-2xl font-bold text-gray-800 mb-6">{initialData ? 'Edit Symptom' : 'Add Symptom'}</h2>
                
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Symptom</label>
                        <select
                            value={name}
                            onChange={(e) => handleNameChange(e.target.value)}
                            className="w-full p-2 border border-gray-300 rounded-lg"
                        >
                            {symptomSuggestions.map(s => (
                                <option key={s.name} value={s.name}>{s.name}</option>
                            ))}
                            <option value="Other">Other...</option>
                        </select>
                    </div>

                    {isCustom && (
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Symptom Name</label>
                            <input
                                type="text"
                                value={customName}
                                onChange={(e) => setCustomName(e.target.value)}
                                placeholder="e.g., Brain Fog"
                                className="w-full p-2 border border-gray-300 rounded-lg"
                                required
                            />
                        </div>
                    )}

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Severity</label>
                        <div className="flex gap-2">
                            {severityLevels.map(level => (
                                <button
                                    type="button"
                                    key={level.name}
                                    onClick={() => setSeverity(level.name)}
                                    className={`flex-1 p-2 rounded-lg border-2 ${severity === level.name ? `${level.color} ${level.bg} border-current` : 'border-gray-300'}`}
                                >
                                    {level.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
                            <input
                                type="date"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                                max={new Date().toISOString().slice(0, 10)}
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">Time</label>
                            <input
                                type="time"
                                value={time}
                                onChange={(e) => setTime(e.target.value)}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Notes (Optional)</label>
                        <textarea
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            rows="3"
                            placeholder="e.g., 'After eating lunch'"
                            className="w-full p-2 border border-gray-300 rounded-lg"
                        ></textarea>
                    </div>

                    <div className="flex justify-end gap-3 pt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg text-gray-700 hover:bg-gray-50">
                            Cancel
                        </button>
                        <button type="submit" className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700">
                            {initialData ? 'Update' : 'Save'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

// --- Main Symptom Tracker Component ---
const SymptomTracker = () => {
    const { db, userId, isAuthenticated, showCustomModal } = useContext(AppContext);

    const [symptoms, setSymptoms] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingSymptom, setEditingSymptom] = useState(null);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false);
            return;
        }

        setLoading(true);
        const path = `users/${userId}/symptomEntries`;
        const q = query(collection(db, path), orderBy('timestamp', 'desc'));

        const unsubscribe = onSnapshot(q, (snapshot) => {
            setSymptoms(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
            setLoading(false);
        }, (error) => {
            console.error("Error fetching symptoms:", error);
            if (showCustomModal) showCustomModal("Could not fetch symptom data.");
            setLoading(false);
        });

        return () => unsubscribe();
    }, [db, userId, isAuthenticated, showCustomModal]);

    const handleSubmit = async (data) => {
        if (!db || !userId) {
            console.error("Database or User ID not available.");
            if (showCustomModal) showCustomModal("Error: Not connected. Please try again.");
            return;
        }

        const entryData = {
            ...data,
            timestamp: new Date(`${data.date}T${data.time}`).toISOString()
        };

        const path = `users/${userId}/symptomEntries`;
        try {
            // --- THIS IS THE FIX ---
            // Check if editingSymptom exists AND has an id.
            // "Quick Add" items will have editingSymptom set, but no id, so they will be ADDED.
            if (editingSymptom && editingSymptom.id) {
                await updateDoc(doc(db, path, editingSymptom.id), entryData);
                if (showCustomModal) showCustomModal("Symptom updated!");
            } else {
                // All new entries (from "Add" or "Quick Add") go here.
                await addDoc(collection(db, path), entryData);
                if (showCustomModal) showCustomModal("Symptom added!");
            }
            closeModal(); // Call this on success
        } catch (error) {
            console.error("Error saving symptom:", error);
            if (showCustomModal) showCustomModal("Failed to save symptom.");
            // We no longer call closeModal() here, so the modal stays open on failure.
        }
    };

    const handleEdit = (entry) => {
        setEditingSymptom(entry);
        setIsModalOpen(true);
    };

    const handleDelete = (id) => {
        if (!showCustomModal) {
            if (window.confirm("Are you sure you want to delete this symptom?")) {
                deleteSymptom(id);
            }
            return;
        }
        
        showCustomModal("Are you sure you want to delete this symptom?", () => deleteSymptom(id));
    };
    
    const deleteSymptom = async (id) => {
        try {
            await deleteDoc(doc(db, `users/${userId}/symptomEntries`, id));
            if (showCustomModal) showCustomModal("Symptom deleted!");
        } catch (error) {
            console.error("Error deleting symptom:", error);
            if (showCustomModal) showCustomModal("Failed to delete symptom.");
        }
    }

    const openModal = () => {
        setEditingSymptom(null);
        setIsModalOpen(true);
    };

    const closeModal = () => {
        setEditingSymptom(null);
        setIsModalOpen(false);
    };

    const filteredSymptoms = useMemo(() => {
        return symptoms.filter(s => 
            s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
            s.notes?.toLowerCase().includes(searchTerm.toLowerCase())
        );
    }, [symptoms, searchTerm]);

    const groupedSymptoms = useMemo(() => {
        return filteredSymptoms.reduce((acc, entry) => {
            const date = entry.date;
            (acc[date] = acc[date] || []).push(entry);
            return acc;
        }, {});
    }, [filteredSymptoms]);

    const getSeverityUI = (severityName) => {
        return severityLevels.find(s => s.name === severityName) || severityLevels[0];
    };

    const getSymptomIcon = (symptomName) => {
        const suggestion = symptomSuggestions.find(s => s.name === symptomName);
        return suggestion ? suggestion.icon : <ShieldAlert />;
    };

    return (
        <>
            <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto">
                {/* Header */}
                <header className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                    <div className="text-center sm:text-left">
                        <h1 className="text-3xl lg:text-4xl font-bold text-gray-800 flex items-center justify-center sm:justify-start">
                            <ShieldAlert className="mr-3 text-blue-600" />
                            Symptom Tracker
                        </h1>
                        <p className="text-gray-500 mt-1">Log how you feel to find patterns.</p>
                    </div>
                    <button
                        onClick={openModal}
                        className="w-full sm:w-auto bg-blue-600 hover:bg-blue-700 text-white font-bold py-2 px-6 rounded-lg flex items-center justify-center gap-2 shadow-md"
                    >
                        <Plus className="w-5 h-5" /> Add Symptom
                    </button>
                </header>

                {/* Explanation Box */}
                <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-start gap-3">
                    <Info className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                        <h3 className="font-semibold text-blue-800">How this works:</h3>
                        <p className="text-sm text-blue-700">
                            Logging your symptoms helps you and your AI Coach find hidden patterns. By connecting how you feel with your food logs, exercise, and glucose levels, you can discover personal triggers and get more accurate insights.
                        </p>
                    </div>
                </div>

                {/* Search */}
                <div className="mb-6 relative">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search symptoms or notes..."
                        value={searchTerm}
                        onChange={e => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-400"
                    />
                </div>

                {/* Quick Add Suggestions */}
                <div className="mb-8">
                    <p className="text-sm font-medium text-gray-600 mb-2">Quick Add:</p>
                    <div className="flex flex-wrap gap-2">
                        {symptomSuggestions.slice(0, 5).map(s => (
                            <button
                                key={s.name}
                                onClick={() => {
                                    setEditingSymptom({
                                        name: s.name,
                                        severity: 'Mild',
                                        date: new Date().toISOString().slice(0, 10),
                                        time: new Date().toTimeString().slice(0, 5),
                                        notes: ''
                                    });
                                    setIsModalOpen(true);
                                }}
                                className="flex items-center gap-2 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-full text-sm"
                            >
                                {React.cloneElement(s.icon, { className: 'w-4 h-4' })}
                                {s.name}
                            </button>
                        ))}
                    </div>
                </div>


                {/* Entries Log */}
                {loading && <div className="flex justify-center p-8"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div>}

                {!loading && symptoms.length === 0 && (
                    <div className="text-center bg-white/70 p-10 rounded-2xl shadow-md border">
                        <ShieldAlert className="w-16 h-16 mx-auto text-gray-400 mb-4" />
                        <p className="text-gray-500">No symptoms logged yet. Use the button above to add how you're feeling.</p>
                    </div>
                )}

                {!loading && Object.keys(groupedSymptoms).length > 0 && (
                    <div className="space-y-8">
                        {Object.keys(groupedSymptoms).sort((a, b) => b.localeCompare(a)).map(date => {
                            const dayEntries = groupedSymptoms[date];
                            return (
                                <div key={date}>
                                    <h2 className="text-xl sm:text-2xl font-bold text-gray-700 mb-4 pb-2 border-b">
                                        {new Date(date + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                                    </h2>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                        {dayEntries.map((entry) => {
                                            const severityUI = getSeverityUI(entry.severity);
                                            const symptomIcon = getSymptomIcon(entry.name);
                                            return (
                                                <div key={entry.id} className="bg-white p-5 rounded-xl shadow-sm border flex flex-col justify-between">
                                                    <div>
                                                        <div className="flex justify-between items-start">
                                                            <div className="flex items-center gap-3">
                                                                <div className={`p-2 rounded-full ${severityUI.bg}`}>
                                                                    {React.cloneElement(symptomIcon, { className: `w-5 h-5 ${severityUI.color}` })}
                                                                </div>
                                                                <div>
                                                                    <h3 className="text-lg font-bold text-gray-800 break-words">{entry.name}</h3>
                                                                    <p className={`text-sm font-semibold ${severityUI.color}`}>{entry.severity}</p>
                                                                </div>
                                                            </div>
                                                            <div className="flex space-x-1 flex-shrink-0">
                                                                <button onClick={() => handleEdit(entry)} className="p-2 rounded-full text-blue-600 hover:bg-blue-100 transition"><Edit className="w-4 h-4" /></button>
                                                                <button onClick={() => handleDelete(entry.id)} className="p-2 rounded-full text-red-600 hover:bg-red-100 transition"><Trash2 className="w-4 h-4" /></button>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center text-xs text-gray-500 mt-2">
                                                            <Clock className="w-3 h-3 mr-1" />{entry.time}
                                                        </div>
                                                    </div>
                                                    {entry.notes && (
                                                        <div className="mt-3 pt-3 border-t">
                                                            <p className="text-gray-600 text-sm flex items-start">
                                                                <BookText className="w-4 h-4 mr-2 mt-0.5 flex-shrink-0" /> 
                                                                {entry.notes}
                                                            </p>
                                                        </div>
                                                    )}
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>

            {/* Modal */}
            <SymptomModal
                isOpen={isModalOpen}
                onClose={closeModal}
                onSubmit={handleSubmit}
                initialData={editingSymptom}
                showCustomModal={showCustomModal}
            />
        </>
    );
};

export default SymptomTracker;

