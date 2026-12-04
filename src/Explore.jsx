import React, { useEffect, useRef, useState } from "react";
import {
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Alert,
  Tooltip,
} from "@mui/material";
import {
  Search,
  MapPin,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  SlidersHorizontal,
  Layers3,
  Utensils,
  Coffee,
  Boxes,
  Sparkles,
  Shapes,
  LocateFixed,
  BriefcaseBusiness,
  Building2,
  ChevronDown,
  RotateCcw,
} from "lucide-react";
import SpotlightCard from "./components/SpotlightCard";
import {
  ParticleVortexCanvas,
  MagneticWrap,
  InteractiveRoleSquircle,
} from "./components/KineticPrimitives";
import {
  useData,
  Feedback,
  Field,
  api,
  useAction,
  fold,
  money,
  go,
  LinkButton,
} from "./common";

const icons = [Utensils, Sparkles, Boxes, Coffee, Shapes];
const colors = ["peach", "mint", "violet", "blue", "sand"];
const categoryNames = [
  "Eventos",
  "Serviços gerais",
  "Logística",
  "Atendimento",
  "Outras",
];
function distance(job, point) {
  if (!point || job.latitude == null || job.longitude == null) return Infinity;
  const rad = (n) => (n * Math.PI) / 180,
    [a, b] = point;
  const h =
    Math.sin(rad(job.latitude - a) / 2) ** 2 +
    Math.cos(rad(a)) *
      Math.cos(rad(job.latitude)) *
      Math.sin(rad(job.longitude - b) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(h, 1)));
}
const emptyFilters = {
  bairro: "",
  min: "",
  radius: "",
  origin: "",
  point: null,
};
function JobCard({ job, index, saved, toggle, open }) {
  const Icon = icons[index] || BriefcaseBusiness;
  return (
    <SpotlightCard
      theme="light"
      spotlightColor="#ffbb85"
      className="job"
      proximity={0}
    >
      <div className="job-top">
        <div className={"job-icon " + colors[index]}>
          <Icon size={23} />
        </div>
        <Tooltip title={saved ? "Remover das salvas" : "Salvar vaga"}>
          <IconButton
            aria-label={saved ? "Remover das salvas" : "Salvar vaga"}
            aria-pressed={saved}
            onClick={toggle}
          >
            <Bookmark size={19} fill={saved ? "currentColor" : "none"} />
          </IconButton>
        </Tooltip>
      </div>
      <p className="company">{job.contratante}</p>
      <h3>
        <button onClick={open}>{job.titulo}</button>
      </h3>
      <div className="job-location">
        <MapPin size={15} />
        {job.bairro}, {job.cidade}
      </div>
      <div className="tags">
        <span>{categoryNames[index] || job.tipo_vaga}</span>
        {job.vaga_exemplo === 1 && <span>Exemplo</span>}
        {!!job.ja_candidatado && <span>Candidatura enviada</span>}
      </div>
      <div className="job-bottom">
        <div>
          <strong>{money(job.valor_dia)}</strong> <small>/ diária</small>
        </div>
        <button aria-label={"Ver " + job.titulo} onClick={open}>
          <ArrowUpRight size={19} />
        </button>
      </div>
    </SpotlightCard>
  );
}
function JobDetail({ job, user, close, reload }) {
  const act = useAction(),
    [sent, setSent] = useState(false);
  const address = [job.logradouro, job.numero, job.complemento, job.localizacao]
    .filter(Boolean)
    .join(", ");
  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="job-title"
    >
      <DialogTitle id="job-title">{job.titulo}</DialogTitle>
      <DialogContent>
        <div className="details-row">
          <Building2 />
          {job.contratante}
        </div>
        <div className="details-row">
          <MapPin />
          {address}
        </div>
        <a
          className="textlink"
          target="_blank"
          rel="noreferrer"
          href={
            "https://www.google.com/maps/search/?api=1&query=" +
            encodeURIComponent(address)
          }
        >
          Ver no mapa <ArrowUpRight size={15} />
        </a>
        <div className="rate">
          <div className="kicker">Diária anunciada</div>
          <b>{money(job.valor_dia)}</b>
        </div>
        <div className="tags">
          <span>{job.tipo_vaga}</span>
          {!!job.vaga_exemplo && <span>Vaga de exemplo</span>}
        </div>
        {act.error && <Alert severity="error">{act.error}</Alert>}
        {(sent || !!job.ja_candidatado) && (
          <Alert severity="success">
            Candidatura enviada. Acompanhe em Minhas candidaturas.
          </Alert>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>Fechar</Button>
        {!user ? (
          <LinkButton to={"entrar/freelancer/" + job.id}>
            Entrar para me candidatar
          </LinkButton>
        ) : (
          user.tipo_perfil === "Trabalhador" &&
          !(sent || job.ja_candidatado) && (
            <Button
              variant="contained"
              disabled={act.busy}
              onClick={() =>
                act.run(async () => {
                  await api("vagas/" + job.id + "/candidatura", {});
                  setSent(true);
                  reload();
                })
              }
            >
              Enviar candidatura
            </Button>
          )
        )}
      </DialogActions>
    </Dialog>
  );
}
export default function Explore({ session, id, home }) {
  const jobs = useData("vagas", 30000),
    { tipos, regioes, usuario } = session;
  const [query, setQuery] = useState(""),
    [city, setCity] = useState(""),
    [term, setTerm] = useState(""),
    [area, setArea] = useState("");
  const [cat, setCat] = useState(""),
    [filters, setFilters] = useState(emptyFilters),
    [draft, setDraft] = useState(emptyFilters);
  const [filterOpen, setFilterOpen] = useState(false),
    [savedOnly, setSavedOnly] = useState(false),
    [sort, setSort] = useState("recentes"),
    [limit, setLimit] = useState(6),
    [geoMsg, setGeoMsg] = useState("");
  const key = "trampoja-salvas-" + (usuario?.id || "visitante");
  const [saved, setSaved] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(key)) || [];
    } catch {
      return [];
    }
  });
  const results = useRef(null);
  const heroRef = useRef(null);
  const [phIndex, setPhIndex] = useState(0);
  const placeholders = [
    "Garçom para evento",
    "Auxiliar de estoque",
    "Diarista em Guarulhos",
    "Recepcionista em SP",
  ];
  useEffect(() => {
    const id = window.setInterval(() => {
      setPhIndex((prev) => (prev + 1) % placeholders.length);
    }, 3200);
    return () => window.clearInterval(id);
  }, []);
  const scroll = () =>
    results.current?.scrollIntoView({
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  useEffect(() => {
    setLimit(6);
  }, [term, area, cat, filters, sort, savedOnly]);
  const all = jobs.data?.vagas || [],
    point = filters.point;
  const visible = all
    .filter(
      (j) =>
        (!cat || j.tipo_vaga === cat) &&
        (!area || j.cidade === area) &&
        (!savedOnly || saved.includes(j.id)) &&
        fold(j.bairro).includes(fold(filters.bairro)) &&
        j.valor_dia >= Number(filters.min) * 100 &&
        fold(
          [j.titulo, j.tipo_vaga, j.contratante, j.bairro].join(" "),
        ).includes(fold(term)) &&
        (!filters.radius || distance(j, point) <= Number(filters.radius)),
    )
    .sort((a, b) =>
      sort === "diaria"
        ? b.valor_dia - a.valor_dia
        : point
          ? distance(a, point) - distance(b, point)
          : b.id - a.id,
    );
  const selected = id && all.find((v) => v.id === Number(id));
  function toggle(n) {
    const next = saved.includes(n)
      ? saved.filter((i) => i !== n)
      : [...saved, n];
    setSaved(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  }
  const reset = () => {
    setQuery("");
    setCity("");
    setTerm("");
    setArea("");
    setCat("");
    setFilters(emptyFilters);
    setSavedOnly(false);
  };
  const filterCount = [filters.min, filters.bairro, filters.point].filter(
    Boolean,
  ).length;
  const form = (
    <form
      className="search"
      onSubmit={(e) => {
        e.preventDefault();
        setTerm(query.trim());
        setArea(city);
        scroll();
      }}
    >
      <label>
        <Search size={20} />
        <input
          aria-label="Buscar por vaga ou palavra-chave"
          placeholder={placeholders[phIndex]}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label className="city">
        <MapPin size={19} />
        <select
          aria-label="Cidade"
          value={city}
          onChange={(e) => setCity(e.target.value)}
        >
          <option value="">Todas as cidades</option>
          {Object.keys(regioes).map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <ChevronDown size={14} />
      </label>
      <MagneticWrap>
        <button className="search-button">
          Buscar vagas <ArrowRight size={17} />
        </button>
      </MagneticWrap>
    </form>
  );
  return (
    <>
      {home ? (
        <section className="hero" ref={heroRef}>
          <div className="photo" />
          <ParticleVortexCanvas containerRef={heroRef} className="hero-vortex" />
          <div className="hero-inner">
            <div className="local">
              <i /> São Paulo e Guarulhos
            </div>
            <h1>
              Seu próximo{" "}
              <InteractiveRoleSquircle
                initialIndex={0}
                onSelectRole={(label) => {
                  const idx = categoryNames.indexOf(label);
                  if (idx !== -1 && tipos[idx]) {
                    setCat(tipos[idx]);
                  }
                }}
              />
              <br />
              <em>trampo</em> começa aqui.
            </h1>
            <p>
              Encontre vagas freelancer perto de você. Escolha onde trabalhar e
              quanto ganhar por diária.
            </p>
            {form}
          </div>
          <span className="photo-credit">
            <MapPin size={13} /> Avenida Paulista, SP
          </span>
        </section>
      ) : (
        <div className="search-header">
          <h1>Buscar vagas</h1>
          {form}
        </div>
      )}
      <section className="explore" ref={results}>
        <div className="section-head">
          <div>
            <span className="kicker">
              <i /> Mural de vagas
            </span>
            <h2>
              Explore as oportunidades<span>.</span>
            </h2>
          </div>
          <button
            className={"outline-btn " + (savedOnly ? "is-on" : "")}
            aria-pressed={savedOnly}
            onClick={() => setSavedOnly(!savedOnly)}
          >
            <Bookmark size={16} /> Salvas <span>{saved.length}</span>
          </button>
        </div>
        <div className="filter-strip">
          <div className="categories">
            {["", ...tipos].map((v, i) => {
              const Icon = i ? icons[i - 1] : Layers3;
              return (
                <button
                  key={v}
                  className={cat === v ? "active" : ""}
                  aria-pressed={cat === v}
                  onClick={() => setCat(v)}
                >
                  <Icon size={15} />
                  {i ? categoryNames[i - 1] : "Todas"}
                </button>
              );
            })}
          </div>
          <button
            className="outline-btn"
            onClick={() => {
              setDraft(filters);
              setGeoMsg("");
              setFilterOpen(true);
            }}
          >
            <SlidersHorizontal size={16} /> Filtros {filterCount || ""}
          </button>
        </div>
        <div className="results-meta">
          <span aria-live="polite">
            {jobs.data
              ? visible.length +
                " vagas" +
                (area ? " em " + area : " disponíveis")
              : "Consultando vagas…"}
            {term && " para “" + term + "”"}
          </span>
          <label>
            Ordenar{" "}
            <select
              aria-label="Ordenar vagas"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="recentes">
                {point ? "Mais próximas" : "Mais recentes"}
              </option>
              <option value="diaria">Maior diária</option>
            </select>
          </label>
        </div>
        <Feedback resource={jobs} />
        {jobs.data && (
          <div className="jobs">
            {visible.slice(0, limit).map((j) => (
              <JobCard
                key={j.id}
                job={j}
                index={tipos.indexOf(j.tipo_vaga)}
                saved={saved.includes(j.id)}
                toggle={() => toggle(j.id)}
                open={() => go("buscar/" + j.id)}
              />
            ))}
          </div>
        )}
        {jobs.data && !visible.length && (
          <div className="empty">
            <Search />
            <h3>
              {savedOnly
                ? "Nenhuma vaga salva nessa busca"
                : "Nenhuma vaga encontrada"}
            </h3>
            <Button startIcon={<RotateCcw size={16} />} onClick={reset}>
              Limpar filtros
            </Button>
          </div>
        )}
        {visible.length > limit && (
          <div className="center">
            <Button variant="outlined" onClick={() => setLimit(limit + 6)}>
              Ver mais vagas
            </Button>
          </div>
        )}
      </section>
      {selected ? (
        <JobDetail
          key={selected.id}
          job={selected}
          user={usuario}
          reload={jobs.reload}
          close={() => go("buscar")}
        />
      ) : (
        id &&
        jobs.data && (
          <Dialog open onClose={() => go("buscar")}>
            <DialogTitle>Vaga indisponível</DialogTitle>
            <DialogActions>
              <Button onClick={() => go("buscar")}>Voltar às vagas</Button>
            </DialogActions>
          </Dialog>
        )
      )}
      <Dialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Filtrar vagas</DialogTitle>
        <DialogContent>
          <div className="form-grid">
            <Field
              required={false}
              label="Bairro"
              value={draft.bairro}
              onChange={(e) => setDraft({ ...draft, bairro: e.target.value })}
            />
            <Field
              required={false}
              label="Diária mínima (R$)"
              type="number"
              value={draft.min}
              onChange={(e) =>
                setDraft({
                  ...draft,
                  min: Math.max(0, Number(e.target.value)) || "",
                })
              }
            />
            <Field
              required={false}
              label="Bairro de referência"
              options={[
                ["", "Sem referência"],
                ...Object.entries(regioes).flatMap(([c, items]) =>
                  Object.keys(items).map((b) => b + ", " + c),
                ),
                ...(draft.origin === "Dispositivo" ? ["Dispositivo"] : []),
              ]}
              value={draft.origin}
              onChange={(e) => {
                const [b, c] = e.target.value.split(", ");
                setDraft({
                  ...draft,
                  origin: e.target.value,
                  point: regioes[c]?.[b] || null,
                  radius: "",
                });
              }}
            />
            <Button
              startIcon={<LocateFixed size={16} />}
              onClick={() => {
                if (!navigator.geolocation)
                  return setGeoMsg(
                    "Localização indisponível. Selecione um bairro.",
                  );
                setGeoMsg("Buscando localização…");
                navigator.geolocation.getCurrentPosition(
                  (p) => {
                    setDraft((d) => ({
                      ...d,
                      origin: "Dispositivo",
                      point: [p.coords.latitude, p.coords.longitude],
                    }));
                    setGeoMsg("Localização obtida.");
                  },
                  () =>
                    setGeoMsg(
                      "Escolha um bairro ou permita o acesso à localização.",
                    ),
                  { timeout: 8000 },
                );
              }}
            >
              Usar minha localização
            </Button>
            {geoMsg && <small role="status">{geoMsg}</small>}
            <Field
              required={false}
              label="Raio aproximado"
              disabled={!draft.point}
              value={draft.radius}
              options={[
                ["", "Sem limite"],
                ...[3, 5, 10, 20].map((n) => [n, n + " km"]),
              ]}
              onChange={(e) => setDraft({ ...draft, radius: e.target.value })}
            />
          </div>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDraft(emptyFilters)}>Limpar</Button>
          <Button
            variant="contained"
            onClick={() => {
              setFilters(draft);
              setFilterOpen(false);
            }}
          >
            Aplicar filtros
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
