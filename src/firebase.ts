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
import { getFirestore, doc, setDoc, onSnapshot } from "firebase/firestore";
import type { Store } from "@reduxjs/toolkit";
import { setAll } from "./redux/slices/tasksSlice";
import { setAllProductivity } from "./redux/slices/productivitySlice";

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

// Start anonymous auth and sync the store with Firestore document `users/{uid}`
export async function startSync(store: Store) {
  // If Firebase config is missing (e.g. env vars not set), skip auth and syncing.
  const hasKey = !!firebaseConfig.apiKey && !!firebaseConfig.projectId;
  if (!hasKey) {
    // helpful developer message to guide setup
    // eslint-disable-next-line no-console
    console.warn(
      "Firebase config missing or incomplete. Skipping Firestore sync.\n" +
        "Make sure to set VITE_FIREBASE_API_KEY and VITE_FIREBASE_PROJECT_ID in your .env file as described in the README.",
    );
    return;
  }

  // Do not perform anonymous sign-in. Application requires explicit user sign-up/sign-in.

  onAuthStateChanged(auth, (user: User | null) => {
    if (!user) {
      // eslint-disable-next-line no-console
      console.log("onAuthStateChanged: no user signed in");
      return;
    }
    const uid = user.uid;
    const docRef = doc(db, "users", uid);
    // eslint-disable-next-line no-console
    console.log(`onAuthStateChanged: signed-in uid=${uid}, doc=users/${uid}`);

    // Track last server payload to avoid read/write loops
    let lastServerPayload = "";
    // Track time (ms) of last local mutation so we can prefer local
    // deletes/edits over older server snapshots.
    let lastLocalUpdate = 0;

    // Listen for remote changes and update Redux only when remote differs
    onSnapshot(docRef, (snapshot) => {
      const data = snapshot.data();
      if (!data) return;

      const tasksPayload = data.tasks
        ? Array.isArray(data.tasks)
          ? data.tasks
          : data.tasks.items || []
        : [];
      const productivityPayload = data.productivity || {};

      // Merge server tasks with local tasks by id to avoid accidental
      // overwrites where the server payload may be missing recently
      // created local tasks (e.g. multi-tab races or transient writes).
      try {
        const state = store.getState() as any;
        const localTasks: any[] = state.tasks?.items || [];

        // Track local mutation time to prefer recent local deletes/edits
        // over slightly older server snapshots coming in via onSnapshot.
        // `lastLocalUpdate` is updated below in the store subscriber.
        // When a server task is not present locally but was created before
        // our last local update, treat it as deleted locally and ignore it.
        const map = new Map<string, any>();
        for (const s of (tasksPayload as any[])) {
          if (!s || !s.id) continue;
          // if server-only task (not present locally) and it's older than
          // our last local update, skip it to avoid resurrecting deleted tasks
          const locallyPresent = localTasks.some((t) => t && t.id === s.id);
          if (!locallyPresent && lastLocalUpdate && s.createdAt) {
            const createdMs = Date.parse(s.createdAt);
            if (!isNaN(createdMs) && createdMs < lastLocalUpdate) {
              continue;
            }
          }
          map.set(s.id, s);
        }
        // overlay local items so local wins
        for (const t of localTasks) if (t && t.id) map.set(t.id, t);

        const mergedTasks = Array.from(map.values());

        const mergedPayload = {
          tasks: mergedTasks,
          productivity: productivityPayload,
        };

        const mergedStr = JSON.stringify(mergedPayload);

        // if merged payload equals last known server payload, no-op
        if (mergedStr === lastServerPayload) return;
        lastServerPayload = mergedStr;

        // Only update Redux if local state differs from merged server+local
        const localPayload = {
          tasks: localTasks,
          productivity: state.productivity || {},
        };
        const localStr = JSON.stringify(localPayload);
        if (localStr !== mergedStr) {
          store.dispatch(setAll(mergedTasks));
          store.dispatch(setAllProductivity(productivityPayload));
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error("Error merging local and server state", e);
      }
    });

    // Persist local changes back to Firestore if they differ from last server payload.
    // Use a debounce to avoid rapid write loops on transient state changes.
    let writeTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleWrite = (payload: any, payloadStr: string) => {
      if (writeTimer) clearTimeout(writeTimer);
      writeTimer = setTimeout(() => {
        writeTimer = null;
        // optimistic update of lastServerPayload to avoid immediate loop
        lastServerPayload = payloadStr;
        try {
          const cleaned = JSON.parse(JSON.stringify(payload));
          setDoc(docRef, cleaned).catch((err) => {
            // eslint-disable-next-line no-console
            console.error("Failed to write user state to Firestore", err);
          });
        } catch (err) {
          // eslint-disable-next-line no-console
          console.error("Failed to prepare user state for Firestore", err);
        }
      }, 300);
    };

    store.subscribe(() => {
      try {
        const state = store.getState() as any;
        const payload = {
          tasks: state.tasks?.items || [],
          productivity: state.productivity || {},
        };
        const payloadStr = JSON.stringify(payload);
        // record this local change time so server snapshots older than
        // this will not resurrect tasks we've deleted locally
        lastLocalUpdate = Date.now();
        if (payloadStr === lastServerPayload) return;
        scheduleWrite(payload, payloadStr);
      } catch (e) {
        // ignore
      }
    });
  });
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
