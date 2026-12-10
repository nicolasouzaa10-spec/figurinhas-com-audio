const $ = (id) => document.getElementById(id);

let modoConta = "login";
let usuarioAtual = null;

let tokenVideo = null;
let posicaoVideo = { x: 50, y: 50 };
let modoMover = false;
let arrastando = false;
let ponteiroId = null;
let inicioArrasto = null;
let zoomPercent = 0;
let analisandoFoco = false;

let duracaoOriginal = 0;
let inicioTrecho = 0;
let duracaoTrecho = 1;
let somPreviaAtivado = true;

window.obterSomPreviaAtivado = () => somPreviaAtivado;

let notificacoesCarregadas = [];
let fotoBase64Temp = null;
let modoManutencaoAtivo = false;

// ---------- TERMOS ----------

function adicionarLinkTermosUso() {
  if ($("linkTermosUso")) return;
  const s = document.createElement("style");
  s.id = "estiloLinkTermosUso";
  s.textContent = `#rodapeTermosUso{width:100%;padding:24px 12px;margin-top:30px;text-align:center;border-top:1px solid rgba(255,255,255,.10);}#linkTermosUso{display:inline-block;color:#25d366;font-size:14px;text-decoration:none;cursor:pointer;}#linkTermosUso:hover{text-decoration:underline;}`;
  document.head.appendChild(s);

  const r = document.createElement("footer");
  r.id = "rodapeTermosUso";
  const l = document.createElement("a");
  l.id = "linkTermosUso";
  l.href = "/termos-de-uso";
  l.textContent = "Termos de uso";
  r.appendChild(l);
  document.body.appendChild(r);
}

// ---------- MODO MANUTENÇÃO ----------

async function verificarManutencao() {
  try {
    const r = await api("/api/manutencao");
    modoManutencaoAtivo = r.ativo;

    const tela = $("telaManutencao");
    if (!tela) return;

    if (modoManutencaoAtivo && usuarioAtual?.tipo !== "moderador") {
      tela.hidden = false;
      document.body.style.overflow = "hidden";
      if ($("tempoManutencao")) {
        $("tempoManutencao").textContent = "Verificando a cada 30 segundos...";
      }
    } else {
      tela.hidden = true;
      document.body.style.overflow = "";
    }
  } catch (e) {
    console.error("Erro ao verificar manutenção:", e);
  }
}

async function carregarStatusManutencaoModerador() {
  if (usuarioAtual?.tipo !== "moderador") return;
  try {
    const r = await api("/api/moderador/manutencao");
    const status = $("statusManutencao");
    const botao = $("btnAlternarManutencao");
    if (!status || !botao) return;

    if (r.ativo) {
      status.textContent = "🔧 Ativado";
      status.style.color = "#ff9da8";
      botao.textContent = "🛑 Desativar";
    } else {
      status.textContent = "✅ Desativado";
      status.style.color = "#65d69a";
      botao.textContent = "🚀 Ativar";
    }
  } catch (e) {
    console.error(e);
  }
}

$("btnAlternarManutencao")?.addEventListener("click", async () => {
  const botao = $("btnAlternarManutencao");
  if (botao) {
    botao.disabled = true;
    botao.textContent = "Alterando...";
  }

  try {
    const r = await api("/api/moderador/manutencao");
    const novoEstado = !r.ativo;

    if (novoEstado) {
      const confirmar = confirm("⚠️ Tem certeza que deseja ativar o modo manutenção?\n\nO site inteiro ficará bloqueado para todos os usuários.");
      if (!confirmar) {
        if (botao) { botao.disabled = false; botao.textContent = "🚀 Ativar"; }
        return;
      }
    }

    await api("/api/moderador/manutencao", {
      method: "POST",
      body: { ativo: novoEstado }
    });

    await carregarStatusManutencaoModerador();
    await verificarManutencao();

  } catch (e) {
    alert(e.message);
  } finally {
    if (botao) botao.disabled = false;
  }
});

$("btnVerificarManutencao")?.addEventListener("click", async () => {
  const botao = $("btnVerificarManutencao");
  if (botao) {
    botao.disabled = true;
    botao.textContent = "Verificando...";
  }
  await verificarManutencao();
  if (botao) {
    botao.disabled = false;
    botao.textContent = "🔄 Verificar novamente";
  }
  if (!modoManutencaoAtivo) {
    location.reload();
  }
});

// Botão "Sou moderador" na tela de manutenção (saída de emergência)
$("btnSouModerador")?.addEventListener("click", async () => {
  const senha = prompt("Digite a senha do moderador:");
  if (!senha) return;

  try {
    await api("/api/moderador/login", {
      method: "POST",
      body: { password: senha }
    });

    const d = await api("/api/eu");
    if (d.usuario?.tipo === "moderador") {
      usuarioAtual = d.usuario;
      await verificarManutencao();
      location.reload();
    } else {
      alert("Senha incorreta.");
    }
  } catch (e) {
    alert("Senha incorreta.");
  }
});

// ---------- PERFIL ----------

function formatarNomeUsuario(u) {
  const n = String(u || "").replace(/^@/, "").trim();
  return n ? "@" + n.charAt(0).toUpperCase() + n.slice(1) : "@usuario";
}

function formatarDataConta(d) {
  if (!d) return "Indisponível";
  const dd = new Date(d);
  return Number.isNaN(dd.getTime()) ? "Indisponível" : dd.toLocaleDateString("pt-BR");
}

function adicionarEstiloPerfilPublico() {
  if ($("estiloPerfilPublico")) return;
  const s = document.createElement("style");
  s.id = "estiloPerfilPublico";
  s.textContent = `.resumo-perfil{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin:16px 0 24px}.resumo-perfil-item{padding:16px 12px;border:1px solid rgba(255,255,255,.12);border-radius:12px;background:rgba(255,255,255,.04);text-align:center;min-width:0}.resumo-perfil-valor{display:block;font-size:22px;font-weight:700;margin-bottom:5px;overflow-wrap:anywhere}.resumo-perfil-label{display:block;font-size:13px;color:#aeb7c4}#areaPerfilPublico{width:100%;margin:20px 0}#areaPerfilPublico .perfil-publico-topo{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:18px}#areaPerfilPublico .perfil-publico-voltar{padding:10px 16px;border:0;border-radius:9px;cursor:pointer}#areaPerfilPublico .perfil-publico-lista{display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:16px}#areaPerfilPublico .perfil-publico-vazio{color:#aeb7c4;text-align:center;padding:20px 0}@media(max-width:480px){.resumo-perfil{gap:8px}.resumo-perfil-item{padding:13px 8px}.resumo-perfil-valor{font-size:19px}#areaPerfilPublico .perfil-publico-lista{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}}`;
  document.head.appendChild(s);
}

function criarResumoPerfil(p, q) {
  const r = document.createElement("div");
  r.className = "resumo-perfil";
  const i1 = document.createElement("div");
  i1.className = "resumo-perfil-item";
  const v1 = document.createElement("strong");
  v1.className = "resumo-perfil-valor"; v1.textContent = String(q);
  const l1 = document.createElement("span");
  l1.className = "resumo-perfil-label"; l1.textContent = "Figurinhas aprovadas";
  i1.append(v1, l1);
  const i2 = document.createElement("div");
  i2.className = "resumo-perfil-item";
  const v2 = document.createElement("strong");
  v2.className = "resumo-perfil-valor"; v2.textContent = formatarDataConta(p.created_at);
  const l2 = document.createElement("span");
  l2.className = "resumo-perfil-label"; l2.textContent = "Conta criada em";
  i2.append(v2, l2);
  r.append(i1, i2);
  return r;
}

function criarResumoPerfilPublico(p) {
  const r = document.createElement("div");
  r.className = "resumo-perfil";
  const i = document.createElement("div");
  i.className = "resumo-perfil-item";
  const v = document.createElement("strong");
  v.className = "resumo-perfil-valor"; v.textContent = formatarDataConta(p.created_at);
  const l = document.createElement("span");
  l.className = "resumo-perfil-label"; l.textContent = "Conta criada em";
  i.append(v, l);
  r.appendChild(i);
  return r;
}

function criarAreaPerfilPublico() {
  if ($("areaPerfilPublico")) return $("areaPerfilPublico");
  const a = document.createElement("section");
  a.id = "areaPerfilPublico"; a.hidden = true;
  const m = $("figurinhas") || document.querySelector("main");
  if (m) m.prepend(a); else document.body.prepend(a);
  return a;
}

