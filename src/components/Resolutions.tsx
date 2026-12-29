import { useMemo, useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Paper,
  TextField,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import LocalFireDepartmentRoundedIcon from "@mui/icons-material/LocalFireDepartmentRounded";
import SpaRoundedIcon from "@mui/icons-material/SpaRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import { format } from "date-fns";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import type { Resolution } from "../types";
import {
  addResolution,
  deleteResolution,
  editResolution,
  toggleResolution,
} from "../redux/slices/tasksSlice";
import { getLocalDateKey, getPreviousDateKey } from "../utils/streaks";

function getStreaks(dates: string[]) {
  const ordered = Array.from(new Set(dates)).sort();
  let run = 0;
  let runStart = "";
  let best = 0;
  let bestStart = "";
  let bestEnd = "";
  let previous = "";
  for (const date of ordered) {
    if (previous && getPreviousDateKey(date) === previous) {
      run += 1;
    } else {
      run = 1;
      runStart = date;
    }
    if (run > best) {
      best = run;
      bestStart = runStart;
      bestEnd = date;
    }
    previous = date;
  }
  const lastDate = ordered[ordered.length - 1];
  const today = getLocalDateKey();
  const current = lastDate === today || lastDate === getPreviousDateKey(today) ? run : 0;
  return { current, best, bestStart, bestEnd };
}

type Props = { onBack: () => void };

export default function Resolutions({ onBack }: Props) {
  const dispatch = useDispatch();
  const resolutions = useSelector((state: RootState) => state.tasks.resolutions);
  const [editing, setEditing] = useState<Resolution | null>(null);
  const [draft, setDraft] = useState("");
  const [open, setOpen] = useState(false);
  const today = getLocalDateKey();
  const [selectedDate, setSelectedDate] = useState(today);
  const checkedCount = resolutions.filter((item) => item.checkedDates.includes(selectedDate)).length;
  const progress = resolutions.length ? (checkedCount / resolutions.length) * 100 : 0;
  const totalCheckIns = useMemo(
    () => resolutions.reduce((total, item) => total + item.checkedDates.length, 0),
    [resolutions],
  );

  function showAdd() {
    setEditing(null);
    setDraft("");
    setOpen(true);
  }

  function showEdit(resolution: Resolution) {
    setEditing(resolution);
    setDraft(resolution.title);
    setOpen(true);
  }

  function save() {
    const title = draft.trim();
    if (!title) return;
    if (editing) dispatch(editResolution({ id: editing.id, title }));
    else dispatch(addResolution(title));
    setOpen(false);
  }

  return (
    <Box>
      <Button onClick={onBack} startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 2 }}>
        Back to my day
      </Button>
      <Paper
        elevation={0}
        sx={{
          p: { xs: 2.5, sm: 4 },
          mb: 2.5,
          overflow: "hidden",
          borderRadius: 4,
          border: "1px solid",
          borderColor: "divider",
          background:
            "radial-gradient(ellipse at 85% 5%, rgba(243,163,99,0.18), transparent 42%), linear-gradient(125deg, rgba(98,87,217,0.07), transparent 65%), background.paper",
        }}
      >
        <Box sx={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 2 }}>
          <Box sx={{ maxWidth: 540 }}>
            <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: "0.13em" }}>
              A YEAR OF SHOWING UP
            </Typography>
            <Typography variant="h5" sx={{ mt: 0.35, fontWeight: 850 }}>
              Small promises. Real momentum.
            </Typography>
            <Typography color="text.secondary" sx={{ mt: 0.75 }}>
              Forgot to check in? Choose the day you completed it and keep your streak true to you.
            </Typography>
          </Box>
          <Button onClick={showAdd} variant="contained" startIcon={<AddRoundedIcon />} sx={{ borderRadius: 2.5 }}>
            Add resolution
          </Button>
        </Box>
        <LinearProgress
          variant="determinate"
          value={progress}
          sx={{
            mt: 3,
            height: 8,
            borderRadius: 99,
            bgcolor: "action.hover",
            "& .MuiLinearProgress-bar": { borderRadius: 99, background: "linear-gradient(90deg,#6257D9,#54BFA2)" },
          }}
        />
        <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mt: 0.75 }}>
          <Typography variant="caption" color="text.secondary">
            {selectedDate === today ? "Today’s promises" : "Promises kept"}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 750 }}>{checkedCount} of {resolutions.length}</Typography>
        </Box>
        <Box sx={{ display: "flex", gap: 1, mt: 2, flexWrap: "wrap" }}>
          <Paper elevation={0} sx={{ py: 0.9, px: 1.25, borderRadius: 2.5, bgcolor: "rgba(239,103,59,0.09)" }}>
            <Typography variant="caption" color="text.secondary">Total check-ins</Typography>
            <Typography sx={{ fontWeight: 850, fontVariantNumeric: "tabular-nums" }}>{totalCheckIns}</Typography>
          </Paper>
          <Paper elevation={0} sx={{ py: 0.9, px: 1.25, borderRadius: 2.5, bgcolor: "rgba(98,87,217,0.08)" }}>
            <Typography variant="caption" color="text.secondary">Check-in date</Typography>
            <TextField
              type="date"
              size="small"
              value={selectedDate}
              onChange={(event) => {
                const value = event.target.value;
                if (value && value <= today) setSelectedDate(value);
              }}
              inputProps={{ max: today, "aria-label": "Resolution check-in date" }}
              sx={{ mt: 0.5, "& .MuiInputBase-input": { py: 0.5, fontWeight: 750 } }}
            />
          </Paper>
        </Box>
      </Paper>

      {resolutions.length ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "repeat(2,minmax(0,1fr))" }, gap: 1.5 }}>
          {resolutions.map((resolution) => {
            const streak = getStreaks(resolution.checkedDates);
            const checkedOnSelectedDate = resolution.checkedDates.includes(selectedDate);
            return (
              <Paper
                key={resolution.id}
                elevation={0}
                sx={{
                  p: 2,
                  borderRadius: 3.5,
                  border: "1px solid",
                  borderColor: checkedOnSelectedDate ? "rgba(74,157,137,0.45)" : "divider",
                  background: checkedOnSelectedDate
                    ? "linear-gradient(145deg,rgba(74,157,137,0.09),background.paper 62%)"
                    : "background.paper",
                  transition: "transform 170ms ease, border-color 170ms ease",
                  "&:hover": { transform: "translateY(-2px)", borderColor: "primary.light" },
                }}
              >
                <Box sx={{ display: "flex", alignItems: "flex-start", gap: 1 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 780, overflowWrap: "anywhere" }}>{resolution.title}</Typography>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, mt: 1 }}>
                      <Typography variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, color: streak.current ? "#E5683F" : "text.secondary", fontWeight: 750 }}>
                        <LocalFireDepartmentRoundedIcon sx={{ fontSize: 17 }} />
                        {streak.current} day{streak.current === 1 ? "" : "s"} current
                      </Typography>
                      <Typography variant="caption" sx={{ display: "inline-flex", alignItems: "center", gap: 0.4, color: "text.secondary" }}>
                        <SpaRoundedIcon sx={{ fontSize: 16 }} />
                        Best: {streak.best} day{streak.best === 1 ? "" : "s"}
                        {streak.bestStart && ` · ${format(new Date(`${streak.bestStart}T12:00:00`), "MMM d")}–${format(new Date(`${streak.bestEnd}T12:00:00`), "MMM d")}`}
                      </Typography>
                    </Box>
                  </Box>
                  <IconButton aria-label={`Edit ${resolution.title}`} size="small" onClick={() => showEdit(resolution)}>
                    <EditRoundedIcon fontSize="small" />
                  </IconButton>
                  <IconButton aria-label={`Delete ${resolution.title}`} size="small" color="error" onClick={() => dispatch(deleteResolution(resolution.id))}>
                    <DeleteOutlineRoundedIcon fontSize="small" />
                  </IconButton>
                </Box>
                <Button
                  fullWidth
                  onClick={() => dispatch(toggleResolution({ id: resolution.id, date: selectedDate }))}
                  startIcon={<CheckRoundedIcon />}
                  variant={checkedOnSelectedDate ? "contained" : "outlined"}
                  color={checkedOnSelectedDate ? "success" : "primary"}
                  sx={{ mt: 1.75, borderRadius: 2.5 }}
                >
                  {checkedOnSelectedDate
                    ? selectedDate === today
                      ? "Kept today’s promise"
                      : "Marked for this day"
                    : `I showed up${selectedDate === today ? " today" : ` on ${format(new Date(`${selectedDate}T12:00:00`), "MMM d")}`}`}
                </Button>
              </Paper>
            );
          })}
        </Box>
      ) : (
        <Paper elevation={0} sx={{ py: 6, px: 2, textAlign: "center", borderRadius: 3.5, border: "1px dashed", borderColor: "divider" }}>
          <SpaRoundedIcon sx={{ fontSize: 34, color: "primary.main", mb: 1 }} />
          <Typography sx={{ fontWeight: 750 }}>Make this year your own</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
            Add a resolution and celebrate every day you make space for it.
          </Typography>
          <Button onClick={showAdd} variant="contained" startIcon={<AddRoundedIcon />}>Create your first resolution</Button>
        </Paper>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>{editing ? "Edit resolution" : "A promise to yourself"}</DialogTitle>
        <DialogContent sx={{ pt: "12px !important" }}>
          <TextField
            autoFocus
            fullWidth
            label="What would you like to keep showing up for?"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); save(); } }}
            inputProps={{ maxLength: 120 }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 1 }}>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={save} variant="contained" disabled={!draft.trim()}>{editing ? "Save" : "Add resolution"}</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
