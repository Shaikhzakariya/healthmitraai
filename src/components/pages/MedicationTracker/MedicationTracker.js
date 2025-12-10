// src/pages/MedicationTracker/MedicationTracker.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import {
  collection, query, onSnapshot, addDoc, where,
  deleteDoc, doc, writeBatch, getDocs
} from 'firebase/firestore';
import AppContext from '../../../contexts/AppContext';
import {
  Loader2, Plus, Pill, Clock, Check, X, Edit3,
  Trash2, Search, Download, AlertCircle, Calendar
} from 'lucide-react';
import MedicationModal from './MedicationModal';
import { format, subDays } from 'date-fns';

// === 12-HOUR TIME FORMATTER ===
const formatTime12 = (time24) => {
  const [hours, minutes] = time24.split(':').map(Number);
  const period = hours >= 12 ? 'PM' : 'AM';
  const hours12 = hours % 12 || 12;
  return `${hours12}:${minutes.toString().padStart(2, '0')} ${period}`;
};

const MedicationTracker = ({ showCustomModal }) => {
  const { db, userId, isAuthenticated } = useContext(AppContext);
  const [medications, setMedications] = useState([]);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingMed, setEditingMed] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [showHistory, setShowHistory] = useState(false);

  // Delete modal state
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [medToDelete, setMedToDelete] = useState(null);

  const today = new Date();
  const todayStr = format(today, 'yyyy-MM-dd');
  const last7Days = Array.from({ length: 7 }, (_, i) => format(subDays(today, i), 'yyyy-MM-dd'));

  // === FETCH MEDS & LOGS ===
  useEffect(() => {
    if (!db || !userId || !isAuthenticated) {
      setLoading(false); return;
    }

    const medsQuery = query(collection(db, `users/${userId}/medications`));
    // NOTE: This logsQuery fetches ALL logs, which is why the adherence rate is inconsistent.
    // For local calculation, we will filter this data later.
    const logsQuery = query(collection(db, `users/${userId}/medicationLogs`));

    const unsubMeds = onSnapshot(medsQuery, snap => {
      const meds = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setMedications(meds);
    });

    const unsubLogs = onSnapshot(logsQuery, snap => {
      const allLogs = snap.docs.map(d => d.data());
      setLogs(allLogs);
    });

    setLoading(false);
    return () => { unsubMeds(); unsubLogs(); };
  }, [db, userId, isAuthenticated]);

  // === LOG DOSE ===
  const handleLogDose = async (med, time, status) => {
    const logData = {
      medicationId: med.id,
      medicationName: med.name,
      dosage: med.dosage,
      scheduledTime: time,
      status,
      date: todayStr,
      timestamp: new Date().toISOString()
    };
    try {
      await addDoc(collection(db, `users/${userId}/medicationLogs`), logData);
    } catch (err) {
      showCustomModal("Failed to log dose.");
      console.error(err);
    }
  };

  // === DELETE MODAL HANDLERS ===
  const openDeleteModal = (medId, medName) => {
    setMedToDelete({ id: medId, name: medName });
    setShowDeleteModal(true);
  };

  const closeDeleteModal = () => {
    setShowDeleteModal(false);
    setMedToDelete(null);
  };

  const confirmDelete = async () => {
    if (!medToDelete) return;

    try {
      const batch = writeBatch(db);
      const medRef = doc(db, `users/${userId}/medications`, medToDelete.id);
      batch.delete(medRef);

      const logQuery = query(
        collection(db, `users/${userId}/medicationLogs`),
        where('medicationId', '==', medToDelete.id)
      );
      const logSnap = await getDocs(logQuery);
      logSnap.docs.forEach(d => batch.delete(d.ref));

      await batch.commit();
      showCustomModal(`"${medToDelete.name}" deleted successfully.`);
    } catch (err) {
      console.error(err);
      showCustomModal("Failed to delete medication.");
    } finally {
      closeDeleteModal();
    }
  };

  // === EXPORT CSV ===
  const exportReport = () => {
    // We will use only logs from the last 30 days for this report's calculation
    const thirtyDaysAgo = format(subDays(today, 30), 'yyyy-MM-dd');
    const recentLogs = logs.filter(l => l.date >= thirtyDaysAgo);

    const data = medications.map(med => {
      const medLogs = recentLogs.filter(l => l.medicationId === med.id);
      const taken = medLogs.filter(l => l.status === 'taken').length;
      const totalLogged = medLogs.length; // Use logged count as approximation for scheduled count
      
      return `${med.name},${taken},${totalLogged},${totalLogged > 0 ? ((taken / totalLogged) * 100).toFixed(1) : 0}%`;
    }).join('\n');

    const blob = new Blob([`Medication,Taken,Logged(Scheduled),Adherence%(Last 30 Days)\n${data}`], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medication-report-${todayStr}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // === TODAY'S SCHEDULE ===
  const todaySchedule = useMemo(() => {
    const items = medications.flatMap(med =>
      med.times.map(time => ({
        ...med,
        scheduledTime: time,
        displayTime: formatTime12(time),
        log: logs.find(l => l.medicationId === med.id && l.scheduledTime === time && l.date === todayStr)
      }))
    );
    return items.sort((a, b) => a.scheduledTime.localeCompare(b.scheduledTime));
  }, [medications, logs, todayStr]);

  // === 7-DAY HISTORY (with displayTime) ===
  const historyByDate = useMemo(() => {
    const map = {};
    last7Days.forEach(date => {
      map[date] = logs.filter(l => l.date === date).map(log => ({
        ...log,
        displayTime: formatTime12(log.scheduledTime)
      }));
    });
    return map;
  }, [logs]);

  // === ADHERENCE RATE (Focus on last 30 days for consistency with challenge) ===
  const adherenceRate = useMemo(() => {
    const thirtyDaysAgo = format(subDays(today, 30), 'yyyy-MM-dd');
    const recentLogs = logs.filter(l => l.date >= thirtyDaysAgo); //

    const loggedDoses = recentLogs.filter(l => l.status === 'taken' || l.status === 'skipped');
    const taken = loggedDoses.filter(l => l.status === 'taken').length;
    const totalLogged = loggedDoses.length;
    
    // Adherence is (Taken Doses / Total Logged Doses) * 100
    return totalLogged > 0 ? ((taken / totalLogged) * 100).toFixed(1) : 0;
  }, [logs, today]);

  // === FILTERED SCHEDULE ===
  const filteredSchedule = todaySchedule.filter(item =>
    item.name.toLowerCase().includes(searchTerm.toLowerCase()) &&
    (filterStatus === 'all' || (filterStatus === 'pending' && !item.log) || (item.log && item.log.status === filterStatus))
  );

  if (loading) return (
    <div className="flex justify-center p-8">
      <Loader2 className="animate-spin w-8 h-8 text-green-600" />
    </div>
  );

  return (
    <>
      <div className="space-y-6 p-4 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2">
              <Pill className="w-7 h-7 text-green-600" /> Medication Tracker
            </h1>
            <p className="text-sm text-gray-500">
              {format(today, 'EEEE, MMMM d, yyyy')} • Adherence (Last 30 Days): <strong className="text-green-600">{adherenceRate}%</strong>
            </p>
          </div>
          <div className="flex gap-2 w-full sm:w-auto">
            <button
              onClick={() => setIsModalOpen(true)}
              className="bg-green-600 text-white font-bold py-2 px-4 rounded-lg shadow-md hover:bg-green-700 flex items-center justify-center gap-2 flex-1 sm:flex-none"
            >
              <Plus className="w-5 h-5" /> Add Med
            </button>
            <button
              onClick={exportReport}
              className="bg-blue-600 text-white p-2 rounded-lg hover:bg-blue-700 flex-shrink-0"
              title="Download Report"
            >
              <Download className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-3 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search medications..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
            />
          </div>
          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="px-4 py-2 border rounded-lg dark:bg-gray-800 dark:border-gray-700"
          >
            <option value="all">All</option>
            <option value="taken">Taken</option>
            <option value="skipped">Skipped</option>
            <option value="pending">Pending</option>
          </select>
          <button
            onClick={() => setShowHistory(!showHistory)}
            className="px-4 py-2 bg-gray-100 rounded-lg hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 flex items-center justify-center gap-2"
          >
            <Calendar className="w-5 h-5" /> {showHistory ? "Today" : "History"}
          </button>
        </div>

        {/* Today's Schedule */}
        {!showHistory ? (
          <div className="space-y-4">
            {filteredSchedule.length === 0 ? (
              <div className="text-center p-8 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-gray-500 dark:text-gray-400">No medications match your filter.</p>
              </div>
            ) : (
              filteredSchedule.map(item => (
                <MedDoseCard
                  key={`${item.id}-${item.scheduledTime}`}
                  item={item}
                  onLog={handleLogDose}
                  onEdit={() => { setEditingMed(item); setIsModalOpen(true); }}
                  onDelete={() => openDeleteModal(item.id, item.name)}
                />
              ))
            )}
          </div>
        ) : (
          /* 7-DAY HISTORY */
          <div className="space-y-6">
            {last7Days
              .map(date => {
                const dayLogs = historyByDate[date] || [];
                if (dayLogs.length === 0) return null; // Skip empty days

                const taken = dayLogs.filter(l => l.status === 'taken').length;
                const totalLogged = dayLogs.length;

                return (
                  <div key={date} className="bg-white dark:bg-gray-800 p-4 rounded-xl shadow">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="font-bold">{format(new Date(date), 'EEEE, MMM d')}</h3>
                      <span className={`text-sm font-bold px-3 py-1 rounded-full ${
                        taken === totalLogged && totalLogged > 0 ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                      }`}>
                        {taken}/{totalLogged} Taken
                      </span>
                    </div>
                    <div className="space-y-2">
                      {dayLogs.map(log => (
                        <div key={log.timestamp} className="text-sm flex justify-between">
                          <span className="truncate pr-2">{log.medicationName} • {log.dosage}</span>
                          <span className={`font-medium flex-shrink-0 ${log.status === 'taken' ? 'text-green-600' : 'text-red-600'}`}>
                            {log.displayTime} — {log.status.toUpperCase()}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
              .filter(Boolean) // Remove null entries
            }

            {/* Show empty state if no logs at all */}
            {last7Days.every(date => (historyByDate[date] || []).length === 0) && (
              <div className="text-center p-8 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <p className="text-gray-500 dark:text-gray-400">No medication logs in the past 7 days.</p>
              </div>
            )}
          </div>
        )}

        {/* Refill Alerts */}
        {medications.some(m => m.refillDate && new Date(m.refillDate) <= new Date(Date.now() + 3 * 24 * 60 * 60 * 1000)) && (
          <div className="bg-orange-50 border border-orange-300 p-4 rounded-lg flex items-center gap-3">
            <AlertCircle className="w-6 h-6 text-orange-600" />
            <div>
              <p className="font-bold text-orange-800">Refill Due Soon!</p>
              <p className="text-sm">Check medications with upcoming refill dates.</p>
            </div>
          </div>
        )}
      </div>

      {/* === MODALS === */}
      <MedicationModal
        isOpen={isModalOpen}
        onClose={() => { setIsModalOpen(false); setEditingMed(null); }}
        showCustomModal={showCustomModal}
        editMed={editingMed}
      />

      <DeleteConfirmModal
        isOpen={showDeleteModal}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
        medName={medToDelete?.name}
      />
    </>
  );
};

export default MedicationTracker;

// === DESKTOP DOSE CARD ===
// This is the helper component for the desktop-only view
const DesktopMedDoseCard = ({ item, onLog, onEdit, onDelete, isTaken, isSkipped, isPending }) => {
  return (
    <div className="hidden md:flex p-4 items-center justify-between">
      {/* Left Side */}
      <div className="flex items-center gap-4">
        <div className={`p-3 rounded-full ${
          isTaken ? 'bg-green-100' : isSkipped ? 'bg-red-100' : 'bg-blue-100'
        }`}>
          <Pill className={`w-6 h-6 ${
            isTaken ? 'text-green-600' : isSkipped ? 'text-red-600' : 'text-blue-600'
          }`} />
        </div>
        <div>
          <p className="font-bold text-lg">{item.name}</p>
          <p className="text-sm text-gray-600 dark:text-gray-400">{item.dosage}</p>
          {item.refillDate && (
            <p className="text-xs text-orange-600 mt-1">
              Refill: {format(new Date(item.refillDate), 'MMM d')}
            </p>
          )}
        </div>
      </div>

      {/* Right Side */}
      <div className="flex items-center gap-2">
        <div className="text-sm font-bold flex items-center gap-1">
          <Clock className="w-4 h-4" /> {item.displayTime}
        </div>

        {isPending ? (
          <>
            <button onClick={() => onLog(item, item.scheduledTime, 'skipped')} className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200" title="Skip">
              <X className="w-5 h-5" />
            </button>
            <button onClick={() => onLog(item, item.scheduledTime, 'taken')} className="p-2 bg-green-100 text-green-600 rounded-full hover:bg-green-200" title="Take">
              <Check className="w-5 h-5" />
            </button>
          </>
        ) : (
          <span className={`px-3 py-1 text-xs font-bold rounded-full ${isTaken ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
            {item.log.status.toUpperCase()}
          </span>
        )}

        <button onClick={onEdit} className="p-2 text-blue-600 hover:bg-blue-50 rounded-full" title="Edit">
          <Edit3 className="w-4 h-4" />
        </button>

        <button
          onClick={onDelete}
          className="p-2 text-red-600 hover:bg-red-50 rounded-full transition"
          title="Delete medication"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// === MAIN DOSE CARD (NEW WRAPPER) ===
// This component now acts as a *wrapper* that shows one version for mobile
// and another for desktop.
const MedDoseCard = ({ item, onLog, onEdit, onDelete }) => {
  const { log } = item;
  const isTaken = log?.status === 'taken';
  const isSkipped = log?.status === 'skipped';
  const isPending = !log;

  const cardStateClasses = isPending 
    ? 'border-gray-200 dark:border-gray-700' 
    : (isTaken ? 'border-green-200 dark:border-green-700' : 'border-red-200 dark:border-red-700');

  return (
    <div className={`bg-white dark:bg-gray-800 rounded-xl shadow-sm border ${cardStateClasses}`}>
      
      {/* Mobile View: `md:hidden` hides it on medium screens and up */}
      <div className="p-4 flex flex-col md:hidden">
        {/* Top Row: Info + Time */}
        <div className="flex justify-between items-start w-full">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-full ${
              isTaken ? 'bg-green-100' : isSkipped ? 'bg-red-100' : 'bg-blue-100'
            }`}>
              <Pill className={`w-5 h-5 ${
                isTaken ? 'text-green-600' : isSkipped ? 'text-red-600' : 'text-blue-600'
              }`} />
            </div>
            <div>
              <p className="font-bold text-lg">{item.name}</p>
              <p className="text-sm text-gray-600 dark:text-gray-400">{item.dosage}</p>
            </div>
          </div>
          <div className="text-sm font-bold flex items-center gap-1 flex-shrink-0 ml-2">
            <Clock className="w-4 h-4" /> {item.displayTime}
          </div>
        </div>

        {/* Bottom Row: Refill + Actions */}
        <div className="flex justify-between items-center w-full pt-3 border-t border-gray-100 dark:border-gray-700 mt-3">
          <div>
            {item.refillDate && (
              <p className="text-xs text-orange-600">
                Refill: {format(new Date(item.refillDate), 'MMM d')}
              </p>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {isPending ? (
              <>
                <button onClick={() => onLog(item, item.scheduledTime, 'skipped')} className="p-2 bg-red-100 text-red-600 rounded-full hover:bg-red-200" title="Skip">
                  <X className="w-5 h-5" />
                </button>
                <button onClick={() => onLog(item, item.scheduledTime, 'taken')} className="p-2 bg-green-100 text-green-600 rounded-full hover:bg-green-200" title="Take">
                  <Check className="w-5 h-5" />
                </button>
              </>
            ) : (
              <span className={`px-3 py-1 text-xs font-bold rounded-full ${isTaken ? 'bg-green-200 text-green-800' : 'bg-red-200 text-red-800'}`}>
                {log.status.toUpperCase()}
              </span>
            )}
            <button onClick={onEdit} className="p-2 text-blue-600 hover:bg-blue-50 rounded-full" title="Edit">
              <Edit3 className="w-4 h-4" />
            </button>
            <button onClick={onDelete} className="p-2 text-red-600 hover:bg-red-50 rounded-full" title="Delete">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Desktop View: `hidden md:flex` hides it on mobile */}
      <DesktopMedDoseCard 
        item={item} 
        onLog={onLog} 
        onEdit={onEdit} 
        onDelete={onDelete} 
        isTaken={isTaken}
        isSkipped={isSkipped}
        isPending={isPending}
      />
    </div>
  );
};

// === DELETE CONFIRM MODAL ===
const DeleteConfirmModal = ({ isOpen, onClose, onConfirm, medName }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl w-full max-w-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="p-3 bg-red-100 rounded-full">
            <Trash2 className="w-6 h-6 text-red-600" />
          </div>
          <h3 className="text-xl font-bold text-gray-800 dark:text-white">Delete Medication?</h3>
        </div>

        <p className="text-sm text-gray-600 dark:text-gray-300 mb-6">
          Are you sure you want to delete <strong>{medName}</strong>? 
          This will also remove all its logs. This action <strong>cannot be undone</strong>.
        </p>

        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 border border-gray-300 dark:border-gray-600 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700 transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="bg-gradient-to-r from-red-600 to-pink-600 text-white font-bold rounded-lg px-6 py-2 hover:from-red-700 hover:to-pink-700 transition"
          >
            Delete
          </button>
        </div>
      </div>
    </div>
  );
};