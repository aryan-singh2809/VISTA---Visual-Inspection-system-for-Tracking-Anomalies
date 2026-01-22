import { supabase } from "@/integrations/supabase/client";

export interface DefectTrend {
  date: string;
  category: string;
  severity: string;
  defect_count: number;
  avg_confidence: number;
  total_defects: number;
}

export interface CategorySummary {
  category: string;
  inspection_count: number;
  total_defects: number;
  avg_confidence: number;
  avg_processing_time: number;
  first_inspection: string;
  latest_inspection: string;
}

export interface DefectHeatmapData {
  x: number;
  y: number;
  count: number;
  severity: string;
}

export interface PredictiveInsight {
  metric: string;
  change_percentage: number;
  trend: "up" | "down" | "stable";
  recommendation: string;
  confidence: number;
}

export interface AnalyticsPeriod {
  start_date: Date;
  end_date: Date;
  label: string;
}

/**
 * Fetch daily defect trends for a given time period
 */
export async function fetchDefectTrends(
  period: "daily" | "weekly" | "monthly" = "daily",
  days: number = 30
): Promise<DefectTrend[]> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("User not authenticated");

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  const { data, error } = await supabase
    .from("inspections")
    .select("created_at, category, severity_level, confidence_score, analysis_result")
    .eq("user_id", user.user.id)
    .gte("created_at", startDate.toISOString())
    .order("created_at", { ascending: true });

  if (error) throw error;

  // Group by date, category, and severity
  const trendsMap = new Map<string, DefectTrend>();
  
  data?.forEach((inspection: any) => {
    const date = inspection.created_at.split("T")[0];
    const key = `${date}-${inspection.category}-${inspection.severity_level}`;
    
    const existing = trendsMap.get(key);
    const defectsCount = inspection.analysis_result?.defects?.length || 0;
    
    if (existing) {
      existing.defect_count++;
      existing.total_defects += defectsCount;
      existing.avg_confidence = (existing.avg_confidence * (existing.defect_count - 1) + inspection.confidence_score) / existing.defect_count;
    } else {
      trendsMap.set(key, {
        date,
        category: inspection.category,
        severity: inspection.severity_level,
        defect_count: 1,
        avg_confidence: inspection.confidence_score,
        total_defects: defectsCount,
      });
    }
  });
  
  return Array.from(trendsMap.values());
}

/**
 * Fetch category-wise summary statistics
 */
export async function fetchCategorySummary(): Promise<CategorySummary[]> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("User not authenticated");

  const { data, error } = await supabase
    .from("inspections")
    .select("category, confidence_score, analysis_result, created_at")
    .eq("user_id", user.user.id)
    .not("category", "is", null);

  if (error) throw error;

  // Group by category
  const categoryMap = new Map<string, CategorySummary>();
  
  data?.forEach((inspection: any) => {
    const existing = categoryMap.get(inspection.category);
    const defectsCount = inspection.analysis_result?.defects?.length || 0;
    
    if (existing) {
      existing.inspection_count++;
      existing.total_defects += defectsCount;
      existing.avg_confidence = (existing.avg_confidence * (existing.inspection_count - 1) + inspection.confidence_score) / existing.inspection_count;
      existing.latest_inspection = inspection.created_at > existing.latest_inspection ? inspection.created_at : existing.latest_inspection;
    } else {
      categoryMap.set(inspection.category, {
        category: inspection.category,
        inspection_count: 1,
        total_defects: defectsCount,
        avg_confidence: inspection.confidence_score,
        avg_processing_time: 0,
        first_inspection: inspection.created_at,
        latest_inspection: inspection.created_at,
      });
    }
  });
  
  return Array.from(categoryMap.values());
}

/**
 * Fetch defect location heatmap data
 */
