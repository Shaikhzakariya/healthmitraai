// src/components/pages/ChallengesPage.js
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { collection, query, where, getDocs, orderBy, addDoc, onSnapshot, doc, setDoc, serverTimestamp, deleteDoc, updateDoc, increment, runTransaction } from 'firebase/firestore'; 
import AppContext from '../../contexts/AppContext';
import { Loader2, Trophy, Droplet, Activity, Utensils, Bed, ShieldAlert, CheckCircle2, Target, Plus, X, Award, Zap, Star, Trash2, Camera, BrainCircuit } from 'lucide-react'; 
import { motion, AnimatePresence } from 'framer-motion';
import { differenceInCalendarDays, parseISO } from 'date-fns'; 

// --- Static Challenge Definitions ---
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
        dataSource: 'mixed', // Special case
        metric: 'logger_pro' // Special case
    },
    // --- TOKEN REWARD CHALLENGES ---
    {
        id: 'IMAGE_ANALYSIS_CONTINUOUS_25',
        title: 'Image Streak Master',
        description: 'Analyze food images for 25 continuous days. Reward: 1000 AI Credits.',
        goal: 1,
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
        goal: 1,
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
        goal: 20,
        iconName: 'Activity',
        color: 'green',
        dataSource: 'exerciseEntries',
        metric: 'continuous_days',
        rewardType: 'token',
        rewardValue: 300,
        daysToTrack: 25
    },
];

// --- Icon Mapping ---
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
    Default: (props) => <Star {...props} />
};

const getIcon = (iconName, props = {}) => {
    const IconComponent = ICONS[iconName] || ICONS.Default;
    return <IconComponent {...props} />;
};

// --- Color Mappings ---
const BORDER_COLORS = {
    blue: 'border-blue-500',
    orange: 'border-orange-500',
    purple: 'border-purple-500',
    green: 'border-green-500',
    red: 'border-red-500',
    indigo: 'border-indigo-500',
    grey: 'border-gray-500'
};

const BG_COLORS = {
    blue: 'bg-blue-500',
    orange: 'bg-orange-500',
    purple: 'bg-purple-500',
    green: 'bg-green-500',
    red: 'bg-red-500',
    indigo: 'bg-indigo-500',
    grey: 'bg-gray-500'
};

const SHADOW_COLORS = {
    blue: 'shadow-lg shadow-blue-500/40',
    orange: 'shadow-lg shadow-orange-500/40',
    purple: 'shadow-lg shadow-purple-500/40',
    green: 'shadow-lg shadow-green-500/40',
    red: 'shadow-lg shadow-red-500/40',
    indigo: 'shadow-lg shadow-indigo-500/40',
    grey: 'shadow-lg shadow-gray-500/40'
};

// --- Helper: Get unique days from a list of entries ---
const getUniqueDays = (entries) => {
    if (!entries) return 0;
    const dates = new Set();
    entries.forEach(entry => {
        let date;
        if (entry.timestamp && entry.timestamp.toDate) {
            date = entry.timestamp.toDate().toISOString().split('T')[0];
        } else if (entry.timestamp) {
            date = entry.timestamp.split('T')[0];
        } else if (entry.date) {
            date = entry.date;
        }
        if (date) dates.add(date);
    });
    return dates.size;
};

