import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ThemeProvider,
  createTheme,
  Button,
  IconButton,
  Drawer,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  Alert,
} from "@mui/material";
import {
  ArrowUpRight,
  Menu,
  X,
  ChevronDown,
  Search,
  Send,
  BriefcaseBusiness,
  UserRound,
  CircleCheck,
  ShieldCheck,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import "@fontsource-variable/manrope";
import SpotlightCard from "./components/SpotlightCard";
import CommandPalette from "./components/CommandPalette";
import {
  CursorField,
  ScrollProgressRail,
  ToastHost,
  KineticWordmark,
  MagneticWrap,
  TiltSurface,
  RevealOnScroll,
  AnimatedCounter,
  emitToast,
} from "./components/KineticPrimitives";
import {
  api,
  go,
  labels,
  money,
  useAction,
  useData,
  Feedback,
  PageTitle,
  Brand,
  LinkButton,
} from "./common";
import Explore from "./Explore";
import { Account, Announce } from "./Account";
import { Dashboard, Applications } from "./Dashboard";
import "./theme.css";

const theme = createTheme({
  palette: {
    primary: { main: "#c44f27", contrastText: "#fff" },
    text: { primary: "#1a211b", secondary: "#60665d" },
  },
  typography: {
    fontFamily: "Manrope Variable, sans-serif",
    button: { textTransform: "none", fontWeight: 750 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          borderRadius: 28,
          padding: "9px 18px",
          transition: "transform 180ms ease, background-color 180ms ease, border-color 180ms ease",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 24,
          padding: 8,
          boxShadow: "0 24px 64px rgba(18, 28, 22, 0.22)",
        },
      },
    },
  },
});

const questions = [
  [
    "Onde encontro oportunidades?",
    "O mural reúne vagas em São Paulo e Guarulhos. Use os filtros de bairro, categoria, distância e diária para refinar sua busca.",
  ],
  [
    "Como acompanho minha candidatura?",
    "Entre como freelancer e abra Minhas candidaturas no menu da sua conta. A empresa encontra seu cadastro na área Meus anúncios.",
  ],
  [
    "O pagamento é real?",
    "Os estados de retenção e liberação são uma simulação do projeto. Nenhum valor é transferido pela plataforma.",
  ],
  [
    "Quem vê os meus dados?",
    "A administração tem acesso às contas. Quando você envia uma candidatura, a empresa responsável pela vaga consegue consultar seus dados de contato. Use dados fictícios nesta demonstração.",
  ],
];

const simStages = [
  {
    short: "Aceite",
    title: "Aguardando aceite",
    desc: "O freelancer enviou a candidatura e a empresa revisa o perfil antes de reservar a diária.",
    cta: "Aceitar candidatura",
    tone: "amber",
  },
  {
    short: "Retida",
    title: "Diária retida",
    desc: "O valor fictício fica protegido em custódia simulada enquanto o turno acontece com segurança.",
    cta: "Confirmar pela empresa",
    tone: "blue",
  },
  {
    short: "Entrega",
    title: "Empresa confirmou a entrega",
    desc: "A empresa validou a conclusão do serviço. Falta apenas o ok final do freelancer.",
    cta: "Confirmar pelo freelancer",
    tone: "violet",
  },
  {
    short: "Liberada",
    title: "Diária liberada",
    desc: "Ciclo concluído! O registro de pagamento simulado muda para Liberado em ambos os painéis.",
    cta: "Reiniciar simulação",
    tone: "green",
  },
];

