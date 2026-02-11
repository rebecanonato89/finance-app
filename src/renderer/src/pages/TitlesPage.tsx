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
  InputAdornment,
  MenuItem,
  Select,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography
} from "@mui/material";
import {
  AccountBalanceWalletOutlined,
  Add,
  Badge,
  Business,
  CalendarMonth,
  Description,
  NorthEast,
  Paid,
  Person,
  ReceiptLong,
  ReportProblemOutlined,
  SouthWest,
  WarningAmber
} from "@mui/icons-material";
import { DataGrid, GridActionsCellItem, GridColDef } from "@mui/x-data-grid";
import { useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Money } from "../components/Money";
import { StatusChip } from "../components/StatusChip";
import { formatDoc } from "../utils/formatters";
import {
  BankBalance,
  CreateTitleDto,
  DashboardSummary,
  Title,
  TitleOrigin,
  TitleStatus,
  TitleType
} from "../types";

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

export function TitlesPage() {
  const navigate = useNavigate();
  const { showToast } = useToast();
  const { searchText } = useOutletContext<OutletContext>();
  const [searchParams] = useSearchParams();

  const [titles, setTitles] = useState<Title[]>([]);
  const [loading, setLoading] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TitleType | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<TitleStatus | "ALL">("ALL");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState<Title | null>(null);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [summary, setSummary] = useState<DashboardSummary>({
    saldoEmConta: 0,
    recebidoQuitado: 0,
    pagoQuitado: 0,
    aReceberAberto: 0,
    aPagarAberto: 0,
    atrasadoPagar: 0,
    atrasadoReceber: 0
  });
  const [bankBalances, setBankBalances] = useState<BankBalance[]>([]);
  const [companies, setCompanies] = useState<string[]>([]);

  const debouncedSearch = useDebouncedValue(searchText, 300);

  const [form, setForm] = useState<CreateTitleDto>({
    type: TitleType.PAGAR,
    companyName: "",
    personName: "",
    personDoc: "",
    history: "",
    createdDate: new Date().toISOString().slice(0, 10),
    dueDate: new Date().toISOString().slice(0, 10),
    amountOriginal: 0,
    origin: "MANUAL" as TitleOrigin
  });

  const fetchTitles = useCallback(async () => {
    setLoading(true);
    try {
      const [list, dashboard, balances, companyList] = await Promise.all([
        financeApi.listTitles({
          type: typeFilter === "ALL" ? undefined : typeFilter,
          status: statusFilter === "ALL" ? undefined : statusFilter,
          companyName: companyFilter === "ALL" ? undefined : companyFilter
        }),
        financeApi.getDashboardSummary({ companyName: companyFilter === "ALL" ? undefined : companyFilter }),
        financeApi.getBankBalances(),
        financeApi.listCompanies()
      ]);
      setTitles(list);
      setSummary(dashboard);
      setBankBalances(balances);
      setCompanies(companyList);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast, typeFilter, statusFilter, companyFilter]);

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
        const haystack = `${title.personName} ${title.personDoc} ${title.history} ${title.companyName ?? ""}`.toLowerCase();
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
        dueDateDisplay: dateOnly(title.dueDate)
      })),
    [filtered]
  );

  const handleCreate = async () => {
    try {
      const errors: Record<string, string> = {};
      const docDigits = form.personDoc.replace(/\D/g, "");
      const isValidDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value);
      if (!form.companyName?.trim()) {
        errors.companyName = "Informe a coligada";
      }
      if (!form.personName.trim()) {
        errors.personName = "Informe o nome";
      }
      if (!form.personDoc.trim()) {
        errors.personDoc = "Informe o documento";
      } else if (docDigits.length !== 11 && docDigits.length !== 14) {
        errors.personDoc = "Informe um CNPJ/CPF valido";
      }
      if (!form.createdDate) {
        errors.createdDate = "Informe a data de emissao";
      } else if (!isValidDate(form.createdDate)) {
        errors.createdDate = "Data de emissao invalida";
      }
      if (!form.dueDate) {
        errors.dueDate = "Informe o vencimento";
      } else if (!isValidDate(form.dueDate)) {
        errors.dueDate = "Data de vencimento invalida";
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
        amountOriginal: Number(form.amountOriginal),
        companyName: form.companyName?.trim() || null,
        createdDate: form.createdDate || null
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
        field: "type",
        headerName: "Tipo",
        width: 100,
        renderCell: (params) => {
          const value = params.value as TitleType;
          const label = value === TitleType.RECEBER ? "Receber" : "Pagar";
          return (
            <Tooltip title={label} placement="top">
              <Box display="flex" alignItems="center" justifyContent="center" width="100%">
                {value === TitleType.RECEBER ? <NorthEast color="success" /> : <SouthWest color="warning" />}
              </Box>
            </Tooltip>
          );
        }
      },
      {
        field: "personName",
        headerName: "Nome",
        flex: 1,
        minWidth: 180
      },
      {
        field: "history",
        headerName: "Histórico",
        flex: 1,
        minWidth: 200,
        renderCell: (params) => {
          const value = String(params.value ?? "").trim();
          if (!value) {
            return "";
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
        field: "companyName",
        headerName: "Coligada",
        width: 140,
        renderCell: (params) => {
          const value = String(params.value ?? "").trim();
          if (!value) {
            return "";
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
        field: "personDoc",
        headerName: "CNPJ/CPF",
        width: 150,
        renderCell: (params) => {
          const formatted = formatDoc(params.value as string | null);
          if (!formatted) {
            return "";
          }
          return (
            <Tooltip title={formatted} placement="top">
              <Typography variant="body2" noWrap>
                {formatted}
              </Typography>
            </Tooltip>
          );
        }
      },
      {
        field: "dueDateDisplay",
        headerName: "Vencimento",
        width: 120
      },
      {
        field: "amountOriginal",
        headerName: "Valor",
        width: 130,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "paidAmount",
        headerName: "Pago/Recebido",
        width: 140,
        renderCell: (params) => {
          const row = params.row as Title;
          const label = row.type === TitleType.RECEBER ? "Valor recebido" : "Valor pago";
          return (
            <Tooltip title={label} placement="top">
              <Typography variant="body2">
                <Money value={row.paidAmount} />
              </Typography>
            </Tooltip>
          );
        }
      },
      {
        field: "saldo",
        headerName: "Saldo",
        width: 120,
        renderCell: (params) => {
          const row = params.row as Title;
          const displayValue = row.status === TitleStatus.QUITADO ? 0 : Number(params.value);
          return <Money value={displayValue} color={displayValue < 0 ? "error" : undefined} />;
        }
      },
      {
        field: "status",
        headerName: "Status",
        width: 110,
        renderCell: (params) => <StatusChip status={params.value} />
      },
      {
        field: "isOverdue",
        headerName: "Atrasado",
        width: 90,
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
      <Stack spacing={1}>
        <Typography variant="h6">Contas bancarias</Typography>
        {bankBalances.length === 0 ? (
          <Typography variant="body2" color="text.secondary">
            Nenhuma conta cadastrada.
          </Typography>
        ) : (
          <Grid container spacing={2}>
            {bankBalances.map((account) => (
              <Grid key={account.bankAccountId} item xs={12} sm={6} md={3}>
                <Card sx={{ borderLeft: "4px solid", borderColor: "divider" }}>
                  <CardContent sx={{ py: 1.25 }}>
                    <Typography variant="overline">{account.name}</Typography>
                    <Typography variant="subtitle1">
                      <Money value={account.balance} color={account.balance < 0 ? "error" : "success"} />
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
        )}
      </Stack>

      <Stack spacing={1}>
        <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems={{ xs: "flex-start", md: "center" }}>
          <Typography variant="h6">Resumo financeiro</Typography>
        </Stack>
        <Grid container spacing={2}>
          <Grid item xs={12} md={3}>
            <Card sx={{ borderLeft: "4px solid", borderColor: "success.main" }}>
              <CardContent sx={{ py: 1.5 }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <AccountBalanceWalletOutlined color="success" />
                    <Typography variant="overline">Saldo</Typography>
                  </Stack>
                  <Typography variant="subtitle1">
                    <Money value={summary.saldoEmConta} color={summary.saldoEmConta < 0 ? "error" : "success"} />
                  </Typography>
                  <Stack spacing={0.5}>
                    <Typography variant="body2" color="text.secondary">
                      Recebido (quitado): <Money value={summary.recebidoQuitado} />
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Pago (quitado): <Money value={summary.pagoQuitado} />
                    </Typography>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={3}>
            <Card sx={{ borderLeft: "4px solid", borderColor: "info.main" }}>
              <CardContent sx={{ py: 1.5 }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <NorthEast color="info" />
                    <Typography variant="overline">A receber</Typography>
                  </Stack>
                  <Typography variant="subtitle1">
                    <Money value={summary.aReceberAberto} />
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={3}>
            <Card sx={{ borderLeft: "4px solid", borderColor: "warning.main" }}>
              <CardContent sx={{ py: 1.5 }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <SouthWest color="warning" />
                    <Typography variant="overline">A pagar</Typography>
                  </Stack>
                  <Typography variant="subtitle1">
                    <Money value={summary.aPagarAberto} />
                  </Typography>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
          <Grid item xs={12} md={3}>
            <Card sx={{ borderLeft: "4px solid", borderColor: "error.main" }}>
              <CardContent sx={{ py: 1.5 }}>
                <Stack spacing={1}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <ReportProblemOutlined color="error" />
                    <Typography variant="overline">Atrasados</Typography>
                  </Stack>
                  <Stack spacing={0.5}>
                    <Typography variant="body2" color="text.secondary">
                      Pagar atrasado: <Money value={summary.atrasadoPagar} />
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Receber atrasado: <Money value={summary.atrasadoReceber} />
                    </Typography>
                  </Stack>
                </Stack>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </Stack>

      <Card>
        <CardContent>
          <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems="center">
            <ToggleButtonGroup
              value={typeFilter}
              exclusive
              onChange={(_, value) => setTypeFilter(value ?? "ALL")}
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
                onChange={(event) => setStatusFilter((event.target.value as TitleStatus | "ALL") ?? "ALL")}
              >
                <MenuItem value="ALL">Todos</MenuItem>
                <MenuItem value={TitleStatus.ABERTO}>Aberto</MenuItem>
                <MenuItem value={TitleStatus.PARCIAL}>Parcial</MenuItem>
                <MenuItem value={TitleStatus.QUITADO}>Quitado</MenuItem>
                <MenuItem value={TitleStatus.CANCELADO}>Cancelado</MenuItem>
              </Select>
            </FormControl>

            <FormControl size="small" sx={{ minWidth: 180 }}>
              <InputLabel>Coligada</InputLabel>
              <Select
                label="Coligada"
                value={companyFilter}
                onChange={(event) => setCompanyFilter(event.target.value)}
              >
                <MenuItem value="ALL">Todos</MenuItem>
                {companies.map((company) => (
                  <MenuItem key={company} value={company}>
                    {company}
                  </MenuItem>
                ))}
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
                backgroundColor: "rgba(239, 68, 68, 0.22)"
              },
              "& .row-overdue:hover": {
                backgroundColor: "rgba(239, 68, 68, 0.3)"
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
            <TextField
              select
              label="Tipo"
              size="small"
              value={form.type}
              onChange={(event) => setForm((prev) => ({ ...prev, type: event.target.value as TitleType }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <ReceiptLong color="action" />
                  </InputAdornment>
                )
              }}
            >
              <MenuItem value={TitleType.PAGAR}>Pagar</MenuItem>
              <MenuItem value={TitleType.RECEBER}>Receber</MenuItem>
            </TextField>
            <TextField
              label="Nome"
              size="small"
              value={form.personName}
              error={Boolean(formErrors.personName)}
              helperText={formErrors.personName}
              onChange={(event) => setForm((prev) => ({ ...prev, personName: event.target.value }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Person color="action" />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="CNPJ/CPF"
              size="small"
              value={form.personDoc}
              error={Boolean(formErrors.personDoc)}
              helperText={formErrors.personDoc}
              onChange={(event) => setForm((prev) => ({ ...prev, personDoc: event.target.value }))}
              onBlur={() =>
                setForm((prev) => ({
                  ...prev,
                  personDoc: formatDoc(prev.personDoc)
                }))
              }
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Badge color="action" />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="Coligada"
              size="small"
              value={form.companyName ?? ""}
              error={Boolean(formErrors.companyName)}
              helperText={formErrors.companyName}
              onChange={(event) => setForm((prev) => ({ ...prev, companyName: event.target.value }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Business color="action" />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="Histórico"
              size="small"
              value={form.history}
              error={Boolean(formErrors.history)}
              helperText={formErrors.history}
              onChange={(event) => setForm((prev) => ({ ...prev, history: event.target.value }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Description color="action" />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="Data emissao"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={form.createdDate ?? ""}
              error={Boolean(formErrors.createdDate)}
              helperText={formErrors.createdDate}
              onChange={(event) => setForm((prev) => ({ ...prev, createdDate: event.target.value }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <CalendarMonth color="action" />
                  </InputAdornment>
                )
              }}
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
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <CalendarMonth color="action" />
                  </InputAdornment>
                )
              }}
            />
            <TextField
              label="Valor original"
              type="number"
              size="small"
              value={form.amountOriginal}
              error={Boolean(formErrors.amountOriginal)}
              helperText={formErrors.amountOriginal}
              onChange={(event) => setForm((prev) => ({ ...prev, amountOriginal: Number(event.target.value) }))}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Paid color="action" />
                  </InputAdornment>
                )
              }}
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
