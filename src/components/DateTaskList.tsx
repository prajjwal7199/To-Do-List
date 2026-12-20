import React, { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  List,
  ListItemButton,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import AddIcon from "@mui/icons-material/Add";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import DeleteSweepIcon from "@mui/icons-material/DeleteSweep";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import HistoryIcon from "@mui/icons-material/History";
import { motion } from "framer-motion";
import { useSelector, useDispatch } from "react-redux";
import {
  addTask,
  copyBucketToDate,
  deleteTask,
  bulkDelete,
  toggleComplete,
  editTask,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  editSubtask,
  importIncompleteTasks,
} from "../redux/slices/tasksSlice";
import TaskList from "./TaskList";
import DailyIntentions from "./DailyIntentions";
import { Task } from "../types";
import {
  format as fmt,
  isToday,
  isTomorrow,
  parseISO,
  subDays,
} from "date-fns";

type Props = {
  date: string;
  search?: string;
  onDateChange?: (d: string) => void;
};

export default function DateTaskList({ date, search, onDateChange }: Props) {
  const rawTasks = useSelector((s: any) => s.tasks?.items ?? []) as unknown;
  const tasks: Task[] = Array.isArray(rawTasks)
    ? (rawTasks as Task[])
    : Object.values(rawTasks as Record<string, Task>);
  const dispatch = useDispatch();

  // selected date + view mode (day only / selected+future / +/- neighbors)
  const [selectedDate, setSelectedDate] = useState<Date | null>(date ? parseISO(date) : new Date());
  const [viewMode, setViewMode] = useState<"day" | "future" | "around">("day");
  const [bucketMenuAnchor, setBucketMenuAnchor] =
    useState<HTMLElement | null>(null);
  const [incompleteMenuAnchor, setIncompleteMenuAnchor] =
    useState<HTMLElement | null>(null);
  const [bucketDialogOpen, setBucketDialogOpen] = useState(false);
  const [selectedBucketIds, setSelectedBucketIds] = useState<string[]>([]);
  const [bulkSelectionEnabled, setBulkSelectionEnabled] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<string[]>([]);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");

  // keep parent `date` in sync when user picks a different date here
  React.useEffect(() => {
    if (!date) return;
    try {
      const d = parseISO(date);
      setSelectedDate(d);
    } catch {}
  }, [date]);

  const targetDate = selectedDate ? fmt(selectedDate, "yyyy-MM-dd") : date;
  const bucketTasks = useMemo(
    () => tasks.filter((task) => !task.date && !task.backlog && !task.dependsOn),
    [tasks],
  );
  const targetTasks = useMemo(
    () => tasks.filter((task) => task.date === targetDate),
    [tasks, targetDate],
  );
  const isBucketTaskImported = (bucketTask: Task) =>
    !!bucketTask.excludedDates?.includes(targetDate) ||
    targetTasks.some(
      (task) =>
        task.originId === bucketTask.id ||
        task.title.trim().toLowerCase() === bucketTask.title.trim().toLowerCase(),
    );
  const pendingBucketTasks = bucketTasks.filter(
    (task) => !isBucketTaskImported(task),
  );

  function openBucketDialog() {
    setSelectedBucketIds(pendingBucketTasks.map((task) => task.id));
    setBucketDialogOpen(true);
    setBucketMenuAnchor(null);
  }

  function importBucketTasks(taskIds: string[]) {
    if (taskIds.length === 0) return;
    const titles = new Set(
      targetTasks.map((task) => task.title.trim().toLowerCase()),
    );
    let importedCount = 0;
    for (const id of taskIds) {
      const task = bucketTasks.find((candidate) => candidate.id === id);
      if (!task || task.excludedDates?.includes(targetDate)) continue;
      const key = task.title.trim().toLowerCase();
      if (titles.has(key)) continue;
      titles.add(key);
      importedCount += 1;
    }
    dispatch(copyBucketToDate({ date: targetDate, taskIds }));
    setNotice(
      importedCount
        ? `${importedCount} bucket task${importedCount === 1 ? "" : "s"} imported`
        : "No new bucket tasks to import",
    );
  }

  function getIncompleteTasks(fromDate: string) {
    const existingTitles = new Set(
      targetTasks.map((task) => task.title.trim().toLowerCase()),
    );
    return tasks.filter((task) => {
      if (
        !task.date ||
        task.date < fromDate ||
        task.date >= targetDate ||
        task.completed ||
        task.backlog
      ) {
        return false;
      }
      const key = task.title.trim().toLowerCase();
      if (existingTitles.has(key)) return false;
      existingTitles.add(key);
      return true;
    });
  }

  function importIncomplete(fromDate: string) {
    const count = getIncompleteTasks(fromDate).length;
    dispatch(importIncompleteTasks({ date: targetDate, fromDate }));
    setIncompleteMenuAnchor(null);
    setNotice(
      count
        ? `${count} incomplete task${count === 1 ? "" : "s"} imported`
        : "No new incomplete tasks to import",
    );
  }

  // include tasks for the selected date and based on viewMode
  const grouped = useMemo(() => {
    if (!selectedDate) return [] as [string, Task[]][];
    const selectedStr = fmt(selectedDate, "yyyy-MM-dd");
    const q = search ? search.toLowerCase() : "";
    const filtered = tasks.filter((t) => t.date).filter((t) => {
      if (q && q.trim()) {
        const s = (t.title || "") + " " + (t.description || "");
        if (!s.toLowerCase().includes(q)) return false;
      }
      const d = t.date!;
      if (viewMode === "day") return d === selectedStr;
      if (viewMode === "future") return d >= selectedStr;
      // around: include 3 days before and after
      if (viewMode === "around") {
        const dt = parseISO(d);
        const diff = Math.floor((dt.getTime() - selectedDate.getTime()) / 86400000);
        return Math.abs(diff) <= 3;
      }
      return false;
    });
    const map = new Map<string, Task[]>();
    for (const t of filtered) {
      const d = t.date as string;
      const arr = map.get(d) || [];
      arr.push(t);
      map.set(d, arr);
    }
    const entries = Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    return entries;
  }, [tasks, selectedDate, viewMode, search]);
  const displayedTaskIds = useMemo(
    () => grouped.flatMap(([, list]) => list.map((task) => task.id)),
    [grouped],
  );
  const selectedTaskIdSet = useMemo(
    () => new Set(selectedTaskIds),
    [selectedTaskIds],
  );
  const selectedVisibleCount = displayedTaskIds.filter((id) =>
    selectedTaskIdSet.has(id),
  ).length;
  const allDisplayedSelected =
    displayedTaskIds.length > 0 &&
    displayedTaskIds.every((id) => selectedTaskIdSet.has(id));

  React.useEffect(() => {
    setSelectedTaskIds((current) =>
      current.filter((id) => displayedTaskIds.includes(id)),
    );
  }, [displayedTaskIds]);

  React.useEffect(() => {
    setBulkSelectionEnabled(false);
    setSelectedTaskIds([]);
  }, [targetDate, viewMode, search]);

  const [title, setTitle] = useState("");
  const categories = useSelector((s: any) => s.tasks.categories as { id: string; name: string }[]);
  const defaultCat = categories?.find((c) => c.name.toLowerCase() === "personal")?.id || categories?.[0]?.id;
  const [category, setCategory] = useState<string | undefined>(defaultCat);

  function handleAdd() {
    if (!title.trim()) return;
    dispatch(addTask({ title: title.trim(), date: targetDate, category }));
    setTitle("");
  }

  function handleEdit(taskId: string) {
    const t = tasks.find((x) => x.id === taskId);
    if (!t) return;
    const newTitle = window.prompt("Edit task title", t.title);
    if (newTitle === null) return;
    const newDesc = window.prompt("Edit task description", t.description || "");
    dispatch(
      editTask({
        id: taskId,
        changes: { title: newTitle, description: newDesc || "" },
      }),
    );
  }

  return (
    <Box>
      <Box
        sx={{
          display: "flex",
          gap: 1.25,
          mb: 2,
          alignItems: "center",
          flexWrap: "wrap",
        }}
      >
        <DatePicker
          label="Date"
          value={selectedDate}
          onChange={(d: any) => {
            setSelectedDate(d);
            if (d && typeof onDateChange === "function") {
              try {
                const str = fmt(d, "yyyy-MM-dd");
                onDateChange(str);
              } catch {}
            }
          }}
          slotProps={{ textField: { size: "small", sx: { minWidth: 170 } } }}
        />
        <FormControl size="small">
          <InputLabel id="view-mode-label">View</InputLabel>
          <Select
            labelId="view-mode-label"
            value={viewMode}
            label="View"
            onChange={(e) => setViewMode(e.target.value as any)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="day">Only selected day</MenuItem>
            <MenuItem value="future">Selected and future</MenuItem>
            <MenuItem value="around">Selected ±3 days</MenuItem>
          </Select>
        </FormControl>
        <DailyIntentions date={targetDate} />
      </Box>
      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1.25,
          mb: 2,
          p: 1.5,
          borderRadius: 3,
          background:
            "linear-gradient(115deg, rgba(123,97,255,0.12), rgba(0,212,255,0.08))",
          border: "1px solid",
          borderColor: "divider",
        }}
      >
        <Button
          variant={pendingBucketTasks.length ? "contained" : "outlined"}
          color={pendingBucketTasks.length ? "primary" : "success"}
          disabled={bucketTasks.length === 0 || pendingBucketTasks.length === 0}
          onClick={(event) => setBucketMenuAnchor(event.currentTarget)}
          startIcon={
            pendingBucketTasks.length ? (
              <AutoAwesomeIcon />
            ) : (
              <CheckCircleIcon />
            )
          }
          endIcon={<ExpandMoreIcon />}
          sx={{
            borderRadius: 2.5,
            textTransform: "none",
            fontWeight: 700,
            boxShadow: pendingBucketTasks.length
              ? "0 6px 18px rgba(123,97,255,0.24)"
              : "none",
            transition: "transform 180ms ease, box-shadow 180ms ease",
            "&:hover": { transform: "translateY(-1px)" },
          }}
        >
          Import Bucket
          {bucketTasks.length > 0 && pendingBucketTasks.length === 0
            ? " · Imported"
            : ""}
        </Button>
        <Menu
          anchorEl={bucketMenuAnchor}
          open={Boolean(bucketMenuAnchor)}
          onClose={() => setBucketMenuAnchor(null)}
        >
          <MenuItem onClick={openBucketDialog}>
            <AutoAwesomeIcon fontSize="small" sx={{ mr: 1.25 }} />
            Import by choice
          </MenuItem>
          <MenuItem
            onClick={() => {
              importBucketTasks(pendingBucketTasks.map((task) => task.id));
              setBucketMenuAnchor(null);
            }}
          >
            <CheckCircleIcon fontSize="small" sx={{ mr: 1.25 }} />
            Import all ({pendingBucketTasks.length})
          </MenuItem>
        </Menu>
        <Button
          variant="outlined"
          onClick={(event) => setIncompleteMenuAnchor(event.currentTarget)}
          startIcon={<HistoryIcon />}
          endIcon={<ExpandMoreIcon />}
          sx={{
            borderRadius: 2.5,
            textTransform: "none",
            fontWeight: 700,
            bgcolor: "background.paper",
            transition: "transform 180ms ease",
            "&:hover": { transform: "translateY(-1px)" },
          }}
        >
          Import incomplete
        </Button>
        <Menu
          anchorEl={incompleteMenuAnchor}
          open={Boolean(incompleteMenuAnchor)}
          onClose={() => setIncompleteMenuAnchor(null)}
        >
          <MenuItem
            onClick={() =>
              importIncomplete(fmt(subDays(parseISO(targetDate), 1), "yyyy-MM-dd"))
            }
          >
            <HistoryIcon fontSize="small" sx={{ mr: 1.25 }} />
            Yesterday
          </MenuItem>
          <MenuItem
            onClick={() =>
              importIncomplete(fmt(subDays(parseISO(targetDate), 7), "yyyy-MM-dd"))
            }
          >
            <HistoryIcon fontSize="small" sx={{ mr: 1.25 }} />
            Last 7 days
          </MenuItem>
        </Menu>
        {grouped.length > 0 && (
          <Button
            variant={bulkSelectionEnabled ? "contained" : "outlined"}
            color={bulkSelectionEnabled ? "primary" : "inherit"}
            startIcon={<DeleteSweepIcon />}
            onClick={() => {
              setBulkSelectionEnabled((enabled) => !enabled);
              setSelectedTaskIds([]);
            }}
            sx={{ borderRadius: 2.5, textTransform: "none", fontWeight: 700 }}
          >
            {bulkSelectionEnabled ? "Cancel selection" : "Select tasks"}
          </Button>
        )}
        {bulkSelectionEnabled && grouped.length > 0 && (
          <>
            <Button
              variant="text"
              onClick={() =>
                setSelectedTaskIds(
                  allDisplayedSelected ? [] : displayedTaskIds,
                )
              }
              sx={{ textTransform: "none", fontWeight: 650 }}
            >
              {allDisplayedSelected
                ? "Clear selection"
                : `Select all (${displayedTaskIds.length})`}
            </Button>
            <Typography variant="body2" color="text.secondary">
              {selectedVisibleCount} selected
            </Typography>
            <Button
              variant="contained"
              color="error"
              startIcon={<DeleteSweepIcon />}
              disabled={selectedVisibleCount === 0}
              onClick={() => setDeleteDialogOpen(true)}
              sx={{ borderRadius: 2.5, textTransform: "none", fontWeight: 700 }}
            >
              Delete selected
            </Button>
          </>
        )}
      </Box>
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle sx={{ fontWeight: 800 }}>
          Delete {selectedVisibleCount} selected task
          {selectedVisibleCount === 1 ? "" : "s"}?
        </DialogTitle>
        <DialogContent>
          <Typography color="text.secondary">
            This permanently removes the selected tasks from your list and
            synced devices.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteDialogOpen(false)}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={selectedVisibleCount === 0}
            onClick={() => {
              const ids = displayedTaskIds.filter((id) =>
                selectedTaskIdSet.has(id),
              );
              dispatch(bulkDelete(ids));
              setDeleteDialogOpen(false);
              setBulkSelectionEnabled(false);
              setSelectedTaskIds([]);
              setNotice(
                `Deleted ${ids.length} task${ids.length === 1 ? "" : "s"}`,
              );
            }}
          >
            Delete tasks
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={bucketDialogOpen}
        onClose={() => setBucketDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            borderRadius: 4,
            background: (theme) =>
              theme.palette.mode === "dark"
                ? "linear-gradient(145deg, #17162a, #111b30)"
                : "linear-gradient(145deg, rgba(255,255,255,0.98), rgba(244,242,255,0.98))",
            color: "text.primary",
          },
        }}
      >
        <DialogTitle sx={{ pb: 0.5, fontWeight: 800 }}>
          Choose bucket tasks
        </DialogTitle>
        <DialogContent>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
            Select the tasks to add to {fmt(parseISO(targetDate), "PPP")}.
            Already-imported tasks cannot be added again.
          </Typography>
          <List disablePadding>
            {bucketTasks.map((task, index) => {
              const imported = isBucketTaskImported(task);
              const checked = imported || selectedBucketIds.includes(task.id);
              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.025 }}
                >
                  <ListItemButton
                    disabled={imported}
                    onClick={() =>
                      setSelectedBucketIds((ids) =>
                        ids.includes(task.id)
                          ? ids.filter((id) => id !== task.id)
                          : [...ids, task.id],
                      )
                    }
                    sx={{
                      mb: 0.75,
                      borderRadius: 2,
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: checked ? "action.selected" : "background.paper",
                    }}
                  >
                    <Checkbox checked={checked} disabled={imported} />
                    <ListItemText
                      primary={task.title}
                      secondary={
                        imported
                          ? "Already imported or previously skipped"
                          : task.description
                      }
                      primaryTypographyProps={{ fontWeight: 650 }}
                    />
                  </ListItemButton>
                </motion.div>
              );
            })}
          </List>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setBucketDialogOpen(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={selectedBucketIds.length === 0}
            onClick={() => {
              importBucketTasks(selectedBucketIds);
              setBucketDialogOpen(false);
            }}
          >
            Import selected ({selectedBucketIds.length})
          </Button>
        </DialogActions>
      </Dialog>
      <Paper
        elevation={0}
        sx={{
          display: "flex",
          gap: 1,
          mb: 2.5,
          p: 1,
          alignItems: "center",
          flexWrap: { xs: "wrap", sm: "nowrap" },
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          bgcolor: "background.paper",
          "&:focus-within": {
            borderColor: "rgba(98,87,217,0.55)",
            boxShadow: "0 0 0 3px rgba(98,87,217,0.08)",
          },
        }}
      >
        <TextField
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              handleAdd();
            }
          }}
          fullWidth
          size="small"
          placeholder="What would you like to get done?"
          inputProps={{ "aria-label": "New task title" }}
          sx={{
            minWidth: 0,
            flex: { xs: "1 0 100%", sm: 1 },
            "& .MuiOutlinedInput-notchedOutline": { border: 0 },
          }}
        />
        <FormControl
          size="small"
          sx={{ minWidth: { xs: 0, sm: 140 }, flex: { xs: 1, sm: "0 0 auto" } }}
        >
          <InputLabel id="new-task-category-label">Category</InputLabel>
          <Select
            labelId="new-task-category-label"
            value={category}
            label="Category"
            onChange={(e) => setCategory(e.target.value as string)}
          >
            {(categories || []).map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Tooltip title="Add task">
          <span>
            <Button
              variant="contained"
              onClick={handleAdd}
              disabled={!title.trim()}
              aria-label="Add task"
              sx={{ minWidth: { xs: 42, sm: 108 }, px: { xs: 1, sm: 1.5 } }}
            >
              <AddIcon sx={{ display: { xs: "block", sm: "none" } }} />
              <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
                Add task
              </Box>
            </Button>
          </span>
        </Tooltip>
      </Paper>
      {grouped.length === 0 ? (
        <Box
          sx={{
            display: "grid",
            justifyItems: "center",
            textAlign: "center",
            px: 2,
            py: { xs: 5, sm: 7 },
            borderRadius: 3,
            border: "1px dashed",
            borderColor: "divider",
            bgcolor: "action.hover",
          }}
        >
          <CheckCircleIcon sx={{ fontSize: 34, color: "primary.main", mb: 1.25, opacity: 0.85 }} />
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            A little breathing room
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            No tasks here yet. Add one above and make today yours.
          </Typography>
        </Box>
      ) : (
          <Box
            className="task-list-scroll"
            role="region"
            aria-label="Scrollable task list"
            tabIndex={0}
            sx={{
              maxHeight: { xs: "none", md: "min(58vh, 640px)" },
              overflowY: { xs: "visible", md: "auto" },
              overflowX: { xs: "visible", md: "hidden" },
              overscrollBehaviorY: "contain",
              scrollBehavior: "smooth",
              pr: { md: 0.75 },
            }}
          >
            {grouped.map(([d, list]) => (
              <Box key={d} sx={{ mb: 2 }}>
                <Typography
                  variant="subtitle2"
                  sx={{ mb: 1, color: "text.primary", fontWeight: 700 }}
                >
                  {isToday(parseISO(d))
                    ? `Today — ${fmt(parseISO(d), "PPP")}`
                    : isTomorrow(parseISO(d))
                      ? `Tomorrow — ${fmt(parseISO(d), "PPP")}`
                      : fmt(parseISO(d), "PPP")}
                </Typography>
                <TaskList
                  tasks={list}
                  selectionMode={bulkSelectionEnabled}
                  selectedTaskIds={selectedTaskIdSet}
                  onToggleTaskSelection={(id) =>
                    setSelectedTaskIds((selected) =>
                      selected.includes(id)
                        ? selected.filter((selectedId) => selectedId !== id)
                        : [...selected, id],
                    )
                  }
                  onDelete={(id) => dispatch(deleteTask(id))}
                  onEdit={handleEdit}
                  onToggle={(id) => {
                    const t = list.find((x) => x.id === id);
                    if (
                      t &&
                      t.dependsOn &&
                      t.availableAt &&
                      new Date(t.availableAt) > new Date()
                    )
                      return;
                    dispatch(toggleComplete(id));
                  }}
                  onAddSubtask={(taskId, title) =>
                    dispatch(addSubtask({ taskId, title }))
                  }
                  onToggleSubtask={(taskId, subtaskId) =>
                    dispatch(toggleSubtask({ taskId, subtaskId }))
                  }
                  onDeleteSubtask={(taskId, subtaskId) =>
                    dispatch(deleteSubtask({ taskId, subtaskId }))
                  }
                  onEditSubtask={(taskId, subtaskId, title) =>
                    dispatch(editSubtask({ taskId, subtaskId, title }))
                  }
                />
              </Box>
            ))}
          </Box>
      )}
      <Snackbar
        open={Boolean(notice)}
        autoHideDuration={3200}
        onClose={() => setNotice("")}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setNotice("")}
          severity="success"
          variant="filled"
          sx={{ borderRadius: 2.5 }}
        >
          {notice}
        </Alert>
      </Snackbar>
    </Box>
  );
}
