import React, { useState } from "react";
import { Button, Alert, ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
  ArrowRight,
  ArrowUpRight,
  Building2,
  UserRound,
  ShieldCheck,
  BriefcaseBusiness,
  MapPin,
  CircleCheck,
  Utensils,
  Sparkles,
  Boxes,
  Coffee,
  Shapes,
} from "lucide-react";
import SpotlightCard from "./components/SpotlightCard";
import {
  MagneticWrap,
  TiltSurface,
  emitToast,
} from "./components/KineticPrimitives";
import {
  roles,
  labels,
  api,
  go,
  Field,
  PageTitle,
  LinkButton,
  useAction,
  useData,
  Feedback,
  money,
} from "./common";

const ROLE_CONTEXT = {
  Trabalhador: {
    badge: "Perfil Freelancer",
    headline: "Escolha os melhores turnos perto de você.",
    perks: [
      "Filtre por bairro, raio de distância e valor mínimo de diária",
      "Salve oportunidades favoritas e acompanhe candidaturas ao vivo",
      "Visualize status simulado de retenção e liberação da diária",
    ],
  },
  Contratante: {
    badge: "Perfil Empresa",
    headline: "Publique vagas em segundos com alcance local.",
    perks: [
      "Prévia interativa do card enquanto você monta o anúncio",
      "Gerencie candidatos e contatos em um painel limpo e direto",
      "Exporte listas e acompanhe vagas ativas em SP e Guarulhos",
    ],
  },
  Admin: {
    badge: "Administração",
    headline: "Controle total da operação em tempo real.",
    perks: [
      "Feed de atividade sincronizado a cada 5 segundos",
      "Gestão de contas, vagas arquivadas e liberação simulada",
      "Exportação rápida em CSV para auditoria da plataforma",
    ],
  },
};

const previewIcons = [Utensils, Sparkles, Boxes, Coffee, Shapes];
const previewColors = ["peach", "mint", "violet", "blue", "sand"];
const previewSpots = ["#ff9e64", "#5eb888", "#9f85e8", "#5ea2e0", "#dfb044"];

