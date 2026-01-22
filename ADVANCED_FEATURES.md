# VISTA Advanced Features Guide

## 📊 Real-Time Defect Analytics Dashboard

The Analytics Dashboard provides comprehensive insights into your defect detection operations with powerful visualization tools.

### Features

#### 1. **Summary Statistics**
- Total inspections count
- Total defects detected
- Average confidence scores
- Critical issues counter

#### 2. **Predictive Insights**
- AI-generated recommendations based on trend analysis
- Week-over-week change percentage
- Trend indicators (up/down/stable)
- Confidence scores for each insight
- Actionable recommendations for quality improvement

**Example Insights:**
- "Overall Defect Rate increased 23% this week - Review recent production changes"
- "SURFACE_SCRATCH defects improving - Continue current quality control measures"

#### 3. **Trend Analysis Tab**
- **Daily Defect Trends**: Line chart showing defect counts over time
- **Inspection Volume**: Track how many inspections performed daily
- **Dual-axis visualization**: Compare defects vs inspections
- **Time Range Selection**: 7, 30, or 90 days

#### 4. **Distribution Tab**
- **Pie Chart**: Defects by category (Surface Scratches, Cracks, Textile, PCB, Glass)
- **Bar Chart**: Severity distribution (Low, Medium, High, Critical)
- **Color-coded visualization** for quick identification

#### 5. **Period Comparison Tab**
- Compare current period vs previous period
- **Metrics displayed:**
  - Change count (absolute number of defects)
  - Change percentage
  - Trend direction indicators
  - Significance highlighting (>10% change)

#### 6. **Category Details Tab**
- Individual cards for each defect category
- **Per-category metrics:**
  - Total inspections
  - Total defects found
  - Average confidence score
  - Defects per inspection ratio
  - First and latest inspection dates

### How to Use

1. Navigate to **Dashboard → Analytics** tab
2. Select time range (7/30/90 days)
3. View summary statistics at the top
4. Review AI-generated predictive insights
5. Explore different tabs for detailed analysis
6. Use the refresh button to update data

---

## 🤖 Batch Processing & Automation

Process multiple images efficiently with advanced queue management and progress tracking.

### Features

#### 1. **Bulk Upload**
- Upload up to **100 images** per batch
- Supported formats: JPEG, PNG, WebP
- Drag-and-drop or file browser selection
- Image preview thumbnails with file size
- Individual file removal before processing

#### 2. **Priority Queue System**
- **Normal Priority** (0): Standard processing order
- **Medium Priority** (5): Process before normal jobs
- **High Priority** (10): Urgent processing
- **Critical Priority** (20): Immediate processing

**How it works:**
- Higher priority jobs are processed first
- If a high-priority job is submitted while normal jobs are running, it waits
- Jobs with same priority are processed FIFO (First In, First Out)

#### 3. **Progress Tracking**
- **Real-time progress bar** showing percentage complete
- **Live statistics:**
  - Total images in batch
  - Successfully processed
  - Failed images
  - Remaining images
- **Current image indicator** showing which file is being processed
- **Job ID** for tracking and reference

#### 4. **Batch Processing Statistics**
- Total jobs completed
- Total images processed across all batches
- Success rate percentage
- Average batch size
- Job status breakdown (pending/processing/completed/failed)

#### 5. **Batch History**
- View last 10 batch jobs
- **Information per job:**
  - Job status with color-coded badges
  - Creation timestamp
  - Total images
  - Success/failure counts
  - Priority level
- **Job management:**
  - Cancel processing jobs
  - View detailed results
  - Retry failed images (coming soon)

#### 6. **Parallel Processing**
- Processes **5 images simultaneously**
- Optimized for performance without overwhelming the system
- Automatic error handling per image
- Failed images don't stop the batch

### How to Use

**Basic Batch Processing:**
1. Go to **Dashboard → Batch Processing** tab
2. Click **"Select Images"** button
3. Choose multiple images (up to 100)
4. Review selected files
5. Optionally set priority level
6. Click **"Start Processing"**
7. Monitor real-time progress

