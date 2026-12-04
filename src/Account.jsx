import React, { useState } from "react";
import { Button, Alert, ToggleButton, ToggleButtonGroup } from "@mui/material";
import {
  ArrowRight,
  Building2,
  UserRound,
  ShieldCheck,
  BriefcaseBusiness,
  MapPin,
} from "lucide-react";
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
  async function submit(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    await action.run(async () => {
      const result = await api(
        adminCreate ? "usuarios" : signup ? "cadastro" : "login",
        { ...data, tipo_perfil: role },
      );
      if (adminCreate) {
        go("painel/contas");
        return;
      }
      onLogin(result.usuario);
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
    <section className="form-page">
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
        <Button
          variant="contained"
          type="submit"
          disabled={action.busy}
          endIcon={<ArrowRight size={17} />}
        >
          {signup ? "Criar conta" : "Entrar"}
        </Button>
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
  return (
    <section className="inner-page">
      <PageTitle
        overline="Para empresas"
        title={job ? "Editar vaga." : "Publique uma oportunidade."}
      >
        Informe as atividades, o local e o valor da diária.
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
            <Button variant="contained" type="submit" disabled={a.busy}>
              {job ? "Salvar alterações" : "Publicar vaga"}
            </Button>
          ) : (
            <LinkButton to="entrar/empresa">Entrar como empresa</LinkButton>
          )}
        </form>
        <aside className="preview">
          <span className="kicker">Prévia do anúncio</span>
          <BriefcaseBusiness size={34} />
          <h2>{data.titulo || "Título da vaga"}</h2>
          <span>
            <MapPin size={16} />
            {[data.bairro, data.cidade].filter(Boolean).join(", ")}
          </span>
          <div className="rate">
            <b>{money(Math.round(Number(data.valor_dia) * 100) || 0)}</b> /
            diária
          </div>
        </aside>
      </div>
    </section>
  );
}
