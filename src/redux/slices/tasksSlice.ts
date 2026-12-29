import { createSlice, PayloadAction, nanoid } from "@reduxjs/toolkit";
import type {
  Task,
  TasksState,
  Subtask,
  Category,
  Attachment,
  RecurringPattern,
  Analytics,
  DailyIntention,
  DayActivity,
  DayActivityIcon,
  LeisureActivity,
  Resolution,
  TaskCompletionEvent,
} from "../../types";
import { getLocalDateKey, getPreviousDateKey } from "../../utils/streaks";

const initialState: TasksState = {
  items: [],
  dailyIntentions: [],
  deletedDailyIntentionIds: [],
  dayActivities: [],
  deletedDayActivityIds: [],
  leisureActivities: [],
  deletedLeisureActivityIds: [],
  resolutions: [],
  deletedResolutionIds: [],
  deletedCategoryIds: [],
  deletedTemplateIds: [],
  taskCompletionEvents: [],
  categories: [
    { id: "1", name: "Work", color: "#3b82f6" },
    { id: "2", name: "Personal", color: "#10b981" },
    { id: "3", name: "Health", color: "#ef4444" },
    { id: "4", name: "Learning", color: "#8b5cf6" },
  ],
  templates: [],
  analytics: {
    completionHistory: [],
    streaks: { current: 0, longest: 0 },
    timeTracking: {
      totalMinutes: 0,
      byCategory: {},
      byDate: {},
    },
  },
  settings: {
    theme: "dark",
    soundEnabled: true,
    confettiEnabled: true,
    emailNotifications: false,
    weeklyDigest: false,
  },
};

function refreshStreaks(analytics: Analytics) {
  const completedDates = Array.from(
    new Set(
      analytics.completionHistory
        .filter((record) => record.completed > 0)
        .map((record) => record.date),
    ),
  ).sort();

  let longest = Math.max(analytics.streaks.longest, 0);
  let currentRun = 0;
  let lastDate: string | undefined;

  for (const date of completedDates) {
    currentRun =
      lastDate && getPreviousDateKey(date) === lastDate ? currentRun + 1 : 1;
    longest = Math.max(longest, currentRun);
    lastDate = date;
  }

  const today = getLocalDateKey();
  const yesterday = getPreviousDateKey(today);
  analytics.streaks.current =
    lastDate === today || lastDate === yesterday ? currentRun : 0;
  analytics.streaks.longest = longest;
  analytics.streaks.lastCompletionDate = lastDate;
}

