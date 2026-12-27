import { useState } from "react";
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import BedtimeRoundedIcon from "@mui/icons-material/BedtimeRounded";
import DirectionsRunRoundedIcon from "@mui/icons-material/DirectionsRunRounded";
import EditRoundedIcon from "@mui/icons-material/EditRounded";
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded";
import MoreHorizRoundedIcon from "@mui/icons-material/MoreHorizRounded";
import RestaurantRoundedIcon from "@mui/icons-material/RestaurantRounded";
import SelfImprovementRoundedIcon from "@mui/icons-material/SelfImprovementRounded";
import WorkRoundedIcon from "@mui/icons-material/WorkRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import { useDispatch, useSelector } from "react-redux";
import type { RootState } from "../redux/store";
import type { DayActivityIcon, LeisureActivity as LeisureActivityItem } from "../types";
import {
  addLeisureActivity,
  deleteLeisureActivity,
  editLeisureActivity,
} from "../redux/slices/tasksSlice";

const iconOptions: { value: DayActivityIcon; label: string; icon: React.ReactNode }[] = [
  { value: "reading", label: "Read", icon: <MenuBookRoundedIcon /> },
  { value: "exercise", label: "Move", icon: <DirectionsRunRoundedIcon /> },
  { value: "mindfulness", label: "Reset", icon: <SelfImprovementRoundedIcon /> },
  { value: "meal", label: "Cook", icon: <RestaurantRoundedIcon /> },
  { value: "work", label: "Create", icon: <WorkRoundedIcon /> },
  { value: "sleep", label: "Rest", icon: <BedtimeRoundedIcon /> },
  { value: "other", label: "Other", icon: <MoreHorizRoundedIcon /> },
];

type Draft = { title: string; description: string; icon: DayActivityIcon };
const emptyDraft: Draft = { title: "", description: "", icon: "reading" };

export default function LeisureActivities() {
  const dispatch = useDispatch();
  const activities = useSelector((state: RootState) => state.tasks.leisureActivities);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<LeisureActivityItem | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);

  function openNew() {
    setEditing(null);
    setDraft(emptyDraft);
    setOpen(true);
  }

  function openEdit(activity: LeisureActivityItem) {
    setEditing(activity);
    setDraft({
      title: activity.title,
      description: activity.description,
      icon: activity.icon,
    });
    setOpen(true);
  }

  function save() {
    const title = draft.title.trim();
    if (!title) return;
    if (editing) {
      dispatch(editLeisureActivity({ id: editing.id, changes: { ...draft, title } }));
    } else {
      dispatch(addLeisureActivity({ ...draft, title }));
    }
    setOpen(false);
  }

  return (
    <>
      <Paper
        elevation={0}
        sx={{
          mt: 2.5,
          p: { xs: 2, sm: 2.5 },
          borderRadius: 3.5,
          border: "1px solid",
          borderColor: "divider",
          background:
            "linear-gradient(120deg, rgba(238,170,92,0.09), transparent 48%), background.paper",
        }}
      >
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 2, mb: 1.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
              Little things that refill you
            </Typography>
            <Typography variant="body2" color="text.secondary">
              A menu of good ideas for your next free moment.
            </Typography>
          </Box>
          <Button onClick={openNew} startIcon={<AddRoundedIcon />} variant="outlined" sx={{ flexShrink: 0 }}>
            Add idea
          </Button>
        </Box>
        {activities.length ? (
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
            {activities.map((activity) => {
              const icon = iconOptions.find((option) => option.value === activity.icon)?.icon;
              return (
                <Tooltip
                  key={activity.id}
                  arrow
                  placement="top"
                  title={
                    <Box sx={{ py: 0.4 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                        {activity.title}
                      </Typography>
                      <Box component="ul" sx={{ m: "4px 0 0", pl: 2.2, "& li::marker": { color: "secondary.main" } }}>
                        {(activity.description.trim()
                          ? activity.description.split(/\n|,/).map((item) => item.trim()).filter(Boolean)
                          : ["A lovely option for a slower moment."]).map((item, index) => (
                          <Typography component="li" variant="caption" key={`${item}-${index}`}>
                            {item}
                          </Typography>
                        ))}
                      </Box>
                    </Box>
                  }
                >
                  <Paper
                    elevation={0}
                    sx={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 0.5,
                      pl: 1.25,
                      pr: 0.5,
                      py: 0.45,
                      borderRadius: 99,
                      border: "1px solid",
                      borderColor: "divider",
                      bgcolor: "background.paper",
                      transition: "transform 160ms ease, border-color 160ms ease",
                      "&:hover": { transform: "translateY(-2px)", borderColor: "secondary.main" },
                    }}
                  >
                    <Box sx={{ display: "inline-flex", color: "secondary.main" }}>{icon}</Box>
                    <Typography variant="body2" sx={{ fontWeight: 650 }}>{activity.title}</Typography>
                    <IconButton size="small" aria-label={`Edit ${activity.title}`} onClick={() => openEdit(activity)}>
                      <EditRoundedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                    <IconButton
                      size="small"
                      aria-label={`Delete ${activity.title}`}
                      onClick={() => dispatch(deleteLeisureActivity(activity.id))}
                    >
                      <DeleteOutlineRoundedIcon sx={{ fontSize: 16 }} />
                    </IconButton>
                  </Paper>
                </Tooltip>
              );
            })}
          </Box>
        ) : (
          <Box sx={{ py: 2.5, textAlign: "center", border: "1px dashed", borderColor: "divider", borderRadius: 3 }}>
            <SelfImprovementRoundedIcon sx={{ color: "secondary.main", mb: 0.5 }} />
            <Typography variant="body2" color="text.secondary">
              Save a few feel-good ideas to find them when you need a reset.
            </Typography>
          </Box>
        )}
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle sx={{ fontWeight: 800 }}>{editing ? "Edit leisure idea" : "Add a little joy"}</DialogTitle>
        <DialogContent sx={{ display: "grid", gap: 2, pt: "12px !important" }}>
          <TextField
            autoFocus
            label="Activity"
            value={draft.title}
            onChange={(event) => setDraft({ ...draft, title: event.target.value })}
            inputProps={{ maxLength: 80 }}
            fullWidth
          />
          <TextField
            label="Ideas to show on hover"
            placeholder={"Take a short walk\nTry a new route"}
            value={draft.description}
            onChange={(event) => setDraft({ ...draft, description: event.target.value })}
            inputProps={{ maxLength: 300 }}
            multiline
            minRows={2}
            fullWidth
          />
          <TextField
            select
            label="Icon"
            value={draft.icon}
            onChange={(event) => setDraft({ ...draft, icon: event.target.value as DayActivityIcon })}
          >
            {iconOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>{option.icon}{option.label}</Box>
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ p: 2.5, pt: 1 }}>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={save} variant="contained" disabled={!draft.title.trim()}>
            {editing ? "Save changes" : "Add idea"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
