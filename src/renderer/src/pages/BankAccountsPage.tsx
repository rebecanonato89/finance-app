import React, { useEffect, useMemo, useState } from "react";
import { Box, Button, Card, CardContent, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from "@mui/material";
import { DataGrid, GridColDef } from "@mui/x-data-grid";
import { Add } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { BankAccount, CreateBankAccountDto } from "../types";

export function BankAccountsPage() {
  const { showToast } = useToast();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const columns = useMemo<GridColDef[]>(
    () => [
      { field: "name", headerName: "Nome", flex: 1, minWidth: 220 },
      { field: "isActive", headerName: "Ativo", width: 120, valueGetter: (params) => (params.value ? "Sim" : "Nao") }
    ],
    []
  );

  const loadAccounts = async () => {
    setLoading(true);
    try {
      const list = await financeApi.listBankAccounts();
      setAccounts(list);
    } catch (error) {
      showToast(String(error), "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAccounts();
  }, []);

  const handleCreate = async () => {
    try {
      const dto: CreateBankAccountDto = { name, isActive: true };
      await financeApi.createBankAccount(dto);
      showToast("Conta criada", "success");
      setOpen(false);
      setName("");
      await loadAccounts();
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  return (
    <Stack spacing={3}>
      <Stack direction={{ xs: "column", md: "row" }} justifyContent="space-between" alignItems={{ xs: "flex-start", md: "center" }} spacing={2}>
        <Typography variant="h5">Contas bancarias</Typography>
        <Stack direction="row" spacing={2}>
          <Button variant="outlined" onClick={() => financeApi.openDataFolder()}>
            Abrir pasta de dados
          </Button>
          <Button variant="outlined" onClick={() => financeApi.openBackupsFolder()}>
            Abrir pasta de backups
          </Button>
          <Button startIcon={<Add />} variant="contained" onClick={() => setOpen(true)}>
            Nova conta
          </Button>
        </Stack>
      </Stack>

      <Card>
        <CardContent>
          <DataGrid
            autoHeight
            rows={accounts}
            columns={columns}
            getRowId={(row) => row.id}
            loading={loading}
            pageSizeOptions={[10, 25]}
            initialState={{ pagination: { paginationModel: { pageSize: 10, page: 0 } } }}
          />
        </CardContent>
      </Card>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle>Nova conta</DialogTitle>
        <DialogContent>
          <Box mt={1}>
            <TextField
              label="Nome"
              fullWidth
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancelar</Button>
          <Button variant="contained" onClick={handleCreate} disabled={!name.trim()}>
            Salvar
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
