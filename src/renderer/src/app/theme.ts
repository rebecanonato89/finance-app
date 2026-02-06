import { createTheme } from "@mui/material/styles";

export function buildTheme(mode: "light" | "dark") {
  return createTheme({
    palette: {
      mode,
      primary: { main: mode === "light" ? "#0f766e" : "#22c55e" },
      secondary: { main: mode === "light" ? "#ea580c" : "#fb923c" },
      background: {
        default: mode === "light" ? "#f8fafc" : "#0b0f14",
        paper: mode === "light" ? "#ffffff" : "#111827"
      }
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
      h5: { fontWeight: 700 }
    }
  });
}
