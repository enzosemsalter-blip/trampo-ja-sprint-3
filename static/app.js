"use strict";

const app = document.querySelector("#app");
const accountDialog = document.querySelector("#account-dialog");
const accountButton = document.querySelector("#account-button");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
let user = null;
let categories = [];
let regions = {};
let panelTab = "vagas";
let nextNotice = "";
let renderVersion = 0;

const formatMoney = (cents) => currency.format(cents / 100);
const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
})[char]);
const normalize = (value) => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const selected = (value, expected) => value === expected ? " selected" : "";

async function api(path, data) {
  const options = data === undefined ? {} : {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  };
  let response;
  try {
    response = await fetch("/api/" + path, options);
  } catch {
    throw new Error("Sem conexão com o servidor da Trampo Já.");
  }
  const result = await response.json();
  if (!response.ok) throw new Error(result.erro || "Não foi possível concluir a ação.");
  return result;
}

function status(element, text, error = false) {
  element.dataset.error = String(error);
  element.textContent = text;
}

function hero(title, subtitle) {
  return `<section class="hero"><div class="shell"><h1>${title}</h1><p>${subtitle}</p></div></section>`;
}

function content(html, classes = "") {
  return `<section class="shell content ${classes}">${html}</section>`;
}

function options(values, current) {
  return values.map((value) => `<option${selected(value, current)}>${escapeHtml(value)}</option>`).join("");
}

function updateAccount() {
  accountButton.textContent = user ? user.tipo_perfil === "Admin" ? "Perfil administrativo" : user.tipo_perfil : "Perfis de teste";
  document.querySelector("#account-details").textContent = user
    ? `Perfil atual: ${user.nome_completo} · ${user.tipo_perfil}`
    : "Escolha um perfil para testar sem usar seus dados pessoais.";
  document.querySelector("#logout").hidden = !user;
  status(document.querySelector("#account-status"), "");
}

async function switchProfile(role) {
  ({ usuario: user } = await api("perfil-demo", { tipo_perfil: role }));
  updateAccount();
  if (accountDialog.open) accountDialog.close();
  await render();
}

function guardedPage(title, intro, role, action) {
  app.innerHTML = hero(title, intro) + content(`<section class="panel inset-panel">
    <h2>Acesse como ${role === "Admin" ? "administrador" : "contratante"}</h2>
    <p>Entre com um perfil de teste para ${action}.</p>
    <div class="toolbar"><button class="primary-button" id="use-profile">Usar perfil de teste</button>
    ${role === "Admin" ? "" : '<a class="quiet-button" href="#cadastro">Criar cadastro</a>'}</div>
    <p class="status" role="status"></p>
  </section>`, "narrow");
  app.querySelector("#use-profile").addEventListener("click", (event) => runAction(
    event.currentTarget, app.querySelector(".status"), () => switchProfile(role),
  ));
}

async function runAction(button, message, action) {
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    status(message, error.message, true);
  } finally {
    button.disabled = false;
  }
}

function homePage() {
  app.innerHTML = `<section class="hero home-hero"><div class="shell">
    <div><h1>Seu próximo trampo começa aqui</h1>
    <p>Encontre vagas freelancer na sua região ou anuncie uma oportunidade com o valor da diária.</p>
    <div class="hero-actions"><a class="primary-button" href="#buscar">Buscar vagas</a>
    <a class="quiet-button" href="#anunciar">Anunciar vaga</a></div></div>
    <div class="hero-art" aria-label="Exemplos de vagas">
      <article class="vacancy-card"><div class="vacancy-top">${briefcase()}
      <span class="chip">Alimentação e eventos</span></div><h3>Garçom para evento no sábado</h3>
      <p class="location">Centro, Guarulhos – SP</p><p class="pay">R$ 150,00 por dia</p></article>
      <article class="vacancy-card"><span class="chip">Logística</span><p class="location"><strong>Auxiliar de estoque</strong></p>
      <p class="pay">R$ 180,00 por dia</p></article>
    </div>
  </div></section>` + content(`<h2 class="section-title">Como você quer usar a Trampo Já?</h2>
    <div class="audience-grid">
      <section class="panel inset-panel"><h2>Para freelancers</h2><p>Compare vagas por tipo, região e diária. A candidatura é registrada no site.</p><a class="quiet-button" href="#buscar">Encontrar um trampo</a></section>
      <section class="panel inset-panel"><h2>Para contratantes</h2><p>Publique uma vaga e acompanhe os anúncios e o número de candidaturas no seu painel.</p><a class="quiet-button" href="#anunciar">Criar um anúncio</a></section>
    </div>`);
}

