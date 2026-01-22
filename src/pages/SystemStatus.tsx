import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { DEFECT_MODELS, GEMINI_API_KEY } from "@/config/defectModels";
import { ThemeToggle } from "@/components/ThemeToggle";

const SystemStatus = () => {
  const [testing, setTesting] = useState(false);
  const [geminiStatus, setGeminiStatus] = useState<'untested' | 'success' | 'error'>('untested');
  const [geminiError, setGeminiError] = useState<string>('');

  const testGeminiAPI = async () => {
    setTesting(true);
    setGeminiStatus('untested');
    setGeminiError('');

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: 'Hello! Please respond with "OK" if you receive this.' },
                ],
              },
            ],
            generationConfig: {
              temperature: 0.4,
              maxOutputTokens: 100,
            },
          }),
        }
      );

      if (response.ok) {
        setGeminiStatus('success');
      } else {
        const error = await response.text();
        setGeminiStatus('error');
        setGeminiError(`HTTP ${response.status}: ${error}`);
      }
    } catch (error: any) {
      setGeminiStatus('error');
      setGeminiError(error.message);
    } finally {
      setTesting(false);
    }
  };

  const modelCategories = Object.keys(DEFECT_MODELS);

  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-muted/20 to-accent/5 py-12">
      <div className="container mx-auto px-4 max-w-4xl">
        <div className="mb-8 flex justify-between items-start">
          <div>
            <h1 className="text-3xl font-bold mb-2">VISTA System Status</h1>
            <p className="text-muted-foreground">
              Check the configuration and status of your Visual Inspection System for Tracking Anomalies
            </p>
          </div>
          <ThemeToggle />
        </div>

        {/* Gemini API Status */}
        <Card className="mb-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Gemini AI (Required)
              {GEMINI_API_KEY ? (
                <Badge variant="outline" className="bg-success/10">
                  Configured
                </Badge>
              ) : (
                <Badge variant="outline" className="bg-destructive/10">
                  Not Configured
                </Badge>
              )}
            </CardTitle>
            <CardDescription>
              Used for defect classification and fallback analysis
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium">API Key Status</p>
                  <p className="text-xs text-muted-foreground">
                    {GEMINI_API_KEY ? 'API key is set' : 'API key is missing'}
                  </p>
                </div>
                {GEMINI_API_KEY && (
                  <Button 
                    onClick={testGeminiAPI} 
                    disabled={testing}
                    variant="outline"
                    size="sm"
                  >
                    {testing ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Testing...
                      </>
                    ) : (
                      'Test Connection'
                    )}
                  </Button>
                )}
              </div>

              {geminiStatus === 'success' && (
                <div className="flex items-center gap-2 p-3 bg-success/10 rounded-lg">
                  <CheckCircle2 className="w-5 h-5 text-success" />
                  <p className="text-sm text-success">Connection successful!</p>
                </div>
              )}

              {geminiStatus === 'error' && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-lg">
                    <AlertCircle className="w-5 h-5 text-destructive" />
                    <p className="text-sm text-destructive">Connection failed</p>
                  </div>
                  <pre className="text-xs bg-muted p-3 rounded overflow-x-auto">
                    {geminiError}
                  </pre>
                </div>
              )}

              {!GEMINI_API_KEY && (
                <div className="flex items-center gap-2 p-3 bg-destructive/10 rounded-lg">
                  <AlertCircle className="w-5 h-5 text-destructive" />
                  <div className="flex-1">
                    <p className="text-sm text-destructive font-medium">
                      Gemini API key is required
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      Add VITE_GEMINI_API_KEY to your .env file
                    </p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Hugging Face Models Status */}
        <Card>
          <CardHeader>
            <CardTitle>Hugging Face Models (Optional)</CardTitle>
            <CardDescription>
              Specialized models for enhanced defect detection. Falls back to Gemini if not configured.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {modelCategories.map((category) => {
                const model = DEFECT_MODELS[category];
                const hasKey = !!model.huggingFaceApiKey;
                
                return (
                  <div
                    key={category}
                    className="flex items-center justify-between p-3 border rounded-lg"
                  >
                    <div className="flex-1">
                      <p className="text-sm font-medium">{model.modelName}</p>
                      <p className="text-xs text-muted-foreground">
                        {model.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {hasKey ? (
                        <>
                          <Badge variant="outline" className="bg-success/10">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Configured
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            HF
                          </Badge>
                        </>
                      ) : (
                        <>
                          <Badge variant="outline" className="bg-muted">
                            Fallback to Gemini
                          </Badge>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 p-4 bg-muted rounded-lg">
              <p className="text-sm font-medium mb-2">Configuration Summary</p>
              <ul className="text-xs text-muted-foreground space-y-1">
                <li>
                  • {modelCategories.filter(c => DEFECT_MODELS[c].huggingFaceApiKey).length} / {modelCategories.length} categories have Hugging Face keys
                </li>
                <li>
                  • Missing keys will automatically use Gemini AI for analysis
                </li>
                <li>
                  • You can add HF keys in .env file (see API_CONFIGURATION.md)
                </li>
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default SystemStatus;
