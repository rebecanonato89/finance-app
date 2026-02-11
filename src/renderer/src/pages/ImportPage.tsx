import React, { useCallback, useEffect, useState } from "react";
import { Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { DataGrid, GridActionsCellItem, GridColDef } from "@mui/x-data-grid";
import { Restore, UploadFile } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { ImportBatch, ImportReport } from "../types";

function formatDate(value?: string | null) {
  if (!value) {
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString("pt-BR");
}

export function ImportPage() {
  const { showToast } = useToast();
  const [filePath, setFilePath] = useState<string | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [batchesLoading, setBatchesLoading] = useState(false);
  const [confirmBatch, setConfirmBatch] = useState<ImportBatch | null>(null);

  const fetchBatches = useCallback(async () => {
    setBatchesLoading(true);
    try {
      const result = await financeApi.listImportBatches();
      setBatches(result);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setBatchesLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchBatches();
  }, [fetchBatches]);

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
      await fetchBatches();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleUndo = async () => {
    if (!confirmBatch) {
      return;
    }
    try {
      const result = await financeApi.undoImportBatch(confirmBatch.id);
      showToast(
        `Importacao desfeita. Removidos: ${result.removed}. Mantidos com lancamentos: ${result.keptWithEntries}.`,
        "success"
      );
      setConfirmBatch(null);
      await fetchBatches();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const columns = React.useMemo<GridColDef[]>(
    () => [
      {
        field: "createdAt",
        headerName: "Data/Hora",
        width: 180,
        valueGetter: (value) => formatDate(value as string)
      },
      {
        field: "fileName",
        headerName: "Arquivo",
        flex: 1,
        minWidth: 200
      },
      {
        field: "statsCreated",
        headerName: "Criados",
        width: 110,
        valueGetter: (_value, row) => (row as ImportBatch).stats.created
      },
      {
        field: "statsUpdated",
        headerName: "Atualizados",
        width: 130,
        valueGetter: (_value, row) => (row as ImportBatch).stats.updated
      },
      {
        field: "statsSkipped",
        headerName: "Ignorados",
        width: 120,
        valueGetter: (_value, row) => (row as ImportBatch).stats.skipped
      },
      {
        field: "actions",
        type: "actions",
        width: 140,
        getActions: (params) => [
          <GridActionsCellItem
            key="undo"
            label="Desfazer"
            icon={<Restore />}
            onClick={() => setConfirmBatch(params.row as ImportBatch)}
            showInMenu
          />
        ]
      }
    ],
    []
  );

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Importar Excel</Typography>
      <Card>
        <CardContent>
          <Stack spacing={2}>
            <Button variant="outlined" size="small" startIcon={<UploadFile />} onClick={handlePick}>
              Selecionar arquivo
            </Button>
            {filePath ? <Typography variant="body2">Arquivo: {filePath}</Typography> : null}
            <Button variant="contained" size="small" onClick={handleImport}>
              Importar
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="subtitle1">Importacoes recentes</Typography>
          <DataGrid
            autoHeight
            rows={batches}
            columns={columns}
            getRowId={(row) => row.id}
            loading={batchesLoading}
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
            slots={{
              noRowsOverlay: () => (
                <Stack height="100%" alignItems="center" justifyContent="center">
                  <Typography>Nenhuma importacao encontrada.</Typography>
                </Stack>
              )
            }}
          />
        </CardContent>
      </Card>
      {report ? (
        <Card>
          <CardContent>
            <Typography variant="h6">Relatorio</Typography>
            <Stack spacing={1} sx={{ marginTop: 1 }}>
              {report.globalError ? (
                <Typography color="error">{report.globalError}</Typography>
              ) : null}
              <Typography>Created: {report.created}</Typography>
              <Typography>Updated: {report.updated}</Typography>
              <Typography>Skipped: {report.skipped}</Typography>
              <Typography>Errors: {report.errors.length}</Typography>
              {report.errors.length > 0 ? (
                <Stack spacing={1} sx={{ marginTop: 1 }}>
                  {report.errors.map((error, index) => (
                    <Card key={`${error.row}-${index}`} variant="outlined">
                      <CardContent>
                        <Typography variant="subtitle2">Linha {error.row}</Typography>
                        <Typography variant="body2">{error.message}</Typography>
                        {error.fields.length > 0 ? (
                          <Typography variant="body2">
                            Campos: {error.fields.join(", ")}
                          </Typography>
                        ) : null}
                        {error.raw ? (
                          <pre style={{ whiteSpace: "pre-wrap", marginTop: 8 }}>
                            {JSON.stringify(error.raw, null, 2)}
                          </pre>
                        ) : null}
                      </CardContent>
                    </Card>
                  ))}
                </Stack>
              ) : null}
            </Stack>
          </CardContent>
        </Card>
      ) : null}

      <ConfirmDialog
        open={Boolean(confirmBatch)}
        title="Desfazer importacao"
        description={
          confirmBatch
            ? `Deseja desfazer a importacao do arquivo ${confirmBatch.fileName}? Somente titulos sem lancamentos serao removidos.`
            : ""
        }
        onClose={() => setConfirmBatch(null)}
        onConfirm={handleUndo}
        confirmText="Desfazer"
      />
    </Stack>
  );
}
