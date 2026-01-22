import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle2, Clock, RefreshCw } from "lucide-react";
import {
  fetchDefectTrends,
  fetchCategorySummary,
  compareDefectRates,
  generatePredictiveInsights,
  getDefectStatistics,
  DefectTrend,
  CategorySummary,
  PredictiveInsight,
  AnalyticsPeriod,
} from "@/services/analyticsService";
import { useToast } from "@/hooks/use-toast";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6"];

export default function DefectAnalytics() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [timeRange, setTimeRange] = useState<"7" | "30" | "90">("30");
  const [trends, setTrends] = useState<DefectTrend[]>([]);
  const [categorySummary, setCategorySummary] = useState<CategorySummary[]>([]);
  const [insights, setInsights] = useState<PredictiveInsight[]>([]);
  const [statistics, setStatistics] = useState<any>(null);
  const [comparisonData, setComparisonData] = useState<any>(null);

  useEffect(() => {
    loadAnalytics();
  }, [timeRange]);

  const loadAnalytics = async () => {
    try {
      setLoading(true);
      const days = parseInt(timeRange);

      const [trendsData, summaryData, insightsData, statsData] = await Promise.all([
        fetchDefectTrends("daily", days),
        fetchCategorySummary(),
        generatePredictiveInsights(days),
        getDefectStatistics(
          new Date(Date.now() - days * 24 * 60 * 60 * 1000),
          new Date()
        ),
      ]);

      setTrends(trendsData);
      setCategorySummary(summaryData);
      setInsights(insightsData);
      setStatistics(statsData);

      // Load comparison data (current vs previous period)
      const currentPeriod: AnalyticsPeriod = {
        start_date: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
        end_date: new Date(),
        label: "Current Period",
      };
      const previousPeriod: AnalyticsPeriod = {
        start_date: new Date(Date.now() - days * 2 * 24 * 60 * 60 * 1000),
        end_date: new Date(Date.now() - days * 24 * 60 * 60 * 1000),
        label: "Previous Period",
      };

      const comparison = await compareDefectRates(currentPeriod, previousPeriod);
      setComparisonData(comparison);
    } catch (error: any) {
      console.error("Error loading analytics:", error);
      toast({
        title: "Error Loading Analytics",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  // Aggregate trends by date for the main chart
  const dailyTrendData = trends.reduce((acc, trend) => {
    const existing = acc.find((item) => item.date === trend.date);
    if (existing) {
      existing.defects += trend.total_defects;
      existing.inspections += trend.defect_count;
    } else {
      acc.push({
        date: trend.date,
        defects: trend.total_defects,
        inspections: trend.defect_count,
      });
    }
    return acc;
  }, [] as { date: string; defects: number; inspections: number }[]);

  // Category distribution for pie chart
  const categoryData = categorySummary.map((cat) => ({
    name: cat.category.replace(/_/g, " ").toUpperCase(),
    value: cat.total_defects,
    inspections: cat.inspection_count,
  }));

  // Severity distribution
  const severityData = [
    { name: "Low", value: statistics?.by_severity.low || 0, color: "#10b981" },
    { name: "Medium", value: statistics?.by_severity.medium || 0, color: "#f59e0b" },
    { name: "High", value: statistics?.by_severity.high || 0, color: "#ef4444" },
    { name: "Critical", value: statistics?.by_severity.critical || 0, color: "#dc2626" },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-0">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold">Analytics Dashboard</h2>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">
            Real-time defect trends and insights
          </p>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <Select value={timeRange} onValueChange={(v: any) => setTimeRange(v)}>
            <SelectTrigger className="w-[140px] sm:w-[180px] text-xs sm:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7">Last 7 Days</SelectItem>
              <SelectItem value="30">Last 30 Days</SelectItem>
              <SelectItem value="90">Last 90 Days</SelectItem>
            </SelectContent>
          </Select>
          <Button onClick={loadAnalytics} variant="outline" size="icon">
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
              Total Inspections
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold">{statistics?.total_inspections || 0}</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
              Total Defects
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold text-destructive">
              {statistics?.total_defects || 0}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
              Avg Confidence
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold">
              {statistics ? statistics.avg_confidence.toFixed(1) : 0}%
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
              Critical Issues
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl sm:text-3xl font-bold text-red-600">
              {statistics?.by_severity.critical || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Predictive Insights */}
      {insights.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
              <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5 text-warning" />
              Predictive Insights & Recommendations
            </CardTitle>
            <CardDescription className="text-xs sm:text-sm">
              AI-generated insights based on recent trends
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 sm:space-y-3">
            {insights.map((insight, index) => (
              <div
                key={index}
                className="flex flex-col sm:flex-row items-start gap-2 sm:gap-3 p-3 sm:p-4 rounded-lg border bg-muted/30"
              >
                <div className="flex-shrink-0 mt-0.5">
                  {insight.trend === "up" ? (
                    <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5 text-red-500" />
                  ) : insight.trend === "down" ? (
                    <TrendingDown className="w-4 h-4 sm:w-5 sm:h-5 text-green-500" />
                  ) : (
                    <Minus className="w-4 h-4 sm:w-5 sm:h-5 text-gray-500" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="font-semibold text-sm sm:text-base">{insight.metric}</span>
                    <Badge
                      variant={
                        insight.trend === "up"
                          ? "destructive"
                          : insight.trend === "down"
                          ? "default"
                          : "secondary"
                      }
                      className="text-xs"
                    >
                      {insight.change_percentage > 0 ? "+" : ""}
                      {insight.change_percentage.toFixed(1)}%
                    </Badge>
                    <Badge variant="outline" className="text-xs">
                      {(insight.confidence * 100).toFixed(0)}% confidence
                    </Badge>
                  </div>
                  <p className="text-xs sm:text-sm text-muted-foreground">
                    {insight.recommendation}
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Main Analytics Tabs */}
      <Tabs defaultValue="trends" className="space-y-4">
        <TabsList className="w-full grid grid-cols-2 lg:grid-cols-4 gap-1 h-auto p-1">
          <TabsTrigger value="trends" className="text-xs sm:text-sm py-2">Trends</TabsTrigger>
          <TabsTrigger value="distribution" className="text-xs sm:text-sm py-2">Distribution</TabsTrigger>
          <TabsTrigger value="comparison" className="text-xs sm:text-sm py-2">Comparison</TabsTrigger>
          <TabsTrigger value="categories" className="text-xs sm:text-sm py-2">Categories</TabsTrigger>
        </TabsList>

        {/* Trend Analysis Tab */}
        <TabsContent value="trends" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base sm:text-lg">Defect Trend Over Time</CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Daily defect count and inspection volume
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={dailyTrendData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="defects"
                    stroke="#ef4444"
                    strokeWidth={2}
                    name="Total Defects"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="inspections"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    name="Inspections"
                  />
                </LineChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Distribution Tab */}
        <TabsContent value="distribution" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base sm:text-lg">Defects by Category</CardTitle>
                <CardDescription className="text-xs sm:text-sm">Distribution across defect types</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie
                      data={categoryData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={(entry) => entry.name}
                      outerRadius={70}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {categoryData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base sm:text-lg">Severity Distribution</CardTitle>
                <CardDescription className="text-xs sm:text-sm">Defects by severity level</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={severityData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                    <YAxis tick={{ fontSize: 10 }} />
                    <Tooltip />
                    <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                      {severityData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* Comparison Tab */}
        <TabsContent value="comparison" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base sm:text-lg">Period-over-Period Comparison</CardTitle>
              <CardDescription className="text-xs sm:text-sm">
                Compare current period vs previous {timeRange} days
              </CardDescription>
            </CardHeader>
            <CardContent>
              {comparisonData && (
                <div className="space-y-3 sm:space-y-4">
                  {comparisonData.comparison.map((comp: any, index: number) => {
                    const categoryName = comp.category.replace(/_/g, " ").toUpperCase();
                    const isIncrease = comp.change_percentage > 0;
                    const isSignificant = Math.abs(comp.change_percentage) > 10;

                    return (
                      <div
                        key={index}
                        className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-lg border"
                      >
                        <div className="flex items-center gap-2 sm:gap-3">
                          {isIncrease ? (
                            <TrendingUp
                              className={`w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 ${
                                isSignificant ? "text-red-500" : "text-orange-500"
                              }`}
                            />
                          ) : (
                            <TrendingDown
                              className={`w-4 h-4 sm:w-5 sm:h-5 flex-shrink-0 ${
                                isSignificant ? "text-green-500" : "text-blue-500"
                              }`}
                            />
                          )}
                          <span className="font-medium text-sm sm:text-base">{categoryName}</span>
                        </div>
                        <div className="flex items-center gap-3 sm:gap-4 self-end sm:self-auto">
                          <div className="text-right">
                            <div className="text-xs text-muted-foreground">Change</div>
                            <div className="font-semibold text-sm sm:text-base">
                              {comp.change_count > 0 ? "+" : ""}
                              {comp.change_count} defects
                            </div>
                          </div>
                          <Badge
                            variant={
                              isIncrease && isSignificant
                                ? "destructive"
                                : !isIncrease && isSignificant
                                ? "default"
                                : "secondary"
                            }
                            className="text-xs"
                          >
                            {comp.change_percentage > 0 ? "+" : ""}
                            {comp.change_percentage.toFixed(1)}%
                          </Badge>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Categories Tab */}
        <TabsContent value="categories" className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {categorySummary.map((category, index) => (
              <Card key={index}>
                <CardHeader>
                  <CardTitle className="text-sm sm:text-base lg:text-lg">
                    {category.category.replace(/_/g, " ").toUpperCase()}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-2 sm:space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-xs sm:text-sm text-muted-foreground">Inspections</span>
                    <span className="font-semibold text-sm sm:text-base">{category.inspection_count}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs sm:text-sm text-muted-foreground">Total Defects</span>
                    <span className="font-semibold text-sm sm:text-base text-destructive">
                      {category.total_defects}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs sm:text-sm text-muted-foreground">Avg Confidence</span>
                    <span className="font-semibold text-sm sm:text-base">
                      {category.avg_confidence.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-xs sm:text-sm text-muted-foreground">Defects/Inspection</span>
                    <span className="font-semibold text-sm sm:text-base">
                      {(category.total_defects / category.inspection_count).toFixed(2)}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
