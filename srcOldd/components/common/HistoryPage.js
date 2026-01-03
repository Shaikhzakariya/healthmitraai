import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, onSnapshot, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { 
    ResponsiveContainer, 
    BarChart, 
    Bar, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    Legend,
    AreaChart,
    Area
} from 'recharts';
import AppContext from '../../contexts/AppContext'; 
import { 
    Loader2, 
    Trash2, 
    Droplet, 
    Utensils, 
    Activity, 
    Search,
    Download,
    Camera,
    Trophy,
    ShieldAlert,
    Pill,
    Clock,
    CheckCircle2,
    XCircle
} from 'lucide-react';
import { format, parseISO, subDays, startOfDay, endOfDay, isWithinInterval } from 'date-fns';

// --- HELPER FUNCTIONS ---

const formatTime12 = (time24) => {
    if (!time24) return '';
    const [hours, minutes] = time24.split(':').map(Number);
    const period = hours >= 12 ? 'PM' : 'AM';
    const hours12 = hours % 12 || 12;
    return `${hours12}:${minutes.toString().padStart(2, '0')} ${period}`;
};

const getNormalizedTimestamp = (entry) => {
    let ts = entry.timestamp; 
    let dt = entry.date;     
    let tm = entry.time;     

    if (entry.completedAt) return entry.completedAt.toDate();
    if (ts && ts.toDate) return ts.toDate();
    if (typeof ts === 'string' && ts.includes('T')) return parseISO(ts);
    if (dt && tm) return parseISO(`${dt}T${tm}`);
    if (dt) return parseISO(dt);
    return new Date(); 
};

// --- HELPER CARD COMPONENTS (Unchanged) ---
const iconProps = "w-5 h-5 flex-shrink-0";
const cardBaseClass = "bg-white p-4 rounded-xl shadow-sm border flex gap-4 transition-all hover:shadow-md hover:border-blue-200";

const GlucoseCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-blue-100 rounded-full h-fit"><Droplet className={`${iconProps} text-blue-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">Glucose Reading</p>
            <p className="text-2xl font-bold text-blue-700">{entry.value} <span className="text-lg text-gray-500">mg/dL</span></p>
            {entry.notes && <p className="text-sm text-gray-600 italic mt-1">Notes: {entry.notes}</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const FoodCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-orange-100 rounded-full h-fit"><Utensils className={`${iconProps} text-orange-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">{entry.name}</p>
            <p className="text-xs text-white font-semibold bg-orange-400 px-2 py-0.5 rounded-full inline-block mt-1">{entry.mealType}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mt-2 text-gray-600">
                <span><span className="font-medium text-gray-900">{entry.calories || 0}</span> kcal</span>
                <span><span className="font-medium text-gray-900">{entry.carbohydrates || 0}</span>g carbs</span>
            </div>
            {entry.notes && <p className="text-sm text-gray-500 italic mt-1">"{entry.notes}"</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const ExerciseCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-purple-100 rounded-full h-fit"><Activity className={`${iconProps} text-purple-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">{entry.type}</p> 
            <p className="text-xl font-bold text-purple-700">{entry.duration} <span className="text-lg text-gray-500">min</span></p>
            <p className="text-sm text-gray-600">{entry.caloriesBurned} kcal • {entry.intensity}</p>
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const HydrationCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-cyan-100 rounded-full h-fit"><Droplet className={`${iconProps} text-cyan-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">Water Log</p>
            <p className="text-2xl font-bold text-cyan-700">{entry.amount} <span className="text-lg text-gray-500">mL</span></p>
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const ImageScanCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-green-100 rounded-full h-fit"><Camera className={`${iconProps} text-green-600`} /></div>
        <div className="flex-1">
            <div className="flex items-center gap-2">
                <p className="font-semibold text-gray-800">AI Food Scan</p>
                {entry.goal_selected && (
                    <span className="text-[10px] font-bold text-green-700 bg-green-100 px-2 py-0.5 rounded-full border border-green-200">
                        GOAL APPLIED
                    </span>
                )}
            </div>
            <p className="text-sm text-gray-600 font-medium mt-1">{entry.title}</p>
            <p className="text-xs text-gray-500 mt-1 line-clamp-2">{entry.overallSummaryForDiabetics}</p>
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const BadgeCard = ({ entry }) => (
    <div className="bg-gradient-to-r from-yellow-50 via-amber-50 to-yellow-100 p-4 rounded-xl shadow-sm border border-yellow-200 flex gap-4 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
            <Trophy className="w-24 h-24 text-yellow-600" />
        </div>
        <div className="p-2 bg-gradient-to-br from-yellow-400 to-amber-500 rounded-full h-fit shadow-md z-10">
            <Trophy className={`${iconProps} text-white`} />
        </div>
        <div className="flex-1 z-10">
            <p className="font-bold text-yellow-800 uppercase tracking-wide text-xs">Challenge Complete</p>
            <p className="text-lg font-bold text-gray-900">{entry.title}</p>
            {entry.reward && (
                <p className="text-sm font-semibold text-amber-700 mt-1 flex items-center gap-1">
                    Reward: {entry.reward}
                </p>
            )}
        </div>
    </div>
);

const SymptomCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-red-100 rounded-full h-fit"><ShieldAlert className={`${iconProps} text-red-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">{entry.name}</p>
            <p className="text-sm text-gray-600">Severity: <span className="font-medium text-red-600">{entry.severity}</span></p>
            {entry.notes && <p className="text-sm text-gray-500 italic mt-1">{entry.notes}</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const MedicationCard = ({ entry, onDelete }) => {
    const isTaken = entry.status === 'taken';
    const bgColor = isTaken ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100';
    const iconBg = isTaken ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600';
    const displayTime = formatTime12(entry.scheduledTime);

    return (
        <div className={`p-4 rounded-xl shadow-sm border flex gap-4 transition-all hover:shadow-md ${bgColor}`}>
            <div className={`p-2 rounded-full h-fit ${iconBg}`}>
                <Pill className={iconProps} />
            </div>
            <div className="flex-1">
                <div className="flex justify-between items-start">
                    <div>
                        <p className="font-bold text-gray-800">{entry.medicationName}</p>
                        <p className="text-xs text-gray-500 font-medium">{entry.dosage}</p>
                    </div>
                    {isTaken ? (
                        <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-emerald-700 bg-white px-2 py-1 rounded-full border border-emerald-200 shadow-sm">
                            <CheckCircle2 className="w-3 h-3" /> Taken
                        </span>
                    ) : (
                        <span className="flex items-center gap-1 text-[10px] uppercase font-bold text-rose-700 bg-white px-2 py-1 rounded-full border border-rose-200 shadow-sm">
                            <XCircle className="w-3 h-3" /> Skipped
                        </span>
                    )}
                </div>
                {entry.scheduledTime && (
                    <div className="flex items-center gap-1 mt-2 text-gray-600">
                        <Clock className="w-3 h-3" />
                        <span className="text-xs font-semibold">Scheduled: {displayTime}</span>
                    </div>
                )}
            </div>
            <button onClick={() => onDelete(entry)} className="p-2 text-gray-400 hover:text-red-500 hover:bg-white rounded-full h-fit transition-colors">
                <Trash2 className="w-4 h-4" />
            </button>
        </div>
    );
};

// --- Main History Page Component ---
const HistoryPage = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);
    const [loading, setLoading] = useState(true);
    
    // State for ALL data
    const [allData, setAllData] = useState({
        glucose: [], food: [], exercise: [], hydration: [], 
        imageScans: [], badges: [], symptoms: [], medications: [] 
    });

    const [dateFilter, setDateFilter] = useState('7days'); 
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilters, setTypeFilters] = useState({
        glucose: true, food: true, exercise: true, hydration: true, 
        imageScans: true, badges: true, symptoms: true, medications: true
    });

    // Fetches all data streams
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false); return;
        }
        setLoading(true);

        const collections = {
            glucose: 'glucoseReadings', food: 'foodEntries', exercise: 'exerciseEntries',
            hydration: 'hydrationEntries', imageScans: 'imageAnalysisHistory',
            badges: 'completedChallenges', symptoms: 'symptomEntries', medications: 'medicationLogs' 
        };

        const unsubs = Object.entries(collections).map(([key, path]) => {
            const sortField = key === 'badges' ? 'completedAt' : 'timestamp';
            const q = query(collection(db, `users/${userId}/${path}`), orderBy(sortField, 'desc'));
            return onSnapshot(q, (snapshot) => {
                const data = snapshot.docs.map(doc => ({ id: doc.id, dataType: key, ...doc.data() }));
                setAllData(prev => ({ ...prev, [key]: data }));
            }, (error) => { console.error(`Error fetching ${key}:`, error); });
        });

        setLoading(false);
        return () => unsubs.forEach(unsub => unsub());
    }, [db, userId, isAuthenticated]);

    // Deletes an entry
    const handleDelete = async (entry) => {
        if (!entry.id || !entry.dataType) return;
        let collectionPath;
        switch (entry.dataType) {
            case 'glucose': collectionPath = `users/${userId}/glucoseReadings`; break;
            case 'food': collectionPath = `users/${userId}/foodEntries`; break;
            case 'exercise': collectionPath = `users/${userId}/exerciseEntries`; break;
            case 'hydration': collectionPath = `users/${userId}/hydrationEntries`; break;
            case 'imageScans': collectionPath = `users/${userId}/imageAnalysisHistory`; break;
            case 'symptoms': collectionPath = `users/${userId}/symptomEntries`; break;
            case 'medications': collectionPath = `users/${userId}/medicationLogs`; break; 
            default: return; 
        }
        showCustomModal(`Delete this ${entry.dataType} entry?`, async () => {
            try {
                await deleteDoc(doc(db, collectionPath, entry.id));
                showCustomModal(`${entry.dataType} deleted.`);
            } catch (error) {
                console.error(`Error deleting entry:`, error);
                showCustomModal(`Failed to delete.`);
            }
        });
    };

    // --- DATA PROCESSING ---

    const baseFilteredData = useMemo(() => {
        const combined = Object.values(allData).flat();
        const normalized = combined.map(entry => ({ ...entry, normalizedTimestamp: getNormalizedTimestamp(entry) }));
        const now = new Date();
        const filtered = normalized.filter(entry => {
            if (dateFilter !== 'all') {
                const days = dateFilter === '7days' ? 7 : 30;
                const interval = { start: startOfDay(subDays(now, days - 1)), end: endOfDay(now) };
                if (!isWithinInterval(entry.normalizedTimestamp, interval)) return false;
            }
            if (!typeFilters[entry.dataType]) return false;
            return true;
        });
        return filtered;
    }, [allData, dateFilter, typeFilters]);

    const filteredTimeline = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase();
        const filtered = baseFilteredData.filter(entry => {
            if (searchTerm) {
                const searchString = [
                    entry.name, entry.item, entry.title, entry.notes, entry.type, 
                    entry.dataType, entry.value, entry.medicationName, entry.status
                ].join(' ').toLowerCase();
                if (!searchString.includes(lowerSearch)) return false;
            }
            return true;
        });
        return filtered.sort((a, b) => b.normalizedTimestamp.getTime() - a.normalizedTimestamp.getTime());
    }, [baseFilteredData, searchTerm]);

    const dashboardData = useMemo(() => {
        const data = baseFilteredData; 
        const kpis = { avgGlucose: 0, totalCalories: 0, totalCarbs: 0, totalExercise: 0, totalHydration: 0, medAdherence: 0 };

        const glucoseReadings = data.filter(e => e.dataType === 'glucose').map(e => e.value);
        if (glucoseReadings.length > 0) kpis.avgGlucose = glucoseReadings.reduce((a, b) => a + b, 0) / glucoseReadings.length;

        kpis.totalCarbs = data.filter(e => e.dataType === 'food' || e.dataType === 'imageScans')
                             .reduce((sum, e) => sum + (e.carbohydrates || 0) + (e.foodItems?.reduce((i, x) => i + (x.calculated_carbs || 0), 0) || 0), 0);
        
        kpis.totalCalories = data.filter(e => e.dataType === 'food' || e.dataType === 'imageScans')
                                 .reduce((sum, e) => sum + (e.calories || 0) + (e.foodItems?.reduce((i, x) => i + (x.calculated_calories || 0), 0) || 0), 0);

        kpis.totalExercise = data.filter(e => e.dataType === 'exercise').reduce((sum, e) => sum + (e.duration || 0), 0);
        kpis.totalHydration = data.filter(e => e.dataType === 'hydration').reduce((sum, e) => sum + (e.amount || 0), 0);

        const medLogs = data.filter(e => e.dataType === 'medications');
        if (medLogs.length > 0) {
            const taken = medLogs.filter(e => e.status === 'taken').length;
            kpis.medAdherence = (taken / medLogs.length) * 100;
        }

        // Daily Aggregation
        const dailyData = {};
        data.forEach(entry => {
            const date = format(entry.normalizedTimestamp, 'yyyy-MM-dd');
            if (!dailyData[date]) {
                // FIXED: Added hydration: 0
                dailyData[date] = { 
                    date, glucose: [], calories: 0, carbs: 0, exercise: 0, hydration: 0, 
                    medsTaken: 0, medsSkipped: 0 
                };
            }
            if (entry.dataType === 'glucose') dailyData[date].glucose.push(entry.value);
            else if (entry.dataType === 'food') {
                dailyData[date].calories += (entry.calories || 0);
                dailyData[date].carbs += (entry.carbohydrates || 0);
            } else if (entry.dataType === 'imageScans') {
                dailyData[date].calories += entry.foodItems.reduce((s, i) => s + (i.calculated_calories || 0), 0);
                dailyData[date].carbs += entry.foodItems.reduce((s, i) => s + (i.calculated_carbs || 0), 0);
            } else if (entry.dataType === 'exercise') {
                dailyData[date].exercise += (entry.duration || 0);
            } else if (entry.dataType === 'hydration') {
                // FIXED: Added hydration logic
                dailyData[date].hydration += (entry.amount || 0);
            } else if (entry.dataType === 'medications') {
                if (entry.status === 'taken') dailyData[date].medsTaken += 1;
                else if (entry.status === 'skipped') dailyData[date].medsSkipped += 1;
            }
        });

        const chartData = Object.values(dailyData).map(day => ({
            ...day,
            glucose: day.glucose.length ? day.glucose.reduce((a, b) => a + b, 0) / day.glucose.length : null,
            dateFormatted: format(parseISO(day.date), 'MM/dd')
        })).sort((a, b) => a.dateFormatted.localeCompare(b.dateFormatted));

        return { kpis, chartData };
    }, [baseFilteredData]);

    const handleExportCSV = () => {
        const data = filteredTimeline; 
        if (data.length === 0) { showCustomModal("No data to export."); return; }
        const headers = ["Timestamp", "Type", "Details", "Status/Value", "Extra", "Notes"];
        const rows = data.map(entry => {
            const ts = entry.normalizedTimestamp.toLocaleString();
            switch (entry.dataType) {
                case 'glucose': return [ts, 'Glucose', 'Reading', entry.value, 'mg/dL', entry.notes];
                case 'food': return [ts, 'Food', `${entry.name} (${entry.mealType})`, entry.carbohydrates, 'g carbs', entry.notes];
                case 'exercise': return [ts, 'Exercise', entry.type, entry.duration, 'min', entry.notes];
                case 'hydration': return [ts, 'Hydration', 'Water', entry.amount, 'mL', ''];
                case 'imageScans': return [ts, 'AI Scan', entry.title, entry.foodItems?.length + ' items', '', entry.overallSummaryForDiabetics];
                case 'badges': return [ts, 'Challenge', entry.title, 'COMPLETED', entry.reward, ''];
                case 'symptoms': return [ts, 'Symptom', entry.name, entry.severity, '', entry.notes];
                case 'medications': return [ts, 'Medication', entry.medicationName, entry.status.toUpperCase(), `Time: ${formatTime12(entry.scheduledTime)}`, entry.dosage];
                default: return [ts, entry.dataType, '', '', '', ''];
            }
        });
        const csvContent = [headers.join(","), ...rows.map(row => row.map(String).map(v => `"${v.replace(/"/g, '""')}"`).join(","))].join("\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `HealthHistory_${format(new Date(), 'yyyy-MM-dd')}.csv`;
        link.click();
        URL.revokeObjectURL(url);
    };

    if (loading) {
        return <div className="flex items-center justify-center p-8"><Loader2 className="animate-spin text-blue-500 w-8 h-8" /><p className="ml-2 text-gray-600">Loading comprehensive history...</p></div>;
    }
    
    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4">
            <h2 className="text-3xl font-extrabold text-gray-900 mb-6 text-center">Your Health Journey</h2>
            
            {/* --- Filter Controls --- */}
            <div className="bg-white p-5 rounded-2xl shadow-sm border border-gray-100 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="flex flex-col">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1">Date Range</label>
                        <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="p-2 border border-gray-200 rounded-lg bg-gray-50 text-gray-700 font-medium focus:ring-2 focus:ring-blue-100 outline-none">
                            <option value="7days">Last 7 Days</option>
                            <option value="30days">Last 30 Days</option>
                            <option value="all">All Time</option>
                        </select>
                    </div>
                    <div className="flex flex-col">
                        <label className="text-xs font-bold text-gray-500 uppercase mb-1">Search History</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input type="text" placeholder="Search meds, food, challenges..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="pl-9 pr-4 py-2 border border-gray-200 rounded-lg w-full bg-gray-50 focus:ring-2 focus:ring-blue-100 outline-none transition-all" />
                        </div>
                    </div>
                    <div className="flex flex-col justify-end">
                        <button onClick={handleExportCSV} className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-800 text-white rounded-lg hover:bg-slate-900 transition-colors font-medium shadow-md">
                            <Download className="w-4 h-4" /> Export Data
                        </button>
                    </div>
                </div>
                <div className="pt-2 border-t border-gray-100">
                    <label className="text-xs font-bold text-gray-500 uppercase mb-2 block">Visible Data Types</label>
                    <div className="flex flex-wrap gap-2">
                        {Object.keys(typeFilters).map(key => (
                            <button key={key} onClick={() => setTypeFilters(prev => ({ ...prev, [key]: !prev[key] }))} className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all capitalize ${typeFilters[key] ? 'bg-blue-600 text-white border-blue-600 shadow-sm' : 'bg-white text-gray-500 border-gray-200 hover:bg-gray-50'}`}>
                                {key === 'badges' ? 'Challenges' : key.replace("Scans", " Scans")}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* --- DASHBOARD --- */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100">
                <h3 className="text-xl font-bold text-gray-800 mb-6 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-blue-600" /> Trends & Analytics
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
                    <StatCard title="Avg. Glucose" value={dashboardData.kpis.avgGlucose.toFixed(0)} unit="mg/dL" color="blue" />
                    <StatCard title="Total Calories" value={dashboardData.kpis.totalCalories.toFixed(0)} unit="kcal" color="orange" />
                    <StatCard title="Total Exercise" value={dashboardData.kpis.totalExercise.toFixed(0)} unit="min" color="purple" />
                    <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-100">
                        <p className="text-xs font-bold text-emerald-600 uppercase">Med Adherence</p>
                        <p className="text-2xl font-extrabold text-emerald-900">
                            {dashboardData.kpis.medAdherence.toFixed(0)} <span className="text-sm font-medium text-emerald-600">%</span>
                        </p>
                    </div>
                    <StatCard title="Total Hydration" value={dashboardData.kpis.totalHydration.toFixed(0)} unit="mL" color="cyan" />
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <GlucoseTrendChart data={dashboardData.chartData} />
                    <MedicationAdherenceChart data={dashboardData.chartData} />
                    <NutritionTrendChart data={dashboardData.chartData} />
                    <ActivityTrendChart data={dashboardData.chartData} />
                </div>
            </div>

            {/* --- TIMELINE --- */}
            <div>
                <h3 className="text-xl font-bold text-gray-800 mb-4 ml-1">Activity Timeline</h3>
                {filteredTimeline.length === 0 ? (
                    <div className="text-center py-16 bg-white rounded-2xl shadow-sm border border-dashed border-gray-300">
                        <p className="text-lg font-medium text-gray-600">No activity found</p>
                    </div>
                ) : (
                    <div className="space-y-6">
                        {filteredTimeline.map((entry, index) => {
                            const currentDate = format(entry.normalizedTimestamp, 'yyyy-MM-dd');
                            const prevDate = index > 0 ? format(filteredTimeline[index - 1].normalizedTimestamp, 'yyyy-MM-dd') : null;
                            return (
                                <React.Fragment key={entry.id || `${entry.dataType}-${index}`}>
                                    {currentDate !== prevDate && (
                                        <div className="sticky top-0 z-20 bg-gray-50/95 backdrop-blur-sm py-3 px-4 rounded-lg border border-gray-200 shadow-sm mt-6 mb-2">
                                            <h4 className="text-sm font-bold text-gray-700 uppercase tracking-wider">{format(entry.normalizedTimestamp, 'EEEE, MMMM d')}</h4>
                                        </div>
                                    )}
                                    <div className="flex gap-4 group">
                                        <div className="flex flex-col items-center">
                                            <div className="w-px h-full bg-gray-200 group-first:bg-transparent mb-1"></div>
                                            <div className="text-[10px] font-bold text-gray-400 bg-white border border-gray-200 px-1 py-0.5 rounded">{format(entry.normalizedTimestamp, 'h:mm a')}</div>
                                            <div className="w-px h-full bg-gray-200 mt-1 group-last:bg-transparent"></div>
                                        </div>
                                        <div className="flex-1 pb-2">
                                            {(() => {
                                                switch (entry.dataType) {
                                                    case 'glucose': return <GlucoseCard entry={entry} onDelete={handleDelete} />;
                                                    case 'food': return <FoodCard entry={entry} onDelete={handleDelete} />;
                                                    case 'exercise': return <ExerciseCard entry={entry} onDelete={handleDelete} />;
                                                    case 'hydration': return <HydrationCard entry={entry} onDelete={handleDelete} />;
                                                    case 'imageScans': return <ImageScanCard entry={entry} onDelete={handleDelete} />;
                                                    case 'badges': return <BadgeCard entry={entry} />;
                                                    case 'symptoms': return <SymptomCard entry={entry} onDelete={handleDelete} />;
                                                    case 'medications': return <MedicationCard entry={entry} onDelete={handleDelete} />;
                                                    default: return null;
                                                }
                                            })()}
                                        </div>
                                    </div>
                                </React.Fragment>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
};

// --- CHART COMPONENTS ---

const ChartContainer = ({ title, children }) => (
    <div className="h-72 bg-gray-50 p-4 rounded-xl border border-gray-100">
        <h4 className="text-sm font-bold text-gray-600 text-center mb-4 uppercase tracking-wide">{title}</h4>
        <ResponsiveContainer width="100%" height="90%">
            {children}
        </ResponsiveContainer>
    </div>
);

// FIXED: Activity Chart now uses dual axes (left for min, right for mL)
const ActivityTrendChart = ({ data }) => (
    <ChartContainer title="Activity & Hydration">
        <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="dateFormatted" fontSize={10} axisLine={false} tickLine={false} dy={10} />
            
            {/* Left Axis: Exercise (min) */}
            <YAxis yAxisId="left" fontSize={10} axisLine={false} tickLine={false} />
            
            {/* Right Axis: Hydration (mL) */}
            <YAxis yAxisId="right" orientation="right" fontSize={10} axisLine={false} tickLine={false} />
            
            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
            
            {/* Bars attached to specific axes */}
            <Bar yAxisId="left" dataKey="exercise" fill="#8b5cf6" name="Exercise (min)" radius={[4, 4, 0, 0]} barSize={12} />
            <Bar yAxisId="right" dataKey="hydration" fill="#06b6d4" name="Hydration (mL)" radius={[4, 4, 0, 0]} barSize={12} />
        </BarChart>
    </ChartContainer>
);

const MedicationAdherenceChart = ({ data }) => (
    <ChartContainer title="Medication Adherence (Taken vs Skipped)">
        <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="dateFormatted" fontSize={10} axisLine={false} tickLine={false} dy={10} />
            <YAxis fontSize={10} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip cursor={{fill: '#f3f4f6'}} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
            <Bar dataKey="medsTaken" stackId="a" fill="#10b981" name="Taken" radius={[0, 0, 4, 4]} barSize={20} />
            <Bar dataKey="medsSkipped" stackId="a" fill="#f43f5e" name="Skipped" radius={[4, 4, 0, 0]} barSize={20} />
        </BarChart>
    </ChartContainer>
);

const GlucoseTrendChart = ({ data }) => (
    <ChartContainer title="Avg Glucose (mg/dL)">
        <AreaChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="dateFormatted" fontSize={10} axisLine={false} tickLine={false} dy={10} />
            <YAxis fontSize={10} axisLine={false} tickLine={false} domain={['dataMin - 20', 'dataMax + 20']} />
            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Area type="monotone" dataKey="glucose" stroke="#3b82f6" fill="#eff6ff" strokeWidth={2} dot={{r: 3, fill: '#3b82f6'}} />
        </AreaChart>
    </ChartContainer>
);

const NutritionTrendChart = ({ data }) => (
    <ChartContainer title="Nutrition (Cals vs Carbs)">
        <BarChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e5e7eb" />
            <XAxis dataKey="dateFormatted" fontSize={10} axisLine={false} tickLine={false} dy={10} />
            <YAxis fontSize={10} axisLine={false} tickLine={false} />
            <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
            <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
            <Bar dataKey="calories" fill="#f97316" name="Calories" radius={[4, 4, 0, 0]} barSize={12} />
            <Bar dataKey="carbs" fill="#eab308" name="Carbs (g)" radius={[4, 4, 0, 0]} barSize={12} />
        </BarChart>
    </ChartContainer>
);

const StatCard = ({ title, value, unit, color = "gray" }) => {
    const colorClasses = {
        blue: "bg-blue-50 border-blue-100 text-blue-900",
        orange: "bg-orange-50 border-orange-100 text-orange-900",
        purple: "bg-purple-50 border-purple-100 text-purple-900",
        gray: "bg-gray-50 border-gray-100 text-gray-900",
        cyan: "bg-cyan-50 border-cyan-100 text-cyan-900",
    };
    return (
        <div className={`${colorClasses[color] || colorClasses.gray} p-4 rounded-xl border`}>
            <p className="text-xs font-bold opacity-70 uppercase">{title}</p>
            <p className="text-xl md:text-2xl font-extrabold mt-1">{value} <span className="text-sm font-medium opacity-60">{unit}</span></p>
        </div>
    );
};

export default HistoryPage;