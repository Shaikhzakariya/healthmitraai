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
// - New: Added dailyProtein and dailySugars goal types with full support
// - New: Enhanced suggestions for all goal types
// - New: 7-day avg for summary cards, added sugars and protein summary cards
// - New: Export to PDF implementation using jsPDF
// - New: Goal achievements tracking (simple streak counter)
// - New: Long-term trend chart (30-day overview)
// - New: Health Score overall progress card
// - New: Improved progress calculation for lowerIsBetter goals (gradual compliance %)
// - New: Enhanced achievement messaging with "Under by" / "Over by" details
// - New: Goals Completed counter and achievement badges system
// - New: Recent Achievements timeline
// - New: Goal Progress Pie Chart for distribution overview
// - New: Recommended Targets based on health guidelines
// - New: Monthly Summary Section with key metrics
// - New: Share Achievement Button (simple copy to clipboard)
// - Fix: Use setDoc with merge for achievements to create if not exists
// - Fix: Strict achievement check (no tolerance for completion - only exact <= or >=)
// - Fix: Badge display based on current achievement status, not historical records
// - Fix: Simplified messaging for achieved/non-achieved states
// - New: Achievements and badges only awarded for exact matches (isExact)
// - New: For achieved but not exact, show "On track - Under/Over by X" messaging
// - Fix: Goal Progress Distribution now shows "Exceeded" category for lowerIsBetter goals over target
// - Fix: Recent achievements now revoke if goal update makes exact match invalid for today
// - New: Badge levels: Bronze (1 consec), Silver (3+ consec), Gold (7+ consec exact days)
// - New: Improved edit UX: Highlight editing goal in form, auto-scroll to form on edit
// - New: Separate modal for editing goals on pen icon click – clear, dedicated UI for updates

/*
  Install required packages:
  npm install recharts framer-motion lucide-react react-circular-progressbar jspdf
  (and firebase if not already installed)

  Make sure TailwindCSS is configured in your project.
  This component expects AppContext to provide { db, userId, isAuthenticated }.
*/

import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { collection, query, onSnapshot, addDoc, deleteDoc, doc, where, getDocs, updateDoc, setDoc, arrayUnion, arrayRemove } from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { Loader2, Trash2, Target, Edit2, PauseCircle, Play, Zap, ArrowUpRight, Trophy, Award, BadgeCheck, Calendar, Share2, AlertCircle, CheckCircle2, X } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { ResponsiveContainer, LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, AreaChart, Area, PieChart, Pie, Cell, Legend } from 'recharts';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';
import jsPDF from 'jspdf';

const DEFAULT_PLACEHOLDER = '—';

