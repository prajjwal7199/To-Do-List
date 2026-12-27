import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  User,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";
import type { Store } from "@reduxjs/toolkit";
import { setAll, setTaskUpdatedAt } from "./redux/slices/tasksSlice";
import { setAllProductivity } from "./redux/slices/productivitySlice";
import type {
  AppSettings,
  Category,
  DailyIntention,
  DayActivity,
  LeisureActivity,
  ProductivitySettings,
  Resolution,
  Task,
  TaskCompletionEvent,
} from "./types";

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

type SyncPayload = {
  tasks: Task[];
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
  settings: AppSettings;
  productivity: Record<string, unknown>;
  analytics: Record<string, unknown>;
  deletedTaskIds: string[];
};

function isTask(value: unknown): value is Task {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { id?: unknown }).id === "string"
  );
}

function getTasks(value: unknown): Task[] {
  if (Array.isArray(value)) return value.filter(isTask);
  if (typeof value !== "object" || value === null) return [];

  const record = value as Record<string, unknown>;
  if (Array.isArray(record.items)) return record.items.filter(isTask);
  return Object.values(record).filter(isTask);
}

function getDailyIntentions(value: unknown): DailyIntention[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is DailyIntention =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as DailyIntention).id === "string" &&
      typeof (item as DailyIntention).title === "string" &&
      Array.isArray((item as DailyIntention).checkedDates) &&
      (item as DailyIntention).checkedDates.every(
        (date) => typeof date === "string",
      ),
  );
}

function getDeletedDailyIntentionIds(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
}

function getRecords<T>(value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (item): item is T =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as { id?: unknown }).id === "string",
  );
}

function getIds(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((id): id is string => typeof id === "string")
    : [];
}

function recordTimestamp(value: { updatedAt?: string; createdAt?: string }) {
  const timestamp = Date.parse(value.updatedAt || value.createdAt || "");
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function newestRecord<T extends { updatedAt?: string; createdAt?: string }>(
  remote: T | undefined,
  local: T | undefined,
): T | undefined {
  if (!local) return remote;
  if (!remote) return local;
  return recordTimestamp(local) > recordTimestamp(remote) ? local : remote;
}

function mergeRecords<T extends { id: string; updatedAt?: string; createdAt?: string }>(
  remote: T[],
  local: T[],
): T[] {
  const records = new Map(remote.map((item) => [item.id, item]));
  for (const item of local) {
    const remoteItem = records.get(item.id);
    if (!remoteItem || recordTimestamp(item) > recordTimestamp(remoteItem))
      records.set(item.id, item);
  }
  return Array.from(records.values());
}

function normalizeSyncValue(value: any): any {
  if (Array.isArray(value)) return value.map(normalizeSyncValue);
  if (value && typeof value === "object") {
    return Object.keys(value)
      .sort()
      .reduce<Record<string, unknown>>((result, key) => {
        result[key] = normalizeSyncValue(value[key]);
        return result;
      }, {});
  }
  return value;
}

function taskContentSignature(task: Task) {
  const { updatedAt: _updatedAt, ...content } = task;
  return JSON.stringify(normalizeSyncValue(content));
}

function mergeTasks(
  remote: Task[],
  local: Task[],
  locallyChangedIds: Set<string>,
) {
  const tasks = new Map(remote.map((task) => [task.id, task]));
  for (const task of local) {
    const remoteTask = tasks.get(task.id);
    if (
      !remoteTask ||
      locallyChangedIds.has(task.id) ||
      recordTimestamp(task) > recordTimestamp(remoteTask)
    ) {
      tasks.set(task.id, task);
    }
  }
  return Array.from(tasks.values());
}

function serializeSyncPayload(payload: SyncPayload): string {
  return JSON.stringify(normalizeSyncValue({
    ...payload,
    tasks: [...payload.tasks].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    dailyIntentions: [...payload.dailyIntentions].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    dayActivities: [...payload.dayActivities].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    leisureActivities: [...payload.leisureActivities].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    resolutions: [...payload.resolutions].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    categories: [...payload.categories].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    templates: [...payload.templates].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    taskCompletionEvents: [...payload.taskCompletionEvents].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    deletedDailyIntentionIds: [...payload.deletedDailyIntentionIds].sort(),
    deletedDayActivityIds: [...payload.deletedDayActivityIds].sort(),
    deletedLeisureActivityIds: [...payload.deletedLeisureActivityIds].sort(),
    deletedResolutionIds: [...payload.deletedResolutionIds].sort(),
    deletedCategoryIds: [...payload.deletedCategoryIds].sort(),
    deletedTemplateIds: [...payload.deletedTemplateIds].sort(),
    deletedTaskIds: [...payload.deletedTaskIds].sort(),
  }));
}

function removeUndefined(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.filter((entry) => entry !== undefined).map(removeUndefined);
  }
  if (value && typeof value === "object" && !(value instanceof Date)) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, removeUndefined(entry)]),
    );
  }
  return value;
}

