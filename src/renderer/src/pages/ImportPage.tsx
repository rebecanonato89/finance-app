import React, { useState } from "react";
import { Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { UploadFile } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ImportReport } from "../types";

export function ImportPage() {
  const { showToast } = useToast();
  const [filePath, setFilePath] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);

  const handlePick = async () => {
    const selected = await financeApi.selectImportFile();
    if (!selected) {
      return;
    }
    setFilePath(selected);
  };

  const handleImport = async () => {
    if (!filePath) {
      showToast("Selecione um arquivo", "warning");
      return;
    }
    try {
      const result = await financeApi.importExcel(filePath);
      setReport(result);
      showToast("Importacao concluida", "success");
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Importar Excel</Typography>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Button variant="outlined" startIcon={<UploadFile />} onClick={handlePick}>
              Selecionar arquivo
            </Button>
            {filePath ? <Typography variant="body2">Arquivo: {filePath}</Typography> : null}
            <Button variant="contained" onClick={handleImport}>
              Importar
            </Button>
          </Stack>
        </CardContent>
      </Card>
      {report ? (
        <Card>
          <CardContent>
            <Typography variant="h6">Relatorio</Typography>
            <pre style={{ whiteSpace: "pre-wrap" }}>{JSON.stringify(report, null, 2)}</pre>
          </CardContent>
        </Card>
      ) : null}
    </Stack>
  );
}