// --- Helper: Get continuous days from a list of date strings/objects ---
const getContinuousDays = (entries, isAiLog = false) => {
    if (!entries || entries.length === 0) return 0;

    // Filter for AI logs if required, and map to date strings
    let dateStrings = entries
        .filter(entry => !isAiLog || (isAiLog && entry.notes && entry.notes.includes("AI analysis failed:") === false)) // Crude AI log filter
        .map(entry => {
            let date;
            if (entry.timestamp && entry.timestamp.toDate) {
                date = entry.timestamp.toDate().toISOString().split('T')[0];
            } else if (entry.timestamp) {
                date = entry.timestamp.split('T')[0];
            } else if (entry.date) {
                date = entry.date;
            }
            return date;
        })
        .filter(d => d); 

    // Get unique, sorted dates
    const uniqueDates = Array.from(new Set(dateStrings))
        .map(d => parseISO(d))
        .sort((a, b) => b.getTime() - a.getTime()); // Sort descending

    let continuousDays = 0;
    let currentDate = new Date();
    currentDate.setHours(0, 0, 0, 0);

    for (const date of uniqueDates) {
        const diff = differenceInCalendarDays(currentDate, date);

        if (diff === 0) { // Today
            continuousDays++;
        } else if (diff === 1) { // Yesterday
            continuousDays++;
        } else if (diff > 1) {
            if (date.toISOString().split('T')[0] === uniqueDates[uniqueDates.indexOf(date) - 1]?.toISOString().split('T')[0]) {
                 continue;
            }
            break; // Streak broken
        } else {
            continue;
        }
        currentDate = date; // Move the reference point back
    }
    
    // Correctly handle the streak ending yesterday.
    const latestDate = uniqueDates[0];
    if (latestDate && differenceInCalendarDays(new Date(), latestDate) > 1) {
        return 0; // Streak must include today or yesterday
    }

    return continuousDays;
};

// --- Helper: Calculate dynamic progress ---
const calculateProgress = (challenge, allData) => {
    const { metric, dataSource, goal } = challenge;
    let currentProgress = 0;

    switch (metric) {
        case 'unique_days':
            currentProgress = getUniqueDays(allData[dataSource]);
            break;
        case 'total_count':
            currentProgress = allData[dataSource]?.length || 0;
            break;
        case 'logger_pro':
            let score = 0;
            if (allData.foodEntries?.length > 0) score++;
            if (allData.exerciseEntries?.length > 0) score++;
            if (allData.hydrationEntries?.length > 0) score++;
            currentProgress = score;
            break;
        case 'continuous_days':
            currentProgress = getContinuousDays(allData[dataSource]);
            break;
        case 'continuous_days_ai':
            const aiFoodEntries = allData.foodEntries;
            currentProgress = getContinuousDays(aiFoodEntries, true);
            break;
        default:
            currentProgress = 0;
    }
    return Math.min(currentProgress, goal);
};