function howPage() {
  app.innerHTML = hero("Como funciona", "Da publicação da vaga até o registro da candidatura.") + content(`
    <div class="how-grid">
      <section class="panel inset-panel"><h2>Para quem busca trabalho</h2><p>Crie um perfil de freelancer, filtre as vagas e clique em <strong>Candidatar-se</strong>. A vaga fica marcada como candidatura enviada.</p><a class="primary-button" href="#buscar">Buscar vagas</a></section>
      <section class="panel inset-panel"><h2>Para quem contrata</h2><p>Acesse como contratante, preencha a vaga e confira a prévia. Após publicar, você pode editar a vaga ou acompanhar as candidaturas pelo painel.</p><a class="primary-button" href="#anunciar">Anunciar vaga</a></section>
    </div><p class="info-note"><strong>Pagamentos na demonstração.</strong> O protótipo registra candidaturas. Pagamentos e retenção de valores estão fora deste fluxo.</p>
  `);
}

function authPage(isLogin) {
  const title = isLogin ? "Entrar" : "Crie seu cadastro";
  const submit = isLogin ? "Entrar" : "Cadastrar";
  app.innerHTML = hero(title, "Escolha como quer usar a Trampo Já.") + content(`
    <form class="panel form-panel" id="auth-form">
      <h2>${isLogin ? "Acesse seu perfil de teste" : "Dados do perfil"}</h2>
      <p class="info-note">Use dados fictícios para testar o projeto.</p>
      <div class="fields">
        ${isLogin ? "" : `
          <div class="field wide"><label for="name">Nome completo</label><input id="name" name="nome_completo" maxlength="100" required></div>
          <div class="field"><label for="phone">Telefone</label><input id="phone" name="telefone" type="tel" maxlength="20" placeholder="(00) 00000-0000" required></div>
          <div class="field"><label for="address">Bairro e cidade</label><input id="address" name="endereco" maxlength="150" placeholder="Centro, Guarulhos – SP" required></div>
        `}
        <div class="field ${isLogin ? "wide" : ""}"><label for="email">E-mail de teste</label><input id="email" name="email" type="email" maxlength="100" placeholder="nome@example.test" required></div>
        <div class="field ${isLogin ? "wide" : ""}"><label for="password">Senha de teste</label><input id="password" name="senha" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" minlength="8" maxlength="128" required></div>
        ${isLogin ? "" : `<div class="field wide"><label for="profile">Tipo de perfil</label>
        <select id="profile" name="tipo_perfil" required><option value="">Selecione</option><option value="Trabalhador">Freelancer</option><option>Contratante</option></select></div>`}
      </div>
      <p class="status" role="status"></p>
      <div class="auth-actions"><button class="primary-button" type="submit">${submit}</button></div>
      <a class="support-link" href="${isLogin ? "#cadastro" : "#entrar"}">${isLogin ? "Criar cadastro" : "Já tenho conta"}</a>
    </form>`, "narrow");
  const form = app.querySelector("#auth-form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    runAction(event.submitter, form.querySelector(".status"), async () => {
      ({ usuario: user } = await api(isLogin ? "login" : "cadastro", Object.fromEntries(new FormData(form))));
      updateAccount();
      if (!isLogin) nextNotice = "Perfil cadastrado com sucesso.";
      window.location.hash = user.tipo_perfil === "Contratante" ? "anunciar" : "buscar";
    });
  });
}

function briefcase() {
  return '<span class="vacancy-icon" aria-hidden="true"><span class="case"></span></span>';
}

function takeNotice() {
  const notice = nextNotice;
  nextNotice = "";
  return notice;
}

function parseRate(value) {
  const match = value.trim().match(/^(\d{1,8})(?:[,.](\d{1,2}))?$/);
  if (!match) return 0;
  return Number(match[1]) * 100 + Number((match[2] || "").padEnd(2, "0"));
}

