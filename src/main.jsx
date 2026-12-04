import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { KineticWordmark } from "./components/KineticPrimitives";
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
} from "lucide-react";
import "@fontsource-variable/manrope";
import {
  api,
  go,
  labels,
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
    primary: { main: "#b83d19", contrastText: "#fff" },
    text: { primary: "#222620", secondary: "#60655f" },
  },
  typography: {
    fontFamily: "Manrope Variable, sans-serif",
    button: { textTransform: "none", fontWeight: 750 },
  },
  shape: { borderRadius: 12 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 28, padding: "9px 18px" } },
    },
    MuiDialog: { styleOverrides: { paper: { borderRadius: 22, padding: 8 } } },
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
function Guide({ faq, user }) {
  const [step, setStep] = useState(0);
  const simulation = [
    "Aguardando aceite",
    "Diária retida",
    "Empresa confirmou a entrega",
    "Diária liberada",
  ];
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
          <div className="guide-cards">
            {[
              [
                Search,
                "Encontre uma vaga",
                "Compare o local, a categoria e o valor da diária.",
              ],
              [
                Send,
                "Envie sua candidatura",
                "Entre como freelancer e candidate-se pela página da vaga.",
              ],
              [
                BriefcaseBusiness,
                "Acompanhe o trabalho",
                "Consulte as candidaturas e os registros de pagamento simulado.",
              ],
            ].map(([Icon, t, p]) => (
              <article key={t}>
                <Icon />
                <h2>{t}</h2>
                <p>{p}</p>
              </article>
            ))}
          </div>
          <div className="simulation">
            <div>
              <span className="kicker">Simulação da diária</span>
              <h2>{simulation[step]}</h2>
              <p>R$ 150 fictícios · Etapa {step + 1} de 4</p>
            </div>
            <Button variant="contained" onClick={() => setStep((step + 1) % 4)}>
              {
                [
                  "Aceitar candidatura",
                  "Confirmar pela empresa",
                  "Confirmar pelo freelancer",
                  "Reiniciar simulação",
                ][step]
              }
            </Button>
          </div>
        </>
      )}
      {!faq && <h2>Dúvidas frequentes</h2>}
      {questions.map(([q, a]) => (
        <Accordion key={q} disableGutters elevation={0}>
          <AccordionSummary expandIcon={<ChevronDown size={18} />}>
            {q}
          </AccordionSummary>
          <AccordionDetails>{a}</AccordionDetails>
        </Accordion>
      ))}
      <div className="actions more">
        <LinkButton
          to={user?.tipo_perfil === "Contratante" ? "meus-anuncios" : "buscar"}
        >
          {user?.tipo_perfil === "Contratante"
            ? "Meus anúncios"
            : "Explorar vagas"}
        </LinkButton>
        {!user && (
          <LinkButton variant="outlined" to="cadastro/empresa">
            Cadastrar empresa
          </LinkButton>
        )}
      </div>
    </section>
  );
}
function App() {
  const r = useData("sessao"),
    [hash, setHash] = useState(location.hash.slice(1)),
    [drawer, setDrawer] = useState(false),
    [account, setAccount] = useState(false),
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
  const nav = links.map(([k, v]) => (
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
      <header className="site-header">
        <div className="shell header-inner">
          <Brand />
          <nav aria-label="Principal">{nav}</nav>
          <div className="header-actions">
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
                <a className="dark-btn" href="#cadastro">
                  Criar conta <ArrowUpRight size={16} />
                </a>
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
        {view}
      </main>
      <footer>
        <div className="shell">
          <KineticWordmark text="trampojá." />
          <div className="footer-inner">
            <Brand />
            <span>São Paulo e Guarulhos</span>
            <nav>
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
          {nav}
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