// --- Main Challenges Page Component ---
const ChallengesPage = () => {
    const { db, userId, isAuthenticated, showCustomModal } = useContext(AppContext);
    const [loading, setLoading] = useState(true);
    const [allData, setAllData] = useState({});
    const [customChallenges, setCustomChallenges] = useState([]);
    const [completedBadges, setCompletedBadges] = useState([]);
    const [completedTokenChallenges, setCompletedTokenChallenges] = useState({});
    const [isModalOpen, setIsModalOpen] = useState(false);

    // 1. Fetch data from all trackers and challenges/badges
    useEffect(() => {
        if (!db || !userId || !isAuthenticated) {
            setLoading(false);
            return;
        }

        const fetchAllData = async () => {
            setLoading(true);
            try {
                // Fetch window: 7 days for weekly challenges, 40 days for streaks.
                const sevenDaysAgo = new Date();
                sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
                const sevenDaysAgoISO = sevenDaysAgo.toISOString();

                const fortyDaysAgo = new Date();
                fortyDaysAgo.setDate(fortyDaysAgo.getDate() - 40);
                const fortyDaysAgoISO = fortyDaysAgo.toISOString();

                // --- Data Fetching (for progress) ---
                const collectionsToFetch = [
                    'hydrationEntries',
                    'symptomEntries'
                ];
                
                // Collections requiring longer fetch range for streak checks
                const longRangeCollections = ['foodEntries', 'exerciseEntries', 'imageAnalysisHistory'];

                const dataPromises = collectionsToFetch.map(async (collectionName) => {
                    const path = `users/${userId}/${collectionName}`;
                    // Use a 7-day filter for normal weekly challenges
                    const q = query(collection(db, path), where('timestamp', '>=', sevenDaysAgoISO));
                    const snapshot = await getDocs(q);
                    return { [collectionName]: snapshot.docs.map(doc => doc.data()) };
                });
                
                // Add promises for long-range collections (used for streaks)
                longRangeCollections.forEach(collectionName => {
                    dataPromises.push((async () => {
                        const path = `users/${userId}/${collectionName}`;
                        // Fetch 40 days of data using timestamp for reliable streak checking.
                        const q = query(collection(db, path), where('timestamp', '>=', fortyDaysAgoISO));
                        const snapshot = await getDocs(q);
                        return { [collectionName]: snapshot.docs.map(doc => doc.data()) };
                    })());
                });

                const results = await Promise.all(dataPromises);
                setAllData(Object.assign({}, ...results));

            } catch (error) {
                console.error("Error fetching challenge data:", error);
                showCustomModal("Could not load challenge data. Please try again.");
            }
            setLoading(false);
        };

        // --- Challenge/Badge Listeners (real-time) ---
        const customChallengesRef = collection(db, `users/${userId}/customChallenges`);
        const qCustom = query(customChallengesRef, orderBy('createdAt', 'desc'));
        const unsubCustom = onSnapshot(qCustom, (snapshot) => {
            setCustomChallenges(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        }, err => console.error("Error fetching custom challenges:", err));

        const badgesRef = collection(db, `users/${userId}/completedBadges`);
        const qBadges = query(badgesRef, orderBy('completedAt', 'desc'));
        const unsubBadges = onSnapshot(qBadges, (snapshot) => {
            setCompletedBadges(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
        }, err => console.error("Error fetching badges:", err));

        // Listener for token challenge completions status
        const tokenChallengesRef = doc(db, `users/${userId}`);
        const unsubToken = onSnapshot(tokenChallengesRef, (docSnap) => {
            if (docSnap.exists() && docSnap.data().completedTokenChallenges) {
                setCompletedTokenChallenges(docSnap.data().completedTokenChallenges);
            }
        }, err => console.error("Error fetching token challenges status:", err));

        fetchAllData(); // Initial data fetch

        return () => {
            unsubCustom();
            unsubBadges();
            unsubToken(); 
        }; // Cleanup listeners

    }, [db, userId, isAuthenticated, showCustomModal]);

    // 2. Memoize combined challenge list
    const mergedChallenges = useMemo(() => {
        const custom = customChallenges.map(c => ({ ...c, isCustom: true, id: c.id || c.title }));
        return [...CHALLENGES_LIST, ...custom];
    }, [customChallenges]);

    // 3. Calculate progress for all challenges
    const challengeProgress = useMemo(() => {
        const progress = {};
        if (loading || Object.keys(allData).length === 0) return progress;

        for (const challenge of mergedChallenges) {
            progress[challenge.id] = calculateProgress(challenge, allData);
        }
        return progress;
    }, [allData, loading, mergedChallenges]);

    // 4. Award badges on completion (Non-Token Challenges)
    useEffect(() => {
        if (!db || !userId || loading || mergedChallenges.length === 0 || Object.keys(challengeProgress).length === 0) {
            return;
        }

        const awardNewBadges = async () => {
            const completedBadgeIds = new Set(completedBadges.map(b => b.challengeId));

            for (const challenge of mergedChallenges) {
                if (challenge.rewardType === 'token') continue; 

                const progress = challengeProgress[challenge.id] || 0;
                const isComplete = progress >= challenge.goal;

                if (isComplete && !completedBadgeIds.has(challenge.id)) {
                    try {
                        const badgeData = {
                            challengeId: challenge.id,
                            title: challenge.title,
                            iconName: challenge.iconName,
                            color: challenge.color,
                            completedAt: serverTimestamp()
                        };
                        await setDoc(doc(db, `users/${userId}/completedBadges`, challenge.id), badgeData);
                        showCustomModal(`Badge Unlocked: ${challenge.title}!`);

                    } catch (error) {
                        console.error("Error awarding badge:", error);
                    }
                }
            }
        };

        awardNewBadges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [challengeProgress, completedBadges, mergedChallenges, db, userId, showCustomModal, loading]);


    // 5. Award Tokens on Completion (Token Challenges) - USING TRANSACTION FOR ATOMICITY
    useEffect(() => {
        if (!db || !userId || loading || mergedChallenges.length === 0 || Object.keys(challengeProgress).length === 0) {
            return;
        }

        const awardTokens = async () => {
            for (const challenge of mergedChallenges) {
                if (challenge.rewardType !== 'token') continue;

                const progress = challengeProgress[challenge.id] || 0;
                const isComplete = progress >= challenge.goal;

                if (isComplete) {
                    const userDocRef = doc(db, `users/${userId}`);
                    let transactionSuccess = false;

                    try {
                        await runTransaction(db, async (transaction) => {
                            const userDocSnap = await transaction.get(userDocRef);
                            const data = userDocSnap.data();

                            const completedTokenChallenges = data.completedTokenChallenges || {};
                            const alreadyCompleted = completedTokenChallenges[challenge.id];

                            if (alreadyCompleted) {
                                // Already claimed, stop transaction.
                                return;
                            }

                            // 1. Mark as complete and update tokens within the transaction
                            const newCompletedMap = {
                                ...completedTokenChallenges,
                                [challenge.id]: serverTimestamp()
                            };

                            // FIX: Increment totalTokens (max quota) and challengesTokenCredits atomically.
                            transaction.update(userDocRef, {
                                totalTokens: increment(challenge.rewardValue), 
                                challengesTokenCredits: increment(challenge.rewardValue), 
                                completedTokenChallenges: newCompletedMap,
                            });
                            transactionSuccess = true;
                        });
                        
                        // If the transaction succeeded (meaning, the reward was applied):
                        if (transactionSuccess) {
                            // 2. Add badge (outside transaction, since it's a separate collection)
                            const badgeData = {
                                challengeId: challenge.id,
                                title: challenge.title,
                                iconName: challenge.iconName,
                                color: challenge.color,
                                completedAt: serverTimestamp(),
                                reward: `${challenge.rewardValue} Tokens`
                            };
                            await setDoc(doc(db, `users/${userId}/completedBadges`, challenge.id), badgeData);

                            showCustomModal(`🎉 Challenge Completed: ${challenge.title}! ${challenge.rewardValue} AI Credits added to your quota!`);
                        }

                    } catch (error) {
                        console.error("Transaction failed or error awarding tokens:", error);
                        // Show user-friendly message only if it wasn't an 'already claimed' failure
                        if (error.code !== 'ABORTED') {
                             showCustomModal("Failed to award tokens due to a system error.");
                        }
                    }
                }
            }
        };

        awardTokens();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [challengeProgress, mergedChallenges, db, userId, showCustomModal, loading]);


    // 6. Handle Challenge Deletion
    const handleDeleteChallenge = (challengeId, challengeTitle) => {
        showCustomModal(
            `Are you sure you want to delete the challenge "${challengeTitle}"? This cannot be undone.`,
            async () => {
                if (!db || !userId) return;
                try {
                    const challengeDocRef = doc(db, `users/${userId}/customChallenges`, challengeId);
                    await deleteDoc(challengeDocRef);

                    const badgeDocRef = doc(db, `users/${userId}/completedBadges`, challengeId);
                    await deleteDoc(badgeDocRef); 

                    showCustomModal("Custom challenge deleted.");
                } catch (error) {
                    console.error("Error deleting challenge:", error);
                    showCustomModal("Failed to delete challenge.");
                }
            },
            true 
        );
    };

    // --- Render Component ---
    return (
        <>
            <div className="min-h-screen p-4 md:p-6 font-sans bg-gray-50">
                <div className="max-w-6xl mx-auto">
                    {/* Header */}
                    <header className="flex flex-col sm:flex-row justify-between items-center mb-6 gap-4">
                        <div className="text-center sm:text-left">
                            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-800 flex items-center justify-center sm:justify-start">
                                <Trophy className="mr-3 text-amber-500" />
                                Weekly Challenges
                            </h1>
                            <p className="text-gray-500 mt-1">Complete challenges to build healthy habits!</p>
                        </div>
                        <button
                            onClick={() => setIsModalOpen(true)}
                            className="bg-blue-600 text-white font-bold py-2 px-5 rounded-lg shadow-lg hover:bg-blue-700 flex items-center gap-2 w-full sm:w-auto justify-center"
                        >
                            <Plus className="w-5 h-5" /> Create Challenge
                        </button>
                    </header>

                    {/* Info Box */}
                    <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg text-blue-800 text-sm flex items-center gap-3">
                        <Target className="w-6 h-6 flex-shrink-0" />
                        <div>
                            <span className="font-bold">How it works:</span> Your progress is automatically updated based on your logs from the last 7 days. Continuous streak challenges track over a longer period. Keep tracking to win!
                        </div>
                    </div>

                    {/* My Badges Section */}
                    <BadgesDisplay badges={completedBadges} />

                    {/* Challenges Section */}
                    <h2 className="text-2xl font-bold text-gray-800 mt-10 mb-4">Active Challenges</h2>
                    {loading && (
                        <div className="flex justify-center p-12">
                            <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
                        </div>
                    )}

                    {!loading && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {mergedChallenges.map(challenge => (
                                <ChallengeCard
                                    key={challenge.id}
                                    challenge={challenge}
                                    progress={challengeProgress[challenge.id] || 0}
                                    onDelete={() => handleDeleteChallenge(challenge.id, challenge.title)}
                                    isTokenChallenge={challenge.rewardType === 'token'}
                                    isTokenCompleted={!!completedTokenChallenges[challenge.id]}
                                />
                            ))}
                        </div>
                    )}

                    {!loading && mergedChallenges.length === 0 && (
                         <div className="text-center bg-white p-10 rounded-2xl shadow-md">
                            <p className="text-gray-500">No challenges yet.</p>
                            <p className="text-sm text-gray-400 mt-1">Click "Create Challenge" to get started!</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Challenge Creation Modal */}
            <ChallengeCreateModal
                isOpen={isModalOpen}
                onClose={() => setIsModalOpen(false)}
            />
        </>
    );
};

// --- Individual Challenge Card ---
const ChallengeCard = ({ challenge, progress, onDelete, isTokenChallenge, isTokenCompleted }) => {
    const { id, title, description, goal, iconName, color, isCustom, rewardValue } = challenge;
    const isComplete = isTokenChallenge ? isTokenCompleted : (progress >= goal);
    const progressPercent = (progress / goal) * 100;

    const finalColor = color || 'grey';
    const borderClass = BORDER_COLORS[finalColor];
    const bgClass = BG_COLORS[finalColor];
    const icon = getIcon(iconName, { className: `w-8 h-8 ${borderClass.replace('border-', 'text-')}` });

    return (
        <div className={`bg-white p-4 sm:p-6 rounded-2xl shadow-lg border-t-4 ${borderClass} flex flex-col transition-all duration-300 ${isComplete ? 'shadow-green-100' : 'hover:shadow-xl'}`}>
            <div className="flex-grow">
                <div className="flex items-center justify-between mb-4">
                    {icon}
                    <div className='flex flex-col items-end gap-1'>
                        {isCustom && (
                            <span className="px-2 py-0.5 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
                                Custom
                            </span>
                        )}
                        {isComplete && (
                            <span className="flex items-center gap-1.5 px-3 py-1 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                                <CheckCircle2 className="w-5 h-5" />
                                {isTokenChallenge ? 'Claimed!' : 'Completed!'}
                            </span>
                        )}
                        {isTokenChallenge && (
                            <span className="flex items-center gap-1.5 px-3 py-1 bg-yellow-100 text-yellow-700 rounded-full text-sm font-medium">
                                <Zap className="w-4 h-4" />
                                Reward: {rewardValue} Tokens
                            </span>
                        )}
                        {isCustom && (
                            <button
                                onClick={(e) => {
                                    e.stopPropagation();
                                    onDelete();
                                }}
                                className="p-1.5 rounded-full text-red-500 hover:bg-red-100 transition-colors"
                                title="Delete challenge"
                            >
                                <Trash2 className="w-4 h-4" />
                            </button>
                        )}
                    </div>
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-gray-800 mb-2">{title}</h3>
                <p className="text-xs sm:text-sm text-gray-600 mb-4">{description}</p>
            </div>

            {/* Progress Bar */}
            <div className="mt-auto">
                <div className="flex justify-between text-sm font-medium text-gray-700 mb-1">
                    <span>Progress</span>
                    <span>{progress} / {goal} {isTokenChallenge && 'Days'}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-2.5">
                    <div
                        className={`h-2.5 rounded-full ${bgClass} transition-all duration-500`}
                        style={{ width: `${progressPercent}%` }}
                    ></div>
                </div>
            </div>
        </div>
    );
};

// --- Badge Display Component ---
const BadgesDisplay = ({ badges }) => {
    if (badges.length === 0) {
        return (
            <div className="bg-white p-6 rounded-2xl shadow-lg border text-center">
                <Trophy className="w-12 h-12 mx-auto text-gray-400 mb-3" />
                <h3 className="text-xl font-bold text-gray-800">My Badges</h3>
                <p className="text-gray-500 mt-1">Complete challenges to earn badges here!</p>
            </div>
        );
    }

    return (
        <div className="bg-white p-6 rounded-2xl shadow-lg border">
            <h3 className="text-2xl font-bold text-gray-800 mb-6">My Badges</h3>
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-x-4 gap-y-6 place-items-center">
                <AnimatePresence>
                    {badges.map((badge, index) => {
                        const finalColor = badge.color || 'grey';
                        const badgeBg = BG_COLORS[finalColor];
                        const badgeShadow = SHADOW_COLORS[finalColor];
                        
                        return (
                            <motion.div
                                key={badge.id}
                                className="flex flex-col items-center gap-2 transition-transform duration-200 hover:scale-110"
                                initial={{ opacity: 0, scale: 0.5 }}
                                animate={{ opacity: 1, scale: 1 }}
                                transition={{ delay: index * 0.1 }}
                                title={`${badge.title} (Completed ${badge.completedAt ? new Date(badge.completedAt.toDate()).toLocaleDateString() : 'N/A'})`}
                            >
                                <div className={`relative w-16 h-16 flex items-center justify-center rounded-full ${badgeBg} ${badgeShadow}`}>
                                    {getIcon(badge.iconName, { className: "w-9 h-9 text-white" })}
                                    <span className="absolute top-3 left-3 w-4 h-2 bg-white/30 rounded-full blur-sm rotate-45" />
                                </div>
                                <span className="text-sm font-semibold text-gray-600 text-center max-w-[80px] leading-tight">
                                    {badge.title}
                                    {badge.reward && <span className="text-xs block text-yellow-600 mt-0.5">{badge.reward}</span>}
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
    ];

    const metrics = [
        { value: 'unique_days', label: 'Log on X different days' },
        { value: 'total_count', label: 'Log a total of X times' },
    ];
    
    const icons = ['Star', 'Zap', 'Target', 'Trophy', 'Bed', 'Utensils', 'Activity', 'Droplet', 'Camera', 'BrainCircuit'];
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
            // Reset form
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
                    <div className="flex justify-between items-center p-6 border-b flex-shrink-0">
                        <h3 className="text-xl font-bold text-gray-800">Create Custom Challenge</h3>
                        <button type="button" onClick={onClose} className="p-2 rounded-full hover:bg-gray-100">
                            <X className="w-5 h-5 text-gray-600" />
                        </button>
                    </div>

                    <div className="p-6 space-y-4 overflow-y-auto flex-1 min-h-0">
                        <div>
                            <label htmlFor="title" className="block text-sm font-medium text-gray-700 mb-1">Title</label>
                            <input
                                type="text"
                                id="title"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                placeholder="e.g., Hydration Hero"
                                className="w-full p-2 border border-gray-300 rounded-lg"
                                required
                            />
                        </div>
                        <div>
                            <label htmlFor="description" className="block text-sm font-medium text-gray-700 mb-1">Description (Optional)</label>
                            <input
                                type="text"
                                id="description"
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="e.g., Log hydration 5 days in a row"
                                className="w-full p-2 border border-gray-300 rounded-lg"
                            />
                        </div>
                        
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label htmlFor="dataSource" className="block text-sm font-medium text-gray-700 mb-1">Tracker</label>
                                <select id="dataSource" value={dataSource} onChange={(e) => setDataSource(e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg">
                                    {dataSources.map(ds => <option key={ds.value} value={ds.value}>{ds.label}</option>)}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="metric" className="block text-sm font-medium text-gray-700 mb-1">Goal Type</label>
                                <select id="metric" value={metric} onChange={(e) => setMetric(e.target.value)} className="w-full p-2 border border-gray-300 rounded-lg">
                                    {metrics.map(m => <option key={m.value} value={m.value}>{m.label}</option>)}
                                </select>
                            </div>
                        </div>

                        <div>
                            <label htmlFor="goal" className="block text-sm font-medium text-gray-700 mb-1">Goal</label>
                            <input
                                type="number"
                                id="goal"
                                min="1"
                                value={goal}
                                onFocus={(e) => e.target.select()}
                                onChange={(e) => setGoal(e.target.value.replace(/[^0-9]/g, ''))}
                                className="w-full p-2 border border-gray-300 rounded-lg"
                                required
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                             <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Icon</label>
                                <div className="flex flex-wrap gap-2 p-2 border rounded-lg">
                                    {icons.map(icon => (
                                        <button type="button" key={icon} onClick={() => setIconName(icon)} className={`p-2 rounded-lg ${iconName === icon ? 'bg-blue-100 ring-2 ring-blue-500' : 'bg-gray-100'}`}>
                                            {getIcon(icon, {className: 'w-5 h-5 text-gray-700'})}
                                        </button>
                                    ))}
                                </div>
                            </div>
                             <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Color</label>
                                <div className="flex flex-wrap gap-2 p-2 border rounded-lg">
                                    {colors.map(c => (
                                        <button type="button" key={c} onClick={() => setColor(c)} className={`w-8 h-8 rounded-full ${BG_COLORS[c]} ${color === c ? 'ring-2 ring-blue-500 ring-offset-2' : ''}`}></button>
                                    ))}
                                </div>
                            </div>
                        </div>

                    </div>

                    <div className="flex justify-end items-center p-6 bg-gray-50 rounded-b-2xl flex-shrink-0">
                        <button type="button" onClick={onClose} className="px-5 py-2 mr-3 text-gray-700 bg-white border rounded-lg hover:bg-gray-100">
                            Cancel
                        </button>
                        <button type="submit" disabled={isSaving} className="px-5 py-2 text-white bg-blue-600 rounded-lg hover:bg-blue-700 font-medium flex items-center gap-2 disabled:bg-gray-400">
                            {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                            {isSaving ? "Saving..." : "Create"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};


export default ChallengesPage;