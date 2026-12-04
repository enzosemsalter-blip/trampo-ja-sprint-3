import React, { useMemo, useState } from "react";
import { Button, Alert } from "@mui/material";
import {
  Activity,
  Download,
  Users,
  BriefcaseBusiness,
  Search,
} from "lucide-react";
import SpotlightCard from "./components/SpotlightCard";
import {
  AnimatedCounter,
  TiltSurface,
  emitToast,
} from "./components/KineticPrimitives";
import {
  useData,
  useAction,
  Feedback,
  api,
  fold,
  money,
  PageTitle,
  labels,
  LinkButton,
} from "./common";

function utcTime(s) {
  return new Date(s.replace(" ", "T") + "Z").toLocaleString("pt-BR");
}

function StatusPill({ value }) {
  const map = {
    Ativa: "is-green",
    Ativo: "is-green",
    Liberado: "is-green",
    Retido: "is-amber",
    Pendente: "is-amber",
    Arquivada: "is-muted",
    Inativo: "is-muted",
  };
  return (
    <span className={"status-pill " + (map[value] || "is-muted")}>
      <i aria-hidden="true" />
      {value}
    </span>
  );
}

function Table({ cols, rows }) {
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, cells }) => (
            <tr key={key}>
              {cells.map((v, i) => (
                <td key={i}>{v}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p className="empty">Nenhum registro por enquanto.</p>}
    </div>
  );
}

function exportCSV(cols, rows) {
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[\s]*[=+@-]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const url = URL.createObjectURL(
    new Blob(
      [
        "\uFEFF" +
          [cols, ...rows].map((row) => row.map(cell).join(";")).join("\r\n"),
      ],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "trampo-ja.csv";
  a.click();
  emitToast("Arquivo CSV exportado");
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Dashboard({ admin, section }) {
  const [cursor, setCursor] = useState(null);
  const [tableQuery, setTableQuery] = useState("");
  const eventPath = cursor ? "atividade/" + cursor : "atividade";
  const resource = useData(admin ? "painel" : "minhas-vagas", 15000),
    events = useData(
      admin && (!section || section === "atividade") ? eventPath : null,
      cursor ? 0 : 5000,
    );
  const a = useAction(),
    data = resource.data;

  const usuarios = data?.usuarios || [];
  const vagas = data?.vagas || [];
  const candidatos = data?.candidatos || [];

  const filteredAccounts = useMemo(() => {
    const q = fold(tableQuery.trim());
    if (!q) return usuarios;
    return usuarios.filter((u) =>
      fold([u.nome_completo, u.email, labels[u.tipo_perfil], u.status].join(" ")).includes(q),
    );
  }, [usuarios, tableQuery]);

  const filteredJobs = useMemo(() => {
    const q = fold(tableQuery.trim());
    if (!q) return vagas;
    return vagas.filter((v) =>
      fold([v.titulo, v.localizacao, v.status_vaga].join(" ")).includes(q),
    );
  }, [vagas, tableQuery]);

  if (!data) return <Feedback resource={resource} />;
  const tab = section || "atividade";
  const vacancy = vagas.find((j) => j.id === Number(section));
  const prefix = admin ? "painel" : "meus-anuncios";

  function write(path, payload, msg) {
    a.run(async () => {
      await api(path, payload);
      if (msg) emitToast(msg);
      resource.reload();
      events.reload();
    });
  }

  const accounts = tab === "contas";
  const exportTable = () =>
    accounts
      ? exportCSV(
          ["Nome", "E-mail", "Perfil", "Status"],
          usuarios.map((u) => [
            u.nome_completo,
            u.email,
            labels[u.tipo_perfil],
            u.status,
          ]),
        )
      : exportCSV(
          ["Vaga", "Diária", "Status", "Candidaturas"],
          vagas.map((v) => [
            v.titulo,
            money(v.valor_dia),
            v.status_vaga,
            v.candidaturas,
          ]),
        );

  return (
    <section className="inner-page">
      <PageTitle
        overline={admin ? "Administração" : "Área da empresa"}
        title={admin ? "Painel de atividade." : "Meus anúncios."}
      >
        {admin
          ? "Acompanhe as movimentações da plataforma."
          : "Consulte as vagas publicadas e suas candidaturas."}
      </PageTitle>
      <Feedback resource={resource} />
      {a.error && <Alert severity="error">{a.error}</Alert>}

      <div className="metrics">
        {[
          [
            BriefcaseBusiness,
            "peach",
            "#ff9e64",
            "Vagas ativas",
            vagas.filter((v) => v.status_vaga === "Ativa").length,
          ],
          [Users, "mint", "#5eb888", "Candidaturas", candidatos.length],
          ...(admin
            ? [[Activity, "blue", "#5ea2e0", "Contas", usuarios.length]]
            : []),
        ].map(([Icon, color, spot, label, n]) => (
          <TiltSurface key={label} maxTilt={2.2}>
            <SpotlightCard
              theme="light"
              spotlightColor={spot}
              className="metric-card"
              proximity={30}
            >
              <span className={"telemetry-icon " + color}>
                <Icon size={18} />
              </span>
              <div>
                <span>{label}</span>
                <b>
                  <AnimatedCounter value={n} />
                </b>
              </div>
            </SpotlightCard>
          </TiltSurface>
        ))}
      </div>

      {admin && (
        <div className="tabs">
          {[
            ["atividade", "Atividade"],
            ["vagas", "Vagas"],
            ["contas", "Contas"],
          ].map(([k, v]) => (
            <a
              key={k}
              aria-current={tab === k ? "page" : undefined}
              href={"#painel/" + k}
              onClick={() => setTableQuery("")}
            >
              {v}
            </a>
          ))}
        </div>
      )}

      <section className="data-panel">
        {vacancy ? (
          <>
            <a
              className="textlink"
              href={"#" + prefix + (admin ? "/vagas" : "")}
            >
              ← Voltar às vagas
            </a>
            <h2>{vacancy.titulo}</h2>
            <Table
              cols={[
                "Candidato",
                "Área",
                "Contato",
                "Local",
                "Pagamento simulado",
                ...(admin ? ["Ação"] : []),
              ]}
              rows={candidatos
                .filter((c) => c.vaga_id === vacancy.id)
                .map((c) => ({
                  key: c.id,
                  cells: [
                    c.nome_completo,
                    c.funcao_principal || "—",
                    <>
                      {c.email}
                      <br />
                      {c.telefone}
                    </>,
                    c.endereco,
                    <StatusPill value={c.status_pagamento} />,
                    ...(admin
                      ? [
                          c.status_pagamento !== "Liberado" ? (
                            <Button
                              disabled={a.busy}
                              onClick={() =>
                                write(
                                  "candidaturas/" + c.id + "/pagamento",
                                  {
                                    status_pagamento:
                                      c.status_pagamento === "Retido"
                                        ? "Liberado"
                                        : "Retido",
                                  },
                                  c.status_pagamento === "Retido"
                                    ? "Pagamento simulado liberado"
                                    : "Pagamento simulado retido",
                                )
                              }
                            >
                              {c.status_pagamento === "Retido"
                                ? "Liberar"
                                : "Reter"}
                            </Button>
                          ) : (
                            "Concluído"
                          ),
                        ]
                      : []),
                  ],
                }))}
            />
          </>
        ) : admin && tab === "atividade" ? (
          <>
            <div className="section-head">
              <h2>{cursor ? "Histórico de eventos" : "Últimos eventos"}</h2>
              <span className="live">
                <span className="pulse-dot is-emerald" aria-hidden="true" />
                {events.error
                  ? "Conexão interrompida"
                  : cursor
                    ? "Histórico"
                    : "Atualiza a cada 5 s"}
              </span>
            </div>
            <Feedback resource={events} />
            {events.data && (
              <>
                <p className="muted">
                  {events.data.total} eventos registrados · Última consulta às{" "}
                  {events.time.toLocaleTimeString("pt-BR")}
                </p>
                {events.data.eventos.map((e) => (
                  <div key={e.id} className="event">
                    <span className="event-icon">
                      <Activity size={18} />
                    </span>
                    <div>
                      <strong>{e.acao}</strong>
                      <small>
                        {labels[e.perfil] || e.perfil}
                        {e.autor_id ? " #" + e.autor_id : ""}
                        {e.detalhe ? " · " + e.detalhe : ""}
                      </small>
                    </div>
                    <time>{utcTime(e.data)}</time>
                  </div>
                ))}
                <div className="actions">
                  {cursor && (
                    <Button onClick={() => setCursor(null)}>
                      Voltar ao vivo
                    </Button>
                  )}
                  {events.data.mais && (
                    <Button
                      onClick={() => setCursor(events.data.eventos.at(-1).id)}
                    >
                      Eventos anteriores
                    </Button>
                  )}
                </div>
                {!events.data.eventos.length && (
                  <div className="empty">
                    Aguardando a primeira movimentação.
                  </div>
                )}
              </>
            )}
          </>
        ) : (
          <>
            <div className="section-head">
              <h2>{accounts ? "Contas cadastradas" : "Vagas publicadas"}</h2>
              <div className="actions">
                <label className="table-search">
                  <Search size={14} />
                  <input
                    value={tableQuery}
                    onChange={(e) => setTableQuery(e.target.value)}
                    placeholder={accounts ? "Filtrar contas…" : "Filtrar vagas…"}
                    aria-label={accounts ? "Filtrar contas" : "Filtrar vagas"}
                  />
                </label>
                {admin && (
                  <Button
                    startIcon={<Download size={15} />}
                    onClick={exportTable}
                  >
                    CSV
                  </Button>
                )}
                <LinkButton to={accounts ? "painel/novo-usuario" : "anunciar"}>
                  {accounts ? "Criar conta" : "Anunciar vaga"}
                </LinkButton>
              </div>
            </div>
            {accounts ? (
              <Table
                cols={["Nome", "E-mail", "Perfil", "Status", "Ações"]}
                rows={filteredAccounts.map((u) => ({
                  key: u.id,
                  cells: [
                    u.nome_completo,
                    u.email,
                    labels[u.tipo_perfil],
                    <StatusPill value={u.status} />,
                    u.tipo_perfil !== "Admin" && (
                      <Button
                        disabled={a.busy}
                        onClick={() =>
                          write(
                            "usuarios/" + u.id + "/status",
                            {
                              status: u.status === "Ativo" ? "Inativo" : "Ativo",
                            },
                            "Status da conta atualizado",
                          )
                        }
                      >
                        {u.status === "Ativo" ? "Desativar" : "Reativar"}
                      </Button>
                    ),
                  ],
                }))}
              />
            ) : (
              <Table
                cols={[
                  "Vaga",
                  "Diária",
                  "Status",
                  "Candidaturas",
                  ...(admin ? ["Ações"] : []),
                ]}
                rows={filteredJobs.map((v) => ({
                  key: v.id,
                  cells: [
                    <>
                      <strong>{v.titulo}</strong>
                      <small>{v.localizacao}</small>
                    </>,
                    money(v.valor_dia),
                    <StatusPill value={v.status_vaga} />,
                    <a href={"#" + prefix + "/" + v.id}>
                      {v.candidaturas} · Ver
                    </a>,
                    ...(admin
                      ? [
                          <div className="actions">
                            <Button href={"#anunciar/" + v.id}>Editar</Button>
                            <Button
                              disabled={a.busy}
                              onClick={() =>
                                write(
                                  "vagas/" + v.id + "/status",
                                  {
                                    status_vaga:
                                      v.status_vaga === "Ativa"
                                        ? "Arquivada"
                                        : "Ativa",
                                  },
                                  "Status da vaga atualizado",
                                )
                              }
                            >
                              {v.status_vaga === "Ativa"
                                ? "Arquivar"
                                : "Reativar"}
                            </Button>
                          </div>,
                        ]
                      : []),
                  ],
                }))}
              />
            )}
          </>
        )}
      </section>
    </section>
  );
}

export function Applications() {
  const r = useData("minhas-candidaturas", 15000);
  return (
    <section className="inner-page">
      <PageTitle overline="Área do freelancer" title="Minhas candidaturas.">
        Acompanhe as vagas em que você se candidatou.
      </PageTitle>
      <Feedback resource={r} />
      {r.data && (
        <section className="data-panel">
          <Table
            cols={[
              "Oportunidade",
              "Empresa",
              "Diária",
              "Candidatura",
              "Pagamento simulado",
            ]}
            rows={r.data.candidaturas.map((c) => ({
              key: c.vaga_id,
              cells: [
                c.vaga_disponivel ? (
                  <a href={"#buscar/" + c.vaga_id}>{c.titulo}</a>
                ) : (
                  c.titulo
                ),
                c.contratante,
                money(c.valor_dia),
                utcTime(c.data_candidatura),
                <StatusPill value={c.status_pagamento} />,
              ],
            }))}
          />
          <LinkButton to="buscar">Explorar vagas</LinkButton>
        </section>
      )}
    </section>
  );
}
