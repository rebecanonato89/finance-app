import * as React from "react";
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { DataGrid, GridColDef, GridRenderCellParams } from "@mui/x-data-grid";
import { useNavigate } from "react-router-dom";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { Money } from "../components/Money";
import { formatDoc } from "../utils/formatters";
import { BankAccount, Entry, Title, Vendor, VendorDetail } from "../types";

function dateOnly(value?: string | null) {
  if (!value) {
    return "";
  }
  return value.slice(0, 10);
}

function computeEntryTotal(entry: Entry) {
  return entry.amount + entry.interest + entry.fine - entry.discount;
}

export function VendorsPage() {
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [rows, setRows] = React.useState<Vendor[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [detailOpen, setDetailOpen] = React.useState(false);
  const [detail, setDetail] = React.useState<VendorDetail | null>(null);
  const [accounts, setAccounts] = React.useState<BankAccount[]>([]);
  const [form, setForm] = React.useState({ name: "", doc: "", defaultBankAccountId: "" });

  const fetchVendors = React.useCallback(async () => {
    setLoading(true);
    try {
      const [vendors, bankAccounts] = await Promise.all([
        financeApi.listVendors(),
        financeApi.listBankAccounts()
      ]);
      setRows(vendors);
      setAccounts(bankAccounts.filter((account) => account.isActive));
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  React.useEffect(() => {
    void fetchVendors();
  }, [fetchVendors]);

  const openDetail = async (vendorId: string) => {
    try {
      const data = await financeApi.getVendorDetail(vendorId);
      if (!data) {
        showToast("Fornecedor nao encontrado", "error");
        return;
      }
      setDetail(data);
      setForm({
        name: data.vendor.name,
        doc: data.vendor.doc,
        defaultBankAccountId: data.vendor.defaultBankAccountId ?? ""
      });
      setDetailOpen(true);
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const handleSave = async () => {
    if (!detail) {
      return;
    }
    try {
      const updated = await financeApi.updateVendor(detail.vendor.id, {
        name: form.name,
        doc: form.doc,
        defaultBankAccountId: form.defaultBankAccountId || null
      });
      if (updated) {
        setDetail((prev: VendorDetail | null) => (prev ? { ...prev, vendor: updated } : prev));
      }
      showToast("Fornecedor atualizado", "success");
      setDetailOpen(false);
      await fetchVendors();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  const vendorColumns = React.useMemo<GridColDef[]>(
    () => [
      { field: "name", headerName: "Nome", flex: 1, minWidth: 200 },
      {
        field: "doc",
        headerName: "Documento",
        width: 180,
        renderCell: (params) => {
          const formatted = formatDoc(params.value as string | null);
          if (!formatted) {
            return "";
          }
          return (
            <Typography variant="body2" noWrap>
              {formatted}
            </Typography>
          );
        }
      },
      {
        field: "defaultBankAccountId",
        headerName: "Banco padrao",
        flex: 1,
        minWidth: 180,
        valueGetter: (value: unknown) => {
          const account = accounts.find((item: BankAccount) => item.id === value);
          return account?.name ?? "-";
        }
      }
    ],
    [accounts]
  );

  const titlesColumns = React.useMemo<GridColDef[]>(
    () => [
      { field: "personName", headerName: "Fornecedor", flex: 1, minWidth: 180 },
      { field: "history", headerName: "Histórico", flex: 1, minWidth: 200 },
      {
        field: "dueDate",
        headerName: "Vencimento",
        width: 130,
        valueGetter: (value: unknown) => dateOnly(value as string)
      },
      {
        field: "amountOriginal",
        headerName: "Valor",
        width: 120,
        renderCell: (params: GridRenderCellParams<Record<string, unknown>, number>) =>
          <Money value={Number(params.value)} />
      },
      { field: "status", headerName: "Status", width: 120 }
    ],
    []
  );

  const entryColumns = React.useMemo<GridColDef[]>(
    () => [
      {
        field: "dateEffective",
        headerName: "Data",
        width: 120,
        valueGetter: (value: unknown) => dateOnly(value as string)
      },
      {
        field: "titleId",
        headerName: "Titulo",
        flex: 1,
        minWidth: 200,
        valueGetter: (value: unknown) => {
          const title = detail?.titles.find((item: Title) => item.id === value);
          return title ? title.history : "-";
        }
      },
      { field: "paymentMethod", headerName: "Meio", width: 150 },
      {
        field: "bankAccountLabelSnapshot",
        headerName: "Conta",
        width: 160,
        valueGetter: (value: unknown) => (value ? String(value) : "-")
      },
      {
        field: "total",
        headerName: "Valor",
        width: 140,
        valueGetter: (_value: unknown, row: Entry) => computeEntryTotal(row as Entry),
        renderCell: (params: GridRenderCellParams<Record<string, unknown>, number>) => (
          <Money value={Number(params.value)} color="error" />
        )
      }
    ],
    [detail]
  );

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Fornecedores</Typography>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={rows}
            columns={vendorColumns}
            getRowId={(row) => row.id}
            loading={loading}
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
            onRowClick={(params) => openDetail((params.row as Vendor).id)}
            getRowClassName={() => "row-clickable"}
            sx={{
              "& .row-clickable": {
                cursor: "pointer"
              }
            }}
          />
        </CardContent>
      </Card>

      <Dialog open={detailOpen} onClose={() => setDetailOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle>Fornecedor</DialogTitle>
        <DialogContent>
          {detail ? (
            <Stack spacing={3} mt={1}>
              <Stack direction={{ xs: "column", md: "row" }} spacing={2} alignItems="center">
                <TextField
                  label="Nome"
                  fullWidth
                  value={form.name}
                  onChange={(event) => setForm((prev: { name: string; doc: string; defaultBankAccountId: string }) => ({ ...prev, name: event.target.value }))}
                />
                <TextField
                  label="Documento"
                  fullWidth
                  value={form.doc}
                  onChange={(event) =>
                    setForm((prev: { name: string; doc: string; defaultBankAccountId: string }) => ({
                      ...prev,
                      doc: event.target.value
                    }))
                  }
                  onBlur={() =>
                    setForm((prev: { name: string; doc: string; defaultBankAccountId: string }) => ({
                      ...prev,
                      doc: formatDoc(prev.doc)
                    }))
                  }
                />
                <FormControl fullWidth>
                  <InputLabel>Banco padrao</InputLabel>
                  <Select
                    label="Banco padrao"
                    value={form.defaultBankAccountId}
                    onChange={(event) =>
                      setForm((prev: { name: string; doc: string; defaultBankAccountId: string }) => ({
                        ...prev,
                        defaultBankAccountId: String(event.target.value)
                      }))
                    }
                  >
                    <MenuItem value="">Sem padrao</MenuItem>
                    {accounts.map((account: BankAccount) => (
                      <MenuItem key={account.id} value={account.id}>
                        {account.name}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Stack>

              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  Titulos do fornecedor
                </Typography>
                <DataGrid
                  autoHeight
                  rows={detail.titles}
                  columns={titlesColumns}
                  getRowId={(row) => row.id}
                  pageSizeOptions={[5, 10]}
                  initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
                  onRowClick={(params) => navigate(`/titles/${(params.row as Title).id}`)}
                />
              </Box>

              <Box>
                <Typography variant="subtitle1" gutterBottom>
                  Histórico de pagamentos
                </Typography>
                <DataGrid
                  autoHeight
                  rows={detail.entries}
                  columns={entryColumns}
                  getRowId={(row) => row.id}
                  pageSizeOptions={[5, 10]}
                  initialState={{ pagination: { paginationModel: { pageSize: 5, page: 0 } } }}
                  onRowClick={(params) => navigate(`/titles/${(params.row as Entry).titleId}`)}
                />
              </Box>
            </Stack>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Fechar</Button>
          <Button variant="contained" onClick={handleSave} disabled={!form.name.trim() || !form.doc.trim()}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
