// GoalsPage.react.jsx
// Advanced, responsive Goals Dashboard for mobile & desktop
// Features:
// - Firebase user-scoped data (goals, glucose, food, exercise)
// - Real-time listeners with onSnapshot
// - Add / Edit / Pause / Delete goals
// - AI heuristic suggestions (local) with rationale and stored insights placeholder
// - Responsive design with Tailwind (mobile-first)
// - Recharts visuals (responsive) and Framer Motion micro-interactions
// - Progress circles and bars, weekly overview charts

/*
  Install required packages:
  npm install recharts framer-motion lucide-react react-circular-progressbar
  (and firebase if not already installed)

  Make sure TailwindCSS is configured in your project.
  This component expects AppContext to provide { db, userId, isAuthenticated }.
*/

import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, onSnapshot, addDoc, deleteDoc, doc, where, getDocs, updateDoc } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Trash2, Target, Edit2, PauseCircle, Play, Zap, ArrowUpRight } from 'lucide-react';
import { motion } from 'framer-motion';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area } from 'recharts';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

const DEFAULT_PLACEHOLDER = '—';

const GoalsPage = ({ showCustomModal }) => {
  const { db, userId, isAuthenticated } = useContext(AppContext);

  const [goals, setGoals] = useState([]);
  const [data, setData] = useState({ glucose: [], food: [], exercise: [], imageHistory: [] });
  const [loading, setLoading] = useState(true);

  const [newGoalType, setNewGoalType] = useState('avgGlucose');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [editingGoal, setEditingGoal] = useState(null);
  const [suggesting, setSuggesting] = useState(false);

  const goalTypes = useMemo(() => ({
    avgGlucose: { title: '7-Day Avg Glucose', unit: 'mg/dL', lowerIsBetter: true, description: 'Keep your 7-day average glucose within a healthy range.' },
    dailyCarbs: { title: 'Daily Carbs', unit: 'g', lowerIsBetter: true, description: 'Track carbs to manage blood sugar.' },
    dailyCalories: { title: 'Daily Calories', unit: 'kcal', lowerIsBetter: true, description: 'Maintain a balanced calorie intake.' },
    dailySugars: { title: 'Daily Sugars', unit: 'g', lowerIsBetter: true, description: 'Limit added sugars for better health.' },
    weeklyExercise: { title: 'Weekly Exercise', unit: 'min', lowerIsBetter: false, description: 'Total exercise minutes per week.' },
  }), []);

  useEffect(() => {
    if (!db || !userId || !isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);

    const paths = {
      goals: `users/${userId}/goals`,
      glucose: `users/${userId}/glucoseReadings`,
      food: `users/${userId}/foodEntries`,
      exercise: `users/${userId}/exerciseEntries`,
      imageHistory: `users/${userId}/imageAnalysisHistory`,
    };

    const unsubscribers = [
      onSnapshot(collection(db, paths.goals), snapshot => setGoals(snapshot.docs.map(d => ({ id: d.id, ...d.data() })))),
      onSnapshot(collection(db, paths.glucose), snapshot => setData(prev => ({ ...prev, glucose: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.food), snapshot => setData(prev => ({ ...prev, food: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.exercise), snapshot => setData(prev => ({ ...prev, exercise: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.imageHistory), snapshot => setData(prev => ({ ...prev, imageHistory: snapshot.docs.map(d => d.data()) }))),
    ];

    setLoading(false);
    return () => unsubscribers.forEach(u => u());
  }, [db, userId, isAuthenticated]);

  // Utility helpers
  const todayISO = () => new Date().toISOString().slice(0, 10);
  
  const calculateCurrentValue = (goal) => {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const today = todayISO();

    switch (goal.type) {
      case 'avgGlucose': {
        const recent = data.glucose.filter(r => new Date(r.date) >= sevenDaysAgo).map(r => parseFloat(r.value) || 0);
        if (recent.length === 0) return 0;
        const sum = recent.reduce((a, b) => a + b, 0);
        return sum / recent.length;
      }
      case 'dailyCarbs': {
        const foodCarbs = data.food
            .filter(entry => entry.date === today)
            .reduce((sum, entry) => sum + (parseFloat(entry.carbohydrates) || 0), 0);
        
        const imageCarbs = data.imageHistory
            .filter(entry => entry.goal_selected && entry.timestamp?.startsWith(today))
            .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_carbs || 0), 0) || 0), 0);
        
        return foodCarbs + imageCarbs;
      }
      case 'dailyCalories': {
        const foodCalories = data.food
            .filter(entry => entry.date === today)
            .reduce((sum, entry) => sum + (parseFloat(entry.calories) || 0), 0);

        const imageCalories = data.imageHistory
            .filter(entry => entry.goal_selected && entry.timestamp?.startsWith(today))
            .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_calories || 0), 0) || 0), 0);
        
        return foodCalories + imageCalories;
      }
      case 'dailySugars': {
        const foodSugars = data.food
            .filter(entry => entry.date === today)
            .reduce((sum, entry) => sum + (parseFloat(entry.sugars) || 0), 0);
            
        const imageSugars = data.imageHistory
            .filter(entry => entry.goal_selected && entry.timestamp?.startsWith(today))
            .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.sugars_g || 0), 0) || 0), 0);
            
        return foodSugars + imageSugars;
      }
      case 'weeklyExercise': {
        const recentExercise = data.exercise.filter(e => new Date(e.date) >= sevenDaysAgo).map(e => parseFloat(e.duration || 0));
        return recentExercise.reduce((a, b) => a + b, 0);
      }
      default:
        return 0;
    }
  };


  const getSevenDayWindow = () => {
    const res = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); res.push(d.toISOString().slice(0,10));
    }
    return res;
  };

  const buildTrendData = (goal) => {
    const days = getSevenDayWindow();
    if (goal.type === 'avgGlucose') {
      return days.map(day => {
        const readings = data.glucose.filter(r => r.date === day).map(r => parseFloat(r.value||0));
        return { date: day.slice(5), value: readings.length ? (readings.reduce((a,b)=>a+b,0)/readings.length) : null };
      });
    }
    if (['dailyCarbs','dailyCalories','dailySugars'].includes(goal.type)) {
      const fieldMap = { dailyCarbs: 'carbohydrates', dailyCalories: 'calories', dailySugars: 'sugars' };
      const imageFieldMap = { dailyCarbs: 'calculated_carbs', dailyCalories: 'calculated_calories', dailySugars: 'sugars_g' };
      
      return days.map(day => {
        const foodTotal = data.food.filter(f => f.date === day).reduce((a,b) => a + (parseFloat(b[fieldMap[goal.type]]||0)), 0);
        const imageTotal = data.imageHistory
          .filter(e => e.goal_selected && e.timestamp?.startsWith(day))
          .reduce((total, entry) => total + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item[imageFieldMap[goal.type]] || 0), 0) || 0), 0);
        return { date: day.slice(5), value: foodTotal + imageTotal };
      });
    }
    if (goal.type === 'weeklyExercise') {
      return days.map(day => {
        const entries = data.exercise.filter(e => e.date === day).map(e => parseFloat(e.duration||0));
        return { date: day.slice(5), value: entries.length ? entries.reduce((a,b)=>a+b,0) : 0 };
      });
    }
    return days.map(day => ({ date: day.slice(5), value: null }));
  };

  // Simple local AI heuristic suggestion
  const suggestGoalTarget = async (type) => {
    setSuggesting(true);
    try {
      if (type === 'avgGlucose') {
        const recent = data.glucose.filter(r => new Date(r.date) >= new Date(Date.now() - 7*24*3600*1000)).map(r => parseFloat(r.value||0));
        const avg = recent.length ? Math.round(recent.reduce((a,b)=>a+b,0)/recent.length) : 120;
        const suggested = Math.max(80, Math.round(avg * 0.95));
        setSuggesting(false);
        return { suggested, rationale: `Based on ${recent.length || 7} recent readings (avg ${avg}), a slightly lower target helps steady improvement.` };
      }
      if (type === 'weeklyExercise') {
        const recent = data.exercise.filter(e => new Date(e.date) >= new Date(Date.now() - 7*24*3600*1000)).map(e=>parseFloat(e.duration||0));
        const sum = recent.reduce((a,b)=>a+b,0);
        const suggested = Math.max(90, Math.round(sum * 1.25));
        setSuggesting(false);
        return { suggested, rationale: `You logged ${sum} min last week — increasing by 25% is a good progression.` };
      }
      if (type === 'dailyCalories') {
        const last = getSevenDayWindow().map(d => data.food.filter(f=>f.date===d).map(f=>parseFloat(f.calories||0)).reduce((a,b)=>a+b,0));
        const nums = last.filter(n=>n>0);
        const median = nums.length ? nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)] : 2000;
        const suggested = Math.round(median * 0.95);
        setSuggesting(false);
        return { suggested, rationale: `Based on recent daily totals, ~${Math.round(median*0.95)} kcal is a modest reduction suggestion.` };
      }
      setSuggesting(false);
      return { suggested: null, rationale: 'Not enough data to make a suggestion.' };
    } catch (err) {
      setSuggesting(false);
      return { suggested: null, rationale: 'Error generating suggestion.' };
    }
  };

  const handleSetGoal = async (e) => {
    e.preventDefault();
    if (!newGoalTarget || isNaN(parseFloat(newGoalTarget)) || parseFloat(newGoalTarget) <= 0) {
      showCustomModal('Please enter a valid positive target.');
      return;
    }
    const goalsCollectionRef = collection(db, `users/${userId}/goals`);
    
    try {
      if (editingGoal) {
        await updateDoc(doc(db, `users/${userId}/goals`, editingGoal.id), { targetValue: parseFloat(newGoalTarget), updatedAt: new Date().toISOString() });
        showCustomModal('Goal updated.');
        setEditingGoal(null);
      } else {
        const q = query(goalsCollectionRef, where('type','==',newGoalType));
        const existing = await getDocs(q);
        if (!existing.empty) { showCustomModal('Goal type already exists. Edit or delete the existing one.'); return; }
        const newGoal = { type: newGoalType, title: goalTypes[newGoalType].title, targetValue: parseFloat(newGoalTarget), unit: goalTypes[newGoalType].unit, lowerIsBetter: goalTypes[newGoalType].lowerIsBetter, active: true, createdAt: new Date().toISOString() };
        await addDoc(goalsCollectionRef, newGoal);
        showCustomModal('Goal created.');
      }
      setNewGoalTarget('');
    } catch (err) { console.error(err); showCustomModal('Failed to save goal.'); }
  };

  const toggleGoalActive = async (g) => {
    try {
      await updateDoc(doc(db, `users/${userId}/goals`, g.id), { active: !g.active, updatedAt: new Date().toISOString() });
      showCustomModal(g.active ? 'Goal paused.' : 'Goal resumed.');
    } catch (err) { console.error(err); showCustomModal('Could not update goal.'); }
  };

  const handleDeleteGoal = (id) => {
    showCustomModal('Are you sure you want to delete this goal?', async ()=>{
      try { await deleteDoc(doc(db, `users/${userId}/goals`, id)); showCustomModal('Goal deleted.'); } catch(err){ console.error(err); showCustomModal('Delete failed.'); }
    });
  };

  // Small UI components
  const TrendMini = ({ goal }) => {
    const dataTrend = buildTrendData(goal).map(d => ({ ...d, value: d.value || 0 }));
    return (
      <div className="w-28 h-16">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={dataTrend}>
            <Area dataKey="value" stroke="#3b82f6" fillOpacity={0.2} fill="#3b82f6" />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  };

  if (loading) return <div className="flex justify-center p-8"><Loader2 className="animate-spin w-8 h-8 text-blue-500" /></div>;

  // Weekly overview aggregated data
  const sevenDays = getSevenDayWindow();
  
  const weeklyCalories = sevenDays.map(day => {
    const foodTotal = data.food
        .filter(f => f.date === day)
        .reduce((sum, f) => sum + (parseFloat(f.calories) || 0), 0);
    const imageTotal = data.imageHistory
        .filter(e => e.goal_selected && e.timestamp?.startsWith(day))
        .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_calories || 0), 0) || 0), 0);
    return { date: day.slice(5), value: foodTotal + imageTotal };
  });

  const weeklyCarbs = sevenDays.map(day => {
    const foodTotal = data.food
        .filter(f => f.date === day)
        .reduce((sum, f) => sum + (parseFloat(f.carbohydrates) || 0), 0);
    const imageTotal = data.imageHistory
        .filter(e => e.goal_selected && e.timestamp?.startsWith(day))
        .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_carbs || 0), 0) || 0), 0);
    return { date: day.slice(5), value: foodTotal + imageTotal };
  });

  const weeklySugars = sevenDays.map(day => {
    const foodTotal = data.food
        .filter(f => f.date === day)
        .reduce((sum, f) => sum + (parseFloat(f.sugars) || 0), 0);
    const imageTotal = data.imageHistory
        .filter(e => e.goal_selected && e.timestamp?.startsWith(day))
        .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.sugars_g || 0), 0) || 0), 0);
    return { date: day.slice(5), value: foodTotal + imageTotal };
  });
  
  const weeklyExercise = sevenDays.map(d=>({ date: d.slice(5), value: data.exercise.filter(e=>e.date===d).reduce((a,b)=>a+ (parseFloat(b.duration||0)),0) }));
  const glucoseTrend = sevenDays.map(d=>({ date: d.slice(5), value: (()=>{ const r=data.glucose.filter(g=>g.date===d).map(x=>parseFloat(x.value||0)); return r.length? Math.round(r.reduce((a,b)=>a+b,0)/r.length): null })() }));

  return (
    <div className="space-y-6 px-4 py-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-extrabold">Health Goals Dashboard</h1>
          <p className="text-sm text-gray-500">Personalized insights & weekly overview</p>
        </div>
        <div className="hidden sm:flex items-center gap-4">
          <div className="text-xs text-gray-500">Entries</div>
          <div className="text-sm font-semibold">G:{data.glucose.length} • F:{data.food.length} • E:{data.exercise.length}</div>
        </div>
      </div>

      {/* Top summary cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col items-start">
          <div className="text-xs text-gray-400">Avg Glucose (7d)</div>
          <div className="flex items-center gap-3 mt-2">
            <div className="w-12 h-12">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={glucoseTrend.map(d=>({ ...d, value: d.value||0 }))}>
                  <Line dataKey="value" stroke="#ef4444" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div>
              <div className="text-lg font-semibold">{(data.glucose.length? Math.round(data.glucose.map(g=>parseFloat(g.value||0)).reduce((a,b)=>a+b,0)/data.glucose.length): DEFAULT_PLACEHOLDER)}</div>
              <div className="text-xs text-gray-400">mg/dL</div>
            </div>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col">
          <div className="text-xs text-gray-400">Weekly Exercise</div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold">{weeklyExercise.reduce((a,b)=>a+b.value,0)} min</div>
              <div className="text-xs text-gray-400">last 7 days</div>
            </div>
            <div className="w-12 h-12"><ProgressMini value={Math.min(100, Math.round((weeklyExercise.reduce((a,b)=>a+b.value,0)/150)*100))} /></div>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col">
          <div className="text-xs text-gray-400">Calories (7d avg)</div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold">{Math.round(weeklyCalories.reduce((a,b)=>a+b.value,0)/7)||0}</div>
              <div className="text-xs text-gray-400">kcal/day</div>
            </div>
            <div className="w-12 h-12"><ProgressMini value={Math.min(100, Math.round(((weeklyCalories.reduce((a,b)=>a+b.value,0)/7)/2500)*100))} /></div>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col">
          <div className="text-xs text-gray-400">Carbs (7d avg)</div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold">{Math.round(weeklyCarbs.reduce((a,b)=>a+b.value,0)/7)||0}</div>
              <div className="text-xs text-gray-400">g/day</div>
            </div>
            <div className="w-12 h-12"><ProgressMini value={Math.min(100, Math.round(((weeklyCarbs.reduce((a,b)=>a+b.value,0)/7)/300)*100))} /></div>
          </div>
        </motion.div>
      </div>

      {/* Goals grid and form */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 space-y-4">
          {goals.length === 0 ? (
            <div className="bg-white p-6 rounded-lg text-center text-gray-500">No goals set. Use the right panel to add one.</div>
          ) : (
            <div className="space-y-3">
              {goals.map(goal => {
                const currentValue = calculateCurrentValue(goal) || 0;
                const progress = goal.targetValue > 0 ? (currentValue / goal.targetValue) * 100 : 0;
                const isExceeded = goal.lowerIsBetter && currentValue > goal.targetValue;
                const progressColor = isExceeded ? 'bg-red-500' : ((!goal.lowerIsBetter && progress>=100) || (goal.lowerIsBetter && progress<=100 && currentValue>0)) ? 'bg-green-500' : 'bg-blue-500';
                return (
                  <motion.div layout key={goal.id} className="bg-white p-4 rounded-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold">{goal.title}</h4>
                          <div className="text-xs text-gray-400">{goalTypes[goal.type]?.description}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={()=>{ setEditingGoal(goal); setNewGoalType(goal.type); setNewGoalTarget(String(goal.targetValue)); }} className="p-1 text-gray-500" title="Edit"><Edit2 className="w-4 h-4"/></button>
                          <button onClick={()=>toggleGoalActive(goal)} className="p-1 text-gray-500" title={goal.active?'Pause':'Resume'}>{goal.active?<PauseCircle className="w-4 h-4"/>:<Play className="w-4 h-4"/>}</button>
                          <button onClick={()=>handleDeleteGoal(goal.id)} className="p-1 text-red-500" title="Delete"><Trash2 className="w-4 h-4"/></button>
                        </div>
                      </div>

                      <div className="mt-3 sm:flex sm:items-center sm:gap-4">
                        <div className="flex items-center gap-4">
                          <div className="w-24 h-24">
                            <CircularProgressbar value={Math.min(Math.max(progress,0),100)} text={`${Math.min(Math.max(progress,0),100).toFixed(0)}%`} styles={buildStyles({ pathColor: progressColor.includes('red')? '#ef4444' : progressColor.includes('green')? '#10b981' : '#3b82f6', textSize: '18px' })} />
                          </div>
                          <div>
                            <div className="text-sm text-gray-600">Current</div>
                            <div className="font-semibold text-lg">{currentValue? currentValue.toFixed(1) : DEFAULT_PLACEHOLDER} {goal.unit}</div>
                            <div className="text-xs text-gray-400">Target: {goal.lowerIsBetter? '< ' : ''}{goal.targetValue} {goal.unit}</div>
                          </div>
                        </div>

                        <div className="mt-3 sm:mt-0 flex-1 flex items-center justify-between">
                          <TrendMini goal={goal} />
                          <div className="text-right text-xs text-gray-500">
                            {isExceeded && <div className="text-red-600">Exceeded</div>}
                            {!isExceeded && progress>=100 && !goal.lowerIsBetter && <div className="text-green-600">Achieved</div>}
                            <div className="mt-1">{Math.min(Math.max(progress,0),100).toFixed(0)}%</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white p-4 rounded-lg shadow-sm">
          <h3 className="font-semibold mb-3">Add / Update Goal</h3>
          <form onSubmit={handleSetGoal} className="space-y-3">
            <div>
              <label className="text-xs text-gray-600">Goal Type</label>
              <select value={newGoalType} onChange={e=>setNewGoalType(e.target.value)} className="mt-1 block w-full border border-gray-200 rounded-md p-2">
                {Object.entries(goalTypes).map(([k,v])=> <option key={k} value={k}>{v.title}</option>)}
              </select>
            </div>

            <div>
              <label className="text-xs text-gray-600">Target ({goalTypes[newGoalType].unit})</label>
              <div className="flex gap-2">
                <input value={newGoalTarget} onChange={e=>setNewGoalTarget(e.target.value)} type="number" className="mt-1 block w-full border border-gray-200 rounded-md p-2" />
                <button type="button" onClick={async ()=>{
                  const res = await suggestGoalTarget(newGoalType);
                  if (res.suggested) setNewGoalTarget(String(res.suggested));
                  showCustomModal(res.rationale);
                }} className="px-3 py-2 bg-indigo-600 text-white rounded-md flex items-center gap-2"><Zap className="w-4 h-4"/>Suggest</button>
              </div>
              <p className="text-xs text-gray-400 mt-1">Click Suggest to auto-fill a smart target based on recent data.</p>
            </div>

            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-md flex items-center justify-center gap-2"><Target className="w-4 h-4"/>{editingGoal? 'Update' : 'Set'}</button>
              {editingGoal && <button type="button" onClick={()=>{ setEditingGoal(null); setNewGoalTarget(''); }} className="px-3 py-2 border rounded-md">Cancel</button>}
            </div>

            <div className="mt-3 text-xs text-gray-500">
              Quick: {data.glucose.length} glucose • {data.food.length} food • {data.exercise.length} exercise entries
            </div>
          </form>

          <div className="mt-4 border-t pt-3">
            <h4 className="text-sm font-semibold">AI Insight (sample)</h4>
            <div className="text-xs text-gray-500 mt-2">Use the Suggest button to receive a short rationale for suggested targets. For stronger personalization, integrate a backend LLM to call securely.</div>
          </div>
        </div>
      </div>

      {/* Weekly charts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <ChartCard title="Calories (7d)" data={weeklyCalories} dataKey="value" color="#8b44efff" />
        <ChartCard title="Carbs (7d)" data={weeklyCarbs} dataKey="value" color="#44efa8ff" />
        <ChartCard title="Sugars (7d)" data={weeklySugars} dataKey="value" color="#f97316" />
        <ChartCard title="Exercise (7d)" data={weeklyExercise} dataKey="value" color="#ef44e1ff" />
      </div>

      {/* Footer action */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-gray-500">Tip: Keep adding food & exercise entries to get better suggestions.</div>
        <button onClick={()=>showCustomModal('Export to PDF coming soon (example).')} className="text-sm text-indigo-600 flex items-center gap-2"><ArrowUpRight className="w-4 h-4"/>Export</button>
      </div>
    </div>
  );
};

// Small helper components used inside the file (kept local for single-file simplicity)
const ProgressMini = ({ value=0 }) => (
  <div className="w-10 h-10">
    <CircularProgressbar value={value} text={`${Math.round(value)}%`} styles={buildStyles({ textSize: '32px', pathColor: '#3b82f6' })} />
  </div>
);

const ChartCard = ({ title, data, dataKey, color }) => (
  <div className="bg-white p-4 rounded-lg shadow-sm">
    <div className="flex items-center justify-between">
      <div className="text-sm font-semibold">{title}</div>
      <div className="text-xs text-gray-400">7 days</div>
    </div>
    <div className="h-36 mt-3">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis dataKey="date" />
          <YAxis />
          <Tooltip />
          <Bar dataKey={dataKey} fill={color} radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  </div>
);

export default GoalsPage;