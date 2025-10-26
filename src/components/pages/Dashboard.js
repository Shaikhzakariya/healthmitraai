import React, { useState, useEffect, useMemo, useContext } from "react";
import { collection, query, onSnapshot, where } from "firebase/firestore";
import {
  ResponsiveContainer,
  LineChart,
  BarChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Area,
} from "recharts";
import {
  Loader2,
  Droplet,
  Utensils,
  Flame,
  HeartPulse,
  Lightbulb,
  TrendingUp,
  Calendar,
  Activity,
  BarChart2,
  AlertTriangle,
  Brain,
  Sparkles,
  ShieldCheck,
  MessageCircle,
  Camera // --- ADDED --- Icon for image-logged food
} from "lucide-react";

// In a real multi-file app, this context would be in its own file (e.g., contexts/AppContext.js)
import AppContext from '../../contexts/AppContext'; 
// const AppContext = React.createContext();

// --- Helper Components ---

const StatCard = ({ title, value, unit, icon, color, subtitle }) => {
  const colorVariants = {
    blue: "from-blue-500 to-blue-400",
    orange: "from-orange-500 to-orange-400",
    red: "from-red-500 to-red-400",
    purple: "from-purple-500 to-purple-400",
    green: "from-emerald-500 to-emerald-400",
    teal: "from-teal-500 to-teal-400",
  };

  return (
    <div className="bg-white/70 backdrop-blur-sm p-6 rounded-2xl shadow-lg border border-white/20 transform hover:scale-105 transition-transform duration-300 flex flex-col justify-between min-h-[160px]">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-500 font-medium">{title}</p>
          <p className="text-3xl font-bold text-gray-800">
            {value}
            <span className="text-lg ml-1 font-normal text-gray-600">
              {unit}
            </span>
          </p>
        </div>
        <div
          className={`w-16 h-16 rounded-full flex items-center justify-center bg-gradient-to-br ${colorVariants[color]} shadow-lg`}
        >
          {icon}
        </div>
      </div>
      {/* --- MODIFIED --- Added subtitle prop for extra context */}
      {subtitle && (
         <p className="text-xs text-gray-500 mt-2 flex items-center gap-1">
           {subtitle}
         </p>
      )}
    </div>
  );
};

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/80 backdrop-blur-sm p-4 rounded-xl shadow-lg border border-gray-200">
        <p className="font-bold text-gray-800">{`Date: ${label}`}</p>
        {payload.map((pld, index) => (
          <div key={index} style={{ color: pld.color }}>
            <p>{`${pld.name}: ${pld.value}`}</p>
          </div>
        ))}
      </div>
    );
  }
  return null;
};