async function announcePage(editId, isCurrent) {
  const intro = "Publique uma oportunidade para freelancers.";
  if (user?.tipo_perfil !== "Contratante" && !(editId && user?.tipo_perfil === "Admin")) {
    guardedPage("Anunciar vaga", intro, "Contratante", "publicar oportunidades");
    return;
  }
  const vacancy = editId ? (await api("minhas-vagas")).vagas.find((job) => job.id === Number(editId)) : null;
  if (!isCurrent()) return;
  if (editId && !vacancy) throw new Error("Vaga não encontrada.");
  const title = vacancy ? "Editar vaga" : "Anunciar vaga";
  const label = vacancy ? "Salvar alterações" : "Publicar vaga";
  app.innerHTML = hero(title, intro) + content(`
    <div class="split">
      <form class="panel form-panel" id="vacancy-form" aria-labelledby="form-title">
        <h2 id="form-title">Detalhes da vaga</h2><p class="status" role="status"></p>
        <div class="fields">
          <div class="field wide"><label for="title">Título da vaga</label>
            <input id="title" name="titulo" maxlength="100" placeholder="Ex.: Garçom para evento de sábado" value="${escapeHtml(vacancy?.titulo)}" required>
          </div>
          <div class="field"><label for="category">Tipo de vaga</label>
            <select id="category" name="tipo_vaga" required><option value="">Selecione</option>${options(categories, vacancy?.tipo_vaga)}</select>
          </div>
          <div class="field"><label for="rate">Valor da diária</label>
            <div class="money"><span aria-hidden="true">R$</span><input id="rate" name="valor_dia" inputmode="decimal" placeholder="0,00" maxlength="11" value="${vacancy ? (vacancy.valor_dia / 100).toFixed(2).replace(".", ",") : ""}" required></div>
          </div>
          <div class="field wide"><label for="location">Local de trabalho</label>
            <input id="location" name="localizacao" maxlength="150" placeholder="Ex.: Centro, Guarulhos – SP" value="${escapeHtml(vacancy?.localizacao)}" aria-describedby="location-hint" required>
            <small id="location-hint">Informe o bairro e a cidade.</small>
          </div>
        </div>
        <div class="actions">
          ${vacancy ? '<a class="quiet-button" href="#painel">Cancelar</a>' : '<button class="quiet-button" type="reset">Limpar</button>'}
          <button class="primary-button" type="submit">${label}</button>
        </div>
      </form>
      <aside class="panel preview-panel" aria-labelledby="preview-heading">
        <h2 id="preview-heading">Prévia do anúncio</h2><p>Veja como a vaga aparece para freelancers.</p>
        <article class="vacancy-card">
          <div class="vacancy-top">${briefcase()}<span class="chip" id="preview-category"></span></div>
          <h3 id="preview-title"></h3><p class="location" id="preview-location"></p><p class="pay" id="preview-rate"></p>
        </article>
      </aside>
    </div>`);
  const form = app.querySelector("#vacancy-form");
  const message = form.querySelector(".status");
  const rate = form.elements.valor_dia;
  const preview = () => {
    app.querySelector("#preview-category").textContent = form.elements.tipo_vaga.value || "Tipo de vaga";
    app.querySelector("#preview-title").textContent = form.elements.titulo.value.trim() || "Título da vaga";
    app.querySelector("#preview-location").textContent = form.elements.localizacao.value.trim() || "Bairro e cidade";
    const amount = parseRate(rate.value);
    app.querySelector("#preview-rate").textContent = amount ? formatMoney(amount) + " por dia" : "R$ — por dia";
  };
  preview();
  status(message, takeNotice());
  form.addEventListener("input", () => {
    rate.setCustomValidity("");
    status(message, "");
    preview();
  });
  form.addEventListener("reset", () => {
    rate.setCustomValidity("");
    queueMicrotask(preview);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const amount = parseRate(rate.value);
    rate.setCustomValidity(amount ? "" : "Informe um valor acima de zero. Exemplo: 150,00.");
    if (!form.reportValidity()) return;
    runAction(event.submitter, message, async () => {
      const data = Object.fromEntries(new FormData(form));
      data.valor_dia = amount;
      await api(vacancy ? "vagas/" + vacancy.id : "vagas", data);
      nextNotice = vacancy ? "Vaga atualizada." : "Vaga publicada. Ela já aparece em Buscar vagas.";
      panelTab = "vagas";
      window.location.hash = "painel";
    });
  });
}