**Priority Processing:**
1. Select your images
2. Choose priority from dropdown:
   - Normal: Regular processing
   - Medium: Moderate urgency
   - High: Urgent inspection needed
   - Critical: Immediate attention required
3. Start processing

**Managing Batches:**
- View batch history in the lower section
- Active jobs show a "Cancel" button
- Completed jobs display success/failure statistics
- Jobs are color-coded by status:
  - Green: Completed successfully
  - Red: Failed
  - Blue: Processing
  - Gray: Pending

### Best Practices

**For Analytics:**
- Check analytics daily to catch trends early
- Pay attention to predictive insights with high confidence
- Compare periods when investigating quality issues
- Export charts (screenshot) for quality reports

**For Batch Processing:**
- Group similar images together for efficiency
- Use priority wisely - not everything needs to be critical
- Process during off-peak hours for larger batches
- Monitor success rates to identify problematic image types
- Keep batch sizes reasonable (30-50 images) for faster results

### Performance Tips

**Analytics:**
- Start with 30-day view for best balance of detail and overview
- Use 7-day view for recent trend analysis
- Use 90-day view for long-term pattern identification
- Refresh after significant changes to see updated insights

**Batch Processing:**
- For 100 images, expect 10-15 minutes processing time
- Ensure stable internet connection for large batches
- Don't close browser during processing
- Images are processed 5 at a time to maintain stability

### API Integration

Both features use the following services:

**Analytics Service** (`src/services/analyticsService.ts`):
- `fetchDefectTrends()`: Get time-series data
- `fetchCategorySummary()`: Aggregate by category
- `compareDefectRates()`: Period comparison
- `generatePredictiveInsights()`: AI recommendations
- `getDefectStatistics()`: Overall stats

**Batch Processing Service** (`src/services/batchProcessingService.ts`):
- `processBatch()`: Main batch processing function
- `createBatchJob()`: Initialize batch job in database
- `updateBatchJob()`: Update progress
- `getUserBatchJobs()`: Fetch job history
- `getBatchStatistics()`: Aggregate statistics
- `cancelBatchJob()`: Stop processing

### Database Schema

**New Tables:**

```sql
-- Batch jobs tracking
batch_jobs:
  - id (UUID)
  - user_id (UUID)
  - status (pending|processing|completed|failed|cancelled)
  - total_images
  - processed_images
  - successful_images
  - failed_images
  - priority
  - timestamps

-- Future: Scheduled jobs
scheduled_jobs:
  - id (UUID)
  - user_id (UUID)
  - name
  - schedule_cron
  - folder_path
  - is_active
  - last_run_at
  - next_run_at
```

**Enhanced inspections table:**
- `batch_id`: Links to batch job
- `priority`: Inspection priority
- `processing_time_ms`: Performance tracking
- `defect_locations`: JSONB for heatmaps (future)

### Troubleshooting

**Analytics Issues:**
- **No data showing**: Ensure you have completed inspections in the selected time range
- **Slow loading**: Try reducing time range or refreshing
- **Missing insights**: Need at least 7 days of data for trend analysis

**Batch Processing Issues:**
- **Batch fails to start**: Check file types and count (max 100)
- **Some images fail**: Check image file integrity and format
- **Slow processing**: Normal for large batches; wait or reduce batch size
- **Job stuck in "processing"**: Refresh page; may need to cancel and restart

### Coming Soon

- 📅 **Scheduled Analysis**: Set up recurring inspections
- 📁 **Folder Monitoring**: Auto-analyze images from watched folders
- 🔄 **Retry Failed Images**: One-click retry for failed batch items
- 🗺️ **Defect Heatmaps**: Visual representation of defect locations
- 📧 **Email Notifications**: Get alerts for critical defects or batch completion
- 📊 **Export Reports**: Download analytics as PDF/Excel
- 🔌 **API Webhooks**: Real-time notifications to external systems

---

## Questions or Issues?

Check the [main README](./README.md) for general information or open an issue on GitHub.
