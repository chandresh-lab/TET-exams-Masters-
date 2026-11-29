-- ============================================================================
-- Government Job Notifications, Auto-Fetch Logs & User Job Alerts Schema
-- Compatible with PostgreSQL 14+ (and standard ANSI SQL)
-- ============================================================================

CREATE TABLE IF NOT EXISTS govt_job_notifications (
  id VARCHAR(128) PRIMARY KEY,
  job_title VARCHAR(500) NOT NULL,
  title_hi VARCHAR(500),
  department VARCHAR(160) NOT NULL,
  organization VARCHAR(255) NOT NULL,
  notification_date DATE NOT NULL,
  start_date DATE NOT NULL,
  last_date DATE NOT NULL,
  total_posts VARCHAR(120) NOT NULL DEFAULT 'See Notification',
  qualification VARCHAR(255) NOT NULL,
  age_limit VARCHAR(160) DEFAULT 'As per Govt Norms',
  application_fee VARCHAR(255) DEFAULT 'See Official Notice',
  job_location VARCHAR(160) NOT NULL DEFAULT 'All India',
  notification_pdf_url TEXT NOT NULL,
  apply_link TEXT NOT NULL,
  source_website VARCHAR(180) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (
    category IN (
      'New Notification',
      'Upcoming',
      'Last Date Near',
      'Admit Card',
      'Result'
    )
  ),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_approved BOOLEAN NOT NULL DEFAULT TRUE,
  is_manual BOOLEAN NOT NULL DEFAULT FALSE,
  dedupe_key VARCHAR(64) NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Composite deduplication safety check on notification_pdf_url + job_title
CREATE UNIQUE INDEX IF NOT EXISTS uq_govt_job_title_pdf
  ON govt_job_notifications (LOWER(job_title), LOWER(notification_pdf_url));

-- Fast filtering for Upcoming Opening / Active / Archive tabs & filters
CREATE INDEX IF NOT EXISTS idx_govt_jobs_lifecycle
  ON govt_job_notifications (is_active, is_approved, start_date, last_date, notification_date DESC);

CREATE INDEX IF NOT EXISTS idx_govt_jobs_facets
  ON govt_job_notifications (department, qualification, job_location, category);

-- Auto-fetch cron & manual trigger execution logs
CREATE TABLE IF NOT EXISTS job_fetch_logs (
  id VARCHAR(128) PRIMARY KEY,
  source VARCHAR(180) NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  new_items_count INTEGER NOT NULL DEFAULT 0,
  duplicates_skipped INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(24) NOT NULL CHECK (status IN ('success', 'partial', 'failed')),
  trigger_type VARCHAR(24) NOT NULL DEFAULT 'cron',
  duration_ms INTEGER,
  message TEXT
);

CREATE INDEX IF NOT EXISTS idx_job_fetch_logs_time
  ON job_fetch_logs (fetched_at DESC);

-- User job alert subscription preferences (Push + Email matching)
CREATE TABLE IF NOT EXISTS user_job_alerts (
  user_id VARCHAR(128) PRIMARY KEY,
  email VARCHAR(255),
  qualification VARCHAR(160) NOT NULL DEFAULT 'All',
  department VARCHAR(160) NOT NULL DEFAULT 'All',
  state VARCHAR(160) NOT NULL DEFAULT 'All',
  push_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  email_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Admin settings singleton row (approve before publish & cron state)
CREATE TABLE IF NOT EXISTS govt_job_portal_settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  approve_before_publish BOOLEAN NOT NULL DEFAULT FALSE,
  cron_interval_hours INTEGER NOT NULL DEFAULT 6,
  last_cron_run_at TIMESTAMPTZ,
  next_cron_run_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