export function Account({ mode, initial, target, session, onLogin }) {
  const adminCreate = mode === "admin-create",
    signup = mode !== "entrar";
  const [role, setRole] = useState(
      roles[initial] || (adminCreate ? "Contratante" : "Trabalhador"),
    ),
    action = useAction();
  const allowed =
    signup && !adminCreate
      ? Object.keys(roles).slice(0, 2)
      : Object.keys(roles);
  const ctx = ROLE_CONTEXT[role] || ROLE_CONTEXT.Trabalhador;

  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    await action.run(async () => {
      const result = await api(
        adminCreate ? "usuarios" : signup ? "cadastro" : "login",
        { ...data, tipo_perfil: role },
      );
      if (adminCreate) {
        emitToast("Conta criada com sucesso");
        go("painel/contas");
        return;
      }
      onLogin(result.usuario);
      emitToast(signup ? "Perfil criado! Boas-vindas." : "Login realizado com sucesso");
      go(
        role === "Admin"
          ? "painel"
          : role === "Contratante"
            ? "meus-anuncios"
            : target
              ? "buscar/" + target
              : "buscar",
      );
    });
  }

  if (session.usuario && !adminCreate)
    return (
      <section className="form-page">
        <PageTitle title={"Olá, " + session.usuario.nome_completo}>
          Sua sessão já está ativa.
        </PageTitle>
        <LinkButton to="inicio">Voltar ao início</LinkButton>
      </section>
    );

  return (
    <section className="inner-page">
      <div className="auth-split">
        <SpotlightCard
          theme="dark"
          spotlightColor="#ffa16a"
          intensity={0.28}
          className="auth-aside"
          proximity={60}
        >
          <span className="sim-badge">{ctx.badge}</span>
          <h2>{ctx.headline}</h2>
          <ul className="auth-perks">
            {ctx.perks.map((perk) => (
              <li key={perk}>
                <CircleCheck size={16} />
                <span>{perk}</span>
              </li>
            ))}
          </ul>
          <div className="auth-aside-foot">
            <span className="pulse-dot" aria-hidden="true" />
            <span>São Paulo &amp; Guarulhos · Projeto demonstrativo</span>
          </div>
        </SpotlightCard>

        <div className="auth-main">
          <PageTitle
            overline="Sua conta"
            title={
              adminCreate
                ? "Criar uma conta"
                : signup
                  ? "Crie seu perfil."
                  : "Boas-vindas de volta."
            }
          >
            {signup
              ? "Escolha seu perfil para começar."
              : "Entre para acompanhar seu trabalho."}
          </PageTitle>
          <form className="form-box form-grid" onSubmit={submit}>
            <ToggleButtonGroup
              exclusive
              fullWidth
              value={role}
              onChange={(_, r) => r && setRole(r)}
              aria-label="Tipo de perfil"
            >
              {allowed.map((k, i) => {
                const Icon = [UserRound, Building2, ShieldCheck][i];
                return (
                  <ToggleButton key={k} value={roles[k]}>
                    <Icon size={16} />
                    {labels[roles[k]]}
                  </ToggleButton>
                );
              })}
            </ToggleButtonGroup>
            {signup && (
              <Field
                name="nome_completo"
                label={role === "Contratante" ? "Nome da empresa" : "Nome completo"}
                autoComplete="name"
              />
            )}
            <Field
              name="email"
              type="email"
              label="E-mail"
              autoComplete="username"
            />
            <Field
              name="senha"
              type="password"
              label="Senha"
              autoComplete={signup ? "new-password" : "current-password"}
              helperText={signup ? "Use pelo menos oito caracteres." : null}
            />
            {signup && role !== "Admin" && (
              <>
                <Field name="telefone" label="Telefone" type="tel" />
                <Field name="endereco" label="Bairro e cidade" />
                <Field
                  key={role}
                  name={role === "Contratante" ? "cnpj" : "cpf"}
                  label={role === "Contratante" ? "CNPJ" : "CPF"}
                />
                <Field
                  required={false}
                  name="funcao_principal"
                  label="Área de atuação (opcional)"
                />
                <small>Projeto demonstrativo. Preencha com dados fictícios.</small>
              </>
            )}
            {action.error && <Alert severity="error">{action.error}</Alert>}
            <MagneticWrap className="magnetic-full">
              <Button
                variant="contained"
                type="submit"
                fullWidth
                disabled={action.busy}
                endIcon={<ArrowRight size={17} />}
              >
                {signup ? "Criar conta" : "Entrar"}
              </Button>
            </MagneticWrap>
            {!adminCreate && (
              <a
                className="textlink"
                href={
                  "#" +
                  (signup ? "entrar" : "cadastro") +
                  "/" +
                  (Object.keys(roles).find(
                    (k) => roles[k] === role && (!signup ? role !== "Admin" : true),
                  ) || "freelancer") +
                  (target ? "/" + target : "")
                }
              >
                {signup ? "Já tenho uma conta" : "Criar meu perfil"}
              </a>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}

export function Announce({ session, id }) {
  const admin = session.usuario?.tipo_perfil === "Admin",
    allowed = admin || session.usuario?.tipo_perfil === "Contratante";
  const resource = useData(admin ? "painel" : null);
  if (admin && !resource.data) return <Feedback resource={resource} />;
  if (id && !admin)
    return (
      <Alert severity="info">Edição disponível no painel administrativo.</Alert>
    );
  const job = resource.data?.vagas.find((j) => j.id === Number(id));
  if (id && !job) return <Alert severity="info">Vaga não encontrada.</Alert>;
  return (
    <AnnounceForm
      key={id || "nova"}
      {...{ session, job, allowed, admin }}
      companies={
        resource.data?.usuarios.filter(
          (u) => u.tipo_perfil === "Contratante" && u.status === "Ativo",
        ) || []
      }
    />
  );
}

function AnnounceForm({ session, job, allowed, admin, companies }) {
  const [data, setData] = useState({
    titulo: "",
    tipo_vaga: session.tipos[0],
    cidade: "São Paulo",
    bairro: "",
    logradouro: "",
    numero: "",
    cep: "",
    complemento: "",
    contratante_id: "",
    ...job,
    valor_dia: job ? job.valor_dia / 100 : "",
  });
  const a = useAction();
  const field = (name, label, props = {}) => (
    <Field
      {...{ name, label }}
      value={data[name] ?? ""}
      onChange={(e) => setData({ ...data, [name]: e.target.value })}
      {...props}
    />
  );

  const catIdx = Math.max(0, session.tipos.indexOf(data.tipo_vaga));
  const PreviewIcon = previewIcons[catIdx] || BriefcaseBusiness;
  const colorClass = previewColors[catIdx] || "peach";
  const spotColor = previewSpots[catIdx] || "#ff9e64";

  const requiredChecks = [
    data.titulo,
    data.tipo_vaga,
    data.valor_dia,
    data.cidade,
    data.bairro,
    data.logradouro,
    data.numero,
  ];
  const filled = requiredChecks.filter((v) => String(v ?? "").trim().length > 0).length;
  const pct = Math.round((filled / requiredChecks.length) * 100);

  return (
    <section className="inner-page">
      <PageTitle
        overline="Para empresas"
        title={job ? "Editar vaga." : "Publique uma oportunidade."}
      >
        Informe as atividades, o local e o valor da diária — veja a prévia atualizar ao vivo.
      </PageTitle>
      <div className="two-cols">
        <form
          className="form-box form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            a.run(async () => {
              await api(job ? "vagas/" + job.id : "vagas", {
                ...data,
                contratante_id: Number(data.contratante_id),
                valor_dia: Math.round(Number(data.valor_dia) * 100),
              });
              emitToast(job ? "Vaga atualizada" : "Vaga publicada no mural");
              go(admin ? "painel/vagas" : "meus-anuncios");
            });
          }}
        >
          {admin &&
            !job &&
            field("contratante_id", "Empresa responsável", {
              options: companies.map((c) => [c.id, c.nome_completo]),
            })}
          {field("titulo", "Título da vaga")}
          {field("tipo_vaga", "Categoria", { options: session.tipos })}
          {field("valor_dia", "Diária (R$)", {
            type: "number",
            slotProps: { htmlInput: { min: "0.01", step: "0.01" } },
          })}
          {field("cidade", "Cidade", { options: Object.keys(session.regioes) })}
          {field("bairro", "Bairro")}
          {field("logradouro", "Rua ou avenida", {
            required: !job || !!job.logradouro,
          })}
          {field("numero", "Número", { required: !job || !!job.logradouro })}
          {field("complemento", "Complemento", { required: false })}
          {field("cep", "CEP", { required: false })}
          {a.error && <Alert severity="error">{a.error}</Alert>}
          {allowed ? (
            <MagneticWrap className="magnetic-full">
              <Button variant="contained" type="submit" fullWidth disabled={a.busy}>
                {job ? "Salvar alterações" : "Publicar vaga"}
              </Button>
            </MagneticWrap>
          ) : (
            <LinkButton to="entrar/empresa">Entrar como empresa</LinkButton>
          )}
        </form>

        <aside className="preview-column">
          <div className="preview-meter">
            <div className="preview-meter-head">
              <span className="kicker">
                <i /> Prévia ao vivo no mural
              </span>
              <strong>{pct}% pronto</strong>
            </div>
            <div className="preview-meter-track">
              <div className="preview-meter-fill" style={{ width: `${pct}%` }} />
            </div>
          </div>

          <TiltSurface maxTilt={3.2}>
            <SpotlightCard
              theme="light"
              spotlightColor={spotColor}
              intensity={0.24}
              borderGlow={0.8}
              className="job preview-job-card"
              proximity={50}
            >
              <div className="job-top">
                <div className={"job-icon " + colorClass}>
                  <PreviewIcon size={23} />
                </div>
                <span className="preview-live-tag">Ao vivo</span>
              </div>
              <p className="company">
                {session.usuario?.nome_completo || "Sua empresa"}
              </p>
              <h3>{data.titulo || "Ex: Garçom para evento corporativo"}</h3>
              <div className="job-location">
                <MapPin size={14} />
                {[data.bairro || "Bairro", data.cidade].filter(Boolean).join(", ")}
              </div>
              <div className="tags">
                <span className={"tag-cat " + colorClass}>
                  {data.tipo_vaga || session.tipos[0]}
                </span>
                <span>Nova vaga</span>
              </div>
              <div className="job-bottom">
                <div>
                  <strong>
                    {money(Math.round(Number(data.valor_dia) * 100) || 0)}
                  </strong>{" "}
                  <small>/ diária</small>
                </div>
                <span className="job-open-btn" aria-hidden="true">
                  <ArrowUpRight size={18} />
                </span>
              </div>
            </SpotlightCard>
          </TiltSurface>
        </aside>
      </div>
    </section>
  );
}