async function abrirPerfilPublico(username) {
  const area = criarAreaPerfilPublico();
  if (!area) return;
  fecharPainel("areaConta"); fecharPainel("perfil"); fecharPainel("criar"); fecharPainel("moderacao"); fecharPainel("editarPerfil");
  area.hidden = false; area.replaceChildren();

  const topo = document.createElement("div"); topo.className = "perfil-publico-topo";
  const titulo = document.createElement("h2"); titulo.textContent = formatarNomeUsuario(username);
  const voltar = document.createElement("button"); voltar.type = "button"; voltar.className = "perfil-publico-voltar"; voltar.textContent = "Voltar";
  voltar.addEventListener("click", () => {
    area.hidden = true; area.replaceChildren();
    const u = new URL(window.location.href); u.searchParams.delete("perfil"); window.history.pushState({}, "", u);
    carregarFigurinhas();
    if (usuarioAtual?.tipo === "usuario") abrirPainel("perfil");
  });
  topo.append(titulo, voltar);
  area.appendChild(topo);

  const c = criarTexto("Carregando perfil...");
  area.appendChild(c);

  try {
    const r = await api(`/api/perfil/${encodeURIComponent(username.replace(/^@/, "").trim())}`);
    const p = r.perfil;
    if (!p) throw new Error("Perfil não encontrado.");
    titulo.textContent = formatarNomeUsuario(p.username);
    c.remove();
    area.appendChild(criarResumoPerfilPublico(p));
    const t = document.createElement("h3"); t.textContent = "Privacidade";
    area.appendChild(t);
    area.appendChild(criarTexto("As figurinhas são privadas.", "perfil-publico-vazio"));
    const url = new URL(window.location.href); url.searchParams.set("perfil", username); window.history.pushState({}, "", url);
    area.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) {
    c.textContent = e.message || "Erro.";
  }
}

async function carregarResumoMeuPerfil() {
  if (!usuarioAtual || usuarioAtual.tipo !== "usuario") return;
  const n = $("nomePerfil"); if (!n) return;
  const r = $("resumoMeuPerfil"); if (r) r.remove();
  try {
    const u = String(usuarioAtual.username || "").replace(/^@/, "").trim();
    const [rp, rf] = await Promise.all([api(`/api/perfil/${encodeURIComponent(u)}`), api("/api/minhas-figurinhas")]);
    if (!rp.perfil) return;
    const f = Array.isArray(rf) ? rf : rf.figurinhas || [];
    const a = f.filter(i => i.status === "approved");
    const r2 = criarResumoPerfil(rp.perfil, a.length);
    r2.id = "resumoMeuPerfil";
    n.insertAdjacentElement("afterend", r2);
  } catch {}
}

// ---------- ESTILO DO BOTÃO DE SOM ----------

function adicionarEstiloBotaoSom() {
  if ($("estiloBotaoSom")) return;
  const s = document.createElement("style");
  s.id = "estiloBotaoSom";
  s.textContent = `.figurinha-midia{position:relative;width:100%;aspect-ratio:1/1;overflow:hidden;border-radius:14px;background:#080b12}.figurinha-midia video{width:100%;height:100%;display:block;object-fit:cover;background:#080b12}.botao-som-figurinha{position:absolute;right:12px;bottom:12px;z-index:5;width:66px;height:66px;padding:0;border:1px solid rgba(255,255,255,.12);border-radius:50%;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);transition:transform .18s ease,background .18s ease}.botao-som-figurinha:active{transform:scale(.91)}.botao-som-figurinha svg{width:65%;height:65%;display:block}.botao-som-figurinha.tocando{background:rgba(0,0,0,.88);box-shadow:0 0 15px rgba(80,228,220,.25)}.duracao-figurinha{display:block;width:100%;margin-top:8px;margin-bottom:4px;text-align:right;color:#aeb7c4;font-size:17px;font-weight:400;line-height:1.3;font-variant-numeric:tabular-nums}.figurinha-midia video::-webkit-media-controls{display:none !important}@media(max-width:480px){.botao-som-figurinha{width:60px;height:60px;right:10px;bottom:10px}.duracao-figurinha{font-size:16px}}`;
  document.head.appendChild(s);
}

// ---------- FORMATAÇÃO ----------

function formatarDuracaoVideo(s) {
  return (!Number.isFinite(s) || s < 0) ? "" : `${s.toFixed(1).replace(".", ",")} s`;
}
function formatarTempoTrecho(s) {
  const v = Math.max(0, Number(s) || 0);
  const m = Math.floor(v / 60);
  const r = v - m * 60;
  return `${m}:${r.toFixed(2).padStart(5, "0")}`;
}

function criarIndicadorDuracao(video) {
  const i = document.createElement("span");
  i.className = "duracao-figurinha"; i.textContent = "Carregando...";
  const a = () => {
    if (Number.isFinite(video.duration) && video.duration > 0) i.textContent = formatarDuracaoVideo(video.duration);
    else i.textContent = "";
  };
  video.addEventListener("loadedmetadata", a);
  video.addEventListener("durationchange", a);
  if (video.readyState >= 1) a();
  return i;
}

// ---------- TRECHO ----------

function obterDuracaoMaximaTrecho() {
  if (!duracaoOriginal || duracaoOriginal <= 0) return 1;
  return Math.max(1, Math.min(25, duracaoOriginal));
}

function atualizarControlesTrecho() {
  const ini = $("inicioTrecho"), dur = $("duracaoTrecho"), tI = $("textoInicioTrecho"), tD = $("textoDuracaoTrecho");
  const mx = obterDuracaoMaximaTrecho();
  if (ini) { ini.min = "0"; ini.max = String(Math.max(0, duracaoOriginal - 1)); ini.step = "0.1"; ini.value = String(inicioTrecho); }
  if (dur) { dur.min = "1"; dur.max = String(mx); dur.step = "0.1"; dur.value = String(duracaoTrecho); dur.disabled = !duracaoOriginal || duracaoOriginal < 1; }
  if (tI) tI.textContent = `Início de ${formatarTempoTrecho(inicioTrecho)} de ${formatarDuracaoVideo(duracaoOriginal)}`;
  if (tD) tD.textContent = `Duração de ${formatarDuracaoVideo(duracaoTrecho)} (máx: ${formatarDuracaoVideo(mx)})`;
}

function alterarInicioTrecho(v) {
  const n = Number(v); if (!Number.isFinite(n)) return;
  inicioTrecho = Math.max(0, Math.min(Math.max(0, duracaoOriginal - 1), n));
  atualizarControlesTrecho();
  const vd = $("videoPrevia");
  if (vd && Number.isFinite(vd.duration)) { vd.pause(); vd.currentTime = inicioTrecho; atualizarBotaoReproducaoPrevia(); }
}

function alterarDuracaoTrecho(v) {
  const n = Number(v); const mx = obterDuracaoMaximaTrecho();
  if (!Number.isFinite(n) || !duracaoOriginal) return;
  duracaoTrecho = Math.max(1, Math.min(mx, n));
  if (inicioTrecho + duracaoTrecho > duracaoOriginal) inicioTrecho = Math.max(0, duracaoOriginal - duracaoTrecho);
  atualizarControlesTrecho();
  const vd = $("videoPrevia");
  if (vd && !vd.paused) { vd.pause(); atualizarBotaoReproducaoPrevia(); }
}

function atualizarBotaoReproducaoPrevia() {
  const vd = $("videoPrevia"), b = $("btnPausarPrevia");
  if (!vd || !b) return;
  b.textContent = vd.paused ? "Tocar" : "Pausar";
}

function atualizarBotaoSomPrevia() {
  const b = $("btnSomPrevia"), vd = $("videoPrevia");
  if (b) b.textContent = somPreviaAtivado ? "Tirar som" : "Ouvir Som";
  if (vd) { vd.muted = !somPreviaAtivado; vd.volume = 1; }
}

function alternarSomPrevia() {
  somPreviaAtivado = !somPreviaAtivado;
  atualizarBotaoSomPrevia();
}

async function alternarReproducaoPrevia() {
  const vd = $("videoPrevia");
  if (!vd || !tokenVideo) return;
  if (vd.paused) {
    const lim = inicioTrecho + duracaoTrecho;
    if (vd.currentTime < inicioTrecho || vd.currentTime >= lim - 0.05) vd.currentTime = inicioTrecho;
    vd.muted = !somPreviaAtivado; vd.volume = 1;
    try { await vd.play(); } catch { mensagem("mensagemEditor", "Não foi possível.", true); }
  } else vd.pause();
  atualizarBotaoReproducaoPrevia();
}

