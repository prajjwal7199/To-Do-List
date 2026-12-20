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
import { setAll } from "./redux/slices/tasksSlice";
import { setAllProductivity } from "./redux/slices/productivitySlice";
import type { DailyIntention, ProductivitySettings, Task } from "./types";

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

function serializeSyncPayload(payload: SyncPayload): string {
  const normalize = (value: any): any => {
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === "object") {
      return Object.keys(value)
        .sort()
        .reduce<Record<string, unknown>>((result, key) => {
          result[key] = normalize(value[key]);
          return result;
        }, {});
    }
    return value;
  };

  return JSON.stringify(normalize({
    ...payload,
    tasks: [...payload.tasks].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    dailyIntentions: [...payload.dailyIntentions].sort((left, right) =>
      String(left?.id ?? "").localeCompare(String(right?.id ?? "")),
    ),
    deletedDailyIntentionIds: [...payload.deletedDailyIntentionIds].sort(),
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
      }));
      store.dispatch(setAllProductivity(emptyProductivity));
    }
    activeUid = uid;

    const docRef = doc(db, "users", uid);
    const localStateKey = `todo_state_v1_${uid}`;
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
          }));
          store.dispatch(setAllProductivity(productivity));
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to restore locally saved user data", error);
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

    const mergeAndWritePayload = async (payload: SyncPayload) =>
      runTransaction(db, async (transaction) => {
        const snapshot = await transaction.get(docRef);
        const remote = snapshot.data() || {};
        const tombstones = new Set<string>(payload.deletedTaskIds);
        const deletedDailyIntentionIds = new Set<string>(
          payload.deletedDailyIntentionIds,
        );
        if (Array.isArray(remote.deletedTaskIds)) {
          for (const id of remote.deletedTaskIds) {
            if (typeof id === "string") tombstones.add(id);
          }
        }
        for (const id of getDeletedDailyIntentionIds(
          remote.deletedDailyIntentionIds,
        )) {
          deletedDailyIntentionIds.add(id);
        }

        const remoteTasks = getTasks(remote.tasks);
        const tasksById = new Map<string, Task>();
        for (const task of remoteTasks) {
          if (task?.id && !tombstones.has(task.id)) {
            tasksById.set(task.id, task);
          }
        }
        for (const task of payload.tasks) {
          if (task?.id && !tombstones.has(task.id)) {
            tasksById.set(task.id, task);
          }
        }
        const intentionsById = new Map<string, DailyIntention>();
        for (const intention of getDailyIntentions(remote.dailyIntentions)) {
          if (!deletedDailyIntentionIds.has(intention.id))
            intentionsById.set(intention.id, intention);
        }
        for (const intention of payload.dailyIntentions) {
          if (!deletedDailyIntentionIds.has(intention.id))
            intentionsById.set(intention.id, intention);
        }

        const committedPayload: SyncPayload = {
          ...payload,
          tasks: Array.from(tasksById.values()),
          dailyIntentions: Array.from(intentionsById.values()),
          deletedDailyIntentionIds: Array.from(
            deletedDailyIntentionIds,
          ).sort(),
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
      writeInFlight = true;
      try {
        const committedPayload = await mergeAndWritePayload(payload);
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
      for (const id of remoteDeletedTaskIds) deletedTaskIds.add(id);
      persistDeletedTaskIds();

      const tasksPayload = getTasks(data.tasks);
      const dailyIntentionsPayload = getDailyIntentions(data.dailyIntentions);
      const productivityPayload = data.productivity || {};
      const remotePayload: SyncPayload = {
        tasks: tasksPayload,
        dailyIntentions: dailyIntentionsPayload,
        deletedDailyIntentionIds: remoteDeletedDailyIntentionIds,
        productivity: productivityPayload,
        analytics: data.analytics || {},
        deletedTaskIds: remoteDeletedTaskIds,
      };
      lastServerPayload = serializeSyncPayload(remotePayload);

      // Merge server tasks with local tasks by id to avoid accidental
      // overwrites where the server payload may be missing recently
      // created local tasks (e.g. multi-tab races or transient writes).
      try {
        const state = store.getState() as any;
        const localTasks: Task[] = state.tasks?.items || [];
        const localDailyIntentions: DailyIntention[] =
          state.tasks?.dailyIntentions || [];
        const mergedDeletedDailyIntentionIds = new Set<string>(
          remoteDeletedDailyIntentionIds,
        );
        for (const id of state.tasks?.deletedDailyIntentionIds || [])
          mergedDeletedDailyIntentionIds.add(id);
        const analyticsPayload = data.analytics || state.tasks?.analytics || {};

        const map = new Map<string, Task>();
        for (const s of tasksPayload) {
          if (!s || !s.id || deletedTaskIds.has(s.id)) continue;
          map.set(s.id, s);
        }
        // overlay local items so local wins
        for (const t of localTasks) {
          if (t && t.id && !deletedTaskIds.has(t.id)) map.set(t.id, t);
        }

        const mergedTasks = Array.from(map.values());
        const mergedDeletedTaskIds = Array.from(deletedTaskIds).sort();
        const intentionsById = new Map<string, DailyIntention>();
        for (const intention of dailyIntentionsPayload) {
          if (!mergedDeletedDailyIntentionIds.has(intention.id))
            intentionsById.set(intention.id, intention);
        }
        for (const intention of localDailyIntentions) {
          if (!mergedDeletedDailyIntentionIds.has(intention.id))
            intentionsById.set(intention.id, intention);
        }
        const mergedDailyIntentions = Array.from(intentionsById.values());
        const mergedDeletedDailyIntentionIdsList = Array.from(
          mergedDeletedDailyIntentionIds,
        ).sort();

        const mergedPayload: SyncPayload = {
          tasks: mergedTasks,
          dailyIntentions: mergedDailyIntentions,
          deletedDailyIntentionIds: mergedDeletedDailyIntentionIdsList,
          productivity: productivityPayload,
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
          productivity: state.productivity || {},
          analytics: state.tasks?.analytics || {},
          deletedTaskIds: mergedDeletedTaskIds,
        };
        if (serializeSyncPayload(localPayload) !== mergedStr) {
          store.dispatch(setAll({
            items: mergedTasks,
            analytics: analyticsPayload,
            dailyIntentions: mergedDailyIntentions,
            deletedDailyIntentionIds: mergedDeletedDailyIntentionIdsList,
          }));
          store.dispatch(setAllProductivity(productivityPayload));
        }
        if (mergedStr !== lastServerPayload) scheduleWrite(mergedPayload);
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
        const state = store.getState() as any;
        const localTasks: Task[] = state.tasks?.items || [];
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
