import React, { useState, useEffect, useContext, useMemo } from "react";
import { collection, query, orderBy, onSnapshot, doc, deleteDoc } from "firebase/firestore";
import AppContext from "../../contexts/AppContext";
import {
  Loader2,
  Camera,
  Trash2,
  ChevronDown,
  Clock,
  Flame,
  Candy,
  Utensils,
  Info,
  ShieldCheck,
  Lightbulb,
  Search,
  Calendar,
  Download,
  CheckCircle2
} from "lucide-react";
import { format, parseISO, startOfToday, endOfToday, startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns";

// Recharts for visualizations
import {
  PieChart,
  Pie,
  Cell,
  Tooltip as ReTooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  Legend
} from "recharts";

const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#A28BFF", "#FF6384", "#36A2EB", "#FFCE56"];
const DIABETIC_COLORS = ["#f01c9bff", "#845EC2", "#FF9671"];

const ImageAnalysisHistory = ({ showCustomModal }) => {
  const { db, userId, isAuthenticated } = useContext(AppContext);
  const [analysisHistory, setAnalysisHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [expandedCard, setExpandedCard] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [dateFilter, setDateFilter] = useState("all");
  const [exportFormat, setExportFormat] = useState("csv");

  useEffect(() => {
    if (!db || !userId || !isAuthenticated) {
      setLoading(false);
      return;
    }

    setLoading(true);
    const q = query(
      collection(db, `users/${userId}/imageAnalysisHistory`),
      orderBy("timestamp", "desc")
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const history = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        setAnalysisHistory(history);
        setLoading(false);
      },
      (error) => {
        console.error("Error fetching history:", error);
        let message = "Could not fetch analysis history. Please try again.";
        if (error.code === "permission-denied") {
          message = "You don't have permission to view this history.";
        } else if (error.code === "unavailable") {
          message = "Network error. Please check your connection.";
        }
        showCustomModal(message);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [db, userId, isAuthenticated, showCustomModal]);

  const filteredHistory = useMemo(() => {
    let filtered = analysisHistory;

    const now = new Date();
    if (dateFilter === "today") {
      const start = startOfToday();
      const end = endOfToday();
      filtered = filtered.filter(entry => new Date(entry.timestamp) >= start && new Date(entry.timestamp) <= end);
    } else if (dateFilter === "week") {
      const start = startOfWeek(now);
      const end = endOfWeek(now);
      filtered = filtered.filter(entry => new Date(entry.timestamp) >= start && new Date(entry.timestamp) <= end);
    } else if (dateFilter === "month") {
      const start = startOfMonth(now);
      const end = endOfMonth(now);
      filtered = filtered.filter(entry => new Date(entry.timestamp) >= start && new Date(entry.timestamp) <= end);
    }

    if (searchTerm) {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(entry =>
        entry.title?.toLowerCase().includes(lowerSearch) ||
        entry.foodItems?.some(item => item.foodItem?.toLowerCase().includes(lowerSearch)) ||
        entry.overallSummaryForDiabetics?.toLowerCase().includes(lowerSearch)
      );
    }

    return filtered;
  }, [analysisHistory, dateFilter, searchTerm]);

  const {
    caltotalCalories,
    caltotalCarbs,
    overallSugarLevel,
    barData,
    lineData,
    barDatacarbs,
    lineDatacarbs,
    pieDataSugar,
    pieDataDiabetic,
    totalItems,
    averageCalories,
    averageCarbs
  } = useMemo(() => {
    const accumulator = {
      totalCalories: 0,
      totalCarbs: 0,
      caltotalCalories: 0,
      caltotalCarbs: 0,
      sugarLevels: [],
      diabeticLevels: [],
      numItems: 0,
      foodMap: {},
      dayMap: {},
      foodMapcarbs: {},
      dayMapcarbs: {}
    };

    filteredHistory.forEach((entry) => {
      entry.foodItems?.forEach((item) => {
        accumulator.totalCalories += item.calories_kcal || 0;
        accumulator.totalCarbs += item.carbohydrates_g || 0;
        accumulator.caltotalCalories += item.calculated_calories || 0;
        accumulator.caltotalCarbs += item.calculated_carbs || 0;
        if (item.sugar_level) {
          accumulator.sugarLevels.push(item.sugar_level.toLowerCase());
        }
        if (item.diabeticFriendly) {
          const df = item.diabeticFriendly.toLowerCase();
          if (df === 'yes' || df === 'no') {
            accumulator.diabeticLevels.push(df);
          }
        }
        accumulator.numItems += 1;

        const name = item.foodItem || "Unknown";
        accumulator.foodMap[name] = (accumulator.foodMap[name] || 0) + (item.calculated_calories || 0);
        accumulator.foodMapcarbs[name] = (accumulator.foodMapcarbs[name] || 0) + (item.calculated_carbs || 0);
      });

      const dateKey = format(new Date(entry.timestamp), "yyyy-MM-dd");
      const entryCalories =
        (entry.foodItems?.reduce((s, f) => s + (f.calculated_calories || 0), 0)) || 0;
      accumulator.dayMap[dateKey] = (accumulator.dayMap[dateKey] || 0) + entryCalories;
      const entryCarbs =
        (entry.foodItems?.reduce((s, f) => s + (f.calculated_carbs || 0), 0)) || 0;
      accumulator.dayMapcarbs[dateKey] = (accumulator.dayMapcarbs[dateKey] || 0) + entryCarbs;
    });

    let determinedSugarLevel = "N/A";
    if (accumulator.sugarLevels.length > 0) {
      const levelToNumber = { low: 1, medium: 2, high: 3 };
      const numericLevels = accumulator.sugarLevels.map(level => levelToNumber[level] || 0);
      const sumOfLevels = numericLevels.reduce((sum, num) => sum + num, 0);
      const averageLevel = sumOfLevels / numericLevels.length;

      if (averageLevel > 2.5) {
        determinedSugarLevel = "High";
      } else if (averageLevel > 1.5) {
        determinedSugarLevel = "Medium";
      } else {
        determinedSugarLevel = "Low";
      }
    }

    const sugarCounts = accumulator.sugarLevels.reduce((acc, level) => {
      acc[level] = (acc[level] || 0) + 1;
      return acc;
    }, {});
    const pieDataSugar = Object.keys(sugarCounts).map(k => ({
      name: k.charAt(0).toUpperCase() + k.slice(1),
      value: sugarCounts[k]
    }));

    const diabeticCounts = accumulator.diabeticLevels.reduce((acc, level) => {
      acc[level] = (acc[level] || 0) + 1;
      return acc;
    }, {});
    const pieDataDiabetic = Object.keys(diabeticCounts).map(k => ({
      name: k.charAt(0).toUpperCase() + k.slice(1),
      value: diabeticCounts[k]
    }));

    const barData = Object.keys(accumulator.foodMap).map((k) => ({
      name: k,
      calories: accumulator.foodMap[k]
    }));

    const lineData = Object.keys(accumulator.dayMap)
      .sort()
      .map((k) => ({ date: k, calories: accumulator.dayMap[k] }));

    const barDatacarbs = Object.keys(accumulator.foodMapcarbs).map((k) => ({
      name: k,
      carbs: accumulator.foodMapcarbs[k]
    }));

    const lineDatacarbs = Object.keys(accumulator.dayMapcarbs)
      .sort()
      .map((k) => ({ date: k, carbs: accumulator.dayMapcarbs[k] }));

    const averageCalories = accumulator.numItems > 0 ? accumulator.caltotalCalories / accumulator.numItems : 0;
    const averageCarbs = accumulator.numItems > 0 ? accumulator.caltotalCarbs / accumulator.numItems : 0;

    return {
      caltotalCalories: accumulator.caltotalCalories,
      caltotalCarbs: accumulator.caltotalCarbs,
      overallSugarLevel: determinedSugarLevel,
      barData,
      lineData,
      barDatacarbs,
      lineDatacarbs,
      pieDataSugar,
      pieDataDiabetic,
      totalItems: filteredHistory.length,
      averageCalories: averageCalories.toFixed(2),
      averageCarbs: averageCarbs.toFixed(2)
    };
  }, [filteredHistory]);

  const overallRecommendation = useMemo(() => {
    if (caltotalCalories > 3000) {
      return "⚠️ High calorie intake logged. Consider lighter meals or physical activity.";
    }
    if (overallSugarLevel === "High") {
      return "🍭 Sugar levels are high — opt for lower-sugar alternatives like fruits or unsweetened items.";
    }
    if (caltotalCarbs > 350) {
      return "🥖 High carbs detected — balance with proteins and fiber-rich foods.";
    }
    if (caltotalCalories > 2200) {
      return "🔎 Calories above average — monitor portions.";
    }
    return "✅ Balanced intake. Maintain variety and stay hydrated.";
  }, [caltotalCalories, caltotalCarbs, overallSugarLevel]);

  const getItemRecommendation = (item) => {
    const recs = [];
    const itemCals = Number(item.calculated_calories || item.calories_kcal || 0);
    const carbs = Number(item.calculated_carbs || item.carbohydrates_g || 0);
    const df = item.diabeticFriendly?.toLowerCase();

    if (item.sugar_level?.toLowerCase() === 'high') {
      recs.push("High sugar — consider smaller portions or low-sugar swaps (e.g., berries).");
    }
    if (itemCals > 500) {
      recs.push("High calories — pair with veggies or reduce serving size.");
    }
    if (carbs > 50) {
      recs.push("High carbs — add protein for balance (e.g., eggs, tofu).");
    }
    if (df === 'no') {
      recs.push("Not diabetic-friendly — seek alternatives.");
    }
    if (recs.length === 0) recs.push("Balanced for this portion.");
    return recs.join(" ");
  };

  const handleDelete = (id) => {
    showCustomModal("Are you sure you want to delete this analysis?", async () => {
      try {
        await deleteDoc(doc(db, `users/${userId}/imageAnalysisHistory`, id));
        showCustomModal("Analysis deleted successfully!");
      } catch (error) {
        console.error("Error deleting analysis:", error);
        showCustomModal("Failed to delete analysis.");
      }
    });
  };

  const toggleCardExpansion = (id) => {
    setExpandedCard((prevId) => (prevId === id ? null : id));
  };

  // --- UPDATED FUNCTION: Smart Title Generation (Prioritizing Indian Names) ---
  const getDisplayTitle = (entry) => {
    if (!entry.foodItems || entry.foodItems.length === 0) {
      return entry.title || "Food Analysis";
    }

    // If only one item, prefer Indian name as primary: "Jeera Rice (Cumin Rice)"
    if (entry.foodItems.length === 1) {
      const item = entry.foodItems[0];
      return item.indianName 
        ? `${item.indianName} (${item.foodItem})` 
        : item.foodItem;
    }

    // For lists, map to Indian name if available, else fallback to foodItem
    const names = entry.foodItems.map(item => item.indianName || item.foodItem);
    
    // If 3 or fewer items, show them all
    if (names.length <= 3) {
      return names.join(", ");
    }
    
    // If more than 3, show first 2 and the count of remaining
    return `${names.slice(0, 2).join(", ")} + ${names.length - 2} more`;
  };
  // --------------------------------------------------------------------------

  const groupedHistory = useMemo(() => {
    const groups = {};
    filteredHistory.forEach(entry => {
      const dateKey = format(new Date(entry.timestamp), "yyyy-MM-dd");
      if (!groups[dateKey]) groups[dateKey] = { entries: [], dailyCalories: 0, dailyCarbs: 0 };
      groups[dateKey].entries.push(entry);
      const entryCalories = entry.foodItems?.reduce((s, f) => s + (f.calculated_calories || 0), 0) || 0;
      const entryCarbs = entry.foodItems?.reduce((s, f) => s + (f.calculated_carbs || 0), 0) || 0;
      groups[dateKey].dailyCalories += entryCalories;
      groups[dateKey].dailyCarbs += entryCarbs;
    });
    return Object.keys(groups).sort((a, b) => b.localeCompare(a)).map(date => ({
      date,
      ...groups[date]
    }));
  }, [filteredHistory]);

  const handleExport = () => {
    if (exportFormat === "csv") {
      const csvContent = [
        ["Date", "Title", "Food Item", "Calculated Calories", "Calculated Carbs", "Sugar Level", "Diabetic Friendly"],
        ...filteredHistory.flatMap(entry =>
          entry.foodItems?.map(item => [
            format(new Date(entry.timestamp), "PPP"),
            entry.title || "Food Analysis",
            item.foodItem,
            item.calculated_calories,
            item.calculated_carbs,
            item.sugar_level,
            item.diabeticFriendly
          ]) || []
        )
      ].map(row => row.join(",")).join("\n");

      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "analysis_history.csv";
      link.click();
      URL.revokeObjectURL(url);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="text-center py-10 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl shadow-lg border">
        <p className="text-lg font-medium text-gray-600">Please log in to view your analysis history.</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="animate-spin text-blue-500 w-8 h-8" />
        <p className="ml-2 text-gray-600">Loading analysis history...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h2 className="text-3xl font-extrabold text-gray-800 mb-6 text-center tracking-tight mt-2">
        🍽️ Your Food Analysis History
      </h2>

      <div className="bg-white p-4 rounded-2xl shadow-lg mb-6 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by food or title..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 border rounded-md w-full"
            />
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-gray-600" />
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="p-2 border rounded-md"
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="week">This Week</option>
              <option value="month">This Month</option>
            </select>
          </div>
        </div>
        <button
          onClick={handleExport}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
        >
          <Download className="w-5 h-5" />
          Export CSV
        </button>
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-lg mb-6">
        <h3 className="text-2xl font-bold text-gray-800 mb-4">Summary For Your Amount</h3>

        <div className="mb-4">
          <p className="text-sm text-gray-600">Smart Recommendation</p>
          <div className="mt-2 p-3 bg-blue-50 rounded-lg flex items-center gap-3">
            <Lightbulb className="w-5 h-5 text-yellow-600" />
            <p className="text-sm text-blue-700">{overallRecommendation}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:gap-6">
          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-gradient-to-r from-blue-50 to-blue-100 shadow hover:shadow-md transition-all">
            <Flame className="w-7 h-7 text-blue-600 mb-2" />
            <p className="text-xs sm:text-sm text-gray-600 text-center">Total Calories</p>
            <p className="text-xl sm:text-2xl font-bold text-blue-900">{Math.round(caltotalCalories)} kcal</p>
          </div>
          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-gradient-to-r from-cyan-50 to-cyan-100 shadow hover:shadow-md transition-all">
            <Info className="w-7 h-7 text-teal-600 mb-2" />
            <p className="text-xs sm:text-sm text-gray-600 text-center">Total Carbs</p>
            <p className="text-xl sm:text-2xl font-bold text-teal-900">{Math.round(caltotalCarbs)} g</p>
          </div>
          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-gradient-to-r from-pink-50 to-pink-100 shadow hover:shadow-md transition-all">
            <Candy className="w-7 h-7 text-pink-600 mb-2" />
            <p className="text-xs sm:text-sm text-gray-600 text-center">Overall Sugar</p>
            <p className="text-xl sm:text-2xl font-bold text-pink-900">{overallSugarLevel}</p>
          </div>
          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-gradient-to-r from-green-50 to-green-100 shadow hover:shadow-md transition-all">
            <Flame className="w-7 h-7 text-green-600 mb-2" />
            <p className="text-xs sm:text-sm text-gray-600 text-center">Avg Cals/Item</p>
            <p className="text-xl sm:text-2xl font-bold text-green-900">{averageCalories} kcal</p>
          </div>
          <div className="flex flex-col items-center justify-center p-4 rounded-xl bg-gradient-to-r from-indigo-50 to-indigo-100 shadow hover:shadow-md transition-all">
            <Utensils className="w-7 h-7 text-indigo-600 mb-2" />
            <p className="text-xs sm:text-sm text-gray-600 text-center">Total Items</p>
            <p className="text-xl sm:text-2xl font-bold text-indigo-800">{totalItems}</p>
          </div>
        </div>

        <div className="mt-6 grid md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-medium mb-2">Sugar Levels Distribution</h4>
            <div style={{ width: "100%", height: 240 }}>
              {pieDataSugar && pieDataSugar.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieDataSugar}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {pieDataSugar.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <ReTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-6 mb-4">
                    {pieDataSugar.map((entry, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <div
                          style={{
                            width: "12px",
                            height: "12px",
                            borderRadius: "50%",
                            backgroundColor: COLORS[index % COLORS.length],
                          }}
                        ></div>
                        <span className="text-sm font-medium">
                          {entry.name} : {entry.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-500">
                  No sugar level data available.
                </p>
              )}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-medium mb-2 mt-4">
              Diabetic Friendly Distribution
            </h4>
            <div style={{ width: "100%", height: 240 }}>
              {pieDataDiabetic && pieDataDiabetic.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieDataDiabetic}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        outerRadius={80}
                        label
                      >
                        {pieDataDiabetic.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={DIABETIC_COLORS[index % DIABETIC_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <ReTooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex justify-center gap-6 mb-4">
                    {pieDataDiabetic.map((entry, index) => (
                      <div key={index} className="flex items-center gap-2">
                        <div
                          style={{
                            width: "12px",
                            height: "12px",
                            borderRadius: "50%",
                            backgroundColor:
                              DIABETIC_COLORS[index % DIABETIC_COLORS.length],
                          }}
                        ></div>
                        <span className="text-sm font-medium">
                          {entry.name} : {entry.value}
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="text-sm text-gray-500">
                  No diabetic friendly data available.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 grid md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-medium mb-2 mt-5">Calories per Food Item</h4>
            <div style={{ width: "100%", height: 240 }}>
              {barData && barData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barData} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={60} />
                    <YAxis />
                    <ReTooltip />
                    <Bar dataKey="calories" fill={COLORS[1]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-gray-500">No per-item calorie data available.</p>
              )}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-medium mb-2">Carbs per Food Item</h4>
            <div style={{ width: "100%", height: 240 }}>
              {barDatacarbs && barDatacarbs.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barDatacarbs} margin={{ top: 10, right: 10, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={60} />
                    <YAxis />
                    <ReTooltip />
                    <Bar dataKey="carbs" fill={COLORS[3]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-gray-500">No per-item carbs data available.</p>
              )}
            </div>
          </div>
        </div>
        <div className="mt-6 grid md:grid-cols-2 gap-6">
          <div>
            <h4 className="text-sm font-medium mb-2">Calories Trend (by day)</h4>
            <div style={{ width: "100%", height: 240 }}>
              {lineData && lineData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(d) => format(parseISO(d), "MM/dd")} />
                    <YAxis />
                    <ReTooltip />
                    <Legend />
                    <Line type="monotone" dataKey="calories" stroke={COLORS[1]} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-gray-500">No trend data available.</p>
              )}
            </div>
          </div>
          <div>
            <h4 className="text-sm font-medium mb-2">Carbs Trend (by day)</h4>
            <div style={{ width: "100%", height: 240 }}>
              {lineDatacarbs && lineDatacarbs.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={lineDatacarbs} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tickFormatter={(d) => format(parseISO(d), "MM/dd")} />
                    <YAxis />
                    <ReTooltip />
                    <Legend />
                    <Line type="monotone" dataKey="carbs" stroke={COLORS[3]} strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-gray-500">No trend data available.</p>
              )}
            </div>
          </div>
        </div>
      </div>

      {groupedHistory.length === 0 ? (
        <div className="text-center py-10 bg-gradient-to-br from-gray-50 to-gray-100 rounded-2xl shadow-lg border">
          <Camera className="w-16 h-16 mx-auto text-gray-400 mb-4" />
          <p className="text-lg font-medium text-gray-600">No analyses yet</p>
          <p className="text-sm text-gray-500 mt-1">Start with "Analyze Food" tab</p>
        </div>
      ) : (
        groupedHistory.map(group => (
          <div key={group.date} className="space-y-4">
            <div className="bg-gray-100 p-4 rounded-xl shadow">
              <h3 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
                <Calendar className="w-6 h-6 text-blue-600" />
                {format(parseISO(group.date), "PPP")}
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-4 text-sm">
                <p className="flex items-center gap-1">
                  <Flame className="w-4 h-4 text-orange-600" />
                  Daily Calories: <span className="font-bold">{group.dailyCalories} kcal</span>
                </p>
                <p className="flex items-center gap-1">
                  <Info className="w-4 h-4 text-green-600" />
                  Daily Carbs: <span className="font-bold">{group.dailyCarbs} g</span>
                </p>
              </div>
            </div>
            <div className="grid gap-6 md:grid-cols-2">
              {group.entries.map((entry) => (
                <div
                  key={entry.id}
                  className="relative bg-gradient-to-br from-blue-50 to-white shadow-md hover:shadow-xl transition-all p-6 rounded-2xl border border-gray-200"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      {/* === UPDATED TITLE RENDERING === */}
                      <h5 className="font-bold text-blue-900 flex items-center gap-2">
                        <Utensils className="w-5 h-5 text-blue-600" />
                        {getDisplayTitle(entry)}
                      </h5>
                      {/* ================================= */}

                      <div className="flex items-center text-sm text-gray-500 mt-1">
                        <Clock className="w-4 h-4 mr-1" />
                        {format(new Date(entry.timestamp), "PPp")}
                      </div>
                      {entry.goal_selected && (
                        <div className="flex items-center text-xs font-medium text-green-800 bg-green-100 px-2 py-1 rounded-full mt-2 w-fit">
                          <CheckCircle2 className="w-4 h-4 mr-1.5" />
                          <span>Applied to Goals</span>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleDelete(entry.id)}
                      className="p-2 text-red-500 hover:bg-red-100 rounded-full"
                      title="Delete"
                      aria-label="Delete analysis"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>

                  <p className="mt-4 text-gray-700 italic border-l-4 border-blue-200 pl-3">
                    "{entry.overallSummaryForDiabetics || "No summary available."}"
                  </p>

                  <button
                    onClick={() => toggleCardExpansion(entry.id)}
                    className="mt-5 w-full flex justify-between items-center py-2 px-3 text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-all"
                    aria-expanded={expandedCard === entry.id}
                    aria-controls={`details-${entry.id}`}
                  >
                    <span>{expandedCard === entry.id ? "Hide Details" : "Show Details"}</span>
                    <ChevronDown
                      className={`w-4 h-4 transition-transform ${expandedCard === entry.id ? "rotate-180" : ""}`}
                    />
                  </button>

                  {expandedCard === entry.id && (
                    <div id={`details-${entry.id}`} className="mt-4 space-y-4 animate-fade-in">
                      {Array.isArray(entry.foodItems) &&
                        entry.foodItems.map((item, index) => (
                          <div
                            key={index}
                            className="bg-white border border-gray-100 shadow-sm p-4 rounded-xl"
                          >
                            <p className="font-semibold text-gray-800 flex items-center gap-2 mb-3">
                              <Utensils className="w-4 h-4 text-blue-500" />
                              {item.foodItem}
                              {/* Include Indian Name */}
                              {item.indianName && (
                                <span className="text-gray-500 font-normal text-sm">
                                  ({item.indianName})
                                </span>
                              )}
                            </p>

                            <div className="mb-3">
                              <p className="text-sm font-medium text-gray-700 mb-1">
                                For Your Amount: <span className="text-blue-700">{item.user_amount}g</span>
                              </p>
                              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 text-sm text-gray-600">
                                <span className="flex items-center gap-1">
                                  <Flame className="w-4 h-4 text-orange-500" />
                                  {item.calculated_calories} kcal
                                </span>
                                <span className="flex items-center gap-1">
                                  <Candy className="w-4 h-4 text-pink-500" />
                                  {item.sugar_level} sugar
                                </span>
                                <span className="flex items-center gap-1">
                                  <ShieldCheck className={`w-4 h-4 ${item.diabeticFriendly?.toLowerCase() === 'yes' ? 'text-green-600' : 'text-red-600'}`} />
                                  <span className={`font-semibold ${item.diabeticFriendly?.toLowerCase() === 'yes' ? 'text-green-700' : 'text-red-700'}`}>
                                    {item.diabeticFriendly || "N/A"}
                                  </span>
                                </span>
                                <span className="flex items-center gap-1">
                                  <Info className="w-4 h-4 text-green-600" />
                                  {item.calculated_carbs}g carbs
                                </span>
                              </div>
                            </div>

                            <div>
                              <p className="text-sm font-medium text-gray-700 mb-1">For 100 grams</p>
                              <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-3 text-sm text-gray-600">
                                <span className="flex items-center gap-1">
                                  <Flame className="w-4 h-4 text-orange-500" />
                                  {item.calories_kcal} kcal
                                </span>
                                <span className="flex items-center gap-1">
                                  <Candy className="w-4 h-4 text-pink-500" />
                                  {item.sugar_level} sugar
                                </span>
                                <span className="flex items-center gap-1">
                                  <ShieldCheck className={`w-4 h-4 ${item.diabeticFriendly?.toLowerCase() === 'yes' ? 'text-green-600' : 'text-red-600'}`} />
                                  <span className={`font-semibold ${item.diabeticFriendly?.toLowerCase() === 'yes' ? 'text-green-700' : 'text-red-700'}`}>
                                    {item.diabeticFriendly || "N/A"}
                                  </span>
                                </span>
                                <span className="flex items-center gap-1">
                                  <Info className="w-4 h-4 text-green-600" />
                                  {item.carbohydrates_g}g carbs
                                </span>
                              </div>
                            </div>

                            {item.recommendation && (
                              <p className="text-xs text-blue-700 italic mt-3">
                                💡 {item.recommendation}
                              </p>
                            )}
                            <p className="text-xs text-gray-600 mt-2">
                              <strong>AI suggestion:</strong> {getItemRecommendation(item)}
                            </p>
                          </div>
                        ))}
                      {Array.isArray(entry.otherItems) && entry.otherItems.length > 0 && (
                        <p className="text-sm text-gray-700">
                          <strong>Also seen:</strong> {entry.otherItems.join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
};

export default ImageAnalysisHistory;