function configurarTrechoVideo() {
  const vd = $("videoPrevia"); if (!vd) return;
  vd.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(vd.duration) && vd.duration > 0) {
      duracaoOriginal = vd.duration;
      inicioTrecho = 0;
      duracaoTrecho = Math.min(25, duracaoOriginal);
      if (duracaoTrecho < 1) duracaoTrecho = duracaoOriginal;
      vd.currentTime = 0; vd.muted = !somPreviaAtivado; vd.volume = 1;
      atualizarControlesTrecho(); atualizarBotaoReproducaoPrevia(); atualizarBotaoSomPrevia();
    }
  });
  vd.addEventListener("timeupdate", () => {
    if (!tokenVideo || vd.paused) return;
    if (vd.currentTime >= inicioTrecho + duracaoTrecho) { vd.pause(); vd.currentTime = inicioTrecho; atualizarBotaoReproducaoPrevia(); }
  });
  vd.addEventListener("play", atualizarBotaoReproducaoPrevia);
  vd.addEventListener("pause", atualizarBotaoReproducaoPrevia);
}

// ---------- API ----------

async function api(url, opt = {}) {
  const c = { ...opt, headers: { ...(opt.headers || {}) } };
  if (c.body && typeof c.body !== "string" && !(c.body instanceof FormData)) {
    c.headers["Content-Type"] = "application/json"; c.body = JSON.stringify(c.body);
  }
  const r = await fetch(url, c);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || d.error || "Erro.");
  return d;
}

function mensagem(id, txt, err = false) {
  const e = $(id); if (!e) return;
  e.textContent = txt; e.style.color = err ? "#ff6b6b" : "#65d69a";
}

// ---------- VISIBILIDADE ----------

function atualizarBotaoModerador() {
  const b = $("btnModerador"); if (!b) return;
  b.style.setProperty("display", usuarioAtual?.tipo === "moderador" ? "inline-block" : "none", "important");
}

function atualizarBotoesConta() {
  const e = $("btnEntrar"), p = $("linkPerfil"), n = $("areaNotificacoes");
  const l = Boolean(usuarioAtual);
  if (e) e.style.setProperty("display", l ? "none" : "inline-block", "important");
  if (p) p.hidden = !(l && usuarioAtual.tipo === "usuario");
  if (n) n.hidden = !(l && usuarioAtual.tipo === "usuario");
}

// ---------- PAINÉIS ----------

function abrirPainel(id) {
  const e = $(id); if (!e) return;
  e.hidden = false;
  if (e.classList.contains("painel")) { e.style.setProperty("display", "flex", "important"); e.style.visibility = "visible"; e.style.opacity = "1"; }
  e.setAttribute("aria-hidden", "false");
}

function fecharPainel(id) {
  const e = $(id); if (!e) return;
  e.hidden = true; e.removeAttribute("aria-hidden");
  if (e.classList.contains("painel")) { e.style.removeProperty("display"); e.style.removeProperty("visibility"); e.style.removeProperty("opacity"); }
}

// ---------- CONTA ----------

function atualizarConta() {
  const t = $("tituloConta"), b = $("enviarConta"), tr = $("trocarConta");
  if (t) t.textContent = modoConta === "login" ? "Entrar" : "Criar conta";
  if (b) b.textContent = modoConta === "login" ? "Entrar" : "Criar conta";
  if (tr) {
    tr.replaceChildren(document.createTextNode(modoConta === "login" ? "Não tem conta? " : "Já tem conta? "));
    const a = document.createElement("button");
    a.type = "button"; a.textContent = modoConta === "login" ? "Criar conta" : "Entrar";
    a.addEventListener("click", () => { modoConta = modoConta === "login" ? "cadastro" : "login"; mensagem("mensagemConta", ""); atualizarConta(); });
    tr.appendChild(a);
  }
}

function criarBotaoMostrarSenhaConta() {
  const s = $("password"); if (!s || $("mostrarSenhaConta")) return;
  const b = document.createElement("button");
  b.id = "mostrarSenhaConta"; b.type = "button"; b.textContent = "Mostrar senha"; b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => {
    const m = s.type === "password";
    s.type = m ? "text" : "password";
    b.textContent = m ? "Parar de mostrar" : "Mostrar senha";
    b.setAttribute("aria-pressed", String(m));
  });
  s.insertAdjacentElement("afterend", b);
}

// ---------- CARREGAR USUÁRIO ----------

async function carregarUsuario() {
  try {
    const d = await api("/api/eu");
    usuarioAtual = d.usuario || null;
    atualizarBotaoModerador(); atualizarVisibilidadeNotificacoes(); atualizarBotoesConta(); atualizarInterfacePerfil();
    if (!usuarioAtual) return;

    if (usuarioAtual.tipo === "moderador") {
      if ($("formModerador")) $("formModerador").hidden = true;
      if ($("painelPendentes")) $("painelPendentes").hidden = false;
      abrirPainel("moderacao");
      await carregarPendentes();
      await carregarHistoricoModeracao();
      return;
    }
    if ($("linkPerfil")) $("linkPerfil").hidden = false;
    await carregarResumoMeuPerfil();
    await carregarMinhasFigurinhas();
    await carregarNotificacoes();
  } catch (e) {
    usuarioAtual = null;
    atualizarBotaoModerador(); atualizarVisibilidadeNotificacoes(); atualizarBotoesConta();
  }
}

function atualizarInterfacePerfil() {
  if (!usuarioAtual) return;
  if ($("nomePerfil")) $("nomePerfil").textContent = usuarioAtual.nome_exibicao || formatarNomeUsuario(usuarioAtual.username);
  const a = $("avatarUsuario");
  if (a) {
    if (usuarioAtual.foto_perfil) {
      a.style.backgroundImage = `url(${usuarioAtual.foto_perfil})`;
      a.style.backgroundSize = "cover"; a.style.backgroundPosition = "center"; a.textContent = "";
    } else {
      a.style.backgroundImage = "none";
      const n = String(usuarioAtual.username || "").replace(/^@/, "").trim();
      a.textContent = n ? n.charAt(0).toUpperCase() : "?";
    }
  }
}

// ---------- EDITAR PERFIL ----------

$("btnEditarPerfil")?.addEventListener("click", () => {
  if (!usuarioAtual) return;
  $("nomeExibicao").value = usuarioAtual.nome_exibicao || "";
  $("usernameExibicao").value = usuarioAtual.username || "";
  const ae = $("avatarEditar");
  const n = String(usuarioAtual.username || "").replace(/^@/, "").trim();
  if (usuarioAtual.foto_perfil) {
    ae.style.backgroundImage = `url(${usuarioAtual.foto_perfil})`;
    ae.style.backgroundSize = "cover"; ae.style.backgroundPosition = "center"; ae.textContent = "";
  } else {
    ae.style.backgroundImage = "none"; ae.textContent = n ? n.charAt(0).toUpperCase() : "?";
  }
  fotoBase64Temp = null; fecharPainel("perfil"); abrirPainel("editarPerfil");
});

$("inputFoto")?.addEventListener("change", (e) => {
  const a = e.target.files[0]; if (!a) return;
  if (a.size > 2 * 1024 * 1024) { alert("Máx 2MB."); e.target.value = ""; return; }
  const l = new FileReader();
  l.onload = (ev) => {
    fotoBase64Temp = ev.target.result;
    const ae = $("avatarEditar");
    ae.style.backgroundImage = `url(${fotoBase64Temp})`;
    ae.style.backgroundSize = "cover"; ae.style.backgroundPosition = "center"; ae.textContent = "";
  };
  l.readAsDataURL(a);
});

$("cancelarEditarPerfil")?.addEventListener("click", () => { fecharPainel("editarPerfil"); abrirPainel("perfil"); });
$("fecharEditarPerfil")?.addEventListener("click", () => { fecharPainel("editarPerfil"); abrirPainel("perfil"); });

$("formEditarPerfil")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const b = $("salvarPerfil"), ne = $("nomeExibicao").value.trim(), un = $("usernameExibicao").value.replace(/^@/, "").trim();
  if (!un) { alert("Username vazio."); return; }
  b.disabled = true; b.textContent = "Salvando...";
  try {
    const r = await api("/api/perfil/editar", { method: "POST", body: { nome_exibicao: ne, username: un, foto_perfil: fotoBase64Temp } });
    usuarioAtual = r.usuario; atualizarInterfacePerfil(); fecharPainel("editarPerfil"); abrirPainel("perfil");
  } catch (err) { alert(err.message); }
  finally { b.disabled = false; b.textContent = "Salvar"; }
});

// ---------- LOGIN / CADASTRO ----------

