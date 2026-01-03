// src/pages/MedicationTracker/MedicationModal.js
import React, { useState, useContext, useEffect } from 'react';
import { collection, addDoc, updateDoc, doc } from 'firebase/firestore';
import AppContext from '../../../contexts/AppContext';
import { X, Clock, Plus, Calendar, Edit3 } from 'lucide-react';

const MedicationModal = ({ isOpen, onClose, showCustomModal, editMed = null }) => {
  const { db, userId } = useContext(AppContext);
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [times, setTimes] = useState(['08:00']);
  const [refillDate, setRefillDate] = useState('');

  useEffect(() => {
    if (editMed) {
      setName(editMed.name);
      setDosage(editMed.dosage);
      setTimes(editMed.times);
      setRefillDate(editMed.refillDate || '');
    } else {
      setName(''); setDosage(''); setTimes(['08:00']); setRefillDate('');
    }
  }, [editMed]);

  if (!isOpen) return null;

  const addTime = () => setTimes([...times, '20:00']);
  const removeTime = (i) => setTimes(times.filter((_, idx) => idx !== i));
  const handleTimeChange = (i, v) => {
    const newTimes = [...times]; newTimes[i] = v; setTimes(newTimes);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name || !dosage || times.length === 0) {
      showCustomModal("Fill all fields and add at least one time.");
      return;
    }

    const data = { name, dosage, times, refillDate: refillDate || null };

    try {
      if (editMed) {
        await updateDoc(doc(db, `users/${userId}/medications`, editMed.id), data);
        showCustomModal("Medication updated!");
      } else {
        await addDoc(collection(db, `users/${userId}/medications`), data);
        showCustomModal("Medication added!");
      }
      onClose();
    } catch (err) {
      showCustomModal("Operation failed.");
      console.error(err);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center p-5 border-b dark:border-gray-700">
          <h3 className="text-xl font-bold text-gray-800 dark:text-white">
            {editMed ? <><Edit3 className="inline w-5 h-5 mr-2" /> Edit Medication</> : "Add Medication"}
          </h3>
          <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-5">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Name</label>
            <input
              type="text" value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g., Metformin" required
              className="mt-1 w-full p-3 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Dosage</label>
            <input
              type="text" value={dosage} onChange={e => setDosage(e.target.value)}
              placeholder="e.g., 1 tablet, 500mg" required
              className="mt-1 w-full p-3 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Intake Times</label>
            <div className="space-y-2">
              {times.map((t, i) => (
                <div key={i} className="flex gap-2">
                  <Clock className="w-5 h-5 text-blue-600 mt-3" />
                  <input
                    type="time" value={t} onChange={e => handleTimeChange(i, e.target.value)}
                    className="flex-1 p-2 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
                  />
                  {times.length > 1 && (
                    <button type="button" onClick={() => removeTime(i)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button type="button" onClick={addTime}
              className="mt-2 text-sm text-blue-600 flex items-center gap-1 hover:underline">
              <Plus className="w-4 h-4" /> Add Time
            </button>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">Refill Reminder (Optional)</label>
            <div className="flex gap-2 items-center">
              <Calendar className="w-5 h-5 text-purple-600" />
              <input
                type="date" value={refillDate} onChange={e => setRefillDate(e.target.value)}
                className="flex-1 p-3 border rounded-lg dark:bg-gray-700 dark:border-gray-600 dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <button type="button" onClick={onClose}
              className="px-5 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700">
              Cancel
            </button>
            <button type="submit"
              className="px-6 py-2 bg-gradient-to-r from-green-600 to-teal-600 text-white font-bold rounded-lg hover:from-green-700 hover:to-teal-700">
              {editMed ? "Update" : "Save"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default MedicationModal;