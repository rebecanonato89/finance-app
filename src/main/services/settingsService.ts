import fs from "node:fs";
import path from "node:path";
import { app } from "electron";
import type { ReminderSettings } from "../../shared/types";

function getSettingsFilePath() {
  const userDataPath = app.getPath("userData");
  fs.mkdirSync(userDataPath, { recursive: true });
  return path.join(userDataPath, "settings.json");
}

function normalizeSettings(settings: Partial<ReminderSettings> | null | undefined): ReminderSettings {
  return {
    lastBackupReminderAt: settings?.lastBackupReminderAt ?? null,
    lastOverdueReminderAt: settings?.lastOverdueReminderAt ?? null,
    snoozeBackupUntil: settings?.snoozeBackupUntil ?? null
  };
}

export class SettingsService {
  getReminderSettings(): ReminderSettings {
    const filePath = getSettingsFilePath();
    if (!fs.existsSync(filePath)) {
      return normalizeSettings({});
    }
    const raw = fs.readFileSync(filePath, "utf8");
    try {
      const parsed = JSON.parse(raw) as Partial<ReminderSettings>;
      return normalizeSettings(parsed);
    } catch {
      return normalizeSettings({});
    }
  }

  updateReminderSettings(update: Partial<ReminderSettings>): ReminderSettings {
    const current = this.getReminderSettings();
    const merged: ReminderSettings = {
      lastBackupReminderAt: update.lastBackupReminderAt ?? current.lastBackupReminderAt,
      lastOverdueReminderAt: update.lastOverdueReminderAt ?? current.lastOverdueReminderAt,
      snoozeBackupUntil: update.snoozeBackupUntil ?? current.snoozeBackupUntil
    };

    const filePath = getSettingsFilePath();
    fs.writeFileSync(filePath, JSON.stringify(merged, null, 2));
    return merged;
  }
}
