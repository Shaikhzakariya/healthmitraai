// src/pages/ReportsPage.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Calendar, Droplet, Flame, Wheat, Activity, Download } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, Legend, BarChart, Bar, XAxis, YAxis } from 'recharts';

const ReportsPage = ({ showCustomModal }) => {
    const { db, userId, isAuthenticated } = useContext(AppContext);

    const [loading, setLoading] = useState(true);
    const [glucoseData, setGlucoseData] = useState([]);
    const [foodData, setFoodData] = useState([]);
    const [exerciseData, setExerciseData] = useState([]);
    const [timeRange, setTimeRange] = useState(7); // 7, 30, 90 days

    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false);
            return;
        }

        const now = new Date();
        const startDate = new Date();
        startDate.setDate(now.getDate() - timeRange);
        const startISO = startDate.toISOString();

        const paths = {
            glucose: `users/${userId}/glucoseReadings`,
            food: `users/${userId}/foodEntries`,
            exercise: `users/${userId}/exerciseEntries`,
        };

        const qGlucose = query(collection(db, paths.glucose), where('timestamp', '>=', startISO));
        const qFood = query(collection(db, paths.food), where('timestamp', '>=', startISO));
        const qExercise = query(collection(db, paths.exercise), where('timestamp', '>=', startISO));

        const unsubs = [
            onSnapshot(qGlucose, snap => setGlucoseData(snap.docs.map(d => d.data()))),
            onSnapshot(qFood, snap => setFoodData(snap.docs.map(d => d.data()))),
            onSnapshot(qExercise, snap => setExerciseData(snap.docs.map(d => d.data()))),
        ];
        
        setLoading(false);
        return () => unsubs.forEach(unsub => unsub());
    }, [db, userId, isAuthenticated, timeRange]);

    const processedData = useMemo(() => {
        // Glucose Time in Range Constants (standard values)
        const GLUCOSE_LOW = 70;
        const GLUCOSE_HIGH = 180;
        
        let lowCount = 0;
        let normalCount = 0;
        let highCount = 0;

        glucoseData.forEach(r => {
            const val = parseFloat(r.value);
            if (val < GLUCOSE_LOW) lowCount++;
            else if (val > GLUCOSE_HIGH) highCount++;
            else normalCount++;
        });

        const totalReadings = glucoseData.length;
        const timeInRangeData = totalReadings > 0 ? [
            { name: 'Low (<70)', value: Math.round((lowCount / totalReadings) * 100) },
            { name: 'Normal (70-180)', value: Math.round((normalCount / totalReadings) * 100) },
            { name: 'High (>180)', value: Math.round((highCount / totalReadings) * 100) },
        ] : [];
        const COLORS = ['#f59e0b', '#10b981', '#ef4444'];

        // Averages
        const avgGlucose = totalReadings > 0 ? (glucoseData.reduce((sum, r) => sum + parseFloat(r.value), 0) / totalReadings).toFixed(1) : 'N/A';
        const avgCalories = foodData.length > 0 ? (foodData.reduce((sum, f) => sum + (f.calories || 0), 0) / timeRange).toFixed(0) : 'N/A';
        const avgCarbs = foodData.length > 0 ? (foodData.reduce((sum, f) => sum + (f.carbohydrates || 0), 0) / timeRange).toFixed(0) : 'N/A';
        const avgExercise = exerciseData.length > 0 ? (exerciseData.reduce((sum, e) => sum + (e.duration || 0), 0) / timeRange).toFixed(0) : 'N/A';
        
        // Meal Time Glucose Averages
        const mealTimeAverages = ['Breakfast (6-9am)', 'Lunch (12-3pm)', 'Dinner (6-9pm)'].map(meal => {
            const [start, end] = meal.includes('Breakfast') ? [6, 9] : meal.includes('Lunch') ? [12, 15] : [18, 21];
            const readings = glucoseData.filter(r => {
                const hour = new Date(r.timestamp).getHours();
                return hour >= start && hour < end;
            });
            const avg = readings.length > 0 ? (readings.reduce((sum, r) => sum + parseFloat(r.value), 0) / readings.length).toFixed(1) : 0;
            return { name: meal.split(' ')[0], average: parseFloat(avg) };
        });

        return { timeInRangeData, COLORS, avgGlucose, avgCalories, avgCarbs, avgExercise, mealTimeAverages };
    }, [glucoseData, foodData, exerciseData, timeRange]);

    if (loading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin w-8 h-8 text-blue-500" /></div>;

    return (
        <div className="space-y-1 px-1 py-1 max-w-7xl mx-auto">
            {/* Header & Controls */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                    <p className="text-xl font-extrabold">Health Reports & Insights</p>
                </div>
                <div className="flex items-center gap-4">
                    <select value={timeRange} onChange={e => setTimeRange(Number(e.target.value))} className="p-2 border rounded-md bg-white">
                        <option value={7}>Last 7 Days</option>
                        <option value={30}>Last 30 Days</option>
                        <option value={90}>Last 90 Days</option>
                    </select>
                    <button onClick={() => showCustomModal('PDF Export coming soon!')} className="p-2 bg-blue-600 text-white rounded-md flex items-center gap-2">
                        <Download className="w-4 h-4" /> Export
                    </button>
                </div>
            </div>

            {/* Averages Summary */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <StatCard icon={<Droplet />} title="Avg. Glucose" value={processedData.avgGlucose} unit="mg/dL" />
                <StatCard icon={<Flame />} title="Avg. Daily Cals" value={processedData.avgCalories} unit="kcal" />
                <StatCard icon={<Wheat />} title="Avg. Daily Carbs" value={processedData.avgCarbs} unit="g" />
                <StatCard icon={<Activity />} title="Avg. Daily Exercise" value={processedData.avgExercise} unit="min" />
            </div>

            {/* Glucose Insights */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded-lg shadow-sm">
                    <h3 className="font-semibold mb-2">Glucose Time in Range</h3>
                    {processedData.timeInRangeData.length > 0 ? (
                        <div className="w-full h-64">
                            <ResponsiveContainer>
                                <PieChart>
                                    <Pie data={processedData.timeInRangeData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} label={p => `${p.value}%`}>
                                        {processedData.timeInRangeData.map((entry, index) => <Cell key={`cell-${index}`} fill={processedData.COLORS[index]} />)}
                                    </Pie>
                                    <Tooltip />
                                    <Legend />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    ) : <p className="text-center text-gray-500 py-8">No glucose data for this period.</p>}
                </div>
                <div className="bg-white p-4 rounded-lg shadow-sm">
                    <h3 className="font-semibold mb-2">Average Glucose by Meal Time</h3>
                    <div className="w-full h-64">
                         <ResponsiveContainer>
                            <BarChart data={processedData.mealTimeAverages} margin={{ top: 20, right: 20, bottom: 5, left: -10 }}>
                                <XAxis dataKey="name" />
                                <YAxis />
                                <Tooltip />
                                <Bar dataKey="average" fill="#8884d8" radius={[4, 4, 0, 0]} />
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
};

// Helper component for summary stats
const StatCard = ({ icon, title, value, unit }) => (
    <div className="bg-white p-4 rounded-lg shadow-sm">
        <div className="flex items-center text-gray-500 text-sm">{icon}<span className="ml-2">{title}</span></div>
        <div className="mt-2">
            <span className="text-2xl font-bold">{value}</span>
            <span className="text-sm text-gray-500 ml-1">{unit}</span>
        </div>
    </div>
);

export default ReportsPage;