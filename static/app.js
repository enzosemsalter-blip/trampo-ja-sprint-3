"use strict";

const app = document.querySelector("#app");
const accountDialog = document.querySelector("#account-dialog");
const accountButton = document.querySelector("#account-button");
const navLinks = document.querySelectorAll(".topbar nav a, .footer-nav a");
const footerLogin = document.querySelector(".footer-login");
const currency = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateFormat = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: "America/Sao_Paulo" });
let user = null;
let categories = [];
let regions = {};
let panelTab = "vagas";
const homePage = "como-funciona";
const profiles = {
  freelancer: { role: "Trabalhador", label: "Freelancer", detail: "Encontre vagas e envie candidaturas." },
  empresa: { role: "Contratante", label: "Empresa", detail: "Publique vagas e acompanhe candidaturas." },
  administrador: { role: "Admin", label: "Administrador", detail: "Gerencie contas e vagas do Trampo Já." },
};
const profile = () => Object.values(profiles).find(({ role }) => role === user?.tipo_perfil);
const isAdmin = () => user?.tipo_perfil === "Admin";
const isCompany = () => user?.tipo_perfil === "Contratante";
const isFreelancer = () => user?.tipo_perfil === "Trabalhador";
const paymentLabels = { "Sem pagamento": "Aguardando retenção", Retido: "Retido", Liberado: "Liberado" };
let nextNotice = "";
let renderVersion = 0;
let searchSettings = null;
let announceDraft = null;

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

function pageAllowed(page) {
  if (["inicio", "como-funciona", "faq", "entrar"].includes(page)) return true;
  if (page === "minhas-candidaturas") return isFreelancer();
  if (isAdmin()) return page !== "meus-anuncios";
  if (isCompany()) return ["anunciar", "meus-anuncios"].includes(page);
  if (user) return page === "buscar";
  return ["buscar", "anunciar", "cadastro"].includes(page);
}

function updateAccount() {
  accountButton.textContent = profile()?.label || "Entrar";
  document.querySelector("#account-details").textContent = user
    ? `${user.nome_completo} · ${profile().label}` : "";
  navLinks.forEach((link) => {
    link.hidden = !pageAllowed(link.hash.slice(1));
  });
  footerLogin.hidden = Boolean(user);
  status(document.querySelector("#account-status"), "");
}

