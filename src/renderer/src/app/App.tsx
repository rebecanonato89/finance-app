import React, { useEffect, useMemo, useState } from "react";
import { CssBaseline, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Button, ThemeProvider } from "@mui/material";
import { HashRouter, Route, Routes } from "react-router-dom";
import { buildTheme } from "./theme";
import { ToastProvider } from "./ToastProvider";
import { AppShell } from "../components/AppShell";
import { TitlesPage } from "../pages/TitlesPage";
import { TitleDetailPage } from "../pages/TitleDetailPage";
import { BankAccountsPage } from "../pages/BankAccountsPage";
import { HistoryPage } from "../pages/HistoryPage";
import { StatementPage } from "../pages/StatementPage";
import { VendorsPage } from "../pages/VendorsPage";
import { ImportPage } from "../pages/ImportPage";
import { ImportBatchesPage } from "../pages/ImportBatchesPage";
import { ExportPage } from "../pages/ExportPage";
import { SettingsPage } from "../pages/SettingsPage";
import { financeApi } from "../api/financeApi";

export function App() {
  const [mode, setMode] = useState<"light" | "dark">("light");
  const [searchText, setSearchText] = useState("");
  const [dbIssue, setDbIssue] = useState<string | null>(null);
  const theme = useMemo(() => buildTheme(mode), [mode]);

  useEffect(() => {
    financeApi.onDatabaseIssue((payload) => {
      setDbIssue(payload.message);
    });
  }, []);

  const handleRestore = async () => {
    await financeApi.restoreLatestBackup();
  };

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <ToastProvider>
        <HashRouter>
          <Routes>
            <Route
              element={
                <AppShell
                  mode={mode}
                  onToggleMode={() => setMode((prev) => (prev === "light" ? "dark" : "light"))}
                  searchText={searchText}
                  onSearchChange={setSearchText}
                />
              }
            >
              <Route index element={<TitlesPage />} />
              <Route path="titles/:id" element={<TitleDetailPage />} />
              <Route path="statement" element={<StatementPage />} />
              <Route path="vendors" element={<VendorsPage />} />
              <Route path="bank-accounts" element={<BankAccountsPage />} />
              <Route path="history" element={<HistoryPage />} />
              <Route path="import" element={<ImportPage />} />
              <Route path="import-batches" element={<ImportBatchesPage />} />
              <Route path="export" element={<ExportPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>
          </Routes>
        </HashRouter>
      </ToastProvider>
      <Dialog open={Boolean(dbIssue)} maxWidth="sm" fullWidth>
        <DialogTitle>Banco indisponivel</DialogTitle>
        <DialogContent>
          <DialogContentText>{dbIssue}</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDbIssue(null)} color="inherit">
            Fechar
          </Button>
          <Button variant="contained" color="error" onClick={handleRestore}>
            Restaurar ultimo backup
          </Button>
        </DialogActions>
      </Dialog>
    </ThemeProvider>
  );
}
