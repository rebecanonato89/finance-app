import React, { useEffect, useMemo, useState } from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography
} from "@mui/material";
import { ArrowBack, Add, Cancel } from "@mui/icons-material";
import { DataGrid, GridActionsCellItem, GridColDef } from "@mui/x-data-grid";
import { useNavigate, useParams } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Money } from "../components/Money";
import { StatusChip } from "../components/StatusChip";
import {
  AuditLog,
  BankAccount,
  CreateEntryDto,
  Entry,
  EntryStatus,
  PaymentMethod,
  Title,
  TitleStatus
} from "../types";

function dateOnly(value?: string | null) {
  return value ? value.slice(0, 10) : "";
}

function dateTime(value?: string | null) {
  if (!value) {
    return "";
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return value;
  }
  return parsed.toLocaleString("pt-BR");
}

function parseJson<T>(value?: string | null): T | null {
  if (!value) {
    return null;
  }
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

function getEventLabel(eventType: string) {
  switch (eventType) {
    case "TITLE_CREATED":
      return "Título criado";
    case "TITLE_UPDATED":
      return "Título atualizado";
    case "TITLE_CANCELED":
      return "Título cancelado";
    default:
      return eventType;
  }
}

function getEventDescription(log: AuditLog) {
  if (log.eventType === "TITLE_CANCELED") {
    const after = parseJson<{ reason?: string }>(log.afterJson);
    if (after?.reason) {
      return `Motivo: ${after.reason}`;
    }
    return "Cancelamento registrado";
  }
  if (log.eventType === "TITLE_CREATED") {
    return "Cadastro inicial do título";
  }
  if (log.eventType === "TITLE_UPDATED") {
    return "Alteracoes aplicadas ao título";
  }
  return "Evento registrado";
}

export function TitleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [title, setTitle] = useState<Title | null>(null);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [history, setHistory] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState(0);
  const [openEntry, setOpenEntry] = useState(false);
  const [confirmCancelTitle, setConfirmCancelTitle] = useState(false);
  const [confirmCancelEntry, setConfirmCancelEntry] = useState<Entry | null>(null);
  const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});

  const [entryForm, setEntryForm] = useState<CreateEntryDto>({
    titleId: id ?? "",
    dateEffective: new Date().toISOString().slice(0, 10),
    amount: 0,
    paymentMethod: PaymentMethod.TRANSFERENCIA_DEPOSITO,
    interest: 0,
    fine: 0,
    discount: 0
  });

  const loadData = async () => {
    if (!id) {
      return;
    }
    setLoading(true);
    try {
      const [titles, entriesList, bankList] = await Promise.all([
        financeApi.listTitles(),
        financeApi.listEntries(id),
        financeApi.listBankAccounts()
      ]);
      const found = titles.find((item) => item.id === id) ?? null;
      setTitle(found);
      setEntries(entriesList);
      setAccounts(bankList);
      const historyList = await financeApi.listTitleHistory(id);
      setHistory(historyList);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, [id]);

  const columns = useMemo<GridColDef[]>(
    () => [
      {
        field: "dateEffective",
        headerName: "Data",
        width: 120,
        valueGetter: (params) => dateOnly(params.value)
      },
      {
        field: "amount",
        headerName: "Valor",
        width: 120,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "interest",
        headerName: "Juros",
        width: 100,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "fine",
        headerName: "Multa",
        width: 100,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "discount",
        headerName: "Desconto",
        width: 110,
        renderCell: (params) => <Money value={params.value} />
      },
      {
        field: "paymentMethod",
        headerName: "Meio",
        width: 160
      },
      {
        field: "bankAccountLabelSnapshot",
        headerName: "Conta",
        flex: 1,
        minWidth: 160
      },
      {
        field: "status",
        headerName: "Status",
        width: 120,
        renderCell: (params) => <Chip size="small" label={params.value} />
      },
      {
        field: "actions",
        type: "actions",
        width: 90,
        getActions: (params) => [
          <GridActionsCellItem
            key="cancel"
            label="Cancelar"
            onClick={() => setConfirmCancelEntry(params.row as Entry)}
            showInMenu
            disabled={(params.row as Entry).status === EntryStatus.CANCELADO}
          />
        ]
      }
    ],
    []
  );

  const historySorted = useMemo(() => {
    return [...history].sort(
      (left, right) => new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
    );
  }, [history]);

  const handleAddEntry = async () => {
    if (!title) {
      return;
    }
    try {
      const errors: Record<string, string> = {};
      if (!entryForm.dateEffective) {
        errors.dateEffective = "Informe a data";
      }
      if (Number(entryForm.amount) <= 0) {
        errors.amount = "Informe um valor valido";
      }
      setEntryErrors(errors);
      if (Object.keys(errors).length > 0) {
        return;
      }
      const dto: CreateEntryDto = {
        ...entryForm,
        titleId: title.id,
        amount: Number(entryForm.amount),
        interest: Number(entryForm.interest ?? 0),
        fine: Number(entryForm.fine ?? 0),
        discount: Number(entryForm.discount ?? 0)
      };
      await financeApi.addEntry(dto);
      showToast("Lançamento adicionado", "success");
      setOpenEntry(false);
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleCancelEntry = async (reason?: string) => {
    if (!confirmCancelEntry) {
      return;
    }
    try {
      await financeApi.cancelEntry(confirmCancelEntry.id, reason);
      showToast("Lançamento cancelado", "success");
      setConfirmCancelEntry(null);
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleCancelTitle = async (reason?: string) => {
    if (!title) {
      return;
    }
    try {
      await financeApi.cancelTitle(title.id, reason);
      showToast("Título cancelado", "success");
      setConfirmCancelTitle(false);
      await loadData();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  if (!title) {
    return (
      <Stack spacing={2}>
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)}>
          Voltar
        </Button>
        <Typography>Nenhum título encontrado.</Typography>
      </Stack>
    );
  }

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={2} alignItems="center">
        <Button startIcon={<ArrowBack />} onClick={() => navigate(-1)}>
          Voltar
        </Button>
        <Typography variant="h5">{title.personName}</Typography>
        <StatusChip status={title.status} />
        {title.isOverdue ? <Chip color="error" label="Atrasado" /> : null}
      </Stack>

      <Stack direction={{ xs: "column", md: "row" }} spacing={2}>
        <Card sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="overline">Valores</Typography>
            <Stack spacing={1} mt={1}>
              <Box display="flex" justifyContent="space-between">
                <Typography>Valor original</Typography>
                <Money value={title.amountOriginal} />
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Total lançado</Typography>
                <Money value={title.totalLancado} />
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Saldo</Typography>
                <Money value={title.saldo} color={title.saldo < 0 ? "error" : undefined} />
              </Box>
            </Stack>
          </CardContent>
        </Card>
        <Card sx={{ flex: 1 }}>
          <CardContent>
            <Typography variant="overline">Datas</Typography>
            <Stack spacing={1} mt={1}>
              <Box display="flex" justifyContent="space-between">
                <Typography>Vencimento</Typography>
                <Typography>{dateOnly(title.dueDate)}</Typography>
              </Box>
              <Box display="flex" justifyContent="space-between">
                <Typography>Quitação</Typography>
                <Typography>{dateOnly(title.paidOffDate)}</Typography>
              </Box>
            </Stack>
          </CardContent>
        </Card>
      </Stack>

      <Tabs value={tab} onChange={(_, value) => setTab(value)}>
        <Tab label="Lancamentos" />
        <Tab label="Historico" />
      </Tabs>

      {tab === 0 ? (
        <>
          <Stack direction="row" spacing={2} alignItems="center">
            <Typography variant="h6">Lancamentos</Typography>
            <Box flex={1} />
            <Button
              variant="outlined"
              startIcon={<Cancel />}
              onClick={() => setConfirmCancelTitle(true)}
              disabled={title.status === TitleStatus.CANCELADO}
            >
              Cancelar título
            </Button>
            <Button
              variant="contained"
              startIcon={<Add />}
              onClick={() => setOpenEntry(true)}
              disabled={title.status === TitleStatus.CANCELADO}
            >
              Adicionar lancamento
            </Button>
          </Stack>

          <Card>
            <CardContent>
              <DataGrid
                autoHeight
                rows={entries}
                columns={columns}
                getRowId={(row) => row.id}
                loading={loading}
                pageSizeOptions={[5, 10, 20]}
                initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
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
        </>
      ) : (
        <Card>
          <CardContent>
            {historySorted.length === 0 ? (
              <Typography>Nenhum evento registrado.</Typography>
            ) : (
              <Stack spacing={2}>
                {historySorted.map((item) => (
                  <Box key={item.id} sx={{ p: 2, border: "1px solid", borderColor: "divider", borderRadius: 2 }}>
                    <Typography variant="subtitle2">{getEventLabel(item.eventType)}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {dateTime(item.createdAt)}
                    </Typography>
                    <Typography mt={1}>{getEventDescription(item)}</Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={openEntry} onClose={() => setOpenEntry(false)} fullWidth maxWidth="sm">
        <DialogTitle>Novo lancamento</DialogTitle>
        <DialogContent>
          <Stack spacing={2} mt={1}>
            <TextField
              label="Data efetivacao"
              type="date"
              value={entryForm.dateEffective}
              InputLabelProps={{ shrink: true }}
              error={Boolean(entryErrors.dateEffective)}
              helperText={entryErrors.dateEffective}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, dateEffective: event.target.value }))}
            />
            <TextField
              label="Valor"
              type="number"
              value={entryForm.amount}
              error={Boolean(entryErrors.amount)}
              helperText={entryErrors.amount}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, amount: Number(event.target.value) }))}
            />
            <FormControl fullWidth>
              <InputLabel>Meio de pagamento</InputLabel>
              <Select
                label="Meio de pagamento"
                value={entryForm.paymentMethod}
                onChange={(event) =>
                  setEntryForm((prev) => ({ ...prev, paymentMethod: event.target.value as PaymentMethod }))
                }
              >
                {Object.values(PaymentMethod).map((method) => (
                  <MenuItem key={method} value={method}>
                    {method}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth>
              <InputLabel>Conta bancaria</InputLabel>
              <Select
                label="Conta bancaria"
                value={entryForm.bankAccountId ?? ""}
                onChange={(event) => {
                  const accountId = event.target.value || null;
                  const account = accounts.find((item) => item.id === accountId);
                  setEntryForm((prev) => ({
                    ...prev,
                    bankAccountId: accountId,
                    bankAccountLabelSnapshot: account?.name ?? null
                  }));
                }}
              >
                <MenuItem value="">Sem conta</MenuItem>
                {accounts.map((account) => (
                  <MenuItem key={account.id} value={account.id}>
                    {account.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Juros"
              type="number"
              value={entryForm.interest}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, interest: Number(event.target.value) }))}
            />
            <TextField
              label="Multa"
              type="number"
              value={entryForm.fine}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, fine: Number(event.target.value) }))}
            />
            <TextField
              label="Desconto"
              type="number"
              value={entryForm.discount}
              onChange={(event) => setEntryForm((prev) => ({ ...prev, discount: Number(event.target.value) }))}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpenEntry(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleAddEntry}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>

      <ConfirmDialog
        open={confirmCancelTitle}
        title="Cancelar título"
        description="Deseja cancelar este título?"
        onClose={() => setConfirmCancelTitle(false)}
        onConfirm={handleCancelTitle}
        confirmText="Cancelar"
        showReason
      />

      <ConfirmDialog
        open={Boolean(confirmCancelEntry)}
        title="Cancelar lancamento"
        description="Deseja cancelar este lancamento?"
        onClose={() => setConfirmCancelEntry(null)}
        onConfirm={handleCancelEntry}
        confirmText="Cancelar"
        showReason
      />
    </Stack>
  );
}
