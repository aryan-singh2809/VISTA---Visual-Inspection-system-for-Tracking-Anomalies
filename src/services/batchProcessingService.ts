import { supabase } from "@/integrations/supabase/client";
import { detectDefects, DefectDetectionResult } from "./defectDetectionService";

export interface BatchJob {
  id: string;
  user_id: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  total_images: number;
  processed_images: number;
  successful_images: number;
  failed_images: number;
  priority: number;
  started_at?: string;
  completed_at?: string;
  error_message?: string;
  created_at: string;
  updated_at: string;
}

export interface BatchImage {
  file: File;
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  result?: DefectDetectionResult;
  error?: string;
  progress: number;
}

export interface BatchProgress {
  jobId: string;
  totalImages: number;
  processedImages: number;
  successfulImages: number;
  failedImages: number;
  currentImage?: string;
  percentage: number;
  status: BatchJob["status"];
}

/**
 * Create a new batch job in the database
 */
export async function createBatchJob(
  totalImages: number,
  priority: number = 0
): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("User not authenticated");

  const { data, error } = await supabase
    .from("batch_jobs" as any)
    .insert({
      user_id: user.id,
      status: "pending",
      total_images: totalImages,
      processed_images: 0,
      successful_images: 0,
      failed_images: 0,
      priority,
    })
    .select()
    .single();

  if (error) throw error;
  return (data as any).id;
}

/**
 * Update batch job status and progress
 */
export async function updateBatchJob(
  jobId: string,
  updates: Partial<BatchJob>
): Promise<void> {
  const { error } = await supabase
    .from("batch_jobs" as any)
    .update(updates)
    .eq("id", jobId);

  if (error) throw error;
}

/**
 * Process a batch of images
 */
export async function processBatch(
  images: File[],
  priority: number = 0,
  onProgress?: (progress: BatchProgress) => void,
  onImageComplete?: (image: BatchImage) => void
): Promise<{ jobId: string; results: BatchImage[] }> {
  // Validate images
  if (images.length === 0) {
    throw new Error("No images provided");
  }

  if (images.length > 100) {
    throw new Error("Maximum 100 images per batch");
  }

  // Create batch job
  const jobId = await createBatchJob(images.length, priority);

  // Initialize batch images
  const batchImages: BatchImage[] = images.map((file, index) => ({
    file,
    id: `${jobId}-${index}`,
    status: "pending",
    progress: 0,
  }));

  // Update job status to processing
  await updateBatchJob(jobId, {
    status: "processing",
    started_at: new Date().toISOString(),
  });

  let processedImages = 0;
  let successfulImages = 0;
  let failedImages = 0;

  // Process images in parallel (5 at a time to avoid overwhelming the system)
  const batchSize = 5;
  for (let i = 0; i < batchImages.length; i += batchSize) {
    const batch = batchImages.slice(i, i + batchSize);

    await Promise.all(
      batch.map(async (batchImage) => {
        try {
          batchImage.status = "processing";
          batchImage.progress = 50;

          // Notify progress
          if (onProgress) {
            onProgress({
              jobId,
              totalImages: images.length,
              processedImages,
              successfulImages,
              failedImages,
              currentImage: batchImage.file.name,
              percentage: (processedImages / images.length) * 100,
              status: "processing",
            });
          }

          // Convert file to base64
          const base64 = await fileToBase64(batchImage.file);

          // Detect defects
          const result = await detectDefects(base64);

          // Get current user
          const {
            data: { user },
          } = await supabase.auth.getUser();

          if (user) {
            // Save inspection to database
            console.log(`Saving inspection for ${batchImage.file.name} to database...`);
            const inspectionData = {
              user_id: user.id,
              image_url: base64,
              status: "completed" as const,
              category: result.classification.category,
              confidence_score: result.classification.confidence,
              defects_detected: result.classification.defects_count,
              severity_level: result.classification.severity,
              analysis_result: JSON.parse(JSON.stringify({
                classification: result.classification,
                detailedAnalysis: result.detailedAnalysis,
                huggingFaceDetections: result.huggingFaceDetections,
                analysisMethod: result.analysisMethod,
                modelUsed: result.modelUsed,
                timestamp: result.timestamp,
              })),
              completed_at: new Date().toISOString(),
            };

            const { data: insertedData, error: insertError } = await supabase
              .from("inspections")
              .insert(inspectionData)
              .select();

            if (insertError) {
              console.error(
                `Error saving inspection for ${batchImage.file.name}:`,
                insertError
              );
            } else {
              console.log(
                `Successfully saved inspection for ${batchImage.file.name}:`,
                insertedData
              );
            }
          } else {
            console.error("No user authenticated, cannot save inspection");
          }

          batchImage.status = "completed";
          batchImage.progress = 100;
          batchImage.result = result;
          successfulImages++;
        } catch (error: any) {
          console.error(
            `Error processing image ${batchImage.file.name}:`,
            error
          );
          batchImage.status = "failed";
          batchImage.error = error.message;
          failedImages++;
        } finally {
          processedImages++;

          // Notify image complete
          if (onImageComplete) {
            onImageComplete(batchImage);
          }

          // Update job progress
          await updateBatchJob(jobId, {
            processed_images: processedImages,
            successful_images: successfulImages,
            failed_images: failedImages,
          });

          // Notify progress
          if (onProgress) {
            onProgress({
              jobId,
              totalImages: images.length,
              processedImages,
              successfulImages,
              failedImages,
              percentage: (processedImages / images.length) * 100,
              status: "processing",
            });
          }
        }
      })
    );
  }

  // Complete the job
  await updateBatchJob(jobId, {
    status: failedImages === images.length ? "failed" : "completed",
    completed_at: new Date().toISOString(),
    error_message:
      failedImages === images.length
        ? "All images failed to process"
        : undefined,
  });

  // Final progress notification
  if (onProgress) {
    onProgress({
      jobId,
      totalImages: images.length,
      processedImages,
      successfulImages,
      failedImages,
      percentage: 100,
      status: failedImages === images.length ? "failed" : "completed",
    });
  }

  return { jobId, results: batchImages };
}

