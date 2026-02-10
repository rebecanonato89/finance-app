import React, { useEffect, useState } from "react";
import {
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControl,
  FormControlLabel,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Typography
} from "@mui/material";
import { Download } from "@mui/icons-material";
import { financeApi } from "../api/financeApi";
import { useToast } from "../app/ToastProvider";
import { ExportFilters, TitleStatus, TitleType } from "../types";

export function ExportPage() {
  const { showToast } = useToast();
  const [type, setType] = useState<TitleType | "">("");
  const [status, setStatus] = useState<TitleStatus | "">("");
  const [companyFilter, setCompanyFilter] = useState("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [searchText, setSearchText] = useState("");
  const [dueFrom, setDueFrom] = useState("");
  const [dueTo, setDueTo] = useState("");
  const [exportPath, setExportPath] = useState<string | null>(null);
  const [companies, setCompanies] = useState<string[]>([]);

  useEffect(() => {
    const loadCompanies = async () => {
      try {
        const result = await financeApi.listCompanies();
        setCompanies(result);
      } catch (error) {
        showToast(String(error), "error");
      }
    };
    void loadCompanies();
  }, [showToast]);

  const handleExport = async () => {
    try {
      const filters: ExportFilters = {
        type: type || null,
        status: status || null,
        companyName: companyFilter === "ALL" ? null : companyFilter,
        overdueOnly,
        searchText,
        dueDateFrom: dueFrom || null,
        dueDateTo: dueTo || null
      };

      const result = await financeApi.exportExcel(filters);

      if (!result) {
        showToast("Exportação cancelada", "info");
        return;
      }

      setExportPath(result.filePath);
      showToast("Exportação concluída", "success");
    } catch (error) {
      showToast(String(error), "error");
    }
  };

  return (
    <Stack spacing={3}>
      <Typography variant="h5">Exportar Excel</Typography>

      <Card>
        <CardContent>
          <Stack spacing={2}>
            <FormControl fullWidth size="small">
              <InputLabel>Tipo</InputLabel>
              <Select
                label="Tipo"
                value={type}
                onChange={(event) => setType(event.target.value as TitleType | "")}
              >
                <MenuItem value="">Todos</MenuItem>
                <MenuItem value={TitleType.PAGAR}>Pagar</MenuItem>
                <MenuItem value={TitleType.RECEBER}>Receber</MenuItem>
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Coligada</InputLabel>
              <Select
                label="Coligada"
                value={companyFilter}
                onChange={(event) => setCompanyFilter(event.target.value)}
              >
                <MenuItem value="ALL">Todas</MenuItem>
                {companies.map((company) => (
                  <MenuItem key={company} value={company}>
                    {company}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl fullWidth size="small">
              <InputLabel>Status</InputLabel>
              <Select
                label="Status"
                value={status}
                onChange={(event) => setStatus(event.target.value as TitleStatus | "")}
              >
                <MenuItem value="">Todos</MenuItem>
                <MenuItem value={TitleStatus.ABERTO}>Aberto</MenuItem>
                <MenuItem value={TitleStatus.PARCIAL}>Parcial</MenuItem>
                <MenuItem value={TitleStatus.QUITADO}>Quitado</MenuItem>
                <MenuItem value={TitleStatus.CANCELADO}>Cancelado</MenuItem>
              </Select>
            </FormControl>

            <FormControlLabel
              control={
                <Checkbox
                  checked={overdueOnly}
                  onChange={(event) => setOverdueOnly(event.target.checked)}
                />
              }
              label="Somente atrasados"
            />

            <TextField
              label="Busca"
              size="small"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />

            <TextField
              label="Vencimento de"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={dueFrom}
              onChange={(event) => setDueFrom(event.target.value)}
            />

            <TextField
              label="Vencimento até"
              type="date"
              size="small"
              InputLabelProps={{ shrink: true }}
              value={dueTo}
              onChange={(event) => setDueTo(event.target.value)}
            />

            <Button variant="contained" startIcon={<Download />} onClick={handleExport}>
              Exportar
            </Button>

            {exportPath ? (
              <Typography variant="body2">Arquivo: {exportPath}</Typography>
            ) : null}
          </Stack>
        </CardContent>
      </Card>
    </Stack>
  );
}