export async function fetchDefectHeatmap(
  category?: string,
  days: number = 30
): Promise<DefectHeatmapData[]> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("User not authenticated");

  const startDate = new Date();
  startDate.setDate(startDate.getDate() - days);

  let query = supabase
    .from("inspections")
    .select("defect_locations, severity_level")
    .eq("user_id", user.user.id)
    .gte("created_at", startDate.toISOString())
    .not("defect_locations", "is", null);

  if (category) {
    query = query.eq("category", category as any);
  }

  const { data, error } = await query;
  if (error) throw error;

  // Process defect_locations JSONB to create heatmap data
  const heatmapMap = new Map<string, DefectHeatmapData>();
  
  data?.forEach((inspection: any) => {
    if (inspection.defect_locations && Array.isArray(inspection.defect_locations)) {
      inspection.defect_locations.forEach((location: any) => {
        const key = `${Math.round(location.x / 10) * 10},${Math.round(location.y / 10) * 10}`;
        const existing = heatmapMap.get(key);
        
        if (existing) {
          existing.count++;
        } else {
          heatmapMap.set(key, {
            x: Math.round(location.x / 10) * 10,
            y: Math.round(location.y / 10) * 10,
            count: 1,
            severity: inspection.severity_level,
          });
        }
      });
    }
  });

  return Array.from(heatmapMap.values());
}

/**
 * Compare defect rates across different periods
 */
export async function compareDefectRates(
  periodA: AnalyticsPeriod,
  periodB: AnalyticsPeriod
): Promise<{
  periodA: CategorySummary[];
  periodB: CategorySummary[];
  comparison: {
    category: string;
    change_count: number;
    change_percentage: number;
  }[];
}> {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("User not authenticated");

  // Fetch data for both periods
  const [dataA, dataB] = await Promise.all([
    supabase
      .from("inspections")
      .select("category, confidence_score, analysis_result")
      .eq("user_id", user.user.id)
      .gte("created_at", periodA.start_date.toISOString())
      .lte("created_at", periodA.end_date.toISOString()),
    supabase
      .from("inspections")
      .select("category, confidence_score, analysis_result")
      .eq("user_id", user.user.id)
      .gte("created_at", periodB.start_date.toISOString())
      .lte("created_at", periodB.end_date.toISOString()),
  ]);

  if (dataA.error) throw dataA.error;
  if (dataB.error) throw dataB.error;

  // Aggregate by category
  const aggregateByCategory = (data: any[]) => {
    const categoryMap = new Map<string, CategorySummary>();
    
    data.forEach((item) => {
      const existing = categoryMap.get(item.category);
      const defectsCount = item.analysis_result?.defects?.length || 0;
      
      if (existing) {
        existing.inspection_count++;
        existing.total_defects += defectsCount;
        existing.avg_confidence = (existing.avg_confidence * (existing.inspection_count - 1) + item.confidence_score) / existing.inspection_count;
      } else {
        categoryMap.set(item.category, {
          category: item.category,
          inspection_count: 1,
          total_defects: defectsCount,
          avg_confidence: item.confidence_score,
          avg_processing_time: 0,
          first_inspection: "",
          latest_inspection: "",
        });
      }
    });
    
    return Array.from(categoryMap.values());
  };

  const summaryA = aggregateByCategory(dataA.data || []);
  const summaryB = aggregateByCategory(dataB.data || []);

  // Calculate comparison
  const comparison = summaryA.map((catA) => {
    const catB = summaryB.find((c) => c.category === catA.category);
    const countB = catB?.total_defects || 0;
    const change = catA.total_defects - countB;
    const changePercentage = countB > 0 ? (change / countB) * 100 : 0;

    return {
      category: catA.category,
      change_count: change,
      change_percentage: changePercentage,
    };
  });

  return {
    periodA: summaryA,
    periodB: summaryB,
    comparison,
  };
}

/**
 * Generate predictive insights using AI analysis of trends
 */