function isProductivitySettings(
  value: unknown,
): value is ProductivitySettings {
  if (typeof value !== "object" || value === null) return false;
  const settings = value as Record<string, unknown>;
  const thresholds = settings.thresholds;
  if (typeof thresholds !== "object" || thresholds === null) return false;
  const values = thresholds as Record<string, unknown>;
  return (
    typeof settings.dailyGoal === "number" &&
    ["red", "orange", "yellow", "green"].every(
      (key) => typeof values[key] === "number",
    )
  );
}

const emptyAnalytics = {
  completionHistory: [],
  streaks: { current: 0, longest: 0 },
  timeTracking: { totalMinutes: 0, byCategory: {}, byDate: {} },
};

const emptyProductivity = {
  dailyGoal: 5,
  thresholds: { red: 0.25, orange: 0.5, yellow: 0.75, green: 1 },
};

// Sync the store with Firestore document `users/{uid}`.
export function startSync(store: Store) {
  // If Firebase config is missing (e.g. env vars not set), skip auth and syncing.
  const hasKey = !!firebaseConfig.apiKey && !!firebaseConfig.projectId;
  if (!hasKey) {
    // helpful developer message to guide setup
    // eslint-disable-next-line no-console
    console.warn(
      "Firebase config missing or incomplete. Skipping Firestore sync.\n" +
        "Make sure to set VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID in your .env file as described in the README.",
    );
    return () => {};
  }

  let activeUid: string | null = null;
  let stopUserSync: (() => void) | null = null;
  const unsubscribeAuth = onAuthStateChanged(auth, (user: User | null) => {
    if (user && activeUid === user.uid) return;

    stopUserSync?.();
    stopUserSync = null;
    if (!user) {
      if (activeUid) {
        store.dispatch(setAll({
          items: [],
          analytics: emptyAnalytics,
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
        }));
        store.dispatch(setAllProductivity(emptyProductivity));
      }
      activeUid = null;
      return;
    }
    const uid = user.uid;
    if (activeUid) {
      store.dispatch(setAll({
        items: [],
        analytics: emptyAnalytics,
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
      }));
      store.dispatch(setAllProductivity(emptyProductivity));
    }
    activeUid = uid;

    const docRef = doc(db, "users", uid);
    const localStateKey = `todo_state_v1_${uid}`;
    const serverStateKey = `todo_server_state_v1_${uid}`;
    // eslint-disable-next-line no-console
    console.log(`onAuthStateChanged: signed-in uid=${uid}, doc=users/${uid}`);

    try {
      const savedState = localStorage.getItem(localStateKey);
      if (savedState) {
        const parsed: unknown = JSON.parse(savedState);
        if (typeof parsed === "object" && parsed !== null) {
          const local = parsed as Record<string, unknown>;
          const tasks = getTasks(local.tasks);
          const dailyIntentions = getDailyIntentions(local.dailyIntentions);
          const deletedDailyIntentionIds = getDeletedDailyIntentionIds(
            local.deletedDailyIntentionIds,
          );
          const dayActivities = getRecords<DayActivity>(local.dayActivities);
          const deletedDayActivityIds = getIds(local.deletedDayActivityIds);
          const leisureActivities = getRecords<LeisureActivity>(
            local.leisureActivities,
          );
          const deletedLeisureActivityIds = getIds(
            local.deletedLeisureActivityIds,
          );
          const resolutions = getRecords<Resolution>(local.resolutions);
          const deletedResolutionIds = getIds(local.deletedResolutionIds);
          const deletedCategoryIds = getIds(local.deletedCategoryIds);
          const deletedTemplateIds = getIds(local.deletedTemplateIds);
          const taskCompletionEvents = getRecords<TaskCompletionEvent>(
            local.taskCompletionEvents,
          );
          const categories = getRecords<Category>(local.categories);
          const templates = getTasks(local.templates);
          const analytics =
            typeof local.analytics === "object" && local.analytics !== null
              ? local.analytics
              : emptyAnalytics;
          const productivity = isProductivitySettings(local.productivity)
            ? local.productivity
            : emptyProductivity;
          store.dispatch(setAll({
            items: tasks,
            analytics,
            dailyIntentions,
            deletedDailyIntentionIds,
            dayActivities,
            deletedDayActivityIds,
            leisureActivities,
            deletedLeisureActivityIds,
            resolutions,
            deletedResolutionIds,
            deletedCategoryIds,
            deletedTemplateIds,
            taskCompletionEvents,
            categories: categories.length ? categories : undefined,
            templates,
            settings: local.settings,
          }));
          store.dispatch(setAllProductivity(productivity));
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to restore locally saved user data", error);
    }

    let hasServerBaseline = false;
    let lastSyncedTasks = new Map<string, Task>();
    try {
      const savedServerState = localStorage.getItem(serverStateKey);
      if (savedServerState) {
        const parsed: unknown = JSON.parse(savedServerState);
        if (typeof parsed === "object" && parsed !== null) {
          lastSyncedTasks = new Map(
            getTasks((parsed as Record<string, unknown>).tasks).map((task) => [
              task.id,
              task,
            ]),
          );
          hasServerBaseline = true;
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to restore the last synced task snapshot", error);
    }
    const dirtyTaskIds = new Set<string>();
    if (hasServerBaseline) {
      const localTasks = ((store.getState() as any).tasks?.items || []) as Task[];
      for (const task of localTasks) {
        const lastSyncedTask = lastSyncedTasks.get(task.id);
        if (
          !lastSyncedTask ||
          taskContentSignature(task) !== taskContentSignature(lastSyncedTask)
        ) {
          dirtyTaskIds.add(task.id);
        }
      }
    }

    // Track last server payload to avoid read/write loops
    let lastServerPayload = "";
    const deletedTaskIdsKey = `todo_deleted_task_ids_v1_${uid}`;
    let deletedTaskIds = new Set<string>();
    try {
      const savedDeletedTaskIds = localStorage.getItem(deletedTaskIdsKey);
      if (savedDeletedTaskIds) {
        const parsedIds: unknown = JSON.parse(savedDeletedTaskIds);
        if (Array.isArray(parsedIds)) {
          deletedTaskIds = new Set(
            parsedIds.filter((id): id is string => typeof id === "string"),
          );
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to load locally saved task deletions", error);
    }

    let knownTaskIds = new Set<string>(
      ((store.getState() as any).tasks?.items || [])
        .map((task: any) => task?.id)
        .filter((id: unknown): id is string => typeof id === "string"),
    );
    const getCurrentTaskSignatures = () => {
      const items = ((store.getState() as any).tasks?.items || []) as Task[];
      return new Map(
        items
          .filter((task) => typeof task?.id === "string")
          .map((task) => [task.id, taskContentSignature(task)] as const),
      );
    };
    let observedTaskSignatures = getCurrentTaskSignatures();
    let applyingRemoteSnapshot = false;
    const persistDeletedTaskIds = () => {
      try {
        localStorage.setItem(
          deletedTaskIdsKey,
          JSON.stringify(Array.from(deletedTaskIds)),
        );
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to persist locally saved task deletions", error);
      }
    };

    let writeTimer: ReturnType<typeof setTimeout> | null = null;
    let writeInFlight = false;
    let retryCount = 0;
    let retryExhausted = false;
    let latestPayload: SyncPayload | null = null;
    let latestPayloadStr = "";
    let hasInitialSnapshot = false;

    const mergeAndWritePayload = async (
      payload: SyncPayload,
      locallyChangedIds: Set<string>,
    ) =>
      runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(docRef);
        const remote = snapshot.data() || {};
        const tombstones = new Set<string>(payload.deletedTaskIds);
        const deletedDailyIntentionIds = new Set<string>(
          payload.deletedDailyIntentionIds,
        );
        const deletedDayActivityIds = new Set<string>(
          payload.deletedDayActivityIds,
        );
        const deletedLeisureActivityIds = new Set<string>(
          payload.deletedLeisureActivityIds,
        );
        const deletedResolutionIds = new Set<string>(
          payload.deletedResolutionIds,
        );
        const deletedCategoryIds = new Set<string>(payload.deletedCategoryIds);
        const deletedTemplateIds = new Set<string>(payload.deletedTemplateIds);
        for (const id of getIds(remote.deletedTaskIds)) tombstones.add(id);
        for (const id of getDeletedDailyIntentionIds(
          remote.deletedDailyIntentionIds,
        )) {
          deletedDailyIntentionIds.add(id);
        }
        for (const id of getIds(remote.deletedDayActivityIds))
          deletedDayActivityIds.add(id);
        for (const id of getIds(remote.deletedLeisureActivityIds))
          deletedLeisureActivityIds.add(id);
        for (const id of getIds(remote.deletedResolutionIds))
          deletedResolutionIds.add(id);
        for (const id of getIds(remote.deletedCategoryIds))
          deletedCategoryIds.add(id);
        for (const id of getIds(remote.deletedTemplateIds))
          deletedTemplateIds.add(id);

        const remoteTasks = getTasks(remote.tasks);
        const tasks = mergeTasks(remoteTasks, payload.tasks, locallyChangedIds).filter(
          (task) => !tombstones.has(task.id),
        );
        const dailyIntentions = mergeRecords(
          getDailyIntentions(remote.dailyIntentions),
          payload.dailyIntentions,
        ).filter((item) => !deletedDailyIntentionIds.has(item.id));
        const dayActivities = mergeRecords(
          getRecords<DayActivity>(remote.dayActivities),
          payload.dayActivities,
        ).filter((item) => !deletedDayActivityIds.has(item.id));
        const leisureActivities = mergeRecords(
          getRecords<LeisureActivity>(remote.leisureActivities),
          payload.leisureActivities,
        ).filter((item) => !deletedLeisureActivityIds.has(item.id));
        const resolutions = mergeRecords(
          getRecords<Resolution>(remote.resolutions),
          payload.resolutions,
        ).filter((item) => !deletedResolutionIds.has(item.id));
        const categories = mergeRecords(
          getRecords<Category>(remote.categories),
          payload.categories,
        ).filter((item) => !deletedCategoryIds.has(item.id));
        const templates = mergeRecords(
          getTasks(remote.templates),
          payload.templates,
        ).filter((item) => !deletedTemplateIds.has(item.id));
        const taskCompletionEvents = mergeRecords(
          getRecords<TaskCompletionEvent>(remote.taskCompletionEvents),
          payload.taskCompletionEvents,
        );

        const committedPayload: SyncPayload = {
          ...payload,
          tasks,
          dailyIntentions,
          dayActivities,
          leisureActivities,
          resolutions,
          categories,
          templates,
          taskCompletionEvents,
          deletedDailyIntentionIds: Array.from(deletedDailyIntentionIds).sort(),
          deletedDayActivityIds: Array.from(deletedDayActivityIds).sort(),
          deletedLeisureActivityIds: Array.from(deletedLeisureActivityIds).sort(),
          deletedResolutionIds: Array.from(deletedResolutionIds).sort(),
          deletedCategoryIds: Array.from(deletedCategoryIds).sort(),
          deletedTemplateIds: Array.from(deletedTemplateIds).sort(),
          deletedTaskIds: Array.from(tombstones).sort(),
        };
        transaction.set(
          docRef,
          removeUndefined(committedPayload) as SyncPayload,
          { merge: true },
        );
        return committedPayload;
      });

    const flushWrite = async () => {
      writeTimer = null;
      if (
        writeInFlight ||
        !hasInitialSnapshot ||
        !latestPayload ||
        latestPayloadStr === lastServerPayload
      ) {
        return;
      }

      const payload = latestPayload;
      const payloadStr = latestPayloadStr;
      const changedTaskIds = new Set(dirtyTaskIds);
      writeInFlight = true;
      try {
        const committedPayload = await mergeAndWritePayload(
          payload,
          changedTaskIds,
        );
        const committedTasks = new Map(
          committedPayload.tasks.map((task) => [task.id, task]),
        );
        const currentTasks = new Map(
          (((store.getState() as any).tasks?.items || []) as Task[]).map(
            (task) => [task.id, task],
          ),
        );
        for (const id of changedTaskIds) {
          const currentTask = currentTasks.get(id);
          const committedTask = committedTasks.get(id);
          if (
            deletedTaskIds.has(id) ||
            (currentTask &&
              committedTask &&
              taskContentSignature(currentTask) ===
                taskContentSignature(committedTask))
          ) {
            dirtyTaskIds.delete(id);
          }
        }
        lastServerPayload = serializeSyncPayload(committedPayload);
        if (latestPayloadStr === payloadStr) {
          latestPayload = committedPayload;
          latestPayloadStr = lastServerPayload;
        }
        retryCount = 0;
      } catch (error) {
        // eslint-disable-next-line no-console
        console.error("Failed to write user state to Firestore", error);
        const code =
          typeof error === "object" &&
          error !== null &&
          "code" in error &&
          typeof error.code === "string"
            ? error.code
            : "";
        const retryable =
          !code ||
          ["aborted", "deadline-exceeded", "internal", "unavailable", "unknown"].includes(
            code,
          );
        if (retryable) {
          retryCount += 1;
          const delay = Math.min(1000 * 2 ** Math.min(retryCount - 1, 5), 30000);
          writeTimer = setTimeout(() => void flushWrite(), delay);
        } else {
          retryExhausted = true;
        }
      } finally {
        writeInFlight = false;
        if (
          latestPayload &&
          latestPayloadStr !== lastServerPayload &&
          !writeTimer &&
          !retryExhausted
        ) {
          writeTimer = setTimeout(() => void flushWrite(), 300);
        }
      }
    };

    const scheduleWrite = (payload: SyncPayload) => {
      latestPayload = payload;
      latestPayloadStr = serializeSyncPayload(payload);
      if (!hasInitialSnapshot || latestPayloadStr === lastServerPayload) return;
      retryCount = 0;
      retryExhausted = false;
      if (writeTimer) clearTimeout(writeTimer);
      writeTimer = setTimeout(() => void flushWrite(), 300);
    };

    // Listen for remote changes and update Redux only when remote differs
    const unsubscribeSnapshot = onSnapshot(docRef, (snapshot) => {
      const data = snapshot.data();
      hasInitialSnapshot = true;
      if (!data) {
        if (latestPayload) scheduleWrite(latestPayload);
        return;
      }
      const remoteDeletedTaskIds = Array.isArray(data.deletedTaskIds)
        ? data.deletedTaskIds.filter(
            (id: unknown): id is string => typeof id === "string",
          )
        : [];
      const remoteDeletedDailyIntentionIds = getDeletedDailyIntentionIds(
        data.deletedDailyIntentionIds,
      );
      const remoteDeletedDayActivityIds = getIds(data.deletedDayActivityIds);
      const remoteDeletedLeisureActivityIds = getIds(
        data.deletedLeisureActivityIds,
      );
      const remoteDeletedResolutionIds = getIds(data.deletedResolutionIds);
      const remoteDeletedCategoryIds = getIds(data.deletedCategoryIds);
      const remoteDeletedTemplateIds = getIds(data.deletedTemplateIds);
      for (const id of remoteDeletedTaskIds) deletedTaskIds.add(id);
      persistDeletedTaskIds();

      const tasksPayload = getTasks(data.tasks);
      const dailyIntentionsPayload = getDailyIntentions(data.dailyIntentions);
      const dayActivitiesPayload = getRecords<DayActivity>(data.dayActivities);
      const leisureActivitiesPayload = getRecords<LeisureActivity>(
        data.leisureActivities,
      );
      const resolutionsPayload = getRecords<Resolution>(data.resolutions);
      const categoriesPayload = getRecords<Category>(data.categories);
      const templatesPayload = getTasks(data.templates);
      const taskCompletionEventsPayload = getRecords<TaskCompletionEvent>(
        data.taskCompletionEvents,
      );
      const productivityPayload = data.productivity || {};
      const remotePayload: SyncPayload = {
        tasks: tasksPayload,
        dailyIntentions: dailyIntentionsPayload,
        deletedDailyIntentionIds: remoteDeletedDailyIntentionIds,
        dayActivities: dayActivitiesPayload,
        deletedDayActivityIds: remoteDeletedDayActivityIds,
        leisureActivities: leisureActivitiesPayload,
        deletedLeisureActivityIds: remoteDeletedLeisureActivityIds,
        resolutions: resolutionsPayload,
        deletedResolutionIds: remoteDeletedResolutionIds,
        deletedCategoryIds: remoteDeletedCategoryIds,
        deletedTemplateIds: remoteDeletedTemplateIds,
        categories: categoriesPayload,
        templates: templatesPayload,
        taskCompletionEvents: taskCompletionEventsPayload,
        settings: data.settings || {},
        productivity: productivityPayload,
        analytics: data.analytics || {},
        deletedTaskIds: remoteDeletedTaskIds,
      };
      lastServerPayload = serializeSyncPayload(remotePayload);

      try {
        const state = store.getState() as any;
        const localTasks: Task[] = state.tasks?.items || [];
        const localDailyIntentions: DailyIntention[] =
          state.tasks?.dailyIntentions || [];
        const localDayActivities: DayActivity[] =
          state.tasks?.dayActivities || [];
        const localLeisureActivities: LeisureActivity[] =
          state.tasks?.leisureActivities || [];
        const localResolutions: Resolution[] = state.tasks?.resolutions || [];
        const localCategories: Category[] = state.tasks?.categories || [];
        const localTemplates: Task[] = state.tasks?.templates || [];
        const localTaskCompletionEvents: TaskCompletionEvent[] =
          state.tasks?.taskCompletionEvents || [];
        const mergedDeletedDailyIntentionIds = new Set<string>(
          remoteDeletedDailyIntentionIds,
        );
        for (const id of state.tasks?.deletedDailyIntentionIds || [])
          mergedDeletedDailyIntentionIds.add(id);
        const mergedDeletedDayActivityIds = new Set<string>(
          remoteDeletedDayActivityIds,
        );
        for (const id of state.tasks?.deletedDayActivityIds || [])
          mergedDeletedDayActivityIds.add(id);
        const mergedDeletedLeisureActivityIds = new Set<string>(
          remoteDeletedLeisureActivityIds,
        );
        for (const id of state.tasks?.deletedLeisureActivityIds || [])
          mergedDeletedLeisureActivityIds.add(id);
        const mergedDeletedResolutionIds = new Set<string>(
          remoteDeletedResolutionIds,
        );
        for (const id of state.tasks?.deletedResolutionIds || [])
          mergedDeletedResolutionIds.add(id);
        const mergedDeletedCategoryIds = new Set<string>(
          remoteDeletedCategoryIds,
        );
        for (const id of state.tasks?.deletedCategoryIds || [])
          mergedDeletedCategoryIds.add(id);
        const mergedDeletedTemplateIds = new Set<string>(
          remoteDeletedTemplateIds,
        );
        for (const id of state.tasks?.deletedTemplateIds || [])
          mergedDeletedTemplateIds.add(id);
        const analyticsPayload = data.analytics || state.tasks?.analytics || {};
        const mergedTasks = mergeTasks(tasksPayload, localTasks, dirtyTaskIds).filter(
          (task) => !deletedTaskIds.has(task.id),
        );
        const mergedDeletedTaskIds = Array.from(deletedTaskIds).sort();
        const mergedDeletedDailyIntentionIdsList = Array.from(
          mergedDeletedDailyIntentionIds,
        ).sort();
        const mergedDeletedDayActivityIdsList = Array.from(
          mergedDeletedDayActivityIds,
        ).sort();
        const mergedDeletedLeisureActivityIdsList = Array.from(
          mergedDeletedLeisureActivityIds,
        ).sort();
        const mergedDeletedResolutionIdsList = Array.from(
          mergedDeletedResolutionIds,
        ).sort();
        const mergedDailyIntentions = mergeRecords(
          dailyIntentionsPayload,
          localDailyIntentions,
        ).filter((item) => !mergedDeletedDailyIntentionIds.has(item.id));
        const mergedDayActivities = mergeRecords(
          dayActivitiesPayload,
          localDayActivities,
        ).filter((item) => !mergedDeletedDayActivityIds.has(item.id));
        const mergedLeisureActivities = mergeRecords(
          leisureActivitiesPayload,
          localLeisureActivities,
        ).filter((item) => !mergedDeletedLeisureActivityIds.has(item.id));
        const mergedResolutions = mergeRecords(
          resolutionsPayload,
          localResolutions,
        ).filter((item) => !mergedDeletedResolutionIds.has(item.id));
        const mergedCategories = mergeRecords(
          categoriesPayload,
          localCategories,
        ).filter((item) => !mergedDeletedCategoryIds.has(item.id));
        const mergedTemplates = mergeRecords(
          templatesPayload,
          localTemplates,
        ).filter((item) => !mergedDeletedTemplateIds.has(item.id));
        const mergedTaskCompletionEvents = mergeRecords(
          taskCompletionEventsPayload,
          localTaskCompletionEvents,
        );
        const mergedDeletedCategoryIdsList = Array.from(
          mergedDeletedCategoryIds,
        ).sort();
        const mergedDeletedTemplateIdsList = Array.from(
          mergedDeletedTemplateIds,
        ).sort();
        const settingsPayload =
          newestRecord(
            data.settings as AppSettings | undefined,
            state.tasks?.settings as AppSettings | undefined,
          ) || state.tasks?.settings || {};
        const productiveSettings =
          newestRecord(
            isProductivitySettings(data.productivity)
              ? data.productivity
              : undefined,
            isProductivitySettings(state.productivity)
              ? state.productivity
              : undefined,
          ) || state.productivity || {};
        const mergedPayload: SyncPayload = {
          tasks: mergedTasks,
          dailyIntentions: mergedDailyIntentions,
          deletedDailyIntentionIds: mergedDeletedDailyIntentionIdsList,
          dayActivities: mergedDayActivities,
          deletedDayActivityIds: mergedDeletedDayActivityIdsList,
          leisureActivities: mergedLeisureActivities,
          deletedLeisureActivityIds: mergedDeletedLeisureActivityIdsList,
          resolutions: mergedResolutions,
          deletedResolutionIds: mergedDeletedResolutionIdsList,
          deletedCategoryIds: mergedDeletedCategoryIdsList,
          deletedTemplateIds: mergedDeletedTemplateIdsList,
          categories: mergedCategories,
          templates: mergedTemplates,
          taskCompletionEvents: mergedTaskCompletionEvents,
          settings: settingsPayload,
          productivity: productiveSettings,
          analytics: analyticsPayload,
          deletedTaskIds: mergedDeletedTaskIds,
        };

        const mergedStr = serializeSyncPayload(mergedPayload);

        // Only update Redux if local state differs from merged server+local
        const localPayload: SyncPayload = {
          tasks: localTasks,
          dailyIntentions: localDailyIntentions,
          deletedDailyIntentionIds:
            state.tasks?.deletedDailyIntentionIds || [],
          dayActivities: localDayActivities,
          deletedDayActivityIds: state.tasks?.deletedDayActivityIds || [],
          leisureActivities: localLeisureActivities,
          deletedLeisureActivityIds:
            state.tasks?.deletedLeisureActivityIds || [],
          resolutions: localResolutions,
          deletedResolutionIds: state.tasks?.deletedResolutionIds || [],
          deletedCategoryIds: state.tasks?.deletedCategoryIds || [],
          deletedTemplateIds: state.tasks?.deletedTemplateIds || [],
          categories: localCategories,
          templates: localTemplates,
          taskCompletionEvents: localTaskCompletionEvents,
          settings: state.tasks?.settings || {},
          productivity: state.productivity || {},
          analytics: state.tasks?.analytics || {},
          deletedTaskIds: mergedDeletedTaskIds,
        };
        if (serializeSyncPayload(localPayload) !== mergedStr) {
          applyingRemoteSnapshot = true;
          try {
            store.dispatch(setAll({
              items: mergedTasks,
              analytics: analyticsPayload,
              dailyIntentions: mergedDailyIntentions,
              deletedDailyIntentionIds: mergedDeletedDailyIntentionIdsList,
              dayActivities: mergedDayActivities,
              deletedDayActivityIds: mergedDeletedDayActivityIdsList,
              leisureActivities: mergedLeisureActivities,
              deletedLeisureActivityIds: mergedDeletedLeisureActivityIdsList,
              resolutions: mergedResolutions,
              deletedResolutionIds: mergedDeletedResolutionIdsList,
              deletedCategoryIds: mergedDeletedCategoryIdsList,
              deletedTemplateIds: mergedDeletedTemplateIdsList,
              categories: mergedCategories,
              templates: mergedTemplates,
              taskCompletionEvents: mergedTaskCompletionEvents,
              settings: settingsPayload,
            }));
            store.dispatch(setAllProductivity(productiveSettings));
          } finally {
            applyingRemoteSnapshot = false;
            observedTaskSignatures = getCurrentTaskSignatures();
            knownTaskIds = new Set(mergedTasks.map((task) => task.id));
          }
          try {
            localStorage.setItem(localStateKey, JSON.stringify(mergedPayload));
          } catch (error) {
            // eslint-disable-next-line no-console
            console.error("Failed to persist synced user data locally", error);
          }
        }
        if (mergedStr !== lastServerPayload) scheduleWrite(mergedPayload);
        try {
          localStorage.setItem(
            serverStateKey,
            JSON.stringify({ tasks: tasksPayload }),
          );
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error("Failed to persist the latest synced task snapshot", error);
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("Error merging local and server state", e);
      }
    }, (error) => {
      // eslint-disable-next-line no-console
      console.error("Failed to sync user state from Firestore", error);
    });

    const unsubscribeStore = store.subscribe(() => {
      try {
        let state = store.getState() as any;
        let localTasks: Task[] = state.tasks?.items || [];
        if (applyingRemoteSnapshot) {
          observedTaskSignatures = getCurrentTaskSignatures();
          return;
        }
        const currentSignatures = getCurrentTaskSignatures();
        const changedTaskIds = Array.from(currentSignatures.keys()).filter(
          (id) => observedTaskSignatures.get(id) !== currentSignatures.get(id),
        );
        observedTaskSignatures = currentSignatures;
        for (const id of changedTaskIds) dirtyTaskIds.add(id);
        if (changedTaskIds.length) {
          const previousTaskUpdates = localTasks
            .filter((task) => changedTaskIds.includes(task.id))
            .map((task) => Date.parse(task.updatedAt || ""))
            .filter(Number.isFinite);
          const updatedAt = new Date(
            Math.max(Date.now(), ...previousTaskUpdates.map((time) => time + 1)),
          ).toISOString();
          store.dispatch(setTaskUpdatedAt({ ids: changedTaskIds, updatedAt }));
          state = store.getState() as any;
          localTasks = state.tasks?.items || [];
        }
        const currentTaskIds = new Set<string>(
          localTasks
            .map((task) => task?.id)
            .filter((id: unknown): id is string => typeof id === "string"),
        );
        for (const id of knownTaskIds) {
          if (!currentTaskIds.has(id)) deletedTaskIds.add(id);
        }
        knownTaskIds = currentTaskIds;
        persistDeletedTaskIds();

        const payload: SyncPayload = {
          tasks: localTasks.filter((task) => !deletedTaskIds.has(task?.id)),
          dailyIntentions: state.tasks?.dailyIntentions || [],
          deletedDailyIntentionIds:
            state.tasks?.deletedDailyIntentionIds || [],
          dayActivities: state.tasks?.dayActivities || [],
          deletedDayActivityIds:
            state.tasks?.deletedDayActivityIds || [],
          leisureActivities: state.tasks?.leisureActivities || [],
          deletedLeisureActivityIds:
            state.tasks?.deletedLeisureActivityIds || [],
          resolutions: state.tasks?.resolutions || [],
          deletedResolutionIds: state.tasks?.deletedResolutionIds || [],
          categories: state.tasks?.categories || [],
          templates: state.tasks?.templates || [],
          taskCompletionEvents: state.tasks?.taskCompletionEvents || [],
          deletedCategoryIds: state.tasks?.deletedCategoryIds || [],
          deletedTemplateIds: state.tasks?.deletedTemplateIds || [],
          settings: state.tasks?.settings || {},
          productivity: state.productivity || {},
          analytics: state.tasks?.analytics || {},
          deletedTaskIds: Array.from(deletedTaskIds).sort(),
        };
        try {
          localStorage.setItem(localStateKey, JSON.stringify(payload));
        } catch (error) {
          // eslint-disable-next-line no-console
          console.error("Failed to persist user data locally", error);
        }
        if (serializeSyncPayload(payload) !== lastServerPayload) {
          scheduleWrite(payload);
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("Failed to prepare Firestore sync payload", e);
      }
    });
    const state = store.getState() as any;
    scheduleWrite({
      tasks: (state.tasks?.items || []).filter(
        (task: Task) => !deletedTaskIds.has(task?.id),
      ),
      dailyIntentions: state.tasks?.dailyIntentions || [],
      deletedDailyIntentionIds:
        state.tasks?.deletedDailyIntentionIds || [],
      dayActivities: state.tasks?.dayActivities || [],
      deletedDayActivityIds:
        state.tasks?.deletedDayActivityIds || [],
      leisureActivities: state.tasks?.leisureActivities || [],
      deletedLeisureActivityIds:
        state.tasks?.deletedLeisureActivityIds || [],
      resolutions: state.tasks?.resolutions || [],
      deletedResolutionIds: state.tasks?.deletedResolutionIds || [],
      categories: state.tasks?.categories || [],
      templates: state.tasks?.templates || [],
      taskCompletionEvents: state.tasks?.taskCompletionEvents || [],
      deletedCategoryIds: state.tasks?.deletedCategoryIds || [],
      deletedTemplateIds: state.tasks?.deletedTemplateIds || [],
      settings: state.tasks?.settings || {},
      productivity: state.productivity || {},
      analytics: state.tasks?.analytics || {},
      deletedTaskIds: Array.from(deletedTaskIds).sort(),
    });
    stopUserSync = () => {
      if (writeTimer) clearTimeout(writeTimer);
      unsubscribeSnapshot();
      unsubscribeStore();
    };
  });

  return () => {
    stopUserSync?.();
    unsubscribeAuth();
  };
}

export { auth, db };

// Helpers for UI actions
export async function signUpWithEmail(email: string, password: string) {
  const res = await createUserWithEmailAndPassword(auth, email, password);
  try {
    // set a sensible displayName (use local-part of email)
    const local = email.split("@")[0];
    await updateProfile(res.user, { displayName: local });
  } catch (e) {
    // ignore profile update errors
  }
  return res;
}

export async function signInWithEmail(email: string, password: string) {
  return signInWithEmailAndPassword(auth, email, password);
}

export async function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider);
}

export function signOutUser() {
  return signOut(auth);
}
