import { createTheme } from "@mui/material/styles";

export const getTheme = (mode: "light" | "dark" = "light") =>
  createTheme({
    palette: {
      mode,
      primary: {
        main: mode === "light" ? "#6257D9" : "#A99FFF",
        light: mode === "light" ? "#8379E8" : "#C7C0FF",
        dark: mode === "light" ? "#4B41B5" : "#8174E8",
        contrastText: "#FFFFFF",
      },
      secondary: {
        main: mode === "light" ? "#4A9D89" : "#7CCBB5",
        contrastText: mode === "light" ? "#FFFFFF" : "#10221D",
      },
      background: {
        default: mode === "light" ? "#F6F7FA" : "#111319",
        paper: mode === "light" ? "#FFFFFF" : "#1B1E26",
      },
      text: {
        primary: mode === "light" ? "#20232D" : "#F2F1F8",
        secondary: mode === "light" ? "#747887" : "#A4A6B2",
      },
      divider: mode === "light" ? "#E9EAF0" : "#2D303A",
    },
    shape: { borderRadius: 4 },
    typography: {
      fontFamily: [
        "-apple-system",
        "BlinkMacSystemFont",
        '"SF Pro Display"',
        '"Segoe UI"',
        "Roboto",
        "system-ui",
        "sans-serif",
      ].join(","),
      h1: { fontWeight: 750, letterSpacing: "-0.045em" },
      h2: { fontWeight: 750, letterSpacing: "-0.04em" },
      h3: { fontWeight: 750, letterSpacing: "-0.04em" },
      h4: { fontWeight: 750, letterSpacing: "-0.04em" },
      h5: { fontWeight: 700, letterSpacing: "-0.025em" },
      h6: { fontWeight: 700, letterSpacing: "-0.02em" },
      body1: { fontSize: "0.96rem" },
      button: { fontWeight: 650, textTransform: "none" },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          html: { scrollBehavior: "smooth" },
          body: {
            minWidth: 320,
            backgroundColor: mode === "light" ? "#F6F7FA" : "#111319",
            backgroundImage:
              mode === "light"
                ? "radial-gradient(ellipse at 82% 0%, rgba(98,87,217,0.055), transparent 34rem)"
                : "radial-gradient(ellipse at 82% 0%, rgba(125,112,231,0.09), transparent 34rem)",
          },
          "::selection": {
            background: mode === "light" ? "rgba(98,87,217,0.18)" : "rgba(169,159,255,0.3)",
          },
          "@media (prefers-reduced-motion: reduce)": {
            "*, *::before, *::after": {
              scrollBehavior: "auto !important",
              animationDuration: "0.01ms !important",
              animationIterationCount: "1 !important",
              transitionDuration: "0.01ms !important",
            },
          },
        },
      },
      MuiPaper: {
        styleOverrides: {
          root: {
            backgroundImage: "none",
            backgroundClip: "border-box",
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 10,
            transition: "background-color 160ms ease, color 160ms ease, transform 160ms ease, box-shadow 160ms ease",
          },
        },
      },
      MuiIconButton: {
        styleOverrides: {
          root: {
            transition: "background-color 160ms ease, color 160ms ease, transform 160ms ease",
            "&:active": { transform: "scale(0.96)" },
          },
        },
      },
      MuiCard: {
        styleOverrides: {
          root: { borderRadius: 16 },
        },
      },
    },
  });

export type AppTheme = ReturnType<typeof getTheme>;