function distance(origin, vacancy) {
  if (!origin || vacancy.latitude === null || vacancy.longitude === null) return null;
  const radians = (degrees) => degrees * Math.PI / 180;
  const [latA, lonA] = origin.map(radians);
  const latB = radians(vacancy.latitude);
  const lonB = radians(vacancy.longitude);
  const a = Math.sin((latB - latA) / 2) ** 2
    + Math.cos(latA) * Math.cos(latB) * Math.sin((lonB - lonA) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(a)));
}

async function searchPage(_id, isCurrent) {
  const { vagas } = await api("vagas");
  if (!isCurrent()) return;
  app.innerHTML = hero("Buscar vagas", "Encontre oportunidades freelancer por tipo, valor da diária e região.") + content(`
    <div class="panel inset-panel search-bar">
      <div class="field"><label for="query">Buscar por palavra</label><input id="query" type="search" placeholder="Ex.: Garçom, logística ou Centro"></div>
      <div class="field"><label for="type-filter">Tipo de vaga</label><select id="type-filter"><option value="">Todos os tipos</option>${options(categories)}</select></div>
      <div class="field"><label for="min-rate">Diária mínima (R$)</label><input id="min-rate" type="number" min="0" step="0.01" placeholder="0,00"></div>
    </div>
    <div class="split search-layout">
      <section aria-label="Resultados"><p id="result-count" class="count" role="status"></p>
        <p class="status" id="search-message" role="status"></p><div class="result-list" id="results"></div></section>
      <aside class="panel preview-panel"><h2>Busca por região</h2>
        <p>Escolha um bairro de Guarulhos para estimar a distância.</p>
        <div class="region-filter">
          <div class="field"><label for="origin">Bairro de referência</label><select id="origin"><option value="">Qualquer região</option>${options(Object.keys(regions))}</select></div>
          <div class="field"><label for="radius">Distância máxima</label><select id="radius" disabled>
            <option value="">Sem limite</option><option value="3">3 km</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option></select></div>
        </div>
        <small class="demo-note">Distância em linha reta, calculada entre pontos aproximados dos bairros disponíveis.</small>
      </aside>
    </div>`);
  const query = app.querySelector("#query");
  const type = app.querySelector("#type-filter");
  const minimum = app.querySelector("#min-rate");
  const origin = app.querySelector("#origin");
  const radius = app.querySelector("#radius");
  const results = app.querySelector("#results");
  const message = app.querySelector("#search-message");
  status(message, takeNotice());

  function drawResults() {
    radius.disabled = !origin.value;
    const term = normalize(query.value.trim());
    const filtered = vagas.map((vacancy) => ({ vacancy, km: distance(regions[origin.value], vacancy) }))
      .filter(({ vacancy, km }) => normalize([vacancy.titulo, vacancy.tipo_vaga, vacancy.localizacao].join(" ")).includes(term)
        && (!type.value || vacancy.tipo_vaga === type.value)
        && vacancy.valor_dia >= Number(minimum.value) * 100
        && (radius.disabled || !radius.value || (km !== null && km <= Number(radius.value))));
    if (origin.value) filtered.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    app.querySelector("#result-count").textContent = `${filtered.length} ${filtered.length === 1 ? "vaga encontrada" : "vagas encontradas"}`;
    results.innerHTML = filtered.map(({ vacancy, km }) => `<article class="vacancy-card">
      <div class="vacancy-top">${briefcase()}<span class="chip">${escapeHtml(vacancy.tipo_vaga)}</span></div>
      <h3>${escapeHtml(vacancy.titulo)}</h3><p class="location">${escapeHtml(vacancy.localizacao)}
      ${km === null ? "" : `<span class="distance">· ${km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km</span>`}</p>
      <div class="toolbar"><p class="pay">${formatMoney(vacancy.valor_dia)} por dia</p>
        <button class="primary-button" data-apply="${vacancy.id}" ${vacancy.ja_candidatado ? "disabled" : ""}>${vacancy.ja_candidatado ? "Candidatura enviada" : "Candidatar-se"}</button>
      </div></article>`).join("") || '<p class="panel empty-box">Nenhuma vaga com esses filtros.</p>';
  }
  for (const field of [query, type, minimum, origin, radius]) field.addEventListener("input", drawResults);
  results.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-apply]");
    if (!button) return;
    if (user?.tipo_perfil !== "Trabalhador") {
      status(message, "Escolha o perfil Freelancer para se candidatar.");
      accountDialog.showModal();
      return;
    }
    runAction(button, message, async () => {
      await api("vagas/" + button.dataset.apply + "/candidatura", {});
      vagas.find((job) => job.id === Number(button.dataset.apply)).ja_candidatado = true;
      status(message, "Candidatura registrada.");
      drawResults();
    });
  });
  drawResults();
}

