import React, { useMemo } from 'react';
import {
  ArrowUpDown,
  Building2,
  Clock,
  GraduationCap,
  MapPin,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  GovtJobNotification,
  GovtJobNotificationsResponse,
  JobLifecycleStage,
  JobUpdateType,
} from '../types';
import { DropdownOption, SelectDropdown } from './DropdownMenu';

export type DeadlineFilter = 'all' | 'closing_7d' | 'closing_30d' | 'archive';
export type JobSortOrder = 'release_desc' | 'release_asc' | 'deadline_asc';

export interface JobsFilterValues {
  searchQuery: string;
  department: string;
  qualification: string;
  state: string;
  deadline: DeadlineFilter;
  sortOrder: JobSortOrder;
}

export const DEFAULT_JOBS_FILTER_VALUES: JobsFilterValues = {
  searchQuery: '',
  department: 'all',
  qualification: 'all',
  state: 'all',
  deadline: 'all',
  sortOrder: 'release_desc',
};

export interface ApplyGovtJobsFilterOptions {
  lifecycleTab?: 'all' | JobLifecycleStage;
  updateTypeFilter?: 'all' | JobUpdateType;
}

const STANDARD_QUALIFICATION_LEVELS = [
  '10th',
  '12th',
  'Graduate',
  'Post Graduate',
  'B.Ed',
  'D.El.Ed',
  'Diploma',
  'B.Tech',
];

function matchesQualification(jobQualification: string, selectedQualification: string): boolean {
  if (selectedQualification === 'all') return true;
  const hay = (jobQualification || '').toLowerCase();
  const needle = selectedQualification.toLowerCase().trim();
  if (!needle) return true;
  if (needle === 'post graduate') {
    return (
      hay.includes('post graduate') ||
      hay.includes('pg') ||
      hay.includes('master') ||
      hay.includes('m.sc') ||
      hay.includes('m.a') ||
      hay.includes('m.ed')
    );
  }
  return hay.includes(needle);
}

function matchesDepartment(jobDepartment: string, selectedDepartment: string): boolean {
  if (selectedDepartment === 'all') return true;
  return (jobDepartment || '').toLowerCase().includes(selectedDepartment.toLowerCase());
}

function matchesState(jobLocation: string, selectedState: string): boolean {
  if (selectedState === 'all') return true;
  const loc = (jobLocation || 'All India').trim().toLowerCase();
  const target = selectedState.trim().toLowerCase();
  return loc === target || loc.includes(target);
}

/**
 * Filters and sorts `govt_job_notifications` records using department,
 * qualification level, state (`job_location`), deadline window, search query,
 * lifecycle stage, and update type.
 */
export function applyGovtJobsFilters(
  notifications: GovtJobNotification[],
  filters: JobsFilterValues,
  options?: ApplyGovtJobsFilterOptions
): GovtJobNotification[] {
  const lifecycleTab = options?.lifecycleTab ?? 'all';
  const updateTypeFilter = options?.updateTypeFilter ?? 'all';
  const q = filters.searchQuery.trim().toLowerCase();

  const filtered = notifications.filter((job) => {
    if (lifecycleTab !== 'all' && job.lifecycle !== lifecycleTab) return false;

    const uType = job.update_type || 'application';
    if (updateTypeFilter !== 'all') {
      if (updateTypeFilter === 'result' && uType !== 'result' && job.category !== 'Result') {
        return false;
      } else if (
        updateTypeFilter === 'admit_card' &&
        uType !== 'admit_card' &&
        job.category !== 'Admit Card'
      ) {
        return false;
      } else if (
        updateTypeFilter !== 'result' &&
        updateTypeFilter !== 'admit_card' &&
        uType !== updateTypeFilter
      ) {
        return false;
      }
    }

    if (!matchesDepartment(job.department, filters.department)) {
      return false;
    }

    if (!matchesQualification(job.qualification, filters.qualification)) {
      return false;
    }

    if (!matchesState(job.job_location, filters.state)) {
      return false;
    }

    if (filters.deadline === 'closing_7d' && !job.is_closing_soon_badge) return false;
    if (filters.deadline === 'closing_30d') {
      const left = job.days_until_last_date ?? 999;
      if (left < 0 || left > 30) return false;
    }
    if (filters.deadline === 'archive' && job.lifecycle !== 'archive') return false;

    if (!q) return true;
    const hay = `${job.job_title} ${job.title_hi || ''} ${job.department} ${job.organization} ${job.qualification} ${job.job_location} ${job.source_website} ${job.total_posts}`.toLowerCase();
    return hay.includes(q);
  });

  return [...filtered].sort((a, b) => {
    if (filters.sortOrder === 'deadline_asc') {
      const archA = a.lifecycle === 'archive' ? 1 : 0;
      const archB = b.lifecycle === 'archive' ? 1 : 0;
      if (archA !== archB) return archA - archB;
      if (a.last_date !== b.last_date) return a.last_date.localeCompare(b.last_date);
    }
    if (a.notification_date !== b.notification_date) {
      return filters.sortOrder === 'release_asc'
        ? a.notification_date.localeCompare(b.notification_date)
        : b.notification_date.localeCompare(a.notification_date);
    }
    return 0;
  });
}