async function entrarOuCadastrar(e) {
  e.preventDefault();
  const u = $("username")?.value.trim(), p = $("password")?.value;
  if (!u || !p) { mensagem("mensagemConta", "Preencha tudo.", true); return; }
  const b = $("enviarConta");
  if (b) { b.disabled = true; b.textContent = "Aguarde..."; }
  try {
    if (modoConta === "login") {
      await api("/api/login", { method: "POST", body: { username: u, password: p } });
      await carregarUsuario(); atualizarBotoesConta();
      if (usuarioAtual?.tipo !== "moderador") { fecharPainel("areaConta"); abrirPainel("perfil"); }
    } else {
      await api("/api/cadastro", { method: "POST", body: { username: u, password: p } });
      mensagem("mensagemConta", "Criada! Faça login.");
      modoConta = "login"; atualizarConta();
    }
  } catch (err) { mensagem("mensagemConta", err.message, true); }
  finally { if (b) { b.disabled = false; b.textContent = modoConta === "login" ? "Entrar" : "Criar conta"; } }
}

// ---------- LOGIN MODERADOR ----------

async function loginModerador(e) {
  e.preventDefault();
  const p = $("senhaModerador")?.value;
  if (!p) { mensagem("mensagemModerador", "Digite a senha.", true); return; }
  const b = $("formModerador")?.querySelector("button[type='submit']");
  if (b) { b.disabled = true; b.textContent = "Verificando..."; }
  try {
    await api("/api/moderador/login", { method: "POST", body: { password: p } });
    const d = await api("/api/eu");
    if (d.usuario?.tipo !== "moderador") throw new Error("Sessão inválida.");
    usuarioAtual = d.usuario;
    atualizarBotaoModerador(); atualizarVisibilidadeNotificacoes(); atualizarBotoesConta();
    if ($("formModerador")) $("formModerador").hidden = true;
    if ($("painelPendentes")) $("painelPendentes").hidden = false;
    mensagem("mensagemModerador", "Logado!");
    await carregarPendentes();
    await carregarHistoricoModeracao();
    await carregarStatusManutencaoModerador();
  } catch (err) { mensagem("mensagemModerador", err.message, true); }
  finally { if (b) { b.disabled = false; b.textContent = "Entrar na moderação"; } }
}

// ---------- SAIR ----------

async function sair() {
  try { await api("/api/logout", { method: "POST" }); location.reload(); }
  catch (e) { alert(e.message); }
}

// ---------- TEXTO ----------

function criarTexto(t, c) {
  const e = document.createElement("p");
  e.textContent = t; if (c) e.className = c;
  return e;
}

// ---------- REPRODUÇÃO ----------

function pararOutrosVideos(v) {
  document.querySelectorAll(".video-figurinha-publica").forEach(x => {
    if (x !== v) { x.pause(); x.currentTime = 0; const b = x.closest(".figurinha-midia")?.querySelector(".botao-som-figurinha"); b?.classList.remove("tocando"); b?.setAttribute("aria-pressed", "false"); }
  });
}

function criarBotaoSom(video, titulo) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "botao-som-figurinha";
  b.setAttribute("aria-label", `Reproduzir: ${titulo}`);
  b.setAttribute("aria-pressed", "false"); b.title = "Reproduzir";
  b.innerHTML = `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14 18H7V30H14L25 39V9L14 18Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.5" stroke-linejoin="round"/><path d="M31 18C33.5 20 34.5 22.5 34.5 24C34.5 25.5 33.5 28 31 30" stroke="#50E4DC" stroke-width="3" stroke-linecap="round"/><path d="M36 13C40.5 16 42.5 20.5 42.5 24C42.5 27.5 40.5 32 36 35" stroke="#50E4DC" stroke-width="3" stroke-linecap="round"/></svg>`;
  b.addEventListener("click", async () => {
    const ep = video === $("videoPrevia");
    if (video.paused) {
      pararOutrosVideos(video);
      video.currentTime = 0; video.muted = false; video.volume = 1;
      if (ep) { somPreviaAtivado = true; atualizarBotaoSomPrevia(); }
      try { await video.play(); b.classList.add("tocando"); b.setAttribute("aria-pressed", "true"); b.title = "Parar"; }
      catch (e) { console.error(e); }
    } else {
      video.pause(); video.currentTime = 0;
      if (ep) { somPreviaAtivado = false; video.muted = true; atualizarBotaoSomPrevia(); }
      b.classList.remove("tocando"); b.setAttribute("aria-pressed", "false"); b.title = "Reproduzir";
    }
  });
  return b;
}

// ---------- CARDS ----------

function criarCard(figurinha, tipo = "publica") {
  const c = document.createElement("article");
  c.className = "figurinha-card card";
  if (tipo === "moderacao") c.classList.add("card-moderacao");

  const t = document.createElement("h3");
  t.textContent = figurinha.title || figurinha.nome || "Figurinha";
  const vU = figurinha.video_url || figurinha.video;
  const iU = figurinha.image_url || figurinha.imagem;
  const aU = figurinha.audio_url || figurinha.audio;

  if (tipo === "moderacao") {
    c.appendChild(t);
    if (vU) {
      const am = document.createElement("div"); am.className = "figurinha-midia";
      const v = document.createElement("video");
      v.src = vU; v.playsInline = true; v.preload = "metadata"; v.controls = false; v.muted = false; v.volume = 1;
      v.poster = iU || ""; v.className = "video-figurinha-publica";
      v.setAttribute("disablepictureinpicture", ""); v.setAttribute("controlslist", "nodownload noplaybackrate");
      am.appendChild(v);
      am.appendChild(criarBotaoSom(v, t.textContent));
      c.appendChild(am);
      c.appendChild(criarIndicadorDuracao(v));
    } else if (aU) {
      if (iU) { const i = document.createElement("img"); i.src = iU; i.alt = t.textContent; i.style.width = "90px"; i.style.height = "90px"; i.style.objectFit = "contain"; i.style.display = "block"; i.style.margin = "10px auto"; c.appendChild(i); }
      const a = document.createElement("audio"); a.src = aU; a.controls = true; c.appendChild(a);
    } else if (iU) { const i = document.createElement("img"); i.src = iU; i.alt = t.textContent; i.style.width = "90px"; i.style.height = "90px"; i.style.objectFit = "contain"; i.style.display = "block"; i.style.margin = "10px auto"; c.appendChild(i); }
  } else if (vU) {
    c.appendChild(t);
    const am = document.createElement("div"); am.className = "figurinha-midia";
    const v = document.createElement("video");
    v.src = vU; v.playsInline = true; v.preload = "metadata"; v.controls = false; v.muted = false; v.volume = 1;
    v.poster = iU || ""; v.className = "video-figurinha-publica";
    v.setAttribute("disablepictureinpicture", ""); v.setAttribute("controlslist", "nodownload noplaybackrate");
    am.appendChild(v);
    am.appendChild(criarBotaoSom(v, t.textContent));
    c.appendChild(am);
    c.appendChild(criarIndicadorDuracao(v));
  } else {
    c.appendChild(t);
    if (iU) { const i = document.createElement("img"); i.src = iU; i.alt = t.textContent; c.appendChild(i); }
  }

  if (tipo === "minha") {
    if (figurinha.status === "approved") {
      c.appendChild(criarTexto("aprovada", "status-aprovado"));
      if (figurinha.channel_posted_at) c.appendChild(criarTexto("Publicada no canal", "status-aprovado"));
    } else if (figurinha.status === "rejected") {
      c.appendChild(criarTexto("recusada", "status-recusada"));
      if (figurinha.rejection_reason) c.appendChild(criarTexto(`Motivo: ${figurinha.rejection_reason}`, "motivo-recusa"));
    } else {
      c.appendChild(criarTexto("pendente", "status-pendente"));
    }
    if (figurinha.status === "approved" || figurinha.status === "rejected") {
      const apagar = document.createElement("button");
      apagar.type = "button"; apagar.textContent = "Apagar"; apagar.className = "botao-apagar-figurinha";
      apagar.addEventListener("click", async () => {
        if (!confirm("Apagar esta figurinha?")) return;
        apagar.disabled = true; apagar.textContent = "Apagando...";
        try {
          await api(`/api/minhas-figurinhas/${encodeURIComponent(figurinha.id)}`, { method: "DELETE" });
          await carregarMinhasFigurinhas();
          await carregarNotificacoes();
          await carregarResumoMeuPerfil();
        } catch (e) { alert(e.message); apagar.disabled = false; apagar.textContent = "Apagar"; }
      });
      c.appendChild(apagar);
    }
  }

  if (tipo === "moderacao" && (figurinha.status === "approved" || figurinha.status === "rejected")) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.textContent = "🗑️ Apagar Figurinha";
    btn.className = "botao-apagar-figurinha";
    btn.style.marginTop = "8px";
    btn.addEventListener("click", async () => {
      if (!confirm(`Apagar a figurinha "${figurinha.title}"?`)) return;
      btn.disabled = true; btn.textContent = "Apagando...";
      try {
        await api(`/api/moderador/figurinhas/${encodeURIComponent(figurinha.id)}`, { method: "DELETE" });
        await carregarHistoricoModeracao();
      } catch (e) { alert(e.message); btn.disabled = false; btn.textContent = "🗑️ Apagar Figurinha"; }
    });
    c.appendChild(btn);
  }

  return c;
}

