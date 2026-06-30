// src/config/plans.js
export const PLAN_CONFIG = {
  Basic: {
    name: "Basic",
    pricePerMonth: 0,
    tokensPerMonth: 100000,
    features: ["Core trackers", "Limited AI features"],
  },
  Premium: {
    name: "Premium",
    pricePerMonth: 1,
    tokensPerMonth: 250000,
    features: ["AI Assistant", "Meal Planner", "Reminders", "Advanced Analytics"],
  },
  Royal: {
    name: "Royal",
    pricePerMonth: 2,
    tokensPerMonth: 500000,
    features: ["Full AI Access", "Priority Support", "All Future Tools", "Unlimited Challenges"],
  }
};

export const DURATIONS = [
  { months: 1, label: "1 Month", discount: 0 },
  { months: 3, label: "3 Months", discount: 0.10 },
  { months: 6, label: "6 Months", discount: 0.15 },
  { months: 12, label: "1 Year", discount: 0.20 }
];

export const calculatePlanPrice = (plan, months) => {
  const config = PLAN_CONFIG[plan];
  const duration = DURATIONS.find(d => d.months === months);
  if (!config || !duration) return 0;
  return Math.round(config.pricePerMonth * months * (1 - duration.discount));
};

// FIXED: Proper total tokens calculation
export const calculateTotalTokens = (plan, months) => {
  const config = PLAN_CONFIG[plan];
  return config ? config.tokensPerMonth * months : 100000;
};