function guardedPage(title, intro, login) {
  app.innerHTML = hero(title, intro) + content(`<a class="primary-button" href="#entrar/${login}">
    Entrar como ${profiles[login].label.toLowerCase()}</a>`, "narrow");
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

function howPage() {
  app.innerHTML = hero("Como funciona", "Da publicação da vaga à liberação simulada da diária.") + content(`
    <p class="status" id="home-status" role="status"></p>
    <div class="guide-layout">
      <section aria-labelledby="guide-title">
        <h2 id="guide-title" class="section-title">Da vaga ao trabalho concluído</h2>
        <ol class="guide-steps">
          <li><h3>A empresa anuncia</h3><p>A empresa informa o trabalho, a diária e o local. A vaga aparece na busca assim que é publicada.</p></li>
          <li><h3>O freelancer se candidata</h3><p>Quem se interessa envia a candidatura. A empresa acompanha os interessados em Meus anúncios.</p></li>
          <li><h3>A diária fica reservada</h3><p>No fluxo proposto, a empresa escolhe um freelancer e a plataforma mantém o valor retido até a conclusão do serviço.</p></li>
          <li><h3>O pagamento é liberado</h3><p>Depois que ambas as partes confirmam a entrega, o valor pode ser liberado ao freelancer. Na demonstração, a administração registra a liberação simulada.</p></li>
        </ol>
        ${!user ? `<div class="login-options guide-profiles">
          <a class="login-option" href="#cadastro/freelancer"><h3>Freelancer</h3><p>Criar conta para encontrar vagas.</p></a>
          <a class="login-option" href="#cadastro/empresa"><h3>Empresa</h3><p>Criar conta para publicar vagas.</p></a>
        </div>` : `<div class="toolbar">
          ${pageAllowed("buscar") ? '<a class="primary-button" href="#buscar">Buscar vagas</a>' : ""}
          ${pageAllowed("anunciar") ? '<a class="quiet-button" href="#anunciar">Anunciar vaga</a>' : ""}
        </div>`}
      </section>
      <aside class="panel preview-panel">
        <h2>Simular a retenção</h2>
        <p>Acompanhe a retenção e a liberação de uma diária de R$ 150,00.</p>
        <p class="simulation-state" id="simulation-state" role="status">Aguardando aceite</p>
        <button type="button" class="primary-button" id="simulation-next">Aceitar candidatura</button>
        <p class="demo-note">A simulação usa valores fictícios e não movimenta dinheiro.</p>
      </aside>
    </div>`);
  status(app.querySelector("#home-status"), takeNotice());
  const steps = [
    ["Aguardando aceite", "Aceitar candidatura"],
    ["R$ 150,00 retidos · simulação", "Confirmar pela empresa"],
    ["Empresa confirmou · aguardando freelancer", "Confirmar pelo freelancer"],
    ["R$ 150,00 liberados · simulação", "Reiniciar simulação"],
  ];
  let step = 0;
  const button = app.querySelector("#simulation-next");
  button.addEventListener("click", () => {
    step = (step + 1) % steps.length;
    app.querySelector("#simulation-state").textContent = steps[step][0];
    button.textContent = steps[step][1];
  });
}

function faqPage() {
  app.innerHTML = hero("Perguntas frequentes", "Tire suas dúvidas sobre vagas, contas e pagamento retido.") + content(`
    <div class="panel faq-list">
      <details>
        <summary>Preciso de conta para buscar vagas?</summary>
        <p>Visitantes podem consultar e filtrar vagas. Para se candidatar, é preciso ter uma conta de freelancer. ${!user ? '<a href="#cadastro/freelancer">Criar conta de freelancer</a>' : ""}</p>
      </details>
      <details>
        <summary>Em quais cidades posso buscar vagas?</summary>
        <p>O Trampo Já reúne vagas de São Paulo capital e Guarulhos. Em ${pageAllowed("buscar") ? '<a href="#buscar">Buscar vagas</a>' : "Buscar vagas"}, combine os filtros de cidade, bairro ou região e categoria.</p>
      </details>
      <details>
        <summary>Como envio uma candidatura?</summary>
        <p>Entre como freelancer, encontre a vaga e selecione <strong>Candidatar-se</strong>. A vaga ficará marcada como <strong>Candidatura enviada</strong>.</p>
      </details>
      <details>
        <summary>Como publico uma vaga e acompanho os candidatos?</summary>
        <p>Entre como empresa e preencha o formulário em <strong>Anunciar</strong>. Em <strong>Meus anúncios</strong>, confira o status da vaga e selecione <strong>Ver</strong> para consultar as candidaturas.</p>
      </details>
      <details>
        <summary>Como funciona o pagamento retido?</summary>
        <p>Na simulação de <a href="#como-funciona">Como funciona</a>, a diária fica reservada após o aceite da candidatura e é liberada quando a empresa e o freelancer confirmam a entrega. A simulação usa valores fictícios.</p>
      </details>
    </div>`, "narrow");
}

function loginPage(key, _isCurrent, target) {
  if (!Object.hasOwn(profiles, key)) {
    app.innerHTML = hero("Entrar", "Escolha o perfil que você quer acessar.") + content(`
      <div class="login-options">${Object.entries(profiles).map(([name, item]) => `
        <a class="login-option" href="#entrar/${name}"><h2>${item.label}</h2>
        <p>${item.detail}</p><span aria-hidden="true">→</span></a>`).join("")}</div>`);
    return;
  }
  authPage("login", key, target);
}

function authPage(mode = "signup", key, target) {
  const isLogin = mode === "login";
  const isAdminCreate = mode === "admin-create";
  const loginProfile = Object.hasOwn(profiles, key) ? profiles[key] : null;
  const application = key === "freelancer" && /^[1-9]\d{0,14}$/.test(target);
  const publication = key === "empresa" && target === "anunciar";
  const context = application ? "/freelancer/" + target : publication ? "/empresa/anunciar" : "";
  const profilePath = context || (loginProfile ? "/" + key : "");
  const title = isLogin ? `Entrar como ${loginProfile.label.toLowerCase()}`
    : isAdminCreate ? "Criar conta" : "Cadastro";
  const intro = isLogin ? loginProfile.detail : isAdminCreate
    ? "Cadastre um freelancer, uma empresa ou outro administrador."
    : "Crie um perfil de freelancer ou empresa.";
  app.innerHTML = hero(title, intro) + content(`
    ${application ? '<p class="info-note">Você voltará à vaga para confirmar a candidatura.</p>' : ""}
    ${publication ? '<p class="info-note">Você voltará ao formulário para continuar preparando o anúncio.</p>' : ""}
    <form class="panel form-panel auth-form" id="auth-form">
      <fieldset>
      <legend>${isLogin ? "Dados de acesso" : "Dados do perfil"}</legend>
      ${isLogin ? "" : '<p class="demo-note">Use dados fictícios neste ambiente de demonstração.</p>'}
      <div class="fields">
        ${isLogin ? "" : `
          <div class="field wide"><label for="profile">Tipo de perfil</label>
            <select id="profile" name="tipo_perfil" required><option value="">Selecione</option>
              <option value="Trabalhador"${selected(loginProfile?.role, "Trabalhador")}>Freelancer</option>
              <option value="Contratante"${selected(loginProfile?.role, "Contratante")}>Empresa</option>
              ${isAdminCreate ? '<option value="Admin">Administrador</option>' : ""}
            </select>
          </div>
          <div class="field wide" data-document-role="Trabalhador" hidden>
            <label for="cpf">CPF</label>
            <input id="cpf" name="cpf" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="000.000.000-00" required disabled>
          </div>
          <div class="field wide" data-document-role="Contratante" hidden>
            <label for="cnpj">CNPJ</label>
            <input id="cnpj" name="cnpj" autocomplete="off" autocapitalize="characters" maxlength="18" placeholder="00.000.000/0000-00" required disabled>
          </div>
          <div class="field wide"><label for="name" id="profile-name-label">Nome da pessoa ou da empresa</label><input id="name" name="nome_completo" maxlength="100" required></div>
          <div class="field" data-public-profile><label for="phone">Telefone</label><input id="phone" name="telefone" type="tel" maxlength="20" placeholder="(00) 00000-0000" required></div>
          <div class="field" data-public-profile><label for="address">Bairro e cidade</label><input id="address" name="endereco" maxlength="150" placeholder="Santana, São Paulo" required></div>
          <div class="field wide" data-public-profile><label for="function">Área de atuação (opcional)</label><input id="function" name="funcao_principal" maxlength="100"></div>
        `}
        <div class="field ${isLogin ? "wide" : ""}"><label for="email">E-mail</label><input id="email" name="email" type="email" autocomplete="username" maxlength="100" placeholder="nome@example.test" required></div>
        <div class="field ${isLogin ? "wide" : ""}"><label for="password">Senha</label><input id="password" name="senha" type="password" autocomplete="${isLogin ? "current-password" : "new-password"}" minlength="8" maxlength="128" required></div>
      </div>
      <p class="status" role="status"></p>
      <div class="auth-actions"><button class="primary-button" type="submit">${isLogin ? "Entrar" : "Criar conta"}</button></div>
      </fieldset>
      <div class="auth-links">
        <a class="support-link" href="${isAdminCreate ? "#painel" : "#entrar" + (isLogin ? "" : profilePath)}">${isAdminCreate ? "Voltar ao painel" : isLogin ? "Escolher outro perfil" : "Já tenho conta"}</a>
        ${isLogin && !user && key !== "administrador" ? `<a class="support-link" href="#cadastro${profilePath}">Criar conta</a>` : ""}
      </div>
    </form>`, "narrow");
  const form = app.querySelector("#auth-form");
  if (!isLogin) {
    const role = form.elements.tipo_perfil;
    const documentFields = form.querySelectorAll("[data-document-role]");
    const publicFields = form.querySelectorAll("[data-public-profile]");
    const nameLabel = form.querySelector("#profile-name-label");
    const updateDocument = () => {
      for (const field of documentFields) {
        const active = field.dataset.documentRole === role.value;
        const input = field.querySelector("input");
        field.hidden = !active;
        input.disabled = !active;
        if (!active) input.value = "";
      }
      const adminProfile = role.value === "Admin";
      nameLabel.textContent = adminProfile ? "Nome completo" : "Nome da pessoa ou da empresa";
      for (const field of publicFields) {
        field.hidden = adminProfile;
        field.querySelector("input").disabled = adminProfile;
      }
    };
    role.addEventListener("change", updateDocument);
    updateDocument();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    runAction(event.submitter, form.querySelector(".status"), async () => {
      const data = Object.fromEntries(new FormData(form));
      if (isAdminCreate) {
        await api("usuarios", data);
        panelTab = "usuarios";
        nextNotice = "Conta criada com sucesso.";
        window.location.hash = "painel";
        return;
      }
      if (isLogin) data.tipo_perfil = loginProfile.role;
      const oldUser = user;
      ({ usuario: user } = await api(isLogin ? "login" : "cadastro", data));
      if (oldUser && oldUser.id !== user.id) {
        announceDraft = null;
        searchSettings = null;
        panelTab = "vagas";
      }
      updateAccount();
      if (!isLogin) nextNotice = "Perfil cadastrado com sucesso.";
      if (application && user.tipo_perfil === "Trabalhador") {
        window.location.hash = "buscar/" + target;
      } else if (publication && isCompany()) {
        window.location.hash = "anunciar";
      } else {
        window.location.hash = homePage;
      }
    });
  });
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

function vacancyAddress(vacancy, includeComplement = true) {
  const street = [vacancy.logradouro, vacancy.numero].filter(Boolean).join(", ");
  return [street, includeComplement ? vacancy.complemento : "", vacancy.localizacao, vacancy.cep]
    .filter(Boolean).join(includeComplement ? " · " : ", ");
}

async function announcePage(editId, isCurrent) {
  const intro = "Informe o trabalho, a diária e o local da vaga.";
  if (editId && !isAdmin()) {
    guardedPage("Anunciar vaga", intro, editId ? "administrador" : "empresa");
    return;
  }
  const vacancy = editId ? (await api("minhas-vagas")).vagas.find((job) => job.id === Number(editId)) : null;
  const companies = !editId && isAdmin()
    ? (await api("painel")).usuarios.filter(account => account.tipo_perfil === "Contratante" && account.status === "Ativo") : null;
  if (!isCurrent()) return;
  if (editId && !vacancy) throw new Error("Vaga não encontrada.");
  const title = vacancy ? "Editar vaga" : "Anunciar vaga";
  const label = vacancy ? "Salvar alterações" : user ? "Publicar vaga" : "Ver prévia";
  const draft = editId ? null : announceDraft;
  const addressRequired = !vacancy || Boolean(vacancy.logradouro);
  app.innerHTML = hero(title, intro) + content(`
    ${isCompany() ? '<a class="support-link announce-management" href="#meus-anuncios">Meus anúncios e candidaturas</a>' : ""}
    <div class="split">
      <form class="panel form-panel" id="vacancy-form" aria-labelledby="form-title">
        <h2 id="form-title">Detalhes da vaga</h2><p class="status" role="status"></p>
        <div class="fields">
          ${companies ? `<div class="field wide"><label for="job-company">Empresa responsável</label>
            <select id="job-company" name="contratante_id" required><option value="">Selecione</option>
              ${companies.map(account => `<option value="${account.id}">${escapeHtml(account.nome_completo)} · ${escapeHtml(account.email)}</option>`).join("")}
            </select>
          </div>` : ""}
          <div class="field wide"><label for="title">Título da vaga</label>
            <input id="title" name="titulo" maxlength="100" placeholder="Ex.: Garçom para evento de sábado" value="${escapeHtml(vacancy?.titulo)}" required>
          </div>
          <div class="field"><label for="category">Tipo de vaga</label>
            <select id="category" name="tipo_vaga" required><option value="">Selecione</option>${options(categories, vacancy?.tipo_vaga)}</select>
          </div>
          <div class="field"><label for="rate">Valor da diária</label>
            <div class="money"><span aria-hidden="true">R$</span><input id="rate" name="valor_dia" inputmode="decimal" placeholder="0,00" maxlength="11" value="${vacancy ? (vacancy.valor_dia / 100).toFixed(2).replace(".", ",") : ""}" required></div>
          </div>
          <div class="field"><label for="city">Cidade</label>
            <select id="city" name="cidade" required><option value="">Selecione</option>${options(Object.keys(regions), vacancy?.cidade)}</select>
          </div>
          <div class="field"><label for="neighborhood">Bairro ou região</label>
            <input id="neighborhood" name="bairro" maxlength="110" placeholder="Ex.: Pinheiros" value="${escapeHtml(vacancy?.bairro)}" required>
          </div>
        </div>
        <fieldset class="fields address-fields" aria-describedby="address-hint">
          <legend>Endereço do trabalho</legend>
          <p id="address-hint" class="demo-note wide">Este endereço será exibido no anúncio.</p>
          <div class="field"><label for="street">Rua ou avenida</label>
            <input id="street" name="logradouro" maxlength="150" placeholder="Ex.: Rua dos Pinheiros" value="${escapeHtml(vacancy?.logradouro)}" ${addressRequired ? "required" : ""}>
          </div>
          <div class="field"><label for="street-number">Número</label>
            <input id="street-number" name="numero" maxlength="15" pattern="[0-9]+(?:[ ]?[A-Za-z]|-[A-Za-z])?" placeholder="Ex.: 120" value="${escapeHtml(vacancy?.numero)}" ${addressRequired ? "required" : ""}>
          </div>
          <div class="field"><label for="complement">Complemento (opcional)</label>
            <input id="complement" name="complemento" maxlength="120" placeholder="Ex.: Entrada pela portaria B" value="${escapeHtml(vacancy?.complemento)}">
          </div>
          <div class="field"><label for="postcode">CEP (opcional)</label>
            <input id="postcode" name="cep" maxlength="9" inputmode="numeric" pattern="[0-9]{5}-?[0-9]{3}" placeholder="00000-000" value="${escapeHtml(vacancy?.cep)}">
          </div>
        </fieldset>
        <div class="actions">
          ${vacancy ? '<a class="quiet-button" href="#painel">Cancelar</a>' : '<button class="quiet-button" type="reset">Limpar</button>'}
          <button class="primary-button" type="submit">${label}</button>
        </div>
      </form>
      <aside class="panel preview-panel" aria-labelledby="preview-heading">
        <h2 id="preview-heading">Prévia do anúncio</h2><p>Veja como a vaga aparece para freelancers.</p>
        <article class="vacancy-card">
          <div class="vacancy-top"><span class="chip" id="preview-category"></span></div>
          <h3 id="preview-title"></h3><p class="location" id="preview-location"></p><p class="pay" id="preview-rate"></p>
        </article>
        ${!user ? '<p class="demo-note">Experimente o formulário como visitante.</p><a class="support-link" href="#entrar/empresa/anunciar">Entre como empresa para publicar</a>' : ""}
      </aside>
    </div>`);
  const form = app.querySelector("#vacancy-form");
  const message = form.querySelector(".status");
  const rate = form.elements.valor_dia;
  if (draft) {
    for (const [name, value] of Object.entries(draft)) form.elements[name].value = value;
  }
  const preview = () => {
    app.querySelector("#preview-category").textContent = form.elements.tipo_vaga.value || "Tipo de vaga";
    app.querySelector("#preview-title").textContent = form.elements.titulo.value.trim() || "Título da vaga";
    const data = Object.fromEntries([...new FormData(form)].map(([name, value]) => [name, value.trim()]));
    data.localizacao = [data.bairro, data.cidade].filter(Boolean).join(", ");
    app.querySelector("#preview-location").textContent = vacancyAddress(data) || "Endereço do trabalho";
    const amount = parseRate(rate.value);
    app.querySelector("#preview-rate").textContent = amount ? formatMoney(amount) + " por dia" : "R$ — por dia";
  };
  preview();
  status(message, takeNotice());
  form.addEventListener("input", () => {
    rate.setCustomValidity("");
    status(message, "");
    if (!editId) announceDraft = Object.fromEntries(new FormData(form));
    preview();
  });
  form.addEventListener("reset", () => {
    announceDraft = null;
    rate.setCustomValidity("");
    status(message, "");
    queueMicrotask(preview);
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const amount = parseRate(rate.value);
    rate.setCustomValidity(amount ? "" : "Informe um valor acima de zero. Exemplo: 150,00.");
    if (!form.reportValidity()) return;
    if (!user) {
      status(message, "Prévia atualizada. Entre como empresa para publicar a vaga.");
      return;
    }
    runAction(event.submitter, message, async () => {
      const data = Object.fromEntries(new FormData(form));
      data.valor_dia = amount;
      if (companies) data.contratante_id = Number(data.contratante_id);
      await api(vacancy ? "vagas/" + vacancy.id : "vagas", data);
      if (!editId) announceDraft = null;
      nextNotice = vacancy ? "Vaga atualizada." : "Vaga publicada. Ela já aparece em Buscar vagas.";
      panelTab = "vagas";
      window.location.hash = isCompany() ? "meus-anuncios" : "painel";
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

function devicePosition() {
  if (!navigator.geolocation) {
    throw new Error("A localização precisa de uma conexão HTTPS ou do site aberto localmente. Você também pode escolher um bairro.");
  }
  return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
    ({ coords }) => resolve([coords.latitude, coords.longitude]),
    ({ code }) => {
      const reason = {
        1: "O navegador não permitiu o acesso à localização.",
        2: "O dispositivo não encontrou sua localização.",
        3: "A busca pela localização demorou demais.",
      }[code] || "Não foi possível obter sua localização.";
      reject(new Error(reason + " Tente novamente ou escolha um bairro de referência."));
    },
    { timeout: 10000 },
  ));
}

async function searchPage(jobId, isCurrent) {
  const { vagas } = await api("vagas");
  if (!isCurrent()) return;
  const points = Object.entries(regions).flatMap(([city, places]) =>
    Object.entries(places).map(([bairro, point]) => [`${bairro}, ${city}`, point]));
  const coordinates = new Map(points);
  app.innerHTML = hero("Buscar vagas", "Trabalhos freelancer em São Paulo capital e Guarulhos.") + content(`
    <div class="panel inset-panel search-bar" role="group" aria-label="Filtros de vagas">
      <div class="field"><label for="query">Vaga ou palavra-chave</label><input id="query" type="search" placeholder="Ex.: Auxiliar de estoque"></div>
      <div class="field"><label for="type-filter">Categoria</label><select id="type-filter"><option value="">Todas</option>${options(categories)}</select></div>
      <div class="field"><label for="city-filter">Cidade</label><select id="city-filter"><option value="">Todas</option>${options(Object.keys(regions))}</select></div>
      <div class="field"><label for="neighborhood-filter">Bairro ou região</label><input id="neighborhood-filter" type="search" placeholder="Ex.: Pinheiros"></div>
      <div class="field"><label for="min-rate">Diária mínima (R$)</label><input id="min-rate" type="number" min="0" step="0.01" placeholder="0,00"></div>
      <details class="search-distance"><summary>Filtrar por distância aproximada</summary>
        <div class="toolbar location-actions">
          <button type="button" class="quiet-button" id="use-location">Usar minha localização</button>
          <button type="button" class="quiet-button" id="clear-location" hidden>Remover localização</button>
        </div>
        <p class="status" id="location-status" role="status"></p>
        <div class="region-filter">
          <div class="field"><label for="origin">Seu bairro de referência</label><select id="origin">
            <option value="">Sem referência</option>${options(points.map(([label]) => label))}</select></div>
          <div class="field"><label for="radius">Distância máxima</label><select id="radius" disabled>
            <option value="">Sem limite</option><option value="3">3 km</option><option value="5">5 km</option><option value="10">10 km</option><option value="20">20 km</option></select></div>
        </div>
        <p class="demo-note">As distâncias são estimadas em linha reta até o bairro da vaga. Com um limite selecionado, aparecem as vagas com distância calculável. Sua localização fica no navegador.</p>
      </details>
    </div>
    <section class="search-layout" aria-labelledby="result-count">
      <h2 id="result-count" class="count" role="status"></h2>
      <p class="status" id="search-message" role="status"></p>
      <div class="result-list" id="results"></div>
    </section>`);
  const query = app.querySelector("#query");
  const type = app.querySelector("#type-filter");
  const city = app.querySelector("#city-filter");
  const neighborhood = app.querySelector("#neighborhood-filter");
  const minimum = app.querySelector("#min-rate");
  const origin = app.querySelector("#origin");
  const radius = app.querySelector("#radius");
  const useLocation = app.querySelector("#use-location");
  const clearLocation = app.querySelector("#clear-location");
  const locationStatus = app.querySelector("#location-status");
  const results = app.querySelector("#results");
  const message = app.querySelector("#search-message");
  const distanceFilter = app.querySelector(".search-distance");
  const filterFields = [query, type, city, neighborhood, minimum, origin, radius];
  const resultCount = app.querySelector("#result-count");
  const applicationsInProgress = new Set();
  let deviceCoordinates = searchSettings?.deviceCoordinates ?? null;
  let locationRequest = 0;
  status(message, takeNotice());
  if (searchSettings) {
    filterFields.forEach((field, index) => { field.value = searchSettings.values[index]; });
    distanceFilter.open = searchSettings.distanceOpen;
  }

  function rememberSearch() {
    searchSettings = {
      values: filterFields.map((field) => field.value),
      distanceOpen: distanceFilter.open,
      deviceCoordinates,
    };
  }

  function showActiveLocation() {
    if (deviceCoordinates) status(locationStatus, "Localização ativa. As vagas mais próximas aparecem primeiro.");
  }

  function drawResults() {
    const reference = deviceCoordinates ?? coordinates.get(origin.value);
    clearLocation.hidden = !deviceCoordinates;
    radius.disabled = !reference;
    if (!reference) radius.value = "";
    rememberSearch();
    const term = normalize(query.value.trim());
    const area = normalize(neighborhood.value.trim());
    const filtered = vagas.map((vacancy) => ({ vacancy, km: distance(reference, vacancy) }))
      .filter(({ vacancy, km }) => normalize([vacancy.titulo, vacancy.tipo_vaga, vacancyAddress(vacancy)].join(" ")).includes(term)
        && (!type.value || vacancy.tipo_vaga === type.value)
        && (!city.value || vacancy.cidade === city.value)
        && normalize(vacancy.bairro).includes(area)
        && vacancy.valor_dia >= Number(minimum.value) * 100
        && (radius.disabled || !radius.value || (km !== null && km <= Number(radius.value))));
    if (reference) filtered.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    resultCount.textContent = `${filtered.length} ${filtered.length === 1 ? "vaga encontrada" : "vagas encontradas"}`;
    results.innerHTML = filtered.map(({ vacancy, km }) => {
      const applying = applicationsInProgress.has(vacancy.id);
      const mapUrl = vacancy.logradouro && vacancy.numero
        ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(vacancyAddress(vacancy, false) + ", Brasil")
        : "";
      return `<article class="vacancy-card result" id="vaga-${vacancy.id}" tabindex="-1" aria-labelledby="titulo-vaga-${vacancy.id}">
      <div><p class="chip">${escapeHtml(vacancy.tipo_vaga)}</p><h3 id="titulo-vaga-${vacancy.id}">${escapeHtml(vacancy.titulo)}</h3>
      <p class="location">${escapeHtml(vacancyAddress(vacancy))}
      ${km === null ? "" : `<span class="distance">· ${km.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} km</span>`}</p>
      <p class="location">${escapeHtml(vacancy.contratante)}</p>
      ${vacancy.status_pagamento && vacancy.status_pagamento !== "Sem pagamento" ? `<p class="location">Pagamento simulado: ${paymentLabels[vacancy.status_pagamento]}</p>` : ""}
      ${mapUrl ? `<a class="table-link map-link" href="${escapeHtml(mapUrl)}" target="_blank" rel="noopener noreferrer">Ver no mapa</a>` : ""}</div>
      <div class="result-action"><p class="pay">${formatMoney(vacancy.valor_dia)} <small>por dia</small></p>
      ${!user ? `<a class="quiet-button" href="#entrar/freelancer/${vacancy.id}">Entrar para se candidatar</a>` :
        user.tipo_perfil === "Trabalhador" ? `<button class="primary-button" data-apply="${vacancy.id}" ${vacancy.ja_candidatado || applying ? "disabled" : ""}>${vacancy.ja_candidatado ? "Candidatura enviada" : applying ? "Enviando…" : "Candidatar-se"}</button>` : ""}
      </div></article>`;
    }).join("") || '<p class="empty-box">Nenhuma vaga com esses filtros.</p>';
  }
  distanceFilter.addEventListener("toggle", () => { if (isCurrent()) rememberSearch(); });
  for (const field of [query, type, city, neighborhood, minimum, radius]) field.addEventListener("input", drawResults);
  origin.addEventListener("input", () => {
    locationRequest += 1;
    deviceCoordinates = null;
    useLocation.disabled = false;
    status(locationStatus, "");
    drawResults();
  });
  useLocation.addEventListener("click", async () => {
    const request = ++locationRequest;
    const isPending = () => isCurrent() && request === locationRequest;
    useLocation.disabled = true;
    status(locationStatus, "Buscando sua localização…");
    try {
      const position = await devicePosition();
      if (!isPending()) return;
      deviceCoordinates = position;
      origin.value = "";
      showActiveLocation();
      drawResults();
    } catch (error) {
      if (isPending()) status(locationStatus, error.message, true);
    } finally {
      if (isPending()) useLocation.disabled = false;
    }
  });
  clearLocation.addEventListener("click", () => {
    locationRequest += 1;
    deviceCoordinates = null;
    useLocation.disabled = false;
    status(locationStatus, "Localização removida.");
    drawResults();
    useLocation.focus();
  });
  results.addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-apply]");
    if (!button) return;
    const job = vagas.find(({ id }) => id === Number(button.dataset.apply));
    if (applicationsInProgress.has(job.id)) return;
    applicationsInProgress.add(job.id);
    button.disabled = true;
    button.textContent = "Enviando…";
    try {
      await api(`vagas/${job.id}/candidatura`, {});
      job.ja_candidatado = true;
      status(message, "Candidatura registrada.");
    } catch (error) {
      status(message, error.message, true);
    } finally {
      applicationsInProgress.delete(job.id);
      if (isCurrent()) drawResults();
    }
  });
  showActiveLocation();
  drawResults();
  if (!/^[1-9]\d{0,14}$/.test(jobId)) return;
  if (!vagas.some(({ id }) => id === Number(jobId))) {
    status(message, "Esta vaga não está mais disponível.", true);
    return;
  }
  const jobSelector = "#vaga-" + jobId;
  if (!results.querySelector(jobSelector)) {
    for (const field of filterFields) field.value = "";
    deviceCoordinates = null;
    status(locationStatus, "");
    status(message, "Os filtros foram limpos para mostrar a vaga selecionada.");
    drawResults();
  }
  return results.querySelector(jobSelector);
}

function badge(value, isActive) {
  return `<span class="${isActive ? "status-active" : "status-inactive"}">${escapeHtml(value)}</span>`;
}

function table(headings, body) {
  return `<div class="table-scroll"><table><thead><tr>${headings.map((heading) => `<th scope="col">${heading}</th>`).join("")}</tr></thead>
    <tbody>${body || `<tr><td colspan="${headings.length}">Nenhum registro ainda.</td></tr>`}</tbody></table></div>`;
}

async function myApplicationsPage(_id, isCurrent) {
  const { candidaturas } = await api("minhas-candidaturas");
  if (!isCurrent()) return;
  const history = candidaturas.map((application) => {
    const title = escapeHtml(application.titulo);
    const date = dateFormat.format(new Date(application.data_candidatura.replace(" ", "T") + "Z"));
    const vacancy = application.vaga_disponivel
      ? `<a class="table-link" href="#buscar/${application.vaga_id}">${title}</a>`
      : title;
    return `<tr><td><strong>${vacancy}</strong><br>${escapeHtml(vacancyAddress(application))}</td>
      <td>${escapeHtml(application.contratante)}</td>
      <td>${date}</td><td>${formatMoney(application.valor_dia)}</td>
      <td>${badge(application.vaga_disponivel ? "Disponível" : "Indisponível", application.vaga_disponivel)}</td>
      <td>${badge(paymentLabels[application.status_pagamento] ?? "—", application.status_pagamento === "Liberado")}</td></tr>`;
  }).join("");
  app.innerHTML = hero("Minhas candidaturas", "Consulte o histórico das vagas às quais você se candidatou.") + content(
    history ? table(["Vaga", "Empresa", "Envio", "Diária", "Disponibilidade da vaga", "Pagamento simulado"], history)
      : '<section class="panel inset-panel"><p>Você ainda não enviou candidaturas.</p><div class="toolbar"><a class="primary-button" href="#buscar">Buscar vagas</a></div></section>',
  );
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

async function panelPage(section, isCurrent, admin) {
  if (admin && section === "novo-usuario") {
    authPage("admin-create");
    return;
  }
  const route = admin ? "painel" : "meus-anuncios";
  const { vagas, usuarios = [], candidatos } = await api(admin ? "painel" : "minhas-vagas");
  if (!isCurrent()) return;
  if (section) {
    const vacancy = vagas.find((job) => job.id === Number(section));
    if (!vacancy) throw new Error("Vaga não encontrada.");
    const applicants = candidatos.filter(({ vaga_id }) => vaga_id === vacancy.id);
    app.innerHTML = hero("Candidaturas", escapeHtml(vacancy.titulo)) + content(`
      <a class="support-link" href="#${route}">← Voltar às vagas</a>
      <div class="table-panel">
        ${admin ? '<p class="demo-note">A retenção e a liberação no painel são simulações.</p>' : ""}
        <p class="status" role="status"></p>
        ${table(["Nome", "Área de atuação", "E-mail", "Telefone", "Região", "Pagamento simulado", ...(admin ? ["Ações"] : [])], applicants.map((person) => `<tr>
          <td>${escapeHtml(person.nome_completo)}</td><td>${escapeHtml(person.funcao_principal || "—")}</td>
          <td>${escapeHtml(person.email)}</td><td>${escapeHtml(person.telefone)}</td>
          <td>${escapeHtml(person.endereco)}</td>
          <td>${badge(paymentLabels[person.status_pagamento] ?? "—", person.status_pagamento === "Liberado")}</td>
          ${admin ? `<td>${person.status_pagamento === "Sem pagamento" ? `<button class="quiet-button" data-payment-id="${person.id}" data-payment-status="Retido">Simular retenção</button>`
            : person.status_pagamento === "Retido" ? `<button class="quiet-button" data-payment-id="${person.id}" data-payment-status="Liberado">Liberar pagamento</button>` : "—"}</td>` : ""}
          </tr>`).join(""))}
      </div>`);
    const message = app.querySelector(".status");
    status(message, takeNotice());
    app.querySelectorAll("[data-payment-id]").forEach((button) => button.addEventListener("click", () => {
      runAction(button, message, async () => {
        const { status_pagamento } = await api(`candidaturas/${button.dataset.paymentId}/pagamento`,
          { status_pagamento: button.dataset.paymentStatus });
        if (!isCurrent()) return;
        nextNotice = status_pagamento === "Liberado" ? "Pagamento simulado liberado." : "Retenção simulada registrada.";
        await render();
      });
    }));
    return;
  }
  const showUsers = admin && panelTab === "usuarios";
  const userTable = () => table(["Nome", "E-mail", "Perfil", "Status", "Ações"], usuarios.map((account) => `<tr>
    <td>${escapeHtml(account.nome_completo)}</td><td>${escapeHtml(account.email)}</td>
    <td>${escapeHtml(Object.values(profiles).find(item => item.role === account.tipo_perfil)?.label)}</td>
    <td>${badge(account.status, account.status === "Ativo")}</td><td>
    ${account.tipo_perfil === "Admin" ? "—" : `<button class="quiet-button" data-user-status="${account.id}" data-status="${account.status === "Ativo" ? "Inativo" : "Ativo"}">${account.status === "Ativo" ? "Desativar" : "Reativar"}</button>`}
    </td></tr>`).join(""));
  const vacancyTable = () => table(["Vaga", ...(admin ? ["Empresa"] : []), "Diária", "Status", "Candidaturas", ...(admin ? ["Ações"] : [])], vagas.map((job) => `<tr>
    <td><strong>${admin && job.status_vaga === "Ativa" ? `<a class="table-link" href="#buscar/${job.id}">${escapeHtml(job.titulo)}</a>` : escapeHtml(job.titulo)}</strong><br>${escapeHtml(vacancyAddress(job))}</td>
    ${admin ? `<td>${escapeHtml(job.contratante)}</td>` : ""}
    <td>${formatMoney(job.valor_dia)}</td>
    <td>${admin ? `<form class="job-status-form" data-job-status="${job.id}">
      <select name="status_vaga" aria-label="Status de ${escapeHtml(job.titulo)}">
        ${options(["Ativa", "Arquivada"], job.status_vaga)}
      </select>
      <button class="quiet-button" type="submit" disabled>Salvar status</button>
    </form>` : badge(job.status_vaga, job.status_vaga === "Ativa")}</td>
    <td><a class="table-link" href="#${route}/${job.id}" aria-label="Ver candidaturas de ${escapeHtml(job.titulo)}">${job.candidaturas} · Ver</a></td>
    ${admin ? `<td><a class="quiet-button" href="#anunciar/${job.id}">Editar</a></td>` : ""}</tr>`).join(""));
  app.innerHTML = hero(admin ? "Painel administrativo" : "Meus anúncios", admin
    ? "Gerencie vagas e contas."
    : "Veja o status das suas vagas e os dados de quem se candidatou.") + content(`
    ${admin ? `<div class="table-tabs">
      <button class="quiet-button" data-tab="vagas" aria-pressed="${!showUsers}">Vagas</button>
      <button class="quiet-button" data-tab="usuarios" aria-pressed="${showUsers}">Contas</button>
    </div>` : ""}
    <section class="table-panel">
      <h2 class="section-title">${showUsers ? "Contas cadastradas" : admin ? "Vagas publicadas" : "Suas vagas"}</h2>
      <div class="toolbar">
        ${!admin ? '<a class="primary-button" href="#anunciar">Anunciar nova vaga</a>' : ""}
        ${showUsers ? '<a class="primary-button" href="#painel/novo-usuario">Criar conta</a>' : ""}
        ${admin ? '<button class="quiet-button" data-export>Exportar CSV</button>' : ""}
      </div>
      <p class="status" role="status"></p>
      ${showUsers ? userTable() : vacancyTable()}
    </section>`);
  const message = app.querySelector(".status");
  status(message, takeNotice());
  app.querySelectorAll("button[data-tab]").forEach((button) => button.addEventListener("click", () => {
    const tab = button.dataset.tab;
    if (panelTab === tab) return;
    panelTab = tab;
    render().then(() => app.querySelector(`[data-tab="${tab}"]`)?.focus());
  }));
  app.querySelector("[data-export]")?.addEventListener("click", () => {
    if (showUsers) {
      exportCSV(["Nome", "E-mail", "Perfil", "Status"], usuarios, ["nome_completo", "email", "tipo_perfil", "status"], "usuarios.csv");
    } else {
      const entries = vagas.map((job) => ({ ...job, diaria: formatMoney(job.valor_dia) }));
      exportCSV(["Vaga", "Empresa", "Local", "Diária", "Candidaturas", "Status"], entries,
        ["titulo", "contratante", "localizacao", "diaria", "candidaturas", "status_vaga"], "vagas.csv");
    }
  });
  app.querySelectorAll(".job-status-form").forEach((form) => {
    const select = form.elements.status_vaga;
    const button = form.querySelector("button");
    const original = select.value;
    const jobId = form.dataset.jobStatus;
    select.addEventListener("change", () => {
      button.disabled = select.value === original;
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (button.disabled || select.value === original) return;
      select.disabled = true;
      await runAction(button, message, async () => {
        await api(`vagas/${jobId}/status`, { status_vaga: select.value });
        if (!isCurrent()) return;
        nextNotice = "Status da vaga atualizado.";
        await render();
        app.querySelector(`[data-job-status="${jobId}"] select`)?.focus();
      });
      select.disabled = false;
    });
  });
  app.querySelectorAll("button[data-user-status]").forEach((button) => button.addEventListener("click", () => {
    runAction(button, message, async () => {
      await api(`usuarios/${button.dataset.userStatus}/status`, { status: button.dataset.status });
      nextNotice = "Status atualizado.";
      await render();
    });
  }));
}

const routes = {
  "como-funciona": ["Como funciona", howPage],
  faq: ["Perguntas frequentes", faqPage],
  buscar: ["Buscar vagas", searchPage],
  "minhas-candidaturas": ["Minhas candidaturas", myApplicationsPage],
  anunciar: ["Anunciar", announcePage],
  painel: ["Painel administrativo", (section, current) => panelPage(section, current, true)],
  "meus-anuncios": ["Meus anúncios", (section, current) => panelPage(section, current, false)],
  cadastro: ["Cadastro", (key, _current, target) => {
    if (isAdmin()) authPage("admin-create");
    else authPage("signup", key, target);
  }],
  entrar: ["Entrar", loginPage],
};

async function render() {
  const version = ++renderVersion;
  const isCurrent = () => renderVersion === version;
  const [page, id, target] = (window.location.hash.slice(1) || "inicio").split("/");
  const key = Object.hasOwn(routes, page) ? page : homePage;
  const [title, draw] = routes[key];
  document.title = title + " | Trampo Já";
  navLinks.forEach((link) => {
    const active = link.hash === "#" + key;
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
  try {
    if (!pageAllowed(key)) {
      if (!user && (key === "meus-anuncios" || key === "painel")) {
        guardedPage(title, "Entre com uma conta autorizada para acessar esta área.", key === "painel" ? "administrador" : "empresa");
      } else {
        app.innerHTML = hero(title, "Esta área está reservada a outro tipo de perfil.")
          + content('<a class="primary-button" href="#inicio">Voltar ao início</a>');
      }
      return;
    }
    return await draw(id, isCurrent, target);
  } catch (error) {
    if (!isCurrent()) return;
    app.innerHTML = hero("Não foi possível abrir esta página", escapeHtml(error.message))
      + content('<a class="primary-button" href="#inicio">Voltar ao início</a>');
  }
}

accountButton.addEventListener("click", () => {
  if (!user) {
    window.location.hash = "entrar";
    return;
  }
  updateAccount();
  accountDialog.showModal();
});
document.querySelector("#switch-account").addEventListener("click", () => accountDialog.close());
document.querySelector("#logout").addEventListener("click", (event) => {
  runAction(event.currentTarget, document.querySelector("#account-status"), async () => {
    ({ usuario: user } = await api("sair", {}));
    nextNotice = "";
    panelTab = "vagas";
    searchSettings = null;
    announceDraft = null;
    updateAccount();
    accountDialog.close();
    if (window.location.hash === "#" + homePage) await render();
    else window.location.hash = homePage;
  });
});

async function start() {
  try {
    ({ usuario: user, tipos: categories, regioes: regions } = await api("sessao"));
    updateAccount();
    window.addEventListener("hashchange", async () => {
      const route = window.location.hash;
      const destination = await render();
      if (window.location.hash !== route) return;
      if (destination) {
        destination.focus({ preventScroll: true });
        destination.scrollIntoView({ block: "center" });
      } else {
        window.scrollTo(0, 0);
        app.focus({ preventScroll: true });
      }
    });
    const destination = await render();
    destination?.focus();
  } catch (error) {
    app.innerHTML = hero("Trampo Já", escapeHtml(error.message));
  }
}

start();