// ---------- FIGURINHAS ----------

async function carregarFigurinhas() {
  const l = $("lista"), v = $("vazio"), c = $("contador");
  if (!l) return;
  try {
    const r = await api("/api/figurinhas");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    l.replaceChildren();
    if (c) c.textContent = `${f.length} figurinha(s)`;
    if (v) v.hidden = f.length !== 0;
    f.forEach(i => l.appendChild(criarCard(i)));
    filtrarFigurinhas();
  } catch (e) { console.error(e); if (c) c.textContent = "Erro"; }
}

async function carregarMinhasFigurinhas() {
  const l = $("minhasFigurinhas"); if (!l) return;
  try {
    const r = await api("/api/minhas-figurinhas");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    l.replaceChildren();
    if (!f.length) { l.textContent = "Nenhuma figurinha."; return; }
    f.forEach(i => l.appendChild(criarCard(i, "minha")));
  } catch (e) { l.textContent = e.message; }
}

// ---------- NOTIFICAÇÕES ----------

function atualizarVisibilidadeNotificacoes() {
  const a = $("areaNotificacoes"); if (!a) return;
  const m = usuarioAtual && usuarioAtual.tipo === "usuario";
  a.hidden = !m;
  if (!m) fecharPainel("painelNotificacoes");
}

function atualizarContadorNotificacoes() {
  const c = $("contadorNotificacoes"); if (!c) return;
  const n = notificacoesCarregadas.filter(x => !x.notification_seen_at).length;
  c.textContent = n > 99 ? "99+" : String(n);
  c.hidden = n === 0;
}

function mostrarListaNotificacoes() {
  const l = $("listaNotificacoes"); if (!l) return;
  l.replaceChildren();
  if (!notificacoesCarregadas.length) { l.appendChild(criarTexto("Nenhuma notificação.", "notificacoes-vazias")); return; }

  notificacoesCarregadas.forEach(n => {
    const i = document.createElement("article");
    i.className = "notificacao-item";
    const p = Boolean(n.channel_posted_at), a = n.status === "approved";
    i.classList.add(p || a ? "aprovada" : "recusada");
    const t = document.createElement("strong");
    t.textContent = p ? "Figurinha publicada! 🎉" : a ? "Figurinha aprovada!" : "Figurinha recusada";
    i.appendChild(t);
    i.appendChild(criarTexto(n.title || "Sua figurinha", "notificacao-titulo"));
    if (p) {
      i.appendChild(criarTexto("Publicada no canal do WhatsApp.", "notificacao-mensagem"));
      if (n.channel_post_url) {
        const link = document.createElement("a");
        link.href = n.channel_post_url; link.textContent = "Ver no canal";
        link.className = "notificacao-link-canal"; link.target = "_blank"; link.rel = "noopener noreferrer";
        i.appendChild(link);
      }
      const d = new Date(n.channel_posted_at);
      if (!Number.isNaN(d.getTime())) i.appendChild(criarTexto(`Publicada: ${d.toLocaleString("pt-BR")}`, "notificacao-data"));
    } else {
      if (!a && n.rejection_reason) i.appendChild(criarTexto(`Motivo: ${n.rejection_reason}`, "notificacao-motivo"));
      if (n.reviewed_at) {
        const d = new Date(n.reviewed_at);
        if (!Number.isNaN(d.getTime())) i.appendChild(criarTexto(d.toLocaleString("pt-BR"), "notificacao-data"));
      }
    }
    if (!n.notification_seen_at) i.classList.add("nao-lida");
    l.appendChild(i);
  });
}

async function carregarNotificacoes() {
  if (!usuarioAtual || usuarioAtual.tipo !== "usuario") { notificacoesCarregadas = []; atualizarContadorNotificacoes(); return; }
  try {
    const r = await api("/api/notificacoes");
    notificacoesCarregadas = Array.isArray(r) ? r : r.notificacoes || [];
    atualizarContadorNotificacoes(); mostrarListaNotificacoes();
  } catch {}
}

async function abrirNotificacoes() {
  const p = $("painelNotificacoes"); if (!p) return;
  const v = p.hidden; p.hidden = !v;
  $("btnNotificacoes")?.setAttribute("aria-expanded", String(v));
  if (!v) return;
  await carregarNotificacoes();
  if (notificacoesCarregadas.some(n => !n.notification_seen_at)) {
    try {
      await api("/api/notificacoes/visualizadas", { method: "POST" });
      const a = new Date().toISOString();
      notificacoesCarregadas = notificacoesCarregadas.map(n => ({ ...n, notification_seen_at: n.notification_seen_at || a }));
      atualizarContadorNotificacoes(); mostrarListaNotificacoes();
    } catch {}
  }
}

// ---------- SEGURANÇA (MODERADOR) ----------

$("btnVerSeguranca")?.addEventListener("click", async () => {
  const p = $("painelSeguranca"); if (!p) return;
  p.hidden = !p.hidden;
  if (!p.hidden) await carregarLogsSeguranca();
});

async function carregarLogsSeguranca() {
  const l = $("listaLogs"); if (!l) return;
  l.textContent = "Carregando...";
  try {
    const logs = await api("/api/moderador/seguranca/logs");
    l.replaceChildren();

    const ignorar = ["127.0.0.1", "::1", "10.", "192.168.", "172."];
    const filtrados = logs.filter(x => !x.ip || !ignorar.some(p => x.ip.startsWith(p)));

    if (!filtrados.length) { l.textContent = "Nenhuma tentativa suspeita."; return; }

    filtrados.forEach(x => {
      const i = document.createElement("div");
      i.style.cssText = "border:1px solid var(--border);padding:10px;border-radius:6px;font-size:12px;";
      const d = new Date(x.criado_em).toLocaleString("pt-BR");
      i.innerHTML = `<div style="color:#ff9da8;font-weight:bold;">${x.acao}</div><div style="color:var(--text-dim);margin:4px 0;">${x.detalhes}</div><div style="color:var(--text-mute);font-size:11px;">IP: ${x.ip} | ${x.username || '?'} | ${d}</div>`;

      const b = document.createElement("div"); b.style.cssText = "margin-top:8px;display:flex;gap:5px;";
      if (x.ip) {
        const bp = document.createElement("button"); bp.textContent = "Banir IP"; bp.style.cssText = "background:#e65a68;color:#fff;border:none;padding:5px 8px;border-radius:4px;font-size:11px;cursor:pointer;";
        bp.onclick = () => banir(x.ip, "ip"); b.appendChild(bp);
      }
      if (x.usuario_id) {
        const bu = document.createElement("button"); bu.textContent = "Banir Conta"; bu.style.cssText = "background:#9f3441;color:#fff;border:none;padding:5px 8px;border-radius:4px;font-size:11px;cursor:pointer;";
        bu.onclick = () => banir(x.usuario_id, "usuario"); b.appendChild(bu);
      }
      i.appendChild(b); l.appendChild(i);
    });
  } catch (e) { l.textContent = "Erro: " + e.message; }
}

async function banir(valor, tipo) {
  const m = prompt(`Banir ${tipo} por 10 anos. Motivo:`);
  if (!m) return;
  try {
    await api("/api/moderador/seguranca/banir", { method: "POST", body: { log_id: null, tipo, valor, motivo: m } });
    alert("Banido!"); await carregarLogsSeguranca();
  } catch (e) { alert(e.message); }
}

// ---------- SENHA MODERADOR ----------

function alternarVisibilidadeSenha() {
  const s = $("senhaModerador"), b = $("mostrarSenhaModerador");
  if (!s || !b) return;
  const m = s.type === "password";
  s.type = m ? "text" : "password";
  b.textContent = m ? "Parar de mostrar" : "Mostrar senha";
  b.setAttribute("aria-pressed", String(m));
}

// ---------- ZOOM ----------

function atualizarZoom() {
  const v = $("videoPrevia"), c = $("controleZoom"), n = $("nivelZoom"), val = $("valorZoom");
  const e = $("enquadramento")?.value || "preencher";
  if (c) c.hidden = e !== "zoom";
  if (n) n.value = String(zoomPercent);
  if (val) val.textContent = `${zoomPercent}%`;
  if (v) {
    const s = 1 + zoomPercent / 50;
    v.style.transform = e === "zoom" ? `scale(${s})` : "scale(1)";
    v.style.transformOrigin = "center center";
  }
}