const GoalsPage = ({ showCustomModal }) => {
  const { db, userId, isAuthenticated } = useContext(AppContext);

  const [goals, setGoals] = useState([]);
  const [data, setData] = useState({ glucose: [], food: [], exercise: [], imageHistory: [] });
  const [loading, setLoading] = useState(true);
  const [achievements, setAchievements] = useState([]); // New: Track achievements

  const [newGoalType, setNewGoalType] = useState('avgGlucose');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [suggesting, setSuggesting] = useState(false);

  // New: Edit modal states
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [editTarget, setEditTarget] = useState('');

  const formRef = useRef(null);

  const goalTypes = useMemo(() => ({
    avgGlucose: { title: '7-Day Avg Glucose', unit: 'mg/dL', lowerIsBetter: true, description: 'Keep your 7-day average glucose within a healthy range.', recommended: 100 },
    dailyCarbs: { title: 'Daily Carbs', unit: 'g', lowerIsBetter: true, description: 'Track carbs to manage blood sugar.', recommended: 250 },
    dailyCalories: { title: 'Daily Calories', unit: 'kcal', lowerIsBetter: true, description: 'Maintain a balanced calorie intake.', recommended: 2000 },
    dailySugars: { title: 'Daily Sugars', unit: 'g', lowerIsBetter: true, description: 'Limit added sugars for better health.', recommended: 25 },
    dailyProtein: { title: 'Daily Protein', unit: 'g', lowerIsBetter: false, description: 'Ensure adequate protein intake for muscle health.', recommended: 56 },
    weeklyExercise: { title: 'Weekly Exercise', unit: 'min', lowerIsBetter: false, description: 'Total exercise minutes per week.', recommended: 150 },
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
      achievements: `users/${userId}/achievements`, // New: Achievements collection
    };

    const unsubscribers = [
      onSnapshot(collection(db, paths.goals), snapshot => setGoals(snapshot.docs.map(d => ({ id: d.id, ...d.data() })))),
      onSnapshot(collection(db, paths.glucose), snapshot => setData(prev => ({ ...prev, glucose: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.food), snapshot => setData(prev => ({ ...prev, food: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.exercise), snapshot => setData(prev => ({ ...prev, exercise: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.imageHistory), snapshot => setData(prev => ({ ...prev, imageHistory: snapshot.docs.map(d => d.data()) }))),
      onSnapshot(collection(db, paths.achievements), snapshot => setAchievements(snapshot.docs.map(d => ({ id: d.id, ...d.data() })))), // New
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
      case 'dailyProtein': {
        const foodProtein = data.food
            .filter(entry => entry.date === today)
            .reduce((sum, entry) => sum + (parseFloat(entry.protein) || 0), 0);
            
        const imageProtein = data.imageHistory
            .filter(entry => entry.goal_selected && entry.timestamp?.startsWith(today))
            .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.protein_g || 0), 0) || 0), 0);
            
        return foodProtein + imageProtein;
      }
      case 'weeklyExercise': {
        const recentExercise = data.exercise.filter(e => new Date(e.date) >= sevenDaysAgo).map(e => parseFloat(e.duration || 0));
        return recentExercise.reduce((a, b) => a + b, 0);
      }
      default:
        return 0;
    }
  };

  const getNDaysWindow = (n) => {
    const res = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i); res.push(d.toISOString().slice(0,10));
    }
    return res;
  };

  const getSevenDayWindow = () => getNDaysWindow(7);

  const getThirtyDayWindow = () => getNDaysWindow(30);

  const getMonthlyWindow = () => getNDaysWindow(30); // Approx monthly

  const buildTrendData = (goal, days = 7) => {
    const windowDays = days === 7 ? getSevenDayWindow() : getThirtyDayWindow();
    if (goal.type === 'avgGlucose') {
      return windowDays.map(day => {
        const readings = data.glucose.filter(r => r.date === day).map(r => parseFloat(r.value||0));
        return { date: day.slice(5), value: readings.length ? (readings.reduce((a,b)=>a+b,0)/readings.length) : null };
      });
    }
    if (['dailyCarbs','dailyCalories','dailySugars','dailyProtein'].includes(goal.type)) {
      const fieldMap = { dailyCarbs: 'carbohydrates', dailyCalories: 'calories', dailySugars: 'sugars', dailyProtein: 'protein' };
      const imageFieldMap = { dailyCarbs: 'calculated_carbs', dailyCalories: 'calculated_calories', dailySugars: 'sugars_g', dailyProtein: 'protein_g' };
      
      return windowDays.map(day => {
        const foodTotal = data.food.filter(f => f.date === day).reduce((a,b) => a + (parseFloat(b[fieldMap[goal.type]]||0)), 0);
        const imageTotal = data.imageHistory
          .filter(e => e.goal_selected && e.timestamp?.startsWith(day))
          .reduce((total, entry) => total + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item[imageFieldMap[goal.type]] || 0), 0) || 0), 0);
        return { date: day.slice(5), value: foodTotal + imageTotal };
      });
    }
    if (goal.type === 'weeklyExercise') {
      return windowDays.map(day => {
        const entries = data.exercise.filter(e => e.date === day).map(e => parseFloat(e.duration||0));
        return { date: day.slice(5), value: entries.length ? entries.reduce((a,b)=>a+b,0) : 0 };
      });
    }
    return windowDays.map(day => ({ date: day.slice(5), value: null }));
  };

  // Simple streak calculation for logging consistency (consecutive days with relevant entries)
  const calculateStreak = (goal) => {
    const thirtyDays = getThirtyDayWindow();
    let streak = 0;
    for (let i = thirtyDays.length - 1; i >= 0; i--) {  // Start from today, go backward
      const day = thirtyDays[i];
      let hasData = false;

      if (goal.type.startsWith('daily')) {
        // For daily goals: Check for any food entry or image analysis that day
        const foodEntries = data.food.filter(f => f.date === day);
        const imageEntries = data.imageHistory.filter(e => e.goal_selected && e.timestamp?.startsWith(day));
        hasData = foodEntries.length > 0 || imageEntries.length > 0;
      } else if (goal.type === 'weeklyExercise') {
        // For weekly: Check if there's any exercise in the 7-day window ending on that day
        const weekStart = new Date(day);
        weekStart.setDate(weekStart.getDate() - 6);  // 7 days back from 'day'
        const weekExercise = data.exercise.filter(e => {
          const eDate = new Date(e.date);
          return eDate >= weekStart && eDate <= new Date(day);
        });
        hasData = weekExercise.length > 0;
      } else if (goal.type === 'avgGlucose') {
        // For avg glucose: Check if there's any glucose reading in the 7-day window ending on that day
        const weekStart = new Date(day);
        weekStart.setDate(weekStart.getDate() - 6);
        const weekReadings = data.glucose.filter(r => {
          const rDate = new Date(r.date);
          return rDate >= weekStart && rDate <= new Date(day);
        });
        hasData = weekReadings.length > 0;
      }

      if (hasData) {
        streak++;
      } else {
        break;  // Stop at the first day without any logging
      }
    }
    return streak;
  };

  // Calculate progress for a goal
  const calculateProgress = (goal) => {
    const currentValue = calculateCurrentValue(goal) || 0;
    const rawRatio = goal.targetValue > 0 ? currentValue / goal.targetValue : 0;
    let progress;
    if (goal.lowerIsBetter) {
      progress = rawRatio <= 1 ? 100 : Math.max(0, 100 / rawRatio);
    } else {
      progress = Math.min(100, rawRatio * 100);
    }
    return Math.round(progress);
  };

  // Strict check if a goal is completed (achieved) - no tolerance
  const isGoalAchieved = (goal) => {
    const currentValue = calculateCurrentValue(goal) || 0;
    if (goal.lowerIsBetter) {
      return currentValue <= goal.targetValue;
    } else {
      return currentValue >= goal.targetValue;
    }
  };

  // Check for exact match
  const isExact = (goal) => {
    const currentValue = calculateCurrentValue(goal) || 0;
    const difference = Math.abs(currentValue - goal.targetValue);
    return difference < 0.1;
  };

  // New: Calculate current badge level based on consecutive exact achievements including today
  const getCurrentBadgeLevel = (goal) => {
    if (!isExact(goal)) return null;
    const today = todayISO();
    let consec = 0;
    let checkDate = new Date(today);
    for (let i = 0; i < 7; i++) {
      const dateStr = checkDate.toISOString().slice(0, 10);
      if (achievements.some(a => a.goalId === goal.id && a.date === dateStr)) {
        consec++;
      } else {
        break;
      }
      checkDate.setDate(checkDate.getDate() - 1);
    }
    if (consec >= 7) return 'gold';
    if (consec >= 3) return 'silver';
    return 'bronze';
  };

  // New: Add/revoke achievement if goal is newly exactly completed or no longer exact today
  useEffect(() => {
    const activeGoals = goals.filter(g => g.active);
    activeGoals.forEach(goal => {
      const exact = isExact(goal);
      const existingAchievement = achievements.find(a => a.goalId === goal.id && a.date === todayISO());
      const today = todayISO();
      if (exact && !existingAchievement && goal.lastAchieved !== today) {
        // Compute previous consecutive streak
        let prevConsec = 0;
        let checkDate = new Date(today);
        checkDate.setDate(checkDate.getDate() - 1); // Start from yesterday
        for (let i = 0; i < 6; i++) {
          const dateStr = checkDate.toISOString().slice(0, 10);
          if (achievements.some(a => a.goalId === goal.id && a.date === dateStr)) {
            prevConsec++;
          } else {
            break;
          }
          checkDate.setDate(checkDate.getDate() - 1);
        }
        const totalStreak = prevConsec + 1;
        let badgeLevel = 'bronze';
        if (totalStreak >= 7) badgeLevel = 'gold';
        else if (totalStreak >= 3) badgeLevel = 'silver';

        const achievementData = {
          goalId: goal.id,
          goalType: goal.type,
          title: `Completed ${goal.title}!`,
          date: today,
          badge: badgeLevel, // Set based on streak
        };
        const achievementRef = doc(db, `users/${userId}/achievements`, `${goal.id}_${today}`);
        setDoc(achievementRef, achievementData, { merge: true }).then(() => {
          // Update goal with last achieved date
          updateDoc(doc(db, `users/${userId}/goals`, goal.id), { lastAchieved: today });
        }).catch(err => {
          console.error('Error creating achievement:', err);
          showCustomModal('Failed to record achievement.');
        });
      } else if (!exact && existingAchievement && goal.lastAchieved === today) {
        // Revoke achievement if no longer exact
        const achievementRef = doc(db, `users/${userId}/achievements`, `${goal.id}_${today}`);
        deleteDoc(achievementRef).then(() => {
          // Reset lastAchieved
          updateDoc(doc(db, `users/${userId}/goals`, goal.id), { lastAchieved: null });
        }).catch(err => {
          console.error('Error revoking achievement:', err);
          showCustomModal('Failed to update achievement.');
        });
      }
    });
  }, [data, goals, achievements]); // Re-check on data, goals, and achievements updates

  // Overall health score
  const healthScore = useMemo(() => {
    const activeGoals = goals.filter(g => g.active);
    if (activeGoals.length === 0) return 0;
    return Math.round(activeGoals.reduce((sum, g) => sum + calculateProgress(g), 0) / activeGoals.length);
  }, [goals, data]);

  // New: Number of completed goals (using achieved, not exact)
  const completedGoalsCount = useMemo(() => {
    return goals.filter(g => g.active && isGoalAchieved(g)).length;
  }, [goals, data]);

  // New: Pie chart data for goal progress distribution with Exceeded category
  const pieData = useMemo(() => {
    const activeGoals = goals.filter(g => g.active);
    const completed = activeGoals.filter(g => isGoalAchieved(g)).length;
    const exceeded = activeGoals.filter(g => g.lowerIsBetter && calculateCurrentValue(g) > g.targetValue).length;
    const inProgress = activeGoals.length - completed - exceeded;
    return [
      { name: 'Completed', value: completed, color: '#10b981' },
      { name: 'Exceeded', value: exceeded, color: '#ef4444' },
      { name: 'In Progress', value: inProgress, color: '#f59e0b' },
    ].filter(d => d.value > 0); // Filter out zero values to avoid empty slices
  }, [goals, data]);

  // Enhanced local AI heuristic suggestion for all types
  const suggestGoalTarget = async (type) => {
    setSuggesting(true);
    try {
      const sevenDays = getSevenDayWindow();
      let suggested, rationale, last, nums, median;

      switch (type) {
        case 'avgGlucose':
          const recent = data.glucose.filter(r => new Date(r.date) >= new Date(Date.now() - 7*24*3600*1000)).map(r => parseFloat(r.value||0));
          const avg = recent.length ? Math.round(recent.reduce((a,b)=>a+b,0)/recent.length) : 120;
          suggested = Math.max(80, Math.round(avg * 0.95));
          rationale = `Based on ${recent.length || 7} recent readings (avg ${avg}), a slightly lower target helps steady improvement.`;
          break;
        case 'weeklyExercise':
          const recentEx = data.exercise.filter(e => new Date(e.date) >= new Date(Date.now() - 7*24*3600*1000)).map(e=>parseFloat(e.duration||0));
          const sumEx = recentEx.reduce((a,b)=>a+b,0);
          suggested = Math.max(90, Math.round(sumEx * 1.25));
          rationale = `You logged ${sumEx} min last week — increasing by 25% is a good progression.`;
          break;
        case 'dailyCalories':
          last = sevenDays.map(d => {
            const foodTotal = data.food.filter(f=>f.date===d).reduce((a,b)=>a + (parseFloat(b.calories||0)), 0);
            const imageTotal = data.imageHistory.filter(e => e.goal_selected && e.timestamp?.startsWith(d))
              .reduce((total, entry) => total + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_calories || 0), 0) || 0), 0);
            return foodTotal + imageTotal;
          });
          nums = last.filter(n=>n>0);
          median = nums.length ? nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)] : 2000;
          suggested = Math.round(median * 0.95);
          rationale = `Based on recent daily totals (median ${Math.round(median)}), ~${suggested} kcal is a modest reduction suggestion.`;
          break;
        case 'dailyCarbs':
          last = sevenDays.map(d => {
            const foodTotal = data.food.filter(f=>f.date===d).reduce((a,b)=>a + (parseFloat(b.carbohydrates||0)), 0);
            const imageTotal = data.imageHistory.filter(e => e.goal_selected && e.timestamp?.startsWith(d))
              .reduce((total, entry) => total + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_carbs || 0), 0) || 0), 0);
            return foodTotal + imageTotal;
          });
          nums = last.filter(n=>n>0);
          median = nums.length ? nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)] : 200;
          suggested = Math.round(median * 0.9);
          rationale = `Based on recent daily totals (median ${Math.round(median)}), reducing to ${suggested}g supports better control.`;
          break;
        case 'dailySugars':
          last = sevenDays.map(d => {
            const foodTotal = data.food.filter(f=>f.date===d).reduce((a,b)=>a + (parseFloat(b.sugars||0)), 0);
            const imageTotal = data.imageHistory.filter(e => e.goal_selected && e.timestamp?.startsWith(d))
              .reduce((total, entry) => total + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.sugars_g || 0), 0) || 0), 0);
            return foodTotal + imageTotal;
          });
          nums = last.filter(n=>n>0);
          median = nums.length ? nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)] : 50;
          suggested = Math.round(median * 0.8);
          rationale = `Based on recent intakes (median ${Math.round(median)}), reducing to ${suggested}g limits added sugars.`;
          break;
        case 'dailyProtein':
          last = sevenDays.map(d => {
            const foodTotal = data.food.filter(f=>f.date===d).reduce((a,b)=>a + (parseFloat(b.protein||0)), 0);
            const imageTotal = data.imageHistory.filter(e => e.goal_selected && e.timestamp?.startsWith(d))
              .reduce((total, entry) => total + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.protein_g || 0), 0) || 0), 0);
            return foodTotal + imageTotal;
          });
          nums = last.filter(n=>n>0);
          median = nums.length ? nums.sort((a,b)=>a-b)[Math.floor(nums.length/2)] : 100;
          suggested = Math.round(median * 1.1);
          rationale = `Based on recent daily totals (median ${Math.round(median)}), a 10% increase to ${suggested}g supports muscle health.`;
          break;
        default:
          suggested = null;
          rationale = 'Not enough data to make a suggestion.';
      }
      setSuggesting(false);
      return { suggested, rationale };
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
      const q = query(goalsCollectionRef, where('type','==',newGoalType));
      const existing = await getDocs(q);
      if (!existing.empty) { showCustomModal('Goal type already exists. Edit or delete the existing one.'); return; }
      const newGoal = { type: newGoalType, title: goalTypes[newGoalType].title, targetValue: parseFloat(newGoalTarget), unit: goalTypes[newGoalType].unit, lowerIsBetter: goalTypes[newGoalType].lowerIsBetter, active: true, createdAt: new Date().toISOString(), lastAchieved: null };
      await addDoc(goalsCollectionRef, newGoal);
      showCustomModal('Goal created.');
      setNewGoalTarget('');
    } catch (err) { console.error(err); showCustomModal('Failed to save goal.'); }
  };

  // New: Handle update from modal
  const handleUpdateGoal = async () => {
    if (!editTarget || isNaN(parseFloat(editTarget)) || parseFloat(editTarget) <= 0) {
      showCustomModal('Please enter a valid positive target.');
      return;
    }
    try {
      await updateDoc(doc(db, `users/${userId}/goals`, editingGoal.id), { targetValue: parseFloat(editTarget), updatedAt: new Date().toISOString() });
      showCustomModal('Goal updated.');
      setShowEditModal(false);
      setEditingGoal(null);
      setEditTarget('');
    } catch (err) { 
      console.error(err); 
      showCustomModal('Failed to update goal.'); 
    }
  };

  // New: Open edit modal
  const openEditModal = (goal) => {
    setEditingGoal(goal);
    setEditTarget(String(goal.targetValue));
    setShowEditModal(true);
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

  // New: Share achievement
  const shareAchievement = (achievement) => {
    const text = `I just completed my ${achievement.title} goal! 🎉 #HealthGoals`;
    navigator.clipboard.writeText(text).then(() => {
      showCustomModal('Achievement copied to clipboard! Share it anywhere.');
    });
  };

  // Small UI components
  const TrendMini = ({ goal, longTerm = false }) => {
    const dataTrend = buildTrendData(goal, longTerm ? 30 : 7).map(d => ({ ...d, value: d.value || 0 }));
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

  // New: Achievement Badge Component
  const AchievementBadge = ({ badge }) => {
    const badgeStyles = {
      bronze: 'bg-yellow-100 text-yellow-800',
      silver: 'bg-gray-100 text-gray-800',
      gold: 'bg-yellow-300 text-yellow-900',
    };
    return (
      <div className={`px-2 py-1 rounded-full text-xs font-medium ${badgeStyles[badge] || 'bg-gray-100 text-gray-800'}`}>
        <BadgeCheck className="w-3 h-3 inline mr-1" /> {badge.charAt(0).toUpperCase() + badge.slice(1)}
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

  const weeklyProtein = sevenDays.map(day => {
    const foodTotal = data.food
        .filter(f => f.date === day)
        .reduce((sum, f) => sum + (parseFloat(f.protein) || 0), 0);
    const imageTotal = data.imageHistory
        .filter(e => e.goal_selected && e.timestamp?.startsWith(day))
        .reduce((totalSum, entry) => totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.protein_g || 0), 0) || 0), 0);
    return { date: day.slice(5), value: foodTotal + imageTotal };
  });
  
  const weeklyExercise = sevenDays.map(d=>({ date: d.slice(5), value: data.exercise.filter(e=>e.date===d).reduce((a,b)=>a+ (parseFloat(b.duration||0)),0) }));
  const glucoseTrend = sevenDays.map(d=>({ date: d.slice(5), value: (()=>{ const r=data.glucose.filter(g=>g.date===d).map(x=>parseFloat(x.value||0)); return r.length? Math.round(r.reduce((a,b)=>a+b,0)/r.length): null })() }));

  // 7-day avg glucose for summary
  const sevenDaysAgo = new Date();
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const recentGlucose = data.glucose.filter(r => new Date(r.date) >= sevenDaysAgo).map(r => parseFloat(r.value) || 0);
  const avgGlucose = recentGlucose.length ? Math.round(recentGlucose.reduce((a, b) => a + b, 0) / recentGlucose.length) : DEFAULT_PLACEHOLDER;

  // New: Monthly summary
  const monthlyCaloriesAvg = Math.round(weeklyCalories.reduce((a,b)=>a+b.value,0)/7 * 4) || 0; // Rough monthly estimate
  const monthlyExerciseTotal = weeklyExercise.reduce((a,b)=>a+b.value,0) * 4 || 0;

  const handleExport = () => {
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.text('Health Goals Dashboard Export', 10, 10);
    doc.setFontSize(12);
    doc.text(`Date: ${new Date().toLocaleDateString()}`, 10, 20);
    doc.text(`User ID: ${userId}`, 10, 30);

    let yPos = 40;
    doc.setFontSize(14);
    doc.text('Current Goals:', 10, yPos);
    yPos += 10;
    goals.forEach((goal, index) => {
      const current = calculateCurrentValue(goal).toFixed(1);
      doc.text(`${index + 1}. ${goal.title}: Current ${current} ${goal.unit} / Target ${goal.targetValue} ${goal.unit} (${goal.active ? 'Active' : 'Paused'})`, 10, yPos);
      yPos += 10;
    });

    yPos += 10;
    doc.setFontSize(14);
    doc.text('Weekly Summary:', 10, yPos);
    yPos += 10;
    doc.text(`Avg Glucose (7d): ${avgGlucose} mg/dL`, 10, yPos); yPos += 10;
    doc.text(`Weekly Exercise: ${weeklyExercise.reduce((a,b)=>a+b.value,0)} min`, 10, yPos); yPos += 10;
    doc.text(`Calories (7d avg): ${Math.round(weeklyCalories.reduce((a,b)=>a+b.value,0)/7)||0} kcal/day`, 10, yPos); yPos += 10;
    doc.text(`Carbs (7d avg): ${Math.round(weeklyCarbs.reduce((a,b)=>a+b.value,0)/7)||0} g/day`, 10, yPos); yPos += 10;
    doc.text(`Sugars (7d avg): ${Math.round(weeklySugars.reduce((a,b)=>a+b.value,0)/7)||0} g/day`, 10, yPos); yPos += 10;
    doc.text(`Protein (7d avg): ${Math.round(weeklyProtein.reduce((a,b)=>a+b.value,0)/7)||0} g/day`, 10, yPos);

    // New: Add achievements to export
    yPos += 10;
    doc.setFontSize(14);
    doc.text('Recent Achievements:', 10, yPos);
    yPos += 10;
    achievements.slice(0, 5).forEach(a => {
      doc.text(`${a.date}: ${a.title}`, 10, yPos);
      yPos += 8;
    });

    doc.save('goals_dashboard.pdf');
    showCustomModal('Export completed. PDF downloaded.');
  };

  // New: Suggest for edit modal
  const suggestForEdit = async () => {
    const res = await suggestGoalTarget(editingGoal.type);
    if (res.suggested) setEditTarget(String(res.suggested));
    showCustomModal(res.rationale);
  };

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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-4">
        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col items-start">
          <div className="text-xs text-gray-400">Avg Glucose (7d)</div>
          <div className="flex items-center gap-3 mt-2">
            <div className="w-12 h-12">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={glucoseTrend.map(d=>({ ...d, value: d.value||0 }))} >
                  <Line dataKey="value" stroke="#ef4444" dot={false} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div>
              <div className="text-lg font-semibold">{avgGlucose}</div>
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

        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col">
          <div className="text-xs text-gray-400">Sugars (7d avg)</div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold">{Math.round(weeklySugars.reduce((a,b)=>a+b.value,0)/7)||0}</div>
              <div className="text-xs text-gray-400">g/day</div>
            </div>
            <div className="w-12 h-12"><ProgressMini value={Math.min(100, Math.round(((weeklySugars.reduce((a,b)=>a+b.value,0)/7)/50)*100))} /></div>
          </div>
        </motion.div>

        <motion.div whileHover={{ y: -4 }} className="bg-white p-4 rounded-lg shadow-sm flex flex-col">
          <div className="text-xs text-gray-400">Protein (7d avg)</div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold">{Math.round(weeklyProtein.reduce((a,b)=>a+b.value,0)/7)||0}</div>
              <div className="text-xs text-gray-400">g/day</div>
            </div>
            <div className="w-12 h-12"><ProgressMini value={Math.min(100, Math.round(((weeklyProtein.reduce((a,b)=>a+b.value,0)/7)/150)*100))} /></div>
          </div>
        </motion.div>

        {/* New: Goals Completed Card */}
        <motion.div whileHover={{ y: -4 }} className="bg-gradient-to-br from-green-50 to-emerald-50 p-4 rounded-lg shadow-sm flex flex-col">
          <div className="text-xs text-gray-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Goals Completed</div>
          <div className="mt-2 flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold text-green-600">{completedGoalsCount}</div>
              <div className="text-xs text-gray-400">of {goals.filter(g => g.active).length}</div>
            </div>
            <div className="w-12 h-12"><ProgressMini value={(completedGoalsCount / Math.max(1, goals.filter(g => g.active).length)) * 100} /></div>
          </div>
        </motion.div>
      </div>

      {/* New: Goal Progress Pie Chart */}
      <div className="bg-white p-4 rounded-lg shadow-sm">
        <h3 className="font-semibold mb-3 flex items-center gap-2"><Trophy className="w-5 h-5" /> Goal Progress Distribution</h3>
        <div className="h-64 flex flex-col items-center justify-center">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                cx="50%"
                cy="50%"
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
                label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
              >
                {pieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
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
                const progress = calculateProgress(goal);
                const difference = currentValue - goal.targetValue;
                const isExactMatch = isExact(goal);
                const achieved = isGoalAchieved(goal);
                const margin = Math.abs(difference);
                const progressColor = achieved ? '#10b981' : (goal.lowerIsBetter ? '#ef4444' : '#3b82f6');
                const streak = calculateStreak(goal);
                const isCelebrating = isExactMatch;
                const goalBadge = getCurrentBadgeLevel(goal);
                return (
                  <motion.div 
                    key={goal.id} 
                    layout
                    initial={false}
                    animate={isCelebrating ? { 
                      scale: [1, 1.05, 1], 
                      rotate: [0, 5, 0],
                      transition: { duration: 0.5 }
                    } : { scale: 1, rotate: 0 }}
                    className={`bg-white p-4 rounded-lg shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${isCelebrating ? 'ring-2 ring-green-200' : ''}`}
                  >
                    <div className="flex-1">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="font-semibold">{goal.title}</h4>
                          <div className="text-xs text-gray-400">{goalTypes[goal.type]?.description}</div>
                          {/* New: Recommended Target */}
                          {goalTypes[goal.type]?.recommended && (
                            <div className="text-xs text-blue-500 mt-1">Recommended: {goalTypes[goal.type].recommended} {goal.unit}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <button onClick={() => openEditModal(goal)} className="p-1 text-gray-500" title="Edit"><Edit2 className="w-4 h-4"/></button>
                          <button onClick={()=>toggleGoalActive(goal)} className="p-1 text-gray-500" title={goal.active?'Pause':'Resume'}>{goal.active?<PauseCircle className="w-4 h-4"/>:<Play className="w-4 h-4"/>}</button>
                          <button onClick={()=>handleDeleteGoal(goal.id)} className="p-1 text-red-500" title="Delete"><Trash2 className="w-4 h-4"/></button>
                        </div>
                      </div>

                      <div className="mt-3 sm:flex sm:items-center sm:gap-4">
                        <div className="flex items-center gap-4">
                          <div className="w-24 h-24">
                            <CircularProgressbar value={progress} text={`${progress}%`} styles={buildStyles({ pathColor: progressColor, textSize: '18px' })} />
                          </div>
                          <div>
                            <div className="text-sm text-gray-600">Current</div>
                            <div className="font-semibold text-lg">{currentValue? currentValue.toFixed(1) : DEFAULT_PLACEHOLDER} {goal.unit}</div>
                            <div className="text-xs text-gray-400">Target: {goal.lowerIsBetter? '< ' : ''}{goal.targetValue} {goal.unit}</div>
                          </div>
                        </div>

                        <div className="mt-3 sm:mt-0 flex-1 flex items-center justify-between">
                          <TrendMini goal={goal} />
                          <div className="text-right text-xs text-gray-500 space-y-1">
                            {isExactMatch ? (
                              <div className="text-green-600 font-medium flex items-center gap-1"><Trophy className="w-3 h-3" />Goal Completed! 🎉</div>
                            ) : achieved ? (
                              <div className="text-green-600 font-medium">
                                On track - {goal.lowerIsBetter ? `Under by ${margin.toFixed(1)} ${goal.unit}` : `Over by ${margin.toFixed(1)} ${goal.unit}`}
                              </div>
                            ) : (
                              <div className={`font-medium ${goal.lowerIsBetter ? 'text-red-600' : 'text-blue-600'}`}>
                                {goal.lowerIsBetter ? `Over by ${margin.toFixed(1)} ${goal.unit}` : `Under by ${margin.toFixed(1)} ${goal.unit}`}
                              </div>
                            )}
                            <div className="text-gray-400">{progress}%</div>
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs text-gray-500">
                          <Trophy className="w-4 h-4 text-yellow-500" />
                          <span>Streak: {streak} days</span>
                        </div>
                        {goalBadge && <AchievementBadge badge={goalBadge} />}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>
          )}
        </div>

        <div ref={formRef} className="bg-white p-4 rounded-lg shadow-sm">
          <h3 className="font-semibold mb-3">Add Goal</h3>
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
                <input value={newGoalTarget} onChange={e=>setNewGoalTarget(e.target.value)} type="number" className="mt-1 block w-full border border-gray-200 rounded-md p-2" placeholder="e.g., 100" />
                <button type="button" disabled={suggesting} onClick={async ()=>{
                  const res = await suggestGoalTarget(newGoalType);
                  if (res.suggested) setNewGoalTarget(String(res.suggested));
                  showCustomModal(res.rationale);
                }} className="px-3 py-2 bg-indigo-600 text-white rounded-md flex items-center gap-2"><Zap className="w-4 h-4"/>{suggesting ? 'Suggesting...' : 'Suggest'}</button>
              </div>
              <p className="text-xs text-gray-400 mt-1">Click Suggest to auto-fill a smart target based on recent data.</p>
            </div>

            <div className="flex gap-2">
              <button type="submit" className="flex-1 bg-blue-600 text-white py-2 rounded-md flex items-center justify-center gap-2"><Target className="w-4 h-4"/>Set Goal</button>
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

      {/* New: Edit Goal Modal */}
      <AnimatePresence>
        {showEditModal && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setShowEditModal(false)}
          >
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }} 
              animate={{ scale: 1, opacity: 1 }} 
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto"
              onClick={e => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold text-lg flex items-center gap-2">
                  <Edit2 className="w-5 h-5 text-blue-600" /> Edit Goal
                </h3>
                <button onClick={() => setShowEditModal(false)} className="p-1 text-gray-500 hover:text-gray-700">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-blue-50 border border-blue-200 p-3 rounded-md mb-4 text-sm text-blue-700">
                <strong>Goal:</strong> {editingGoal.title} <br />
                <strong>Current Target:</strong> {editingGoal.targetValue} {editingGoal.unit}
              </div>
              <div className="space-y-3">
                <div>
                  <label className="text-xs text-gray-600 block mb-1">New Target ({goalTypes[editingGoal.type].unit})</label>
                  <div className="flex gap-2">
                    <input 
                      value={editTarget} 
                      onChange={e=>setEditTarget(e.target.value)} 
                      type="number" 
                      className="block w-full border border-gray-200 rounded-md p-2" 
                      placeholder="e.g., 100" 
                    />
                    <button 
                      type="button" 
                      disabled={suggesting} 
                      onClick={suggestForEdit}
                      className="px-3 py-2 bg-indigo-600 text-white rounded-md flex items-center gap-2"
                    >
                      <Zap className="w-4 h-4"/>{suggesting ? 'Suggesting...' : 'Suggest'}
                    </button>
                  </div>
                  <p className="text-xs text-gray-400 mt-1">Click Suggest for a smart update based on recent data.</p>
                </div>
                {goalTypes[editingGoal.type]?.recommended && (
                  <div className="text-xs text-blue-500 p-2 bg-blue-50 rounded">
                    Recommended: {goalTypes[editingGoal.type].recommended} {editingGoal.unit}
                  </div>
                )}
                <div className="flex gap-2 pt-3">
                  <button 
                    onClick={handleUpdateGoal} 
                    className="flex-1 bg-blue-600 text-white py-2 rounded-md flex items-center justify-center gap-2"
                  >
                    <Target className="w-4 h-4"/> Update Goal
                  </button>
                  <button 
                    onClick={() => setShowEditModal(false)} 
                    className="px-4 py-2 border border-gray-300 rounded-md text-gray-700"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* New: Recent Achievements Timeline */}
      {/* <AnimatePresence>
        {achievements.length > 0 && (
          <motion.div 
            initial={{ opacity: 0, height: 0 }} 
            animate={{ opacity: 1, height: 'auto' }} 
            exit={{ opacity: 0, height: 0 }}
            className="bg-white p-4 rounded-lg shadow-sm space-y-3"
          >
            <h3 className="font-semibold flex items-center gap-2"><Award className="w-5 h-5" /> Recent Achievements</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {achievements.slice(0, 5).map(ach => (
                <motion.div 
                  key={ach.id} 
                  className="flex items-center justify-between p-3 bg-gray-50 rounded-md"
                  whileHover={{ x: 4 }}
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                      <CheckCircle2 className="w-4 h-4 text-green-600" />
                    </div>
                    <div>
                      <div className="font-medium">{ach.title}</div>
                      <div className="text-xs text-gray-500">{ach.date}</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <AchievementBadge badge={ach.badge} />
                    <button onClick={() => shareAchievement(ach)} className="p-1 text-gray-500 hover:text-indigo-600"><Share2 className="w-4 h-4" /></button>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence> */}

      {/* New: Monthly Summary */}
      {/* <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-4 rounded-lg shadow-sm">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Calendar className="w-5 h-5" /> Monthly Calories Estimate</h3>
          <div className="text-2xl font-bold text-gray-900">{monthlyCaloriesAvg} kcal</div>
          <div className="text-sm text-gray-500 mt-1">Total for ~30 days</div>
        </div>
        <div className="bg-white p-4 rounded-lg shadow-sm">
          <h3 className="font-semibold mb-3 flex items-center gap-2"><Zap className="w-5 h-5" /> Monthly Exercise</h3>
          <div className="text-2xl font-bold text-gray-900">{monthlyExerciseTotal} min</div>
          <div className="text-sm text-gray-500 mt-1">Total for ~30 days</div>
        </div>
      </div> */}

      {/* Weekly charts */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <ChartCard title="Calories (7d)" data={weeklyCalories} dataKey="value" color="#8b44efff" />
        <ChartCard title="Carbs (7d)" data={weeklyCarbs} dataKey="value" color="#44efa8ff" />
        <ChartCard title="Sugars (7d)" data={weeklySugars} dataKey="value" color="#f97316" />
        <ChartCard title="Protein (7d)" data={weeklyProtein} dataKey="value" color="#16a34a" />
        <ChartCard title="Exercise (7d)" data={weeklyExercise} dataKey="value" color="#ef44e1ff" />
      </div>

      {/* Long-term trend (30-day) */}
      <div className="bg-white p-4 rounded-lg shadow-sm">
        <h3 className="font-semibold mb-3">30-Day Glucose Trend</h3>
        <div className="h-48">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={buildTrendData({ type: 'avgGlucose' }, 30)}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="value" stroke="#ef4444" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Footer action */}
      <div className="flex items-center justify-between">
        <div className="text-xs text-gray-500">Tip: Keep adding food & exercise entries to get better suggestions.</div>
        <button onClick={handleExport} className="text-sm text-indigo-600 flex items-center gap-2"><ArrowUpRight className="w-4 h-4"/>Export to PDF</button>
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