// src/components/pages/ChallengesPage.js
import React, { useState, useEffect, useContext, useMemo, useRef } from 'react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  addDoc, 
  onSnapshot, 
  doc, 
  setDoc, 
  serverTimestamp, 
  deleteDoc, 
  updateDoc, 
  runTransaction 
} from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import { 
  Loader2, Trophy, Droplet, Activity, Utensils, Bed, ShieldAlert, CheckCircle2, Target, Plus, X, 
  Award, Zap, Star, Trash2, Camera, BrainCircuit, Pill, Edit3, Info, Check, Clock, Calendar, 
  Search, User, HeartPulse, BarChart2, Flame, Timer, Rowing 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { differenceInCalendarDays } from 'date-fns';

// --- Static Challenge Definitions (ALL GOALS FIXED TO MATCH DESCRIPTIONS) ---
const CHALLENGES_LIST = [
    {
        id: 'HYDRATE_3_DAYS',
        title: 'Hydration Starter',
        description: 'Log your water intake on 3 different days this week.',
        goal: 3,
        iconName: 'Droplet',
        color: 'blue',
        dataSource: 'hydrationEntries',
        metric: 'unique_days'
    },
    {
        id: 'FITNESS_3_DAYS',
        title: 'Fitness Fan',
        description: 'Log 3 separate exercise sessions this week.',
        goal: 3,
        iconName: 'Activity',
        color: 'orange',
        dataSource: 'exerciseEntries',
        metric: 'total_count'
    },
    {
        id: 'FOOD_5_DAYS',
        title: 'Consistent Eater',
        description: 'Log food entries on 5 different days this week.',
        goal: 5,
        iconName: 'Utensils',
        color: 'green',
        dataSource: 'foodEntries',
        metric: 'unique_days'
    },
    {
        id: 'SYMPTOM_2_LOGS',
        title: 'Mindful Logger',
        description: 'Log at least 2 symptoms this week to find patterns.',
        goal: 2,
        iconName: 'ShieldAlert',
        color: 'red',
        dataSource: 'symptomEntries',
        metric: 'total_count'
    },
    {
        id: 'LOGGER_PRO',
        title: 'Tracker Pro',
        description: 'Log at least one of each: Food, Exercise, and Hydration.',
        goal: 3,
        iconName: 'Target',
        color: 'indigo',
        dataSource: 'mixed',
        metric: 'logger_pro'
    },
    // --- TOKEN REWARD CHALLENGES ---
    {
        id: 'IMAGE_ANALYSIS_CONTINUOUS_25',
        title: 'Image Streak Master',
        description: 'Analyze food images for 25 continuous days. Reward: 1000 AI Credits.',
        goal: 25,
        iconName: 'Camera',
        color: 'purple',
        dataSource: 'imageAnalysisHistory',
        metric: 'continuous_days',
        rewardType: 'token',
        rewardValue: 1000,
        daysToTrack: 30
    },
    {
        id: 'AI_FOOD_LOG_CONTINUOUS_20',
        title: 'AI Logging Streak',
        description: 'Log food using the AI log feature for 20 continuous days. Reward: 300 AI Credits.',
        goal: 20,
        iconName: 'BrainCircuit',
        color: 'blue',
        dataSource: 'foodEntries',
        metric: 'continuous_days_ai',
        rewardType: 'token',
        rewardValue: 300,
        daysToTrack: 25
    },
    {
        id: 'EXERCISE_CONTINUOUS_20',
        title: 'Exercise Streak',
        description: 'Log exercise for 20 continuous days. Reward: 300 AI Credits.',
        goal: 1,
        iconName: 'Activity',
        color: 'green',
        dataSource: 'exerciseEntries',
        metric: 'continuous_days',
        rewardType: 'token',
        rewardValue: 300,
        daysToTrack: 25
    },
    {
        id: 'HYDRATE_500ML_CONTINUOUS_20',
        title: 'Hydration Streak',
        description: 'Log a minimum of 500mL of water for 20 continuous days. Reward: 350 AI Credits.',
        goal: 1,
        iconName: 'Droplet',
        color: 'blue',
        dataSource: 'hydrationEntries',
        metric: 'continuous_days_with_threshold',
        threshold: 500,
        rewardType: 'token',
        rewardValue: 350,
        daysToTrack: 25
    },
    {
        id: 'MEDICATION_LOG_21_DAYS',
        title: 'Medication Commitment',
        description: 'Log any scheduled medication dose (taken/skipped) for 21 continuous days. Reward: 300 AI Credits.',
        goal: 21,
        iconName: 'Pill',
        color: 'red',
        dataSource: 'medicationLogs',
        metric: 'continuous_days',
        rewardType: 'token',
        rewardValue: 300,
        daysToTrack: 25
    },
    {
        id: 'MEDICATION_ADHERENCE_80_CONTINUOUS',
        title: 'Adherence Pro Streak',
        description: 'Maintain an 80% daily adherence rate for 21 continuous days. Reward: 800 AI Credits.',
        goal: 21,
        iconName: 'Pill',
        color: 'purple',
        dataSource: 'medicationLogs',
        metric: 'continuous_adherence_with_threshold',
        threshold: 80,
        rewardType: 'token',
        rewardValue: 800,
        daysToTrack: 30
    },
];

// --- Icon & Color Mappings ---
const ICONS = {
    Droplet: (props) => <Droplet {...props} />,
    Activity: (props) => <Activity {...props} />,
    Bed: (props) => <Bed {...props} />,
    Utensils: (props) => <Utensils {...props} />,
    ShieldAlert: (props) => <ShieldAlert {...props} />,
    Target: (props) => <Target {...props} />,
    Zap: (props) => <Zap {...props} />,
    Star: (props) => <Star {...props} />,
    Trophy: (props) => <Trophy {...props} />,
    Camera: (props) => <Camera {...props} />,
    BrainCircuit: (props) => <BrainCircuit {...props} />,
    Pill: (props) => <Pill {...props} />,
    Default: (props) => <Star {...props} />
};

const getIcon = (iconName, props = {}) => {
    const IconComponent = ICONS[iconName] || ICONS.Default;
    return <IconComponent {...props} />;
};

const BORDER_COLORS = {
    blue: 'border-blue-500', orange: 'border-orange-500', purple: 'border-purple-500',
    green: 'border-green-500', red: 'border-red-500', indigo: 'border-indigo-500', grey: 'border-gray-500'
};
const BG_COLORS = {
    blue: 'bg-blue-600', orange: 'bg-orange-500', purple: 'bg-purple-600',
    green: 'bg-green-600', red: 'bg-red-500', indigo: 'bg-indigo-600', grey: 'bg-gray-500'
};
const SHADOW_COLORS = {
    blue: 'shadow-xl shadow-blue-500/50', orange: 'shadow-xl shadow-orange-500/50',
    purple: 'shadow-xl shadow-purple-500/50', green: 'shadow-xl shadow-green-500/50',
    red: 'shadow-xl shadow-red-500/50', indigo: 'shadow-xl shadow-indigo-500/50',
    grey: 'shadow-xl shadow-gray-500/50'
};

// --- Helper Functions ---
const getDateKeyAndObject = (entry) => {
    let dateObj, dateKey;
    if (entry.date) {
        dateKey = entry.date;
        const parts = dateKey.split('-');
        if (parts.length === 3) {
            dateObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
        }
    } else if (entry.timestamp) {
        dateObj = entry.timestamp.toDate ? entry.timestamp.toDate() : new Date(entry.timestamp);
        if (dateObj instanceof Date && !isNaN(dateObj)) {
            dateObj.setHours(0, 0, 0, 0);
            dateKey = `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}-${String(dateObj.getDate()).padStart(2, '0')}`;
        }
    }
    return dateKey && dateObj instanceof Date && !isNaN(dateObj) ? { dateKey, dateObj } : null;
};

const getUniqueDays = (entries) => {
    if (!entries) return 0;
    const dates = new Set();
    entries.forEach(entry => {
        const result = getDateKeyAndObject(entry);
        if (result) dates.add(result.dateKey);
    });
    return dates.size;
};

const getContinuousDays = (entries, isAiLog = false, threshold = 0) => {
    if (!entries || entries.length === 0) return 0;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dailyLogData = {};
    entries
        .filter(entry => !isAiLog || (entry.notes && !entry.notes.includes("AI analysis failed:")))
        .forEach(entry => {
            const result = getDateKeyAndObject(entry);
            if (!result) return;
            const { dateKey, dateObj } = result;
            if (!dailyLogData[dateKey]) dailyLogData[dateKey] = { totalAmount: 0, hasLog: false, date: dateObj };
            const amount = Number(entry.amount || entry.duration || 1);
            dailyLogData[dateKey].totalAmount += amount;
            dailyLogData[dateKey].hasLog = true;
        });
    const requiredDates = Object.values(dailyLogData)
        .filter(d => (threshold > 0 && d.totalAmount >= threshold) || (threshold === 0 && d.hasLog))
        .map(d => d.date)
        .sort((a, b) => a - b);
    if (requiredDates.length === 0) return 0;
    let currentStreak = 0, finalStreak = 0;
    for (let i = 0; i < requiredDates.length; i++) {
        if (i === 0) currentStreak = 1;
        else {
            const diff = differenceInCalendarDays(requiredDates[i], requiredDates[i - 1]);
            currentStreak = diff === 1 ? currentStreak + 1 : 1;
        }
        if (differenceInCalendarDays(today, requiredDates[i]) <= 1) finalStreak = Math.max(finalStreak, currentStreak);
    }
    return finalStreak;
};

const getContinuousAdherenceDays = (logs, threshold) => {
    if (!logs || logs.length === 0) return 0;
    const today = new Date(); today.setHours(0, 0, 0, 0);
    const dailyAdherence = {};
    logs.forEach(log => {
        const result = getDateKeyAndObject(log);
        if (!result) return;
        const { dateKey, dateObj } = result;
        if (!dailyAdherence[dateKey]) dailyAdherence[dateKey] = { taken: 0, totalLogged: 0, date: dateObj };
        if (log.status === 'taken' || log.status === 'skipped') {
            dailyAdherence[dateKey].totalLogged++;
            if (log.status === 'taken') dailyAdherence[dateKey].taken++;
        }
    });
    const requiredDates = Object.values(dailyAdherence)
        .filter(d => d.totalLogged > 0 && (d.taken / d.totalLogged) * 100 >= threshold)
        .map(d => d.date)
        .sort((a, b) => a - b);
    if (requiredDates.length === 0) return 0;
    let currentStreak = 0, finalStreak = 0;
    for (let i = 0; i < requiredDates.length; i++) {
        if (i === 0) currentStreak = 1;
        else {
            const diff = differenceInCalendarDays(requiredDates[i], requiredDates[i - 1]);
            currentStreak = diff === 1 ? currentStreak + 1 : 1;
        }
        if (differenceInCalendarDays(today, requiredDates[i]) <= 1) finalStreak = Math.max(finalStreak, currentStreak);
    }
    return finalStreak;
};

// --- Main Component ---
const ChallengesPage = () => {
    const { db, userId, showCustomModal } = useContext(AppContext);
    const [loading, setLoading] = useState(true);
    const [challenges, setChallenges] = useState(CHALLENGES_LIST);
    const [customChallenges, setCustomChallenges] = useState([]);
    const [completedChallenges, setCompletedChallenges] = useState([]);
    const [searchTerm, setSearchTerm] = useState('');
    const [createModalOpen, setCreateModalOpen] = useState(false);

    // Data states
    const [hydrationEntries, setHydrationEntries] = useState([]);
    const [exerciseEntries, setExerciseEntries] = useState([]);
    const [foodEntries, setFoodEntries] = useState([]);
    const [symptomEntries, setSymptomEntries] = useState([]);
    const [imageAnalysisHistory, setImageAnalysisHistory] = useState([]);
    const [medicationLogs, setMedicationLogs] = useState([]);

    // Prevent double reward
    const processedCompletions = useRef(new Set());

    // --- Listeners ---
    useEffect(() => {
        if (!db || !userId) return;
        const unsubs = [];
        const collections = [
            'customChallenges', 'completedChallenges', 'hydrationEntries', 'exerciseEntries',
            'foodEntries', 'symptomEntries', 'imageAnalysisHistory', 'medicationLogs'
        ];
        collections.forEach(col => {
            unsubs.push(onSnapshot(collection(db, `users/${userId}/${col}`), snap => {
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                if (col === 'customChallenges') setCustomChallenges(data);
                else if (col === 'completedChallenges') setCompletedChallenges(data);
                else if (col === 'hydrationEntries') setHydrationEntries(data);
                else if (col === 'exerciseEntries') setExerciseEntries(data);
                else if (col === 'foodEntries') setFoodEntries(data);
                else if (col === 'symptomEntries') setSymptomEntries(data);
                else if (col === 'imageAnalysisHistory') setImageAnalysisHistory(data);
                else if (col === 'medicationLogs') setMedicationLogs(data);
            }));
        });
        setLoading(false);
        return () => unsubs.forEach(u => u());
    }, [db, userId]);

    // Combine static + custom challenges
    useEffect(() => {
        setChallenges([...CHALLENGES_LIST, ...customChallenges]);
    }, [customChallenges]);

    // --- Challenge Completion Logic (NO DOUBLE REWARDS) ---
    useEffect(() => {
        if (!db || !userId || loading) return;

        challenges.forEach(async challenge => {
            if (!challenge.rewardType || !challenge.rewardValue) return;

            const progress = getProgressForChallenge(challenge);
            const alreadyCompleted = completedChallenges.some(c => c.challengeId === challenge.id);
            const key = `${userId}_${challenge.id}`;

            if (progress >= challenge.goal && !alreadyCompleted && !processedCompletions.current.has(key)) {
                try {
                    processedCompletions.current.add(key);

                    await addDoc(collection(db, `users/${userId}/completedChallenges`), {
                        challengeId: challenge.id,
                        title: challenge.title,
                        completedAt: serverTimestamp(),
                        reward: `${challenge.rewardValue} AI Credits`
                    });

                    await runTransaction(db, async (transaction) => {
                        const userRef = doc(db, `users/${userId}`);
                        const userSnap = await transaction.get(userRef);
                        const data = userSnap.data() || {};
                        const currentTotal = data.totalTokens || 0;
                        const currentChallenges = data.challengesTokenCredits || 0;
                        const reward = challenge.rewardValue;

                        transaction.update(userRef, {
                            totalTokens: currentTotal + reward,
                            challengesTokenCredits: currentChallenges + reward,
                        });
                    });

                    showCustomModal(`Congratulations! You've completed "${challenge.title}" and earned ${challenge.rewardValue} AI Credits!`);
                } catch (error) {
                    console.error('Error completing challenge:', error);
                    processedCompletions.current.delete(key);
                }
            }
        });
    }, [db, userId, challenges, completedChallenges, hydrationEntries, exerciseEntries, foodEntries, symptomEntries, imageAnalysisHistory, medicationLogs, loading, showCustomModal]);

    const getEntriesForSource = (source) => {
        const map = {
            hydrationEntries, exerciseEntries, foodEntries, symptomEntries,
            imageAnalysisHistory, medicationLogs
        };
        return map[source] || [];
    };

    const getProgressForChallenge = (challenge) => {
        const entries = getEntriesForSource(challenge.dataSource);
        if (challenge.dataSource === 'mixed') {
            return (foodEntries.length > 0 ? 1 : 0) + (exerciseEntries.length > 0 ? 1 : 0) + (hydrationEntries.length > 0 ? 1 : 0);
        }
        switch (challenge.metric) {
            case 'unique_days': return getUniqueDays(entries);
            case 'total_count': return entries.length;
            case 'continuous_days': return getContinuousDays(entries);
            case 'continuous_days_ai': return getContinuousDays(entries, true);
            case 'continuous_days_with_threshold': return getContinuousDays(entries, false, challenge.threshold || 0);
            case 'continuous_adherence_with_threshold': return getContinuousAdherenceDays(entries, challenge.threshold || 0);
            default: return 0;
        }
    };

    const deleteCustomChallenge = async (id) => {
        if (!window.confirm("Delete this custom challenge?")) return;
        try {
            await deleteDoc(doc(db, `users/${userId}/customChallenges`, id));
            showCustomModal("Custom challenge deleted.");
        } catch (error) {
            console.error("Error deleting:", error);
            showCustomModal("Failed to delete.");
        }
    };

    const filteredChallenges = useMemo(() => {
        if (!searchTerm) return challenges;
        const term = searchTerm.toLowerCase();
        return challenges.filter(c =>
            c.title.toLowerCase().includes(term) ||
            (c.description && c.description.toLowerCase().includes(term))
        );
    }, [challenges, searchTerm]);

    if (loading) {
        return <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>;
    }

    return (
        <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-8">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center pb-2 border-b border-gray-200 gap-4">
                <h2 className="text-3xl font-extrabold text-gray-900">Challenges</h2>
                <div className="relative w-full md:w-80">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by challenge name..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                    />
                </div>
            </div>

            <div className="flex justify-center md:justify-end">
                <button onClick={() => setCreateModalOpen(true)} className="px-4 py-2 bg-blue-600 text-white rounded-full text-sm font-semibold flex items-center gap-1 shadow-md hover:bg-blue-700">
                    <Plus className="w-4 h-4" /> Create Custom Challenge
                </button>
            </div>

            <BadgeCollection completedChallenges={completedChallenges} challenges={challenges} />

            <h3 className="text-2xl font-bold text-gray-800 pt-2 pb-1 border-b">Active Challenges</h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <AnimatePresence>
                    {filteredChallenges.length > 0 ? filteredChallenges.map(challenge => {
                        const progress = getProgressForChallenge(challenge);
                        const isCompleted = completedChallenges.some(c => c.challengeId === challenge.id);
                        const color = challenge.color || 'grey';
                        const borderColor = BORDER_COLORS[color];
                        const bgColor = BG_COLORS[color];
                        const shadowColor = SHADOW_COLORS[color];

                        return (
                            <motion.div
                                key={challenge.id}
                                initial={{ opacity: 0, x: -20 }}
                                animate={{ opacity: 1, x: 0 }}
                                exit={{ opacity: 0, x: 20 }}
                                className={`relative bg-white rounded-xl shadow-lg p-5 border-l-4 ${borderColor} ${isCompleted ? 'ring-2 ring-green-400' : ''} hover:shadow-xl transition-all`}
                            >
                                <div className="flex justify-between items-start mb-3">
                                    <div className="flex items-center gap-3">
                                        <div className={`w-10 h-10 flex items-center justify-center rounded-full ${bgColor} text-white ${shadowColor}`}>
                                            {getIcon(challenge.iconName, { className: "w-5 h-5" })}
                                        </div>
                                        <h3 className="text-lg font-bold text-gray-800 leading-snug pr-8">{challenge.title}</h3>
                                    </div>
                                    {isCompleted && <div className="flex items-center text-green-600 font-semibold text-sm"><CheckCircle2 className="w-4 h-4 mr-1" /> Done</div>}
                                </div>
                                <p className="text-gray-600 text-sm mb-4">{challenge.description}</p>
                                <div className="mb-4">
                                    <div className="flex justify-between text-xs font-semibold mb-1">
                                        <span>Progress: <span className="text-gray-800">{progress} / {challenge.goal}</span></span>
                                        <span className="text-gray-800">{Math.min(Math.round((progress / challenge.goal) * 100), 100)}%</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                        <div className={`${bgColor} h-2 rounded-full transition-all`} style={{ width: `${Math.min((progress / challenge.goal) * 100, 100)}%` }} />
                                    </div>
                                </div>
                                {(challenge.rewardValue && !isCompleted) && (
                                    <p className="text-xs text-yellow-700 font-medium flex items-center gap-1">
                                        <Award className="w-3 h-3" /> Potential Reward: {challenge.rewardValue} AI Credits
                                    </p>
                                )}
                                {customChallenges.some(c => c.id === challenge.id) && (
                                    <button onClick={(e) => { e.stopPropagation(); deleteCustomChallenge(challenge.id); }} className="absolute bottom-4 right-4 text-gray-400 hover:text-red-500 p-1 rounded-full bg-white">
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                )}
                            </motion.div>
                        );
                    }) : (
                        <div className="md:col-span-2 text-center py-10 text-gray-500">
                            <Search className="w-8 h-8 mx-auto mb-2" />
                            <p className="font-semibold">No challenges found matching "{searchTerm}".</p>
                        </div>
                    )}
                </AnimatePresence>
            </div>

            <ChallengeCreateModal isOpen={createModalOpen} onClose={() => setCreateModalOpen(false)} />
        </div>
    );
};

// --- Badge Collection Component ---
const BadgeCollection = ({ completedChallenges, challenges }) => {
    const uniqueBadges = useMemo(() => {
        const map = new Map();
        const lookup = new Map(challenges.map(c => [c.id, c]));
        completedChallenges.forEach(comp => {
            if (!map.has(comp.challengeId)) {
                const ch = lookup.get(comp.challengeId);
                if (ch) map.set(comp.challengeId, { ...ch, completedAt: comp.completedAt, reward: comp.reward });
            }
        });
        return Array.from(map.values());
    }, [completedChallenges, challenges]);

    const sorted = uniqueBadges.sort((a, b) => (b.completedAt?.toDate() || 0) - (a.completedAt?.toDate() || 0));

    if (sorted.length === 0) return (
        <div className="text-center py-8 bg-white rounded-xl shadow-lg border border-gray-100">
            <Trophy className="w-12 h-12 text-gray-300 mx-auto mb-3" />
            <p className="text-lg font-semibold text-gray-700">No badges yet</p>
            <p className="text-sm text-gray-500 mt-0.5">Complete challenges to earn badges here!</p>
        </div>
    );

    return (
        <div className="bg-white p-5 rounded-xl shadow-lg border">
            <h3 className="text-xl font-bold text-gray-800 mb-5">🏆 My Badges ({sorted.length})</h3>
            <div className="flex flex-wrap justify-start gap-4 sm:gap-6">
                <AnimatePresence>
                    {sorted.map((badge, i) => {
                        const bg = BG_COLORS[badge.color || 'grey'];
                        const sh = SHADOW_COLORS[badge.color || 'grey'];
                        return (
                            <motion.div key={badge.id} initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.05 }}
                                className="flex flex-col items-center gap-1 hover:scale-105 cursor-pointer w-16">
                                <div className={`relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full ${bg} ${sh}`}>
                                    {getIcon(badge.iconName, { className: "w-7 h-7 sm:w-9 sm:h-9 text-white" })}
                                    <span className="absolute top-2 left-2 w-4 h-2 bg-white/30 rounded-full blur-sm rotate-45" />
                                </div>
                                <span className="text-xs sm:text-sm font-semibold text-gray-600 text-center">{badge.title}</span>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </div>
    );
};

// --- Challenge Create Modal (FULLY INCLUDED) ---
const ChallengeCreateModal = ({ isOpen, onClose }) => {
    const { db, userId, showCustomModal } = useContext(AppContext);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [dataSource, setDataSource] = useState('foodEntries');
    const [metric, setMetric] = useState('unique_days');
    const [goal, setGoal] = useState('3');
    const [iconName, setIconName] = useState('Star');
    const [color, setColor] = useState('grey');
    const [isSaving, setIsSaving] = useState(false);

    const dataSources = [
        { value: 'foodEntries', label: 'Food Logs' },
        { value: 'exerciseEntries', label: 'Exercise Logs' },
        { value: 'hydrationEntries', label: 'Hydration Logs' },
        { value: 'symptomEntries', label: 'Symptom Logs' },
        { value: 'medicationLogs', label: 'Medication Logs' },
    ];

    const metrics = [
        { value: 'unique_days', label: 'Log on X different days' },
        { value: 'total_count', label: 'Log a total of X times' },
    ];

    const icons = ['Star', 'Zap', 'Target', 'Trophy', 'Bed', 'Utensils', 'Activity', 'Droplet', 'Camera', 'BrainCircuit', 'Pill'];
    const colors = ['grey', 'blue', 'green', 'purple', 'orange', 'red', 'indigo'];

    const handleSubmit = async (e) => {
        e.preventDefault();
        const goalNum = parseInt(goal, 10);
        if (!title || !goalNum || goalNum < 1) {
            showCustomModal("Please fill in a title and a valid goal (1 or more).");
            return;
        }
        setIsSaving(true);
        try {
            await addDoc(collection(db, `users/${userId}/customChallenges`), {
                title,
                description,
                dataSource,
                metric,
                goal: goalNum,
                iconName,
                color,
                createdAt: serverTimestamp()
            });
            showCustomModal("Custom challenge created!");
            onClose();
            setTitle('');
            setDescription('');
            setDataSource('foodEntries');
            setMetric('unique_days');
            setGoal('3');
            setIconName('Star');
            setColor('grey');
        } catch (error) {
            console.error("Error creating challenge:", error);
            showCustomModal("Failed to create challenge. Please try again.");
        }
        setIsSaving(false);
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] flex flex-col">
                <form onSubmit={handleSubmit} className="flex flex-col h-full min-h-0">
                    <div className="flex justify-between items-center p-5 border-b flex-shrink-0">
                        <h3 className="text-xl font-bold text-gray-800">Create Custom Challenge</h3>
                        <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-gray-100">
                            <X className="w-5 h-5 text-gray-600" />
                        </button>
                    </div>

                    <div className="p-5 space-y-4 overflow-y-auto flex-1 min-h-0">
                        <div>
                            <label htmlFor="title" className="block text-sm font-semibold text-gray-700 mb-1">Title</label>
                            <input
                                type="text"
                                id="title"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g., Hydration Hero"
                                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="description" className="block text-sm font-semibold text-gray-700 mb-1">Description (Optional)</label>
                            <input
                                type="text"
                                id="description"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="e.g., Log hydration 5 days in a row"
                                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                            />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="dataSource" className="block text-sm font-semibold text-gray-700 mb-1">Tracker</label>
                                <select id="dataSource" value={dataSource} onChange={(e) => setDataSource(e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500">
                                    {dataSources.map(ds => <option key={ds.value} value={ds.value}>{ds.label}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="metric" className="block text-sm font-semibold text-gray-700 mb-1">Goal Type</label>
                                <select id="metric" value={metric} onChange={(e) => setMetric(e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500">
                                    {metrics.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="goal" className="block text-sm font-semibold text-gray-700 mb-1">Goal</label>
                            <input
                                type="number"
                                id="goal"
                                min="1"
                                value={goal}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => setGoal(e.target.value.replace(/[^0-9]/g, ''))}
                                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Icon</label>
                                <div className="flex flex-wrap gap-2 p-2 border border-gray-300 rounded-lg bg-gray-50">
                                    {icons.map(icon => (
                                        <button type="button" key={icon} onClick={() => setIconName(icon)} className={`p-2 rounded-lg ${iconName === icon ? 'bg-blue-200 ring-2 ring-blue-600' : 'bg-white hover:bg-gray-100 border'}`}>
                                            {getIcon(icon, { className: 'w-5 h-5 text-gray-700' })}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-gray-700 mb-1">Color</label>
                                <div className="flex flex-wrap gap-2 p-2 border border-gray-300 rounded-lg bg-gray-50">
                                    {colors.map(c => (
                                        <button type="button" key={c} onClick={() => setColor(c)} className={`w-8 h-8 rounded-full ${BG_COLORS[c]} ${color === c ? 'ring-2 ring-blue-600 ring-offset-2' : 'hover:opacity-80 transition-opacity'}`}></button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex justify-end items-center p-5 bg-gray-50 rounded-b-2xl flex-shrink-0 border-t">
                        <button type="button" onClick={onClose} className="px-4 py-2 mr-3 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 transition-colors text-sm">
                            Cancel
                        </button>
                        <button type="submit" disabled={isSaving} className="px-4 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 font-semibold flex items-center gap-2 disabled:bg-gray-400 transition-colors text-sm">
                            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                            {isSaving ? "Saving..." : "Create Challenge"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default ChallengesPage;