function alterarZoom(v) {
  zoomPercent = Math.max(0, Math.min(100, Number(v) || 0));
  atualizarZoom();
}

// ---------- VÍDEO ----------

function esperarEventoVideo(v, ev, t = 5000) {
  return new Promise((res, rej) => {
    const tim = setTimeout(() => { limpar(); rej(new Error("Timeout.")); }, t);
    function ok() { limpar(); res(); }
    function fail() { limpar(); rej(new Error("Falha.")); }
    function limpar() { clearTimeout(tim); v.removeEventListener(ev, ok); v.removeEventListener("error", fail); }
    v.addEventListener(ev, ok, { once: true });
    v.addEventListener("error", fail, { once: true });
  });
}

// ---------- FOCO ----------

async function analisarFocoAutomatico() {
  const v = $("videoPrevia");
  if (!v || !tokenVideo || analisandoFoco) return;
  if (!v.videoWidth || !v.videoHeight) { mensagem("mensagemEditor", "Aguarde o vídeo.", true); return; }
  analisandoFoco = true;
  const to = v.currentTime, ep = v.paused;
  mensagem("mensagemEditor", "Analisando...");
  try {
    const c = document.createElement("canvas"); const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Canvas indisponível.");
    const l = 48, a = 48; c.width = l; c.height = a;
    const d = Number.isFinite(v.duration) ? v.duration : 0;
    if (!d) throw new Error("Duração indisponível.");
    const n = 8, am = [];
    const ts = Array.from({ length: n }, (_, i) => Math.min(d - 0.05, Math.max(0, (d * (i + 1)) / (n + 1))));
    v.pause();
    for (const t of ts) {
      if (Math.abs(v.currentTime - t) > 0.02) { const e = esperarEventoVideo(v, "seeked"); v.currentTime = t; await e; }
      ctx.drawImage(v, 0, 0, l, a);
      am.push(new Uint8ClampedArray(ctx.getImageData(0, 0, l, a).data));
    }
    let sx = 0, sy = 0, pt = 0;
    for (let q = 1; q < am.length; q++) {
      const an = am[q - 1], at = am[q];
      for (let y = 0; y < a; y++) for (let x = 0; x < l; x++) {
        const idx = (y * l + x) * 4;
        const df = Math.abs(at[idx] - an[idx]) + Math.abs(at[idx + 1] - an[idx + 1]) + Math.abs(at[idx + 2] - an[idx + 2]);
        if (df > 65) { const p = df - 65; sx += x * p; sy += y * p; pt += p; }
      }
    }
    if (pt > 0) {
      posicaoVideo.x = Math.max(0, Math.min(100, (sx / pt / (l - 1)) * 100));
      posicaoVideo.y = Math.max(0, Math.min(100, (sy / pt / (a - 1)) * 100));
    } else posicaoVideo = { x: 50, y: 50 };
    mensagem("mensagemEditor", "Foco aplicado!");
  } catch (e) {
    posicaoVideo = { x: 50, y: 50 };
    mensagem("mensagemEditor", "Falha. Usando centro.", true);
  } finally {
    try { if (Math.abs(v.currentTime - to) > 0.02) { const e = esperarEventoVideo(v, "seeked"); v.currentTime = to; await e; } } catch {}
    if (!ep) v.play().catch(() => {});
    analisandoFoco = false;
    v.style.objectFit = "cover"; v.style.transform = "scale(1)";
    v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
    atualizarModoMover();
  }
}

// ---------- ENQUADRAMENTO ----------

async function atualizarEnquadramento() {
  const v = $("videoPrevia"), e = $("enquadramento")?.value || "preencher";
  atualizarZoom();
  if (!v || !tokenVideo) return;

  if (e === "inteiro") {
    modoMover = false; posicaoVideo = { x: 50, y: 50 };
    v.style.objectFit = "contain"; v.style.objectPosition = "50% 50%"; v.style.transform = "scale(1)";
    atualizarModoMover(); mensagem("mensagemEditor", "Vídeo inteiro."); return;
  }
  if (e === "foco") {
    modoMover = false; v.style.objectFit = "cover"; v.style.transform = "scale(1)";
    v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
    atualizarModoMover(); await analisarFocoAutomatico(); return;
  }
  v.style.objectFit = "cover"; v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
  atualizarModoMover(); atualizarZoom();
  if (e === "zoom") mensagem("mensagemEditor", "Ajuste o zoom.");
  else mensagem("mensagemEditor", "Preenchido. Ajuste a posição.");
}

// ---------- LIMPAR EDITOR ----------

function limparEditor() {
  tokenVideo = null; posicaoVideo = { x: 50, y: 50 }; modoMover = false; arrastando = false;
  ponteiroId = null; inicioArrasto = null; zoomPercent = 0; analisandoFoco = false;
  duracaoOriginal = 0; inicioTrecho = 0; duracaoTrecho = 1; somPreviaAtivado = true;
  const v = $("videoPrevia");
  if (v) {
    v.pause(); v.removeAttribute("src"); v.load();
    v.style.objectPosition = "50% 50%"; v.style.objectFit = "cover"; v.style.transform = "scale(1)";
    v.muted = !somPreviaAtivado; v.volume = 1;
  }
  if ($("editorFigurinha")) $("editorFigurinha").hidden = true;
  if ($("enviarParaFila")) $("enviarParaFila").hidden = true;
  if ($("controleZoom")) $("controleZoom").hidden = true;
  if ($("nivelZoom")) $("nivelZoom").value = "0";
  if ($("valorZoom")) $("valorZoom").textContent = "0%";
  atualizarControlesTrecho(); atualizarBotaoReproducaoPrevia(); atualizarBotaoSomPrevia();
  if ($("btnMoverVideo")) { $("btnMoverVideo").classList.remove("ativo"); $("btnMoverVideo").setAttribute("aria-pressed", "false"); $("btnMoverVideo").textContent = "Mover vídeo"; }
  if ($("btnPreencher")) $("btnPreencher").classList.remove("ativo");
  atualizarModoMover();
}

// ---------- BUSCAR VÍDEO ----------

async function buscarVideo(e) {
  e.preventDefault();
  if (!usuarioAtual || usuarioAtual.tipo === "moderador") { mensagem("resultadoLink", "Entre como usuário.", true); return; }
  const b = $("importarLink"), u = $("linkVideo")?.value.trim(), a = $("autorizadoVideo")?.checked === true;
  if (!u) { mensagem("resultadoLink", "Cole o link.", true); return; }
  if (!a) { mensagem("resultadoLink", "Confirme autorização.", true); return; }
  limparEditor();
  if (b) { b.disabled = true; b.textContent = "Buscando..."; }
  mensagem("resultadoLink", "Buscando...");
  try {
    const d = await api("/api/preparar-video", { method: "POST", body: { url: u, autorizado: true } });
    if (!d.token || !d.preview_url) throw new Error("Servidor não retornou dados.");
    tokenVideo = d.token;
    const v = $("videoPrevia");
    v.crossOrigin = "anonymous"; v.src = d.preview_url;
    v.style.objectFit = "cover"; v.style.objectPosition = "50% 50%"; v.style.transform = "scale(1)";
    v.muted = !somPreviaAtivado; v.volume = 1;
    posicaoVideo = { x: 50, y: 50 }; zoomPercent = 0;
    if ($("enquadramento")) $("enquadramento").value = "preencher";
    if ($("nivelZoom")) $("nivelZoom").value = "0";
    atualizarZoom();
    abrirPainel("editorFigurinha");
    if ($("enviarParaFila")) $("enviarParaFila").hidden = false;
    v.load(); atualizarEnquadramento(); atualizarBotaoSomPrevia();
    mensagem("resultadoLink", "Carregado!");
  } catch (err) { mensagem("resultadoLink", err.message, true); limparEditor(); }
  finally { if (b) { b.disabled = false; b.textContent = "Buscar vídeo"; } }
}

// ---------- PREENCHER ----------

function preencherVideo() {
  const v = $("videoPrevia"); if (!v || !tokenVideo) return;
  posicaoVideo = { x: 50, y: 50 }; modoMover = false; zoomPercent = 0;
  v.style.objectFit = "cover"; v.style.objectPosition = "50% 50%"; v.style.transform = "scale(1)";
  if ($("enquadramento")) $("enquadramento").value = "preencher";
  atualizarZoom(); atualizarModoMover();
  if ($("btnPreencher")) $("btnPreencher").classList.add("ativo");
  mensagem("mensagemEditor", "Preenchido.");
}

