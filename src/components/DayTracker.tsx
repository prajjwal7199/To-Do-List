import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grow,
  IconButton,
  MenuItem,
  Paper,
  Snackbar,
  Tab,
  Tabs,
  TextField,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import BedtimeRoundedIcon from "@mui/icons-material/BedtimeRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DirectionsRunRoundedIcon from "@mui/icons-material/DirectionsRunRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import MoreHorizRoundedIcon from "@mui/icons-material/MoreHorizRounded";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";
import SelfImprovementRoundedIcon from "@mui/icons-material/SelfImprovementRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import { format, parseISO } from "date-fns";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import type {
  DayActivity,
  DayActivityIcon,
  TaskCompletionEvent,
} from "../types";
import {
  addDayActivity,
  deleteDayActivity,
  editDayActivity,
  hideTaskCompletionEvent,
  updateTaskCompletionEventTime,
} from "../redux/slices/tasksSlice";

const icons = {
  sleep: BedtimeRoundedIcon,
  work: WorkRoundedIcon,
  exercise: DirectionsRunRoundedIcon,
  reading: MenuBookRoundedIcon,
  meal: RestaurantRoundedIcon,
  mindfulness: SelfImprovementRoundedIcon,
  other: MoreHorizRoundedIcon,
};

const presets: { title: string; icon: DayActivityIcon }[] = [
  { title: "Sleep", icon: "sleep" },
  { title: "Work", icon: "work" },
  { title: "Exercise", icon: "exercise" },
  { title: "Reading", icon: "reading" },
  { title: "Meal", icon: "meal" },
  { title: "Mindful reset", icon: "mindfulness" },
  { title: "Other", icon: "other" },
];

type Props = { date: string; onBack: () => void };
type Draft = {
  title: string;
  icon: DayActivityIcon;
  start: string;
  end: string;
};
type Interval = { start: number; end: number };

