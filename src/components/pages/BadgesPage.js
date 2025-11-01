// BadgesPage.js
import React, { useEffect, useState, useContext, useMemo } from 'react';
import AppContext from '../../contexts/AppContext';
import { collection, onSnapshot } from 'firebase/firestore';
import { BADGE_CATALOG } from './GoalsPage'; // import same catalog (ensure path is correct)
import { Trophy, BadgeCheck, X } from 'lucide-react';
import { motion } from 'framer-motion';
import { CircularProgressbar, buildStyles } from 'react-circular-progressbar';
import 'react-circular-progressbar/dist/styles.css';

// If you prefer, copy the BADGE_CATALOG here instead of importing.

const tierColors = {
  bronze: { bg: 'bg-yellow-50', text: 'text-yellow-800' },
  silver: { bg: 'bg-gray-50', text: 'text-gray-800' },
  gold: { bg: 'bg-yellow-100', text: 'text-yellow-900' },
  platinum: { bg: 'bg-indigo-50', text: 'text-indigo-900' },
  diamond: { bg: 'bg-pink-50', text: 'text-pink-900' },
};

const BadgesPage = ({ showCustomModal }) => {
  const { db, userId, isAuthenticated } = useContext(AppContext);
  const [achievements, setAchievements] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!db || !userId || !isAuthenticated) { setLoading(false); return; }
    setLoading(true);
    const unsub = onSnapshot(collection(db, `users/${userId}/achievements`), snap => {
      setAchievements(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return () => unsub();
  }, [db, userId, isAuthenticated]);

  const earnedMap = useMemo(() => {
    const map = new Map();
    achievements.forEach(a => {
      // map by badgeKey or achievementId
      if (a.badgeKey) map.set(a.badgeKey, a);
      if (a.achievementId) map.set(a.achievementId, a);
    });
    return map;
  }, [achievements]);

  // Helper to show progress for partially-earned badges (best-effort)
  const badgeProgress = (badge) => {
    if (badge.type === 'global') {
      if (badge.params?.count) {
        // goal setter progress: how many goals user has set (we don't have goals here, so show unknown)
        // This page should also fetch goals if you want exact progress; keep it simple
        return null;
      }
      return null;
    }
    if (badge.type === 'goal') return null;
    return null;
  };

  if (loading) return <div className="p-6 text-center">Loading badges...</div>;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold flex items-center gap-2"><Trophy className="w-6 h-6" /> Badges & Achievements</h1>
          <p className="text-sm text-gray-500">See all available badges, requirements, and which ones you've unlocked.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {BADGE_CATALOG.map(badge => {
          const earned = earnedMap.get(badge.id) || earnedMap.get(`badge_${badge.id}`) || earnedMap.get(`badge_${badge.id}`);
          return (
            <motion.div key={badge.id} whileHover={{ y: -6 }} className={`bg-white p-4 rounded-lg shadow-sm border`}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`w-12 h-12 rounded-full flex items-center justify-center ${tierColors[badge.tier]?.bg || 'bg-gray-100'}`}>
                    <BadgeCheck className={`w-6 h-6 ${tierColors[badge.tier]?.text || 'text-gray-700'}`} />
                  </div>
                  <div>
                    <div className="font-semibold">{badge.title}</div>
                    <div className="text-xs text-gray-500">{badge.description}</div>
                  </div>
                </div>
                <div className="text-right">
                  {earned ? (
                    <div className="text-xs text-green-700 font-medium">Unlocked<br /><span className="text-xs text-gray-400">{earned.dateEarned || earned.date || ''}</span></div>
                  ) : (
                    <div className="text-xs text-gray-400">Locked</div>
                  )}
                </div>
              </div>

              <div className="mt-3">
                <div className="text-xs text-gray-600">Requirement:</div>
                <div className="text-sm text-gray-700 mt-1">{badge.description}</div>
              </div>

              {badgeProgress(badge) !== null && (
                <div className="mt-3 flex items-center gap-3">
                  <div className="w-12 h-12"><CircularProgressbar value={badgeProgress(badge)} text={`${Math.round(badgeProgress(badge))}%`} styles={buildStyles({ textSize: '26px' })} /></div>
                  <div className="text-xs text-gray-500">Progress</div>
                </div>
              )}

              <div className="mt-3 flex items-center justify-between">
                <div className="text-xs text-gray-500">Tier: <span className="font-medium">{badge.tier}</span></div>
                <div>
                  {!earned ? <button onClick={() => showCustomModal('Keep logging — you are close!')} className="text-sm px-3 py-1 bg-indigo-50 rounded text-indigo-700">How to unlock</button> :
                    <button onClick={() => showCustomModal('Congrats! Share your achievement with friends.')} className="text-sm px-3 py-1 bg-green-50 rounded text-green-700">Share</button>}
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      <div className="bg-white p-4 rounded-lg shadow-sm">
        <h3 className="font-semibold mb-3">Your Earned Achievements</h3>
        {achievements.length === 0 ? <div className="text-sm text-gray-500">No achievements yet — start by meeting a target!</div> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {achievements.sort((a, b) => (b.dateEarned || b.date || '').localeCompare(a.dateEarned || a.date || '')).map(a => (
              <div key={a.id} className="flex items-center gap-3 p-3 border rounded">
                <div className="w-12 h-12 rounded-full bg-amber-50 flex items-center justify-center"><BadgeCheck className="w-5 h-5 text-amber-700" /></div>
                <div>
                  <div className="font-medium">{a.title}</div>
                  <div className="text-xs text-gray-500">{a.description || a.badgeKey || a.achievementId}</div>
                </div>
                <div className="ml-auto text-xs text-gray-400">{a.dateEarned || a.date || ''}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BadgesPage;
