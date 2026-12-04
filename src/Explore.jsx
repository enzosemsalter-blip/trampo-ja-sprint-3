import React, { useEffect, useMemo, useRef, useState } from "react";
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
  TrendingUp,
  Wallet,
  Calculator,
  Copy,
  Check,
  X,
  Zap,
} from "lucide-react";
import SpotlightCard from "./components/SpotlightCard";
import {
  ParticleVortexCanvas,
  MagneticWrap,
  InteractiveRoleSquircle,
  TiltSurface,
  AnimatedCounter,
  RevealOnScroll,
  emitToast,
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
const spotlightColors = ["#ff9e64", "#5eb888", "#9f85e8", "#5ea2e0", "#dfb044"];
const categoryNames = [
  "Eventos",
  "Serviços gerais",
  "Logística",
  "Atendimento",
  "Outras",
];
const placeholders = [
  "Garçom para evento",
  "Auxiliar de estoque",
  "Diarista em Guarulhos",
  "Recepcionista em SP",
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

function JobCard({ job, index, saved, toggle, open, km }) {
  const Icon = icons[index] || BriefcaseBusiness;
  const spotColor = spotlightColors[index] || "#ffbb85";
  const [pop, setPop] = useState(false);

  const handleToggle = (e) => {
    e.stopPropagation();
    setPop(true);
    window.setTimeout(() => setPop(false), 320);
    toggle();
  };

  return (
    <TiltSurface className="job-tilt" maxTilt={2.6}>
      <SpotlightCard
        theme="light"
        spotlightColor={spotColor}
        intensity={0.22}
        borderGlow={0.75}
        className="job"
        proximity={40}
        data-cursor="view"
        data-cursor-label="Ver"
      >
        <div className="job-top">
          <div className={"job-icon " + (colors[index] || "sand")}>
            <Icon size={22} />
          </div>
          <div className="job-top-right">
            {Number.isFinite(km) && (
              <span className="distance-pill">{km.toFixed(1).replace(".", ",")} km</span>
            )}
            <Tooltip title={saved ? "Remover das salvas" : "Salvar vaga"}>
              <IconButton
                className={"bookmark-btn" + (saved ? " is-saved" : "") + (pop ? " is-pop" : "")}
                aria-label={saved ? "Remover das salvas" : "Salvar vaga"}
                aria-pressed={saved}
                onClick={handleToggle}
              >
                <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
              </IconButton>
            </Tooltip>
          </div>
        </div>
        <p className="company">{job.contratante}</p>
        <h3>
          <button type="button" onClick={open}>
            {job.titulo}
          </button>
        </h3>
        <div className="job-location">
          <MapPin size={14} />
          {job.bairro}, {job.cidade}
        </div>
        <div className="tags">
          <span className={"tag-cat " + (colors[index] || "sand")}>
            {categoryNames[index] || job.tipo_vaga}
          </span>
          {job.vaga_exemplo === 1 && <span>Exemplo</span>}
          {!!job.ja_candidatado && (
            <span className="tag-applied">Candidatura enviada</span>
          )}
        </div>
        <div className="job-bottom">
          <div>
            <strong>{money(job.valor_dia)}</strong> <small>/ diária</small>
          </div>
          <button
            type="button"
            className="job-open-btn"
            aria-label={"Ver " + job.titulo}
            onClick={open}
          >
            <ArrowUpRight size={18} />
          </button>
        </div>
      </SpotlightCard>
    </TiltSurface>
  );
}

function JobDetail({ job, index, user, close, reload }) {
  const act = useAction(),
    [sent, setSent] = useState(false),
    [copied, setCopied] = useState(false);
  const Icon = icons[index] || BriefcaseBusiness;
  const address = [job.logradouro, job.numero, job.complemento, job.localizacao]
    .filter(Boolean)
    .join(", ");

  const copyAddress = () => {
    if (!address) return;
    navigator.clipboard?.writeText(address).then(() => {
      setCopied(true);
      emitToast("Endereço copiado");
      window.setTimeout(() => setCopied(false), 1800);
    }).catch(() => {});
  };

  return (
    <Dialog
      open
      onClose={close}
      fullWidth
      maxWidth="sm"
      aria-labelledby="job-title"
    >
      <DialogTitle id="job-title" className="job-dialog-title">
        <span className={"job-icon " + (colors[index] || "sand")}>
          <Icon size={22} />
        </span>
        <div>
          <span className="kicker">{categoryNames[index] || job.tipo_vaga}</span>
          <div className="job-dialog-heading">{job.titulo}</div>
        </div>
      </DialogTitle>
      <DialogContent>
        <div className="details-row">
          <Building2 size={18} />
          <span>{job.contratante}</span>
        </div>
        <div className="details-row">
          <MapPin size={18} />
          <span>{address}</span>
        </div>
        <div className="details-actions-inline">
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
          <button type="button" className="copy-chip" onClick={copyAddress}>
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? "Copiado" : "Copiar endereço"}
          </button>
        </div>
        <div className="rate-card">
          <div>
            <div className="kicker">Diária anunciada</div>
            <b>{money(job.valor_dia)}</b>
          </div>
          <div className="rate-card-meta">
            <span>Estimativa 4 diárias</span>
            <strong>{money(job.valor_dia * 4)}</strong>
          </div>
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
                  emitToast("Candidatura enviada com sucesso");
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
    [geoMsg, setGeoMsg] = useState(""),
    [simDays, setSimDays] = useState(8);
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

  useEffect(() => {
    const timer = window.setInterval(() => {
      setPhIndex((prev) => (prev + 1) % placeholders.length);
    }, 3200);
    return () => window.clearInterval(timer);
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

  const telemetry = useMemo(() => {
    if (!all.length) return { total: 0, avg: 0, topJob: null, counts: {} };
    let sum = 0;
    let topJob = all[0];
    const counts = {};
    for (const j of all) {
      sum += j.valor_dia;
      if (j.valor_dia > topJob.valor_dia) topJob = j;
      counts[j.tipo_vaga] = (counts[j.tipo_vaga] || 0) + 1;
    }
    return {
      total: all.length,
      avg: Math.round(sum / all.length),
      topJob,
      counts,
    };
  }, [all]);

  const visible = useMemo(
    () =>
      all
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
        ),
    [all, cat, area, savedOnly, saved, filters, term, point, sort],
  );

  const selected = id && all.find((v) => v.id === Number(id));

  function toggle(n) {
    const exists = saved.includes(n);
    const next = exists ? saved.filter((i) => i !== n) : [...saved, n];
    setSaved(next);
    emitToast(exists ? "Vaga removida das salvas" : "Vaga salva nos favoritos");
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
    emitToast("Filtros limpos");
  };

  const applyQuick = (label, fn) => {
    fn();
    emitToast("Filtro aplicado: " + label);
    scroll();
  };

  const filterCount = [filters.min, filters.bairro, filters.point].filter(
    Boolean,
  ).length;

  const hasAnyFilter = Boolean(
    cat || area || term || savedOnly || filterCount > 0,
  );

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
        <Search size={19} />
        <input
          aria-label="Buscar por vaga ou palavra-chave"
          placeholder={placeholders[phIndex]}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </label>
      <label className="city">
        <MapPin size={18} />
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
        <button className="search-button" type="submit">
          Buscar vagas <ArrowRight size={17} />
        </button>
      </MagneticWrap>
    </form>
  );

  return (
    <>
      {home ? (
        <>
          <section className="hero" ref={heroRef}>
            <div className="photo" />
            <ParticleVortexCanvas containerRef={heroRef} className="hero-vortex" />
            <div className="hero-inner">
              <div className="local">
                <span className="pulse-dot" aria-hidden="true" />
                São Paulo e Guarulhos
                {telemetry.total > 0 && (
                  <span className="local-count">
                    · {telemetry.total} vagas hoje
                  </span>
                )}
              </div>
              <h1>
                Seu próximo{" "}
                <InteractiveRoleSquircle
                  initialIndex={0}
                  onSelectRole={(label) => {
                    const idx = categoryNames.indexOf(label);
                    if (idx !== -1 && tipos[idx]) {
                      setCat(tipos[idx]);
                      emitToast("Filtrando por " + label);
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
              <div className="quick-chips" aria-label="Atalhos de busca">
                <span className="quick-chips-label">
                  <Zap size={12} /> Em alta:
                </span>
                <button
                  type="button"
                  onClick={() =>
                    applyQuick("Diária R$ 160+", () =>
                      setFilters((f) => ({ ...f, min: "160" })),
                    )
                  }
                >
                  Diária R$ 160+
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyQuick("Guarulhos", () => {
                      setCity("Guarulhos");
                      setArea("Guarulhos");
                    })
                  }
                >
                  Guarulhos
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyQuick("Eventos", () => {
                      if (tipos[0]) setCat(tipos[0]);
                    })
                  }
                >
                  Eventos
                </button>
                <button
                  type="button"
                  onClick={() =>
                    applyQuick("Maior diária", () => setSort("diaria"))
                  }
                >
                  Maior diária
                </button>
              </div>
            </div>
            <span className="photo-credit">
              <MapPin size={13} /> Avenida Paulista, SP · clique no fundo para pulsar
            </span>
          </section>

          {telemetry.total > 0 && (
            <RevealOnScroll className="telemetry-bento">
              <TiltSurface maxTilt={2.2}>
                <SpotlightCard
                  theme="light"
                  spotlightColor="#ff9e64"
                  className="telemetry-card"
                  proximity={30}
                >
                  <div className="telemetry-head">
                    <span className="telemetry-icon peach">
                      <BriefcaseBusiness size={17} />
                    </span>
                    <span className="kicker">Mural ativo</span>
                  </div>
                  <strong className="telemetry-value">
                    <AnimatedCounter value={telemetry.total} />{" "}
                    <small>vagas abertas</small>
                  </strong>
                  <p>Atualizadas em tempo real em SP e Guarulhos.</p>
                </SpotlightCard>
              </TiltSurface>

              <TiltSurface maxTilt={2.2}>
                <SpotlightCard
                  theme="light"
                  spotlightColor="#5eb888"
                  className="telemetry-card"
                  proximity={30}
                >
                  <div className="telemetry-head">
                    <span className="telemetry-icon mint">
                      <Wallet size={17} />
                    </span>
                    <span className="kicker">Diária média</span>
                  </div>
                  <strong className="telemetry-value">
                    <AnimatedCounter
                      value={telemetry.avg}
                      format={(n) => money(Math.round(n))}
                    />
                  </strong>
                  <p>Valor médio real das vagas publicadas agora.</p>
                </SpotlightCard>
              </TiltSurface>

              <TiltSurface maxTilt={2.2}>
                <SpotlightCard
                  theme="light"
                  spotlightColor="#dfb044"
                  className="telemetry-card is-clickable"
                  proximity={30}
                  onClick={() => telemetry.topJob && go("buscar/" + telemetry.topJob.id)}
                  data-cursor="view"
                  data-cursor-label="Abrir"
                >
                  <div className="telemetry-head">
                    <span className="telemetry-icon sand">
                      <TrendingUp size={17} />
                    </span>
                    <span className="kicker">Maior diária hoje</span>
                    <ArrowUpRight size={15} className="telemetry-arrow" />
                  </div>
                  <strong className="telemetry-value">
                    {telemetry.topJob ? money(telemetry.topJob.valor_dia) : "—"}
                  </strong>
                  <p className="telemetry-ellipsis">
                    {telemetry.topJob
                      ? `${telemetry.topJob.titulo} · ${telemetry.topJob.bairro}`
                      : "Consultando vagas…"}
                  </p>
                </SpotlightCard>
              </TiltSurface>

              <TiltSurface maxTilt={2.2}>
                <SpotlightCard
                  theme="dark"
                  spotlightColor="#ffa16a"
                  intensity={0.28}
                  className="telemetry-card telemetry-calc"
                  proximity={40}
                >
                  <div className="telemetry-head">
                    <span className="telemetry-icon dark-accent">
                      <Calculator size={16} />
                    </span>
                    <span className="kicker">Simulador mensal</span>
                  </div>
                  <strong className="telemetry-value">
                    <AnimatedCounter
                      value={telemetry.avg * simDays}
                      format={(n) => money(Math.round(n))}
                      duration={420}
                    />
                  </strong>
                  <div className="calc-pills" role="group" aria-label="Dias trabalhados por mês">
                    {[4, 8, 12, 16].map((d) => (
                      <button
                        key={d}
                        type="button"
                        className={simDays === d ? "is-active" : ""}
                        aria-pressed={simDays === d}
                        onClick={() => setSimDays(d)}
                      >
                        {d}d
                      </button>
                    ))}
                  </div>
                </SpotlightCard>
              </TiltSurface>
            </RevealOnScroll>
          )}
        </>
      ) : (
        <div className="search-header">
          <span className="kicker">
            <i /> Explorar oportunidades
          </span>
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
            type="button"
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
              const count = i ? telemetry.counts[v] || 0 : telemetry.total;
              return (
                <button
                  type="button"
                  key={v}
                  className={cat === v ? "active" : ""}
                  aria-pressed={cat === v}
                  onClick={() => setCat(v)}
                >
                  <Icon size={15} />
                  {i ? categoryNames[i - 1] : "Todas"}
                  {telemetry.total > 0 && <em className="cat-count">{count}</em>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            className={"outline-btn" + (filterCount ? " is-on" : "")}
            onClick={() => {
              setDraft(filters);
              setGeoMsg("");
              setFilterOpen(true);
            }}
          >
            <SlidersHorizontal size={16} /> Filtros{" "}
            {filterCount > 0 && <span>{filterCount}</span>}
          </button>
        </div>

        {hasAnyFilter && (
          <div className="active-filters" aria-label="Filtros ativos">
            {cat && (
              <button type="button" className="active-chip" onClick={() => setCat("")}>
                Categoria: {categoryNames[tipos.indexOf(cat)] || cat} <X size={13} />
              </button>
            )}
            {area && (
              <button
                type="button"
                className="active-chip"
                onClick={() => {
                  setArea("");
                  setCity("");
                }}
              >
                Cidade: {area} <X size={13} />
              </button>
            )}
            {term && (
              <button
                type="button"
                className="active-chip"
                onClick={() => {
                  setTerm("");
                  setQuery("");
                }}
              >
                Busca: “{term}” <X size={13} />
              </button>
            )}
            {filters.min && (
              <button
                type="button"
                className="active-chip"
                onClick={() => setFilters((f) => ({ ...f, min: "" }))}
              >
                Mínimo: R$ {filters.min} <X size={13} />
              </button>
            )}
            {filters.bairro && (
              <button
                type="button"
                className="active-chip"
                onClick={() => setFilters((f) => ({ ...f, bairro: "" }))}
              >
                Bairro: {filters.bairro} <X size={13} />
              </button>
            )}
            {filters.point && (
              <button
                type="button"
                className="active-chip"
                onClick={() =>
                  setFilters((f) => ({ ...f, point: null, origin: "", radius: "" }))
                }
              >
                Perto de {filters.origin}
                {filters.radius ? ` (${filters.radius} km)` : ""} <X size={13} />
              </button>
            )}
            {savedOnly && (
              <button
                type="button"
                className="active-chip"
                onClick={() => setSavedOnly(false)}
              >
                Somente salvas <X size={13} />
              </button>
            )}
            <button type="button" className="clear-all-link" onClick={reset}>
              Limpar tudo
            </button>
          </div>
        )}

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
                km={distance(j, point)}
                toggle={() => toggle(j.id)}
                open={() => go("buscar/" + j.id)}
              />
            ))}
          </div>
        )}

        {jobs.data && !visible.length && (
          <div className="empty">
            <Search size={28} />
            <h3>
              {savedOnly
                ? "Nenhuma vaga salva nessa busca"
                : "Nenhuma vaga encontrada"}
            </h3>
            <p className="muted">
              Tente ampliar o raio de busca ou remover alguns filtros ativos.
            </p>
            <Button startIcon={<RotateCcw size={16} />} onClick={reset}>
              Limpar filtros
            </Button>
          </div>
        )}

        {visible.length > limit && (
          <div className="center">
            <MagneticWrap>
              <Button variant="outlined" onClick={() => setLimit(limit + 6)}>
                Ver mais vagas ({visible.length - limit} restantes)
              </Button>
            </MagneticWrap>
          </div>
        )}
      </section>

      {selected ? (
        <JobDetail
          key={selected.id}
          job={selected}
          index={tipos.indexOf(selected.tipo_vaga)}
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
              emitToast("Filtros aplicados");
            }}
          >
            Aplicar filtros
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
