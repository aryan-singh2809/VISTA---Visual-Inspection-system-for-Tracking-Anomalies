import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "./ui/badge";
import { format } from "date-fns";
import { Loader2, Image as ImageIcon } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "./ui/dialog";

interface Inspection {
  id: string;
  image_url: string;
  category: string | null;
  status: string;
  confidence_score: number | null;
  defects_detected: number;
  severity_level: string | null;
  analysis_result: any;
  created_at: string;
  completed_at: string | null;
}

interface InspectionHistoryProps {
  userId: string;
  refreshKey: number;
}

const categoryLabels: Record<string, string> = {
  surface_scratch: "Surface Scratch",
  crack_concrete: "Concrete Crack",
  textile_fabric: "Textile Defect",
  pcb_board: "PCB Defect",
  glass_bottle: "Glass Defect",
};

const statusColors: Record<string, string> = {
  pending: "bg-muted",
  classifying: "bg-warning",
  analyzing: "bg-warning",
  completed: "bg-success",
  failed: "bg-destructive",
};

const severityColors: Record<string, string> = {
  low: "text-success",
  medium: "text-warning",
  high: "text-destructive",
};

const InspectionHistory = ({ userId, refreshKey }: InspectionHistoryProps) => {
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedInspection, setSelectedInspection] = useState<Inspection | null>(null);

  useEffect(() => {
    loadInspections();
  }, [userId, refreshKey]);

  const loadInspections = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('inspections')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      console.error('Error loading inspections:', error);
    } else if (data) {
      console.log(`Loaded ${data.length} inspections from database`);
      setInspections(data);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (inspections.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        <ImageIcon className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>No inspections yet. Upload your first image to get started!</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {inspections.map((inspection) => (
          <div
            key={inspection.id}
            onClick={() => setSelectedInspection(inspection)}
            className="flex items-center gap-4 p-4 rounded-lg border hover:bg-muted/50 cursor-pointer transition-colors"
          >
            <img
              src={inspection.image_url}
              alt="Inspection"
              className="w-16 h-16 object-cover rounded-md border"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <Badge className={statusColors[inspection.status]}>
                  {inspection.status}
                </Badge>
                {inspection.category && (
                  <Badge variant="outline">
                    {categoryLabels[inspection.category] || inspection.category}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                {format(new Date(inspection.created_at), 'MMM dd, yyyy · HH:mm')}
              </p>
            </div>
            <div className="text-right">
              {inspection.confidence_score && (
                <div className="text-sm font-medium mb-1">
                  {inspection.confidence_score}% confidence
                </div>
              )}
              {inspection.defects_detected > 0 && (
                <div className="text-sm text-muted-foreground">
                  {inspection.defects_detected} defect{inspection.defects_detected > 1 ? 's' : ''}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!selectedInspection} onOpenChange={() => setSelectedInspection(null)}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Inspection Details</DialogTitle>
          </DialogHeader>
          
          {selectedInspection && (
            <div className="space-y-6">
              <img
                src={selectedInspection.image_url}
                alt="Inspection"
                className="w-full rounded-lg border"
              />
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-1">Status</h3>
                  <Badge className={statusColors[selectedInspection.status]}>
                    {selectedInspection.status}
                  </Badge>
                </div>
                
                {selectedInspection.category && (
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground mb-1">Category</h3>
                    <p className="font-medium">
                      {categoryLabels[selectedInspection.category] || selectedInspection.category}
                    </p>
                  </div>
                )}
                
                {selectedInspection.confidence_score && (
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground mb-1">Confidence</h3>
                    <p className="font-medium">{selectedInspection.confidence_score}%</p>
                  </div>
                )}
                
                {selectedInspection.severity_level && (
                  <div>
                    <h3 className="text-sm font-medium text-muted-foreground mb-1">Severity</h3>
                    <p className={`font-medium capitalize ${severityColors[selectedInspection.severity_level]}`}>
                      {selectedInspection.severity_level}
                    </p>
                  </div>
                )}
                
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-1">Defects Detected</h3>
                  <p className="font-medium">{selectedInspection.defects_detected}</p>
                </div>
                
                <div>
                  <h3 className="text-sm font-medium text-muted-foreground mb-1">Created</h3>
                  <p className="text-sm">
                    {format(new Date(selectedInspection.created_at), 'MMM dd, yyyy · HH:mm')}
                  </p>
                </div>
              </div>

              {selectedInspection.analysis_result && (
                <div className="space-y-4">
                  {/* Crack Detection Images - Display detection and mask images */}
                  {selectedInspection.analysis_result.crackDetectionImages && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">Crack Detection Results</h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {selectedInspection.analysis_result.crackDetectionImages.detectionImage && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-2">Detection Image</p>
                            <img
                              src={selectedInspection.analysis_result.crackDetectionImages.detectionImage}
                              alt="Crack Detection"
                              className="w-full rounded-lg border"
                            />
                          </div>
                        )}
                        {selectedInspection.analysis_result.crackDetectionImages.maskImage && (
                          <div>
                            <p className="text-xs text-muted-foreground mb-2">Mask Image</p>
                            <img
                              src={selectedInspection.analysis_result.crackDetectionImages.maskImage}
                              alt="Crack Mask"
                              className="w-full rounded-lg border"
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Classification Description */}
                  {selectedInspection.analysis_result.classification?.description && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">Description</h3>
                      <p className="text-sm bg-muted p-3 rounded-lg">
                        {selectedInspection.analysis_result.classification.description}
                      </p>
                    </div>
                  )}

                  {/* Model Used */}
                  {selectedInspection.analysis_result.modelUsed && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">Analysis Method</h3>
                      <div className="text-sm bg-muted p-3 rounded-lg">
                        <p className="font-medium">{selectedInspection.analysis_result.modelUsed}</p>
                        <p className="text-xs text-muted-foreground mt-1 capitalize">
                          Method: {selectedInspection.analysis_result.analysisMethod}
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Detailed Analysis - Gemini */}
                  {selectedInspection.analysis_result.detailedAnalysis && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">Detailed Analysis</h3>
                      <div className="bg-muted p-4 rounded-lg space-y-3">
                        {selectedInspection.analysis_result.detailedAnalysis.defects?.length > 0 && (
                          <div>
                            <p className="text-sm font-medium mb-2">Detected Defects:</p>
                            <ul className="space-y-2">
                              {selectedInspection.analysis_result.detailedAnalysis.defects.map((defect: any, index: number) => (
                                <li key={index} className="text-sm pl-4 border-l-2 border-primary">
                                  <p className="font-medium">{defect.type}</p>
                                  <p className="text-xs text-muted-foreground">
                                    Location: {defect.location} · Severity: {defect.severity} · 
                                    Confidence: {defect.confidence?.toFixed(1)}%
                                  </p>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        
                        {selectedInspection.analysis_result.detailedAnalysis.overall_assessment && (
                          <div>
                            <p className="text-sm font-medium mb-1">Overall Assessment:</p>
                            <p className="text-sm text-muted-foreground">
                              {selectedInspection.analysis_result.detailedAnalysis.overall_assessment}
                            </p>
                          </div>
                        )}

                        {selectedInspection.analysis_result.detailedAnalysis.recommendations?.length > 0 && (
                          <div>
                            <p className="text-sm font-medium mb-2">Recommendations:</p>
                            <ul className="list-disc list-inside space-y-1">
                              {selectedInspection.analysis_result.detailedAnalysis.recommendations.map((rec: any, index: number) => (
                                <li key={index} className="text-sm text-muted-foreground">
                                  {typeof rec === 'string' ? rec : (
                                    <div>
                                      {rec.action && <span className="font-medium">{rec.action}</span>}
                                      {rec.details && <span> - {rec.details}</span>}
                                      {rec.urgency && <span className="text-xs ml-2 text-warning">({rec.urgency})</span>}
                                    </div>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Hugging Face Detections */}
                  {selectedInspection.analysis_result.huggingFaceDetections?.length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-2">AI Detections</h3>
                      <div className="bg-muted p-4 rounded-lg">
                        <ul className="space-y-2">
                          {selectedInspection.analysis_result.huggingFaceDetections.map((detection: any, index: number) => (
                            <li key={index} className="text-sm pl-4 border-l-2 border-primary">
                              <p className="font-medium">{detection.label}</p>
                              <p className="text-xs text-muted-foreground">
                                Confidence: {(detection.score * 100).toFixed(1)}%
                                {detection.box && (
                                  <> · Location: ({detection.box.xmin}, {detection.box.ymin}) to ({detection.box.xmax}, {detection.box.ymax})</>
                                )}
                              </p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

export default InspectionHistory;