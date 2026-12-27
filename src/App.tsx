import React, { useEffect, useMemo, useRef, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "./firebase";
import SignInPage from "./components/SignInPage";
import {
  Box,
  Button,
  Container,
  CssBaseline,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  InputBase,
  LinearProgress,
  Paper,
  ThemeProvider,
  Tooltip,
  Typography,
} from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { processRecurring, unlockTask } from "./redux/slices/tasksSlice";
import TaskAltRoundedIcon from "@mui/icons-material/TaskAltRounded";
import CalendarMonthRoundedIcon from "@mui/icons-material/CalendarMonthRounded";
import GridViewRoundedIcon from "@mui/icons-material/GridViewRounded";
import InsightsRoundedIcon from "@mui/icons-material/InsightsRounded";
import EventAvailableRoundedIcon from "@mui/icons-material/EventAvailableRounded";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import SellOutlinedIcon from "@mui/icons-material/SellOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import LightModeRoundedIcon from "@mui/icons-material/LightModeRounded";
import DarkModeRoundedIcon from "@mui/icons-material/DarkModeRounded";
import FullscreenRoundedIcon from "@mui/icons-material/FullscreenRounded";
import FullscreenExitRoundedIcon from "@mui/icons-material/FullscreenExitRounded";
import AppsRoundedIcon from "@mui/icons-material/AppsRounded";
import LocalFireDepartmentRoundedIcon from "@mui/icons-material/LocalFireDepartmentRounded";
import TimelineRoundedIcon from "@mui/icons-material/TimelineRounded";
import EmojiEventsRoundedIcon from "@mui/icons-material/EmojiEventsRounded";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import DateTaskList from "./components/DateTaskList";
import DayTracker from "./components/DayTracker";
import LeisureActivities from "./components/LeisureActivities";
import Backlog from "./components/Backlog";
import TaskBucket from "./components/TaskBucket";
import ProductivityMeter from "./components/ProductivityMeter";
import HistoryView from "./components/HistoryView";
import SummaryPanel from "./components/SummaryPanel";
import ScheduleTasks from "./components/ScheduleTasks";
import CalendarView from "./components/CalendarView";
import AnalyticsDashboard from "./components/AnalyticsDashboard";
import EisenhowerMatrix from "./components/EisenhowerMatrix";
import CategoryManager from "./components/CategoryManager";
import Resolutions from "./components/Resolutions";
import { format } from "date-fns";
import { getTheme } from "./theme";
import type { Task } from "./types";
import type { RootState } from "./redux/store";
import { getStreakStatus } from "./utils/streaks";
import AuthButton from "./components/AuthButton";
import CommandPalette, { type CommandAction } from "./components/CommandPalette";

type View =
  | "tasks"
  | "history"
  | "schedule"
  | "backlog"
  | "calendar"
  | "analytics"
  | "matrix"
  | "categories";
type MyDayMode = "overview" | "tracker" | "resolutions";

const navigation: {
  id: View;
  label: string;
  icon: React.ReactNode;
  group: "PLAN" | "REVIEW";
}[] = [
  { id: "tasks", label: "My day", icon: <TaskAltRoundedIcon />, group: "PLAN" },
  { id: "calendar", label: "Calendar", icon: <CalendarMonthRoundedIcon />, group: "PLAN" },
  { id: "schedule", label: "Schedule", icon: <EventAvailableRoundedIcon />, group: "PLAN" },
  { id: "matrix", label: "Priority matrix", icon: <GridViewRoundedIcon />, group: "PLAN" },
  { id: "backlog", label: "Backlog", icon: <Inventory2OutlinedIcon />, group: "PLAN" },
  { id: "analytics", label: "Insights", icon: <InsightsRoundedIcon />, group: "REVIEW" },
  { id: "history", label: "History", icon: <HistoryRoundedIcon />, group: "REVIEW" },
  { id: "categories", label: "Categories", icon: <SellOutlinedIcon />, group: "REVIEW" },
];

const viewCopy: Record<View, { title: string; description: string }> = {
  tasks: { title: "Your day, in focus.", description: "Make room for what matters today." },
  calendar: { title: "See the bigger picture.", description: "Your plans, laid out across the calendar." },
  schedule: { title: "Shape your schedule.", description: "Give your tasks a time and a place." },
  matrix: { title: "Choose what matters.", description: "Sort priorities by urgency and impact." },
  backlog: { title: "Ideas for later.", description: "Keep long-term tasks out of today’s way." },
  analytics: { title: "Progress, made visible.", description: "A thoughtful look at how you’re moving forward." },
  history: { title: "Look how far you’ve come.", description: "A record of the things you’ve completed." },
  categories: { title: "Make it yours.", description: "Organize your work with personal categories." },
};

function NavigationButton({
  item,
  selected,
  onClick,
  compact = false,
}: {
  item: (typeof navigation)[number];
  selected: boolean;
  onClick: () => void;
  compact?: boolean;
}) {
  return (
    <Button
      onClick={onClick}
      aria-current={selected ? "page" : undefined}
      startIcon={item.icon}
      sx={{
        justifyContent: "flex-start",
        minWidth: compact ? "auto" : 0,
        px: compact ? 1.5 : 1.75,
        py: 1.15,
        borderRadius: 2.5,
        whiteSpace: "nowrap",
        color: selected ? "primary.main" : "text.secondary",
        bgcolor: selected ? "rgba(98,87,217,0.10)" : "transparent",
        fontWeight: selected ? 700 : 550,
        "& .MuiButton-startIcon": { mr: compact ? 0.8 : 1.5 },
        "& .MuiSvgIcon-root": { fontSize: 20 },
        "&:hover": { bgcolor: selected ? "rgba(98,87,217,0.14)" : "action.hover" },
      }}
    >
      {item.label}
    </Button>
  );
}

type PipMood =
  | "ready"
  | "depressed"
  | "sad"
  | "content"
  | "happy"
  | "fired"
  | "frustrated";

const pipMoodStyles: Record<
  PipMood,
  {
    start: string;
    end: string;
    leaf: string;
    browLeft: string;
    browRight: string;
    mouth: string;
  }
> = {
  ready: {
    start: "#A99FFF",
    end: "#6D86D9",
    leaf: "#68B99E",
    browLeft: "M22 30 Q25 29 28 30",
    browRight: "M36 30 Q39 29 42 30",
    mouth: "M28 40 Q32 42 36 40",
  },
  depressed: {
    start: "#8992AA",
    end: "#58657F",
    leaf: "#596B76",
    browLeft: "M22 31 Q25 29 28 31",
    browRight: "M36 31 Q39 29 42 31",
    mouth: "M25 42 Q32 35 39 42",
  },
  sad: {
    start: "#8CC6DF",
    end: "#568DB8",
    leaf: "#63A99B",
    browLeft: "M22 30 Q25 30 28 32",
    browRight: "M36 32 Q39 30 42 30",
    mouth: "M26 42 Q32 38 38 42",
  },
  content: {
    start: "#8CE0CB",
    end: "#38A990",
    leaf: "#58AE8D",
    browLeft: "M22 30 Q25 29 28 30",
    browRight: "M36 30 Q39 29 42 30",
    mouth: "M26 40 Q32 44 38 40",
  },
  happy: {
    start: "#FFD274",
    end: "#F29B55",
    leaf: "#D68B55",
    browLeft: "M22 29 Q25 27 28 29",
    browRight: "M36 29 Q39 27 42 29",
    mouth: "M25 39 Q32 47 39 39",
  },
  fired: {
    start: "#FFC45C",
    end: "#FF654D",
    leaf: "#E36C4F",
    browLeft: "M22 28 Q25 25 28 28",
    browRight: "M36 28 Q39 25 42 28",
    mouth: "M24 38 Q32 50 40 38",
  },
  frustrated: {
    start: "#ED8E75",
    end: "#BA5257",
    leaf: "#BD6256",
    browLeft: "M22 31 Q25 27 28 29",
    browRight: "M36 29 Q39 27 42 31",
    mouth: "M25 42 Q32 35 39 42",
  },
};

const pipMoodLabels: Record<PipMood, string> = {
  ready: "READY",
  depressed: "DEPRESSED",
  sad: "SAD",
  content: "CONTENT",
  happy: "HAPPY",
  fired: "ON FIRE",
  frustrated: "LATE-DAY PRESSURE",
};

function PipCompanion({ mood }: { mood: PipMood }) {
  const reduceMotion = useReducedMotion();
  const moodStyles = pipMoodStyles[mood];
  const isFired = mood === "fired";
  const isPressured = mood === "frustrated";

  return (
    <motion.div
      className="pip-character"
      aria-hidden="true"
      animate={
        reduceMotion
          ? undefined
          : isFired
            ? { y: [0, -5, 0], rotate: [0, -4, 4, 0], scale: [1, 1.08, 1] }
            : isPressured
              ? { x: [0, -1.5, 1.5, 0], rotate: [0, -2, 2, 0] }
              : { y: [0, -3, 0], rotate: [0, 1, 0] }
      }
      transition={
        reduceMotion
          ? undefined
          : {
              duration: isFired ? 1.2 : isPressured ? 1.8 : 3.2,
              repeat: Infinity,
              ease: "easeInOut",
            }
      }
    >
      <svg viewBox="0 0 64 64" width="54" height="54" role="presentation">
        <defs>
          <linearGradient id="pip-fill" x1="0" x2="1" y1="0" y2="1">
            <stop
              offset="0%"
              stopColor={moodStyles.start}
              style={{ transition: "stop-color 500ms ease" }}
            />
            <stop
              offset="100%"
              stopColor={moodStyles.end}
              style={{ transition: "stop-color 500ms ease" }}
            />
          </linearGradient>
        </defs>
        {(isFired || isPressured) && (
          <>
            <motion.path
              d="M9 30c-4-4 2-7 0-12 7 5 5 8 9 10-2 2-2 4-1 6H9c-2-1-2-3 0-4Z"
              fill={isFired ? "#FF8758" : "#D96D61"}
              initial={false}
              animate={
                reduceMotion
                  ? { opacity: 0.8 }
                  : { opacity: [0.55, 1, 0.65], y: [0, -2, 0] }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.75, repeat: Infinity, ease: "easeInOut" }
              }
            />
            <motion.path
              d="M55 29c4-4-2-7 0-12-7 5-5 8-9 10 2 2 2 4 1 6h8c2-1 2-3 0-4Z"
              fill={isFired ? "#FFC85B" : "#EF967B"}
              initial={false}
              animate={
                reduceMotion
                  ? { opacity: 0.8 }
                  : { opacity: [1, 0.55, 0.85], y: [-2, 0, -1] }
              }
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { duration: 0.9, repeat: Infinity, ease: "easeInOut" }
              }
            />
          </>
        )}
        <path
          d="M32 12c-12 0-22 8-22 20 0 11 8 20 22 20s22-9 22-20c0-12-10-20-22-20Z"
          fill="url(#pip-fill)"
        />
        <path
          d="M31 14c-1-6 2-10 8-11-1 6-4 9-8 11Z"
          fill={moodStyles.leaf}
          style={{ transition: "fill 500ms ease" }}
        />
        <path
          d={moodStyles.browLeft}
          fill="none"
          stroke="#292749"
          strokeLinecap="round"
          strokeWidth="1.5"
        />
        <path
          d={moodStyles.browRight}
          fill="none"
          stroke="#292749"
          strokeLinecap="round"
          strokeWidth="1.5"
        />
        <circle cx="25" cy="33" r="2" fill="#292749" />
        <circle cx="39" cy="33" r="2" fill="#292749" />
        <circle cx="19" cy="38" r="2.5" fill="#F2A5B9" opacity=".8" />
        <circle cx="45" cy="38" r="2.5" fill="#F2A5B9" opacity=".8" />
        <path
          d={moodStyles.mouth}
          fill="none"
          stroke="#292749"
          strokeLinecap="round"
          strokeWidth="2"
        />
        {isFired && (
          <path d="m52 8 1.4 3.6L57 13l-3.6 1.4L52 18l-1.4-3.6L47 13l3.6-1.4L52 8Z" fill="#F1BD61" />
        )}
      </svg>
    </motion.div>
  );
}

