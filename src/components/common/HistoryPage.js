import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, onSnapshot, deleteDoc, doc, orderBy } from 'firebase/firestore';
import { 
    ResponsiveContainer, 
    ComposedChart, 
    LineChart, 
    BarChart, 
    Line, 
    Bar, 
    XAxis, 
    YAxis, 
    CartesianGrid, 
    Tooltip, 
    Legend 
} from 'recharts';
import AppContext from '../../contexts/AppContext'; // Assuming AppContext is in a contexts folder
import { 
    Loader2, 
    Trash2, 
    Droplet, 
    Utensils, 
    Activity, 
    Search,
    Calendar,
    Download,
    Camera,
    Trophy,
    ShieldAlert,
    BarChart2,
    Filter,
    Flame
} from 'lucide-react';
import { format, parseISO, subDays, startOfDay, endOfDay, isWithinInterval } from 'date-fns';

// --- HELPER FUNCTIONS ---

// Normalizes all different timestamps into a single, reliable Date object
const getNormalizedTimestamp = (entry) => {
    let ts = entry.timestamp; // For glucose, food, exercise, hydration, image
    let dt = entry.date;     // For food, exercise
    let tm = entry.time;     // For food, exercise

    if (entry.completedAt) { // For Badges
        return entry.completedAt.toDate();
    }
    if (ts && ts.toDate) { // Firestore Server Timestamp
        return ts.toDate();
    }
    if (typeof ts === 'string' && ts.includes('T')) { // ISO String
        return parseISO(ts);
    }
    if (dt && tm) { // Date and Time strings
        return parseISO(`${dt}T${tm}`);
    }
    if (dt) { // Just a date string
        return parseISO(dt);
    }
    return new Date(); // Fallback
};

// --- HELPER CARD COMPONENTS ---

const iconProps = "w-5 h-5 flex-shrink-0";
const cardBaseClass = "bg-white p-4 rounded-xl shadow-sm border flex gap-4 transition-all hover:shadow-md";

const GlucoseCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-blue-100 rounded-full h-fit"><Droplet className={`${iconProps} text-blue-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">Glucose Reading</p>
            <p className="text-2xl font-bold text-blue-700">{entry.value} <span className="text-lg text-gray-500">mg/dL</span></p>
            {entry.notes && <p className="text-sm text-gray-600 italic mt-1">Notes: {entry.notes}</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-red-500 hover:bg-red-100 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const FoodCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-orange-100 rounded-full h-fit"><Utensils className={`${iconProps} text-orange-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">{entry.name}</p>
            <p className="text-xs text-white font-semibold bg-orange-400 px-2 py-0.5 rounded-full inline-block mt-1">{entry.mealType}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm mt-2">
                <span><span className="font-medium">{entry.calories || 0}</span> kcal</span>
                <span><span className="font-medium">{entry.carbohydrates || 0}</span>g carbs</span>
                <span><span className="font-medium">{entry.protein || 0}</span>g protein</span>
                <span><span className="font-medium">{entry.sugars || 0}</span>g sugar</span>
            </div>
            {entry.notes && <p className="text-sm text-gray-600 italic mt-1">Notes: {entry.notes}</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-red-500 hover:bg-red-100 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const ExerciseCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-purple-100 rounded-full h-fit"><Activity className={`${iconProps} text-purple-600`} /></div>
        <div className="flex-1">
            {/* THIS IS THE FIX: 'entry.type' now correctly refers to "Running", "Walking", etc. */}
            <p className="font-semibold text-gray-800">{entry.type}</p> 
            <p className="text-xl font-bold text-purple-700">{entry.duration} <span className="text-lg text-gray-500">min</span></p>
            <p className="text-sm text-gray-600">{entry.caloriesBurned} kcal burned • {entry.intensity} intensity</p>
            {entry.notes && <p className="text-sm text-gray-600 italic mt-1">Notes: {entry.notes}</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-red-500 hover:bg-red-100 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const HydrationCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-cyan-100 rounded-full h-fit"><Droplet className={`${iconProps} text-cyan-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">Logged Water</p>
            <p className="text-2xl font-bold text-cyan-700">{entry.amount} <span className="text-lg text-gray-500">mL</span></p>
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-red-500 hover:bg-red-100 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const ImageScanCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-green-100 rounded-full h-fit"><Camera className={`${iconProps} text-green-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">Image Scan: {entry.title}</p>
            <p className="text-sm text-gray-600">Identified {entry.foodItems?.length || 0} food items.</p>
            {entry.goal_selected && (
                <p className="text-xs font-medium text-green-800 bg-green-100 px-2 py-1 rounded-full mt-2 w-fit">
                    Applied to Goals
                </p>
            )}
            {entry.overallSummaryForDiabetics && <p className="text-sm text-gray-600 italic mt-1">Summary: {entry.overallSummaryForDiabetics.slice(0, 100)}...</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-red-500 hover:bg-red-100 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);

const BadgeCard = ({ entry }) => (
    <div className="bg-gradient-to-r from-yellow-50 to-amber-100 p-4 rounded-xl shadow-sm border border-yellow-200 flex gap-4">
        <div className="p-2 bg-yellow-400 rounded-full h-fit"><Trophy className={`${iconProps} text-white`} /></div>
        <div className="flex-1">
            <p className="font-bold text-yellow-800">Challenge Complete!</p>
            <p className="text-lg font-semibold text-yellow-900">{entry.title}</p>
            <p className="text-sm text-yellow-700">You earned a new badge.</p>
        </div>
    </div>
);

const SymptomCard = ({ entry, onDelete }) => (
    <div className={cardBaseClass}>
        <div className="p-2 bg-red-100 rounded-full h-fit"><ShieldAlert className={`${iconProps} text-red-600`} /></div>
        <div className="flex-1">
            <p className="font-semibold text-gray-800">Symptom Logged</p>
            <p className="text-xl font-bold text-red-700">{entry.name}</p>
            <p className="text-sm text-gray-600">Severity: {entry.severity}</p>
            {entry.notes && <p className="text-sm text-gray-600 italic mt-1">Notes: {entry.notes}</p>}
        </div>
        <button onClick={() => onDelete(entry)} className="p-2 text-red-500 hover:bg-red-100 rounded-full h-fit"><Trash2 className="w-4 h-4" /></button>
    </div>
);


// --- Main History Page Component ---
const HistoryPage = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);
    const [loading, setLoading] = useState(true);
    
    // State for ALL data
    const [allData, setAllData] = useState({
        glucose: [], food: [], exercise: [], hydration: [], imageScans: [], badges: [], symptoms: []
    });

    // State for Filters
    const [dateFilter, setDateFilter] = useState('7days'); // '7days', '30days', 'all'
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilters, setTypeFilters] = useState({
        glucose: true, food: true, exercise: true, hydration: true, imageScans: true, badges: true, symptoms: true
    });

    // Fetches all data streams
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false);
            return;
        }
        setLoading(true);

        const collections = {
            glucose: 'glucoseReadings',
            food: 'foodEntries',
            exercise: 'exerciseEntries',
            hydration: 'hydrationEntries',
            imageScans: 'imageAnalysisHistory',
            badges: 'completedBadges',
            symptoms: 'symptomEntries' // Assuming this path from other files
        };

        const unsubs = Object.entries(collections).map(([key, path]) => {
            const q = query(collection(db, `users/${userId}/${path}`), orderBy(key === 'badges' ? 'completedAt' : 'timestamp', 'desc'));
            
            // THIS IS THE FIX: 'dataType: key' doesn't overwrite 'entry.type'
            return onSnapshot(q, (snapshot) => {
                const data = snapshot.docs.map(doc => ({ 
                    id: doc.id, 
                    dataType: key, // Inject the type here (e.g., 'glucose', 'exercise')
                    ...doc.data() 
                }));
                setAllData(prev => ({ ...prev, [key]: data }));
            }, (error) => {
                console.error(`Error fetching ${key}:`, error);
            });
        });

        setLoading(false);
        return () => unsubs.forEach(unsub => unsub());
    }, [db, userId, isAuthenticated]);

    // Deletes an entry from its specific collection
    const handleDelete = async (entry) => {
        if (!entry.id || !entry.dataType) return;

        let collectionPath;
        // Use 'dataType' to find the correct collection
        switch (entry.dataType) {
            case 'glucose': collectionPath = `users/${userId}/glucoseReadings`; break;
            case 'food': collectionPath = `users/${userId}/foodEntries`; break;
            case 'exercise': collectionPath = `users/${userId}/exerciseEntries`; break;
            case 'hydration': collectionPath = `users/${userId}/hydrationEntries`; break;
            case 'imageScans': collectionPath = `users/${userId}/imageAnalysisHistory`; break;
            case 'symptoms': collectionPath = `users/${userId}/symptomEntries`; break;
            default: return; // Can't delete badges
        }
        
        showCustomModal(`Are you sure you want to delete this ${entry.dataType} entry?`, async () => {
            try {
                await deleteDoc(doc(db, collectionPath, entry.id));
                showCustomModal(`${entry.dataType} entry deleted successfully!`);
            } catch (error) {
                console.error(`Error deleting entry:`, error);
                showCustomModal(`Failed to delete entry. Please try again.`);
            }
        });
    };

    // --- *** START: REFACTORED DATA PIPELINE *** ---

    // 1. Base data: Filtered by Date and Type. This is for the DASHBOARD.
    const baseFilteredData = useMemo(() => {
        const combined = Object.values(allData).flat();
        
        const normalized = combined.map(entry => ({
            ...entry,
            normalizedTimestamp: getNormalizedTimestamp(entry)
        }));

        const now = new Date();
        const filtered = normalized.filter(entry => {
            // Date Filter
            if (dateFilter !== 'all') {
                const days = dateFilter === '7days' ? 7 : 30;
                const interval = { start: startOfDay(subDays(now, days - 1)), end: endOfDay(now) };
                if (!isWithinInterval(entry.normalizedTimestamp, interval)) {
                    return false;
                }
            }
            
            // Type Filter
            if (!typeFilters[entry.dataType]) {
                return false;
            }
            return true;
        });
        return filtered;
    }, [allData, dateFilter, typeFilters]);

    // 2. Timeline data: Takes base data and filters by SEARCH. This is for the TIMELINE.
    const filteredTimeline = useMemo(() => {
        const lowerSearch = searchTerm.toLowerCase();

        const filtered = baseFilteredData.filter(entry => {
            // Search Filter
            if (searchTerm) {
                const searchString = [
                    entry.name, entry.item, entry.title, entry.notes, entry.type, entry.dataType, entry.value
                ].join(' ').toLowerCase();
                if (!searchString.includes(lowerSearch)) {
                    return false;
                }
            }
            return true;
        });

        // Sort
        return filtered.sort((a, b) => b.normalizedTimestamp.getTime() - a.normalizedTimestamp.getTime());
    }, [baseFilteredData, searchTerm]);

    // 3. Dashboard data: Takes base data and aggregates it. This is for the CHARTS & KPIs.
    const dashboardData = useMemo(() => {
        const data = baseFilteredData; // Uses base data, NOT timeline data
        const kpis = {
            avgGlucose: 0,
            totalCalories: 0, 
            totalCarbs: 0,
            totalExercise: 0,
            totalHydration: 0
        };

        const glucoseReadings = data.filter(e => e.dataType === 'glucose').map(e => e.value);
        if (glucoseReadings.length > 0) {
            kpis.avgGlucose = glucoseReadings.reduce((a, b) => a + b, 0) / glucoseReadings.length;
        }

        kpis.totalCarbs = data.filter(e => e.dataType === 'food').reduce((sum, e) => sum + (e.carbohydrates || 0), 0)
                         + data.filter(e => e.dataType === 'imageScans' && e.goal_selected).reduce((sum, e) => sum + e.foodItems.reduce((isum, i) => isum + (i.calculated_carbs || 0), 0), 0);
        
        kpis.totalCalories = data.filter(e => e.dataType === 'food').reduce((sum, e) => sum + (e.calories || 0), 0)
                         + data.filter(e => e.dataType === 'imageScans' && e.goal_selected).reduce((sum, e) => sum + e.foodItems.reduce((isum, i) => isum + (i.calculated_calories || 0), 0), 0);

        kpis.totalExercise = data.filter(e => e.dataType === 'exercise').reduce((sum, e) => sum + (e.duration || 0), 0);
        kpis.totalHydration = data.filter(e => e.dataType === 'hydration').reduce((sum, e) => sum + (e.amount || 0), 0);
        
        const dailyData = {};
        data.forEach(entry => {
            const date = format(entry.normalizedTimestamp, 'yyyy-MM-dd');
            if (!dailyData[date]) {
                dailyData[date] = { date, glucose: [], calories: 0, carbs: 0, exercise: 0, hydration: 0 };
            }
            if (entry.dataType === 'glucose') {
                dailyData[date].glucose.push(entry.value);
            } else if (entry.dataType === 'food') {
                dailyData[date].calories += (entry.calories || 0);
                dailyData[date].carbs += (entry.carbohydrates || 0);
            } else if (entry.dataType === 'imageScans' && entry.goal_selected) {
                dailyData[date].calories += entry.foodItems.reduce((isum, i) => isum + (i.calculated_calories || 0), 0);
                dailyData[date].carbs += entry.foodItems.reduce((isum, i) => isum + (i.calculated_carbs || 0), 0);
            } else if (entry.dataType === 'exercise') {
                dailyData[date].exercise += (entry.duration || 0);
            } else if (entry.dataType === 'hydration') {
                dailyData[date].hydration += (entry.amount || 0);
            }
        });

        const chartData = Object.values(dailyData).map(day => ({
            ...day,
            glucose: day.glucose.length ? day.glucose.reduce((a, b) => a + b, 0) / day.glucose.length : null,
            date: format(parseISO(day.date), 'MM/dd') // Format for chart
        })).sort((a, b) => a.date.localeCompare(b.date)); // Sort by formatted date

        return { kpis, chartData };
    }, [baseFilteredData]);

    // --- *** END: REFACTORED DATA PIPELINE *** ---

    // CSV Export Handler
    const handleExportCSV = () => {
        const data = filteredTimeline; // Export is based on the filtered timeline
        if (data.length === 0) {
            showCustomModal("No data to export.");
            return;
        }
        
        const headers = ["Timestamp", "Type", "Details", "Value", "Unit", "Notes"];
        const rows = data.map(entry => {
            const ts = entry.normalizedTimestamp.toLocaleString();
            switch (entry.dataType) {
                case 'glucose': return [ts, 'Glucose', `Reading`, entry.value, 'mg/dL', entry.notes];
                case 'food': return [ts, 'Food', `${entry.name} (${entry.mealType})`, entry.carbohydrates, 'g carbs', entry.notes];
                case 'exercise': return [ts, 'Exercise', `${entry.type} (${entry.intensity})`, entry.duration, 'min', entry.notes];
                case 'hydration': return [ts, 'Hydration', 'Water', entry.amount, 'mL', ''];
                case 'imageScans': return [ts, 'Image Scan', entry.title, entry.foodItems?.length, 'items', entry.overallSummaryForDiabetics];
                case 'badges': return [ts, 'Badge', entry.title, '', '', ''];
                case 'symptoms': return [ts, 'Symptom', entry.name, entry.severity, '', entry.notes];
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
        return (
            <div className="flex items-center justify-center p-8">
                <Loader2 className="animate-spin text-blue-500 w-8 h-8" />
                <p className="ml-2 text-gray-600">Loading comprehensive history...</p>
            </div>
        );
    }
    
    return (
        <div className="space-y-6 max-w-7xl mx-auto p-4">
            <h2 className="text-3xl font-bold text-gray-800 mb-6 text-center">Comprehensive History</h2>

            {/* --- Filter Controls --- */}
            <div className="bg-white p-4 rounded-xl shadow-md border space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Date Filter */}
                    <div className="flex flex-col">
                        <label className="text-sm font-medium text-gray-600 mb-1">Date Range</label>
                        <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} className="p-2 border rounded-md">
                            <option value="7days">Last 7 Days</option>
                            <option value="30days">Last 30 Days</option>
                            <option value="all">All Time</option>
                        </select>
                    </div>
                    {/* Search Filter */}
                    <div className="flex flex-col">
                        <label className="text-sm font-medium text-gray-600 mb-1">Search Timeline</label>
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                placeholder="Search by name, notes, type..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="pl-10 pr-4 py-2 border rounded-md w-full"
                            />
                        </div>
                    </div>
                    {/* Export Button */}
                    <div className="flex flex-col">
                         <label className="text-sm font-medium text-gray-600 mb-1">Actions</label>
                        <button
                            onClick={handleExportCSV}
                            className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                        >
                            <Download className="w-5 h-5" />
                            Export Filtered CSV
                        </button>
                    </div>
                </div>
                {/* Type Filters */}
                <div>
                    <label className="text-sm font-medium text-gray-600 mb-2 block">Filter by Type</label>
                    <div className="flex flex-wrap gap-2">
                        {Object.keys(typeFilters).map(key => (
                            <button
                                key={key}
                                onClick={() => setTypeFilters(prev => ({ ...prev, [key]: !prev[key] }))}
                                className={`px-3 py-1 rounded-full text-sm font-medium border
                                    ${typeFilters[key] 
                                        ? 'bg-blue-600 text-white border-blue-600' 
                                        : 'bg-white text-gray-700 hover:bg-gray-50'
                                    }`}
                            >
                                {key.charAt(0).toUpperCase() + key.slice(1).replace("Scans", " Scans")}
                            </button>
                        ))}
                    </div>
                </div>
            </div>

            {/* --- NEW, REDESIGNED DASHBOARD --- */}
            <div className="bg-white p-6 rounded-xl shadow-md border">
                <h3 className="text-2xl font-semibold text-gray-800 mb-4">Dashboard for Filtered Period</h3>
                {/* KPIs - Now with 5 columns */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                    <StatCard title="Avg. Glucose" value={dashboardData.kpis.avgGlucose.toFixed(1)} unit="mg/dL" />
                    <StatCard title="Total Calories" value={dashboardData.kpis.totalCalories.toFixed(0)} unit="kcal" />
                    <StatCard title="Total Carbs" value={dashboardData.kpis.totalCarbs.toFixed(0)} unit="g" />
                    <StatCard title="Total Exercise" value={dashboardData.kpis.totalExercise.toFixed(0)} unit="min" />
                    <StatCard title="Total Hydration" value={dashboardData.kpis.totalHydration.toFixed(0)} unit="mL" />
                </div>
                
                {/* Charts - Now 3 separate charts */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-6">
                    <GlucoseTrendChart data={dashboardData.chartData} />
                    <NutritionTrendChart data={dashboardData.chartData} />
                    <ActivityTrendChart data={dashboardData.chartData} />
                </div>
            </div>

            {/* --- Combined Activity Timeline --- */}
            <div>
                <h3 className="text-2xl font-semibold text-gray-800 mb-4">Activity Timeline</h3>
                {filteredTimeline.length === 0 ? (
                    <div className="text-center py-10 bg-white rounded-2xl shadow-md border">
                        <p className="text-lg font-medium text-gray-600">No entries found</p>
                        <p className="text-sm text-gray-500 mt-1">Try adjusting your filters or adding new data.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {filteredTimeline.map((entry, index) => {
                            // Render a date separator when the day changes
                            const currentDate = format(entry.normalizedTimestamp, 'yyyy-MM-dd');
                            const prevDate = index > 0 ? format(filteredTimeline[index - 1].normalizedTimestamp, 'yyyy-MM-dd') : null;
                            const showDateHeader = currentDate !== prevDate;

                            return (
                                <React.Fragment key={entry.id || `${entry.dataType}-${index}`}>
                                    {showDateHeader && (
                                        <div className="sticky top-0 z-10 bg-gray-100 py-2 px-4 rounded-md shadow-sm">
                                            <h4 className="text-lg font-bold text-gray-800">
                                                {format(entry.normalizedTimestamp, 'EEEE, MMMM d, yyyy')}
                                            </h4>
                                        </div>
                                    )}
                                    <div className="flex gap-4">
                                        {/* MOBILE TWEAK: Timestamp width */}
                                        <div className="text-right text-sm text-gray-500 w-16 md:w-20 flex-shrink-0 pt-1">
                                            {format(entry.normalizedTimestamp, 'h:mm aa')}
                                        </div>
                                        <div className="flex-1">
                                            {(() => {
                                                // Use 'dataType' to route to the correct component
                                                switch (entry.dataType) {
                                                    case 'glucose': return <GlucoseCard entry={entry} onDelete={handleDelete} />;
                                                    case 'food': return <FoodCard entry={entry} onDelete={handleDelete} />;
                                                    case 'exercise': return <ExerciseCard entry={entry} onDelete={handleDelete} />;
                                                    case 'hydration': return <HydrationCard entry={entry} onDelete={handleDelete} />;
                                                    case 'imageScans': return <ImageScanCard entry={entry} onDelete={handleDelete} />;
                                                    case 'badges': return <BadgeCard entry={entry} />;
                                                    case 'symptoms': return <SymptomCard entry={entry} onDelete={handleDelete} />;
                                                    default: return <div className={cardBaseClass}>Unknown entry type</div>;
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

// --- NEW CHART COMPONENTS ---

const ChartContainer = ({ title, children }) => (
    // MOBILE TWEAK: Added min-h-[16rem] for better mobile chart rendering
    <div className="h-80 min-h-[16rem] bg-gray-50 p-4 rounded-lg border">
        <h4 className="font-semibold text-gray-700 text-center mb-4">{title}</h4>
        <ResponsiveContainer width="100%" height="100%">
            {children}
        </ResponsiveContainer>
    </div>
);

const GlucoseTrendChart = ({ data }) => (
    <ChartContainer title="Glucose Trend (Avg)">
        {/* MOBILE TWEAK: Adjusted margins for smaller screens */}
        <BarChart data={data} margin={{ top: 5, right: 10, left: -25, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" fontSize={10} />
            <YAxis fontSize={10} domain={['dataMin - 10', 'dataMax + 10']} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar  dataKey="glucose" fill="#3b82f6" name="Avg. Glucose (mg/dL)" />
        </BarChart>
    </ChartContainer>
);

const NutritionTrendChart = ({ data }) => (
    <ChartContainer title="Nutrition Trend">
        {/* MOBILE TWEAK: Adjusted margins for smaller screens */}
        <BarChart data={data} margin={{ top: 5, right: 10, left: -25, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" fontSize={10} />
            <YAxis fontSize={10} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="calories" fill="#ef4444" name="Calories (kcal)" />
            <Bar dataKey="carbs" fill="#f97316" name="Carbs (g)" />
        </BarChart>
    </ChartContainer>
);

const ActivityTrendChart = ({ data }) => (
    <ChartContainer title="Activity Trend">
        {/* MOBILE TWEAK: Adjusted margins for smaller screens */}
        <BarChart data={data} margin={{ top: 5, right: 10, left: -25, bottom: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="date" fontSize={10} />
            <YAxis fontSize={10} />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: '12px' }} />
            <Bar dataKey="exercise" fill="#8b5cf6" name="Exercise (min)" />
            <Bar dataKey="hydration" fill="#06b6d4" name="Hydration (mL)" />
        </BarChart>
    </ChartContainer>
);

// Helper for the KPI cards
const StatCard = ({ title, value, unit }) => (
    <div className="bg-gray-50 p-4 rounded-lg border border-gray-200">
        <p className="text-sm text-gray-600">{title}</p>
        {/* MOBILE TWEAK: Responsive text size */}
        <p className="text-xl md:text-2xl font-bold text-gray-900">
            {value} <span className="text-base font-normal text-gray-500">{unit}</span>
        </p>
    </div>
);

export default HistoryPage;