// src/components/pages/ChallengesPage.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import {
    collection, query, orderBy, onSnapshot, doc, addDoc, serverTimestamp,
    deleteDoc, runTransaction, increment
} from 'firebase/firestore';
import AppContext from '../../contexts/AppContext';
import {
    Loader2, Trophy, Droplet, Activity, Utensils, ShieldAlert, CheckCircle2, Target,
    Plus, X, Award, Zap, Star, Trash2, Camera, BrainCircuit, Pill, Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { differenceInCalendarDays } from 'date-fns';

// --- CORRECTED CHALLENGE DEFINITIONS ---
const CHALLENGES_LIST = [
    { id: 'HYDRATE_3_DAYS', title: 'Hydration Starter', description: 'Log your water intake on 3 different days this week.', goal: 3, iconName: 'Droplet', color: 'blue', dataSource: 'hydrationEntries', metric: 'unique_days' },
    { id: 'FITNESS_3_DAYS', title: 'Fitness Fan', description: 'Log 3 separate exercise sessions this week.', goal: 3, iconName: 'Activity', color: 'orange', dataSource: 'exerciseEntries', metric: 'total_count' },
    { id: 'FOOD_5_DAYS', title: 'Consistent Eater', description: 'Log food entries on 5 different days this week.', goal: 5, iconName: 'Utensils', color: 'green', dataSource: 'foodEntries', metric: 'unique_days' },
    { id: 'SYMPTOM_2_LOGS', title: 'Mindful Logger', description: 'Log at least 2 symptoms this week to find patterns.', goal: 2, iconName: 'ShieldAlert', color: 'red', dataSource: 'symptomEntries', metric: 'total_count' },
    { id: 'LOGGER_PRO', title: 'Tracker Pro', description: 'Log at least one of each: Food, Exercise, and Hydration.', goal: 3, iconName: 'Target', color: 'indigo', dataSource: 'mixed', metric: 'logger_pro' },

    // Token Reward Challenges (FIXED GOALS)
    { id: 'IMAGE_ANALYSIS_CONTINUOUS_25', title: 'Image Streak Master', description: 'Analyze food images for 25 continuous days. Reward: 1000 AI Credits.', goal: 25, iconName: 'Camera', color: 'purple', dataSource: 'imageAnalysisHistory', metric: 'continuous_days', rewardType: 'token', rewardValue: 1000, daysToTrack: 30 },
    { id: 'AI_FOOD_LOG_CONTINUOUS_20', title: 'AI Logging Streak', description: 'Log food using the AI log feature for 20 continuous days. Reward: 300 AI Credits.', goal: 20, iconName: 'BrainCircuit', color: 'blue', dataSource: 'foodEntries', metric: 'continuous_days_ai', rewardType: 'token', rewardValue: 300, daysToTrack: 25 },
    { id: 'EXERCISE_CONTINUOUS_20', title: 'Exercise Streak', description: 'Log exercise for 20 continuous days. Reward: 300 AI Credits.', goal: 1, iconName: 'Activity', color: 'green', dataSource: 'exerciseEntries', metric: 'continuous_days', rewardType: 'token', rewardValue: 300, daysToTrack: 25 },
    { id: 'HYDRATE_500ML_CONTINUOUS_20', title: 'Hydration Streak', description: 'Log a minimum of 500mL of water for 20 continuous days. Reward: 350 AI Credits.', goal: 20, iconName: 'Droplet', color: 'blue', dataSource: 'hydrationEntries', metric: 'continuous_days_with_threshold', threshold: 500, rewardType: 'token', rewardValue: 350, daysToTrack: 25 },
    { id: 'MEDICATION_LOG_21_DAYS', title: 'Medication Commitment', description: 'Log any scheduled medication dose (taken/skipped) for 21 continuous days. Reward: 300 AI Credits.', goal: 21, iconName: 'Pill', color: 'red', dataSource: 'medicationLogs', metric: 'continuous_days', rewardType: 'token', rewardValue: 300, daysToTrack: 25 },
    { id: 'MEDICATION_ADHERENCE_80_CONTINUOUS', title: 'Adherence Pro Streak', description: 'Maintain an 80% daily adherence rate for 21 continuous days. Reward: 800 AI Credits.', goal: 21, iconName: 'Pill', color: 'purple', dataSource: 'medicationLogs', metric: 'continuous_adherence_with_threshold', threshold: 80, rewardType: 'token', rewardValue: 800, daysToTrack: 30 },
];

// Icon & Color Mappings
const ICONS = {
    Droplet: (p) => <Droplet {...p} />,
    Activity: (p) => <Activity {...p} />,
    Utensils: (p) => <Utensils {...p} />,
    ShieldAlert: (p) => <ShieldAlert {...p} />,
    Target: (p) => <Target {...p} />,
    Zap: (p) => <Zap {...p} />,
    Star: (p) => <Star {...p} />,
    Trophy: (p) => <Trophy {...p} />,
    Camera: (p) => <Camera {...p} />,
    BrainCircuit: (p) => <BrainCircuit {...p} />,
    Pill: (p) => <Pill {...p} />,
    Default: (p) => <Star {...p} />
};
const getIcon = (name, props = {}) => (ICONS[name] || ICONS.Default)(props);

const BORDER_COLORS = { blue: 'border-blue-500', orange: 'border-orange-500', purple: 'border-purple-500', green: 'border-green-500', red: 'border-red-500', indigo: 'border-indigo-500', grey: 'border-gray-500' };
const BG_COLORS = { blue: 'bg-blue-600', orange: 'bg-orange-500', purple: 'bg-purple-600', green: 'bg-green-600', red: 'bg-red-500', indigo: 'bg-indigo-600', grey: 'bg-gray-500' };
const SHADOW_COLORS = { blue: 'shadow-xl shadow-blue-500/50', orange: 'shadow-xl shadow-orange-500/50', purple: 'shadow-xl shadow-purple-500/50', green: 'shadow-xl shadow-green-500/50', red: 'shadow-xl shadow-red-500/50', indigo: 'shadow-xl shadow-indigo-500/50', grey: 'shadow-xl shadow-gray-500/50' };

// --- Helper Functions ---
const getDateKeyAndObject = (entry) => {
    let dateObj, dateKey;
    if (entry.date) {
        dateKey = entry.date;
        const parts = dateKey.split('-');
        if (parts.length === 3) {
            const year = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            const day = parseInt(parts[2], 10);
            dateObj = new Date(year, month - 1, day);
        }
    } else if (entry.timestamp) {
        if (entry.timestamp.toDate) dateObj = entry.timestamp.toDate();
        else dateObj = new Date(entry.timestamp);
        if (dateObj instanceof Date && !isNaN(dateObj)) {
            dateObj.setHours(0, 0, 0, 0);
            const y = dateObj.getFullYear();
            const m = dateObj.getMonth() + 1;
            const d = dateObj.getDate();
            dateKey = `${y}-${m.toString().padStart(2, '0')}-${d.toString().padStart(2, '0')}`;
        }
    }
    if (dateKey && dateObj instanceof Date && !isNaN(dateObj)) return { dateKey, dateObj };
    return null;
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

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dailyLogData = {};
    entries
        .filter(entry => !isAiLog || (isAiLog && entry.notes && entry.notes.includes("AI analysis failed:") === false))
        .forEach(entry => {
            const result = getDateKeyAndObject(entry);
            if (!result) return;
            const { dateKey, dateObj } = result;

            if (!dailyLogData[dateKey]) {
                dailyLogData[dateKey] = { totalAmount: 0, hasLog: false, date: dateObj };
            }
            const amount = Number(entry.amount || entry.duration || 1);
            dailyLogData[dateKey].totalAmount += amount;
            dailyLogData[dateKey].hasLog = true;
        });

    const requiredDates = Object.values(dailyLogData)
        .filter(logData => (threshold > 0 && logData.totalAmount >= threshold) || (threshold === 0 && logData.hasLog))
        .map(d => d.date)
        .sort((a, b) => a.getTime() - b.getTime());

    if (requiredDates.length === 0) return 0;

    let currentStreak = 0;
    let finalStreak = 0;

    for (let i = 0; i < requiredDates.length; i++) {
        const date = requiredDates[i];

        if (i === 0) {
            currentStreak = 1;
        } else {
            const previousDate = requiredDates[i - 1];
            const diff = differenceInCalendarDays(date, previousDate);

            if (diff === 1) {
                currentStreak++;
            } else if (diff > 1) {
                currentStreak = 1;
            }
        }

        const diffFromToday = differenceInCalendarDays(today, date);
        if (diffFromToday <= 1) {
            finalStreak = Math.max(finalStreak, currentStreak);
        }
    }

    return finalStreak;
};

const getContinuousAdherenceDays = (logs, threshold) => {
    if (!logs || logs.length === 0) return 0;

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const dailyAdherence = {};

    logs.forEach(log => {
        const result = getDateKeyAndObject(log);
        if (!result) return;
        const { dateKey, dateObj } = result;

        if (!dailyAdherence[dateKey]) {
            dailyAdherence[dateKey] = { taken: 0, totalLogged: 0, date: dateObj };
        }

        if (log.status === 'taken' || log.status === 'skipped') {
            dailyAdherence[dateKey].totalLogged++;
            if (log.status === 'taken') {
                dailyAdherence[dateKey].taken++;
            }
        }
    });

    const requiredDates = Object.values(dailyAdherence)
        .filter(dayData => {
            if (dayData.totalLogged === 0) return false;
            const rate = (dayData.taken / dayData.totalLogged) * 100;
            return rate >= threshold;
        })
        .map(d => d.date)
        .sort((a, b) => a.getTime() - b.getTime());

    if (requiredDates.length === 0) return 0;

    let currentStreak = 0;
    let finalStreak = 0;

    for (let i = 0; i < requiredDates.length; i++) {
        const date = requiredDates[i];

        if (i === 0) {
            currentStreak = 1;
        } else {
            const prev = requiredDates[i - 1];
            const diff = differenceInCalendarDays(date, prev);
            if (diff === 1) {
                currentStreak++;
            } else {
                currentStreak = 1;
            }
        }

        const diffFromToday = differenceInCalendarDays(today, date);
        if (diffFromToday <= 1) {
            finalStreak = Math.max(finalStreak, currentStreak);
        }
    }

    return finalStreak;
};

// --- Main Component ---
const ChallengesPage = () => {
    const { db, userId, showCustomModal } = useContext(AppContext);

    const [loading, setLoading] = useState(true);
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

    // Listeners
    useEffect(() => {
        if (!db || !userId) return;
        const unsubs = [];
        const collections = ['hydrationEntries', 'exerciseEntries', 'foodEntries', 'symptomEntries', 'imageAnalysisHistory', 'medicationLogs'];
        collections.forEach(col => {
            unsubs.push(onSnapshot(collection(db, `users/${userId}/${col}`), snap => {
                const data = snap.docs.map(d => ({ id: d.id, ...d.data() }));
                if (col === 'hydrationEntries') setHydrationEntries(data);
                else if (col === 'exerciseEntries') setExerciseEntries(data);
                else if (col === 'foodEntries') setFoodEntries(data);
                else if (col === 'symptomEntries') setSymptomEntries(data);
                else if (col === 'imageAnalysisHistory') setImageAnalysisHistory(data);
                else if (col === 'medicationLogs') setMedicationLogs(data);
            }));
        });
        unsubs.push(onSnapshot(collection(db, `users/${userId}/completedChallenges`), snap => {
            setCompletedChallenges(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }));
        unsubs.push(onSnapshot(collection(db, `users/${userId}/customChallenges`), snap => {
            setCustomChallenges(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        }));
        setLoading(false);
        return () => unsubs.forEach(u => u());
    }, [db, userId]);

    const allChallenges = [...CHALLENGES_LIST, ...customChallenges];

    const getEntriesForSource = (source) => {
        switch (source) {
            case 'hydrationEntries': return hydrationEntries;
            case 'exerciseEntries': return exerciseEntries;
            case 'foodEntries': return foodEntries;
            case 'symptomEntries': return symptomEntries;
            case 'imageAnalysisHistory': return imageAnalysisHistory;
            case 'medicationLogs': return medicationLogs;
            default: return [];
        }
    };

    const getProgressForChallenge = (challenge) => {
        const entries = getEntriesForSource(challenge.dataSource);
        switch (challenge.metric) {
            case 'unique_days': return getUniqueDays(entries);
            case 'total_count': return entries.length;
            case 'continuous_days': return getContinuousDays(entries);
            case 'continuous_days_ai': return getContinuousDays(entries, true);
            case 'continuous_days_with_threshold': return getContinuousDays(entries, false, challenge.threshold || 0);
            case 'continuous_adherence_with_threshold': return getContinuousAdherenceDays(entries, challenge.threshold || 0);
            case 'logger_pro':
                return (foodEntries.length > 0 ? 1 : 0) + (exerciseEntries.length > 0 ? 1 : 0) + (hydrationEntries.length > 0 ? 1 : 0);
            default: return 0;
        }
    };

    // FIXED: Atomic completion with transaction (prevents double rewards)
    const completeChallenge = async (challenge) => {
        const progress = getProgressForChallenge(challenge);
        if (progress < challenge.goal) return;

        const completedRef = doc(db, `users/${userId}/completedChallenges`, challenge.id);
        const userRef = doc(db, `users/${userId}`);

        try {
            await runTransaction(db, async (transaction) => {
                const completedSnap = await transaction.get(completedRef);
                if (completedSnap.exists()) return; // Already completed

                transaction.set(completedRef, {
                    challengeId: challenge.id,
                    title: challenge.title,
                    iconName: challenge.iconName || 'Star',
                    color: challenge.color || 'grey',
                    completedAt: serverTimestamp(),
                    rewardType: challenge.rewardType || null,
                    rewardValue: challenge.rewardValue || 0
                });

                if (challenge.rewardType === 'token' && challenge.rewardValue) {
                    transaction.update(userRef, {
                        totalTokens: increment(challenge.rewardValue),
                        challengesTokenCredits: increment(challenge.rewardValue)
                    });
                }
            });

            if (challenge.rewardType === 'token') {
                showCustomModal(`Congratulations! You've earned ${challenge.rewardValue} AI Credits for "${challenge.title}"!`);
            } else {
                showCustomModal(`Challenge Complete: ${challenge.title}!`);
            }
        } catch (err) {
            console.error("Error completing challenge:", err);
        }
    };

    // Auto-check completions
    useEffect(() => {
        if (loading) return;
        allChallenges.forEach(challenge => {
            const progress = getProgressForChallenge(challenge);
            const isCompleted = completedChallenges.some(c => c.challengeId === challenge.id || c.id === challenge.id);
            if (progress >= challenge.goal && !isCompleted) {
                completeChallenge(challenge);
            }
        });
    }, [allChallenges, completedChallenges, loading, hydrationEntries, exerciseEntries, foodEntries, symptomEntries, imageAnalysisHistory, medicationLogs]);

    const filteredChallenges = useMemo(() => {
        if (!searchTerm) return allChallenges;
        const term = searchTerm.toLowerCase();
        return allChallenges.filter(c => c.title.toLowerCase().includes(term) || c.description.toLowerCase().includes(term));
    }, [allChallenges, searchTerm]);

    const deleteCustomChallenge = async (id) => {
        try {
            await deleteDoc(doc(db, `users/${userId}/customChallenges`, id));
            showCustomModal('Custom challenge deleted.');
        } catch (error) {
            console.error('Error deleting challenge:', error);
            showCustomModal('Failed to delete challenge.');
        }
    };

    if (loading) {
        return <div className="flex justify-center p-12"><Loader2 className="w-8 h-8 animate-spin text-blue-600" /></div>;
    }

    return (
        <div className="max-w-4xl mx-auto p-4 md:p-6 space-y-8">
            {/* Header and Search */}
            <div className="flex flex-col md:flex-row md:justify-between md:items-center pb-2 border-b border-gray-200 gap-4">
                <h2 className="text-3xl font-extrabold text-gray-900">Challenges</h2>
                <div className="relative w-full md:w-80">
                    <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        type="text"
                        placeholder="Search by challenge name..."
                        value={searchTerm}
                        onChange={(e) => setSearchTerm(e.target.value)}
                        className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-blue-500 focus:border-blue-500 transition-shadow"
                    />
                </div>
            </div>

            {/* Create Custom Challenge Button */}
            <div className="flex justify-center md:justify-end">
                <button
                    onClick={() => setCreateModalOpen(true)}
                    className="px-4 py-2 bg-blue-600 text-white rounded-full text-sm font-semibold flex items-center gap-1 shadow-md hover:bg-blue-700 transition-colors"
                >
                    <Plus className="w-4 h-4" /> Create Custom Challenge
                </button>
            </div>

            {/* My Badges Section */}
            <BadgeCollection completedChallenges={completedChallenges} challenges={allChallenges} />

            <h3 className="text-2xl font-bold text-gray-800 pt-2 pb-1 border-b">Active Challenges</h3>

            {/* Challenges Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <AnimatePresence>
                    {filteredChallenges.length > 0 ? (
                        filteredChallenges.map(challenge => {
                            const progress = getProgressForChallenge(challenge);
                            const isCompleted = completedChallenges.some(c => c.challengeId === challenge.id || c.id === challenge.id);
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
                                    transition={{ duration: 0.3 }}
                                    className={`relative bg-white rounded-xl shadow-lg p-5 border-l-4 ${borderColor} ${isCompleted ? 'ring-2 ring-green-400' : ''} hover:shadow-xl transition-all`}
                                >
                                    <div className="flex justify-between items-start mb-3">
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 flex items-center justify-center rounded-full ${bgColor} text-white ${shadowColor} flex-shrink-0`}>
                                                {getIcon(challenge.iconName, { className: "w-5 h-5" })}
                                            </div>
                                            <h3 className="text-lg font-bold text-gray-800 leading-snug pr-8">{challenge.title}</h3>
                                        </div>
                                        {isCompleted && (
                                            <div className="flex items-center text-green-600 font-semibold text-sm flex-shrink-0">
                                                <CheckCircle2 className="w-4 h-4 mr-1" /> Done
                                            </div>
                                        )}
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
                                        <button
                                            onClick={(e) => { e.stopPropagation(); deleteCustomChallenge(challenge.id); }}
                                            className="absolute bottom-4 right-4 text-gray-400 hover:text-red-500 p-1 rounded-full bg-white transition-colors"
                                            title="Delete Custom Challenge"
                                        >
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    )}
                                </motion.div>
                            );
                        })
                    ) : (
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
        const badgeMap = new Map();
        const challengeLookup = new Map(challenges.map(c => [c.id, c]));

        completedChallenges.forEach(comp => {
            if (!badgeMap.has(comp.challengeId)) {
                const challenge = challengeLookup.get(comp.challengeId);
                if (challenge) {
                    badgeMap.set(comp.challengeId, {
                        ...challenge,
                        completedAt: comp.completedAt,
                        reward: comp.reward
                    });
                }
            }
        });

        return Array.from(badgeMap.values());
    }, [completedChallenges, challenges]);

    const sortedBadges = uniqueBadges.sort((a, b) => {
        const dateA = a.completedAt?.toDate() || new Date(0);
        const dateB = b.completedAt?.toDate() || new Date(0);
        return dateB.getTime() - dateA.getTime();
    });

    if (sortedBadges.length === 0) {
        return (
            <div className="text-center py-8 bg-white rounded-xl shadow-lg border border-gray-100">
                <Trophy className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                <p className="text-lg font-semibold text-gray-700">No badges yet</p>
                <p className="text-sm text-gray-500 mt-0.5">Complete challenges to earn badges here!</p>
            </div>
        );
    }

    return (
        <div className="bg-white p-5 rounded-xl shadow-lg border">
            <h3 className="text-xl font-bold text-gray-800 mb-5">🏆 My Badges ({sortedBadges.length})</h3>
            <div className="flex flex-wrap justify-start gap-4 sm:gap-6">
                <AnimatePresence>
                    {sortedBadges.map((badge, index) => {
                        const finalColor = badge.color || 'grey';
                        const badgeBg = BG_COLORS[finalColor];
                        const badgeShadow = SHADOW_COLORS[finalColor];

                        return (
                            <motion.div
                                key={badge.id}
                                className="flex flex-col items-center gap-1 transition-transform duration-200 hover:scale-105 cursor-pointer flex-shrink-0 w-16"
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: index * 0.05, duration: 0.3 }}
                                title={`${badge.title} (Completed ${badge.completedAt ? new Date(badge.completedAt.toDate()).toLocaleDateString() : 'N/A'})`}
                            >
                                <div className={`relative w-14 h-14 sm:w-16 sm:h-16 flex items-center justify-center rounded-full ${badgeBg} ${badgeShadow}`}>
                                    {getIcon(badge.iconName, { className: "w-7 h-7 sm:w-9 sm:h-9 text-white" })}
                                    <span className="absolute top-2 left-2 w-4 h-2 bg-white/30 rounded-full blur-sm rotate-45" />
                                </div>
                                <span className="text-xs sm:text-sm font-semibold text-gray-600 text-center leading-tight">
                                    {badge.title}
                                </span>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>
        </div>
    );
};

// --- Challenge Creation Modal ---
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
            setGoal('3');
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