export default function App() {
  const [dark, setDark] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const [currentTime, setCurrentTime] = useState(() => new Date());
  const [view, setView] = useState<View>("tasks");
  const [myDayMode, setMyDayMode] = useState<MyDayMode>("overview");
  const [bucketOpen, setBucketOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const dispatch = useDispatch();
  const reduceMotion = useReducedMotion();
  const theme = useMemo(() => getTheme(dark ? "dark" : "light"), [dark]);

  const rawTasks = useSelector(
    (state: { tasks?: { items?: unknown } }) => state.tasks?.items ?? [],
  );
  const streaks = useSelector((state: RootState) => state.tasks.analytics.streaks);
  const streakStatus = getStreakStatus(streaks);
  const tasks: Task[] = Array.isArray(rawTasks)
    ? (rawTasks as Task[])
    : Object.values(rawTasks as Record<string, Task>);
  const selectedDayTasks = tasks.filter((task) => task.date === date);
  const completedToday = selectedDayTasks.filter((task) => task.completed).length;
  const dailyProgress = selectedDayTasks.length
    ? Math.round((completedToday / selectedDayTasks.length) * 100)
    : 0;
  const currentMinutes =
    currentTime.getHours() * 60 + currentTime.getMinutes();
  const selectedDateIsToday = date === format(currentTime, "yyyy-MM-dd");
  const dayProgress = Math.max(0, Math.min(1, (currentMinutes - 480) / 840));
  const taskProgress = selectedDayTasks.length
    ? completedToday / selectedDayTasks.length
    : 0;
  const progressGap =
    selectedDateIsToday && selectedDayTasks.length
      ? Math.max(0, dayProgress - taskProgress)
      : 0;
  const basePipMood: PipMood =
    selectedDayTasks.length === 0
      ? "ready"
      : dailyProgress < 20
        ? "depressed"
        : dailyProgress < 40
          ? "sad"
          : dailyProgress < 60
            ? "content"
            : dailyProgress < 80
              ? "happy"
              : "fired";
  const pipMood: PipMood =
    selectedDateIsToday && currentMinutes >= 17 * 60 && progressGap >= 0.5
      ? "frustrated"
      : basePipMood;
  const pipMessage =
    selectedDayTasks.length === 0
      ? "Ready when you are. Small steps count."
      : pipMood === "frustrated"
        ? "The day is getting away from us. Pick one small win or reschedule the rest."
        : selectedDateIsToday && progressGap >= 0.3
          ? "Task progress is behind the day. Let's choose one small win to reset the pace."
          : selectedDateIsToday && progressGap >= 0.12
            ? "A gentle nudge: time is passing, but there's still room to find your rhythm."
            : pipMood === "depressed"
              ? "A lot is still on the list. Let's make the next step tiny."
              : pipMood === "sad"
                ? "A little behind, but one task can start a new rhythm."
                : pipMood === "content"
                  ? "Nice steady progress. Pip is happy with this pace."
                  : pipMood === "happy"
                    ? "You're finding your flow. Keep that lovely momentum."
                    : pipMood === "fired"
                      ? "Look at you go! Pip is practically glowing."
                      : "Ready when you are. Small steps count.";

  useEffect(() => {
    const updateTime = () => setCurrentTime(new Date());
    const timer = window.setInterval(updateTime, 60_000);
    window.addEventListener("focus", updateTime);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", updateTime);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const selectView = (nextView: View) => {
    setView(nextView);
    if (nextView !== "tasks") setMyDayMode("overview");
    if (nextView !== "tasks") setFocusMode(false);
  };

  useEffect(() => {
    dispatch(processRecurring());
  }, [dispatch, tasks]);

  useEffect(() => {
    const announceUnlock = (title: string) => {
      if (!("speechSynthesis" in window)) return;
      const utterance = new SpeechSynthesisUtterance(
        `Time's up. The task "${title}" is available now.`,
      );
      utterance.lang = "en-US";
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(utterance);
    };

    const notifyUnlock = (title: string) => {
      if (!("Notification" in window)) return;
      if (Notification.permission === "granted") {
        new Notification("Task available", { body: title });
      } else if (Notification.permission === "default") {
        void Notification.requestPermission().then((permission) => {
          if (permission === "granted") {
            new Notification("Task available", { body: title });
          }
        });
      }
    };

    const id = window.setInterval(() => {
      const now = Date.now();
      for (const task of tasks) {
        if (task.availableAt && Date.parse(task.availableAt) <= now) {
          dispatch(unlockTask(task.id));
          announceUnlock(task.title);
          notifyUnlock(task.title);
        }
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [tasks, dispatch]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
        return;
      }
      const target = event.target as HTMLElement | null;
      const typing = target?.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName ?? "");
      if (event.key === "/" && !typing) {
        event.preventDefault();
        searchRef.current?.focus();
      }
      if (event.key === "Escape" && document.activeElement === searchRef.current) {
        setSearch("");
        searchRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, []);

  if (!authReady) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <Box
          role="status"
          sx={{
            minHeight: "100vh",
            display: "grid",
            placeItems: "center",
            color: "text.secondary",
            bgcolor: "background.default",
          }}
        >
          <Typography variant="body2">Preparing your workspace…</Typography>
        </Box>
      </ThemeProvider>
    );
  }
  if (!user) {
    return (
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <SignInPage />
      </ThemeProvider>
    );
  }

  const currentView =
    view === "tasks" && myDayMode === "tracker"
      ? { title: "Your day, in flow.", description: "See the shape of your day, beyond the task list." }
      : view === "tasks" && myDayMode === "resolutions"
        ? { title: "Promises to yourself.", description: "Build meaningful streaks, one day at a time." }
        : viewCopy[view];
  const commandActions: CommandAction[] = [
    ...navigation.map((item) => ({
      id: `view-${item.id}`,
      label: item.label,
      detail: `Go to ${item.label}`,
      icon: item.icon,
      run: () => selectView(item.id),
    })),
    {
      id: "search",
      label: "Search tasks",
      detail: "Jump to task search",
      icon: <SearchRoundedIcon />,
      run: () => searchRef.current?.focus(),
    },
    {
      id: "focus",
      label: focusMode ? "Exit focus mode" : "Enter focus mode",
      detail: "Expand the task list and hide distractions",
      icon: focusMode ? <FullscreenExitRoundedIcon /> : <FullscreenRoundedIcon />,
      run: () => {
        setView("tasks");
        setFocusMode((active) => !active);
      },
    },
    {
      id: "appearance",
      label: `Switch to ${dark ? "light" : "dark"} appearance`,
      detail: "Change the workspace theme",
      icon: dark ? <LightModeRoundedIcon /> : <DarkModeRoundedIcon />,
      run: () => setDark((active) => !active),
    },
    {
      id: "task-bucket",
      label: "Open task bucket",
      detail: "Browse reusable tasks",
      icon: <Inventory2OutlinedIcon />,
      run: () => setBucketOpen(true),
    },
  ];

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <LocalizationProvider dateAdapter={AdapterDateFns}>
        <Box className="app-shell" sx={{ minHeight: "100vh", color: "text.primary" }}>
          <Box
            component="aside"
            className="desktop-sidebar"
            sx={{
              width: 252,
              flexShrink: 0,
              position: "sticky",
              top: 0,
              height: "100vh",
              display: { xs: "none", md: focusMode ? "none" : "flex" },
              flexDirection: "column",
              px: 2,
              py: 3,
              borderRight: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1.25, px: 1.2, mb: 4 }}>
              <Box className="brand-mark">
                <TaskAltRoundedIcon />
              </Box>
              <Box>
                <Typography sx={{ fontWeight: 800, letterSpacing: "-0.04em", lineHeight: 1.1 }}>
                  daymark
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  A little more in flow
                </Typography>
              </Box>
            </Box>

            {(["PLAN", "REVIEW"] as const).map((group) => (
              <Box key={group} sx={{ mb: 2.5 }}>
                <Typography
                  variant="overline"
                  sx={{ px: 1.75, color: "text.disabled", fontSize: 10, fontWeight: 800, letterSpacing: "0.12em" }}
                >
                  {group === "PLAN" ? "YOUR SPACE" : "REFLECT"}
                </Typography>
                <Box component="nav" aria-label={group === "PLAN" ? "Workspace" : "Reflection"} sx={{ display: "grid", gap: 0.35, mt: 0.6 }}>
                  {navigation.filter((item) => item.group === group).map((item) => (
                    <NavigationButton key={item.id} item={item} selected={view === item.id} onClick={() => selectView(item.id)} />
                  ))}
                </Box>
              </Box>
            ))}

            <Box sx={{ mt: "auto", px: 0.6 }}>
              <Paper className="sidebar-note" elevation={0} sx={{ p: 2, borderRadius: 3.5 }}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1.2 }}>
                  <PipCompanion mood={pipMood} />
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="caption" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: "0.08em" }}>
                      PIP · {pipMoodLabels[pipMood]}
                    </Typography>
                    <Typography role="status" aria-live="polite" variant="body2" sx={{ mt: 0.45, fontWeight: 650, lineHeight: 1.45 }}>
                      {pipMessage}
                    </Typography>
                  </Box>
                </Box>
                <LinearProgress
                  variant="determinate"
                  value={dailyProgress}
                  sx={{
                    mt: 1.5,
                    height: 5,
                    borderRadius: 99,
                    bgcolor: "rgba(98,87,217,0.12)",
                    "& .MuiLinearProgress-bar": {
                      borderRadius: 99,
                      background: "linear-gradient(90deg,#766be5,#65b9a2)",
                    },
                  }}
                />
                <Box sx={{ display: "flex", justifyContent: "space-between", mt: 0.6 }}>
                  <Typography variant="caption" color="text.secondary">
                    {completedToday} of {selectedDayTasks.length} complete
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                    {dailyProgress}%
                  </Typography>
                </Box>
              </Paper>
            </Box>
          </Box>

          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box
              component="header"
              className="topbar"
              sx={{
                position: "sticky",
                top: 0,
                zIndex: (t) => t.zIndex.appBar,
                display: "flex",
                alignItems: "center",
                gap: { xs: 0.5, sm: 2 },
                px: { xs: 1.5, sm: 3, lg: 5 },
                py: 1.4,
                borderBottom: "1px solid",
                borderColor: "divider",
                bgcolor: "background.default",
              }}
            >
              <Box sx={{ display: { xs: "flex", md: "none" }, alignItems: "center", gap: 1, mr: "auto" }}>
                <Box className="brand-mark brand-mark-small">
                  <TaskAltRoundedIcon />
                </Box>
                <Typography sx={{ fontWeight: 800, letterSpacing: "-0.04em" }}>daymark</Typography>
              </Box>
              <Box
                component="label"
                htmlFor="header-search"
                className="search-field"
                sx={{
                  display: { xs: "none", sm: "flex" },
                  alignItems: "center",
                  gap: 1,
                  px: 1.35,
                  py: 0.9,
                  width: "min(100%, 340px)",
                  border: "1px solid",
                  borderColor: "divider",
                  borderRadius: 2.5,
                  bgcolor: "background.paper",
                  transition: "border-color 160ms ease, box-shadow 160ms ease",
                }}
              >
                <SearchRoundedIcon fontSize="small" sx={{ color: "text.secondary" }} />
                <InputBase
                  id="header-search"
                  inputRef={searchRef}
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search your tasks"
                  inputProps={{ "aria-label": "Search tasks" }}
                  sx={{ flex: 1, fontSize: 13.5 }}
                />
                <Typography className="keyboard-hint" variant="caption">/</Typography>
              </Box>
              <Tooltip title="Open Command Center · Ctrl/⌘ K">
                <IconButton
                  aria-label="Open Command Center"
                  aria-keyshortcuts="Control+K Meta+K"
                  onClick={() => setCommandOpen(true)}
                  sx={{ color: "text.secondary", border: "1px solid", borderColor: "divider" }}
                >
                  <AppsRoundedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              {view === "tasks" && (
                <Tooltip title={focusMode ? "Exit focus mode" : "Focus on your tasks"}>
                  <IconButton
                    aria-label={focusMode ? "Exit focus mode" : "Enter focus mode"}
                    aria-pressed={focusMode}
                    onClick={() => setFocusMode((active) => !active)}
                    sx={{
                      display: { xs: "none", sm: "inline-flex" },
                      color: focusMode ? "primary.main" : "text.secondary",
                      border: "1px solid",
                      borderColor: focusMode ? "primary.main" : "divider",
                      bgcolor: focusMode ? "rgba(98,87,217,0.08)" : "transparent",
                    }}
                  >
                    {focusMode ? <FullscreenExitRoundedIcon fontSize="small" /> : <FullscreenRoundedIcon fontSize="small" />}
                  </IconButton>
                </Tooltip>
              )}
              <Tooltip
                title={
                  streakStatus.isExtendedToday
                    ? `${streakStatus.count} ${streakStatus.count === 1 ? "day" : "days"} in a row — today's streak is complete.`
                    : streakStatus.count > 0
                      ? `${streakStatus.count} ${streakStatus.count === 1 ? "day" : "days"} in a row. Complete one task today to keep it going.`
                      : "Complete one task today to start a streak."
                }
              >
                <Box
                  className={`streak-pill${streakStatus.isExtendedToday ? " is-lit" : ""}`}
                  role="status"
                  aria-live="polite"
                  aria-label={
                    streakStatus.isExtendedToday
                      ? `${streakStatus.count} day streak extended today`
                      : `${streakStatus.count} day streak. Complete a task today to extend it`
                  }
                  sx={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 0.55,
                    flexShrink: 0,
                    px: { xs: 0.85, sm: 1.1 },
                    py: 0.65,
                    border: "1px solid",
                    borderColor: "divider",
                    borderRadius: 99,
                    color: "text.secondary",
                    fontSize: 12,
                    fontWeight: 750,
                    fontVariantNumeric: "tabular-nums",
                    lineHeight: 1,
                    transition: "background-color 220ms ease, border-color 220ms ease",
                  }}
                >
                  <Box className="streak-flame" aria-hidden="true">
                    <LocalFireDepartmentRoundedIcon sx={{ fontSize: 18 }} />
                  </Box>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.span
                      key={streakStatus.count}
                      initial={reduceMotion ? false : { opacity: 0, y: 5, scale: 0.85 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={reduceMotion ? undefined : { opacity: 0, y: -5, scale: 0.85 }}
                      transition={{ duration: reduceMotion ? 0 : 0.18, ease: "easeOut" }}
                    >
                      {streakStatus.count}
                    </motion.span>
                  </AnimatePresence>
                  <Typography
                    className="streak-days"
                    component="span"
                    variant="caption"
                    sx={{ fontWeight: 700, lineHeight: 1 }}
                  >
                    {streakStatus.count === 1 ? "day" : "days"}
                  </Typography>
                </Box>
              </Tooltip>
              <Box sx={{ flex: 1 }} />
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ display: { xs: "none", lg: "block" }, whiteSpace: "nowrap" }}
              >
                {format(new Date(), "EEEE, MMMM d")}
              </Typography>
              <Tooltip title={dark ? "Switch to light appearance" : "Switch to dark appearance"}>
                <IconButton
                  aria-label={dark ? "Switch to light appearance" : "Switch to dark appearance"}
                  onClick={() => setDark((value) => !value)}
                  sx={{ color: "text.secondary", border: "1px solid", borderColor: "divider" }}
                >
                  {dark ? <LightModeRoundedIcon fontSize="small" /> : <DarkModeRoundedIcon fontSize="small" />}
                </IconButton>
              </Tooltip>
              <Box className="topbar-auth">
                <AuthButton />
              </Box>
            </Box>

            <Box
              component="nav"
              aria-label="Main navigation"
              className="mobile-navigation"
              sx={{
                display: { xs: "flex", md: focusMode ? "flex" : "none" },
                gap: 0.6,
                px: 2,
                py: 1.2,
                overflowX: "auto",
                borderBottom: "1px solid",
                borderColor: "divider",
              }}
            >
              {navigation.map((item) => (
                <NavigationButton key={item.id} item={item} selected={view === item.id} onClick={() => selectView(item.id)} compact />
              ))}
            </Box>

            <Container maxWidth={false} sx={{ maxWidth: 1500, px: { xs: 2, sm: 3, lg: 5 }, py: { xs: 3, md: 4.5 } }}>
              <Box sx={{ mb: 3.5 }}>
                <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: "0.12em" }}>
                  {view === "tasks" ? myDayMode === "overview" ? "YOUR WORKSPACE" : myDayMode === "tracker" ? "DAY TRACKER" : "RESOLUTIONS" : navigation.find((item) => item.id === view)?.label}
                </Typography>
                <Typography component="h1" variant="h4" sx={{ mt: 0.35, fontWeight: 750, letterSpacing: "-0.045em" }}>
                  {currentView.title}
                </Typography>
                <Typography color="text.secondary" sx={{ mt: 0.6 }}>
                  {currentView.description}
                </Typography>
              </Box>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${view}-${view === "tasks" ? myDayMode : ""}`}
                  layout={!reduceMotion}
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reduceMotion ? undefined : { opacity: 0, y: -6 }}
                  transition={
                    reduceMotion
                      ? { duration: 0 }
                      : { duration: 0.22, ease: "easeOut", layout: { duration: 0.32, ease: "easeInOut" } }
                  }
                >
                  <Box sx={{ display: "flex", flexDirection: { xs: "column", xl: "row" }, alignItems: "flex-start", gap: 3 }}>
                    <motion.div layout={!reduceMotion} style={{ flex: 1, minWidth: 0, width: "100%" }}>
                      <Paper className="workspace-panel" elevation={0} sx={{ minWidth: 0, width: "100%", p: { xs: 2, sm: 3 }, borderRadius: 4 }}>
                        {view === "tasks" ? (
                          myDayMode === "tracker" ? (
                            <DayTracker date={date} onBack={() => setMyDayMode("overview")} />
                          ) : myDayMode === "resolutions" ? (
                            <Resolutions onBack={() => setMyDayMode("overview")} />
                          ) : (
                            <>
                              <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 1.25, mb: 2 }}>
                                <Box>
                                  <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>A little more than a to-do list</Typography>
                                  <Typography variant="caption" color="text.secondary">Notice where your day goes, and what you want to grow.</Typography>
                                </Box>
                                <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
                                  <Button
                                    onClick={() => setMyDayMode("tracker")}
                                    startIcon={<TimelineRoundedIcon />}
                                    variant="outlined"
                                    sx={{ borderRadius: 2.5, borderColor: "rgba(98,87,217,0.35)", background: "linear-gradient(110deg,rgba(98,87,217,0.08),rgba(74,157,137,0.06))" }}
                                  >
                                    Day tracker
                                  </Button>
                                  <Button
                                    onClick={() => setMyDayMode("resolutions")}
                                    startIcon={<EmojiEventsRoundedIcon />}
                                    variant="outlined"
                                    sx={{ borderRadius: 2.5, borderColor: "rgba(230,164,78,0.4)", background: "linear-gradient(110deg,rgba(230,164,78,0.10),rgba(98,87,217,0.06))" }}
                                  >
                                    Resolutions
                                  </Button>
                                </Box>
                              </Box>
                              <DateTaskList date={date} search={search} onDateChange={setDate} />
                              <LeisureActivities />
                            </>
                          )
                        ) : view === "calendar" ? (
                          <CalendarView onDateChange={setDate} />
                        ) : view === "matrix" ? (
                          <EisenhowerMatrix />
                        ) : view === "analytics" ? (
                          <AnalyticsDashboard />
                        ) : view === "schedule" ? (
                          <ScheduleTasks />
                        ) : view === "history" ? (
                          <HistoryView />
                        ) : view === "categories" ? (
                          <CategoryManager />
                        ) : (
                          <Backlog />
                        )}
                      </Paper>
                    </motion.div>
                    <Box sx={{ width: { xs: "100%", xl: 318 }, display: focusMode || (view === "tasks" && myDayMode !== "overview") ? "none" : "flex", flexDirection: "column", gap: 2, position: { xl: "sticky" }, top: { xl: 92 } }}>
                      {view === "tasks" && <SummaryPanel />}
                      <Paper className="productivity-panel" elevation={0} sx={{ p: 2.5, borderRadius: 3.5 }}>
                        <ProductivityMeter date={view === "tasks" ? date : undefined} />
                      </Paper>
                    </Box>
                  </Box>
                </motion.div>
              </AnimatePresence>
            </Container>
          </Box>

          {view === "tasks" && myDayMode === "overview" && <Tooltip title="Open your task bucket" placement="left">
            <Button
              variant="contained"
              onClick={() => setBucketOpen(true)}
              startIcon={<Inventory2OutlinedIcon />}
              className="bucket-fab"
              sx={{
                position: "fixed",
                right: { xs: 16, sm: 30 },
                bottom: { xs: 16, sm: 30 },
                zIndex: (t) => t.zIndex.modal - 1,
                borderRadius: 3,
                px: 2,
                py: 1.35,
                boxShadow: "0 10px 28px rgba(83, 75, 220, 0.28)",
                "&:hover": { transform: "translateY(-2px)", boxShadow: "0 14px 34px rgba(83, 75, 220, 0.34)" },
              }}
            >
              Task bucket
            </Button>
          </Tooltip>}
          <Dialog open={bucketOpen} onClose={() => setBucketOpen(false)} fullWidth maxWidth="md" PaperProps={{ sx: { borderRadius: 4, maxHeight: "90vh" } }}>
            <DialogTitle sx={{ pb: 1, fontWeight: 750 }}>
              Your task bucket
              <Typography component="p" variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 0 }}>
                Keep reusable tasks here, then bring them into any day when you’re ready.
              </Typography>
            </DialogTitle>
            <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
              <TaskBucket />
            </DialogContent>
          </Dialog>
          <CommandPalette
            open={commandOpen}
            actions={commandActions}
            onClose={() => setCommandOpen(false)}
          />
        </Box>
      </LocalizationProvider>
    </ThemeProvider>
  );
}
