import React from "react";
import { Typography } from "@mui/material";

const formatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL"
});

export function Money({ value, color }: { value: number; color?: string }) {
  return (
    <Typography component="span" color={color ?? "text.primary"} fontWeight={600}>
      {formatter.format(value)}
    </Typography>
  );
}
