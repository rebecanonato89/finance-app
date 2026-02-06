import React from "react";
import { Chip } from "@mui/material";
import { TitleStatus } from "../types";

export function StatusChip({ status }: { status: TitleStatus }) {
  const colorMap: Record<TitleStatus, "default" | "success" | "warning" | "error"> = {
    ABERTO: "default",
    PARCIAL: "warning",
    QUITADO: "success",
    CANCELADO: "error"
  };

  return <Chip size="small" label={status} color={colorMap[status]} variant="outlined" />;
}
