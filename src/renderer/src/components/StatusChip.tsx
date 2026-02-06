import React from "react";
import { Chip } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { TitleStatus } from "../types";

export function StatusChip({ status }: { status: TitleStatus }) {
  const theme = useTheme();
  const styleMap: Record<TitleStatus, { backgroundColor: string; color: string }> = {
    ABERTO: {
      backgroundColor: theme.palette.grey[200],
      color: theme.palette.grey[900]
    },
    PARCIAL: {
      backgroundColor: theme.palette.warning.light,
      color: theme.palette.warning.contrastText
    },
    QUITADO: {
      backgroundColor: theme.palette.success.light,
      color: theme.palette.success.contrastText
    },
    CANCELADO: {
      backgroundColor: theme.palette.grey[700],
      color: theme.palette.common.white
    }
  };

  return <Chip size="small" label={status} sx={styleMap[status]} />;
}
