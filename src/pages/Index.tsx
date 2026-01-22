import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield, Eye, Zap, BarChart3, ArrowRight } from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";

const Index = () => {
  const navigate = useNavigate();

  const features = [
    {
      icon: Eye,
      title: "Multi-Domain Detection",
      description: "Detect defects across 5 industrial domains with a single platform",
    },
    {
      icon: Zap,
      title: "AI-Powered Classification",
      description: "Automatic categorization using advanced computer vision models",
    },
    {
      icon: BarChart3,
      title: "Detailed Analytics",
      description: "Comprehensive reports with confidence scores and severity levels",
    },
    {
      icon: Shield,
      title: "Secure & Reliable",
      description: "Enterprise-grade security with persistent inspection history",
    },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/30 to-accent/10">
      {/* Header with Theme Toggle */}
      <div className="container mx-auto px-4 pt-6">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>
      </div>
      
      {/* Hero Section */}
      <div className="container mx-auto px-4 py-16 md:py-24">
        <div className="max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-2xl bg-primary/10 mb-8">
            <Shield className="w-10 h-10 text-primary" />
          </div>
          
          <h1 className="text-4xl md:text-6xl font-bold mb-6 bg-gradient-to-r from-primary via-accent to-secondary bg-clip-text text-transparent">
            VISTA
          </h1>
          
          <p className="text-2xl md:text-3xl font-semibold mb-4 text-foreground">
            Visual Inspection System for Tracking Anomalies
          </p>
          
          <p className="text-xl text-muted-foreground mb-8 max-w-2xl mx-auto">
            AI-powered industrial inspection platform that identifies, classifies, and analyzes defects across multiple domains with enterprise-grade accuracy.
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button onClick={() => navigate("/auth")} size="lg" className="text-lg px-8">
              Get Started
              <ArrowRight className="ml-2 w-5 h-5" />
            </Button>
            <Button onClick={() => navigate("/auth")} size="lg" variant="outline" className="text-lg px-8">
              Sign In
            </Button>
          </div>
        </div>
      </div>

      {/* Features Grid */}
      <div className="container mx-auto px-4 pb-16 md:pb-24">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6 max-w-6xl mx-auto">
          {features.map((feature, index) => (
            <Card key={index} className="border-2 hover:border-primary/50 transition-colors">
              <CardHeader>
                <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                  <feature.icon className="w-6 h-6 text-primary" />
                </div>
                <CardTitle className="text-lg">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{feature.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* Detection Domains Section */}
      <div className="container mx-auto px-4 pb-16 md:pb-24">
        <Card className="max-w-4xl mx-auto border-2">
          <CardHeader className="text-center">
            <CardTitle className="text-2xl md:text-3xl mb-2">Supported Detection Domains</CardTitle>
            <CardDescription className="text-base">
              Our AI system specializes in detecting defects across these industrial categories
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-2 gap-4">
              {[
                { name: "Surface Scratches", desc: "Metal, wood, and plastic surface damage" },
                { name: "Concrete Cracks", desc: "Structural damage in buildings and infrastructure" },
                { name: "Textile Defects", desc: "Fabric holes, threads, and weaving issues" },
                { name: "PCB Defects", desc: "Circuit board soldering and component issues" },
                { name: "Glass Defects", desc: "Cracks, bubbles, and irregularities" },
              ].map((domain, index) => (
                <div key={index} className="p-4 rounded-lg bg-muted/50 border">
                  <h3 className="font-semibold mb-1">{domain.name}</h3>
                  <p className="text-sm text-muted-foreground">{domain.desc}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Index;