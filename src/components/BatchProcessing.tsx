import { useState, useRef, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FolderOpen,
  Clock,
  RefreshCw,
  Play,
  Pause,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import {
  processBatch,
  getUserBatchJobs,
  getBatchStatistics,
  cancelBatchJob,
  BatchProgress,
  BatchImage,
  BatchJob,
} from "@/services/batchProcessingService";

interface BatchProcessingProps {
  onBatchComplete?: () => void;
}

export default function BatchProcessing({ onBatchComplete }: BatchProcessingProps = {}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [results, setResults] = useState<BatchImage[]>([]);
  const [priority, setPriority] = useState<number>(0);
  const [batchHistory, setBatchHistory] = useState<BatchJob[]>([]);
  const [statistics, setStatistics] = useState<any>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);

  useEffect(() => {
    loadBatchHistory();
    loadStatistics();
  }, []);

  const loadBatchHistory = async () => {
    try {
      setLoadingHistory(true);
      const jobs = await getUserBatchJobs(10);
      setBatchHistory(jobs);
    } catch (error: any) {
      console.error("Error loading batch history:", error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadStatistics = async () => {
    try {
      const stats = await getBatchStatistics();
      setStatistics(stats);
    } catch (error: any) {
      console.error("Error loading statistics:", error);
    }
  };

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || []);
    
    // Validate file types
    const validFiles = files.filter((file) =>
      file.type.startsWith("image/")
    );

    if (validFiles.length !== files.length) {
      toast({
        title: "Invalid Files",
        description: "Only image files are allowed",
        variant: "destructive",
      });
    }

    if (validFiles.length + selectedFiles.length > 100) {
      toast({
        title: "Too Many Files",
        description: "Maximum 100 images per batch",
        variant: "destructive",
      });
      return;
    }

    setSelectedFiles([...selectedFiles, ...validFiles]);
  };

  const removeFile = (index: number) => {
    setSelectedFiles(selectedFiles.filter((_, i) => i !== index));
  };

  const handleProcessBatch = async () => {
    if (selectedFiles.length === 0) {
      toast({
        title: "No Files Selected",
        description: "Please select images to process",
        variant: "destructive",
      });
      return;
    }

    try {
      setProcessing(true);
      setResults([]);
      setProgress(null);

      const { jobId, results: batchResults } = await processBatch(
        selectedFiles,
        priority,
        (prog) => {
          setProgress(prog);
        },
        (completedImage) => {
          setResults((prev) => {
            const index = prev.findIndex((img) => img.id === completedImage.id);
            if (index >= 0) {
              const updated = [...prev];
              updated[index] = completedImage;
              return updated;
            }
            return [...prev, completedImage];
          });
        }
      );

      toast({
        title: "Batch Processing Complete",
        description: `Processed ${batchResults.length} images. Job ID: ${jobId}`,
      });

      // Refresh history and statistics
      await Promise.all([loadBatchHistory(), loadStatistics()]);

      // Notify parent component to refresh history
      if (onBatchComplete) {
        onBatchComplete();
      }

      // Keep results visible, don't clear them
      // User can clear them manually or start a new batch
      // setSelectedFiles([]);
    } catch (error: any) {
      console.error("Error processing batch:", error);
      toast({
        title: "Batch Processing Failed",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleCancelBatch = async (jobId: string) => {
    try {
      await cancelBatchJob(jobId);
      toast({
        title: "Batch Cancelled",
        description: "The batch job has been cancelled",
      });
      await loadBatchHistory();
    } catch (error: any) {
      toast({
        title: "Cancellation Failed",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + " " + sizes[i];
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold">Batch Processing</h2>
          <p className="text-sm sm:text-base text-muted-foreground mt-1">
            Upload and process multiple images at once
          </p>
        </div>
      </div>

      {/* Statistics Cards */}
      {statistics && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                Total Jobs
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold">{statistics.total_jobs}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                Images Processed
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold">{statistics.total_images_processed}</div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                Success Rate
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold text-success">
                {statistics.total_images_processed > 0
                  ? ((statistics.total_successful / statistics.total_images_processed) * 100).toFixed(1)
                  : 0}
                %
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-xs sm:text-sm font-medium text-muted-foreground">
                Avg Batch Size
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl sm:text-3xl font-bold">
                {statistics.avg_batch_size.toFixed(0)}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Upload Section */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base sm:text-lg">Upload Images</CardTitle>
          <CardDescription className="text-xs sm:text-sm">
            Select up to 100 images for batch processing (JPEG, PNG, WebP)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*"
            onChange={handleFileSelect}
            className="hidden"
            aria-label="Select images for batch processing"
          />

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
            <Button
              onClick={() => fileInputRef.current?.click()}
              variant="outline"
              disabled={processing || selectedFiles.length >= 100}
              className="w-full sm:w-auto text-sm"
            >
              <Upload className="w-4 h-4 mr-2" />
              Select Images
            </Button>

            <Select
              value={priority.toString()}
              onValueChange={(v) => setPriority(parseInt(v))}
              disabled={processing}
            >
              <SelectTrigger className="w-full sm:w-[180px] text-xs sm:text-sm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="0">Normal Priority</SelectItem>
                <SelectItem value="5">Medium Priority</SelectItem>
                <SelectItem value="10">High Priority</SelectItem>
                <SelectItem value="20">Critical Priority</SelectItem>
              </SelectContent>
            </Select>

            <Badge variant="outline" className="ml-auto text-xs sm:text-sm whitespace-nowrap">
              {selectedFiles.length} / 100 images
            </Badge>
          </div>

          {selectedFiles.length > 0 && (
            <>
              <div className="border rounded-lg p-2 sm:p-4 max-h-[250px] sm:max-h-[300px] overflow-y-auto space-y-2">
                {selectedFiles.map((file, index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between p-2 rounded bg-muted/50 gap-2"
                  >
                    <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={file.name}
                        className="w-8 h-8 sm:w-10 sm:h-10 rounded object-cover flex-shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs sm:text-sm font-medium truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatBytes(file.size)}
                        </p>
                      </div>
                    </div>
                    {!processing && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeFile(index)}
                        className="flex-shrink-0"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
                <Button
                  onClick={handleProcessBatch}
                  disabled={processing}
                  className="flex-1 text-sm"
                >
                  {processing ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 mr-2" />
                      Start Processing
                    </>
                  )}
                </Button>
                {!processing && (
                  <Button
                    variant="outline"
                    onClick={() => setSelectedFiles([])}
                    className="sm:w-auto text-sm"
                  >
                    Clear All
                  </Button>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {/* Progress Section */}
      {progress && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">Processing Progress</CardTitle>
            <CardDescription className="text-xs sm:text-sm truncate">
              Job ID: {progress.jobId}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <div className="flex justify-between text-xs sm:text-sm mb-2">
                <span>Progress</span>
                <span className="font-semibold">
                  {progress.processedImages} / {progress.totalImages} images
                </span>
              </div>
              <Progress value={progress.percentage} className="h-2" />
            </div>

            <div className="grid grid-cols-3 gap-2 sm:gap-4 text-center">
              <div className="p-2 sm:p-3 rounded-lg bg-success/10">
                <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                  <CheckCircle2 className="w-3 h-3 sm:w-4 sm:h-4 text-success" />
                  <span className="text-lg sm:text-2xl font-bold">{progress.successfulImages}</span>
                </div>
                <p className="text-xs text-muted-foreground">Successful</p>
              </div>
              <div className="p-2 sm:p-3 rounded-lg bg-destructive/10">
                <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                  <AlertCircle className="w-3 h-3 sm:w-4 sm:h-4 text-destructive" />
                  <span className="text-lg sm:text-2xl font-bold">{progress.failedImages}</span>
                </div>
                <p className="text-xs text-muted-foreground">Failed</p>
              </div>
              <div className="p-2 sm:p-3 rounded-lg bg-muted">
                <div className="flex items-center justify-center gap-1 sm:gap-2 mb-1">
                  <Clock className="w-3 h-3 sm:w-4 sm:h-4" />
                  <span className="text-lg sm:text-2xl font-bold">
                    {progress.totalImages - progress.processedImages}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">Remaining</p>
              </div>
            </div>

            {progress.currentImage && (
              <Alert>
                <Loader2 className="w-4 h-4 animate-spin" />
                <AlertDescription className="text-xs sm:text-sm truncate">
                  Currently processing: {progress.currentImage}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      {/* Results Summary - Show after processing completes */}
      {!processing && results.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base sm:text-lg">Batch Results</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Processed {results.length} images - {results.filter(r => r.status === 'completed').length} successful, {results.filter(r => r.status === 'failed').length} failed
                  <br />
                  <span className="text-primary">✓ All successful images saved to History tab</span>
                </CardDescription>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setResults([]);
                  setSelectedFiles([]);
                }}
                className="w-full sm:w-auto text-xs sm:text-sm"
              >
                Clear Results
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-[400px] overflow-y-auto">
              {results.map((result) => (
                <div
                  key={result.id}
                  className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30"
                >
                  <img
                    src={URL.createObjectURL(result.file)}
                    alt={result.file.name}
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded object-cover flex-shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{result.file.name}</p>
                    {result.status === 'completed' && result.result && (
                      <div className="text-xs text-muted-foreground mt-1">
                        <p>
                          {result.result.classification.category.replace(/_/g, ' ')} - 
                          {' '}{result.result.classification.confidence.toFixed(1)}% confidence
                        </p>
                        <p>
                          {result.result.classification.defects_count} defect(s) - 
                          {' '}Severity: {result.result.classification.severity}
                        </p>
                      </div>
                    )}
                    {result.status === 'failed' && (
                      <p className="text-xs text-destructive mt-1">{result.error}</p>
                    )}
                  </div>
                  <Badge
                    variant={result.status === 'completed' ? 'default' : 'destructive'}
                    className="text-xs flex-shrink-0"
                  >
                    {result.status}
                  </Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Batch History */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base sm:text-lg">Batch History</CardTitle>
              <CardDescription className="text-xs sm:text-sm">Recent batch processing jobs</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={loadBatchHistory}
              disabled={loadingHistory}
              className="w-full sm:w-auto"
            >
              <RefreshCw
                className={`w-4 h-4 ${loadingHistory ? "animate-spin" : ""}`}
              />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {batchHistory.length === 0 ? (
            <div className="text-center py-8 text-sm text-muted-foreground">
              No batch jobs yet
            </div>
          ) : (
            <div className="space-y-3">
              {batchHistory.map((job) => (
                <div
                  key={job.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-lg border"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <Badge
                        variant={
                          job.status === "completed"
                            ? "default"
                            : job.status === "failed"
                            ? "destructive"
                            : job.status === "processing"
                            ? "secondary"
                            : "outline"
                        }
                        className="text-xs"
                      >
                        {job.status}
                      </Badge>
                      <span className="text-xs sm:text-sm text-muted-foreground">
                        {new Date(job.created_at).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 sm:gap-4 text-xs sm:text-sm">
                      <span>
                        <strong>{job.total_images}</strong> images
                      </span>
                      <span className="text-success">
                        <strong>{job.successful_images}</strong> successful
                      </span>
                      {job.failed_images > 0 && (
                        <span className="text-destructive">
                          <strong>{job.failed_images}</strong> failed
                        </span>
                      )}
                      {job.priority > 0 && (
                        <Badge variant="outline" className="text-xs">Priority: {job.priority}</Badge>
                      )}
                    </div>
                  </div>
                  {job.status === "processing" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleCancelBatch(job.id)}
                      className="w-full sm:w-auto text-xs sm:text-sm"
                    >
                      <Pause className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
