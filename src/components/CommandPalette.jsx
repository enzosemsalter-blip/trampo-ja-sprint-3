import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  ArrowUpRight,
  BriefcaseBusiness,
  Compass,
  CircleHelp,
  CirclePlus,
  LogIn,
  UserPlus,
  LayoutDashboard,
  MapPin,
  X,
} from "lucide-react";
import { fold, go, money, api } from "../common";

/**
 * Interactive Ctrl+K / Cmd+K Command Palette.
 * Lets users search live jobs from /api/vagas and jump to any screen with keyboard or mouse.
 */
export default function CommandPalette({ open, onClose, user }) {
  const [query, setQuery] = useState("");
  const [jobs, setJobs] = useState([]);
  const [active, setActive] = useState(0);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
    const controller = new AbortController();
    api("vagas", undefined, controller.signal)
      .then((res) => setJobs(res.vagas || []))
      .catch(() => {});
    return () => controller.abort();
  }, [open]);

  const navActions = useMemo(() => {
    const role = user?.tipo_perfil;
    const list = [
      { id: "nav-inicio", group: "Navegação", title: "Explorar vagas", meta: "Página inicial e mural", Icon: Compass, run: () => go("inicio") },
      { id: "nav-guia", group: "Navegação", title: "Como funciona & Simulador de diária", meta: "Etapas do freela e retenção simulada", Icon: CircleHelp, run: () => go("como-funciona") },
      { id: "nav-anunciar", group: "Navegação", title: "Publicar uma vaga (Para empresas)", meta: "Criar anúncio com prévia ao vivo", Icon: CirclePlus, run: () => go("anunciar") },
    ];
    if (!user) {
      list.push(
        { id: "nav-entrar", group: "Conta", title: "Entrar na conta", meta: "Freelancer, empresa ou administrador", Icon: LogIn, run: () => go("entrar") },
        { id: "nav-cadastro", group: "Conta", title: "Criar conta gratuita", meta: "Cadastre seu perfil agora", Icon: UserPlus, run: () => go("cadastro") },
      );
    } else if (role === "Admin") {
      list.push({ id: "nav-painel", group: "Painel", title: "Painel administrativo", meta: "Atividade ao vivo, vagas e contas", Icon: LayoutDashboard, run: () => go("painel") });
    } else if (role === "Contratante") {
      list.push({ id: "nav-meus", group: "Painel", title: "Meus anúncios", meta: "Gerenciar vagas e candidatos", Icon: LayoutDashboard, run: () => go("meus-anuncios") });
    } else {
      list.push({ id: "nav-cand", group: "Conta", title: "Minhas candidaturas", meta: "Acompanhar status de diárias", Icon: BriefcaseBusiness, run: () => go("minhas-candidaturas") });
    }
    return list;
  }, [user]);

  const items = useMemo(() => {
    const q = fold(query.trim());
    const matchedNav = navActions.filter(
      (a) => !q || fold(a.title + " " + a.meta).includes(q),
    );
    const matchedJobs = jobs
      .filter(
        (j) =>
          !q ||
          fold([j.titulo, j.bairro, j.cidade, j.contratante, j.tipo_vaga].join(" ")).includes(q),
      )
      .slice(0, q ? 6 : 4)
      .map((j) => ({
        id: "job-" + j.id,
        group: "Vagas ao vivo",
        title: j.titulo,
        meta: `${j.bairro}, ${j.cidade} · ${money(j.valor_dia)} / diária`,
        Icon: MapPin,
        run: () => go("buscar/" + j.id),
      }));
    return [...matchedJobs, ...matchedNav];
  }, [query, jobs, navActions]);

  useEffect(() => {
    setActive(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive((i) => (items.length ? (i + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive((i) => (items.length ? (i - 1 + items.length) % items.length : 0));
      } else if (e.key === "Enter" && items[active]) {
        e.preventDefault();
        items[active].run();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, items, active, onClose]);

  if (!open) return null;

  return (
    <div
      className="cmd-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Busca rápida de vagas e páginas"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="cmd-panel">
        <div className="cmd-input-row">
          <Search size={18} className="cmd-search-icon" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busque por vaga, bairro, empresa ou página…"
            aria-label="Comando ou busca rápida"
          />
          <button
            type="button"
            className="cmd-close"
            onClick={onClose}
            aria-label="Fechar busca rápida"
          >
            <X size={16} />
          </button>
        </div>

        <div className="cmd-list" role="listbox">
          {items.length ? (
            items.map((item, idx) => {
              const Icon = item.Icon;
              const isNewGroup = idx === 0 || items[idx - 1].group !== item.group;
              return (
                <React.Fragment key={item.id}>
                  {isNewGroup && <div className="cmd-group">{item.group}</div>}
                  <button
                    type="button"
                    role="option"
                    aria-selected={idx === active}
                    className={"cmd-item" + (idx === active ? " is-active" : "")}
                    onMouseEnter={() => setActive(idx)}
                    onClick={() => {
                      item.run();
                      onClose();
                    }}
                  >
                    <span className="cmd-item-icon">
                      <Icon size={16} />
                    </span>
                    <span className="cmd-item-copy">
                      <strong>{item.title}</strong>
                      <small>{item.meta}</small>
                    </span>
                    <ArrowUpRight size={15} className="cmd-item-arrow" />
                  </button>
                </React.Fragment>
              );
            })
          ) : (
            <div className="cmd-empty">
              Nenhum resultado para “{query}”. Tente outro bairro ou função.
            </div>
          )}
        </div>

        <div className="cmd-footer">
          <span>
            <kbd>↑</kbd> <kbd>↓</kbd> navegar
          </span>
          <span>
            <kbd>Enter</kbd> abrir
          </span>
          <span>
            <kbd>Esc</kbd> fechar
          </span>
        </div>
      </div>
    </div>
  );
}