function badge(value, isActive) {
  return `<span class="${isActive ? "status-active" : "status-inactive"}">${escapeHtml(value)}</span>`;
}

function table(headings, body) {
  return `<div class="table-scroll"><table><thead><tr>${headings.map((heading) => `<th scope="col">${heading}</th>`).join("")}</tr></thead>
    <tbody>${body || `<tr><td colspan="${headings.length}">Nenhum registro ainda.</td></tr>`}</tbody></table></div>`;
}

function exportCSV(headers, entries, properties, filename) {
  function cell(value) {
    const text = String(value ?? "");
    const safe = /^[=+@\-\t\r\n]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  const csv = [headers, ...entries.map((entry) => properties.map((name) => entry[name]))]
    .map((row) => row.map(cell).join(";")).join("\r\n");
  const temp = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = temp;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(temp), 1000);
}

async function panelPage(_id, isCurrent) {
  const isAdmin = user?.tipo_perfil === "Admin";
  if (!isAdmin && user?.tipo_perfil !== "Contratante") {
    guardedPage("Painel", "Gerencie os usuários e as vagas do projeto.", "Admin", "acessar o painel administrativo");
    return;
  }
  const { vagas, usuarios = [] } = await api(isAdmin ? "painel" : "minhas-vagas");
  if (!isCurrent()) return;
  const showUsers = isAdmin && panelTab === "usuarios";
  const userTable = () => table(["Nome", "E-mail", "Perfil", "Status", "Ações"], usuarios.map((account) => `<tr>
    <td>${escapeHtml(account.nome_completo)}</td><td>${escapeHtml(account.email)}</td><td>${escapeHtml(account.tipo_perfil)}</td>
    <td>${badge(account.status, account.status === "Ativo")}</td><td>
      ${["freelancer@example.test", "empresa@example.test"].includes(account.email) ? "Perfil de teste" :
      `<button class="quiet-button" data-user-status="${account.id}" data-status="${account.status === "Ativo" ? "Inativo" : "Ativo"}">${account.status === "Ativo" ? "Desativar" : "Reativar"}</button>`}
    </td></tr>`).join(""));
  const vacancyTable = () => table(["Vaga", "Diária", "Candidaturas", "Status", "Ações"], vagas.map((job) => `<tr>
    <td><strong>${escapeHtml(job.titulo)}</strong><br>${escapeHtml(job.localizacao)}</td>
    <td>${formatMoney(job.valor_dia)}</td><td>${job.candidaturas}</td><td>${badge(job.status_vaga, job.status_vaga === "Ativa")}</td>
    <td><div class="row-actions"><a class="quiet-button" href="#anunciar/${job.id}">Editar</a>
      <button class="quiet-button" data-job-status="${job.id}" data-status="${job.status_vaga === "Ativa" ? "Arquivada" : "Ativa"}">${job.status_vaga === "Ativa" ? "Arquivar" : "Reativar"}</button>
    </div></td></tr>`).join(""));
  app.innerHTML = hero(isAdmin ? "Painel administrativo" : "Meus anúncios", isAdmin
    ? "Consulte os usuários cadastrados, as vagas e o número de candidaturas."
    : "Acompanhe, edite ou arquive as vagas que você publicou.") + content(`
    ${isAdmin ? `<div class="table-tabs">
      <button class="quiet-button" data-tab="vagas" aria-pressed="${!showUsers}">Vagas</button>
      <button class="quiet-button" data-tab="usuarios" aria-pressed="${showUsers}">Usuários</button>
    </div>` : ""}
    <div class="panel inset-panel table-panel">
      <h2>${showUsers ? "Usuários cadastrados" : "Vagas cadastradas"}</h2>
      <div class="toolbar">
        ${!isAdmin ? '<a class="primary-button" href="#anunciar">Anunciar nova vaga</a>' : ""}
        ${showUsers ? '<a class="quiet-button" href="#cadastro">Novo cadastro</a>' : ""}
        <button class="quiet-button" data-reload>Atualizar</button>
        <button class="quiet-button" data-export>Exportar CSV</button>
      </div>
      <p class="status" role="status"></p>
      ${showUsers ? userTable() : vacancyTable()}
    </div>`);
  const message = app.querySelector(".status");
  status(message, takeNotice());
  app.querySelectorAll("button[data-tab]").forEach((button) => button.addEventListener("click", () => {
    panelTab = button.dataset.tab;
    render();
  }));
  app.querySelector("[data-reload]").addEventListener("click", () => render());
  app.querySelector("[data-export]").addEventListener("click", () => {
    if (showUsers) {
      exportCSV(["Nome", "E-mail", "Perfil", "Status"], usuarios, ["nome_completo", "email", "tipo_perfil", "status"], "usuarios.csv");
    } else {
      const entries = vagas.map((job) => ({ ...job, diaria: formatMoney(job.valor_dia) }));
      exportCSV(["Vaga", "Local", "Diária", "Candidaturas", "Status"], entries,
        ["titulo", "localizacao", "diaria", "candidaturas", "status_vaga"], "vagas.csv");
    }
  });
  app.querySelectorAll("button[data-status]").forEach((button) => button.addEventListener("click", () => {
    runAction(button, message, async () => {
      if (button.dataset.jobStatus) {
        await api(`vagas/${button.dataset.jobStatus}/status`, { status_vaga: button.dataset.status });
      } else {
        await api(`usuarios/${button.dataset.userStatus}/status`, { status: button.dataset.status });
      }
      nextNotice = "Status atualizado.";
      await render();
    });
  }));
}

