import React from "react";
import { Card, CardContent, Stack, Typography } from "@mui/material";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { useNavigate } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import type { AuditLog, AuditLogPage, Title } from "../types";

function parseJson(value?: string | null): Record<string, unknown> | null {
  if (!value) {
    return null;
  }
  try {
    return JSON.parse(value) as Record<string, unknown>;
  } catch {
    return null;
  }
}

function getEventLabel(eventType?: string | null) {
  if (!eventType) {
    return "-";
  }
  if (eventType.startsWith("IMPORT_")) {
    return "Importacao";
  }
  switch (eventType) {
    case "TITLE_CREATED":
      return "Título criado";
    case "TITLE_UPDATED":
      return "Título atualizado";
    case "TITLE_CANCELED":
      return "Título cancelado";
    case "ENTRY_CREATED":
      return "Lançamento criado";
    case "ENTRY_CANCELED":
      return "Lançamento cancelado";
    case "EXPORT_EXECUTED":
      return "Exportacao";
    case "BANK_ACCOUNT_DEACTIVATED":
      return "Conta bancaria inativada";
    case "BANK_ACCOUNT_TRANSFERRED":
      return "Transferencia de saldo";
    case "BANK_ACCOUNT_SYSTEM_EDITED":
      return "Conta bancaria configurada";
    default:
      return eventType;
  }
}

function getEventSummary(log?: AuditLog) {
  if (!log) {
    return "-";
  }
  const payload = parseJson(log.afterJson) ?? parseJson(log.beforeJson);
  const reason = payload?.reason ?? payload?.motivo;
  if (typeof reason === "string" && reason.trim()) {
    return `Motivo: ${reason}`;
  }
  if (log.eventType.startsWith("IMPORT_")) {
    return "Importacao executada";
  }
  if (log.eventType === "EXPORT_EXECUTED") {
    return "Exportacao executada";
  }
  if (log.eventType === "BANK_ACCOUNT_DEACTIVATED") {
    return "Conta bancaria inativada";
  }
  if (log.eventType === "BANK_ACCOUNT_TRANSFERRED") {
    const amount = payload?.balanceTransferred ?? payload?.balance;
    if (typeof amount === "number") {
      return `Saldo transferido: ${amount.toFixed(2)}`;
    }
    return "Saldo transferido";
  }
  if (log.eventType === "BANK_ACCOUNT_SYSTEM_EDITED") {
    return "Conta configurada";
  }
  return "Evento registrado";
}

function getReference(log: AuditLog | undefined, titleLookup: Record<string, string>) {
  if (!log) {
    return "-";
  }
  const payload = parseJson(log.afterJson) ?? parseJson(log.beforeJson);
  if (payload && typeof payload.personName === "string" && payload.personName.trim()) {
    return payload.personName;
  }
  if (payload && typeof payload.history === "string" && payload.history.trim()) {
    return payload.history;
  }
  if (payload && typeof payload.titleId === "string" && titleLookup[payload.titleId]) {
    return titleLookup[payload.titleId];
  }
  return "-";
}

function getTitleId(log: AuditLog) {
  if (log.entityType === "TITLE" && log.entityId) {
    return log.entityId;
  }
  const payload = parseJson(log.afterJson) ?? parseJson(log.beforeJson);
  if (payload && typeof payload.titleId === "string") {
    return payload.titleId;
  }
  return null;
}

export function HistoryPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [page, setPage] = React.useState(0);
  const [pageSize, setPageSize] = React.useState(100);
  const [rows, setRows] = React.useState<AuditLog[]>([]);
  const [rowCount, setRowCount] = React.useState(0);
  const [loading, setLoading] = React.useState(false);
  const [titleLookup, setTitleLookup] = React.useState<Record<string, string>>({});

  const fetchPage = React.useCallback(async () => {
    setLoading(true);
    try {
      const [result, titles] = await Promise.all([
        financeApi.listAudit({
          limit: pageSize,
          offset: page * pageSize
        }),
        financeApi.listTitles()
      ]);
      const lookup: Record<string, string> = {};
      (titles as Title[]).forEach((title) => {
        const person = title.personName?.trim();
        const history = title.history?.trim();
        lookup[title.id] = person || history || title.id;
      });
      setRows(result.items);
      setRowCount(result.total);
      setTitleLookup(lookup);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, showToast]);

  React.useEffect(() => {
    void fetchPage();
  }, [fetchPage]);

  const columns = React.useMemo<GridColDef[]>(
    () => [
      {
        field: "createdAt",
        headerName: "Data/Hora",
        width: 170,
        valueGetter: (value) => new Date((value ?? "") as string).toLocaleString("pt-BR")
      },
      {
        field: "entityType",
        headerName: "Entidade",
        width: 140
      },
      {
        field: "eventType",
        headerName: "Acao",
        width: 180,
        valueGetter: (value) => getEventLabel(value as string)
      },
      {
        field: "summary",
        headerName: "Resumo",
        flex: 1,
        minWidth: 220,
        valueGetter: (_value, row) => getEventSummary(row as AuditLog)
      },
      {
        field: "reference",
        headerName: "Referencia",
        flex: 1,
        minWidth: 200,
        valueGetter: (_value, row) => getReference(row as AuditLog, titleLookup)
      }
    ],
    [titleLookup]
  );

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Históricos</Typography>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={rows}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            paginationMode="server"
            rowCount={rowCount}
            paginationModel={{ page, pageSize }}
            onPaginationModelChange={(model) => {
              setPage(model.page);
              setPageSize(model.pageSize);
            }}
            pageSizeOptions={[50, 100, 200]}
            onRowClick={(params) => {
              const titleId = getTitleId(params.row as AuditLog);
              if (titleId) {
                navigate(`/titles/${titleId}`);
              }
            }}
            getRowClassName={(params) => (getTitleId(params.row as AuditLog) ? "row-clickable" : "")}
            sx={{
              "& .row-clickable": {
                cursor: "pointer"
              }
            }}
          />
        </CardContent>
      </Card>
    </Stack>
  );
}