// ---------- MODO MOVER ----------

function atualizarModoMover() {
  const a = $("areaPrevia"), b = $("btnMoverVideo"), e = $("enquadramento")?.value || "preencher";
  const m = e !== "inteiro" && e !== "foco";
  if (!m) modoMover = false;
  if (a) a.classList.toggle("modo-mover", modoMover);
  if (b) {
    b.disabled = !tokenVideo || !m;
    b.classList.toggle("ativo", modoMover);
    b.setAttribute("aria-pressed", String(modoMover));
    b.textContent = modoMover ? "Concluir" : "Mover vídeo";
  }
}

function alternarMoverVideo() {
  if (!tokenVideo) return;
  const e = $("enquadramento")?.value || "preencher";
  if (e === "inteiro" || e === "foco") { mensagem("mensagemEditor", "Só em Preencher/Zoom.", true); return; }
  modoMover = !modoMover; atualizarModoMover();
  mensagem("mensagemEditor", modoMover ? "Arraste." : "Concluído.");
}

// ---------- ARRASTAR ----------

function iniciarArrasto(e) {
  if (!modoMover || !tokenVideo) return;
  const a = $("areaPrevia"); if (!a) return;
  e.preventDefault(); arrastando = true; ponteiroId = e.pointerId;
  inicioArrasto = { x: e.clientX, y: e.clientY, posX: posicaoVideo.x, posY: posicaoVideo.y, largura: a.clientWidth, altura: a.clientHeight };
  a.setPointerCapture?.(e.pointerId);
}

function moverArrasto(e) {
  if (!arrastando || !inicioArrasto || e.pointerId !== ponteiroId) return;
  e.preventDefault();
  const dx = e.clientX - inicioArrasto.x, dy = e.clientY - inicioArrasto.y;
  const l = Math.max(inicioArrasto.largura, 1), a = Math.max(inicioArrasto.altura, 1);
  posicaoVideo.x = Math.max(0, Math.min(100, inicioArrasto.posX - (dx / l) * 100));
  posicaoVideo.y = Math.max(0, Math.min(100, inicioArrasto.posY - (dy / a) * 100));
  const v = $("videoPrevia");
  if (v) v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
}

function finalizarArrasto(e) {
  if (!arrastando || (e && e.pointerId !== ponteiroId)) return;
  arrastando = false; ponteiroId = null; inicioArrasto = null;
}

// ---------- ENVIAR PARA FILA ----------

async function enviarParaFila() {
  if (!tokenVideo) { mensagem("mensagemEditor", "Busque um vídeo.", true); return; }
  const b = $("enviarParaFila"), t = $("tituloFigurinha")?.value.trim() || "Figurinha";
  const f = $("enquadramento")?.value || "preencher", a = $("autorizadoVideo")?.checked === true;
  if (!a) { mensagem("mensagemEditor", "Confirme autorização.", true); return; }
  if (!Number.isFinite(inicioTrecho) || !Number.isFinite(duracaoTrecho) || inicioTrecho < 0 || duracaoTrecho < 1 || duracaoTrecho > 25 || inicioTrecho + duracaoTrecho > duracaoOriginal + 0.05) { mensagem("mensagemEditor", "Confira o trecho.", true); return; }

  if (b) { b.disabled = true; b.textContent = "Processando..."; }
  mensagem("mensagemEditor", "Criando sua figurinha. Isso pode levar até 7 minutos. Não feche a página!", true);

  try {
    await api("/api/enviar-para-fila", { method: "POST", body: { token: tokenVideo, title: t, framing: f, zoom: zoomPercent, start: inicioTrecho, duration: duracaoTrecho, position: { x: posicaoVideo.x, y: posicaoVideo.y }, autorizado: true } });
    mensagem("mensagemEditor", "Figurinha enviada com sucesso!");
    limparEditor();
    if ($("formCriar")) $("formCriar").reset();
    await carregarMinhasFigurinhas(); await carregarResumoMeuPerfil();
  } catch (e) { mensagem("mensagemEditor", e.message, true); }
  finally { if (b) { b.disabled = false; b.textContent = "Enviar para Fila"; } }
}

// ---------- MODERAÇÃO ----------

async function carregarPendentes() {
  const l = $("listaPendentes"); if (!l) return;
  try {
    const r = await api("/api/moderador/pendentes");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    l.replaceChildren();
    if (!f.length) { l.textContent = "Nenhuma figurinha aguardando."; return; }

    f.forEach(fig => {
      const c = criarCard(fig, "moderacao");
      const b = document.createElement("div"); b.className = "botoes-moderacao";
      if (fig.status === "pending") {
        const ap = document.createElement("button"); ap.type = "button"; ap.textContent = "Aprovar";
        ap.addEventListener("click", () => moderar(fig.id, "aprovar"));
        const rj = document.createElement("button"); rj.type = "button"; rj.textContent = "Rejeitar";
        rj.addEventListener("click", () => moderar(fig.id, "rejeitar"));
        b.append(ap, rj);
      } else if (fig.status === "approved" && !fig.channel_posted_at) {
        const pub = document.createElement("button"); pub.type = "button"; pub.textContent = "Marcar como publicada"; pub.className = "botao-publicada";
        pub.addEventListener("click", () => marcarComoPublicada(fig.id, pub));
        b.appendChild(pub);
        const env = document.createElement("button"); env.type = "button"; env.textContent = "Enviar para meu WhatsApp 🔊"; env.className = "botao-publicada";
        env.addEventListener("click", () => enviarFigurinhaParaWhatsApp(fig.id, env));
        b.appendChild(env);
        const av = criarTexto("Aprovada — aguardando publicação.", "status-pendente");
        c.appendChild(av);
      }
      if (b.children.length) c.appendChild(b);
      l.appendChild(c);
    });
  } catch (e) { l.textContent = e.message; }
}

// ---------- HISTÓRICO ----------

function criarAreaHistoricoModeracao() {
  const f = $("figurinhas"); if (!f || $("historicoModeracao")) return;
  const a = document.createElement("section"); a.id = "historicoModeracao"; a.hidden = true;
  const t = document.createElement("h2"); t.textContent = "Meu histórico de moderação";
  const ta = document.createElement("h3"); ta.textContent = "Aprovadas por mim";
  const ap = document.createElement("div"); ap.id = "historicoAprovadas"; ap.className = "grid";
  const tr = document.createElement("h3"); tr.textContent = "Recusadas por mim";
  const rc = document.createElement("div"); rc.id = "historicoRecusadas"; rc.className = "grid";
  a.append(t, ta, ap, tr, rc);
  const topo = f.querySelector(".topo");
  if (topo) topo.insertAdjacentElement("afterend", a); else f.prepend(a);
}

async function carregarHistoricoModeracao() {
  if (usuarioAtual?.tipo !== "moderador") return;
  criarAreaHistoricoModeracao();
  const a = $("historicoModeracao"), ap = $("historicoAprovadas"), rc = $("historicoRecusadas");
  if (!a || !ap || !rc) return;
  a.hidden = false; ap.textContent = "Carregando..."; rc.textContent = "Carregando...";
  try {
    const r = await api("/api/moderador/historico");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    ap.replaceChildren(); rc.replaceChildren();
    const la = f.filter(i => i.status === "approved");
    const lr = f.filter(i => i.status === "rejected");

    function add(l, d, rj = false) {
      if (!l.length) { d.textContent = "Nenhuma."; return; }
      l.forEach(i => {
        const c = criarCard(i, "moderacao");
        c.appendChild(criarTexto(`Decisão: ${i.reviewed_at ? new Date(i.reviewed_at).toLocaleString("pt-BR") : "?"}`, "notificacao-data"));
        if (rj && i.rejection_reason) c.appendChild(criarTexto(`Motivo: ${i.rejection_reason}`, "motivo-recusa"));
        d.appendChild(c);
      });
    }
    add(la, ap); add(lr, rc, true);
  } catch (e) { ap.textContent = e.message; rc.textContent = e.message; }
}

// ---------- WHATSAPP ----------

async function enviarFigurinhaParaWhatsApp(id, b) {
  if (b) { b.disabled = true; b.textContent = "Adicionando..."; }
  try {
    const r = await api(`/api/moderador/figurinhas/${encodeURIComponent(id)}/enviar-whatsapp`, { method: "POST" });
    alert(r.mensagem || "Adicionado!"); if (b) b.textContent = "Enviado ✓";
  } catch (e) { alert(e.message); if (b) { b.disabled = false; b.textContent = "Enviar para WhatsApp 🔊"; } }
}