const HealthScoreBadge = ({ score }) => {
  let bg = "bg-green-100 text-emerald-800";
  if (score < 80 && score >= 60) bg = "bg-yellow-100 text-yellow-800";
  if (score < 60) bg = "bg-red-100 text-red-700";

  return (
    <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${bg} border border-white/30`}>
      <ShieldCheck className="w-4 h-4 mr-2" />
      Health {score}/100
    </div>
  );
};

const AIInsightRow = ({ title, value }) => (
  <div className="flex items-start space-x-3">
    <MessageCircle className="w-5 h-5 text-gray-500 mt-1" />
    <div>
      <p className="text-sm font-medium text-gray-700">{title}</p>
      <p className="text-sm text-gray-500">{value}</p>
    </div>
  </div>
);

// --- Main Dashboard Component ---

const Dashboard = () => {
  const contextValue = useContext(AppContext);

  const [allEntries, setAllEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeChart, setActiveChart] = useState("glucose");

  const today = new Date();
  const lastWeek = new Date(today);
  lastWeek.setDate(today.getDate() - 7);

  const [dateRange, setDateRange] = useState({
    start: lastWeek.toISOString().split("T")[0],
    end: today.toISOString().split("T")[0],
  });

  // useEffect for fetching data from Firestore
  useEffect(() => {
    if (
      !contextValue ||
      !contextValue.db ||
      !contextValue.userId ||
      !contextValue.isAuthenticated
    ) {
      setLoading(false);
      console.warn(
        "Dashboard: Firebase context not provided or incomplete. Data fetching will not occur."
      );
      return;
    }

    const { db, userId } = contextValue;

    setLoading(true);
    const paths = {
      glucose: `users/${userId}/glucoseReadings`,
      food: `users/${userId}/foodEntries`,
      exercise: `users/${userId}/exerciseEntries`,
      // --- ADDED --- Path for image analysis history
      imageHistory: `users/${userId}/imageAnalysisHistory`,
    };

    const unsubs = Object.keys(paths).map((type) => {
      try {
        let q;
        // --- MODIFIED --- Removed 'where' filter to fetch ALL image entries
        if (type === 'imageHistory') {
            q = query(
                collection(db, paths[type])
            );
        } else {
            q = query(collection(db, paths[type]));
        }

        return onSnapshot(
          q,
          (snapshot) => {
            const entries = snapshot.docs.map((doc) => ({
              ...doc.data(),
              id: doc.id,
              type,
            }));
            setAllEntries((prev) => {
              // Replace entries of the same type to avoid duplicates
              const otherEntries = prev.filter((entry) => entry.type !== type);
              return [...otherEntries, ...entries];
            });
          },
          (error) => {
            console.error(`Error fetching ${type} data:`, error);
          }
        );
      } catch (error) {
        console.error(`Failed to create listener for ${type}:`, error);
        return () => {}; 
      }
    });
    
    // Set loading to false once all listeners are attached (initial fetch may still be happening)
    setLoading(false); 

    // Cleanup listeners on component unmount
    return () => unsubs.forEach((unsub) => unsub && unsub());
  }, [contextValue]); // Dependency on contextValue ensures re-fetch if db/userId changes

  // Memoized data processing for performance
  const processedData = useMemo(() => {
    if (allEntries.length === 0)
      return {
        latestGlucose: null,
        todayCarbs: 0,
        todayManualCarbs: 0,
        todayImageCarbs: 0,
        todayCalories: 0,
        todayManualCalories: 0,
        todayImageCalories: 0,
        todayExercise: 0,
        chartData: [],
        healthScore: 100,
        healthScoreByDate: [],
      };

    const todayStr = new Date().toISOString().split("T")[0];

    // Calculate latest glucose
    const glucoseReadings = allEntries
      .filter((e) => e.type === "glucose")
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
    const latestGlucose =
      glucoseReadings.length > 0 ? glucoseReadings[0].value : null;

    // --- MODIFIED --- Calculate today's stats from COMBINED sources
    
    // 1. Manual Food Entries
    const todaysFood = allEntries.filter(
      (e) => e.type === "food" && e.date === todayStr
    );
    const todayManualCarbs = todaysFood.reduce(
      (sum, item) => sum + (parseFloat(item.carbohydrates) || 0),
      0
    );
    const todayManualCalories = todaysFood.reduce(
      (sum, item) => sum + (parseFloat(item.calories) || 0),
      0
    );

    // 2. Image Analysis Entries (flagged for goals)
    // --- MODIFIED --- Removed 'e.goal_selected === true' to include all image entries
    const todaysImageFood = allEntries.filter(
        (e) => e.type === "imageHistory" && e.timestamp?.startsWith(todayStr)
    );
    
    const todayImageCarbs = todaysImageFood.reduce(
      (totalSum, entry) => 
        totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_carbs || 0), 0) || 0),
      0
    );

    const todayImageCalories = todaysImageFood.reduce(
      (totalSum, entry) => 
        totalSum + (entry.foodItems?.reduce((itemSum, item) => itemSum + (item.calculated_calories || 0), 0) || 0),
      0
    );

    // 3. Combined Totals
    const todayCarbs = todayManualCarbs + todayImageCarbs;
    const todayCalories = todayManualCalories + todayImageCalories;

    // 4. Exercise
    const todayExercise = allEntries
      .filter((e) => e.type === "exercise" && e.date === todayStr)
      .reduce((sum, item) => sum + (parseFloat(item.duration) || 0), 0);

    // Process data for charts based on selected date range
    const startDate = new Date(dateRange.start);
    const endDate = new Date(dateRange.end);
    endDate.setHours(23, 59, 59, 999); 

    // daily aggregation object
    const dailyData = {};
    
    // --- MODIFIED --- Iterate all entries to populate dailyData for charts
    allEntries.forEach((entry) => {
      // Determine the date string (food/exercise have `date`, imageHistory has `timestamp`)
      let dateStr = entry.date;
      if (entry.type === 'imageHistory' && entry.timestamp) {
          dateStr = entry.timestamp.split("T")[0];
      }
      
      if (dateStr) {
        const entryDate = new Date(dateStr);
        // Ensure entry is within the selected date range
        if (entryDate >= startDate && entryDate <= endDate) {
          if (!dailyData[dateStr]) {
            dailyData[dateStr] = {
              glucoseSum: 0,
              glucoseCount: 0,
              carbs: 0,
              calories: 0,
              exercise: 0,
            };
          }
          
          if (entry.type === "glucose" && entry.value) {
            dailyData[dateStr].glucoseSum += parseFloat(entry.value) || 0;
            dailyData[dateStr].glucoseCount++;
          }
          if (entry.type === "food") {
            dailyData[dateStr].carbs += parseFloat(entry.carbohydrates) || 0;
            dailyData[dateStr].calories += parseFloat(entry.calories) || 0;
          }
          if (entry.type === "exercise") {
            dailyData[dateStr].exercise += parseFloat(entry.duration) || 0;
          }
          // --- MODIFIED --- Removed 'entry.goal_selected === true' to include all image entries
          if (entry.type === "imageHistory" && entry.foodItems) {
            entry.foodItems.forEach(item => {
                dailyData[dateStr].carbs += item.calculated_carbs || 0;
                dailyData[dateStr].calories += item.calculated_calories || 0;
            });
          }
        }
      }
    });

    // Create chart data
    const chartData = Object.keys(dailyData)
      .map((date) => ({
        date: new Date(date).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC", // Use UTC to prevent off-by-one day issues
        }),
        fullDate: date,
        glucose:
          dailyData[date].glucoseCount > 0
            ? parseFloat(
                (
                  dailyData[date].glucoseSum / dailyData[date].glucoseCount
                ).toFixed(1)
              )
            : null,
        carbs: parseFloat(dailyData[date].carbs.toFixed(1)),
        calories: parseFloat(dailyData[date].calories.toFixed(1)),
        exercise: parseFloat(dailyData[date].exercise.toFixed(0)),
      }))
      .sort((a, b) => new Date(a.fullDate) - new Date(b.fullDate));

    // Health Score calculation (now uses combined data)
    const healthScoreByDate = Object.keys(dailyData)
      .map((date) => {
        let score = 100;
        const day = dailyData[date];
        const avgGlucose = (day.glucoseCount > 0) ? (day.glucoseSum / day.glucoseCount) : null;

        if (day.calories > 2500) score -= 20;
        else if (day.calories > 2000) score -= 10;
        if (day.carbs > 300) score -= 15;
        else if (day.carbs > 200) score -= 7;
        if (day.exercise >= 60) score += 5;
        else if (day.exercise < 15) score -= 10;
        
        if (avgGlucose !== null) {
          if (avgGlucose < 70 || avgGlucose > 180) score -= 25;
          else if (avgGlucose > 140) score -= 8;
        }

        if (score > 100) score = 100;
        if (score < 0) score = 0;

        return {
          date,
          shortDate: new Date(date).toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            timeZone: "UTC",
          }),
          score: Math.round(score),
        };
      })
      .sort((a, b) => new Date(a.date) - new Date(b.date));

    // Average recent score
    const recentScore =
      healthScoreByDate.length > 0
        ? Math.round(
            healthScoreByDate.reduce((s, d) => s + d.score, 0) /
              healthScoreByDate.length
          )
        : 100; // Default to 100 if no data

    return {
      latestGlucose,
      todayCarbs,
      todayManualCarbs, // --- ADDED --- expose breakdown
      todayImageCarbs, // --- ADDED --- expose breakdown
      todayCalories,
      todayManualCalories, // --- ADDED --- expose breakdown
      todayImageCalories, // --- ADDED --- expose breakdown
      todayExercise,
      chartData,
      healthScore: recentScore,
      healthScoreByDate,
    };
  }, [allEntries, dateRange]);

  // Memoized daily tip
  const dailyTips = [
    "Stay hydrated! Drinking water helps your body manage blood sugar.",
    "A brisk 15-min walk after a meal can significantly lower post-meal glucose.",
    "Aim for balanced meals with protein, healthy fats, and fiber.",
    "Consistent sleep is key. Poor sleep can increase insulin resistance.",
    "Check your feet daily for any cuts or sores, as diabetes can affect healing.",
  ];
  const tip = useMemo(
    () => dailyTips[new Date().getDate() % dailyTips.length],
    []
  );

  // AI-driven Suggestions (now use combined data)
  const aiSuggestions = useMemo(() => {
    const suggestions = [];
    const {
      healthScore,
      todayCalories,
      todayCarbs,
      todayExercise,
      latestGlucose,
    } = processedData;

    if (healthScore >= 85) {
      suggestions.push({
        title: "Great progress",
        message:
          "You're doing really well. Keep the balanced meals and regular activity!",
        urgency: "low",
      });
    } else if (healthScore >= 70) {
      suggestions.push({
        title: "Good, but room to improve",
        message:
          "Small changes (a shorter walk, one less sugary item) could lift your score.",
        urgency: "medium",
      });
    } else {
      suggestions.push({
        title: "Let's improve this",
        message:
          "Your current pattern suggests opportunities for change — start with manageable goals.",
        urgency: "high",
      });
    }

    if (todayCalories > 2500) {
      suggestions.push({
        title: "Calorie intake",
        message:
          "Calorie intake is high today. Try swapping calorie-dense snacks for fruit or nuts in smaller portions.",
        urgency: "medium",
      });
    }

    if (todayCarbs > 300) {
      suggestions.push({
        title: "Carb reduction",
        message:
          "Carbohydrates today are high. Prioritize fiber-rich vegetables and lean protein next meal.",
        urgency: "medium",
      });
    }

    if (todayExercise < 30) {
      suggestions.push({
        title: "Move a bit more",
        message:
          "Little bursts of movement add up — aim for 10-15 minute walks after meals.",
        urgency: "low",
      });
    }

    if (latestGlucose && (latestGlucose < 70 || latestGlucose > 180)) {
      suggestions.push({
        title: "Glucose out of range",
        message:
          "Recent glucose reading is outside target bounds. If you are on medication or insulin, follow your care plan and contact your clinician if needed.",
        urgency: "high",
      });
    }

    const microGoal = (() => {
      if (todayExercise < 30) return "Try a 20-minute walk after dinner today.";
      if (todayCalories > 2500) return "Reduce one snack or swap for a lighter option.";
      if (todayCarbs > 300) return "Replace refined carbs with a vegetable-rich choice for one meal.";
      return "Keep the momentum — repeat today's healthy choices tomorrow.";
    })();

    suggestions.push({
      title: "Suggested micro-goal",
      message: microGoal,
      urgency: "low",
    });

    return suggestions;
  }, [processedData]);

  // Chart configurations
  const chartConfig = {
    glucose: {
      name: "Avg. Glucose",
      unit: "mg/dL",
      color: "#3b82f6",
      icon: <TrendingUp className="w-5 h-5 mr-2" />,
    },
    carbs: {
      name: "Total Carbs",
      unit: "g",
      color: "#f97316",
      icon: <Utensils className="w-5 h-5 mr-2" />,
    },
    calories: {
      name: "Total Calories",
      unit: "kcal",
      color: "#ef4444",
      icon: <Flame className="w-5 h-5 mr-2" />,
    },
    exercise: {
      name: "Exercise Duration",
      unit: "min",
      color: "#8b5cf6",
      icon: <Activity className="w-5 h-5 mr-2" />,
    },
    healthScore: {
      name: "Health Score",
      unit: "/100",
      color: "#10b981",
      icon: <Brain className="w-5 h-5 mr-2" />,
    },
  };

  // Function to render the active chart
  const renderChart = () => {
    const dataKey = activeChart === "healthScore" ? "score" : activeChart;
    const chartDataset = activeChart === "healthScore" ? processedData.healthScoreByDate : processedData.chartData;
    const yAxisLabel = chartConfig[activeChart].unit;
    const lineName = chartConfig[activeChart].name;
    const lineColor = chartConfig[activeChart].color;
    
    if (chartDataset.length === 0) {
      return (
        <div className="text-center py-20 text-gray-500">
          No data available for the selected range.
        </div>
      );
    }
    
    // Use Bar chart for carbs, calories, exercise
    if (['carbs', 'calories', 'exercise'].includes(activeChart)) {
        return (
          <BarChart data={chartDataset}>
            <defs>
              <linearGradient id={`color${activeChart}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={lineColor} stopOpacity={0.8} />
                <stop offset="95%" stopColor={lineColor} stopOpacity={0.2} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
            <XAxis dataKey={activeChart === "healthScore" ? "shortDate" : "date"} stroke="#9ca3af" />
            <YAxis
              stroke="#9ca3af"
              label={{
                value: yAxisLabel,
                angle: -90,
                position: "insideLeft",
                fill: "#6b7280",
              }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Bar
              dataKey={dataKey}
              fill={`url(#color${activeChart})`}
              name={lineName}
            />
          </BarChart>
        );
    }

    // Use Line chart for glucose and health score
    return (
        <LineChart data={chartDataset}>
            <defs>
              <linearGradient id={`color${activeChart}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={lineColor} stopOpacity={0.8} />
                <stop offset="95%" stopColor={lineColor} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e0e0e0" />
            <XAxis dataKey={activeChart === "healthScore" ? "shortDate" : "date"} stroke="#9ca3af" />
            <YAxis
              stroke="#9ca3af"
              domain={activeChart === "healthScore" ? [0, 100] : 'auto'}
              label={{
                value: yAxisLabel,
                angle: -90,
                position: "insideLeft",
                fill: "#6b7280",
              }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Legend />
            <Line
              type="monotone"
              dataKey={dataKey}
              stroke={lineColor}
              strokeWidth={2}
              dot={{ r: 4 }}
              activeDot={{ r: 8 }}
              name={lineName}
            />
            {/* Add Area only for glucose chart */}
            {activeChart === 'glucose' && (
                <Area
                  type="monotone"
                  dataKey="glucose"
                  stroke={false}
                  fill={`url(#color${activeChart})`}
                />
            )}
        </LineChart>
    );
  };

  // Loading State UI
  if (loading && allEntries.length === 0) { // Only show full-screen loader on initial load
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center bg-gray-50 text-gray-600">
        <Loader2 className="w-12 h-12 animate-spin text-blue-500" />
        <p className="mt-4 text-lg font-medium">Loading Your Dashboard...</p>
        <p className="text-sm">Crunching the latest numbers!</p>
      </div>
    );
  }

  // After loading, if context is still missing, show a helpful error message.
  if (!contextValue || !contextValue.db) {
    return (
      <div className="w-full h-screen flex flex-col items-center justify-center bg-yellow-50 text-gray-600 p-8 text-center">
        <AlertTriangle className="w-16 h-16 text-yellow-500 mb-4" />
        <h3 className="text-xl font-bold text-yellow-800">
          Connection Information Needed
        </h3>
        <p className="mt-2 text-yellow-700">
          The dashboard is ready, but it needs a database connection to fetch
          your data.
        </p>
        <p className="mt-1 text-sm text-yellow-600">
          Please ensure this component is wrapped in an `AppContext.Provider`
          that provides a valid Firebase `db` instance.
        </p>
      </div>
    );
  }

  // --- MODIFIED --- Create subtitles for stat cards
  const carbSubtitle = (
    <>
      <Utensils className="w-3 h-3" /> {processedData.todayManualCarbs.toFixed(0)}g
      <span className="ml-1 mr-1">+</span>
      <Camera className="w-3 h-3" /> {processedData.todayImageCarbs.toFixed(0)}g
    </>
  );
  const calSubtitle = (
     <>
      <Utensils className="w-3 h-3" /> {processedData.todayManualCalories.toFixed(0)}
      <span className="ml-1 mr-1">+</span>
      <Camera className="w-3 h-3" /> {processedData.todayImageCalories.toFixed(0)}
    </>
  );

  // Main component render
  return (
    <>
      <style>{`
                @keyframes fadeInUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
                .animate-fadeInUp { animation: fadeInUp 0.5s ease-out forwards; }
                @keyframes pulse { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.1); } }
                .animate-pulse-icon { animation: pulse 2s infinite ease-in-out; }
                body {
                    background-color: #f0f4f8;
                    background-image: radial-gradient(circle at 1px 1px, #d1d5db 1px, transparent 0), radial-gradient(circle at 15px 15px, #d1d5db 1px, transparent 0);
                    background-size: 30px 30px;
                }
            `}</style>
      <div className="min-h-screen p-4 sm:p-6 lg:p-8 font-sans">
        <div className="max-w-7xl mx-auto space-y-8">
          <header
            style={{ animationDelay: "0.1s" }}
            className="animate-fadeInUp"
          >
            <h1 className="text-4xl font-bold text-gray-800">
              Your Daily Dashboard
            </h1>
            <p className="text-gray-500 mt-1">
              A complete summary of your health today. Welcome back!
            </p>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-6">
            <div
              style={{ animationDelay: "0.2s" }}
              className="animate-fadeInUp"
            >
              <StatCard
                title="Latest Glucose"
                value={`${processedData.latestGlucose || "N/A"}`}
                unit="mg/dL"
                icon={<Droplet className="w-8 h-8 text-white" />}
                color="blue"
                subtitle="Most recent reading"
              />
            </div>
            {/* --- MODIFIED --- Added subtitle with data breakdown */}
            <div
              style={{ animationDelay: "0.3s" }}
              className="animate-fadeInUp"
            >
              <StatCard
                title="Today's Carbs"
                value={processedData.todayCarbs.toFixed(0)}
                unit="g"
                icon={<Utensils className="w-8 h-8 text-white" />}
                color="orange"
                subtitle={carbSubtitle}
              />
            </div>
            {/* --- MODIFIED --- Added subtitle with data breakdown */}
            <div
              style={{ animationDelay: "0.4s" }}
              className="animate-fadeInUp"
            >
              <StatCard
                title="Today's Calories"
                value={processedData.todayCalories.toFixed(0)}
                unit="kcal"
                icon={<Flame className="w-8 h-8 text-white" />}
                color="red"
                 subtitle={calSubtitle}
              />
            </div>
            <div
              style={{ animationDelay: "0.5s" }}
              className="animate-fadeInUp"
            >
              <StatCard
                title="Today's Exercise"
                value={processedData.todayExercise.toFixed(0)}
                unit="mins"
                icon={<HeartPulse className="w-8 h-8 text-white" />}
                color="purple"
                subtitle="Total activity logged"
              />
            </div>

            <div style={{ animationDelay: "0.55s" }} className="animate-fadeInUp">
              <StatCard
                title="Health Score"
                value={processedData.healthScore}
                unit="/100"
                icon={<Brain className="w-8 h-8 text-white" />}
                color="green"
                subtitle="Avg. for selected range"
              />
            </div>
          </div>

          <div
            style={{ animationDelay: "0.6s" }}
            className="animate-fadeInUp bg-white/70 backdrop-blur-sm border border-white/20 text-gray-800 p-5 rounded-2xl shadow-lg"
          >
            <div className="flex items-center">
              <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center mr-4">
                <Lightbulb className="w-6 h-6 text-yellow-500 animate-pulse-icon" />
              </div>
              <div>
                <p className="font-bold text-yellow-800">Daily Tip</p>
                <p className="text-gray-600">{tip}</p>
              </div>
            </div>
          </div>

          <div
            style={{ animationDelay: "0.7s" }}
            className="animate-fadeInUp bg-white/70 backdrop-blur-sm p-4 sm:p-6 rounded-2xl shadow-lg border border-white/20"
          >
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6">
              <div>
                <h3 className="text-2xl font-bold text-gray-800 flex items-center">
                  <BarChart2 className="mr-3 text-blue-500" />
                  Health Trends
                </h3>
                <p className="text-gray-500">
                  Visualize your progress over time.
                </p>
              </div>
              <div className="flex items-center space-x-2 text-sm mt-4 md:mt-0 bg-gray-100 p-2 rounded-lg shadow-inner">
                <Calendar className="w-5 h-5 text-gray-500" />
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) =>
                    setDateRange((prev) => ({ ...prev, start: e.target.value }))
                  }
                  className="bg-transparent border-none focus:ring-0 text-gray-700"
                  max={dateRange.end}
                />
                <span className="text-gray-400">-</span>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) =>
                    setDateRange((prev) => ({ ...prev, end: e.target.value }))
                  }
                  className="bg-transparent border-none focus:ring-0 text-gray-700"
                  min={dateRange.start}
                  max={new Date().toISOString().split("T")[0]}
                />
              </div>
            </div>

            <div className="border-b border-gray-200">
              <nav
                className="-mb-px flex flex-wrap gap-x-2 sm:gap-x-6"
                aria-label="Tabs"
              >
                {Object.keys(chartConfig).map((key) => (
                  <button
                    key={key}
                    onClick={() => setActiveChart(key)}
                    className={`${
                      activeChart === key
                        ? "border-blue-500 text-blue-600"
                        : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                    } flex items-center whitespace-nowrap py-4 px-1 border-b-2 font-medium text-sm transition-colors duration-200 focus:outline-none`}
                  >
                    {chartConfig[key].icon} {chartConfig[key].name}
                  </button>
                ))}
              </nav>
            </div>

            <div className="mt-6">
              <ResponsiveContainer width="100%" height={300}>
                {renderChart()}
              </ResponsiveContainer>
            </div>

            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="col-span-1 md:col-span-2">
                <div className="bg-white/80 p-4 rounded-xl border border-gray-100 shadow-sm h-full">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center">
                    <Brain className="w-4 h-4 mr-2 text-emerald-500" />
                    Health Score Trend
                  </h4>
                  <div style={{ height: 120 }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={processedData.healthScoreByDate}>
                        <XAxis dataKey="shortDate" stroke="#9ca3af" fontSize={10} />
                        <YAxis domain={[0, 100]} hide />
                        <Tooltip
                          formatter={(value) => `${value}/100`}
                          labelFormatter={(label) => `Date: ${label}`}
                        />
                        <Line
                          dataKey="score"
                          type="monotone"
                          stroke="#10b981"
                          strokeWidth={2}
                          dot={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="col-span-1">
                <div className="bg-white/80 p-4 rounded-xl border border-gray-100 shadow-sm h-full">
                  <h4 className="text-sm font-semibold text-gray-700 mb-2 flex items-center">
                    <Sparkles className="w-4 h-4 mr-2 text-purple-500" />
                    AI Insights
                  </h4>

                  {aiSuggestions.slice(0, 3).map((sugg, idx) => (
                    <div key={idx} className="mb-3">
                      <AIInsightRow title={sugg.title} value={sugg.message} />
                    </div>
                  ))}

                  <div className="mt-2 text-xs text-gray-400">
                    These suggestions are generated locally using heuristics — not medical advice.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Dashboard;

