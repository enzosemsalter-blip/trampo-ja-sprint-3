import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Button,
  CircularProgress,
  TextField,
  MenuItem,
} from "@mui/material";
import { ArrowUpRight } from "lucide-react";

export const roles = {
  freelancer: "Trabalhador",
  empresa: "Contratante",
  administrador: "Admin",
};
export const labels = {
  Trabalhador: "Freelancer",
  Contratante: "Empresa",
  Admin: "Administrador",
};
export const money = (n) =>
  new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: n % 100 ? 2 : 0,
  }).format(n / 100);
export const fold = (s) =>
  (s || "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
export const go = (route) => {
  location.hash = route;
};
export async function api(path, data, signal) {
  const res = await fetch("/api/" + path, {
    signal,
    cache: "no-store",
    ...(data === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }),
  });
  const json = await res
    .json()
    .catch(() => ({ erro: "O serviço está indisponível. Tente novamente." }));
  if (!res.ok || json.erro)
    throw Error(json.erro || "Falha ao consultar o servidor.");
  return json;
}
export function useData(path, interval = 0) {
  const [result, set] = useState({}),
    [version, bump] = useState(0);
  const reload = useCallback(() => bump((n) => n + 1), []);
  useEffect(() => {
    if (!path) return;
    const controller = new AbortController();
    let timer;
    async function fetchData() {
      try {
        const data = await api(path, undefined, controller.signal);
        if (!controller.signal.aborted) set({ path, data, time: new Date() });
      } catch (error) {
        if (!controller.signal.aborted)
          set((old) => ({
            ...(old.path === path ? old : {}),
            path,
            error: error.message,
          }));
      } finally {
        if (interval && !controller.signal.aborted)
          timer = setTimeout(fetchData, interval);
      }
    }
    fetchData();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [path, interval, version]);
  return { ...(result.path === path ? result : {}), reload };
}
export function Feedback({ resource }) {
  if (resource.error)
    return (
      <Alert
        severity="error"
        action={<Button onClick={resource.reload}>Tentar de novo</Button>}
      >
        {resource.error}
      </Alert>
    );
  if (!resource.data)
    return (
      <div className="loading" role="status">
        <CircularProgress size={20} /> Carregando…
      </div>
    );
  return null;
}
export function Field({ name, label, options, required = true, ...props }) {
  return (
    <TextField
      size="small"
      fullWidth
      name={name}
      label={label}
      required={required}
      select={Boolean(options)}
      {...props}
    >
      {options?.map((item) => {
        const [value, label] = Array.isArray(item) ? item : [item, item];
        return (
          <MenuItem key={value} value={value}>
            {label}
          </MenuItem>
        );
      })}
    </TextField>
  );
}
export function PageTitle({ overline, title, children }) {
  return (
    <header className="page-title">
      {overline && <span className="kicker">{overline}</span>}
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}
export function LinkButton({ to, children, variant = "contained" }) {
  return (
    <Button
      variant={variant}
      href={"#" + to}
      endIcon={<ArrowUpRight size={17} />}
    >
      {children}
    </Button>
  );
}
export function useAction() {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const lock = React.useRef(false);
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError(e.message);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return { run, busy, error };
}
export function Brand() {
  return (
    <a href="#inicio" className="brand" aria-label="Trampo Já, página inicial">
      <span className="brandmark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      trampo<span>já</span>
      <b>.</b>
    </a>
  );
}
