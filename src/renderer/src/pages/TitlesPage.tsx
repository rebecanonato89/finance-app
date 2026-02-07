import React, { useCallback, useMemo, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography
} from "@mui/material";
import {
  AccountBalanceWalletOutlined,
  Add,
  Autorenew,
  CheckCircleOutline,
  ReportProblemOutlined,
  WarningAmber
} from "@mui/icons-material";
import { DataGrid, GridActionsCellItem, GridColDef } from "@mui/x-data-grid";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Money } from "../components/Money";
import { StatusChip } from "../components/StatusChip";
import { CreateTitleDto, Title, TitleOrigin, TitleStatus, TitleType } from "../types";

interface OutletContext {
  searchText: string;
}

function dateOnly(value?: string | Date | null) {
  if (!value) {
    return "";
  }
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  if (typeof value === "string") {
    return value.slice(0, 10);
  }
  return "";
}

function idToNumericRef(id?: string | null) {
  if (!id) {
    return "";
  }
  const hex = id.replace(/-/g, "");
  if (!hex) {
    return "";
  }
  try {
    return BigInt(`0x${hex}`).toString();
  } catch {
    return "";
  }
}

export function TitlesPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { searchText } = useOutletContext<OutletContext>();
  const [searchParams] = useSearchParams();

  const [titles, setTitles] = useState<Title[]>([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TitleType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<TitleStatus | "">("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<Title | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  const debouncedSearch = useDebouncedValue(searchText, 300);

  const [form, setForm] = useState<CreateTitleDto>({
    type: TitleType.PAGAR,
    personName: "",
    personDoc: "",
    history: "",
    dueDate: new Date().toISOString().slice(0, 10),
    amountOriginal: 0,
    origin: "MANUAL" as TitleOrigin
  });

  const fetchTitles = useCallback(async () => {
    setLoading(true);
    try {
      const list = await financeApi.listTitles({
        type: typeFilter === "ALL" ? undefined : typeFilter,
        status: statusFilter || undefined
      });
      setTitles(list);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast, typeFilter, statusFilter]);

  React.useEffect(() => {
    void fetchTitles();
  }, [fetchTitles]);

  React.useEffect(() => {
    const overdueParam = searchParams.get("overdue");
    if (overdueParam === "1") {
      setOverdueOnly(true);
    }
  }, [searchParams]);

  const filtered = useMemo(() => {
    const search = debouncedSearch.trim().toLowerCase();
    return titles.filter((title) => {
      if (overdueOnly && !title.isOverdue) {
        return false;
      }
      if (dueFrom && dateOnly(title.dueDate) < dueFrom) {
        return false;
      }
      if (dueTo && dateOnly(title.dueDate) > dueTo) {
        return false;
      }
      if (search) {
        const haystack = `${title.personName} ${title.personDoc} ${title.history}`.toLowerCase();
        if (!haystack.includes(search)) {
          return false;
        }
      }
      return true;
    });
  }, [titles, overdueOnly, dueFrom, dueTo, debouncedSearch]);

  const rows = useMemo(
    () =>
      filtered.map((title) => ({
        ...title,
        ref: idToNumericRef(title.id),
        createdAtDisplay: dateOnly(title.createdAt ?? title.createdDate),
        dueDateDisplay: dateOnly(title.dueDate)
      })),
    [filtered]
  );

  const kpis = useMemo(() => {
    const totals: Record<TitleStatus, number> = {
      ABERTO: 0,
      PARCIAL: 0,
      QUITADO: 0,
      CANCELADO: 0
    };
    let overdue = 0;
    for (const title of filtered) {
      totals[title.status] += title.amountOriginal;
      if (title.isOverdue) {
        overdue += title.amountOriginal;
      }
    }
    return { totals, overdue };
  }, [filtered]);

  const handleCreate = async () => {
    try {
      const errors: Record<string, string> = {};
      if (!form.personName.trim()) {
        errors.personName = "Informe o nome";
      }
      if (!form.personDoc.trim()) {
        errors.personDoc = "Informe o documento";
      }
      if (!form.history.trim()) {
        errors.history = "Informe o historico";
      }
      if (!form.dueDate) {
        errors.dueDate = "Informe o vencimento";
      }
      if (Number(form.amountOriginal) <= 0) {
        errors.amountOriginal = "Informe um valor valido";
      }
      setFormErrors(errors);
      if (Object.keys(errors).length > 0) {
        return;
      }

      const dto: CreateTitleDto = {
        ...form,
        amountOriginal: Number(form.amountOriginal)
      };
      const created = await financeApi.createTitle(dto);
      showToast(`Título criado: ${created.personName}`, "success");
      setCreateOpen(false);
      await fetchTitles();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleCancel = async (title: Title, reason?: string) => {
    try {
      await financeApi.cancelTitle(title.id, reason);
      showToast("Título cancelado", "success");
      setConfirmCancel(null);
      await fetchTitles();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "ref",
        headerName: "Ref",
        width: 140
      },
      {
        field: "type",
        headerName: "Tipo",
        width: 90
      },
      {
        field: "createdAtDisplay",
        headerName: "Criado em",
        width: 120
      },
      {
        field: "personName",
        headerName: "Nome",
        flex: 1,
        minWidth: 180
      },
      {
        field: "personDoc",
        headerName: "CNPJ/CPF",
        width: 140
      },
      {
        field: "history",
        headerName: "Historico",
        flex: 1,
        minWidth: 200
      },
      {
        field: "dueDateDisplay",
        headerName: "Vencimento",
        width: 120
      },
      {
        field: "amountOriginal",
        headerName: "Valor Original",
        width: 140,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "totalLancado",
        headerName: "Total Lancado",
        width: 140,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "saldo",
        headerName: "Saldo",
        width: 140,
        renderCell: (params) => <Money value={params.value} color={params.value < 0 ? "error" : undefined} />
      },
      {
        field: "status",
        headerName: "Status",
        width: 120,
        renderCell: (params) => <StatusChip status={params.value} />
      },
      {
        field: "isOverdue",
        headerName: "Atrasado",
        width: 100,
        renderCell: (params) => (params.value ? <WarningAmber color="error" /> : "-")
      },
      {
        field: "actions",
        type: "actions",
        width: 120,
        getActions: (params) => [
          <GridActionsCellItem
            key="open"
            label="Abrir"
            onClick={() => navigate(`/titles/${params.id}`)}
            showInMenu
          />,
          <GridActionsCellItem
            key="cancel"
            label="Cancelar título"
            onClick={() => setConfirmCancel(params.row as Title)}
            showInMenu
            disabled={(params.row as Title).status === TitleStatus.CANCELADO}
          />
        ]
      }
    ],
    [navigate]
  );

  return (
    <Stack spacing={3}>
      <Grid container spacing={2}>
        <Grid item xs={12} md={3}>
          <Card sx={{ borderLeft: "4px solid", borderColor: "grey.400" }}>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center">
                <AccountBalanceWalletOutlined color="action" />
                <Typography variant="overline">Aberto</Typography>
              </Stack>
              <Typography variant="h6">
                <Money value={kpis.totals.ABERTO} />
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card sx={{ borderLeft: "4px solid", borderColor: "warning.main" }}>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center">
                <Autorenew color="warning" />
                <Typography variant="overline">Parcial</Typography>
              </Stack>
              <Typography variant="h6">
                <Money value={kpis.totals.PARCIAL} />
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card sx={{ borderLeft: "4px solid", borderColor: "success.main" }}>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center">
                <CheckCircleOutline color="success" />
                <Typography variant="overline">Quitado</Typography>
              </Stack>
              <Typography variant="h6">
                <Money value={kpis.totals.QUITADO} />
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={3}>
          <Card sx={{ borderLeft: "4px solid", borderColor: "error.main" }}>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center">
                <ReportProblemOutlined color="error" />
                <Typography variant="overline">Atrasado</Typography>
              </Stack>
              <Typography variant="h6">
                <Money value={kpis.overdue} />
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Card>
        <CardContent>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems="center">
            <ToggleButtonGroup
              value={typeFilter}
              exclusive
              onChange={(_, value) => setTypeFilter(value)}
              size="small"
            >
              <ToggleButton value="ALL">Todos</ToggleButton>
              <ToggleButton value={TitleType.PAGAR}>Pagar</ToggleButton>
              <ToggleButton value={TitleType.RECEBER}>Receber</ToggleButton>
            </ToggleButtonGroup>

            <FormControl size="small" sx={{ minWidth: 160 }}>
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value as TitleStatus | "")}
              >
                <MenuItem value="">Todos</MenuItem>
                <MenuItem value={TitleStatus.ABERTO}>Aberto</MenuItem>
                <MenuItem value={TitleStatus.PARCIAL}>Parcial</MenuItem>
                <MenuItem value={TitleStatus.QUITADO}>Quitado</MenuItem>
                <MenuItem value={TitleStatus.CANCELADO}>Cancelado</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={<Checkbox checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)} />}
              label="Somente atrasados"
            />
            <TextField
              type="date"
              size="small"
              label="Vencimento de"
              InputLabelProps={{ shrink: true }}
              value={dueFrom}
              onChange={(event) => setDueFrom(event.target.value)}
            />
            <TextField
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={dueTo}
              onChange={(event) => setDueTo(event.target.value)}
            />
            <Box flex={1} />
            <Button variant="contained" startIcon={<Add />} onClick={() => setCreateOpen(true)}>
              Novo título
            </Button>
          </Stack>
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={rows}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
            slots={{
              noRowsOverlay: () => (
                <Stack height="100%" alignItems="center" justifyContent="center">
                  <Typography>Nenhum título encontrado.</Typography>
                </Stack>
              )
            }}
            getRowClassName={(params) => {
              if (params.row.status === TitleStatus.CANCELADO) {
                return "row-canceled";
              }
              if (params.row.isOverdue) {
                return "row-overdue";
              }
              return "";
            }}
            sx={{
              "& .row-overdue": {
                backgroundColor: "rgba(239, 68, 68, 0.14)"
              },
              "& .row-overdue:hover": {
                backgroundColor: "rgba(239, 68, 68, 0.2)"
              },
              "& .row-canceled": {
                opacity: 0.6
              }
            }}
          />
        </CardContent>
      </Card>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Novo título</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <FormControl fullWidth size="small">
              <InputLabel>Tipo</InputLabel>
              <Select
                label="Tipo"
                value={form.type}
                onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as TitleType }))}
              >
                <MenuItem value={TitleType.PAGAR}>Pagar</MenuItem>
                <MenuItem value={TitleType.RECEBER}>Receber</MenuItem>
              </Select>
            </FormControl>
            <TextField
              label="Nome"
              size="small"
              value={form.personName}
              error={Boolean(formErrors.personName)}
              helperText={formErrors.personName}
              onChange={(event) => setForm((prev) => ({ ...prev, personName: event.target.value }))}
            />
            <TextField
              label="CNPJ/CPF"
              size="small"
              value={form.personDoc}
              error={Boolean(formErrors.personDoc)}
              helperText={formErrors.personDoc}
              onChange={(event) => setForm((prev) => ({ ...prev, personDoc: event.target.value }))}
            />
            <TextField
              label="Historico"
              size="small"
              value={form.history}
              error={Boolean(formErrors.history)}
              helperText={formErrors.history}
              onChange={(event) => setForm((prev) => ({ ...prev, history: event.target.value }))}
            />
            <TextField
              label="Data vencimento"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={form.dueDate}
              error={Boolean(formErrors.dueDate)}
              helperText={formErrors.dueDate}
              onChange={(event) => setForm((prev) => ({ ...prev, dueDate: event.target.value }))}
            />
            <TextField
              label="Valor original"
              type="number"
              size="small"
              value={form.amountOriginal}
              error={Boolean(formErrors.amountOriginal)}
              helperText={formErrors.amountOriginal}
              onChange={(event) => setForm((prev) => ({ ...prev, amountOriginal: Number(event.target.value) }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmCancel)}
        title="Cancelar título"
        description="Tem certeza que deseja cancelar este título?"
        onClose={() => setConfirmCancel(null)}
        onConfirm={(reason) => confirmCancel && void handleCancel(confirmCancel, reason)}
        showReason
      />
    </Stack>
  );
}

function useDebouncedValue(value: string, delay: number) {
  const [debounced, setDebounced] = useState(value);

  React.useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);

  return debounced;
}
