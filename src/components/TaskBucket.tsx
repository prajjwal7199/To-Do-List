import React, { useState } from "react";
import {
  Box,
  Button,
  Typography,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { useSelector, useDispatch } from "react-redux";
import type { RootState } from "../redux/store";
import { format } from "date-fns";
import { copyTaskToDate } from "../redux/slices/tasksSlice";
import TaskList from "./TaskList";
import {
  addTask,
  deleteTask,
  toggleComplete,
  editTask,
  addSubtask,
  toggleSubtask,
  deleteSubtask,
  editSubtask,
} from "../redux/slices/tasksSlice";

export default function TaskBucket() {
  const rawTasks = useSelector((s: any) => s.tasks?.items ?? []) as unknown;
  const tasks: any[] = Array.isArray(rawTasks)
    ? (rawTasks as any[])
    : Object.values(rawTasks as Record<string, any>);
  const dispatch = useDispatch();
  const unassigned = tasks.filter((t) => !t.date && !t.backlog && !t.dependsOn);

  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const categories = useSelector((s: any) => s.tasks.categories as { id: string; name: string }[]);
  const defCat = categories?.find((c) => c.name.toLowerCase() === "personal")?.id || categories?.[0]?.id;
  const [category, setCategory] = useState<string | undefined>(defCat);

  function handleAdd() {
    if (!title.trim()) return;
    dispatch(addTask({ title: title.trim(), description: desc.trim(), category }));
    setTitle("");
    setDesc("");
  }

  function handleEdit(tid: string) {
    const t = unassigned.find((x) => x.id === tid);
    if (!t) return;
    const newTitle = window.prompt("Edit task title", t.title);
    if (newTitle === null) return;
    const newDesc = window.prompt("Edit task description", t.description || "");
    dispatch(
      editTask({
        id: tid,
        changes: { title: newTitle, description: newDesc || "" },
      }),
    );
  }

  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 1, color: "text.primary" }}>
        Global Task Bucket
      </Typography>
      <Typography
        variant="body2"
        color="text.secondary"
        sx={{ display: "block", mb: 2 }}
      >
        Keep reusable tasks here. They stay independent until you import them
        into a day from the Tasks tab.
      </Typography>

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1,
          mb: 1,
          alignItems: "center",
          p: 1.5,
          borderRadius: 3,
          background:
            "linear-gradient(115deg, rgba(123,97,255,0.12), rgba(0,212,255,0.08))",
          border: "1px solid",
          borderColor: "divider",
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
          size="small"
          placeholder="Add a reusable task..."
          fullWidth
          sx={{
            flex: "1 1 220px",
            bgcolor: "background.paper",
            borderRadius: 2,
          }}
        />
        <FormControl size="small" sx={{ minWidth: 150 }}>
          <InputLabel id="bucket-new-cat">Category</InputLabel>
          <Select labelId="bucket-new-cat" value={category} label="Category" onChange={(e) => setCategory(e.target.value as string)}>
            {(categories || []).map((c) => (
              <MenuItem key={c.id} value={c.id}>
                {c.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Button
          variant="contained"
          onClick={handleAdd}
          startIcon={<AddIcon />}
          sx={{ borderRadius: 2.5, fontWeight: 700, textTransform: "none" }}
        >
          Add to bucket
        </Button>
      </Box>
      <TextField
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            handleAdd();
          }
        }}
        size="small"
        placeholder="Description (optional)"
        fullWidth
        sx={{ mb: 2, bgcolor: "background.paper", borderRadius: 2 }}
      />

      {unassigned.length === 0 ? (
        <Typography
          color="text.secondary"
          sx={{
            p: 3,
            textAlign: "center",
            border: "1px dashed",
            borderColor: "divider",
            borderRadius: 3,
          }}
        >
          Your bucket is empty. Add a reusable task above, then import it into
          any day when you need it.
        </Typography>
      ) : (
        <TaskList
          tasks={unassigned}
          onDelete={(id) => dispatch(deleteTask(id))}
          onEdit={handleEdit}
          onToggle={(id) => dispatch(toggleComplete(id))}
          onAddToDate={(id) => {
            const today = format(new Date(), "yyyy-MM-dd");
            dispatch(copyTaskToDate({ id, date: today }));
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
      )}
    </Box>
  );
}