async function marcarComoPublicada(id, b) {
  const l = prompt("Cole o link da publicação:");
  if (l === null) return;
  let u;
  try {
    u = new URL(l.trim());
    if (u.protocol !== "https:" || !["whatsapp.com", "www.whatsapp.com"].includes(u.hostname) || !u.pathname.startsWith("/channel/") || u.pathname.split("/").filter(Boolean).length < 3) throw new Error();
  } catch { alert("Link inválido."); return; }
  if (b) { b.disabled = true; b.textContent = "Registrando..."; }
  try {
    const r = await api(`/api/moderador/figurinhas/${encodeURIComponent(id)}/publicada`, { method: "POST", body: { channel_post_url: u.href } });
    alert(r.mensagem || "Publicada!");
    await carregarPendentes(); await carregarFigurinhas();
  } catch (e) { alert(e.message); if (b) { b.disabled = false; b.textContent = "Marcar como publicada"; } }
}

// ---------- MODERAR (APROVAR / REJEITAR COM MOTIVO PRONTO) ----------

let figurinhaParaRejeitar = null;
let motivoSelecionado = "";

function abrirPainelMotivoRecusa(id) {
  figurinhaParaRejeitar = id;
  motivoSelecionado = "";
  
  if ($("detalheMotivo")) $("detalheMotivo").value = "";
  if ($("motivoSelecionado")) $("motivoSelecionado").textContent = "";
  
  document.querySelectorAll(".motivo-opcao").forEach(btn => {
    btn.style.background = "";
    btn.style.borderColor = "";
    btn.style.color = "";
  });
  
  abrirPainel("painelMotivoRecusa");
}

document.querySelectorAll(".motivo-opcao").forEach(btn => {
  btn.addEventListener("click", () => {
    motivoSelecionado = btn.getAttribute("data-motivo");
    
    document.querySelectorAll(".motivo-opcao").forEach(b => {
      b.style.background = "";
      b.style.borderColor = "";
      b.style.color = "";
    });
    
    btn.style.background = "rgba(124, 92, 255, 0.2)";
    btn.style.borderColor = "var(--primary)";
    btn.style.color = "#fff";
    
    if ($("motivoSelecionado")) {
      $("motivoSelecionado").textContent = `✅ Motivo selecionado: ${motivoSelecionado}`;
      $("motivoSelecionado").style.color = "var(--primary-2)";
    }
  });
});

$("fecharMotivoRecusa")?.addEventListener("click", () => {
  fecharPainel("painelMotivoRecusa");
});

$("cancelarRecusa")?.addEventListener("click", () => {
  fecharPainel("painelMotivoRecusa");
});

$("confirmarRecusa")?.addEventListener("click", async () => {
  if (!motivoSelecionado) {
    alert("Escolha um motivo antes de confirmar.");
    return;
  }
  
  if (!figurinhaParaRejeitar) return;
  
  const detalhe = $("detalheMotivo")?.value.trim() || "";
  const motivoFinal = detalhe ? `${motivoSelecionado} — ${detalhe}` : motivoSelecionado;
  
  const botao = $("confirmarRecusa");
  if (botao) {
    botao.disabled = true;
    botao.textContent = "Recusando...";
  }
  
  try {
    await api(`/api/moderador/figurinhas/${encodeURIComponent(figurinhaParaRejeitar)}/rejeitar`, {
      method: "POST",
      body: { reason: motivoFinal }
    });
    
    fecharPainel("painelMotivoRecusa");
    
    await carregarPendentes();
    await carregarFigurinhas();
    await carregarHistoricoModeracao();
    
  } catch (erro) {
    alert(erro.message);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = "Confirmar Recusa";
    }
  }
});

async function moderar(id, acao) {
  if (acao === "rejeitar") {
    abrirPainelMotivoRecusa(id);
    return;
  }
  
  try {
    await api(`/api/moderador/figurinhas/${encodeURIComponent(id)}/aprovar`, {
      method: "POST"
    });
    
    await carregarPendentes();
    await carregarFigurinhas();
    await carregarHistoricoModeracao();
    
  } catch (erro) {
    alert(erro.message);
  }
}

// ---------- PESQUISA ----------

function filtrarFigurinhas() {
  const c = $("pesquisa"); if (!c) return;
  const t = c.value.toLowerCase().trim();
  document.querySelectorAll("#lista .figurinha-card").forEach(card => {
    const h = card.querySelector("h3")?.textContent.toLowerCase() || "";
    card.hidden = !h.includes(t);
  });
}

// ---------- INICIALIZAÇÃO ----------

function inicializarSite() {
  adicionarEstiloBotaoSom();
  adicionarLinkTermosUso();
  adicionarEstiloPerfilPublico();

  atualizarBotaoModerador();
  atualizarBotoesConta();

  $("formConta")?.addEventListener("submit", entrarOuCadastrar);
  $("formCriar")?.addEventListener("submit", buscarVideo);
  $("formModerador")?.addEventListener("submit", loginModerador);

  $("btnEntrar")?.addEventListener("click", () => {
    modoConta = "login";
    atualizarConta();
    fecharPainel("moderacao"); fecharPainel("criar"); fecharPainel("perfil"); fecharPainel("editarPerfil");
    abrirPainel("areaConta");
  });

  $("btnModerador")?.addEventListener("click", () => {
    if (usuarioAtual?.tipo !== "moderador") return;
    fecharPainel("areaConta"); fecharPainel("criar"); fecharPainel("perfil"); fecharPainel("editarPerfil");
    abrirPainel("moderacao");
    carregarHistoricoModeracao();
    carregarStatusManutencaoModerador();
  });

  $("linkPerfil")?.addEventListener("click", (e) => {
    e.preventDefault();
    abrirPainel("perfil"); carregarMinhasFigurinhas();
  });

  $("criarFigurinha")?.addEventListener("click", () => { fecharPainel("perfil"); abrirPainel("criar"); });
  $("sairConta")?.addEventListener("click", sair);
  $("sairModerador")?.addEventListener("click", sair);
  $("fecharConta")?.addEventListener("click", () => { fecharPainel("areaConta"); });
  $("fecharCriar")?.addEventListener("click", () => { fecharPainel("criar"); limparEditor(); });
  $("fecharModeracao")?.addEventListener("click", () => { fecharPainel("moderacao"); });

  $("btnNotificacoes")?.addEventListener("click", abrirNotificacoes);
  $("fecharNotificacoes")?.addEventListener("click", () => { fecharPainel("painelNotificacoes"); $("btnNotificacoes")?.setAttribute("aria-expanded", "false"); });

  $("mostrarSenhaModerador")?.addEventListener("click", alternarVisibilidadeSenha);
  $("pesquisa")?.addEventListener("input", filtrarFigurinhas);

  $("btnPreencher")?.addEventListener("click", preencherVideo);
  $("btnMoverVideo")?.addEventListener("click", alternarMoverVideo);
  $("enviarParaFila")?.addEventListener("click", enviarParaFila);

  $("enquadramento")?.addEventListener("change", atualizarEnquadramento);
  $("nivelZoom")?.addEventListener("input", (e) => alterarZoom(e.target.value));
  $("inicioTrecho")?.addEventListener("input", (e) => alterarInicioTrecho(e.target.value));
  $("duracaoTrecho")?.addEventListener("input", (e) => alterarDuracaoTrecho(e.target.value));
  $("btnPausarPrevia")?.addEventListener("click", alternarReproducaoPrevia);
  $("btnSomPrevia")?.addEventListener("click", alternarSomPrevia);

  configurarTrechoVideo();

  const a = $("areaPrevia");
  a?.addEventListener("pointerdown", iniciarArrasto);
  a?.addEventListener("pointermove", moverArrasto);
  a?.addEventListener("pointerup", finalizarArrasto);
  a?.addEventListener("pointercancel", finalizarArrasto);

  criarBotaoMostrarSenhaConta();
  atualizarConta();
  atualizarVisibilidadeNotificacoes();
  atualizarZoom();
  atualizarControlesTrecho();
  atualizarBotaoReproducaoPrevia();
  atualizarBotaoSomPrevia();

  const p = new URLSearchParams(window.location.search).get("perfil");
  if (p) abrirPerfilPublico(p);

  // PRIMEIRO: descobre se é moderador. DEPOIS: verifica manutenção.
  carregarUsuario().then(async () => {
    await verificarManutencao();
    await carregarStatusManutencaoModerador();
  });
  carregarFigurinhas();

  setInterval(verificarManutencao, 30000);
}

// ---------- INICIAR ----------

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", inicializarSite);
} else {
  inicializarSite();
      }
