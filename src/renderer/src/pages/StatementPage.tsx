import React from "react";
import { Card, CardContent, Stack, Tooltip, Typography } from "@mui/material";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { useNavigate, useOutletContext } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { Money } from "../components/Money";
import { StatementEntry, TitleType } from "../types";

interface OutletContext {
  searchText: string;
}

function formatDate(value?: string | null) {
  if (!value) {
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleDateString("pt-BR");
}

function getTypeLabel(type: TitleType) {
  return type === TitleType.RECEBER ? "Entrada" : "Saida";
}

export function StatementPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const { searchText } = useOutletContext<OutletContext>();
  const [rows, setRows] = React.useState<StatementEntry[]>([]);
  const [loading, setLoading] = React.useState(false);

  const fetchRows = React.useCallback(async () => {
    setLoading(true);
    try {
      const result = await financeApi.getStatementEntries(30);
      setRows(result);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    void fetchRows();
  }, [fetchRows]);

  const filtered = React.useMemo(() => {
    const search = searchText.trim().toLowerCase();
    if (!search) {
      return rows;
    }
    return rows.filter((row) => {
      const haystack = `${row.personName} ${row.history} ${row.note ?? ""}`.toLowerCase();
      return haystack.includes(search);
    });
  }, [rows, searchText]);

  const columns = React.useMemo<GridColDef[]>(
    () => [
      {
        field: "dateEffective",
        headerName: "Data",
        width: 110,
        valueGetter: (value) => formatDate(value as string)
      },
      {
        field: "type",
        headerName: "Fluxo",
        width: 110,
        valueGetter: (value) => getTypeLabel(value as TitleType)
      },
      {
        field: "personName",
        headerName: "Pessoa",
        flex: 1,
        minWidth: 160
      },
      {
        field: "history",
        headerName: "Histórico",
        flex: 1,
        minWidth: 200
      },
      {
        field: "paymentMethod",
        headerName: "Forma",
        width: 140
      },
      {
        field: "bankAccountLabelSnapshot",
        headerName: "Conta",
        width: 150,
        valueGetter: (value) => (value ? String(value) : "-")
      },
      {
        field: "note",
        headerName: "Observacao",
        flex: 1,
        minWidth: 180,
        renderCell: (params) => {
          const value = String(params.value ?? "").trim();
          if (!value) {
            return "-";
          }
          return (
            <Tooltip title={value} placement="top">
              <Typography variant="body2" noWrap>
                {value}
              </Typography>
            </Tooltip>
          );
        }
      },
      {
        field: "total",
        headerName: "Valor",
        width: 140,
        renderCell: (params) => {
          const row = params.row as StatementEntry;
          const signedValue = row.type === TitleType.PAGAR ? -row.total : row.total;
          return <Money value={signedValue} color={row.type === TitleType.PAGAR ? "error" : "success"} />;
        }
      }
    ],
    []
  );

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Extrato (ultimos 30 dias)</Typography>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={filtered}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 25, page: 0 } } }}
            onRowClick={(params) => navigate(`/titles/${(params.row as StatementEntry).titleId}`)}
            slots={{
              noRowsOverlay: () => (
                <Stack height="100%" alignItems="center" justifyContent="center">
                  <Typography>Nenhum lancamento encontrado.</Typography>
                </Stack>
              )
            }}
          />
        </CardContent>
      </Card>
    </Stack>
  );
}
