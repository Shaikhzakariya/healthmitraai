// src/config/planFeatures.js
export const PLAN_FEATURES_DETAILED = {
  Basic: {
    details: [
      {
        icon: "📊",
        title: "Core Trackers",
        desc: "Track daily glucose levels, log meals with basic nutrition info, and record exercise sessions."
      },
      {
        icon: "🤖",
        title: "Limited AI Features",
        desc: "Basic image analysis for food items and simple health queries. Limited to 100k tokens/month."
      },
      {
        icon: "📖",
        title: "History & Reports",
        desc: "View past logs and generate simple weekly summaries."
      }
    ]
  },
  Premium: {
    details: [
      {
        icon: "🤖",
        title: "AI Assistant (NutriBot)",
        desc: "Full conversational AI for personalized nutrition advice, diet plans, and health queries."
      },
      {
        icon: "🍽️",
        title: "Meal Planner",
        desc: "Generate weekly customized meal plans based on your goals, preferences & health conditions."
      },
      {
        icon: "⏰",
        title: "Smart Reminders",
        desc: "Medication, hydration, exercise & meal reminders via WhatsApp & in-app notifications."
      },
      {
        icon: "📸",
        title: "Advanced Analysis",
        desc: "Unlimited food label decryption, detailed diabetic analysis & image-based calorie estimation."
      }
    ]
  },
  Royal: {
    details: [
      {
        icon: "👑",
        title: "Full AI Access",
        desc: "Unlimited access to AI Coach, advanced image analysis, symptom checker & predictive health insights."
      },
      {
        icon: "⭐",
        title: "Priority Support",
        desc: "Dedicated chat support with faster response from health experts."
      },
      {
        icon: "🏆",
        title: "Challenges & Rewards",
        desc: "Participate in health challenges to earn extra tokens & badges."
      },
      {
        icon: "🔧",
        title: "All Tools",
        desc: "Access to every feature including Label Decrypter, Hydration Tracker, Medication AI, etc."
      }
    ]
  }
};