function Guide({ faq, user }) {
  const [step, setStep] = useState(0);
  const [rate, setRate] = useState(16000);
  const stage = simStages[step];
  const progress = (step / (simStages.length - 1)) * 100;

  return (
    <section className="inner-page">
      <PageTitle
        overline="Guia da plataforma"
        title={faq ? "Perguntas frequentes." : "Como funciona."}
      >
        {faq
          ? "Consulte as dúvidas sobre vagas e contas."
          : "Da busca por um freela ao acompanhamento da candidatura."}
      </PageTitle>

      {!faq && (
        <>
          <RevealOnScroll className="guide-cards">
            {[
              [
                "01",
                Search,
                "peach",
                "#ff9e64",
                "Encontre uma vaga",
                "Compare o local, a distância, a categoria e o valor da diária em tempo real.",
              ],
              [
                "02",
                Send,
                "mint",
                "#5eb888",
                "Envie sua candidatura",
                "Entre como freelancer e candidate-se direto pela ficha interativa da vaga.",
              ],
              [
                "03",
                BriefcaseBusiness,
                "blue",
                "#5ea2e0",
                "Acompanhe o trabalho",
                "Consulte suas candidaturas e cada etapa do pagamento simulado sem fricção.",
              ],
            ].map(([num, Icon, color, spot, t, p]) => (
              <TiltSurface key={t} maxTilt={2.6}>
                <SpotlightCard
                  theme="light"
                  spotlightColor={spot}
                  className="guide-step-card"
                  proximity={36}
                >
                  <div className="guide-step-top">
                    <span className={"job-icon " + color}>
                      <Icon size={21} />
                    </span>
                    <span className="step-num">{num}</span>
                  </div>
                  <h2>{t}</h2>
                  <p>{p}</p>
                </SpotlightCard>
              </TiltSurface>
            ))}
          </RevealOnScroll>

          <RevealOnScroll>
            <SpotlightCard
              theme="dark"
              spotlightColor="#ffa16a"
              intensity={0.25}
              className="simulation-pro"
              proximity={60}
            >
              <div className="sim-top">
                <div>
                  <span className="sim-badge">
                    <ShieldCheck size={14} /> Simulação interativa da diária
                  </span>
                  <h2>{stage.title}</h2>
                  <p className="sim-desc">{stage.desc}</p>
                </div>
                <div className="sim-amount-box">
                  <span className="sim-amount-label">Valor fictício</span>
                  <strong className="sim-amount-val">
                    <AnimatedCounter
                      value={rate}
                      format={(n) => money(Math.round(n))}
                      duration={320}
                    />
                  </strong>
                  <div className="sim-rate-pills" role="group" aria-label="Valor da diária simulada">
                    {[12000, 16000, 22000, 30000].map((val) => (
                      <button
                        key={val}
                        type="button"
                        className={rate === val ? "is-active" : ""}
                        onClick={() => setRate(val)}
                      >
                        {money(val)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sim-timeline" role="tablist" aria-label="Etapas da diária">
                <div className="sim-track">
                  <div
                    className="sim-track-fill"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                {simStages.map((s, idx) => (
                  <button
                    key={s.short}
                    type="button"
                    role="tab"
                    aria-selected={step === idx}
                    className={
                      "sim-node" +
                      (idx < step ? " is-done" : "") +
                      (idx === step ? " is-current" : "")
                    }
                    onClick={() => setStep(idx)}
                  >
                    <span className="sim-node-dot">
                      {idx < step || (idx === 3 && step === 3) ? (
                        <CircleCheck size={15} />
                      ) : (
                        idx + 1
                      )}
                    </span>
                    <span className="sim-node-label">{s.short}</span>
                  </button>
                ))}
              </div>

              <div className="sim-footer">
                <span className={"sim-status-pill is-" + stage.tone}>
                  <Sparkles size={13} /> Etapa {step + 1} de 4 · {stage.short}
                </span>
                <div className="sim-cta-group">
                  {step > 0 && step < 3 && (
                    <button
                      type="button"
                      className="sim-reset-btn"
                      onClick={() => setStep(0)}
                    >
                      <RotateCcw size={14} /> Reiniciar
                    </button>
                  )}
                  <MagneticWrap>
                    <Button
                      variant="contained"
                      onClick={() => setStep((step + 1) % 4)}
                    >
                      {stage.cta}
                    </Button>
                  </MagneticWrap>
                </div>
              </div>
            </SpotlightCard>
          </RevealOnScroll>
        </>
      )}

      {!faq && (
        <div className="faq-heading">
          <span className="kicker">
            <i /> Esclarecimentos
          </span>
          <h2>Dúvidas frequentes</h2>
        </div>
      )}
      <div className="faq-list">
        {questions.map(([q, a], idx) => (
          <Accordion key={q} disableGutters elevation={0}>
            <AccordionSummary expandIcon={<ChevronDown size={18} />}>
              <span className="faq-num">0{idx + 1}</span>
              <span>{q}</span>
            </AccordionSummary>
            <AccordionDetails>{a}</AccordionDetails>
          </Accordion>
        ))}
      </div>
      <div className="actions more">
        <MagneticWrap>
          <LinkButton
            to={user?.tipo_perfil === "Contratante" ? "meus-anuncios" : "buscar"}
          >
            {user?.tipo_perfil === "Contratante"
              ? "Meus anúncios"
              : "Explorar vagas"}
          </LinkButton>
        </MagneticWrap>
        {!user && (
          <LinkButton variant="outlined" to="cadastro/empresa">
            Cadastrar empresa
          </LinkButton>
        )}
      </div>
    </section>
  );
}

function SlidingNav({ links, page, onSelect }) {
  const navRef = useRef(null);
  const pillRef = useRef(null);

  const movePill = (target) => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill || !target) return;
    const navRect = nav.getBoundingClientRect();
    const linkRect = target.getBoundingClientRect();
    pill.style.width = `${linkRect.width + 20}px`;
    pill.style.transform = `translate3d(${linkRect.left - navRect.left - 10}px, 0, 0)`;
    pill.style.opacity = "1";
  };

  const hidePill = () => {
    if (pillRef.current) pillRef.current.style.opacity = "0";
  };

  return (
    <nav
      ref={navRef}
      aria-label="Principal"
      className="sliding-nav"
      onPointerLeave={hidePill}
    >
      <span ref={pillRef} className="sliding-nav__pill" aria-hidden="true" />
      {links.map(([k, v]) => (
        <a
          key={k}
          aria-current={
            page === k || (k === "inicio" && page === "buscar") ? "page" : undefined
          }
          href={"#" + k}
          onPointerEnter={(e) => movePill(e.currentTarget)}
          onFocus={(e) => movePill(e.currentTarget)}
          onClick={onSelect}
        >
          {v}
        </a>
      ))}
    </nav>
  );
}

function App() {
  const r = useData("sessao"),
    [hash, setHash] = useState(location.hash.slice(1)),
    [drawer, setDrawer] = useState(false),
    [account, setAccount] = useState(false),
    [cmdOpen, setCmdOpen] = useState(false),
    [scrolled, setScrolled] = useState(false),
    a = useAction();
  const [page = "inicio", id, target] = (hash || "inicio").split("/");

  useEffect(() => {
    const change = () => {
      setHash(location.hash.slice(1));
      setDrawer(false);
      setAccount(false);
    };
    addEventListener("hashchange", change);
    return () => removeEventListener("hashchange", change);
  }, []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 14);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (page !== "buscar" || !id) window.scrollTo(0, 0);
  }, [page, id]);

  const user = r.data?.usuario,
    role = user?.tipo_perfil,
    admin = role === "Admin",
    company = role === "Contratante";

  const links = [
    ...(company ? [] : [["inicio", "Explorar vagas"]]),
    ["como-funciona", "Como funciona"],
    ...(!user || admin || company ? [["anunciar", "Para empresas"]] : []),
    ...(admin
      ? [["painel", "Painel"]]
      : company
        ? [["meus-anuncios", "Meus anúncios"]]
        : user
          ? [["minhas-candidaturas", "Candidaturas"]]
          : []),
  ];

  useEffect(() => {
    document.title =
      ({
        inicio: "Oportunidades freelancer",
        buscar: "Buscar vagas",
        painel: "Painel administrativo",
        cadastro: "Cadastro",
        entrar: "Entrar",
        "como-funciona": "Como funciona",
        anunciar: "Anunciar vaga",
        "minhas-candidaturas": "Minhas candidaturas",
        "meus-anuncios": "Meus anúncios",
        faq: "Perguntas frequentes",
      }[page] || "Página") + " | Trampo Já";
  }, [page]);

  const mobileLinks = links.map(([k, v]) => (
    <a
      key={k}
      aria-current={
        page === k || (k === "inicio" && page === "buscar") ? "page" : undefined
      }
      href={"#" + k}
      onClick={() => setDrawer(false)}
    >
      {v}
    </a>
  ));

  function guard(login) {
    return (
      <div className="form-page">
        <PageTitle title="Área reservada.">
          Entre com o perfil autorizado para acessar esta página.
        </PageTitle>
        <LinkButton to={"entrar/" + login}>Entrar</LinkButton>
      </div>
    );
  }

  let view;
  if (!r.data) view = <Feedback resource={r} />;
  else if (page === "inicio" || page === "buscar")
    view = company ? (
      <Dashboard admin={false} />
    ) : (
      <Explore
        key={user?.id || "public"}
        session={r.data}
        home={page === "inicio"}
        id={id}
      />
    );
  else if (page === "entrar" || page === "cadastro")
    view = (
      <Account
        key={hash}
        mode={page}
        initial={id}
        target={target}
        session={r.data}
        onLogin={r.reload}
      />
    );
  else if (page === "como-funciona" || page === "faq")
    view = <Guide faq={page === "faq"} user={user} />;
  else if (page === "anunciar")
    view =
      role === "Trabalhador" ? (
        guard("empresa")
      ) : (
        <Announce session={r.data} id={id} />
      );
  else if (page === "painel")
    view = !admin ? (
      guard("administrador")
    ) : id === "novo-usuario" ? (
      <Account mode="admin-create" session={r.data} />
    ) : (
      <Dashboard admin section={id} />
    );
  else if (page === "meus-anuncios")
    view = company ? <Dashboard section={id} /> : guard("empresa");
  else if (page === "minhas-candidaturas")
    view = role === "Trabalhador" ? <Applications /> : guard("freelancer");
  else
    view = (
      <section className="inner-page">
        <PageTitle title="Página não encontrada." />
        <LinkButton to="inicio">Voltar ao início</LinkButton>
      </section>
    );

  return (
    <>
      <CursorField />
      <ToastHost />
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        user={user}
      />
      <a
        className="skip"
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main").focus();
        }}
      >
        Pular para o conteúdo
      </a>
      <header className={"site-header" + (scrolled ? " is-scrolled" : "")}>
        <ScrollProgressRail />
        <div className="shell header-inner">
          <Brand />
          <SlidingNav
            links={links}
            page={page}
            onSelect={() => setDrawer(false)}
          />
          <div className="header-actions">
            <button
              type="button"
              className="cmd-trigger"
              onClick={() => setCmdOpen(true)}
              aria-label="Abrir busca rápida (Ctrl+K)"
            >
              <Search size={14} />
              <span>Busca rápida</span>
              <kbd>Ctrl K</kbd>
            </button>
            {user ? (
              <Button
                variant="outlined"
                onClick={() => setAccount(true)}
                startIcon={<UserRound size={17} />}
              >
                {user.nome_completo.split(" ")[0]}
              </Button>
            ) : (
              <>
                <a className="login-link" href="#entrar">
                  Entrar
                </a>
                <MagneticWrap>
                  <a className="dark-btn" href="#cadastro">
                    Criar conta <ArrowUpRight size={16} />
                  </a>
                </MagneticWrap>
              </>
            )}
            <IconButton
              className="hamburger"
              aria-label="Abrir menu"
              onClick={() => setDrawer(true)}
            >
              <Menu />
            </IconButton>
          </div>
        </div>
      </header>
      <main id="main" className="shell" tabIndex="-1">
        <div key={page === "buscar" ? "inicio" : page} className="page-stage">
          {view}
        </div>
      </main>
      <footer>
        <div className="shell">
          <KineticWordmark text="trampojá." />
          <div className="footer-inner">
            <Brand />
            <span>São Paulo e Guarulhos · Plataforma freelancer interativa</span>
            <nav>
              <a href="#como-funciona">Como funciona</a>
              <a href="#faq">Ajuda</a>
              <a href="#entrar/administrador">Administração</a>
            </nav>
          </div>
        </div>
      </footer>
      <Drawer anchor="right" open={drawer} onClose={() => setDrawer(false)}>
        <div className="mobile-nav">
          <div className="section-head">
            <Brand />
            <IconButton
              aria-label="Fechar menu"
              onClick={() => setDrawer(false)}
            >
              <X />
            </IconButton>
          </div>
          <button
            type="button"
            className="mobile-cmd-btn"
            onClick={() => {
              setDrawer(false);
              setCmdOpen(true);
            }}
          >
            <Search size={16} /> Busca rápida de vagas…
          </button>
          {mobileLinks}
          {!user && (
            <a href="#entrar" onClick={() => setDrawer(false)}>
              Entrar
            </a>
          )}
        </div>
      </Drawer>
      <Dialog open={account} onClose={() => setAccount(false)}>
        <DialogTitle>Minha conta</DialogTitle>
        <DialogContent>
          {user?.nome_completo} · {labels[role]}
          {a.error && <Alert severity="error">{a.error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAccount(false)}>Fechar</Button>
          <Button
            disabled={a.busy}
            onClick={() =>
              a.run(async () => {
                await api("sair", {});
                setAccount(false);
                emitToast("Sessão encerrada");
                r.reload();
                go("inicio");
              })
            }
          >
            Sair da conta
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

createRoot(document.getElementById("root")).render(
  <ThemeProvider theme={theme}>
    <App />
  </ThemeProvider>,
);
