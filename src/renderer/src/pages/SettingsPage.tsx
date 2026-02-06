import React from "react";
import { Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { BackupOutlined, FolderOpenOutlined } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";

export function SettingsPage() {
  const { showToast } = useToast();

  const handleExportBackup = async () => {
    try {
      const result = await financeApi.exportBackup();
      if (!result) {
        showToast("Exportacao cancelada", "info");
        return;
      }
      showToast("Backup exportado", "success");
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Configurações</Typography>

      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Typography variant="subtitle1">Backups locais</Typography>
            <Typography variant="body2" color="text.secondary">
              O backup exportado e o arquivo mais recente da pasta de backups (data-YYYYMMDD-HHMM.db).
            </Typography>
            <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
              {/* <Button
                variant="outlined"
                startIcon={<FolderOpenOutlined />}
                onClick={() => financeApi.openDataFolder()}
              >
                Abrir pasta de dados
              </Button> */}
              <Button
                variant="outlined"
                startIcon={<FolderOpenOutlined />}
                onClick={() => financeApi.openBackupsFolder()}
              >
                Abrir pasta de backups
              </Button>
              <Button variant="contained" startIcon={<BackupOutlined />} onClick={handleExportBackup}>
                Exportar backup
              </Button>
            </Stack>
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
