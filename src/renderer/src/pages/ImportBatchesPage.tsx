import React from "react";
import { Button, Card, CardContent, Stack, Typography } from "@mui/material";
import { DataGrid, GridActionsCellItem, GridColDef } from "@mui/x-data-grid";
import { Restore } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import type { ImportBatch } from "../types";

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

export function ImportBatchesPage() {
  const { showToast } = useToast();
  const [rows, setRows] = React.useState<ImportBatch[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [confirmBatch, setConfirmBatch] = React.useState<ImportBatch | null>(null);

  const fetchBatches = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await financeApi.listImportBatches();
      setRows(result);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    void fetchBatches();
  }, [fetchBatches]);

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
      <Typography variant="h5">Importacoes</Typography>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={rows}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            pageSizeOptions={[25, 50, 100]}
            initialState={{ pagination: { paginationModel: { pageSize: 25, page: 0 } } }}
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
