import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { User } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Upload, History, LogOut, Eye, AlertCircle, CheckCircle2, Settings, TrendingUp, Layers } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ImageUpload from "@/components/ImageUpload";
import InspectionHistory from "@/components/InspectionHistory";
import DefectAnalytics from "@/components/DefectAnalytics";
import BatchProcessing from "@/components/BatchProcessing";
import { ThemeToggle } from "@/components/ThemeToggle";

const Dashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    completed: 0,
    pending: 0,
  });
  const [showUpload, setShowUpload] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    // Check authentication
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        loadStats(session.user.id);
      } else {
        navigate("/auth");
      }
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUser(session.user);
        loadStats(session.user.id);
      } else {
        navigate("/auth");
      }
    });

    return () => subscription.unsubscribe();
  }, [navigate]);

  const loadStats = async (userId: string) => {
    const { data, error } = await supabase
      .from('inspections')
      .select('status')
      .eq('user_id', userId);

    if (!error && data) {
      setStats({
        total: data.length,
        completed: data.filter(d => d.status === 'completed').length,
        pending: data.filter(d => d.status === 'pending' || d.status === 'classifying').length,
      });
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/auth");
    toast({
      title: "Logged out",
      description: "See you next time!",
    });
  };

  const handleUploadComplete = () => {
    setShowUpload(false);
    setRefreshKey(prev => prev + 1);
    if (user) {
      loadStats(user.id);
    }
  };

  const handleBatchComplete = () => {
    // Refresh the history and stats when batch processing completes
    setRefreshKey(prev => prev + 1);
    if (user) {
      loadStats(user.id);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-accent/5">
      {/* Header */}
      <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
        <div className="container mx-auto px-3 sm:px-4 py-3 sm:py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
              <Eye className="w-4 h-4 sm:w-5 sm:h-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold">VISTA</h1>
              <p className="text-xs text-muted-foreground hidden sm:block">Visual Inspection System for Tracking Anomalies</p>
            </div>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <ThemeToggle />
            <Link to="/status" className="hidden sm:inline-block">
              <Button variant="ghost" size="sm">
                <Settings className="w-4 h-4 sm:mr-2" />
                <span className="hidden md:inline">System Status</span>
              </Button>
            </Link>
            <Link to="/status" className="sm:hidden">
              <Button variant="ghost" size="sm">
                <Settings className="w-4 h-4" />
              </Button>
            </Link>
            <Button onClick={handleLogout} variant="outline" size="sm" className="hidden sm:flex">
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </Button>
            <Button onClick={handleLogout} variant="outline" size="sm" className="sm:hidden">
              <LogOut className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-3 sm:px-4 py-4 sm:py-6 lg:py-8">
        {/* Tabs for different sections */}
        <Tabs defaultValue="inspections" className="space-y-4 sm:space-y-6">
          <TabsList className="grid w-full grid-cols-2 sm:grid-cols-4 gap-1 h-auto p-1">
            <TabsTrigger value="inspections" className="flex-col sm:flex-row gap-1 sm:gap-2 py-2 sm:py-2.5 text-xs sm:text-sm">
              <Eye className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Inspections</span>
              <span className="xs:hidden">Inspect</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex-col sm:flex-row gap-1 sm:gap-2 py-2 sm:py-2.5 text-xs sm:text-sm">
              <TrendingUp className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Analytics</span>
              <span className="xs:hidden">Stats</span>
            </TabsTrigger>
            <TabsTrigger value="batch" className="flex-col sm:flex-row gap-1 sm:gap-2 py-2 sm:py-2.5 text-xs sm:text-sm">
              <Layers className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">Batch</span>
              <span className="xs:hidden">Batch</span>
            </TabsTrigger>
            <TabsTrigger value="history" className="flex-col sm:flex-row gap-1 sm:gap-2 py-2 sm:py-2.5 text-xs sm:text-sm">
              <History className="w-3 h-3 sm:w-4 sm:h-4" />
              <span className="hidden xs:inline">History</span>
              <span className="xs:hidden">Log</span>
            </TabsTrigger>
          </TabsList>

          {/* Inspections Tab */}
          <TabsContent value="inspections" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Total Inspections</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-3xl font-bold text-primary">{stats.total}</div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Completed</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <div className="text-3xl font-bold text-success">{stats.completed}</div>
                    <CheckCircle2 className="w-5 h-5 text-success" />
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-muted-foreground">Pending</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <div className="text-3xl font-bold text-warning">{stats.pending}</div>
                    <AlertCircle className="w-5 h-5 text-warning" />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Action Section */}
            {!showUpload ? (
              <Card className="border-dashed border-2">
                <CardHeader>
                  <CardTitle>New Inspection</CardTitle>
                  <CardDescription>
                Upload an image to detect and classify defects across 5 industrial domains
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2 mb-4">
                <Badge variant="outline">Surface Scratches</Badge>
                <Badge variant="outline">Concrete Cracks</Badge>
                <Badge variant="outline">Textile Defects</Badge>
                <Badge variant="outline">PCB Issues</Badge>
                <Badge variant="outline">Glass Defects</Badge>
              </div>
              <Button onClick={() => setShowUpload(true)} size="lg" className="w-full md:w-auto">
                <Upload className="w-4 h-4 mr-2" />
                Upload Image
              </Button>
            </CardContent>
          </Card>
        ) : (
          <Card className="mb-8">
            <CardHeader>
              <CardTitle>Upload Image for Inspection</CardTitle>
              <CardDescription>
                The AI will automatically classify and analyze the defect
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ImageUpload 
                userId={user?.id || ''} 
                onComplete={handleUploadComplete}
                onCancel={() => setShowUpload(false)}
              />
            </CardContent>
          </Card>
        )}
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics">
            <DefectAnalytics />
          </TabsContent>

          {/* Batch Processing Tab */}
          <TabsContent value="batch">
            <BatchProcessing onBatchComplete={handleBatchComplete} />
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <History className="w-5 h-5" />
                  <CardTitle>Inspection History</CardTitle>
                </div>
                <CardDescription>View all your previous inspections and results</CardDescription>
              </CardHeader>
              <CardContent>
                <InspectionHistory userId={user?.id || ''} refreshKey={refreshKey} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Dashboard;