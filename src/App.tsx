import React, { useMemo, useState } from "react";
import { onAuthStateChanged, User } from "firebase/auth";
import { auth } from "./firebase";
import SignInPage from "./components/SignInPage";
import {
  Container,
  AppBar,
  Toolbar,
  IconButton,
  Typography,
  Box,
  Paper,
  Switch,
  Tabs,
  Tab,
  InputBase,
  ThemeProvider,
  Dialog,
  DialogTitle,
  DialogContent,
  Fab,
  Tooltip,
} from "@mui/material";
import { useDispatch, useSelector } from "react-redux";
import { processRecurring, unlockTask } from "./redux/slices/tasksSlice";
import MenuIcon from "@mui/icons-material/Menu";
import Inventory2OutlinedIcon from "@mui/icons-material/Inventory2Outlined";
import AuthButton from "./components/AuthButton";
import SearchIcon from "@mui/icons-material/Search";
import { motion, AnimatePresence } from "framer-motion";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDateFns } from "@mui/x-date-pickers/AdapterDateFns";
import DateTaskList from "./components/DateTaskList";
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
import { format, parseISO } from "date-fns";
import { getTheme } from "./theme";

export default function App() {
  const [dark, setDark] = useState(false);
  const [user, setUser] = useState<User | null>(auth.currentUser);
  const [date, setDate] = useState(() => format(new Date(), "yyyy-MM-dd"));
  const dispatch = useDispatch();
  const [view, setView] = useState<
    | "tasks"
    | "history"
    | "schedule"
    | "backlog"
    | "calendar"
    | "analytics"
    | "matrix"
    | "categories"
  >("tasks");
  const [bucketOpen, setBucketOpen] = useState(false);
  const onToggleTheme = () => setDark((d) => !d);
  const [search, setSearch] = useState("");
  // Create theme based on dark state
  const theme = useMemo(() => getTheme(dark ? "dark" : "light"), [dark]);

  const rawTasks = useSelector((s: any) => s.tasks?.items ?? []) as unknown;
  const tasks: any[] = Array.isArray(rawTasks)
    ? (rawTasks as any[])
    : Object.values(rawTasks as Record<string, any>);
  React.useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setUser(u));
    return () => unsub();
  }, []);
  React.useEffect(() => {
    // Process recurring tasks as task data changes.
    dispatch(processRecurring());
  }, [dispatch, tasks]);

  // Global unlock scheduler: checks for tasks whose `availableAt` has passed,
  // dispatches `unlockTask`, and shows a notification + sound.
  React.useEffect(() => {
    const speakUnlock = (title: string) => {
      try {
        const synth = window.speechSynthesis;
        if (!synth) return;
        const text = `Time's up. The task "${title}" is available now. Get up!`;
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = "en-US";
        try {
          synth.cancel();
        } catch (e) {}
        synth.speak(utter);
      } catch (e) {}
    };

    const showUnlockNotification = (title: string) => {
      try {
        if (!("Notification" in window)) return;
        if (Notification.permission === "granted") {
          new Notification("Task available", { body: title });
          return;
        }
        if (Notification.permission !== "denied") {
          Notification.requestPermission().then((perm) => {
            if (perm === "granted") new Notification("Task available", { body: title });
          });
        }
      } catch (e) {}
    };

    const id = setInterval(() => {
      const now = Date.now();
      for (const t of tasks) {
        if (t.availableAt && Date.parse(t.availableAt) <= now) {
          dispatch(unlockTask(t.id));
          speakUnlock(t.title);
          showUnlockNotification(t.title);
        }
      }
    }, 1000);
    return () => clearInterval(id);
  }, [tasks, dispatch]);
  if (!user) return <SignInPage />;
  return (
    <ThemeProvider theme={theme}>
      <LocalizationProvider dateAdapter={AdapterDateFns}>
        <Box
          sx={{
            minHeight: "100vh",
            pb: 6,
            background: dark
              ? "linear-gradient(180deg, #071033 0%, #081026 40%, #071936 100%)"
              : "linear-gradient(180deg, #f0f4ff 0%,#e8f0fe 40%, #f5f8ff 100%)",
            color: "text.primary",
          }}
        >
          {/* Glass header with subtle blur and elevated shadow */}
          <AppBar
            position="sticky"
            elevation={0}
            sx={{
              bgcolor: "background.paper",
              color: "text.primary",
              backdropFilter: "blur(6px)",
              py: 1,
            }}
          >
            <Toolbar
              sx={{
                mx: { xs: 1, md: 4 },
                bgcolor: "transparent",
                display: "flex",
                gap: 2,
              }}
            >
              <IconButton
                edge="start"
                color="inherit"
                aria-label="menu"
                sx={{ mr: 1, bgcolor: "rgba(255,255,255,0.04)" }}
              >
                <MenuIcon />
              </IconButton>
              <Typography
                variant="h6"
                sx={{ flex: 1, fontWeight: 700 }}
                component="h1"
              >
                To-Dо
              </Typography>

              <Box
                component="label"
                htmlFor="header-search"
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  bgcolor: "background.paper",
                  px: 1,
                  py: 0.5,
                  borderRadius: 8,
                  flex: 0.5,
                  maxWidth: 420,
                }}
              >
                <SearchIcon fontSize="small" color="inherit" />
                <InputBase
                  id="header-search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Quick search tasks"
                  inputProps={{ "aria-label": "search tasks" }}
                  sx={{ ml: 1, flex: 1 }}
                />
              </Box>
              <Typography variant="body2" sx={{ ml: 1, mr: 1 }}>
                Dark
              </Typography>
              <Switch
                checked={dark}
                onChange={onToggleTheme}
                inputProps={{ "aria-label": "toggle theme" }}
              />
              <AuthButton />
            </Toolbar>
          </AppBar>

          <Container sx={{ py: 4, maxWidth: { xs: "100%", md: "lg" } }}>
            <Paper
              sx={{
                p: { xs: 2, md: 3 },
                borderRadius: 16,
                bgcolor: (t) =>
                  t.palette.mode === "dark"
                    ? "rgba(255,255,255,0.02)"
                    : "background.paper",
                boxShadow: "0 14px 40px rgba(2,6,23,0.5)",
              }}
            >
              <Box>
                <Tabs
                  value={view}
                  onChange={(_, v) => setView(v as any)}
                  aria-label="primary views"
                  variant="scrollable"
                  scrollButtons="auto"
                  sx={{ mb: 2 }}
                >
                  <Tab 
                  value="tasks" label="Tasks" aria-controls="panel-tasks"
                  />
                  <Tab
                    value="calendar"
                    label="Calendar"
                    aria-controls="panel-calendar"
                  />
                  <Tab
                    value="matrix"
                    label="Matrix"
                    aria-controls="panel-matrix"
                  />
                  <Tab
                    value="analytics"
                    label="Analytics"
                    aria-controls="panel-analytics"
                  />
                  <Tab
                    value="schedule"
                    label="Schedule"
                    aria-controls="panel-schedule"
                  />
                  <Tab
                    value="history"
                    label="History"
                    aria-controls="panel-history"
                  />
                  <Tab
                    value="backlog"
                    label="Backlog"
                    aria-controls="panel-backlog"
                  />
                  <Tab
                    value="categories"
                    label="Categories"
                    aria-controls="panel-categories"
                  />
                </Tabs>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={view}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.28 }}
                  >
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: { xs: "column", md: "row" },
                        gap: 3,
                        mt: 1,
                      }}
                    >
                      <Box sx={{ flex: 1 }}>
                        <Box
                          sx={{
                            mb: 2,
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                          }}
                        >
                          <Typography variant="h6" component="h2">
                            {view === "tasks"
                                ? `Tasks for ${format(parseISO(date), "PPP")}`
                                          : view === "history"
                                            ? "History"
                                              : ""}
                          </Typography>
                        </Box>
                        {view === "tasks" ? (
                          <DateTaskList date={date} search={search} onDateChange={(d: string) => setDate(d)} />
                        ) : view === "calendar" ? (
                          <CalendarView onDateChange={(d: string) => setDate(d)} />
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
                      </Box>
                      <Box
                        sx={{
                          width: { xs: "100%", md: 360 },
                          display: "flex",
                          flexDirection: "column",
                          gap: 2,
                        }}
                      >
                        {view === 'tasks' && (
                          <SummaryPanel />
                        )}
                        <Paper sx={{ p: 2, borderRadius: 12 }} elevation={0}>
                          <ProductivityMeter date={view === 'tasks' ? date : undefined} />
                        </Paper>
                      </Box>
                    </Box>
                  </motion.div>
                </AnimatePresence>
              </Box>
            </Paper>
          </Container>
          <Tooltip title="Open your global task bucket" placement="left">
            <Fab
              variant="extended"
              color="secondary"
              aria-label="open task bucket"
              onClick={() => setBucketOpen(true)}
              sx={{
                position: "fixed",
                right: { xs: 16, sm: 28 },
                bottom: { xs: 16, sm: 28 },
                zIndex: (t) => t.zIndex.modal - 1,
                borderRadius: 4,
                px: 2.25,
                fontWeight: 800,
                textTransform: "none",
                boxShadow: "0 12px 32px rgba(0, 212, 255, 0.3)",
                transition: "transform 180ms ease, box-shadow 180ms ease",
                "&:hover": {
                  transform: "translateY(-3px) scale(1.02)",
                  boxShadow: "0 16px 38px rgba(0, 212, 255, 0.4)",
                },
              }}
            >
              <Inventory2OutlinedIcon sx={{ mr: 1 }} />
              Task Bucket
            </Fab>
          </Tooltip>
          <Dialog
            open={bucketOpen}
            onClose={() => setBucketOpen(false)}
            fullWidth
            maxWidth="md"
            PaperProps={{
              sx: {
                borderRadius: { xs: 3, sm: 5 },
                maxHeight: "90vh",
              },
            }}
          >
            <DialogTitle
              sx={{
                pb: 1,
                background:
                  "linear-gradient(110deg, rgba(123,97,255,0.12), rgba(0,212,255,0.1))",
                fontWeight: 800,
              }}
            >
              Your global task bucket
              <Typography
                component="p"
                variant="body2"
                color="text.secondary"
                sx={{ mt: 0.5, mb: 0 }}
              >
                Save reusable tasks here, then import them into any day when
                you are ready.
              </Typography>
            </DialogTitle>
            <DialogContent dividers sx={{ p: { xs: 2, sm: 3 } }}>
              <TaskBucket />
            </DialogContent>
          </Dialog>
        </Box>
      </LocalizationProvider>
    </ThemeProvider>
  );
}
