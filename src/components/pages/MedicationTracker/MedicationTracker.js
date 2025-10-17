// src/pages/MedicationTracker/MedicationTracker.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, onSnapshot, addDoc, where } from 'firebase/firestore';
import AppContext from '../../../contexts/AppContext';
import { Loader2, Plus, Pill, Clock, Check, X } from 'lucide-react';
import MedicationModal from './MedicationModal'; // We will create this next

const MedicationTracker = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);
    const [medications, setMedications] = useState([]);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    const todayStr = new Date().toISOString().slice(0, 10);

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false); return;
        }
        
        const medsQuery = query(collection(db, `users/${userId}/medications`));
        const logsQuery = query(collection(db, `users/${userId}/medicationLogs`), where('date', '==', todayStr));

        const unsubMeds = onSnapshot(medsQuery, snap => setMedications(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
        const unsubLogs = onSnapshot(logsQuery, snap => setLogs(snap.docs.map(d => d.data())));
        
        setLoading(false);
        return () => { unsubMeds(); unsubLogs(); };
    }, [db, userId, isAuthenticated, todayStr]);

    const handleLogDose = async (med, time, status) => {
        const logData = {
            medicationId: med.id,
            medicationName: med.name,
            dosage: med.dosage,
            scheduledTime: time,
            status: status, // 'taken' or 'skipped'
            date: todayStr,
            timestamp: new Date().toISOString()
        };
        try {
            await addDoc(collection(db, `users/${userId}/medicationLogs`), logData);
        } catch (err) {
            console.error("Failed to log dose:", err);
            showCustomModal("Could not log your dose. Please try again.");
        }
    };
    
    // This complex memo groups medications for display
    const schedule = useMemo(() => {
        const getGroup = (time) => {
            const hour = parseInt(time.split(':')[0], 10);
            if (hour < 12) return 'Morning';
            if (hour < 17) return 'Afternoon';
            return 'Evening';
        };

        const scheduledItems = medications.flatMap(med =>
            med.times.map(time => ({
                ...med,
                scheduledTime: time,
                group: getGroup(time)
            }))
        );

        // Check against logs to find the status of each item
        const itemsWithStatus = scheduledItems.map(item => {
            const log = logs.find(l => l.medicationId === item.id && l.scheduledTime === item.scheduledTime);
            return { ...item, status: log ? log.status : 'pending' };
        });

        return {
            Morning: itemsWithStatus.filter(i => i.group === 'Morning').sort((a,b) => a.scheduledTime.localeCompare(b.scheduledTime)),
            Afternoon: itemsWithStatus.filter(i => i.group === 'Afternoon').sort((a,b) => a.scheduledTime.localeCompare(b.scheduledTime)),
            Evening: itemsWithStatus.filter(i => i.group === 'Evening').sort((a,b) => a.scheduledTime.localeCompare(b.scheduledTime))
        };
    }, [medications, logs]);

    if (loading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin w-8 h-8 text-green-500" /></div>;

    return (
        <>
            <div className="space-y-6 px-4 py-6 max-w-4xl mx-auto">
                <div className="flex items-center justify-between gap-4">
                    <div>
                        <h1 className="text-xl font-extrabold">Medication Schedule</h1>
                        <p className="text-sm text-gray-500">Your daily medication plan for {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}.</p>
                    </div>
                    <button onClick={() => setIsModalOpen(true)} className="bg-green-600 text-white font-bold py-2 px-4 rounded-lg shadow-md hover:bg-green-700 flex items-center gap-2">
                        <Plus className="w-5 h-5" /> Add Med
                    </button>
                </div>
                
                {Object.entries(schedule).map(([group, items]) => (
                    items.length > 0 && (
                        <div key={group}>
                            <h2 className="font-bold text-lg mb-2">{group}</h2>
                            <div className="space-y-3">
                                {items.map(item => (
                                    <MedicationCard key={`${item.id}-${item.scheduledTime}`} item={item} onLog={handleLogDose} />
                                ))}
                            </div>
                        </div>
                    )
                ))}

                {medications.length === 0 && (
                    <div className="text-center bg-white p-8 rounded-lg">
                        <p className="text-gray-500">No medications scheduled. Click "Add Med" to get started.</p>
                    </div>
                )}
            </div>
            <MedicationModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} showCustomModal={showCustomModal} />
        </>
    );
};

// Card Component for a single medication dose
const MedicationCard = ({ item, onLog }) => {
    const isPending = item.status === 'pending';
    const isTaken = item.status === 'taken';
    return (
        <div className={`bg-white p-4 rounded-lg shadow-sm flex items-center justify-between transition-opacity ${!isPending ? 'opacity-60' : ''}`}>
            <div className="flex items-center gap-4">
                <div className={`p-2 rounded-full ${isTaken ? 'bg-green-100' : 'bg-gray-100'}`}>
                    <Pill className={`w-6 h-6 ${isTaken ? 'text-green-600' : 'text-gray-500'}`} />
                </div>
                <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-sm text-gray-500">{item.dosage}</p>
                </div>
            </div>
            <div className="flex items-center gap-2">
                <div className="text-sm font-semibold text-gray-600 flex items-center gap-1"><Clock className="w-4 h-4" />{item.scheduledTime}</div>
                {isPending ? (
                    <>
                        <button onClick={() => onLog(item, item.scheduledTime, 'skipped')} className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200" title="Skip"><X className="w-5 h-5" /></button>
                        <button onClick={() => onLog(item, item.scheduledTime, 'taken')} className="p-2 bg-green-100 text-green-600 rounded-full hover:bg-green-200" title="Take"><Check className="w-5 h-5" /></button>
                    </>
                ) : (
                    <div className={`px-3 py-1 text-xs font-bold rounded-full ${isTaken ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
                        {item.status.toUpperCase()}
                    </div>
                )}
            </div>
        </div>
    );
};

export default MedicationTracker;