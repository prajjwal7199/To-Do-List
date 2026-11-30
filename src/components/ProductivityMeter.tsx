import React, { useMemo } from "react";
import { Box, Typography, LinearProgress } from "@mui/material";
import { useSelector } from "react-redux";
import { RootState } from "../redux/store";
import { parseISO, format } from "date-fns";
import type { ProductivitySettings } from "../types";

type Props = { date?: string };

export default function ProductivityMeter({ date }: Props) {
  const rawTasks = useSelector((s: any) => s.tasks?.items ?? []) as unknown;
  const tasks = Array.isArray(rawTasks)
    ? (rawTasks as any[])
    : Object.values(rawTasks as Record<string, any>);
  const settings = useSelector(
    (s: RootState) => s.productivity as ProductivitySettings,
  );

  const { completed, total, pct } = useMemo(() => {
    const list = date ? tasks.filter((t) => t.date === date) : tasks;
    const total = list.length;
    const completed = list.filter((t) => t.completed).length;
    const pct = total === 0 ? 0 : completed / total;
    return { completed, total, pct };
  }, [tasks, date]);

  const thresholds = settings?.thresholds || {
    green: 1,
    yellow: 0.75,
    orange: 0.5,
    red: 0.25,
  };
  const color: "error" | "warning" | "secondary" | "success" =
    pct >= thresholds.green
      ? "success"
      : pct >= thresholds.yellow
        ? "secondary"
        : pct >= thresholds.orange
          ? "warning"
          : "error";

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ color: "text.primary" }}>
        {date ? `Productivity for ${format(parseISO(date), "PPP")}` : "Overall Productivity"}
      </Typography>
      <Typography variant="h6" sx={{ fontWeight: 700 }}>
        {Math.round(pct * 100)}%
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {`${completed} / ${total} completed`}
      </Typography>
      <Box sx={{ mt: 1 }}>
        <LinearProgress
          variant="determinate"
          value={pct * 100}
          color={color}
          sx={{
            height: 12,
            borderRadius: 99,
            background: "transparent",
            "& .MuiLinearProgress-bar": {
              background: "linear-gradient(90deg,#7b61ff,#00d4ff)",
            },
          }}
        />
      </Box>
    </Box>
  );
}