export async function generatePredictiveInsights(
  days: number = 30
): Promise<PredictiveInsight[]> {
  const trends = await fetchDefectTrends("daily", days);
  const categorySummary = await fetchCategorySummary();

  const insights: PredictiveInsight[] = [];

  // Calculate week-over-week change
  const lastWeekStart = new Date();
  lastWeekStart.setDate(lastWeekStart.getDate() - 7);
  const previousWeekStart = new Date();
  previousWeekStart.setDate(previousWeekStart.getDate() - 14);

  const lastWeekData = trends.filter(
    (t) => new Date(t.date) >= lastWeekStart
  );
  const previousWeekData = trends.filter(
    (t) =>
      new Date(t.date) >= previousWeekStart &&
      new Date(t.date) < lastWeekStart
  );

  const lastWeekTotal = lastWeekData.reduce((sum, t) => sum + t.total_defects, 0);
  const previousWeekTotal = previousWeekData.reduce(
    (sum, t) => sum + t.total_defects,
    0
  );

  if (previousWeekTotal > 0) {
    const changePercentage =
      ((lastWeekTotal - previousWeekTotal) / previousWeekTotal) * 100;

    insights.push({
      metric: "Overall Defect Rate",
      change_percentage: changePercentage,
      trend: changePercentage > 5 ? "up" : changePercentage < -5 ? "down" : "stable",
      recommendation:
        changePercentage > 10
          ? "Significant increase detected. Review recent production changes and quality control procedures."
          : changePercentage < -10
          ? "Great improvement! Consider documenting recent process changes for future reference."
          : "Defect rate is stable. Continue monitoring trends.",
      confidence: 0.85,
    });
  }

  // Category-specific insights
  categorySummary.forEach((category) => {
    const categoryTrends = trends.filter((t) => t.category === category.category);
    
    if (categoryTrends.length > 0) {
      const recentTrends = categoryTrends.slice(-7);
      const olderTrends = categoryTrends.slice(-14, -7);
      
      const recentAvg = recentTrends.reduce((sum, t) => sum + t.total_defects, 0) / recentTrends.length;
      const olderAvg = olderTrends.length > 0 
        ? olderTrends.reduce((sum, t) => sum + t.total_defects, 0) / olderTrends.length 
        : recentAvg;
      
      if (olderAvg > 0 && Math.abs(recentAvg - olderAvg) / olderAvg > 0.15) {
        const changePercentage = ((recentAvg - olderAvg) / olderAvg) * 100;
        
        insights.push({
          metric: `${category.category.replace(/_/g, " ").toUpperCase()} Defects`,
          change_percentage: changePercentage,
          trend: changePercentage > 5 ? "up" : changePercentage < -5 ? "down" : "stable",
          recommendation:
            changePercentage > 15
              ? `Focus quality control efforts on ${category.category.replace(/_/g, " ")} inspection.`
              : `${category.category.replace(/_/g, " ").toUpperCase()} defect rate is improving.`,
          confidence: 0.75,
        });
      }
    }
  });

  return insights;
}

/**
 * Get defect statistics for a specific time range
 */
export async function getDefectStatistics(startDate: Date, endDate: Date) {
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) throw new Error("User not authenticated");

  const { data, error } = await supabase
    .from("inspections")
    .select("category, severity_level, confidence_score, analysis_result")
    .eq("user_id", user.user.id)
    .gte("created_at", startDate.toISOString())
    .lte("created_at", endDate.toISOString());

  if (error) throw error;

  const stats = {
    total_inspections: data?.length || 0,
    total_defects: data?.reduce((sum, i: any) => sum + (i.analysis_result?.defects?.length || 0), 0) || 0,
    avg_confidence: data?.reduce((sum, i: any) => sum + i.confidence_score, 0) / (data?.length || 1) || 0,
    by_severity: {
      low: data?.filter((i: any) => i.severity_level === "low").length || 0,
      medium: data?.filter((i: any) => i.severity_level === "medium").length || 0,
      high: data?.filter((i: any) => i.severity_level === "high").length || 0,
      critical: data?.filter((i: any) => i.severity_level === "critical").length || 0,
    },
    by_category: {} as Record<string, number>,
  };

  data?.forEach((inspection: any) => {
    if (inspection.category) {
      stats.by_category[inspection.category] =
        (stats.by_category[inspection.category] || 0) + 1;
    }
  });

  return stats;
}