const routes = {
  inicio: ["Início", homePage],
  "como-funciona": ["Como funciona", howPage],
  buscar: ["Buscar vagas", searchPage],
  anunciar: ["Anunciar", announcePage],
  painel: ["Painel", panelPage],
  cadastro: ["Cadastro", () => authPage(false)],
  entrar: ["Entrar", () => authPage(true)],
};

async function render() {
  const version = ++renderVersion;
  const isCurrent = () => renderVersion === version;
  const [key, id] = (window.location.hash.slice(1) || "inicio").split("/");
  const [title, draw] = Object.hasOwn(routes, key) ? routes[key] : routes.inicio;
  document.title = title + " | Trampo Já";
  document.querySelectorAll(".topbar nav a").forEach((link) => {
    const active = link.hash === "#" + key || (key === "entrar" && link.hash === "#cadastro");
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  try {
    await draw(id, isCurrent);
  } catch (error) {
    if (!isCurrent()) return;
    app.innerHTML = hero("Ops, algo deu errado", escapeHtml(error.message))
      + content('<a class="primary-button" href="#inicio">Voltar ao início</a>');
  }
}

accountButton.addEventListener("click", () => {
  updateAccount();
  accountDialog.showModal();
});
accountDialog.querySelectorAll("[data-profile]").forEach((button) => button.addEventListener("click", () => {
  runAction(button, document.querySelector("#account-status"), () => switchProfile(button.dataset.profile));
}));
document.querySelector("#logout").addEventListener("click", (event) => {
  runAction(event.currentTarget, document.querySelector("#account-status"), async () => {
    ({ usuario: user } = await api("sair", {}));
    updateAccount();
    accountDialog.close();
    await render();
  });
});

async function start() {
  try {
    ({ usuario: user, tipos: categories, regioes: regions } = await api("sessao"));
    updateAccount();
    window.addEventListener("hashchange", async () => {
      await render();
      window.scrollTo(0, 0);
      app.focus({ preventScroll: true });
    });
    await render();
  } catch (error) {
    app.innerHTML = hero("Trampo Já", escapeHtml(error.message));
  }
}

start();
