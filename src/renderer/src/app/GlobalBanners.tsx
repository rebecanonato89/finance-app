import React from "react";
import { Alert, Button, Stack } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "./ToastProvider";
import type { DueTodayCounts, ExportFilters, OverdueCounts, ReminderSettings } from "../types";
import { dateOnly } from "../../../shared/rules";

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const ONE_WEEK_MS = 7 * ONE_DAY_MS;

function parseDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed;
}

function shouldShowBackupReminder(settings: ReminderSettings, now: Date) {
  const last = parseDate(settings.lastBackupReminderAt);
  const snoozeUntil = parseDate(settings.snoozeBackupUntil ?? null);
  if (snoozeUntil && now <= snoozeUntil) {
    return false;
  }
  if (!last) {
    return true;
  }
  return now.getTime() - last.getTime() >= ONE_WEEK_MS;
}

export function GlobalBanners() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [showBackup, setShowBackup] = React.useState(false);
  const [overdueCounts, setOverdueCounts] = React.useState<OverdueCounts | null>(null);
  const [dueTodayCounts, setDueTodayCounts] = React.useState<DueTodayCounts | null>(null);

  const checkBackupReminder = React.useCallback(async (settings: ReminderSettings, now: Date) => {
    setShowBackup(shouldShowBackupReminder(settings, now));
  }, []);

  const checkOverdueReminder = React.useCallback(async (settings: ReminderSettings, now: Date) => {
    const today = dateOnly(now);
    const lastOverdueDay = dateOnly(settings.lastOverdueReminderAt);
    if (lastOverdueDay && lastOverdueDay === today) {
      return;
    }

    const counts = await financeApi.getOverdueCounts();
    if (counts.total > 0) {
      setOverdueCounts(counts);
      await financeApi.notifyReminder({
        title: "Vencidos",
        body: `Pagar: ${counts.pagar} | Receber: ${counts.receber}`
      });
    }
    const dueToday = await financeApi.getDueTodayCounts();
    if (dueToday.total > 0) {
      setDueTodayCounts(dueToday);
      await financeApi.notifyReminder({
        title: "Vencem hoje",
        body: `Pagar: ${dueToday.pagar} | Receber: ${dueToday.receber}`
      });
    }
    await financeApi.updateReminderSettings({ lastOverdueReminderAt: now.toISOString() });
  }, []);

  React.useEffect(() => {
    const runChecks = async () => {
      const settings = await financeApi.getReminderSettings();
      const now = new Date();
      await checkBackupReminder(settings, now);
      await checkOverdueReminder(settings, now);
    };

    void runChecks();
  }, [checkBackupReminder, checkOverdueReminder]);

  const handleExportNow = async () => {
    try {
      const filters: ExportFilters = {
        type: null,
        status: null,
        overdueOnly: false,
        searchText: "",
        dueDateFrom: null,
        dueDateTo: null
      };
      const result = await financeApi.exportExcel(filters);
      if (!result) {
        showToast("Exportacao cancelada", "info");
        return;
      }
      await financeApi.updateReminderSettings({
        lastBackupReminderAt: new Date().toISOString(),
        snoozeBackupUntil: null
      });
      setShowBackup(false);
      showToast("Backup exportado", "success");
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleSnooze = async () => {
    const until = new Date(Date.now() + ONE_WEEK_MS).toISOString();
    await financeApi.updateReminderSettings({ snoozeBackupUntil: until });
    setShowBackup(false);
  };

  const handleDismiss = async () => {
    await financeApi.updateReminderSettings({ lastBackupReminderAt: new Date().toISOString() });
    setShowBackup(false);
  };

  const handleViewOverdue = () => {
    navigate({ pathname: "/", search: "?overdue=1" });
  };

  if (!showBackup && !overdueCounts && !dueTodayCounts) {
    return null;
  }

  return (
    <Stack spacing={2} mb={2}>
      {showBackup ? (
        <Alert
          severity="warning"
          action={
            <Stack direction={{ xs: "column", md: "row" }} spacing={1}>
              <Button color="inherit" size="small" onClick={handleExportNow}>
                Exportar agora
              </Button>
              <Button color="inherit" size="small" onClick={handleSnooze}>
                Adiar 7 dias
              </Button>
              <Button color="inherit" size="small" onClick={handleDismiss}>
                Dispensar
              </Button>
            </Stack>
          }
        >
          Backup recomendado: exporte o banco
        </Alert>
      ) : null}

      {overdueCounts ? (
        <Alert
          severity="info"
          action={
            <Button color="inherit" size="small" onClick={handleViewOverdue}>
              Ver vencidos
            </Button>
          }
        >
          Vencidos: pagar {overdueCounts.pagar} | receber {overdueCounts.receber}
        </Alert>
      ) : null}

      {dueTodayCounts ? (
        <Alert severity="info">
          Vencem hoje: pagar {dueTodayCounts.pagar} | receber {dueTodayCounts.receber}
        </Alert>
      ) : null}
    </Stack>
  );
}
