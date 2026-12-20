import React, { useState } from "react";
import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  LinearProgress,
  Paper,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import SelfImprovementRoundedIcon from "@mui/icons-material/SelfImprovementRounded";
import { format, parseISO } from "date-fns";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import {
  addDailyIntention,
  deleteDailyIntention,
  editDailyIntention,
  toggleDailyIntention,
} from "../redux/slices/tasksSlice";

type Props = {
  date: string;
};

export default function DailyIntentions({ date }: Props) {
  const theme = useTheme();
  const dispatch = useDispatch();
  const intentions = useSelector(
    (state: RootState) => state.tasks.dailyIntentions,
  );
  const [open, setOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");

  const checkedCount = intentions.filter((intention) =>
    intention.checkedDates?.includes(date),
  ).length;
  const progress = intentions.length
    ? (checkedCount / intentions.length) * 100
    : 0;
  const hoverContent = (
    <Box sx={{ width: 250, maxWidth: "100%" }}>
      <Typography
        variant="subtitle2"
        sx={{ mb: 0.75, fontWeight: 800, color: "inherit" }}
      >
        Your gentle reminders
      </Typography>
      {intentions.length ? (
        <Box
          component="ul"
          sx={{
            m: 0,
            pl: 2.25,
            display: "grid",
            gap: 0.65,
            "& li::marker": { color: theme.palette.secondary.main },
          }}
        >
          {intentions.map((intention) => {
            const checked = intention.checkedDates?.includes(date) ?? false;
            return (
              <Typography
                key={intention.id}
                component="li"
                variant="caption"
                sx={{
                  color: "inherit",
                  lineHeight: 1.4,
                  opacity: checked ? 0.68 : 1,
                  textDecoration: checked ? "line-through" : "none",
                  overflowWrap: "anywhere",
                }}
              >
                {intention.title}
              </Typography>
            );
          })}
        </Box>
      ) : (
        <Typography variant="caption" sx={{ color: "inherit" }}>
          Add a few small intentions to keep in mind throughout your day.
        </Typography>
      )}
      <Typography
        variant="caption"
        sx={{
          display: "block",
          mt: 1,
          pt: 0.75,
          borderTop: `1px solid ${theme.palette.divider}`,
          color: theme.palette.text.secondary,
        }}
      >
        {checkedCount} of {intentions.length} checked · Click to check in or edit
      </Typography>
    </Box>
  );

  function addIntention(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    dispatch(addDailyIntention(title));
    setNewTitle("");
  }

  function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = editTitle.trim();
    if (!editingId || !title) return;
    dispatch(editDailyIntention({ id: editingId, title }));
    setEditingId(null);
    setEditTitle("");
  }

  return (
    <>
      <Tooltip
        arrow
        placement="bottom-start"
        enterDelay={300}
        title={hoverContent}
        slotProps={{
          tooltip: {
            sx: {
              p: 1.5,
              borderRadius: 2.5,
              color: theme.palette.text.primary,
              bgcolor: theme.palette.background.paper,
              border: `1px solid ${theme.palette.divider}`,
              boxShadow:
                theme.palette.mode === "dark"
                  ? "0 12px 32px rgba(0,0,0,0.45)"
                  : "0 12px 32px rgba(35,31,75,0.18)",
            },
          },
          arrow: { sx: { color: theme.palette.background.paper } },
        }}
      >
        <Button
          onClick={() => setOpen(true)}
          startIcon={<SelfImprovementRoundedIcon />}
          aria-label={`Daily intentions: ${intentions.length} reminders`}
          sx={{
            minHeight: 40,
            px: 1.5,
            borderRadius: 2.5,
            border: "1px solid",
            borderColor: "rgba(98,87,217,0.2)",
            color: "text.primary",
            background:
              "linear-gradient(110deg, rgba(98,87,217,0.08), rgba(0,190,190,0.07))",
            textTransform: "none",
            fontWeight: 700,
            "&:hover": {
              borderColor: "primary.main",
              background:
                "linear-gradient(110deg, rgba(98,87,217,0.14), rgba(0,190,190,0.12))",
            },
          }}
        >
          Daily intentions
          <Box
            component="span"
            sx={{
              ml: 0.75,
              px: 0.8,
              py: 0.2,
              borderRadius: 5,
              bgcolor: "rgba(98,87,217,0.12)",
              color: "primary.main",
              fontSize: "0.75rem",
              fontWeight: 800,
              lineHeight: 1.5,
            }}
          >
            {intentions.length}
          </Box>
        </Button>
      </Tooltip>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        fullWidth
        maxWidth="sm"
        aria-labelledby="daily-intentions-title"
        PaperProps={{
          sx: {
            overflow: "hidden",
            borderRadius: 4,
            border: "1px solid",
            borderColor: "divider",
            background:
              "linear-gradient(145deg, rgba(123,97,255,0.09), transparent 42%), linear-gradient(320deg, rgba(0,212,190,0.08), transparent 46%), background.paper",
            boxShadow: "0 28px 90px rgba(35,31,75,0.22)",
          },
        }}
      >
        <DialogTitle
          id="daily-intentions-title"
          sx={{ display: "flex", alignItems: "flex-start", gap: 1.5, pt: 3, pb: 1 }}
        >
          <Box
            sx={{
              display: "grid",
              placeItems: "center",
              width: 44,
              height: 44,
              flexShrink: 0,
              borderRadius: 3,
              color: "white",
              background: "linear-gradient(135deg, #6257D9, #21B9BD)",
              boxShadow: "0 8px 20px rgba(98,87,217,0.25)",
            }}
          >
            <SelfImprovementRoundedIcon />
          </Box>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: "-0.03em" }}>
              A little compass for the day
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Gentle reminders to return to, not tasks to finish.
            </Typography>
            <Typography
              variant="caption"
              sx={{ display: "block", mt: 0.75, color: "primary.main", fontWeight: 700 }}
            >
              {format(parseISO(date), "EEEE, MMMM d")}
            </Typography>
          </Box>
          <IconButton
            aria-label="Close daily intentions"
            onClick={() => setOpen(false)}
            size="small"
          >
            <CloseRoundedIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ pt: 1.5, pb: 3 }}>
          <Paper
            elevation={0}
            sx={{
              mb: 2,
              p: 1.75,
              borderRadius: 3,
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Box sx={{ display: "flex", justifyContent: "space-between", gap: 1, mb: 1 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {intentions.length === 0
                  ? "Your space to begin"
                  : checkedCount === intentions.length
                    ? "You showed up for yourself"
                    : "A gentle check-in"}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: "nowrap" }}>
                {checkedCount} of {intentions.length}
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={progress}
              aria-label={`${checkedCount} of ${intentions.length} daily intentions checked`}
              sx={{
                height: 7,
                borderRadius: 5,
                bgcolor: "action.hover",
                "& .MuiLinearProgress-bar": {
                  borderRadius: 5,
                  background: "linear-gradient(90deg, #6257D9, #21B9BD)",
                },
              }}
            />
          </Paper>

          {intentions.length === 0 ? (
            <Box
              sx={{
                py: 3,
                px: 2,
                mb: 2,
                textAlign: "center",
                borderRadius: 3,
                border: "1px dashed",
                borderColor: "divider",
                color: "text.secondary",
              }}
            >
              <SelfImprovementRoundedIcon sx={{ fontSize: 30, color: "primary.main", mb: 0.75 }} />
              <Typography variant="body2" sx={{ fontWeight: 700, color: "text.primary" }}>
                What would you like to keep in mind?
              </Typography>
              <Typography variant="caption">
                Add small intentions like “take a breath” or “skip the scroll”.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mb: 2 }}>
              {intentions.map((intention) => {
                const checked = intention.checkedDates?.includes(date) ?? false;
                const editing = editingId === intention.id;
                return (
                  <Paper
                    key={intention.id}
                    elevation={0}
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      p: 1,
                      minHeight: 56,
                      borderRadius: 2.5,
                      border: "1px solid",
                      borderColor: checked ? "rgba(33,185,189,0.4)" : "divider",
                      bgcolor: checked ? "rgba(33,185,189,0.06)" : "background.paper",
                      transition: "background-color 160ms ease, border-color 160ms ease",
                    }}
                  >
                    <Checkbox
                      checked={checked}
                      onChange={() =>
                        dispatch(toggleDailyIntention({ id: intention.id, date }))
                      }
                      inputProps={{ "aria-label": `Mark "${intention.title}" for this day` }}
                      sx={{
                        color: "text.disabled",
                        "&.Mui-checked": { color: "#21A9A9" },
                      }}
                      checkedIcon={
                        <Box
                          sx={{
                            display: "grid",
                            placeItems: "center",
                            width: 22,
                            height: 22,
                            borderRadius: "50%",
                            color: "white",
                            bgcolor: "#21A9A9",
                          }}
                        >
                          <CheckRoundedIcon sx={{ fontSize: 16 }} />
                        </Box>
                      }
                    />
                    {editing ? (
                      <Box
                        component="form"
                        onSubmit={saveEdit}
                        sx={{ display: "flex", alignItems: "center", gap: 0.5, flex: 1 }}
                      >
                        <TextField
                          autoFocus
                          size="small"
                          value={editTitle}
                          onChange={(event) => setEditTitle(event.target.value)}
                          inputProps={{ maxLength: 100, "aria-label": "Edit daily intention" }}
                          fullWidth
                        />
                        <IconButton
                          type="submit"
                          aria-label="Save intention"
                          color="primary"
                          disabled={!editTitle.trim()}
                        >
                          <CheckRoundedIcon />
                        </IconButton>
                        <IconButton
                          aria-label="Cancel editing"
                          onClick={() => setEditingId(null)}
                        >
                          <CloseRoundedIcon />
                        </IconButton>
                      </Box>
                    ) : (
                      <>
                        <Typography
                          variant="body2"
                          sx={{
                            flex: 1,
                            minWidth: 0,
                            fontWeight: 600,
                            color: checked ? "text.secondary" : "text.primary",
                            textDecoration: checked ? "line-through" : "none",
                            overflowWrap: "anywhere",
                          }}
                        >
                          {intention.title}
                        </Typography>
                        <IconButton
                          aria-label={`Edit "${intention.title}"`}
                          size="small"
                          onClick={() => {
                            setEditingId(intention.id);
                            setEditTitle(intention.title);
                          }}
                        >
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                        <IconButton
                          aria-label={`Delete "${intention.title}"`}
                          size="small"
                          color="error"
                          onClick={() => dispatch(deleteDailyIntention(intention.id))}
                        >
                          <DeleteOutlineRoundedIcon fontSize="small" />
                        </IconButton>
                      </>
                    )}
                  </Paper>
                );
              })}
            </Box>
          )}

          <Box
            component="form"
            onSubmit={addIntention}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1,
              p: 1,
              borderRadius: 3,
              border: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <TextField
              value={newTitle}
              onChange={(event) => setNewTitle(event.target.value)}
              placeholder="Add a daily intention..."
              inputProps={{ maxLength: 100, "aria-label": "New daily intention" }}
              size="small"
              fullWidth
              variant="standard"
              InputProps={{ disableUnderline: true }}
              sx={{ px: 1, py: 0.5 }}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!newTitle.trim()}
              startIcon={<AddRoundedIcon />}
              sx={{ flexShrink: 0, borderRadius: 2.5, textTransform: "none", fontWeight: 700 }}
            >
              Add
            </Button>
          </Box>
        </DialogContent>
      </Dialog>
    </>
  );
}