const tasksSlice = createSlice({
  name: "tasks",
  initialState,
  reducers: {
    // Replace all tasks (used when loading from Firestore)
    // Coerce incoming payload into an array to guard against remote data
    // being an object keyed by id (older formats or accidental writes).
    setAll(state, action: PayloadAction<any>) {
      const payload = action.payload;
      if (!payload) {
        state.items = [];
        state.dailyIntentions = [];
        state.deletedDailyIntentionIds = [];
        state.dayActivities = [];
        state.deletedDayActivityIds = [];
        state.leisureActivities = [];
        state.deletedLeisureActivityIds = [];
        state.resolutions = [];
        state.deletedResolutionIds = [];
        state.deletedCategoryIds = [];
        state.deletedTemplateIds = [];
        state.taskCompletionEvents = [];
        return;
      }
      if (Array.isArray(payload)) {
        state.items = payload;
        // normalize missing category to Personal
        const personalId = state.categories.find((c) => c.name.toLowerCase() === "personal")?.id || state.categories[1]?.id;
        state.items = state.items.map((t: Task) => ({ ...(t as any), category: (t as any).category ?? personalId }));
        return;
      }
      if (Array.isArray(payload.items)) {
        state.items = payload.items;
        if (Array.isArray(payload.dailyIntentions))
          state.dailyIntentions = payload.dailyIntentions;
        if (Array.isArray(payload.deletedDailyIntentionIds))
          state.deletedDailyIntentionIds = payload.deletedDailyIntentionIds;
        if (Array.isArray(payload.dayActivities))
          state.dayActivities = payload.dayActivities;
        if (Array.isArray(payload.deletedDayActivityIds))
          state.deletedDayActivityIds = payload.deletedDayActivityIds;
        if (Array.isArray(payload.leisureActivities))
          state.leisureActivities = payload.leisureActivities;
        if (Array.isArray(payload.deletedLeisureActivityIds))
          state.deletedLeisureActivityIds = payload.deletedLeisureActivityIds;
        if (Array.isArray(payload.resolutions))
          state.resolutions = payload.resolutions;
        if (Array.isArray(payload.deletedResolutionIds))
          state.deletedResolutionIds = payload.deletedResolutionIds;
        if (Array.isArray(payload.deletedCategoryIds))
          state.deletedCategoryIds = payload.deletedCategoryIds;
        if (Array.isArray(payload.deletedTemplateIds))
          state.deletedTemplateIds = payload.deletedTemplateIds;
        if (Array.isArray(payload.taskCompletionEvents))
          state.taskCompletionEvents = payload.taskCompletionEvents;
        if (payload.categories) state.categories = payload.categories;
        if (payload.templates) state.templates = payload.templates;
        if (payload.analytics) state.analytics = payload.analytics;
        if (payload.settings) state.settings = payload.settings;
        // normalize missing category to Personal (use updated categories if provided)
        const personalId = state.categories.find((c) => c.name.toLowerCase() === "personal")?.id || state.categories[1]?.id;
        state.items = state.items.map((t: Task) => ({ ...(t as any), category: (t as any).category ?? personalId }));
        return;
      }
      // fallback: treat as object map and use values
      try {
        state.items = Object.values(payload) as Task[];
        const personalId = state.categories.find((c) => c.name.toLowerCase() === "personal")?.id || state.categories[1]?.id;
        state.items = state.items.map((t: Task) => ({ ...(t as any), category: (t as any).category ?? personalId }));
      } catch (e) {
        state.items = [];
      }
    },
    addDailyIntention: {
      reducer(state, action: PayloadAction<DailyIntention>) {
        state.deletedDailyIntentionIds = state.deletedDailyIntentionIds.filter(
          (id) => id !== action.payload.id,
        );
        state.dailyIntentions.push(action.payload);
      },
      prepare(title: string) {
        return {
          payload: {
            id: nanoid(),
            title: title.trim(),
            checkedDates: [],
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          } satisfies DailyIntention,
        };
      },
    },
    editDailyIntention(
      state,
      action: PayloadAction<{ id: string; title: string }>,
    ) {
      const intention = state.dailyIntentions.find(
        (item) => item.id === action.payload.id,
      );
      if (intention) {
        intention.title = action.payload.title.trim();
        intention.updatedAt = new Date().toISOString();
      }
    },
    deleteDailyIntention(state, action: PayloadAction<string>) {
      state.dailyIntentions = state.dailyIntentions.filter(
        (item) => item.id !== action.payload,
      );
      if (!state.deletedDailyIntentionIds.includes(action.payload))
        state.deletedDailyIntentionIds.push(action.payload);
    },
    toggleDailyIntention(
      state,
      action: PayloadAction<{ id: string; date: string }>,
    ) {
      const intention = state.dailyIntentions.find(
        (item) => item.id === action.payload.id,
      );
      if (!intention) return;
      if (!intention.checkedDates) intention.checkedDates = [];
      intention.checkedDates = intention.checkedDates.includes(action.payload.date)
        ? intention.checkedDates.filter((date) => date !== action.payload.date)
        : [...intention.checkedDates, action.payload.date];
      intention.updatedAt = new Date().toISOString();
    },
    addDayActivity: {
      reducer(state, action: PayloadAction<DayActivity>) {
        state.deletedDayActivityIds = state.deletedDayActivityIds.filter(
          (id) => id !== action.payload.id,
        );
        state.dayActivities.push(action.payload);
      },
      prepare(activity: {
        date: string;
        title: string;
        startMinute: number;
        endMinute: number;
        icon: DayActivityIcon;
      }) {
        const now = new Date().toISOString();
        return {
          payload: {
            ...activity,
            id: nanoid(),
            createdAt: now,
            updatedAt: now,
          } satisfies DayActivity,
        };
      },
    },
    editDayActivity(
      state,
      action: PayloadAction<{ id: string; changes: Partial<DayActivity> }>,
    ) {
      const activity = state.dayActivities.find(
        (item) => item.id === action.payload.id,
      );
      if (activity) {
        Object.assign(activity, action.payload.changes, {
          updatedAt: new Date().toISOString(),
        });
      }
    },
    deleteDayActivity(state, action: PayloadAction<string>) {
      state.dayActivities = state.dayActivities.filter(
        (item) => item.id !== action.payload,
      );
      if (!state.deletedDayActivityIds.includes(action.payload))
        state.deletedDayActivityIds.push(action.payload);
    },
    addLeisureActivity: {
      reducer(state, action: PayloadAction<LeisureActivity>) {
        state.deletedLeisureActivityIds =
          state.deletedLeisureActivityIds.filter(
            (id) => id !== action.payload.id,
          );
        state.leisureActivities.push(action.payload);
      },
      prepare(activity: {
        title: string;
        description: string;
        icon: DayActivityIcon;
      }) {
        const now = new Date().toISOString();
        return {
          payload: {
            ...activity,
            id: nanoid(),
            createdAt: now,
            updatedAt: now,
          } satisfies LeisureActivity,
        };
      },
    },
    editLeisureActivity(
      state,
      action: PayloadAction<{
        id: string;
        changes: Pick<LeisureActivity, "title" | "description" | "icon">;
      }>,
    ) {
      const activity = state.leisureActivities.find(
        (item) => item.id === action.payload.id,
      );
      if (activity) {
        Object.assign(activity, action.payload.changes, {
          updatedAt: new Date().toISOString(),
        });
      }
    },
    deleteLeisureActivity(state, action: PayloadAction<string>) {
      state.leisureActivities = state.leisureActivities.filter(
        (item) => item.id !== action.payload,
      );
      if (!state.deletedLeisureActivityIds.includes(action.payload))
        state.deletedLeisureActivityIds.push(action.payload);
    },
    addResolution: {
      reducer(state, action: PayloadAction<Resolution>) {
        state.deletedResolutionIds = state.deletedResolutionIds.filter(
          (id) => id !== action.payload.id,
        );
        state.resolutions.push(action.payload);
      },
      prepare(title: string) {
        const now = new Date().toISOString();
        return {
          payload: {
            id: nanoid(),
            title: title.trim(),
            checkedDates: [],
            createdAt: now,
            updatedAt: now,
          } satisfies Resolution,
        };
      },
    },
    editResolution(
      state,
      action: PayloadAction<{ id: string; title: string }>,
    ) {
      const resolution = state.resolutions.find(
        (item) => item.id === action.payload.id,
      );
      if (resolution) {
        resolution.title = action.payload.title.trim();
        resolution.updatedAt = new Date().toISOString();
      }
    },
    toggleResolution(
      state,
      action: PayloadAction<{ id: string; date: string }>,
    ) {
      const resolution = state.resolutions.find(
        (item) => item.id === action.payload.id,
      );
      if (!resolution) return;
      resolution.checkedDates = resolution.checkedDates.includes(action.payload.date)
        ? resolution.checkedDates.filter((date) => date !== action.payload.date)
        : [...resolution.checkedDates, action.payload.date];
      resolution.updatedAt = new Date().toISOString();
    },
    deleteResolution(state, action: PayloadAction<string>) {
      state.resolutions = state.resolutions.filter(
        (item) => item.id !== action.payload,
      );
      if (!state.deletedResolutionIds.includes(action.payload))
        state.deletedResolutionIds.push(action.payload);
    },
    setTaskUpdatedAt(
      state,
      action: PayloadAction<{ ids: string[]; updatedAt: string }>,
    ) {
      const changedIds = new Set(action.payload.ids);
      for (const task of state.items) {
        if (changedIds.has(task.id)) task.updatedAt = action.payload.updatedAt;
      }
    },
    hideTaskCompletionEvent(
      state,
      action: PayloadAction<TaskCompletionEvent>,
    ) {
      const existing = state.taskCompletionEvents.find(
        (event) => event.id === action.payload.id,
      );
      const previousTimestamp = Date.parse(
        existing?.updatedAt ||
          existing?.createdAt ||
          action.payload.createdAt,
      );
      const updatedAt = new Date(
        Math.max(
          Date.now(),
          Number.isFinite(previousTimestamp) ? previousTimestamp + 1 : Date.now(),
        ),
      ).toISOString();
      if (existing) {
        existing.deletedAt = updatedAt;
        existing.updatedAt = updatedAt;
      } else {
        state.taskCompletionEvents.push({
          ...action.payload,
          deletedAt: updatedAt,
          updatedAt,
        });
      }
    },
    updateTaskCompletionEventTime(
      state,
      action: PayloadAction<
        TaskCompletionEvent & {
          startMinute: number;
          endMinute: number;
        }
      >,
    ) {
      const event = state.taskCompletionEvents.find(
        (item) => item.id === action.payload.id,
      );
      if (event?.deletedAt || action.payload.deletedAt) return;
      const previousTimestamp = Date.parse(
        event?.updatedAt || event?.createdAt || action.payload.createdAt,
      );
      const updatedAt = new Date(
        Math.max(
          Date.now(),
          Number.isFinite(previousTimestamp) ? previousTimestamp + 1 : Date.now(),
        ),
      ).toISOString();
      if (event) {
        event.startMinute = action.payload.startMinute;
        event.endMinute = action.payload.endMinute;
        event.updatedAt = updatedAt;
      } else {
        state.taskCompletionEvents.push({
          ...action.payload,
          updatedAt,
        });
      }
    },
    addTask: {
      reducer(state, action: PayloadAction<Task>) {
        state.items.push(action.payload);
      },
      prepare(payload: {
        title: string;
        description?: string;
        date?: string;
        backlog?: boolean;
        category?: string;
        priority?: "high" | "medium" | "low";
        tags?: string[];
        recurring?: RecurringPattern;
        estimatedDuration?: number;
        urgent?: boolean;
        important?: boolean;
        isTemplate?: boolean;
        templateName?: string;
      }) {
        return {
          payload: {
            id: nanoid(),
            title: payload.title,
            description: payload.description || "",
            completed: false,
            subtasks: [],
            dependsOn: undefined,
            availableAt: undefined,
            reminderAt: undefined,
            backlog: !!payload.backlog,
            date: payload.date,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            category:
              payload.category ??
              (initialState.categories.find((c) => c.name.toLowerCase() === "personal")?.id ||
                initialState.categories[1].id),
            priority: payload.priority || "medium",
            tags: payload.tags || [],
            recurring: payload.recurring,
            estimatedDuration: payload.estimatedDuration,
            actualDuration: 0,
            pomodoroCount: 0,
            notes: "",
            attachments: [],
            urgent: payload.urgent,
            important: payload.important,
            isTemplate: payload.isTemplate,
            templateName: payload.templateName,
            order: Date.now(),
          } as Task,
        };
      },
    },
    editTask(
      state,
      action: PayloadAction<{ id: string; changes: Partial<Task> }>,
    ) {
      const t = state.items.find((x) => x.id === action.payload.id);
      if (t) Object.assign(t, action.payload.changes);
    },
    deleteTask(state, action: PayloadAction<string>) {
      const id = action.payload;
      const toDelete = state.items.find((x) => x.id === id);
      // If this is a copied task from a bucket (has originId) mark that origin as excluded for this date
      if (toDelete && toDelete.originId && toDelete.date) {
        const origin = state.items.find((x) => x.id === toDelete.originId);
        if (origin) {
          if (!origin.excludedDates) origin.excludedDates = [];
          if (!origin.excludedDates.includes(toDelete.date))
            origin.excludedDates.push(toDelete.date);
        }
      }
      state.items = state.items.filter((x) => x.id !== id);
    },
    toggleComplete: {
      reducer(
        state,
        action: PayloadAction<{
          id: string;
          completedAt: string;
          eventId: string;
        }>,
      ) {
        const t = state.items.find((x) => x.id === action.payload.id);
        if (t) {
          const newVal = !t.completed;
          t.completed = newVal;
          t.updatedAt = action.payload.completedAt;
          t.completedAt = newVal ? action.payload.completedAt : undefined;
          if (newVal) {
            state.taskCompletionEvents.push({
              id: action.payload.eventId,
              taskId: t.id,
              title: t.title,
              completedAt: action.payload.completedAt,
              createdAt: action.payload.completedAt,
            });
          }
          // if subtasks exist, toggle them to match parent
          if (t.subtasks && t.subtasks.length > 0) {
            for (const s of t.subtasks) s.completed = newVal;
          }

          //Record analytics when completing
          if (newVal) {
            const today = getLocalDateKey();
            let record = state.analytics.completionHistory.find(
              (r) => r.date === today,
            );
            if (!record) {
              record = { date: today, completed: 0, total: 0, categories: {} };
              state.analytics.completionHistory.push(record);
            }
            record.completed += 1;

            if (t.category) {
              record.categories[t.category] =
                (record.categories[t.category] || 0) + 1;
            }

            refreshStreaks(state.analytics);
          }

          // update dependent tasks: tasks that depend on this task
          for (const dep of state.items.filter(
            (x) => x.dependsOn && x.dependsOn.taskId === t.id,
          )) {
            if (newVal) {
              // parent completed: set availableAt to now + delaySeconds
              const delay = dep.dependsOn?.delaySeconds || 0;
              const at = new Date(Date.now() + (delay || 0) * 1000).toISOString();
              dep.availableAt = at;
            } else {
              // parent became incomplete: clear availability and mark dependent incomplete
              dep.availableAt = undefined;
              dep.completed = false;
            }
          }
        }
      },
      prepare(id: string) {
        const completedAt = new Date().toISOString();
        return {
          payload: { id, completedAt, eventId: nanoid() },
        };
      },
    },
    assignDate(state, action: PayloadAction<{ id: string; date?: string }>) {
      const t = state.items.find((x) => x.id === action.payload.id);
      if (t) {
        t.date = action.payload.date;
        // if assigning a date, clear backlog flag
        if (action.payload.date) t.backlog = false;
      }
    },
    // Copy tasks from the bucket (tasks with no date) into a given date.
    // Avoid creating duplicate tasks for the same title+date.
    copyBucketToDate(
      state,
      action: PayloadAction<{ date: string; taskIds?: string[] }>,
    ) {
      const { date, taskIds } = action.payload;
      // bucket tasks are those without a date and not marked as backlog
      const bucket = state.items.filter(
        (t) =>
          !t.date &&
          !t.backlog &&
          (!taskIds || taskIds.includes(t.id)),
      );
      const importedTitles = new Set(
        state.items
          .filter((t) => t.date === date)
          .map((t) => t.title.trim().toLowerCase()),
      );
      for (const b of bucket) {
        // skip if this bucket task has an explicit exclusion for this date
        if (b.excludedDates && b.excludedDates.includes(date)) continue;
        const titleKey = b.title.trim().toLowerCase();
        const alreadyImported = state.items.some(
          (t) => t.date === date && t.originId === b.id,
        );
        if (alreadyImported || importedTitles.has(titleKey)) continue;
        state.items.push({
          id: nanoid(),
          title: b.title,
          description: b.description,
          completed: false,
          subtasks: b.subtasks
            ? b.subtasks.map((s) => ({
                ...s,
                id: nanoid(),
                completed: false,
              }))
            : [],
          date,
          createdAt: new Date().toISOString(),
          originId: b.id,
          category: b.category,
          priority: b.priority,
          tags: b.tags ? [...b.tags] : [],
          estimatedDuration: b.estimatedDuration,
          notes: b.notes,
        });
        importedTitles.add(titleKey);
      }
    },
    importIncompleteTasks(
      state,
      action: PayloadAction<{ date: string; fromDate: string }>,
    ) {
      const { date, fromDate } = action.payload;
      const importedTitles = new Set(
        state.items
          .filter((t) => t.date === date)
          .map((t) => t.title.trim().toLowerCase()),
      );
      const incompleteTasks = state.items.filter(
        (t) =>
          t.date &&
          t.date >= fromDate &&
          t.date < date &&
          !t.completed &&
          !t.backlog,
      );
      for (const source of incompleteTasks) {
        const titleKey = source.title.trim().toLowerCase();
        if (importedTitles.has(titleKey)) continue;
        state.items.push({
          id: nanoid(),
          title: source.title,
          description: source.description,
          completed: false,
          subtasks: source.subtasks
            ? source.subtasks.map((subtask) => ({ ...subtask, id: nanoid() }))
            : [],
          dependsOn: undefined,
          availableAt: undefined,
          date,
          createdAt: new Date().toISOString(),
          category: source.category,
          priority: source.priority,
          tags: source.tags ? [...source.tags] : [],
          estimatedDuration: source.estimatedDuration,
          notes: source.notes,
          attachments: source.attachments
            ? source.attachments.map((attachment) => ({ ...attachment }))
            : [],
          urgent: source.urgent,
          important: source.important,
        });
        importedTitles.add(titleKey);
      }
    },
    // Bulk add tasks (useful for copies)
    bulkAdd(state, action: PayloadAction<Task[]>) {
      state.items.push(...action.payload);
    },
    // Copy a single task (by id) into a given date without removing the original task.
    copyTaskToDate(state, action: PayloadAction<{ id: string; date: string }>) {
      const { id, date } = action.payload;
      const src = state.items.find((t) => t.id === id);
      if (!src) return;
      if (src.excludedDates?.includes(date)) return;
      const titleKey = src.title.trim().toLowerCase();
      const exists = state.items.some(
        (t) =>
          t.date === date &&
          (t.title.trim().toLowerCase() === titleKey ||
            t.originId === src.id),
      );
      if (exists) return;
      state.items.push({
        id: nanoid(),
        title: src.title,
        description: src.description,
        completed: false,
        subtasks: src.subtasks
          ? src.subtasks.map((s) => ({ ...s, id: nanoid(), completed: false }))
          : [],
        // do NOT copy dependsOn reference across copies (would point to old ids)
        dependsOn: undefined,
        availableAt: undefined,
        date,
        createdAt: new Date().toISOString(),
        // preserve category and important metadata from source
        originId: src.id,
        category: src.category,
        priority: src.priority,
        tags: src.tags ? [...src.tags] : [],
        estimatedDuration: src.estimatedDuration,
        notes: src.notes,
        attachments: src.attachments ? src.attachments.map((a) => ({ ...a })) : [],
        urgent: src.urgent,
        important: src.important,
      });
    },
    addSubtask(
      state,
      action: PayloadAction<{ taskId: string; title: string }>,
    ) {
      const { taskId, title } = action.payload;
      const t = state.items.find((x) => x.id === taskId);
      if (!t) return;
      const s: Subtask = {
        id: nanoid(),
        title,
        completed: false,
        createdAt: new Date().toISOString(),
      };
      if (!t.subtasks) t.subtasks = [];
      t.subtasks.push(s);
      // adding a subtask should mark parent incomplete
      t.completed = false;
    },
    toggleSubtask(
      state,
      action: PayloadAction<{ taskId: string; subtaskId: string }>,
    ) {
      const { taskId, subtaskId } = action.payload;
      const t = state.items.find((x) => x.id === taskId);
      if (!t || !t.subtasks) return;
      const s = t.subtasks.find((x) => x.id === subtaskId);
      if (!s) return;
      s.completed = !s.completed;
      // if all subtasks completed, mark parent complete
      const all = t.subtasks.length > 0 && t.subtasks.every((x) => x.completed);
      t.completed = all;
    },
    deleteSubtask(
      state,
      action: PayloadAction<{ taskId: string; subtaskId: string }>,
    ) {
      const { taskId, subtaskId } = action.payload;
      const t = state.items.find((x) => x.id === taskId);
      if (!t || !t.subtasks) return;
      t.subtasks = t.subtasks.filter((x) => x.id !== subtaskId);
      // if no subtasks left, leave parent completed as-is
    },
    editSubtask(
      state,
      action: PayloadAction<{
        taskId: string;
        subtaskId: string;
        title: string;
      }>,
    ) {
      const { taskId, subtaskId, title } = action.payload;
      const t = state.items.find((x) => x.id === taskId);
      if (!t || !t.subtasks) return;
      const s = t.subtasks.find((x) => x.id === subtaskId);
      if (!s) return;
      s.title = title;
    },
    setDependency(
      state,
      action: PayloadAction<{
        id: string;
        dependsOn: { taskId: string; delaySeconds?: number };
      }>,
    ) {
      const { id, dependsOn } = action.payload;
      const t = state.items.find((x) => x.id === id);
      if (!t) return;
      t.dependsOn = dependsOn;
      // reset availability until parent completed
      t.availableAt = undefined;
      t.completed = false;
    },
    // mark a task as available (clear its availableAt) without removing the dependency
    unlockTask(state, action: PayloadAction<string>) {
      const id = action.payload;
      const t = state.items.find((x) => x.id === id);
      if (!t) return;
      t.availableAt = undefined;
    },
    clearDependency(state, action: PayloadAction<string>) {
      const id = action.payload;
      const t = state.items.find((x) => x.id === id);
      if (!t) return;
      t.dependsOn = undefined;
      t.availableAt = undefined;
    },
    // set or clear a reminder timestamp for a task
    setReminder(
      state,
      action: PayloadAction<{ id: string; reminderAt?: string }>,
    ) {
      const { id, reminderAt } = action.payload;
      const t = state.items.find((x) => x.id === id);
      if (!t) return;
      t.reminderAt = reminderAt;
    },
    clearReminder(state, action: PayloadAction<string>) {
      const id = action.payload;
      const t = state.items.find((x) => x.id === id);
      if (!t) return;
      t.reminderAt = undefined;
    },
    // Categories
    addCategory(state, action: PayloadAction<{ name: string; color: string }>) {
      state.categories.push({
        id: nanoid(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        ...action.payload,
      });
    },
    editCategory(
      state,
      action: PayloadAction<{ id: string; name?: string; color?: string }>,
    ) {
      const c = state.categories.find((x) => x.id === action.payload.id);
      if (c) {
        if (action.payload.name) c.name = action.payload.name;
        if (action.payload.color) c.color = action.payload.color;
        c.updatedAt = new Date().toISOString();
      }
    },
    deleteCategory(state, action: PayloadAction<string>) {
      state.categories = state.categories.filter(
        (x) => x.id !== action.payload,
      );
      if (!state.deletedCategoryIds.includes(action.payload))
        state.deletedCategoryIds.push(action.payload);
      //Remove category from all tasks
      state.items.forEach((t) => {
        if (t.category === action.payload) {
          t.category = undefined;
        }
      });
    },
    //Templates
    saveAsTemplate(
      state,
      action: PayloadAction<{ id: string; templateName: string }>,
    ) {
      const t = state.items.find((x) => x.id === action.payload.id);
      if (!t) return;
      const template = {
        ...t,
        id: nanoid(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        isTemplate: true,
        templateName: action.payload.templateName,
        completed: false,
        date: undefined,
        backlog: false,
      };
      state.templates.push(template);
    },
    deleteTemplate(state, action: PayloadAction<string>) {
      state.templates = state.templates.filter((x) => x.id !== action.payload);
      if (!state.deletedTemplateIds.includes(action.payload))
        state.deletedTemplateIds.push(action.payload);
    },
    // Duplicate task
    duplicateTask(state, action: PayloadAction<string>) {
      const task = state.items.find((x) => x.id === action.payload);
      if (!task) return;
      const duplicate: Task = {
        ...task,
        id: nanoid(),
        title: task.title + " (Copy)",
        completed: false,
        createdAt: new Date().toISOString(),
        subtasks: task.subtasks
          ? task.subtasks.map((s) => ({ ...s, id: nanoid(), completed: false }))
          : [],
      };
      state.items.push(duplicate);
    },
    // Bulk actions
    bulkDelete(state, action: PayloadAction<string[]>) {
      const idsToDelete = new Set(action.payload);
      for (const task of state.items) {
        if (!idsToDelete.has(task.id) || !task.originId || !task.date) continue;
        const origin = state.items.find(
          (candidate) => candidate.id === task.originId,
        );
        if (!origin) continue;
        if (!origin.excludedDates) origin.excludedDates = [];
        if (!origin.excludedDates.includes(task.date)) {
          origin.excludedDates.push(task.date);
        }
      }
      state.items = state.items.filter((task) => !idsToDelete.has(task.id));
    },
    bulkComplete: {
      reducer(
        state,
        action: PayloadAction<{
          ids: string[];
          completed: boolean;
          completedAt: string;
          eventIds: { taskId: string; id: string }[];
        }>,
      ) {
        const eventIds = new Map(
          action.payload.eventIds.map((event) => [event.taskId, event.id]),
        );
        action.payload.ids.forEach((id) => {
          const task = state.items.find((item) => item.id === id);
          if (!task) return;
          const wasCompleted = task.completed;
          task.completed = action.payload.completed;
          task.completedAt = action.payload.completed
            ? action.payload.completedAt
            : undefined;
          task.updatedAt = action.payload.completedAt;
          if (!wasCompleted && action.payload.completed) {
            const eventId = eventIds.get(id);
            if (eventId) {
              state.taskCompletionEvents.push({
                id: eventId,
                taskId: task.id,
                title: task.title,
                completedAt: action.payload.completedAt,
                createdAt: action.payload.completedAt,
              });
            }
          }
        });
      },
      prepare(payload: { ids: string[]; completed: boolean }) {
        const completedAt = new Date().toISOString();
        return {
          payload: {
            ...payload,
            completedAt,
            eventIds: payload.ids.map((taskId) => ({ taskId, id: nanoid() })),
          },
        };
      },
    },
    bulkMove(state, action: PayloadAction<{ ids: string[]; date?: string }>) {
      action.payload.ids.forEach((id) => {
        const t = state.items.find((x) => x.id === id);
        if (t) t.date = action.payload.date;
      });
    },
    // set orders for multiple tasks (for reordering)
    setOrders(state, action: PayloadAction<{ id: string; order?: number }[]>) {
      for (const o of action.payload) {
        const t = state.items.find((x) => x.id === o.id);
        if (t) t.order = o.order;
      }
    },
    // mark task undone/cancelled with a reason and adjust analytics for today
    markUndoneWithReason(state, action: PayloadAction<{ id: string; reason?: string }>) {
      const { id, reason } = action.payload;
      const t = state.items.find((x) => x.id === id);
      if (!t) return;
      // if it was completed, decrement today's analytics
      if (t.completed) {
        const today = getLocalDateKey();
        const rec = state.analytics.completionHistory.find((r) => r.date === today);
        if (rec && rec.completed > 0) {
          rec.completed = Math.max(0, rec.completed - 1);
          if (t.category && rec.categories && rec.categories[t.category]) {
            rec.categories[t.category] = Math.max(0, rec.categories[t.category] - 1);
          }
          // increment undone counter
          rec.undone = (rec.undone || 0) + 1;
        }
        refreshStreaks(state.analytics);
      }
      t.completed = false;
      t.completedAt = undefined;
      t.updatedAt = new Date().toISOString();
      t.undoneReason = reason;
    },
    // Pomodoro tracking
    incrementPomodoro(
      state,
      action: PayloadAction<{ id: string; minutes: number }>,
    ) {
      const t = state.items.find((x) => x.id === action.payload.id);
      if (!t) return;
      t.pomodoroCount = (t.pomodoroCount || 0) + 1;
      t.actualDuration = (t.actualDuration || 0) + action.payload.minutes;
      //Update analytics
      state.analytics.timeTracking.totalMinutes += action.payload.minutes;
      if (t.category) {
        state.analytics.timeTracking.byCategory[t.category] =
          (state.analytics.timeTracking.byCategory[t.category] || 0) +
          action.payload.minutes;
      }
      const today = new Date().toISOString().split("T")[0];
      state.analytics.timeTracking.byDate[today] =
        (state.analytics.timeTracking.byDate[today] || 0) +
        action.payload.minutes;
    },
    // Attachemnts
    addAttachment(
      state,
      action: PayloadAction<{ taskId: string; attachment: Attachment }>,
    ) {
      const t = state.items.find((x) => x.id === action.payload.taskId);
      if (!t) return;
      if (!t.attachments) t.attachments = [];
      t.attachments.push(action.payload.attachment);
    },
    removeAttachment(
      state,
      action: PayloadAction<{ taskId: string; attachmentId: string }>,
    ) {
      const t = state.items.find((x) => x.id === action.payload.taskId);
      if (!t || !t.attachments) return;
      t.attachments = t.attachments.filter(
        (a) => a.id !== action.payload.attachmentId,
      );
    },
    // Settings
    updateSettings(
      state,
      action: PayloadAction<Partial<typeof initialState.settings>>,
    ) {
      state.settings = {
        ...state.settings,
        ...action.payload,
        updatedAt: new Date().toISOString(),
      };
    },
    // Analytics
    recordCompletion(state, action: PayloadAction<string>) {
      const today = getLocalDateKey();
      let record = state.analytics.completionHistory.find(
        (r) => r.date === today,
      );
      if (!record) {
        record = { date: today, completed: 0, total: 0, categories: {} };
        state.analytics.completionHistory.push(record);
      }
      record.completed += 1;

      const task = state.items.find((t) => t.id === action.payload);
      if (task && task.category) {
        record.categories[task.category] =
          (record.categories[task.category] || 0) + 1;
      }

      refreshStreaks(state.analytics);
    },
    //Recurring tasks
    processRecurring(state) {
      const today = new Date().toISOString().split("T")[0];
      state.items.forEach((task) => {
        if (!task.recurring || !task.date) return;
        if (task.recurring.lastCreated === today) return;
        if (task.recurring.endDate && task.recurring.endDate < today) return;

        const shouldCreate = checkIfShouldRecur(task, today);
        if (shouldCreate) {
          const newTask: Task = {
            ...task,
            id: nanoid(),
            completed: false,
            createdAt: new Date().toISOString(),
            subtasks:
              task.subtasks?.map((s) => ({
                ...s,
                id: nanoid(),
                completed: false,
              })) || [],
            date: today,
          };
          state.items.push(newTask);
          task.recurring.lastCreated = today;
        }
      });
    },
  },
});

function checkIfShouldRecur(task: Task, today: string): boolean {
  if (!task.recurring) return false;
  const pattern = task.recurring;
  const lastCreated = pattern.lastCreated
    ? new Date(pattern.lastCreated)
    : new Date(task.createdAt!);
  const todayDate = new Date(today);

  if (pattern.frequency === "daily") {
    const daysDiff = Math.floor(
      (todayDate.getTime() - lastCreated.getTime()) / 86400000,
    );
    return daysDiff >= (pattern.interval || 1);
  }

  if (pattern.frequency === "weekly") {
    const daysDiff = Math.floor(
      (todayDate.getTime() - lastCreated.getTime()) / 86400000,
    );
    if (daysDiff < 7 * (pattern.interval || 1)) return false;
    if (pattern.daysOfWeek && !pattern.daysOfWeek.includes(todayDate.getDay()))
      return false;
    return true;
  }

  if (pattern.frequency === "monthly") {
    if (pattern.dayOfMonth && todayDate.getDate() !== pattern.dayOfMonth) {
      const monthsDiff =
        (todayDate.getFullYear() - lastCreated.getFullYear()) * 12 +
        (todayDate.getMonth() - lastCreated.getMonth());
      return monthsDiff >= (pattern.interval || 1);
    }
  }
  return false;
}

export const {
  setAll,
  setTaskUpdatedAt,
  hideTaskCompletionEvent,
  updateTaskCompletionEventTime,
  addDailyIntention,
  editDailyIntention,
  deleteDailyIntention,
  toggleDailyIntention,
  addDayActivity,
  editDayActivity,
  deleteDayActivity,
  addLeisureActivity,
  editLeisureActivity,
  deleteLeisureActivity,
  addResolution,
  editResolution,
  toggleResolution,
  deleteResolution,
  addTask,
  editTask,
  deleteTask,
  toggleComplete,
  assignDate,
  copyBucketToDate,
  importIncompleteTasks,
  bulkAdd,
  copyTaskToDate,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  editSubtask,
  setDependency,
  clearDependency,
  unlockTask,
  setReminder,
  clearReminder,
  addCategory,
  editCategory,
  deleteCategory,
  saveAsTemplate,
  deleteTemplate,
  duplicateTask,
  bulkDelete,
  bulkComplete,
  bulkMove,
  incrementPomodoro,
  addAttachment,
  removeAttachment,
  updateSettings,
  recordCompletion,
  processRecurring,
  setOrders,
  markUndoneWithReason,
} = tasksSlice.actions;

export default tasksSlice.reducer;
