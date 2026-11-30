import React from "react";
import {
  Box,
  Dialog,
  DialogContent,
  DialogTitle,
  InputAdornment,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  TextField,
  Typography,
} from "@mui/material";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";

export type CommandAction = {
  id: string;
  label: string;
  detail: string;
  icon: React.ReactNode;
  run: () => void;
};

type Props = {
  open: boolean;
  actions: CommandAction[];
  onClose: () => void;
};

export default function CommandPalette({ open, actions, onClose }: Props) {
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);
  const listRef = React.useRef<HTMLUListElement | null>(null);

  const filteredActions = React.useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return actions;
    return actions.filter((action) =>
      `${action.label} ${action.detail}`.toLowerCase().includes(normalizedQuery),
    );
  }, [actions, query]);

  React.useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
  }, [open]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  React.useEffect(() => {
    if (!open || filteredActions.length === 0) return;
    listRef.current?.children
      .item(activeIndex)
      ?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [activeIndex, filteredActions.length, open]);

  const runAction = (action?: CommandAction) => {
    if (!action) return;
    action.run();
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" && filteredActions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % filteredActions.length);
    } else if (event.key === "ArrowUp" && filteredActions.length > 0) {
      event.preventDefault();
      setActiveIndex((index) => (index - 1 + filteredActions.length) % filteredActions.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      runAction(filteredActions[activeIndex]);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      aria-labelledby="command-palette-title"
      PaperProps={{
        sx: {
          mt: { xs: 1, sm: 8 },
          alignSelf: { xs: "flex-start", sm: "flex-start" },
          borderRadius: 3,
          border: "1px solid",
          borderColor: "divider",
          boxShadow: "0 24px 80px rgba(27,30,50,0.2)",
          overflow: "hidden",
        },
      }}
    >
      <DialogTitle id="command-palette-title" sx={{ pb: 1.5 }}>
        <Typography variant="overline" sx={{ color: "primary.main", fontWeight: 800, letterSpacing: "0.12em" }}>
          COMMAND CENTER
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Find a view or jump straight into an action.
        </Typography>
      </DialogTitle>
      <DialogContent sx={{ pt: 0, px: 2 }}>
        <TextField
          autoFocus
          fullWidth
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search views and actions…"
          inputProps={{
            "aria-label": "Search commands",
            "aria-controls": "command-list",
            "aria-activedescendant": filteredActions[activeIndex]
              ? `command-${filteredActions[activeIndex].id}`
              : undefined,
          }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon fontSize="small" color="action" />
              </InputAdornment>
            ),
          }}
          sx={{
            mb: 1.25,
            "& .MuiOutlinedInput-root": {
              borderRadius: 2.5,
              bgcolor: "action.hover",
            },
          }}
        />
        <List
          ref={listRef}
          id="command-list"
          role="listbox"
          aria-label="Available commands"
          disablePadding
          sx={{ maxHeight: "min(52vh, 440px)", overflowY: "auto", py: 0.25 }}
        >
          {filteredActions.map((action, index) => (
            <ListItemButton
              key={action.id}
              id={`command-${action.id}`}
              role="option"
              aria-selected={index === activeIndex}
              selected={index === activeIndex}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => runAction(action)}
              sx={{
                mb: 0.4,
                px: 1.2,
                py: 0.9,
                borderRadius: 2,
                "&.Mui-selected": { bgcolor: "rgba(98,87,217,0.09)" },
                "&.Mui-selected:hover": { bgcolor: "rgba(98,87,217,0.13)" },
              }}
            >
              <ListItemIcon
                sx={{
                  minWidth: 38,
                  color: index === activeIndex ? "primary.main" : "text.secondary",
                  "& .MuiSvgIcon-root": { fontSize: 20 },
                }}
              >
                {action.icon}
              </ListItemIcon>
              <ListItemText
                primary={action.label}
                secondary={action.detail}
                primaryTypographyProps={{ fontWeight: 650, fontSize: 14 }}
                secondaryTypographyProps={{ fontSize: 12 }}
              />
              {index === activeIndex && (
                <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                  ↵
                </Typography>
              )}
            </ListItemButton>
          ))}
          {filteredActions.length === 0 && (
            <Box sx={{ px: 1.5, py: 3, textAlign: "center" }}>
              <Typography variant="body2" color="text.secondary">
                No matching views or actions.
              </Typography>
            </Box>
          )}
        </List>
      </DialogContent>
      <Box
        sx={{
          px: 2.5,
          py: 1.25,
          borderTop: "1px solid",
          borderColor: "divider",
          display: "flex",
          justifyContent: "space-between",
          color: "text.secondary",
        }}
      >
        <Typography variant="caption">↑↓ Navigate · ↵ Open</Typography>
        <Typography variant="caption">Esc to close</Typography>
      </Box>
    </Dialog>
  );
}