/**
 * Get batch job details
 */
export async function getBatchJob(jobId: string): Promise<BatchJob> {
  const { data, error } = await supabase
    .from("batch_jobs" as any)
    .select("*")
    .eq("id", jobId)
    .single();

  if (error) throw error;
  return data as any as BatchJob;
}

/**
 * Get all batch jobs for the current user
 */
export async function getUserBatchJobs(
  limit: number = 20
): Promise<BatchJob[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("User not authenticated");

  const { data, error } = await supabase
    .from("batch_jobs" as any)
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;
  return (data as any as BatchJob[]) || [];
}

/**
 * Cancel a batch job
 */
export async function cancelBatchJob(jobId: string): Promise<void> {
  await updateBatchJob(jobId, {
    status: "cancelled",
    completed_at: new Date().toISOString(),
  });
}

/**
 * Convert File to base64 string
 */
async function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

/**
 * Get batch statistics for the current user
 */
export async function getBatchStatistics() {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("User not authenticated");

  const { data, error } = await supabase
    .from("batch_jobs" as any)
    .select("*")
    .eq("user_id", user.id);

  if (error) throw error;

  const jobs: BatchJob[] = (data as any) || [];

  return {
    total_jobs: jobs.length,
    total_images_processed: jobs.reduce(
      (sum, job) => sum + job.processed_images,
      0
    ),
    total_successful: jobs.reduce(
      (sum, job) => sum + job.successful_images,
      0
    ),
    total_failed: jobs.reduce((sum, job) => sum + job.failed_images, 0),
    avg_batch_size:
      jobs.length > 0
        ? jobs.reduce((sum, job) => sum + job.total_images, 0) / jobs.length
        : 0,
    completed_jobs: jobs.filter((job) => job.status === "completed").length,
    failed_jobs: jobs.filter((job) => job.status === "failed").length,
    pending_jobs: jobs.filter((job) => job.status === "pending").length,
    processing_jobs: jobs.filter((job) => job.status === "processing").length,
  };
}

/**
 * Process images with priority queue
 * Higher priority jobs are processed first
 */
export async function processPriorityBatch(
  images: File[],
  priority: number,
  onProgress?: (progress: BatchProgress) => void,
  onImageComplete?: (image: BatchImage) => void
): Promise<{ jobId: string; results: BatchImage[] }> {
  // Check if there are higher priority jobs running
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("User not authenticated");

  const { data: runningJobs } = await supabase
    .from("batch_jobs" as any)
    .select("*")
    .eq("user_id", user.id)
    .eq("status", "processing")
    .gt("priority", priority);

  if (runningJobs && runningJobs.length > 0) {
    // Queue the job
    const jobId = await createBatchJob(images.length, priority);
    return {
      jobId,
      results: images.map((file, index) => ({
        file,
        id: `${jobId}-${index}`,
        status: "pending",
        progress: 0,
      })),
    };
  }

  // Process immediately
  return processBatch(images, priority, onProgress, onImageComplete);
}

/**
 * Retry failed images in a batch
 */
export async function retryFailedImages(
  jobId: string,
  failedImages: BatchImage[],
  onProgress?: (progress: BatchProgress) => void
): Promise<BatchImage[]> {
  const files = failedImages.map((img) => img.file);
  const result = await processBatch(files, 0, onProgress);
  return result.results;
}
