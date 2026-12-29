export interface Task {
  id: string;
  title: string;
  description?: string;
  completed: boolean;
  subtasks?: Subtask[];
  // dependency: this task will be enabled only after dependsOn.taskId completes
  dependsOn?: {
    taskId: string;
    // delay in seconds after the dependency completes before this task becomes available
    delaySeconds?: number;
  };
  // ISO timestamp when this task becomes available (enabled)
  availableAt?: string;
  // Optional reminder timestamp (ISO) to notify the user
  reminderAt?: string;
  // mark task as backlog (long-term, not part of daily bucket rollover)
  backlog?: boolean;
  date?: string; // ISO date (yyyy-mm-dd)
  createdAt: string;
  // If this task was copied from a bucket/global task, this stores the original task id
  originId?: string;
  // Dates for which this global/bucket task should NOT be auto-copied into daily lists
  excludedDates?: string[];
  // New features
  category?: string;
  priority?: "high" | "medium" | "low" | "";
  tags?: string[];
  recurring?: RecurringPattern;
  estimatedDuration?: number; // in minutes
  actualDuration?: number; // in minutes
  pomodoroCount?: number; // number of pomodoros completed
  notes?: string; // rich text notes
  attachments?: Attachment[];
  isTemplate?: boolean;
  templateName?: string;
  // Eisenhower Matrix classification
  urgent?: boolean;
  important?: boolean;
  // Drag-and-drop order
  order?: number;
  // allow moving undone tasks from previous dates
  allowMoveUndone?: boolean;
  // if task was moved from another date, record the target date
  movedToDate?: string;
  // if task was moved to backlog
  movedToBacklog?: boolean;
  // optional completion time (e.g., "02:15 PM")
  completedTime?: string;
  completedAt?: string;
  updatedAt?: string;
  // optional reason for marking a task undone/cancelled
  undoneReason?: string;
}
export interface RecurringPattern {
  frequency: "daily" | "weekly" | "monthly" | "custom";
  interval?: number; // e.g., every 2 days, every 3 weeks
  daysOfWeek?: number[]; // 0-6 for Sunday-Saturday
  dayOfMonth?: number; // 1-31
  endDate?: string; // ISO date when recurrence stops
  lastCreated?: string; // ISO date of last auto-created instance
}
export interface Attachment {
  id: string;
  name: string;
  url: string;
  type: string;
  size: number;
  createdAt: string;
}

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  createdAt: string;
}

export interface TasksState {
  items: Task[];
  dailyIntentions: DailyIntention[];
  deletedDailyIntentionIds: string[];
  dayActivities: DayActivity[];
  deletedDayActivityIds: string[];
  leisureActivities: LeisureActivity[];
  deletedLeisureActivityIds: string[];
  resolutions: Resolution[];
  deletedResolutionIds: string[];
  deletedCategoryIds: string[];
  deletedTemplateIds: string[];
  taskCompletionEvents: TaskCompletionEvent[];
  categories: Category[];
  templates: Task[];
  analytics: Analytics;
  settings: AppSettings;
}
export interface DailyIntention {
  id: string;
  title: string;
  checkedDates: string[];
  createdAt?: string;
  updatedAt?: string;
}
export type DayActivityIcon =
  | "sleep"
  | "work"
  | "exercise"
  | "reading"
  | "meal"
  | "mindfulness"
  | "other";
export interface DayActivity {
  id: string;
  date: string;
  title: string;
  startMinute: number;
  endMinute: number;
  icon: DayActivityIcon;
  createdAt: string;
  updatedAt: string;
}
export interface LeisureActivity {
  id: string;
  title: string;
  description: string;
  icon: DayActivityIcon;
  createdAt: string;
  updatedAt: string;
}
export interface Resolution {
  id: string;
  title: string;
  checkedDates: string[];
  createdAt: string;
  updatedAt: string;
}
export interface TaskCompletionEvent {
  id: string;
  taskId: string;
  title: string;
  completedAt: string;
  createdAt: string;
  updatedAt?: string;
  deletedAt?: string;
  startMinute?: number;
  endMinute?: number;
}
export interface Category {
  id: string;
  name: string;
  color: string;
  icon?: string;
  createdAt?: string;
  updatedAt?: string;
}
export interface Analytics {
  completionHistory: CompletionRecord[];
  streaks: StreakData;
  timeTracking: TimeTrackingData;
}
export interface CompletionRecord {
  date: string; // ISO date
  completed: number;
  total: number;
  categories: Record<string, number>;
  // number of tasks marked undone/cancelled for this date
  undone?: number;
}
export interface StreakData {
  current: number;
  longest: number;
  lastCompletionDate?: string;
}
export interface TimeTrackingData {
  totalMinutes: number;
  byCategory: Record<string, number>;
  byDate: Record<string, number>;
}
export interface AppSettings {
  theme: "light" | "dark" | "auto";
  accentColor?: string;
  soundEnabled: boolean;
  confettiEnabled: boolean;
  emailNotifications: boolean;
  weeklyDigest: boolean;
  updatedAt?: string;
}

export interface ProductivitySettings {
  dailyGoal?: number; // number of tasks considered goal
  thresholds: {
    red: number;
    orange: number;
    yellow: number;
    green: number;
  };
  updatedAt?: string;
}