export interface JobsFilterProps {
  /** Full list of govt_job_notifications used to compute live department, qualification, and state counts */
  notifications: GovtJobNotification[];
  /** Optional server-provided filter facets from GET /api/jobs/notifications */
  serverFilterFacets?: GovtJobNotificationsResponse['filters'];
  /** Current controlled filter values */
  values: JobsFilterValues;
  /** Controlled update handler */
  onChange: (nextValues: JobsFilterValues) => void;
  /** Optional total filtered count (after parent lifecycle/type filtering) */
  filteredCount: number;
  /** Number of currently visible cards */
  visibleCount: number;
  /** Optional extra flag if parent also has external filters (e.g. lifecycle tab or update type) active */
  hasExternalActiveFilters?: boolean;
  /** Resets both JobsFilter values and any parent lifecycle/type tabs */
  onResetAll?: () => void;
}

export const JobsFilter: React.FC<JobsFilterProps> = ({
  notifications,
  serverFilterFacets,
  values,
  onChange,
  filteredCount,
  visibleCount,
  hasExternalActiveFilters = false,
  onResetAll,
}) => {
  const { language, t } = useLanguage();

  const updateField = <K extends keyof JobsFilterValues>(key: K, value: JobsFilterValues[K]) => {
    onChange({
      ...values,
      [key]: value,
    });
  };

  // Derive Department options from govt_job_notifications.department + server facets
  const departmentOptions: DropdownOption<string>[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const dept of serverFilterFacets?.departments || []) {
      const clean = dept.trim();
      if (clean && !counts.has(clean)) counts.set(clean, 0);
    }
    for (const job of notifications) {
      const clean = (job.department || '').trim();
      if (!clean) continue;
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }

    const sorted = Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    return [
      {
        value: 'all',
        label: language === 'hi' ? 'सभी विभाग (All Dept)' : 'All Departments',
        badge: notifications.length,
      },
      ...sorted.map(([dept, count]) => ({
        value: dept,
        label: dept,
        badge: count,
      })),
    ];
  }, [notifications, serverFilterFacets?.departments, language]);

  // Derive Qualification options from standard tiers + govt_job_notifications.qualification
  const qualificationOptions: DropdownOption<string>[] = useMemo(() => {
    const tierSet = new Set<string>(STANDARD_QUALIFICATION_LEVELS);
    for (const q of serverFilterFacets?.qualifications || []) {
      const clean = q.trim();
      if (clean) tierSet.add(clean);
    }

    const tiers = Array.from(tierSet);
    return [
      {
        value: 'all',
        label: language === 'hi' ? 'सभी योग्यताएं (All)' : 'All Qualifications',
        badge: notifications.length,
      },
      ...tiers.map((tier) => {
        const matchCount = notifications.filter((job) =>
          matchesQualification(job.qualification, tier)
        ).length;
        return {
          value: tier,
          label: tier,
          badge: matchCount,
        };
      }),
    ];
  }, [notifications, serverFilterFacets?.qualifications, language]);

  // Derive State / Location options from govt_job_notifications.job_location
  const stateOptions: DropdownOption<string>[] = useMemo(() => {
    const counts = new Map<string, number>();
    for (const st of serverFilterFacets?.states || []) {
      const clean = st.trim();
      if (clean && !counts.has(clean)) counts.set(clean, 0);
    }
    for (const job of notifications) {
      const clean = (job.job_location || 'All India').trim();
      counts.set(clean, (counts.get(clean) || 0) + 1);
    }

    const sortedStates = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => {
        if (a.name.startsWith('All India') && !b.name.startsWith('All India')) return -1;
        if (!a.name.startsWith('All India') && b.name.startsWith('All India')) return 1;
        return a.name.localeCompare(b.name);
      });

    return [
      {
        value: 'all',
        label: t('jobAllStates'),
        badge: notifications.length,
      },
      ...sortedStates.map((st) => ({
        value: st.name,
        label: st.name,
        badge: st.count,
      })),
    ];
  }, [notifications, serverFilterFacets?.states, t]);

  const hasLocalFilters =
    values.department !== 'all' ||
    values.qualification !== 'all' ||
    values.state !== 'all' ||
    values.deadline !== 'all' ||
    values.searchQuery.trim() !== '';

  const showResetButton = hasLocalFilters || hasExternalActiveFilters;

  const handleReset = () => {
    if (onResetAll) {
      onResetAll();
    } else {
      onChange({ ...DEFAULT_JOBS_FILTER_VALUES });
    }
  };

  return (
    <div
      role="region"
      aria-label={language === 'hi' ? 'सरकारी नौकरी फ़िल्टर' : 'Job notifications filters'}
      className="bg-tm-bg border border-tm-border rounded-xl p-4 space-y-3.5"
    >
      {/* Top Row: Filter Heading + Quick Search */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3">
        <div className="flex items-center gap-2 text-xs font-bold text-tm-text shrink-0">
          <SlidersHorizontal className="w-3.5 h-3.5 text-tm-accent" />
          <span>{language === 'hi' ? 'नौकरी फ़िल्टर करें' : 'Filter Notifications'}</span>
        </div>

        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-tm-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={values.searchQuery}
            onChange={(e) => updateField('searchQuery', e.target.value)}
            placeholder={
              language === 'hi'
                ? 'विभाग, योग्यता, राज्य, Railway, SSC, UPSC, BPSC, CTET खोजें...'
                : 'Search job title, department, qualification, Railway, SSC, UPSC, CTET...'
            }
            aria-label={language === 'hi' ? 'सरकारी नौकरी खोजें' : 'Search government jobs'}
            className="w-full min-h-[40px] pl-9 pr-3 py-1.5 rounded-xl bg-tm-surface border border-tm-border text-xs sm:text-sm text-tm-text placeholder:text-tm-text-muted focus:outline-none focus:border-tm-accent"
          />
        </div>
      </div>

      {/* Primary Facets Grid: Department, Qualification Level, State + Deadline & Sort */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        <SelectDropdown
          label={language === 'hi' ? 'विभाग (Department)' : 'Department'}
          labelIcon={<Building2 className="w-3 h-3 text-tm-accent" />}
          value={values.department}
          options={departmentOptions}
          searchable
          searchPlaceholder={language === 'hi' ? 'विभाग खोजें...' : 'Search department...'}
          compact
          onChange={(val) => updateField('department', val)}
        />

        <SelectDropdown
          label={language === 'hi' ? 'योग्यता (Qualification)' : 'Qualification Level'}
          labelIcon={<GraduationCap className="w-3 h-3 text-tm-accent" />}
          value={values.qualification}
          options={qualificationOptions}
          searchable
          searchPlaceholder={language === 'hi' ? 'योग्यता खोजें...' : 'Search qualification...'}
          compact
          onChange={(val) => updateField('qualification', val)}
        />

        <SelectDropdown
          label={language === 'hi' ? 'राज्य / स्थान (State)' : 'State / Location'}
          labelIcon={<MapPin className="w-3 h-3 text-tm-accent" />}
          value={values.state}
          options={stateOptions}
          searchable
          searchPlaceholder={language === 'hi' ? 'राज्य का नाम खोजें...' : 'Search state...'}
          compact
          onChange={(val) => updateField('state', val)}
        />

        <SelectDropdown
          label={language === 'hi' ? 'अंतिम तिथि (Last Date)' : 'Last Date Filter'}
          labelIcon={<Clock className="w-3 h-3 text-tm-accent" />}
          value={values.deadline}
          compact
          options={[
            { value: 'all', label: language === 'hi' ? 'सभी अंतिम तिथियां' : 'All Last Dates' },
            {
              value: 'closing_7d',
              label: language === 'hi' ? '7 दिनों में समाप्त (<7d)' : 'Closing Soon (<7 days)',
              dotClass: 'bg-amber-500',
            },
            {
              value: 'closing_30d',
              label: language === 'hi' ? '30 दिनों के भीतर' : 'Within 30 Days',
              dotClass: 'bg-emerald-500',
            },
            {
              value: 'archive',
              label: language === 'hi' ? 'अंतिम तिथि समाप्त (Archive)' : 'Expired / Archive',
              dotClass: 'bg-slate-400',
            },
          ]}
          onChange={(val) => updateField('deadline', val as DeadlineFilter)}
        />

        <SelectDropdown
          label={language === 'hi' ? 'क्रमबद्ध (Sort)' : 'Sort By'}
          labelIcon={<ArrowUpDown className="w-3 h-3 text-tm-accent" />}
          value={values.sortOrder}
          compact
          align="right"
          options={[
            {
              value: 'release_desc',
              label: language === 'hi' ? 'नवीनतम अधिसूचना पहले' : 'Notification Date (Latest)',
            },
            {
              value: 'deadline_asc',
              label: language === 'hi' ? 'अंतिम तिथि (शीघ्र समाप्त)' : 'Last Date (Closing Soonest)',
            },
            {
              value: 'release_asc',
              label: language === 'hi' ? 'पुरानी अधिसूचना पहले' : 'Notification Date (Oldest)',
            },
          ]}
          onChange={(val) => updateField('sortOrder', val as JobSortOrder)}
        />
      </div>

      {/* Active Filter Controls & Count Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-tm-border/60 text-xs text-tm-text-muted tabular-nums">
        <div className="flex flex-wrap items-center gap-2">
          <span>
            {language === 'hi'
              ? `दिखाए जा रहे हैं: ${visibleCount} / ${filteredCount} भर्ती अपडेट (कुल ${notifications.length})`
              : `Showing ${visibleCount} of ${filteredCount} matching updates (${notifications.length} total)`}
          </span>

          {values.department !== 'all' && (
            <button
              type="button"
              onClick={() => updateField('department', 'all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border hover:border-tm-accent text-[11px] font-semibold text-tm-text transition-colors whitespace-nowrap"
            >
              <span>
                {language === 'hi' ? 'विभाग' : 'Dept'}: {values.department}
              </span>
              <X className="w-3 h-3 text-tm-text-muted" />
            </button>
          )}

          {values.qualification !== 'all' && (
            <button
              type="button"
              onClick={() => updateField('qualification', 'all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border hover:border-tm-accent text-[11px] font-semibold text-tm-text transition-colors whitespace-nowrap"
            >
              <span>
                {language === 'hi' ? 'योग्यता' : 'Qual'}: {values.qualification}
              </span>
              <X className="w-3 h-3 text-tm-text-muted" />
            </button>
          )}

          {values.state !== 'all' && (
            <button
              type="button"
              onClick={() => updateField('state', 'all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border hover:border-tm-accent text-[11px] font-semibold text-tm-text transition-colors whitespace-nowrap"
            >
              <span>
                {language === 'hi' ? 'राज्य' : 'State'}: {values.state}
              </span>
              <X className="w-3 h-3 text-tm-text-muted" />
            </button>
          )}

          {values.deadline !== 'all' && (
            <button
              type="button"
              onClick={() => updateField('deadline', 'all')}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-tm-surface border border-tm-border hover:border-tm-accent text-[11px] font-semibold text-tm-text transition-colors whitespace-nowrap"
            >
              <span>
                {language === 'hi' ? 'अंतिम तिथि' : 'Deadline'}: {values.deadline}
              </span>
              <X className="w-3 h-3 text-tm-text-muted" />
            </button>
          )}
        </div>

        {showResetButton && (
          <button
            type="button"
            onClick={handleReset}
            className="text-tm-accent hover:underline font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{language === 'hi' ? 'सभी फ़िल्टर रीसेट करें' : 'Reset All Filters'}</span>
          </button>
        )}
      </div>
    </div>
  );
};