function minuteFromTime(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function timeFromMinute(value: number) {
  const minute = ((value % 1440) + 1440) % 1440;
  return `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
}

function timeLabel(value: number) {
  return format(new Date(2000, 0, 1, Math.floor(value / 60) % 24, value % 60), "h:mm a");
}

function getLocalDate(date: Date) {
  return format(date, "yyyy-MM-dd");
}

function mergeIntervals(intervals: Interval[]) {
  const sorted = intervals
    .filter((item) => item.end > item.start)
    .sort((left, right) => left.start - right.start);
  const merged: Interval[] = [];
  for (const interval of sorted) {
    const last = merged[merged.length - 1];
    if (last && interval.start <= last.end) last.end = Math.max(last.end, interval.end);
    else merged.push({ ...interval });
  }
  return merged;
}

export default function DayTracker({ date, onBack }: Props) {
  const dispatch = useDispatch();
  const tasks = useSelector((state: RootState) => state.tasks.items);
  const activities = useSelector((state: RootState) => state.tasks.dayActivities);
  const taskCompletionEvents = useSelector(
    (state: RootState) => state.tasks.taskCompletionEvents,
  );
  const [tab, setTab] = useState<"day" | "history">("day");
  const [selectedDate, setSelectedDate] = useState(date);
  const [editing, setEditing] = useState<DayActivity | null>(null);
  const [editingTask, setEditingTask] = useState<TaskCompletionEvent | null>(null);
  const [draft, setDraft] = useState<Draft>({
    title: "",
    icon: "work",
    start: timeFromMinute(Math.max(0, new Date().getHours() * 60 - 30)),
    end: timeFromMinute(new Date().getHours() * 60 + new Date().getMinutes()),
  });
  const [dialogOpen, setDialogOpen] = useState(false);
  const [quickLogNotice, setQuickLogNotice] = useState("");
  const today = getLocalDate(new Date());
  const isToday = selectedDate === today;
  const dayEnd = isToday ? new Date().getHours() * 60 + new Date().getMinutes() : 1440;
  const dateActivities = activities.filter((activity) => activity.date === selectedDate);
  const savedCompletionEvents = useMemo(
    () =>
      taskCompletionEvents.filter(
        (event) =>
          !event.deletedAt &&
          getLocalDate(new Date(event.completedAt)) === selectedDate,
      ),
    [taskCompletionEvents, selectedDate],
  );
  const completionEvents: TaskCompletionEvent[] = useMemo(
    () =>
      [
        ...savedCompletionEvents,
        ...tasks
          .filter(
            (task) =>
              task.completed &&
              task.completedAt &&
              getLocalDate(new Date(task.completedAt)) === selectedDate &&
              !taskCompletionEvents.some(
                (event) =>
                  event.taskId === task.id &&
                  event.completedAt === task.completedAt,
              ),
          )
          .map((task) => ({
            id: `task-${task.id}-${task.completedAt}`,
            taskId: task.id,
            title: task.title,
            completedAt: task.completedAt!,
            createdAt: task.completedAt!,
          })),
      ].sort((left, right) => Date.parse(left.completedAt) - Date.parse(right.completedAt)),
    [savedCompletionEvents, tasks, taskCompletionEvents, selectedDate],
  );

  const timeline = useMemo(() => {
    const ranges = mergeIntervals(
      dateActivities
        .map((activity) => ({
          start: Math.max(0, activity.startMinute),
          end: Math.min(dayEnd, activity.endMinute, 1440),
        }))
        .filter((item) => item.end > item.start)
        .concat(
          completionEvents
            .filter(
              (event) =>
                event.startMinute !== undefined &&
                event.endMinute !== undefined,
            )
            .map((event) => ({
              start: Math.max(0, event.startMinute!),
              end: Math.min(dayEnd, event.endMinute!, 1440),
            }))
            .filter((item) => item.end > item.start),
        ),
    );
    const gaps: Interval[] = [];
    let cursor = 0;
    for (const range of ranges) {
      if (range.start > cursor) gaps.push({ start: cursor, end: range.start });
      cursor = Math.max(cursor, range.end);
    }
    if (cursor < dayEnd) gaps.push({ start: cursor, end: dayEnd });
    const trackedMinutes = ranges.reduce((total, range) => total + range.end - range.start, 0);
    const idleMinutes = Math.max(0, dayEnd - trackedMinutes);
    return { ranges, gaps, trackedMinutes, idleMinutes, dayEnd };
  }, [dateActivities, dayEnd, completionEvents]);

  const historyDates = useMemo(() => {
    const dates = new Set<string>();
    for (const activity of activities) dates.add(activity.date);
    for (const event of taskCompletionEvents)
      if (!event.deletedAt)
        dates.add(getLocalDate(new Date(event.completedAt)));
    for (const task of tasks) {
      if (
        task.completed &&
        task.completedAt &&
        !taskCompletionEvents.some(
          (event) =>
            event.taskId === task.id &&
            event.completedAt === task.completedAt,
        )
      )
        dates.add(getLocalDate(new Date(task.completedAt)));
    }
    return Array.from(dates).sort((left, right) => right.localeCompare(left)).slice(0, 45);
  }, [activities, taskCompletionEvents, tasks]);

  function openAdd() {
    const endMinute = new Date().getHours() * 60 + new Date().getMinutes();
    setEditing(null);
    setEditingTask(null);
    setDraft({
      title: "",
      icon: "other",
      start: timeFromMinute(Math.max(0, endMinute - 30)),
      end: timeFromMinute(endMinute),
    });
    setDialogOpen(true);
  }

  function openEdit(activity: DayActivity) {
    setEditing(activity);
    setEditingTask(null);
    setDraft({
      title: activity.title,
      icon: activity.icon,
      start: timeFromMinute(activity.startMinute),
      end: timeFromMinute(activity.endMinute),
    });
    setDialogOpen(true);
  }

  function openEditTask(event: TaskCompletionEvent) {
    const completedMinute =
      new Date(event.completedAt).getHours() * 60 +
      new Date(event.completedAt).getMinutes();
    setEditing(null);
    setEditingTask(event);
    setDraft({
      title: event.title,
      icon: "work",
      start: timeFromMinute(
        event.startMinute ?? Math.max(0, completedMinute - 30),
      ),
      end: timeFromMinute(event.endMinute ?? completedMinute),
    });
    setDialogOpen(true);
  }

  function quickLog(preset: (typeof presets)[number]) {
    const endMinute = new Date().getHours() * 60 + new Date().getMinutes();
    const startMinute = Math.max(0, endMinute - 30);
    dispatch(
      addDayActivity({
        date: selectedDate,
        title: preset.title,
        icon: preset.icon,
        startMinute,
        endMinute,
      }),
    );
    setQuickLogNotice(
      `${preset.title} · ${timeLabel(startMinute)}–${timeLabel(endMinute)}`,
    );
  }

  function saveActivity() {
    const title = draft.title.trim();
    if (!title || !draft.start || !draft.end) return;
    const startMinute = minuteFromTime(draft.start);
    let endMinute = minuteFromTime(draft.end);
    if (endMinute <= startMinute) endMinute += 1440;
    if (editingTask) {
      dispatch(
        updateTaskCompletionEventTime({
          ...editingTask,
          startMinute,
          endMinute,
        }),
      );
    } else if (editing) {
      dispatch(
        editDayActivity({
          id: editing.id,
          changes: { title, icon: draft.icon, startMinute, endMinute },
        }),
      );
    } else {
      dispatch(
        addDayActivity({
          date: selectedDate,
          title,
          icon: draft.icon,
          startMinute,
          endMinute,
        }),
      );
    }
    setDialogOpen(false);
  }

  const markerTasks = completionEvents.map((event) => ({
    event,
    minute:
      event.startMinute ??
      new Date(event.completedAt).getHours() * 60 +
        new Date(event.completedAt).getMinutes(),
    endMinute: event.endMinute,
  }));
  const totalTaskEvents = markerTasks.length;
  const totalHours = Math.floor(timeline.trackedMinutes / 60);
  const totalRemainder = timeline.trackedMinutes % 60;

  return (
    <Box>
      <Button onClick={onBack} startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 1.5 }}>
        Back to my day
      </Button>
      <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "flex-start", gap: 2, mb: 2 }}>
        <Box>
          <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: "0.13em" }}>
            YOUR DAY, IN FLOW
          </Typography>
          <Typography variant="h5" sx={{ fontWeight: 850, letterSpacing: "-0.035em" }}>
            {isToday ? "The shape of today" : format(parseISO(`${selectedDate}T12:00:00`), "EEEE, MMMM d")}
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Completed tasks are marked automatically. Add the rest of your day whenever you like.
          </Typography>
        </Box>
        <Button onClick={() => openAdd()} variant="contained" startIcon={<AddRoundedIcon />}>
          Log time
        </Button>
      </Box>

      <Tabs
        value={tab}
        onChange={(_, value: "day" | "history") => {
          setTab(value);
          if (value === "day") setSelectedDate(date);
        }}
        aria-label="Day tracker views"
        sx={{ mb: 2, borderBottom: "1px solid", borderColor: "divider", "& .MuiTabs-indicator": { height: 3, borderRadius: 3 } }}
      >
        <Tab value="day" label="Day timeline" />
        <Tab value="history" label="Past days" />
      </Tabs>

      {tab === "history" ? (
        <Box>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 1.25 }}>
            Choose a day to revisit its timeline.
          </Typography>
          {historyDates.length ? (
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", sm: "repeat(2,minmax(0,1fr))" }, gap: 1 }}>
              {historyDates.map((day) => {
                const dayTaskCount =
                  taskCompletionEvents.filter(
                    (event) =>
                      !event.deletedAt &&
                      getLocalDate(new Date(event.completedAt)) === day,
                  ).length +
                  tasks.filter(
                    (task) =>
                      task.completed &&
                      task.completedAt &&
                      getLocalDate(new Date(task.completedAt)) === day &&
                      !taskCompletionEvents.some(
                        (event) =>
                          event.taskId === task.id &&
                          event.completedAt === task.completedAt,
                      ),
                  ).length;
                const dayActivityCount = activities.filter((activity) => activity.date === day).length;
                return (
                  <Button
                    key={day}
                    onClick={() => { setSelectedDate(day); setTab("day"); }}
                    sx={{
                      justifyContent: "space-between",
                      px: 1.5,
                      py: 1.25,
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 2.5,
                      textAlign: "left",
                    }}
                  >
                    <Box>
                      <Typography sx={{ fontWeight: 750 }}>{format(parseISO(`${day}T12:00:00`), "EEEE, MMM d, yyyy")}</Typography>
                      <Typography variant="caption" color="text.secondary">
                        {dayTaskCount} task{dayTaskCount === 1 ? "" : "s"} · {dayActivityCount} log{dayActivityCount === 1 ? "" : "s"}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="primary.main">View →</Typography>
                  </Button>
                );
              })}
            </Box>
          ) : (
            <Paper elevation={0} sx={{ p: 4, textAlign: "center", border: "1px dashed", borderColor: "divider", borderRadius: 3 }}>
              <Typography sx={{ fontWeight: 750 }}>Your story starts here</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                As tasks are completed or you add time logs, your days will appear here.
              </Typography>
            </Paper>
          )}
        </Box>
      ) : (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3,minmax(0,1fr))" }, gap: 1, mb: 2 }}>
            {[
              { label: "Time accounted", value: `${totalHours}h ${totalRemainder}m`, color: "#4A9D89" },
              { label: "Tasks completed", value: totalTaskEvents, color: "#6257D9" },
              { label: "Unlogged time", value: `${Math.floor(timeline.idleMinutes / 60)}h ${timeline.idleMinutes % 60}m`, color: "#E6A44E" },
            ].map((stat) => (
              <Paper key={stat.label} elevation={0} sx={{ p: { xs: 1, sm: 1.5 }, border: "1px solid", borderColor: "divider", borderRadius: 2.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: "block", lineHeight: 1.25 }}>{stat.label}</Typography>
                <Typography sx={{ mt: 0.3, fontWeight: 850, color: stat.color, fontSize: { xs: "1rem", sm: "1.2rem" }, fontVariantNumeric: "tabular-nums" }}>{stat.value}</Typography>
              </Paper>
            ))}
          </Box>

          <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, mb: 2, border: "1px solid", borderColor: "divider", borderRadius: 3 }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mb: 1.5 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>A 24-hour snapshot</Typography>
                <Typography variant="caption" color="text.secondary">
                  Unlogged gaps are estimates, not a judgment. Sleep and downtime count as part of your day.
                </Typography>
              </Box>
            </Box>
            <Box sx={{ overflowX: "auto", pb: 0.5 }}>
              <Box sx={{ minWidth: 540 }}>
                <Box sx={{ display: "flex", justifyContent: "space-between", pl: "76px", pr: 0.5, mb: 0.4 }}>
                  {[0, 6, 12, 18, 24].map((hour) => (
                    <Typography key={hour} variant="caption" color="text.secondary">{String(hour).padStart(2, "0")}:00</Typography>
                  ))}
                </Box>
                <Box sx={{ display: "grid", gridTemplateColumns: "68px 1fr", gap: 1, alignItems: "center", mb: 1 }}>
                  <Typography variant="caption" color="text.secondary">Unlogged</Typography>
                  <Box sx={{ height: 12, position: "relative", borderRadius: 99, bgcolor: "action.hover", overflow: "hidden" }}>
                    {timeline.gaps.map((gap, index) => {
                      const duration = gap.end - gap.start;
                      const color = duration >= 120 ? "#E6A44E" : duration >= 45 ? "#8C7CE2" : "#55B99B";
                      return (
                        <Box
                          key={`${gap.start}-${index}`}
                          title={`${timeLabel(gap.start)}–${timeLabel(gap.end)} · ${Math.floor(duration / 60)}h ${duration % 60}m unlogged`}
                          sx={{
                            position: "absolute",
                            left: `${(gap.start / 1440) * 100}%`,
                            width: `${(duration / 1440) * 100}%`,
                            minWidth: duration > 0 ? 2 : 0,
                            height: "100%",
                            bgcolor: color,
                            opacity: 0.8,
                          }}
                        />
                      );
                    })}
                  </Box>
                </Box>
                <Box sx={{ display: "grid", gridTemplateColumns: "68px 1fr", gap: 1, alignItems: "center", mb: 1.25 }}>
                  <Typography variant="caption" color="text.secondary">Activities</Typography>
                  <Box sx={{ height: 40, position: "relative", borderRadius: 2, bgcolor: "action.hover" }}>
                    {dateActivities.map((activity) => {
                      const Icon = icons[activity.icon] ?? icons.other;
                      const start = Math.max(0, activity.startMinute);
                      const end = Math.min(1440, activity.endMinute);
                      const width = Math.max(0.5, ((end - start) / 1440) * 100);
                      if (end <= start) return null;
                      return (
                        <Box
                          key={activity.id}
                          title={`${activity.title} · ${timeLabel(activity.startMinute)}–${timeLabel(activity.endMinute)}`}
                          sx={{
                            position: "absolute",
                            left: `${(start / 1440) * 100}%`,
                            width: `${width}%`,
                            minWidth: 8,
                            top: 4,
                            bottom: 4,
                            display: "grid",
                            placeItems: "center",
                            overflow: "hidden",
                            borderRadius: 1.5,
                            color: "white",
                            bgcolor: activity.icon === "sleep" ? "#6979C9" : activity.icon === "work" ? "#5978C9" : activity.icon === "exercise" ? "#48A982" : activity.icon === "meal" ? "#D9954B" : "#8B74D4",
                            cursor: "pointer",
                          }}
                          onClick={() => openEdit(activity)}
                        >
                          <Icon sx={{ fontSize: 17 }} />
                        </Box>
                      );
                    })}
                  </Box>
                </Box>
                <Box sx={{ display: "grid", gridTemplateColumns: "68px 1fr", gap: 1, alignItems: "center" }}>
                  <Typography variant="caption" color="text.secondary">Task wins</Typography>
                  <Box sx={{ height: 20, position: "relative", borderRadius: 2, bgcolor: "action.hover" }}>
                    {markerTasks.map(({ event, minute, endMinute }) => {
                      const hasRange = endMinute !== undefined && endMinute > minute;
                      const rangeEnd = Math.min(endMinute ?? minute, 1440);
                      return (
                        <Box
                          key={event.id}
                          title={`${timeLabel(minute)}${hasRange ? `–${timeLabel(endMinute!)}` : ""} · ${event.title}`}
                          aria-label={`Completed ${event.title}${hasRange ? `, tracked from ${timeLabel(minute)} to ${timeLabel(endMinute!)}` : ` at ${timeLabel(minute)}`}`}
                          sx={{
                            position: "absolute",
                            left: `${(minute / 1440) * 100}%`,
                            top: hasRange ? 5 : 3,
                            width: hasRange
                              ? `${Math.max(0.5, ((rangeEnd - minute) / 1440) * 100)}%`
                              : 14,
                            height: hasRange ? 10 : 14,
                            transform: hasRange ? "none" : "translateX(-50%)",
                            borderRadius: 99,
                            bgcolor: "primary.main",
                            border: "2px solid",
                            borderColor: "background.paper",
                            boxShadow: "0 0 0 2px rgba(98,87,217,0.2)",
                          }}
                        />
                      );
                    })}
                  </Box>
                </Box>
              </Box>
            </Box>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 1.5 }}>
              {[
                ["#6979C9", "Rest"],
                ["#5978C9", "Focus"],
                ["#48A982", "Movement"],
                ["#D9954B", "Meals"],
                ["#8B74D4", "Other"],
                ["#E6A44E", "Long gap"],
                ["#55B99B", "Short gap"],
              ].map(([color, label]) => (
                <Typography key={label} variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.5, color: "text.secondary" }}>
                  <Box component="span" sx={{ width: 8, height: 8, borderRadius: 1, bgcolor: color }} />
                  {label}
                </Typography>
              ))}
            </Box>
          </Paper>

          <Paper elevation={0} sx={{ p: { xs: 1.5, sm: 2 }, border: "1px solid", borderColor: "divider", borderRadius: 3 }}>
            <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.25 }}>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>What filled your day</Typography>
                <Typography variant="caption" color="text.secondary">Tap a preset to quick-log a 30-minute block, or customize the time.</Typography>
              </Box>
              <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                {presets.slice(0, 5).map((preset) => {
                  const Icon = icons[preset.icon];
                  return (
                    <Button key={preset.icon} size="small" onClick={() => quickLog(preset)} startIcon={<Icon sx={{ fontSize: 17 }} />} sx={{ minWidth: 0 }}>
                      {preset.title}
                    </Button>
                  );
                })}
                <Button size="small" onClick={() => openAdd()} startIcon={<AddRoundedIcon sx={{ fontSize: 17 }} />} sx={{ minWidth: 0 }}>
                  Custom
                </Button>
              </Box>
            </Box>
            {dateActivities.length || markerTasks.length ? (
              <Box sx={{ display: "grid", gap: 0.75 }}>
                {[...dateActivities.map((activity) => ({ type: "activity" as const, activity, minute: activity.startMinute })), ...markerTasks.map(({ event, minute, endMinute }) => ({ type: "task" as const, event, minute, endMinute }))]
                  .sort((left, right) => left.minute - right.minute)
                  .map((entry) => {
                    if (entry.type === "activity") {
                      const Icon = icons[entry.activity.icon] ?? icons.other;
                      return (
                        <Paper key={entry.activity.id} elevation={0} sx={{ display: "flex", alignItems: "center", gap: 1, p: 1, borderRadius: 2.25, bgcolor: "action.hover" }}>
                          <Box sx={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 2, color: "primary.main", bgcolor: "background.paper" }}><Icon fontSize="small" /></Box>
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Typography variant="body2" sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{entry.activity.title}</Typography>
                            <Typography variant="caption" color="text.secondary">{timeLabel(entry.activity.startMinute)}–{timeLabel(entry.activity.endMinute)}{entry.activity.endMinute >= 1440 ? " +1 day" : ""}</Typography>
                          </Box>
                          <IconButton aria-label={`Edit ${entry.activity.title}`} size="small" onClick={() => openEdit(entry.activity)}><EditRoundedIcon fontSize="small" /></IconButton>
                          <IconButton aria-label={`Delete ${entry.activity.title}`} size="small" color="error" onClick={() => dispatch(deleteDayActivity(entry.activity.id))}><DeleteOutlineRoundedIcon fontSize="small" /></IconButton>
                        </Paper>
                      );
                    }
                    return (
                      <Paper key={entry.event.id} elevation={0} sx={{ display: "flex", alignItems: "center", gap: 1, p: 1, borderRadius: 2.25, bgcolor: "rgba(98,87,217,0.07)" }}>
                        <Box sx={{ display: "grid", placeItems: "center", width: 34, height: 34, borderRadius: 2, color: "primary.main", bgcolor: "background.paper" }}><WorkRoundedIcon fontSize="small" /></Box>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 750, overflowWrap: "anywhere" }}>{entry.event.title}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            {entry.endMinute !== undefined ? "Task time" : "Task completed"}
                            {" · "}{timeLabel(entry.minute)}
                            {entry.endMinute !== undefined && `–${timeLabel(entry.endMinute)}`}
                            {entry.endMinute !== undefined && entry.endMinute >= 1440 ? " +1 day" : ""}
                          </Typography>
                        </Box>
                        <IconButton
                          aria-label={`Edit time range for ${entry.event.title}`}
                          size="small"
                          onClick={() => openEditTask(entry.event)}
                        >
                          <EditRoundedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          aria-label={`Remove ${entry.event.title} from tracker`}
                          size="small"
                          color="error"
                          onClick={() => dispatch(hideTaskCompletionEvent(entry.event))}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </Paper>
                    );
                  })}
              </Box>
            ) : (
              <Box sx={{ py: 3, textAlign: "center", border: "1px dashed", borderColor: "divider", borderRadius: 2.5 }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>A blank page, ready for your story</Typography>
                <Typography variant="caption" color="text.secondary">Completed tasks will appear here automatically.</Typography>
              </Box>
            )}
          </Paper>
        </>
      )}

      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        TransitionComponent={Grow}
        transitionDuration={180}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          {editingTask ? "Edit task time" : editing ? "Edit time log" : "Add to your timeline"}
        </DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px !important" }}>
          {editingTask ? (
            <Typography color="text.secondary">{editingTask.title}</Typography>
          ) : (
            <>
              <TextField
                autoFocus
                fullWidth
                label="What were you doing?"
                value={draft.title}
                onChange={(event) => setDraft({ ...draft, title: event.target.value })}
                inputProps={{ maxLength: 100 }}
              />
              <TextField
                select
                fullWidth
                label="Activity"
                value={draft.icon}
                onChange={(event) => setDraft({ ...draft, icon: event.target.value as DayActivityIcon })}
              >
                {presets.map((preset) => {
                  const Icon = icons[preset.icon];
                  return <MenuItem key={preset.icon} value={preset.icon}><Box sx={{ display: "flex", alignItems: "center", gap: 1 }}><Icon fontSize="small" />{preset.title}</Box></MenuItem>;
                })}
              </TextField>
            </>
          )}
          <Box sx={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 1 }}>
            <TextField label="Start" type="time" value={draft.start} onChange={(event) => setDraft({ ...draft, start: event.target.value })} InputLabelProps={{ shrink: true }} />
            <TextField label="End" type="time" value={draft.end} onChange={(event) => setDraft({ ...draft, end: event.target.value })} InputLabelProps={{ shrink: true }} />
          </Box>
          <Typography variant="caption" color="text.secondary">
            If the end time is earlier than the start, it will be treated as ending the next day.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 1 }}>
          <Button onClick={() => setDialogOpen(false)}>Cancel</Button>
          <Button onClick={saveActivity} variant="contained" disabled={(!editingTask && !draft.title.trim()) || !draft.start || !draft.end}>
            {editingTask ? "Save task time" : editing ? "Save log" : "Add to timeline"}
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar
        open={Boolean(quickLogNotice)}
        autoHideDuration={2200}
        onClose={() => setQuickLogNotice("")}
        message={quickLogNotice}
        TransitionComponent={Grow}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
    </Box>
  );
}
