// CORRECAO DIRETA DO PERFIL - 11/12/2026
// Esta rotina consulta /api/eu diretamente, sem depender da variável usuarioAtual.
(() => {
  async function buscarUsuarioDoServidor() {
    const resposta = await fetch("/api/eu", {
      method: "GET",
      credentials: "include",
      cache: "no-store",
      headers: { "Accept": "application/json" }
    });

    if (!resposta.ok) {
      throw new Error("A API /api/eu respondeu HTTP " + resposta.status);
    }

    const dados = await resposta.json();
    if (!dados || !dados.usuario) {
      throw new Error("A API não retornou um usuário autenticado.");
    }
    return dados.usuario;
  }

  function atualizarCabecalhoPerfil(usuario) {
    const nome = String(
      usuario.nome_exibicao || usuario.username || usuario.nome || ""
    ).replace(/^@/, "").trim();

    const titulo = document.getElementById("nomePerfil");
    if (titulo && nome) {
      titulo.textContent = "@" + nome.charAt(0).toUpperCase() + nome.slice(1);
    }

    const avatar = document.getElementById("avatarUsuario");
    if (avatar) {
      if (usuario.foto_perfil) {
        avatar.style.backgroundImage = 'url("' + usuario.foto_perfil + '")';
        avatar.style.backgroundSize = "cover";
        avatar.style.backgroundPosition = "center";
        avatar.textContent = "";
      } else {
        avatar.style.backgroundImage = "none";
        avatar.textContent = nome ? nome.charAt(0).toUpperCase() : "?";
      }
    }

    const entrar = document.getElementById("btnEntrar");
    if (entrar) entrar.style.setProperty("display", "none", "important");
  }

  function mostrarPainelEdicao(usuario) {
    const nome = document.getElementById("nomeExibicao");
    const username = document.getElementById("usernameExibicao");
    const avatar = document.getElementById("avatarEditar");
    const painel = document.getElementById("editarPerfil");
    const perfil = document.getElementById("perfil");

    if (!nome || !username || !avatar || !painel) {
      alert("O formulário de edição não foi encontrado no HTML publicado.");
      return;
    }

    nome.value = usuario.nome_exibicao || usuario.nome || "";
    username.value = String(usuario.username || "").replace(/^@/, "");

    const inicial = String(usuario.username || usuario.nome_exibicao || "N")
      .replace(/^@/, "").trim();

    if (usuario.foto_perfil) {
      avatar.style.backgroundImage = 'url("' + usuario.foto_perfil + '")';
      avatar.style.backgroundSize = "cover";
      avatar.style.backgroundPosition = "center";
      avatar.textContent = "";
    } else {
      avatar.style.backgroundImage = "none";
      avatar.textContent = inicial ? inicial.charAt(0).toUpperCase() : "N";
    }

    if (perfil) {
      perfil.hidden = true;
      perfil.setAttribute("aria-hidden", "true");
      perfil.style.removeProperty("display");
      perfil.style.removeProperty("visibility");
      perfil.style.removeProperty("opacity");
    }

    painel.hidden = false;
    painel.style.setProperty("display", "flex", "important");
    painel.style.setProperty("visibility", "visible", "important");
    painel.style.setProperty("opacity", "1", "important");
    painel.setAttribute("aria-hidden", "false");
    painel.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function atualizarPerfilNaTela() {
    try {
      const usuario = await buscarUsuarioDoServidor();
      if (usuario.tipo === "usuario") atualizarCabecalhoPerfil(usuario);
    } catch (erro) {
      console.warn("Não foi possível atualizar o perfil pela API:", erro);
    }
  }

  // Captura o clique antes dos outros handlers antigos do botão.
  document.addEventListener("click", async (evento) => {
    const alvo = evento.target instanceof Element
      ? evento.target.closest("#btnEditarPerfil")
      : null;

    if (alvo) {
      evento.preventDefault();
      evento.stopPropagation();
      evento.stopImmediatePropagation();

      try {
        const usuario = await buscarUsuarioDoServidor();
        if (usuario.tipo !== "usuario") {
          alert("A API não identificou esta sessão como uma conta de usuário.");
          return;
        }
        atualizarCabecalhoPerfil(usuario);
        mostrarPainelEdicao(usuario);
      } catch (erro) {
        console.error("Erro ao abrir edição do perfil:", erro);
        alert("Não consegui carregar sua conta: " + erro.message);
      }
      return;
    }

    const fechar = evento.target instanceof Element
      ? evento.target.closest("#fecharEditarPerfil, #cancelarEditarPerfil")
      : null;

    if (fechar) {
      evento.preventDefault();
      const painel = document.getElementById("editarPerfil");
      const perfil = document.getElementById("perfil");
      if (painel) {
        painel.hidden = true;
        painel.removeAttribute("aria-hidden");
        painel.style.removeProperty("display");
        painel.style.removeProperty("visibility");
        painel.style.removeProperty("opacity");
      }
      if (perfil) {
        perfil.hidden = false;
        perfil.style.setProperty("display", "block", "important");
        perfil.removeAttribute("aria-hidden");
      }
    }
  }, true);

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", atualizarPerfilNaTela, { once: true });
  } else {
    atualizarPerfilNaTela();
  }

  window.addEventListener("pageshow", atualizarPerfilNaTela);
})();

// CORRECAO_PERFIL_NICOLAS_V2_20261211
const $ = (id) => document.getElementById(id);

// ============================================================
// ---------- CONFIGURAÇÃO DO SUPABASE ----------
// ============================================================
const supabaseUrl = 'https://uornduywsaxzmeqkwndd.supabase.co';
const supabaseKey = 'sb_publishable_3plM0Ts2VoxSSN_UgsX3gQ_-WWe3Jk4';
const supabase = window.supabase.createClient(supabaseUrl, supabaseKey);

// ============================================================
// ---------- TRADUÇÕES (I18N) ----------
// ============================================================
const translations = {
  pt: {
    logo: "🔊 Figurinhas com áudio", navFigurinhas: "Figurinhas", navSobre: "Sobre", navAtualizacoes: "📢 Atualizações", moderador: "Moderador", perfil: "Perfil", notificacoes: "Notificações", pesquisaPlaceholder: "🔎 Pesquisar figurinha...", badgeHero: "🔊 FIGURINHAS COM ÁUDIO", heroTitulo: "Suas figurinhas favoritas em um só lugar", heroSubtitulo: "Escute, crie e compartilhe figurinhas com áudio.",
    labelNomeUsuario: "Nome de usuário", labelSenha: "Senha", tituloConta_login: "Entrar", tituloConta_cadastro: "Criar conta", botaoConta_login: "Entrar", botaoConta_cadastro: "Criar conta", trocarConta_naoTem: "Não tem conta? ", trocarConta_tem: "Já tem conta? ", trocarConta_criar: "Criar conta", trocarConta_entrar: "Entrar", mostrarSenha: "Mostrar senha", pararMostrarSenha: "Parar de mostrar", preenchaTudo: "Preencha tudo.", aguarde: "Aguarde...", contaCriada: "Criada! Faça login.", senhaIncorreta: "Senha incorreta.", digiteSenha: "Digite a senha.", digiteSenhaModerador: "Digite a senha do moderador:", sessaoInvalida: "Sessão inválida.", logado: "Logado!", entrarModeracao: "Entrar na moderação", verificando: "Verificando...",
    meuPerfil: "Meu perfil", criarFigurinhaBotao: "+ Criar Figurinha", editarPerfilBotao: "✏️ Editar perfil", sairContaBotao: "Sair da conta", minhasFigurinhas: "Minhas figurinhas", editarPerfilTitulo: "Editar perfil", escolherFoto: "📷 Escolher foto", avisoFoto: "Aparece só na sua página de perfil.", labelNome: "Nome", placeholderNome: "Seu nome (opcional)", labelUsername: "@ (nome de usuário)", placeholderUsername: "Ex: nicolass", avisoUsername: "Muda o link do seu perfil (o antigo leva ao novo por 30 dias). Dá para trocar uma vez a cada 7 dias.", salvar: "Salvar", salvando: "Salvando...", cancelar: "Cancelar", figurinhasAprovadas: "Figurinhas aprovadas", contaCriadaEm: "Conta criada em", indisponivel: "Indisponível", carregandoPerfil: "Carregando perfil...", perfilNaoEncontrado: "Perfil não encontrado.", privacidade: "Privacidade", figurinhasPrivadas: "As figurinhas são privadas.", voltar: "Voltar", usernameVazio: "Username vazio.", max2mb: "Máx 2MB.",
    criarTitulo: "Criar Figurinha", criarSubtitulo: "Cole um link público do TikTok ou Instagram para criar sua figurinha com áudio.", labelTituloFigurinha: "Nome da figurinha (opcional)", placeholderTituloFigurinha: "Ex.: Meme engraçado", labelLinkVideo: "Link do TikTok ou Instagram", placeholderLinkVideo: "Cole o link aqui", editarFigurinhaTitulo: "Editar sua figurinha", editarFigurinhaSubtitulo: "Veja como seu vídeo ficará antes de enviar.", trechoTitulo: "TRECHO DO VÍDEO", labelInicio: "Início", labelDuracao: "Duração", textoEditor: "Escolha como o vídeo ficará no formato da figurinha.", botaoPreencher: "Preencher", botaoMoverVideo: "↔ Mover vídeo", mensagemEditorPadrao: "Escolha uma opção para ajustar seu vídeo.", labelEnquadramento: "Enquadramento", opcPreencher: "Preencher", opcZoom: "Zoom", opcFoco: "Foco automático", opcInteiro: "Vídeo inteiro", labelNivelZoom: "Nível de zoom:", textoZoom: "Arraste para aumentar ou diminuir o zoom da sua figurinha.", avisoAutorizacao: "Confirmo que criei este vídeo ou tenho autorização do criador para usá-lo.", avisoCriar: "Escolha o início e a duração do trecho que deseja transformar em figurinha. A duração pode ser de 1 até 25 segundos, limitada ao tempo disponível no vídeo. Apenas links públicos e compatíveis podem funcionar. A figurinha ficará pendente até a aprovação do moderador.", entreComoUsuario: "Entre como usuário.", coleLink: "Cole o link.", confirmeAutorizacao: "Confirme autorização.", buscando: "Buscando...", buscarVideo: "Buscar vídeo", carregado: "Carregado!", servidorNaoRetornou: "Servidor não retornou dados.", aguardeVideo: "Aguarde o vídeo.", analisando: "Analisando...", focoAplicado: "Foco aplicado!", falhaUsandoCentro: "Falha. Usando centro.", videoInteiro: "Vídeo inteiro.", ajusteZoom: "Ajuste o zoom.", preenchidoAjuste: "Preenchido. Ajuste a posição.", preenchido: "Preenchido.", soEmPreencherZoom: "Só em Preencher/Zoom.", arraste: "Arraste.", concluido: "Concluído.", moverVideo: "Mover vídeo", concluir: "Concluir", tirarSom: "Tirar som", ouvirSom: "Ouvir Som", tocar: "Tocar", pausar: "Pausar", naoFoiPossivel: "Não foi possível.", confiraTrecho: "Confira o trecho.", processando: "Processando...", criandoFigurinha: "Criando sua figurinha. Isso pode levar até 7 minutos. Não feche a página!", enviadaSucesso: "Figurinha enviada com sucesso!", enviarParaFila: "Enviar para Fila", busqueUmVideo: "Busque um vídeo.",
    areaModeradorTitulo: "Área do moderador", labelSenhaModerador: "Senha do moderador", placeholderSenhaModerador: "Digite a senha", aguardandoAprovacao: "Figurinhas aguardando aprovação", sairModeracao: "Sair da moderação", verLogs: "🛡️ Ver Logs de Segurança", logsSeguranca: "Logs de Segurança", logsDescricao: "Tentativas de invasão ou acessos não autorizados.", modoManutencao: "🔧 Modo Manutenção", modoManutencaoDescricao: "Quando ativado, o site inteiro fica bloqueado para todos os usuários. Só o moderador consegue acessar.", manutAtivado: "🔧 Ativado", manutDesativado: "✅ Desativado", manutDesativar: "🛑 Desativar", manutAtivar: "🚀 Ativar", manutAlterando: "Alterando...", manutConfirmar: "⚠️ Tem certeza que deseja ativar o modo manutenção?\n\nO site inteiro ficará bloqueado para todos os usuários.", manutVerificarNovamente: "🔄 Verificar novamente", verificandoTrintaSeg: "Verificando a cada 30 segundos...",
    motivoRecusaTitulo: "Motivo da Recusa", motivoRecusaSubtitulo: "Escolha um motivo ou escreva um personalizado.", motivo1: "🎵 Áudio de baixa qualidade", motivo2: "📐 Vídeo fora do formato", motivo3: "🚫 Conteúdo impróprio", motivo4: "⏱️ Vídeo muito longo", motivo5: "📷 Qualidade de imagem baixa", motivo6: "🔁 Figurinha duplicada", motivo7: "©️ Direitos autorais", motivo8: "❓ Não é uma figurinha válida", motivo9: "✏️ Outro motivo", labelDetalheMotivo: "Detalhe extra (opcional)", placeholderDetalheMotivo: "Ex: O áudio está cortado no final", escolhaMotivo: "Escolha um motivo antes de confirmar.", confirmarRecusa: "Confirmar Recusa", recusando: "Recusando...", motivoSelecionadoPrefix: "✅ Motivo selecionado: ",
    figurinha: "Figurinha", carregando: "Carregando...", nenhumaFigurinha: "Nenhuma figurinha.", erro: "Erro", figurinhasCount: "figurinha(s)", aprovada: "aprovada", recusada: "recusada", pendente: "pendente", publicadaNoCanal: "Publicada no canal", motivo: "Motivo", apagar: "Apagar", apagando: "Apagando...", apagarFigurinha: "Apagar esta figurinha?", apagarFigurinhaMod: "Apagar Figurinha", decididoEm: "Decisão", aprovadasPorMim: "Aprovadas por mim", recusadasPorMim: "Recusadas por mim", meuHistorico: "Meu histórico de moderação", nenhumaAguardando: "Nenhuma figurinha aguardando.", aprovar: "Aprovar", rejeitar: "Rejeitar", marcarPublicada: "Marcar como publicada", enviarWhats: "Enviar para meu WhatsApp 🔊", aprovadaAguardando: "Aprovada — aguardando publicação.", adicionando: "Adicionando...", enviado: "Enviado ✓", registrando: "Registrando...", publicada: "Publicada!", adicionei: "Adicionado!", coleLinkPublicacao: "Cole o link da publicação:", linkInvalido: "Link inválido.", nenhumaNotificacao: "Nenhuma notificação.", figPublicada: "Figurinha publicada! 🎉", figAprovada: "Figurinha aprovada!", figRecusada: "Figurinha recusada", suaFigurinha: "Sua figurinha", publicadaNoCanalWA: "Publicada no canal do WhatsApp.", verNoCanal: "Ver no canal", publicadaEm: "Publicada", carregandoLogs: "Carregando...", nenhumaSuspeita: "Nenhuma tentativa suspeita.", banirIP: "Banir IP", banirConta: "Banir Conta", banirPor10Anos: "Banir por 10 anos. Motivo:", banido: "Banido!", idioma: "Idioma",
    figurinhasDisponiveis: "Figurinhas disponíveis", nenhumaFigurinhaEncontrada: "Nenhuma figurinha encontrada", tentePesquisar: "Tente pesquisar por outro nome.", sobreTitulo: "Sobre o site", sobreTexto: "Crie e compartilhe figurinhas com áudio com a comunidade.", atualizacoesTitulo: "📢 Registro de atualizações", atualizacoesSubtitulo: "Acompanhe as novidades e melhorias do site.",
    v130Titulo: "🌎 Suporte a vários idiomas", v130Item1: "Adicionado suporte para Português, Inglês e Espanhol.", v130Item2: "Agora você pode trocar o idioma do site usando os botões no topo da página.", v130Item3: "O idioma escolhido fica salvo no seu navegador.",
    v120Titulo: "🚀 Novidades e melhorias", v120Item1: "Adicionado modo claro e escuro.", v120Item2: "Melhorias na navegação.", v120Item3: "Ajustes na experiência do usuário.", versaoAnterior: "Versão anterior", v110Titulo: "✨ Melhorias gerais", v110Item1: "Melhorias na reprodução de áudio.", v110Item2: "Ajustes no visual do site.", primeiraVersao: "Primeira versão", v100Titulo: "🎉 Lançamento oficial", v100Item1: "Primeiro lançamento do site.", v100Item2: "Sistema de figurinhas com áudio.", rodapeCopyright: "© 2026 Figurinhas com áudio"
  },
  en: {
    logo: "🔊 Stickers with audio", navFigurinhas: "Stickers", navSobre: "About", navAtualizacoes: "📢 Updates", moderador: "Moderator", perfil: "Profile", notificacoes: "Notifications", pesquisaPlaceholder: "🔎 Search sticker...", badgeHero: "🔊 STICKERS WITH AUDIO", heroTitulo: "Your favorite stickers in one place", heroSubtitulo: "Listen, create and share stickers with audio.",
    labelNomeUsuario: "Username", labelSenha: "Password", tituloConta_login: "Sign in", tituloConta_cadastro: "Create account", botaoConta_login: "Sign in", botaoConta_cadastro: "Create account", trocarConta_naoTem: "Don't have an account? ", trocarConta_tem: "Already have an account? ", trocarConta_criar: "Create account", trocarConta_entrar: "Sign in", mostrarSenha: "Show password", pararMostrarSenha: "Stop showing", preenchaTudo: "Fill in everything.", aguarde: "Please wait...", contaCriada: "Created! Please sign in.", senhaIncorreta: "Incorrect password.", digiteSenha: "Enter the password.", digiteSenhaModerador: "Enter the moderator password:", sessaoInvalida: "Invalid session.", logado: "Logged in!", entrarModeracao: "Enter moderation", verificando: "Checking...",
    meuPerfil: "My profile", criarFigurinhaBotao: "+ Create Sticker", editarPerfilBotao: "✏️ Edit profile", sairContaBotao: "Sign out", minhasFigurinhas: "My stickers", editarPerfilTitulo: "Edit profile", escolherFoto: "📷 Choose photo", avisoFoto: "Only appears on your profile page.", labelNome: "Name", placeholderNome: "Your name (optional)", labelUsername: "@ (username)", placeholderUsername: "Ex: nicolass", avisoUsername: "Changes your profile link (the old one redirects for 30 days). You can change it once every 7 days.", salvar: "Save", salvando: "Saving...", cancelar: "Cancel", figurinhasAprovadas: "Approved stickers", contaCriadaEm: "Account created on", indisponivel: "Unavailable", carregandoPerfil: "Loading profile...", perfilNaoEncontrado: "Profile not found.", privacidade: "Privacy", figurinhasPrivadas: "Stickers are private.", voltar: "Back", usernameVazio: "Empty username.", max2mb: "Max 2MB.",
    criarTitulo: "Create Sticker", criarSubtitulo: "Paste a public TikTok or Instagram link to create your sticker with audio.", labelTituloFigurinha: "Sticker name (optional)", placeholderTituloFigurinha: "Ex: Funny meme", labelLinkVideo: "TikTok or Instagram link", placeholderLinkVideo: "Paste link here", editarFigurinhaTitulo: "Edit your sticker", editarFigurinhaSubtitulo: "Preview how your video will look before sending.", trechoTitulo: "VIDEO CLIP", labelInicio: "Start", labelDuracao: "Duration", textoEditor: "Choose how the video will fit the sticker format.", botaoPreencher: "Fill", botaoMoverVideo: "↔ Move video", mensagemEditorPadrao: "Choose an option to adjust your video.", labelEnquadramento: "Framing", opcPreencher: "Fill", opcZoom: "Zoom", opcFoco: "Auto focus", opcInteiro: "Full video", labelNivelZoom: "Zoom level:", textoZoom: "Drag to increase or decrease your sticker's zoom.", avisoAutorizacao: "I confirm I created this video or have the creator's permission to use it.", avisoCriar: "Choose the start and duration of the clip you want to turn into a sticker. Duration can be from 1 to 25 seconds, limited by the video's available time. Only public and compatible links may work. The sticker will be pending until moderator approval.", entreComoUsuario: "Sign in as user.", coleLink: "Paste the link.", confirmeAutorizacao: "Confirm authorization.", buscando: "Searching...", buscarVideo: "Search video", carregado: "Loaded!", servidorNaoRetornou: "Server returned no data.", aguardeVideo: "Wait for the video.", analisando: "Analyzing...", focoAplicado: "Focus applied!", falhaUsandoCentro: "Failed. Using center.", videoInteiro: "Full video.", ajusteZoom: "Adjust zoom.", preenchidoAjuste: "Filled. Adjust position.", preenchido: "Filled.", soEmPreencherZoom: "Only in Fill/Zoom.", arraste: "Drag.", concluido: "Done.", moverVideo: "Move video", concluir: "Done", tirarSom: "Mute", ouvirSom: "Unmute", tocar: "Play", pausar: "Pause", naoFoiPossivel: "Could not.", confiraTrecho: "Check the clip.", processando: "Processing...", criandoFigurinha: "Creating your sticker. This can take up to 7 minutes. Don't close the page!", enviadaSucesso: "Sticker sent successfully!", enviarParaFila: "Send to Queue", busqueUmVideo: "Search a video.",
    areaModeradorTitulo: "Moderator area", labelSenhaModerador: "Moderator password", placeholderSenhaModerador: "Enter password", aguardandoAprovacao: "Stickers awaiting approval", sairModeracao: "Leave moderation", verLogs: "🛡️ View Security Logs", logsSeguranca: "Security Logs", logsDescricao: "Intrusion attempts or unauthorized access.", modoManutencao: "🔧 Maintenance Mode", modoManutencaoDescricao: "When enabled, the entire site is blocked for all users. Only the moderator can access.", manutAtivado: "🔧 Enabled", manutDesativado: "✅ Disabled", manutDesativar: "🛑 Disable", manutAtivar: "🚀 Enable", manutAlterando: "Changing...", manutConfirmar: "⚠️ Are you sure you want to enable maintenance mode?\n\nThe entire site will be blocked for all users.", manutVerificarNovamente: "🔄 Check again", verificandoTrintaSeg: "Checking every 30 seconds...",
    motivoRecusaTitulo: "Rejection Reason", motivoRecusaSubtitulo: "Choose a reason or write a custom one.", motivo1: "🎵 Low audio quality", motivo2: "📐 Video out of format", motivo3: "🚫 Inappropriate content", motivo4: "⏱️ Video too long", motivo5: "📷 Low image quality", motivo6: "🔁 Duplicated sticker", motivo7: "©️ Copyright", motivo8: "❓ Not a valid sticker", motivo9: "✏️ Other reason", labelDetalheMotivo: "Extra detail (optional)", placeholderDetalheMotivo: "Ex: The audio is cut at the end", escolhaMotivo: "Choose a reason before confirming.", confirmarRecusa: "Confirm Rejection", recusando: "Rejecting...", motivoSelecionadoPrefix: "✅ Selected reason: ",
    figurinha: "Sticker", carregando: "Loading...", nenhumaFigurinha: "No stickers.", erro: "Error", figurinhasCount: "sticker(s)", aprovada: "approved", recusada: "rejected", pendente: "pending", publicadaNoCanal: "Posted on channel", motivo: "Reason", apagar: "Delete", apagando: "Deleting...", apagarFigurinha: "Delete this sticker?", apagarFigurinhaMod: "Delete Sticker", decididoEm: "Decision", aprovadasPorMim: "Approved by me", recusadasPorMim: "Rejected by me", meuHistorico: "My moderation history", nenhumaAguardando: "No stickers waiting.", aprovar: "Approve", rejeitar: "Reject", marcarPublicada: "Mark as posted", enviarWhats: "Send to my WhatsApp 🔊", aprovadaAguardando: "Approved — waiting for posting.", adicionando: "Adding...", enviado: "Sent ✓", registrando: "Registering...", publicada: "Posted!", adicionei: "Added!", coleLinkPublicacao: "Paste the post link:", linkInvalido: "Invalid link.", nenhumaNotificacao: "No notifications.", figPublicada: "Sticker posted! 🎉", figAprovada: "Sticker approved!", figRecusada: "Sticker rejected", suaFigurinha: "Your sticker", publicadaNoCanalWA: "Posted on the WhatsApp channel.", verNoCanal: "View on channel", publicadaEm: "Posted", carregandoLogs: "Loading...", nenhumaSuspeita: "No suspicious attempts.", banirIP: "Ban IP", banirConta: "Ban Account", banirPor10Anos: "Ban for 10 years. Reason:", banido: "Banned!", idioma: "Language",
    figurinhasDisponiveis: "Available stickers", nenhumaFigurinhaEncontrada: "No stickers found", tentePesquisar: "Try searching for another name.", sobreTitulo: "About the site", sobreTexto: "Create and share stickers with audio with the community.", atualizacoesTitulo: "📢 Update log", atualizacoesSubtitulo: "Follow the news and improvements of the site.",
    v130Titulo: "🌎 Multi-language support", v130Item1: "Added support for Portuguese, English, and Spanish.", v130Item2: "You can now change the site's language using the buttons at the top of the page.", v130Item3: "Your chosen language is saved in your browser.",
    v120Titulo: "🚀 News and improvements", v120Item1: "Added light and dark mode.", v120Item2: "Navigation improvements.", v120Item3: "User experience adjustments.", versaoAnterior: "Previous version", v110Titulo: "✨ General improvements", v110Item1: "Audio playback improvements.", v110Item2: "Site visual adjustments.", primeiraVersao: "First version", v100Titulo: "🎉 Official launch", v100Item1: "First site release.", v100Item2: "Sticker system with audio.", rodapeCopyright: "© 2026 Stickers with audio"
  },
  es: {
    logo: "🔊 Figuritas con audio", navFigurinhas: "Figuritas", navSobre: "Acerca de", navAtualizacoes: "📢 Actualizaciones", moderador: "Moderador", perfil: "Perfil", notificacoes: "Notificaciones", pesquisaPlaceholder: "🔎 Buscar figurita...", badgeHero: "🔊 FIGURITAS CON AUDIO", heroTitulo: "Tus figuritas favoritas en un solo lugar", heroSubtitulo: "Escucha, crea y comparte figuritas con audio.",
    labelNomeUsuario: "Nombre de usuario", labelSenha: "Contraseña", tituloConta_login: "Iniciar sesión", tituloConta_cadastro: "Crear cuenta", botaoConta_login: "Iniciar sesión", botaoConta_cadastro: "Crear cuenta", trocarConta_naoTem: "¿No tienes cuenta? ", trocarConta_tem: "¿Ya tienes cuenta? ", trocarConta_criar: "Crear cuenta", trocarConta_entrar: "Iniciar sesión", mostrarSenha: "Mostrar contraseña", pararMostrarSenha: "Dejar de mostrar", preenchaTudo: "Completa todo.", aguarde: "Espera...", contaCriada: "¡Creada! Inicia sesión.", senhaIncorreta: "Contraseña incorrecta.", digiteSenha: "Ingresa la contraseña.", digiteSenhaModerador: "Ingresa la contraseña del moderador:", sessaoInvalida: "Sesión inválida.", logado: "¡Conectado!", entrarModeracao: "Entrar a moderación", verificando: "Verificando...",
    meuPerfil: "Mi perfil", criarFigurinhaBotao: "+ Crear Figurita", editarPerfilBotao: "✏️ Editar perfil", sairContaBotao: "Cerrar sesión", minhasFigurinhas: "Mis figuritas", editarPerfilTitulo: "Editar perfil", escolherFoto: "📷 Elegir foto", avisoFoto: "Solo aparece en tu página de perfil.", labelNome: "Nombre", placeholderNome: "Tu nombre (opcional)", labelUsername: "@ (nombre de usuario)", placeholderUsername: "Ej: nicolass", avisoUsername: "Cambia el enlace de tu perfil (el antiguo redirige por 30 días). Puedes cambiarlo una vez cada 7 días.", salvar: "Guardar", salvando: "Guardando...", cancelar: "Cancelar", figurinhasAprovadas: "Figuritas aprobadas", contaCriadaEm: "Cuenta creada el", indisponivel: "No disponible", carregandoPerfil: "Cargando perfil...", perfilNaoEncontrado: "Perfil no encontrado.", privacidade: "Privacidad", figurinhasPrivadas: "Las figuritas son privadas.", voltar: "Volver", usernameVazio: "Usuario vacío.", max2mb: "Máx 2MB.",
    criarTitulo: "Crear Figurita", criarSubtitulo: "Pega un enlace público de TikTok o Instagram para crear tu figurita con audio.", labelTituloFigurinha: "Nombre de la figurita (opcional)", placeholderTituloFigurinha: "Ej: Meme divertido", labelLinkVideo: "Enlace de TikTok o Instagram", placeholderLinkVideo: "Pega el enlace aquí", editarFigurinhaTitulo: "Editar tu figurita", editarFigurinhaSubtitulo: "Mira cómo quedará tu video antes de enviar.", trechoTitulo: "FRAGMENTO DEL VIDEO", labelInicio: "Inicio", labelDuracao: "Duración", textoEditor: "Elige cómo se verá el video en el formato de la figurita.", botaoPreencher: "Rellenar", botaoMoverVideo: "↔ Mover video", mensagemEditorPadrao: "Elige una opción para ajustar tu video.", labelEnquadramento: "Encuadre", opcPreencher: "Rellenar", opcZoom: "Zoom", opcFoco: "Enfoque automático", opcInteiro: "Video completo", labelNivelZoom: "Nivel de zoom:", textoZoom: "Arrastra para aumentar o disminuir el zoom de tu figurita.", avisoAutorizacao: "Confirmo que creé este video o tengo autorización del creador para usarlo.", avisoCriar: "Elige el inicio y la duración del fragmento que quieres convertir en figurita. La duración puede ser de 1 a 25 segundos, limitada al tiempo disponible en el video. Solo enlaces públicos y compatibles pueden funcionar. La figurita quedará pendiente hasta la aprobación del moderador.", entreComoUsuario: "Inicia sesión como usuario.", coleLink: "Pega el enlace.", confirmeAutorizacao: "Confirma la autorización.", buscando: "Buscando...", buscarVideo: "Buscar video", carregado: "¡Cargado!", servidorNaoRetornou: "El servidor no devolvió datos.", aguardeVideo: "Espera el video.", analisando: "Analizando...", focoAplicado: "¡Foco aplicado!", falhaUsandoCentro: "Fallo. Usando centro.", videoInteiro: "Video completo.", ajusteZoom: "Ajusta el zoom.", preenchidoAjuste: "Relleno. Ajusta la posición.", preenchido: "Relleno.", soEmPreencherZoom: "Solo en Rellenar/Zoom.", arraste: "Arrastra.", concluido: "Listo.", moverVideo: "Mover video", concluir: "Listo", tirarSom: "Silenciar", ouvirSom: "Activar sonido", tocar: "Reproducir", pausar: "Pausar", naoFoiPossivel: "No fue posible.", confiraTrecho: "Revisa el fragmento.", processando: "Procesando...", criandoFigurinha: "Creando tu figurita. Esto puede tardar hasta 7 minutos. ¡No cierres la página!", enviadaSucesso: "¡Figurita enviada con éxito!", enviarParaFila: "Enviar a la fila", busqueUmVideo: "Busca un video.",
    areaModeradorTitulo: "Área del moderador", labelSenhaModerador: "Contraseña del moderador", placeholderSenhaModerador: "Ingresa la contraseña", aguardandoAprovacao: "Figuritas esperando aprobación", sairModeracao: "Salir de moderación", verLogs: "🛡️ Ver Registros de Seguridad", logsSeguranca: "Registros de Seguridad", logsDescricao: "Intentos de intrusión o accesos no autorizados.", modoManutencao: "🔧 Modo Mantenimiento", modoManutencaoDescricao: "Cuando está activado, todo el sitio queda bloqueado para todos los usuarios. Solo el moderador puede acceder.", manutAtivado: "🔧 Activado", manutDesativado: "✅ Desactivado", manutDesativar: "🛑 Desactivar", manutAtivar: "🚀 Activar", manutAlterando: "Cambiando...", manutConfirmar: "⚠️ ¿Seguro que quieres activar el modo mantenimiento?\n\nTodo el sitio quedará bloqueado para todos los usuarios.", manutVerificarNovamente: "🔄 Verificar de nuevo", verificandoTrintaSeg: "Verificando cada 30 segundos...",
    motivoRecusaTitulo: "Motivo del Rechazo", motivoRecusaSubtitulo: "Elige un motivo o escribe uno personalizado.", motivo1: "🎵 Audio de baja calidad", motivo2: "📐 Video fuera de formato", motivo3: "🚫 Contenido inapropiado", motivo4: "⏱️ Video demasiado largo", motivo5: "📷 Calidad de imagen baja", motivo6: "🔁 Figurita duplicada", motivo7: "©️ Derechos de autor", motivo8: "❓ No es una figurita válida", motivo9: "✏️ Otro motivo", labelDetalheMotivo: "Detalle adicional (opcional)", placeholderDetalheMotivo: "Ej: El audio está cortado al final", escolhaMotivo: "Elige un motivo antes de confirmar.", confirmarRecusa: "Confirmar Rechazo", recusando: "Rechazando...", motivoSelecionadoPrefix: "✅ Motivo seleccionado: ",
    figurinha: "Figurita", carregando: "Cargando...", nenhumaFigurinha: "Ninguna figurita.", erro: "Error", figurinhasCount: "figurita(s)", aprovada: "aprobada", recusada: "rechazada", pendente: "pendiente", publicadaNoCanal: "Publicada en el canal", motivo: "Motivo", apagar: "Borrar", apagando: "Borrando...", apagarFigurinha: "¿Borrar esta figurita?", apagarFigurinhaMod: "Borrar Figurita", decididoEm: "Decisión", aprovadasPorMim: "Aprobadas por mí", recusadasPorMim: "Rechazadas por mí", meuHistorico: "Mi historial de moderación", nenhumaAguardando: "Ninguna figurita esperando.", aprovar: "Aprobar", rejeitar: "Rechazar", marcarPublicada: "Marcar como publicada", enviarWhats: "Enviar a mi WhatsApp 🔊", aprovadaAguardando: "Aprobada — esperando publicación.", adicionando: "Añadiendo...", enviado: "Enviado ✓", registrando: "Registrando...", publicada: "¡Publicada!", adicionei: "¡Añadido!", coleLinkPublicacao: "Pega el enlace de la publicación:", linkInvalido: "Enlace inválido.", nenhumaNotificacao: "Ninguna notificación.", figPublicada: "¡Figurita publicada! 🎉", figAprovada: "¡Figurita aprobada!", figRecusada: "Figurita rechazada", suaFigurinha: "Tu figurita", publicadaNoCanalWA: "Publicada en el canal de WhatsApp.", verNoCanal: "Ver en el canal", publicadaEm: "Publicada", carregandoLogs: "Cargando...", nenhumaSuspeita: "Ningún intento sospechoso.", banirIP: "Banear IP", banirConta: "Banear Cuenta", banirPor10Anos: "Banear por 10 años. Motivo:", banido: "¡Baneado!", idioma: "Idioma",
    figurinhasDisponiveis: "Figuritas disponibles", nenhumaFigurinhaEncontrada: "Ninguna figurita encontrada", tentePesquisar: "Intenta buscar otro nombre.", sobreTitulo: "Acerca del sitio", sobreTexto: "Crea y comparte figuritas con audio con la comunidad.", atualizacoesTitulo: "📢 Registro de actualizaciones", atualizacoesSubtitulo: "Sigue las novedades y mejoras del sitio.",
    v130Titulo: "🌎 Soporte para varios idiomas", v130Item1: "Añadido soporte para Portugués, Inglés y Español.", v130Item2: "Ahora puedes cambiar el idioma del sitio usando los botones en la parte superior de la página.", v130Item3: "El idioma elegido se guarda en tu navegador.",
    v120Titulo: "🚀 Novedades y mejoras", v120Item1: "Añadido modo claro y oscuro.", v120Item2: "Mejoras en la navegación.", v120Item3: "Ajustes en la experiencia del usuario.", versaoAnterior: "Versión anterior", v110Titulo: "✨ Mejoras generales", v110Item1: "Mejoras en la reproducción de audio.", v110Item2: "Ajustes visuales del sitio.", primeiraVersao: "Primera versión", v100Titulo: "🎉 Lanzamiento oficial", v100Item1: "Primer lanzamiento del sitio.", v100Item2: "Sistema de figuritas con audio.", rodapeCopyright: "© 2026 Figuritas con audio"
  }
};

let currentLang = localStorage.getItem("lang") || "pt";
if (!translations[currentLang]) currentLang = "pt";

function t(key) {
  return (translations[currentLang] && translations[currentLang][key]) || key;
}

function applyTranslations() {
  document.querySelectorAll("[data-i18n]").forEach(el => {
    const key = el.getAttribute("data-i18n");
    const txt = t(key);
    if (el.hasAttribute("data-i18n-placeholder") || el.tagName === "INPUT" || el.tagName === "TEXTAREA") {
      el.placeholder = txt;
    } else {
      el.textContent = txt;
    }
  });
  document.documentElement.lang = currentLang === "pt" ? "pt-BR" : currentLang;
}

function setLanguage(lang) {
  if (!translations[lang]) return;
  currentLang = lang;
  localStorage.setItem("lang", lang);
  applyTranslations();
  updateLangButtons();
  try { atualizarConta(); } catch {}
  try { mostrarListaNotificacoes(); } catch {}
  try { atualizarBotaoSomPrevia(); } catch {}
  try { atualizarBotaoReproducaoPrevia(); } catch {}
  try { atualizarModoMover(); } catch {}
  try { if (usuarioAtual?.tipo === "moderador") { carregarPendentes(); carregarHistoricoModeracao(); } } catch {}
  try { if (usuarioAtual?.tipo === "usuario") { carregarMinhasFigurinhas(); } } catch {}
}

function updateLangButtons() {
  document.querySelectorAll("[data-lang]").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-lang") === currentLang);
    btn.setAttribute("aria-pressed", String(btn.getAttribute("data-lang") === currentLang));
  });
}

function criarBotoesIdioma() {}

// ============================================================
// ---------- ESTADO GLOBAL ----------
// ============================================================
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

// ============================================================
// ---------- SISTEMA DE PERSONALIZAÇÃO (SUPABASE) ----------
// ============================================================

async function carregarConfiguracoes() {
  try {
    const { data, error } = await supabase.from('configuracoes').select('*');
    if (error) throw error;
    if (!data) return;

    const cfg = {};
    data.forEach(item => { cfg[item.chave] = item.valor; });

    if (cfg.cor_primaria) {
      document.documentElement.style.setProperty('--primary', cfg.cor_primaria);
      document.documentElement.style.setProperty('--primary-2', cfg.cor_primaria);
    }
    if (cfg.cor_fundo) {
      document.documentElement.style.setProperty('--bg', cfg.cor_fundo);
    }

    if (cfg.texto_hero_titulo && $("tituloHero")) $("tituloHero").textContent = cfg.texto_hero_titulo;
    if (cfg.texto_hero_subtitulo && $("subtituloHero")) $("subtituloHero").textContent = cfg.texto_hero_subtitulo;

    if (cfg.aviso_topo && $("avisoGlobal")) {
      $("avisoGlobal").textContent = cfg.aviso_topo;
      $("avisoGlobal").style.display = "block";
    } else if ($("avisoGlobal")) {
      $("avisoGlobal").style.display = "none";
    }

    if ($("configCorPrimaria")) $("configCorPrimaria").value = cfg.cor_primaria || "#19a85b";
    if ($("configCorFundo")) $("configCorFundo").value = cfg.cor_fundo || "#080b12";
    if ($("configTituloHero")) $("configTituloHero").value = cfg.texto_hero_titulo || "";
    if ($("configSubtituloHero")) $("configSubtituloHero").value = cfg.texto_hero_subtitulo || "";
    if ($("configAvisoTopo")) $("configAvisoTopo").value = cfg.aviso_topo || "";

  } catch (e) {
    console.error("Erro ao carregar configurações:", e.message);
  }
}

async function salvarConfiguracoes() {
  const btn = $("btnSalvarPersonalizacao");
  if (btn) { btn.disabled = true; btn.textContent = "Salvando..."; }
  
  const novasCfg = [
    { chave: 'cor_primaria', valor: $("configCorPrimaria")?.value },
    { chave: 'cor_fundo', valor: $("configCorFundo")?.value },
    { chave: 'texto_hero_titulo', valor: $("configTituloHero")?.value },
    { chave: 'texto_hero_subtitulo', valor: $("configSubtituloHero")?.value },
    { chave: 'aviso_topo', valor: $("configAvisoTopo")?.value }
  ];

  try {
    for (const item of novasCfg) {
      if (!item.valor) continue;
      await supabase.from('configuracoes').upsert(item, { onConflict: 'chave' });
    }
    alert("Configurações salvas com sucesso!");
    await carregarConfiguracoes();
    fecharPainel("painelPersonalizacao");
    abrirPainel("moderacao");
  } catch (e) {
    alert("Erro ao salvar: " + e.message);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "💾 Salvar Alterações"; }
  }
}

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
  l.textContent = currentLang === "en" ? "Terms of use" : currentLang === "es" ? "Términos de uso" : "Termos de uso";
  l.setAttribute("data-i18n", "termosUso");
  r.appendChild(l);
  document.body.appendChild(r);
}

async function verificarManutencao() {
  try {
    const r = await api("/api/manutencao");
    modoManutencaoAtivo = r.ativo;
    const tela = $("telaManutencao");
    if (!tela) return;
    if (modoManutencaoAtivo && usuarioAtual?.tipo !== "moderador") {
      tela.hidden = false;
      document.body.style.overflow = "hidden";
      if ($("tempoManutencao")) $("tempoManutencao").textContent = t("verificandoTrintaSeg");
    } else {
      tela.hidden = true;
      document.body.style.overflow = "";
    }
  } catch (e) { console.error("Erro ao verificar manutenção:", e); }
}

async function carregarStatusManutencaoModerador() {
  if (usuarioAtual?.tipo !== "moderador") return;
  try {
    const r = await api("/api/moderador/manutencao");
    const status = $("statusManutencao"), botao = $("btnAlternarManutencao");
    if (!status || !botao) return;
    if (r.ativo) {
      status.textContent = t("manutAtivado"); status.style.color = "#ff9da8"; botao.textContent = t("manutDesativar");
    } else {
      status.textContent = t("manutDesativado"); status.style.color = "#65d69a"; botao.textContent = t("manutAtivar");
    }
  } catch (e) { console.error(e); }
}

$("btnAlternarManutencao")?.addEventListener("click", async () => {
  const botao = $("btnAlternarManutencao");
  if (botao) { botao.disabled = true; botao.textContent = t("manutAlterando"); }
  try {
    const r = await api("/api/moderador/manutencao");
    const novoEstado = !r.ativo;
    if (novoEstado) {
      if (!confirm(t("manutConfirmar"))) {
        if (botao) { botao.disabled = false; botao.textContent = t("manutAtivar"); }
        return;
      }
    }
    await api("/api/moderador/manutencao", { method: "POST", body: { ativo: novoEstado } });
    await carregarStatusManutencaoModerador();
    await verificarManutencao();
  } catch (e) { alert(e.message); } finally { if (botao) botao.disabled = false; }
});

$("btnVerificarManutencao")?.addEventListener("click", async () => {
  const botao = $("btnVerificarManutencao");
  if (botao) { botao.disabled = true; botao.textContent = t("verificando"); }
  await verificarManutencao();
  if (botao) { botao.disabled = false; botao.textContent = t("manutVerificarNovamente"); }
  if (!modoManutencaoAtivo) location.reload();
});

$("btnSouModerador")?.addEventListener("click", () => {
  fecharPainel("areaConta");
  fecharPainel("perfil");
  fecharPainel("criar");
  abrirPainel("moderacao");

  const form = $("formModerador");
  const pendentes = $("painelPendentes");
  if (form) form.hidden = false;
  if (pendentes) pendentes.hidden = true;

  $("senhaModerador")?.focus();
});

function formatarNomeUsuario(u) {
  const n = String(u || "").replace(/^@/, "").trim();
  return n ? "@" + n.charAt(0).toUpperCase() + n.slice(1) : "@usuario";
}

function formatarDataConta(d) {
  if (!d) return t("indisponivel");
  const dd = new Date(d);
  if (Number.isNaN(dd.getTime())) return t("indisponivel");
  const loc = currentLang === "pt" ? "pt-BR" : currentLang === "en" ? "en-US" : "es-ES";
  return dd.toLocaleDateString(loc);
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
  l1.className = "resumo-perfil-label"; l1.textContent = t("figurinhasAprovadas");
  i1.append(v1, l1);
  const i2 = document.createElement("div");
  i2.className = "resumo-perfil-item";
  const v2 = document.createElement("strong");
  v2.className = "resumo-perfil-valor"; v2.textContent = formatarDataConta(p.created_at);
  const l2 = document.createElement("span");
  l2.className = "resumo-perfil-label"; l2.textContent = t("contaCriadaEm");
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
  l.className = "resumo-perfil-label"; l.textContent = t("contaCriadaEm");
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
  const voltar = document.createElement("button"); voltar.type = "button"; voltar.className = "perfil-publico-voltar"; voltar.textContent = t("voltar");
  voltar.addEventListener("click", () => {
    area.hidden = true; area.replaceChildren();
    const u = new URL(window.location.href); u.searchParams.delete("perfil"); window.history.pushState({}, "", u);
    carregarFigurinhas();
    if (usuarioAtual?.tipo === "usuario") abrirPainel("perfil");
  });
  topo.append(titulo, voltar);
  area.appendChild(topo);
  const c = criarTexto(t("carregandoPerfil"));
  area.appendChild(c);
  try {
    const r = await api(`/api/perfil/${encodeURIComponent(username.replace(/^@/, "").trim())}`);
    const p = r.perfil;
    if (!p) throw new Error(t("perfilNaoEncontrado"));
    titulo.textContent = formatarNomeUsuario(p.username);
    c.remove();
    area.appendChild(criarResumoPerfilPublico(p));
    const tit = document.createElement("h3"); tit.textContent = t("privacidade");
    area.appendChild(tit);
    area.appendChild(criarTexto(t("figurinhasPrivadas"), "perfil-publico-vazio"));
    const url = new URL(window.location.href); url.searchParams.set("perfil", username); window.history.pushState({}, "", url);
    area.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (e) { c.textContent = e.message || t("erro"); }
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

function adicionarEstiloBotaoSom() {
  if ($("estiloBotaoSom")) return;
  const s = document.createElement("style");
  s.id = "estiloBotaoSom";
  s.textContent = `.figurinha-midia{position:relative;width:100%;aspect-ratio:1/1;overflow:hidden;border-radius:14px;background:#080b12}.figurinha-midia video{width:100%;height:100%;display:block;object-fit:cover;background:#080b12}.botao-som-figurinha{position:absolute;right:12px;bottom:12px;z-index:5;width:66px;height:66px;padding:0;border:1px solid rgba(255,255,255,.12);border-radius:50%;background:rgba(0,0,0,.72);display:flex;align-items:center;justify-content:center;cursor:pointer;-webkit-tap-highlight-color:transparent;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);transition:transform .18s ease,background .18s ease}.botao-som-figurinha:active{transform:scale(.91)}.botao-som-figurinha svg{width:65%;height:65%;display:block}.botao-som-figurinha.tocando{background:rgba(0,0,0,.88);box-shadow:0 0 15px rgba(80,228,220,.25)}.duracao-figurinha{display:block;width:100%;margin-top:8px;margin-bottom:4px;text-align:right;color:#aeb7c4;font-size:17px;font-weight:400;line-height:1.3;font-variant-numeric:tabular-nums}.figurinha-midia video::-webkit-media-controls{display:none !important}@media(max-width:480px){.botao-som-figurinha{width:60px;height:60px;right:10px;bottom:10px}.duracao-figurinha{font-size:16px}}`;
  document.head.appendChild(s);
}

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
  i.className = "duracao-figurinha"; i.textContent = t("carregando");
  const a = () => {
    if (Number.isFinite(video.duration) && video.duration > 0) i.textContent = formatarDuracaoVideo(video.duration);
    else i.textContent = "";
  };
  video.addEventListener("loadedmetadata", a);
  video.addEventListener("durationchange", a);
  if (video.readyState >= 1) a();
  return i;
}

function obterDuracaoMaximaTrecho() {
  if (!duracaoOriginal || duracaoOriginal <= 0) return 1;
  return Math.max(1, Math.min(25, duracaoOriginal));
}

function atualizarControlesTrecho() {
  const ini = $("inicioTrecho"), dur = $("duracaoTrecho"), tI = $("textoInicioTrecho"), tD = $("textoDuracaoTrecho");
  const mx = obterDuracaoMaximaTrecho();
  if (ini) { ini.min = "0"; ini.max = String(Math.max(0, duracaoOriginal - 1)); ini.step = "0.1"; ini.value = String(inicioTrecho); }
  if (dur) { dur.min = "1"; dur.max = String(mx); dur.step = "0.1"; dur.value = String(duracaoTrecho); dur.disabled = !duracaoOriginal || duracaoOriginal < 1; }
  if (tI) {
    const labelIni = currentLang === "en" ? "Start" : currentLang === "es" ? "Inicio" : "Início";
    const labelDe = currentLang === "en" ? "of" : currentLang === "es" ? "de" : "de";
    tI.textContent = `${labelIni} ${labelDe} ${formatarTempoTrecho(inicioTrecho)} ${labelDe} ${formatarDuracaoVideo(duracaoOriginal)}`;
  }
  if (tD) {
    const labelDur = currentLang === "en" ? "Duration" : currentLang === "es" ? "Duración" : "Duração";
    const labelMax = currentLang === "en" ? "max" : currentLang === "es" ? "máx" : "máx";
    tD.textContent = `${labelDur} ${labelDe2()} ${formatarDuracaoVideo(duracaoTrecho)} (${labelMax}: ${formatarDuracaoVideo(mx)})`;
  }
}

function labelDe2() { return currentLang === "en" ? "of" : "de"; }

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
  b.textContent = vd.paused ? t("tocar") : t("pausar");
}

function atualizarBotaoSomPrevia() {
  const b = $("btnSomPrevia"), vd = $("videoPrevia");
  if (b) b.textContent = somPreviaAtivado ? t("tirarSom") : t("ouvirSom");
  if (vd) { vd.muted = !somPreviaAtivado; vd.volume = 1; }
}

function alternarSomPrevia() { somPreviaAtivado = !somPreviaAtivado; atualizarBotaoSomPrevia(); }

async function alternarReproducaoPrevia() {
  const vd = $("videoPrevia");
  if (!vd || !tokenVideo) return;
  if (vd.paused) {
    const lim = inicioTrecho + duracaoTrecho;
    if (vd.currentTime < inicioTrecho || vd.currentTime >= lim - 0.05) vd.currentTime = inicioTrecho;
    vd.muted = !somPreviaAtivado; vd.volume = 1;
    try { await vd.play(); } catch { mensagem("mensagemEditor", t("naoFoiPossivel"), true); }
  } else vd.pause();
  atualizarBotaoReproducaoPrevia();
}

function configurarTrechoVideo() {
  const vd = $("videoPrevia"); if (!vd) return;
  vd.addEventListener("loadedmetadata", () => {
    if (Number.isFinite(vd.duration) && vd.duration > 0) {
      duracaoOriginal = vd.duration; inicioTrecho = 0;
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

async function api(url, opt = {}) {
  const c = { ...opt, headers: { ...(opt.headers || {}) } };
  if (c.body && typeof c.body !== "string" && !(c.body instanceof FormData)) {
    c.headers["Content-Type"] = "application/json"; c.body = JSON.stringify(c.body);
  }
  const r = await fetch(url, {
    cache: "no-store",
    credentials: "include",
    ...c
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.erro || d.error || t("erro"));
  return d;
}

function mensagem(id, txt, err = false) {
  const e = $(id); if (!e) return;
  e.textContent = txt; e.style.color = err ? "#ff6b6b" : "#65d69a";
}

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

function atualizarConta() {
  const t1 = $("tituloConta"), b = $("enviarConta"), tr = $("trocarConta");
  if (t1) t1.textContent = modoConta === "login" ? t("tituloConta_login") : t("tituloConta_cadastro");
  if (b) b.textContent = modoConta === "login" ? t("botaoConta_login") : t("botaoConta_cadastro");
  if (tr) {
    tr.replaceChildren(document.createTextNode(modoConta === "login" ? t("trocarConta_naoTem") : t("trocarConta_tem")));
    const a = document.createElement("button");
    a.type = "button"; a.textContent = modoConta === "login" ? t("trocarConta_criar") : t("trocarConta_entrar");
    a.addEventListener("click", () => { modoConta = modoConta === "login" ? "cadastro" : "login"; mensagem("mensagemConta", ""); atualizarConta(); });
    tr.appendChild(a);
  }
}

function criarBotaoMostrarSenhaConta() {
  const s = $("password"); if (!s || $("mostrarSenhaConta")) return;
  const b = document.createElement("button");
  b.id = "mostrarSenhaConta"; b.type = "button"; b.textContent = t("mostrarSenha"); b.setAttribute("aria-pressed", "false");
  b.addEventListener("click", () => {
    const m = s.type === "password";
    s.type = m ? "text" : "password";
    b.textContent = m ? t("pararMostrarSenha") : t("mostrarSenha");
    b.setAttribute("aria-pressed", String(m));
  });
  s.insertAdjacentElement("afterend", b);
}

async function carregarUsuario() {
  let resposta;

  // Primeiro confirma a sessão. Erros ao carregar figurinhas/notificações
  // não podem apagar uma sessão válida.
  try {
    resposta = await api("/api/eu", { cache: "no-store" });
  } catch (erro) {
    console.error("Erro ao verificar a sessão (/api/eu):", erro);
    usuarioAtual = null;
    window.usuarioAtualLocal = null;
    atualizarBotaoModerador();
    atualizarVisibilidadeNotificacoes();
    atualizarBotoesConta();
    return;
  }

  const recebido = resposta?.usuario || null;
  if (recebido) {
    const usernameSalvo = localStorage.getItem("figurinhas_username") || "";
    usuarioAtual = {
      ...recebido,
      username: recebido.username || usernameSalvo || null
    };
  } else {
    usuarioAtual = null;
  }

  window.usuarioAtualLocal = null;
  atualizarBotaoModerador();
  atualizarVisibilidadeNotificacoes();
  atualizarBotoesConta();
  atualizarInterfacePerfil();

  if (!usuarioAtual) return;

  // As tarefas secundárias são independentes da autenticação.
  if (usuarioAtual.tipo === "moderador") {
    if ($("formModerador")) $("formModerador").hidden = true;
    if ($("painelPendentes")) $("painelPendentes").hidden = false;
    abrirPainel("moderacao");
    try { await carregarPendentes(); }
    catch (erro) { console.error("Erro ao carregar pendências:", erro); }
    try { await carregarHistoricoModeracao(); }
    catch (erro) { console.error("Erro ao carregar histórico:", erro); }
    return;
  }

  if ($("linkPerfil")) $("linkPerfil").hidden = false;
  try { await carregarResumoMeuPerfil(); }
  catch (erro) { console.error("Erro ao carregar resumo do perfil:", erro); }
  try { await carregarMinhasFigurinhas(); }
  catch (erro) { console.error("Erro ao carregar figurinhas:", erro); }
  try { await carregarNotificacoes(); }
  catch (erro) { console.error("Erro ao carregar notificações:", erro); }
}

function atualizarInterfacePerfil() {
  const user = usuarioAtual || window.usuarioAtualLocal;
  if (!user) return;

  // O nome de exibição tem prioridade; se estiver vazio, usa o username.
  const nomeFinal = String(
    user.nome_exibicao || user.username || user.nome || ""
  ).replace(/^@/, "").trim();

  const nomePerfil = $("nomePerfil");
  if (nomePerfil) {
    nomePerfil.textContent = nomeFinal
      ? "@" + nomeFinal.charAt(0).toUpperCase() + nomeFinal.slice(1)
      : "@usuario";
  }

  const avatar = $("avatarUsuario");
  if (avatar) {
    if (user.foto_perfil) {
      avatar.style.backgroundImage = `url("${user.foto_perfil}")`;
      avatar.style.backgroundSize = "cover";
      avatar.style.backgroundPosition = "center";
      avatar.textContent = "";
    } else {
      avatar.style.backgroundImage = "none";
      avatar.textContent = nomeFinal ? nomeFinal.charAt(0).toUpperCase() : "?";
    }
  }
}

$("btnEditarPerfil")?.addEventListener("click", async () => {
  // Se a página ainda não terminou de recuperar a sessão, consulta a API agora.
  if (!usuarioAtual) {
    await carregarUsuario();
  }

  if (!usuarioAtual || usuarioAtual.tipo !== "usuario") {
    alert("Não foi possível confirmar sua conta. Atualize a página e tente novamente.");
    return;
  }

  const campoNome = $("nomeExibicao");
  const campoUsername = $("usernameExibicao");
  const avatarEditar = $("avatarEditar");

  if (!campoNome || !campoUsername || !avatarEditar) {
    console.error("Não encontrei os campos do formulário de edição no HTML.");
    alert("O formulário de edição não foi encontrado. Confira se o index.html publicado é o correto.");
    return;
  }

  campoNome.value = usuarioAtual.nome_exibicao || usuarioAtual.nome || "";
  campoUsername.value = String(usuarioAtual.username || "").replace(/^@/, "");

  const username = String(usuarioAtual.username || "").replace(/^@/, "").trim();
  if (usuarioAtual.foto_perfil) {
    avatarEditar.style.backgroundImage = `url("${usuarioAtual.foto_perfil}")`;
    avatarEditar.style.backgroundSize = "cover";
    avatarEditar.style.backgroundPosition = "center";
    avatarEditar.textContent = "";
  } else {
    avatarEditar.style.backgroundImage = "none";
    avatarEditar.textContent = username ? username.charAt(0).toUpperCase() : "N";
  }

  fotoBase64Temp = null;
  fecharPainel("perfil");
  abrirPainel("editarPerfil");
});

$("inputFoto")?.addEventListener("change", (e) => {
  const a = e.target.files[0]; if (!a) return;
  if (a.size > 2 * 1024 * 1024) { alert(t("max2mb")); e.target.value = ""; return; }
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
  if (!un) { alert(t("usernameVazio")); return; }
  b.disabled = true; b.textContent = t("salvando");
  try {
    const r = await api("/api/perfil/editar", { method: "POST", body: { nome_exibicao: ne, username: un, foto_perfil: fotoBase64Temp } });
    usuarioAtual = r.usuario; atualizarInterfacePerfil(); fecharPainel("editarPerfil"); abrirPainel("perfil");
  } catch (err) { alert(err.message); }
  finally { b.disabled = false; b.textContent = t("salvar"); }
});

async function entrarOuCadastrar(e) {
  e.preventDefault();

  const username = $("username")?.value.trim() || "";
  const password = $("password")?.value || "";
  const botao = $("enviarConta");
  const cadastro = modoConta === "cadastro";

  if (!username || !password) {
    mensagem("mensagemConta", "Preencha usuário e senha.", true);
    return;
  }

  if (botao) {
    botao.disabled = true;
    botao.textContent = t("verificando");
  }
  mensagem("mensagemConta", "");

  try {
    // Usa exclusivamente a autenticação do servidor e a tabela profiles.
    const resposta = await api(cadastro ? "/api/cadastro" : "/api/login", {
      method: "POST",
      body: { username: username.replace(/^@/, ""), password }
    });

    // Busca novamente o perfil autenticado para garantir dados atuais.
    const atual = await api("/api/eu", { cache: "no-store" });
    if (!atual.usuario || atual.usuario.tipo !== "usuario") {
      throw new Error("Não foi possível carregar seu perfil após o login.");
    }

    usuarioAtual = {
      ...atual.usuario,
      username: atual.usuario.username || username.replace(/^@/, "").trim()
    };
    localStorage.setItem(
      "figurinhas_username",
      String(usuarioAtual.username || "").replace(/^@/, "").trim()
    );
    window.usuarioAtualLocal = null;

    atualizarBotaoModerador();
    atualizarVisibilidadeNotificacoes();
    atualizarBotoesConta();
    atualizarInterfacePerfil();

    fecharPainel("areaConta");
    fecharPainel("criar");
    fecharPainel("editarPerfil");
    abrirPainel("perfil");

    if ($("password")) $("password").value = "";
    mensagem("mensagemConta", cadastro ? "Conta criada com sucesso!" : "Login realizado com sucesso!");

    await carregarResumoMeuPerfil();
    await carregarMinhasFigurinhas();
    await carregarNotificacoes();

  } catch (erro) {
    console.error("Erro no login/cadastro:", erro);
    mensagem("mensagemConta", erro.message || "Não foi possível entrar.", true);
  } finally {
    if (botao) {
      botao.disabled = false;
      botao.textContent = modoConta === "cadastro" ? t("botaoConta_cadastro") : t("botaoConta_login");
    }
  }
}

async function loginModerador(e) {
  e.preventDefault();

  const campo = $("senhaModerador");
  const botao = $("enviarSenhaModerador") || $("entrarModerador");
  const senha = campo?.value || "";

  if (!senha.trim()) {
    alert(t("digiteSenha"));
    campo?.focus();
    return;
  }

  if (botao) botao.disabled = true;

  try {
    await api("/api/moderador/login", {
      method: "POST",
      body: { password: senha }
    });

    const d = await api("/api/eu", { cache: "no-store" });

    if (d.usuario?.tipo !== "moderador") {
      throw new Error(t("sessaoInvalida"));
    }

    usuarioAtual = d.usuario;
    if (campo) campo.value = "";

    atualizarBotaoModerador();
    atualizarBotoesConta();

    if ($("formModerador")) $("formModerador").hidden = true;
    if ($("painelPendentes")) $("painelPendentes").hidden = false;

    abrirPainel("moderacao");
    await carregarPendentes();
    await carregarHistoricoModeracao();
    await carregarStatusManutencaoModerador();
    await verificarManutencao();
  } catch (erro) {
    console.error("Erro no login do moderador:", erro);
    alert(erro.message || t("senhaIncorreta"));
    campo?.focus();
  } finally {
    if (botao) botao.disabled = false;
  }
}

async function sair() {
  try { 
    window.usuarioAtualLocal = null;
    usuarioAtual = null;
    localStorage.removeItem("figurinhas_username");
    await api("/api/logout", { method: "POST" }).catch(()=>{});
    location.reload(); 
  }
  catch (e) { alert(e.message); }
}

function criarTexto(txt, c) {
  const e = document.createElement("p");
  e.textContent = txt; if (c) e.className = c;
  return e;
}

function pararOutrosVideos(v) {
  document.querySelectorAll(".video-figurinha-publica").forEach(x => {
    if (x !== v) { x.pause(); x.currentTime = 0; const b = x.closest(".figurinha-midia")?.querySelector(".botao-som-figurinha"); b?.classList.remove("tocando"); b?.setAttribute("aria-pressed", "false"); }
  });
}

function criarBotaoSom(video, titulo) {
  const b = document.createElement("button");
  b.type = "button"; b.className = "botao-som-figurinha";
  b.setAttribute("aria-label", `Reproduzir: ${titulo}`);
  b.setAttribute("aria-pressed", "false"); b.title = t("tocar");
  b.innerHTML = `<svg viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14 18H7V30H14L25 39V9L14 18Z" fill="#FFFFFF" stroke="#FFFFFF" stroke-width="1.5" stroke-linejoin="round"/><path d="M31 18C33.5 20 34.5 22.5 34.5 24C34.5 25.5 33.5 28 31 30" stroke="#50E4DC" stroke-width="3" stroke-linecap="round"/><path d="M36 13C40.5 16 42.5 20.5 42.5 24C42.5 27.5 40.5 32 36 35" stroke="#50E4DC" stroke-width="3" stroke-linecap="round"/></svg>`;
  b.addEventListener("click", async () => {
    const ep = video === $("videoPrevia");
    if (video.paused) {
      pararOutrosVideos(video); video.currentTime = 0; video.muted = false; video.volume = 1;
      if (ep) { somPreviaAtivado = true; atualizarBotaoSomPrevia(); }
      try { await video.play(); b.classList.add("tocando"); b.setAttribute("aria-pressed", "true"); b.title = t("pausar"); }
      catch (e) { console.error(e); }
    } else {
      video.pause(); video.currentTime = 0;
      if (ep) { somPreviaAtivado = false; video.muted = true; atualizarBotaoSomPrevia(); }
      b.classList.remove("tocando"); b.setAttribute("aria-pressed", "false"); b.title = t("tocar");
    }
  });
  return b;
}

function criarCard(figurinha, tipo = "publica") {
  const c = document.createElement("article");
  c.className = "figurinha-card card";
  if (tipo === "moderacao") c.classList.add("card-moderacao");
  const tEl = document.createElement("h3");
  tEl.textContent = figurinha.title || figurinha.nome || t("figurinha");
  const vU = figurinha.video_url || figurinha.video;
  const iU = figurinha.image_url || figurinha.imagem;
  const aU = figurinha.audio_url || figurinha.audio;

  if (tipo === "moderacao") {
    c.appendChild(tEl);
    if (vU) {
      const am = document.createElement("div"); am.className = "figurinha-midia";
      const v = document.createElement("video");
      v.src = vU; v.playsInline = true; v.preload = "metadata"; v.controls = false; v.muted = false; v.volume = 1;
      v.poster = iU || ""; v.className = "video-figurinha-publica";
      v.setAttribute("disablepictureinpicture", ""); v.setAttribute("controlslist", "nodownload noplaybackrate");
      am.appendChild(v); am.appendChild(criarBotaoSom(v, tEl.textContent)); c.appendChild(am);
      c.appendChild(criarIndicadorDuracao(v));
    } else if (aU) {
      if (iU) { const i = document.createElement("img"); i.src = iU; i.alt = tEl.textContent; i.style.width = "90px"; i.style.height = "90px"; i.style.objectFit = "contain"; i.style.display = "block"; i.style.margin = "10px auto"; c.appendChild(i); }
      const a = document.createElement("audio"); a.src = aU; a.controls = true; c.appendChild(a);
    } else if (iU) { const i = document.createElement("img"); i.src = iU; i.alt = tEl.textContent; i.style.width = "90px"; i.style.height = "90px"; i.style.objectFit = "contain"; i.style.display = "block"; i.style.margin = "10px auto"; c.appendChild(i); }
  } else if (vU) {
    c.appendChild(tEl);
    const am = document.createElement("div"); am.className = "figurinha-midia";
    const v = document.createElement("video");
    v.src = vU; v.playsInline = true; v.preload = "metadata"; v.controls = false; v.muted = false; v.volume = 1;
    v.poster = iU || ""; v.className = "video-figurinha-publica";
    v.setAttribute("disablepictureinpicture", ""); v.setAttribute("controlslist", "nodownload noplaybackrate");
    am.appendChild(v); am.appendChild(criarBotaoSom(v, tEl.textContent)); c.appendChild(am);
    c.appendChild(criarIndicadorDuracao(v));
  } else {
    c.appendChild(tEl);
    if (iU) { const i = document.createElement("img"); i.src = iU; i.alt = tEl.textContent; c.appendChild(i); }
  }

  if (tipo === "minha") {
    if (figurinha.status === "approved") {
      c.appendChild(criarTexto(t("aprovada"), "status-aprovado"));
      if (figurinha.channel_posted_at) c.appendChild(criarTexto(t("publicadaNoCanal"), "status-aprovado"));
    } else if (figurinha.status === "rejected") {
      c.appendChild(criarTexto(t("recusada"), "status-recusada"));
      if (figurinha.rejection_reason) c.appendChild(criarTexto(`${t("motivo")}: ${figurinha.rejection_reason}`, "motivo-recusa"));
    } else { c.appendChild(criarTexto(t("pendente"), "status-pendente")); }
    if (figurinha.status === "approved" || figurinha.status === "rejected") {
      const apagar = document.createElement("button");
      apagar.type = "button"; apagar.textContent = t("apagar"); apagar.className = "botao-apagar-figurinha";
      apagar.addEventListener("click", async () => {
        if (!confirm(t("apagarFigurinha"))) return;
        apagar.disabled = true; apagar.textContent = t("apagando");
        try {
          await api(`/api/minhas-figurinhas/${encodeURIComponent(figurinha.id)}`, { method: "DELETE" });
          await carregarMinhasFigurinhas(); await carregarNotificacoes(); await carregarResumoMeuPerfil();
        } catch (e) { alert(e.message); apagar.disabled = false; apagar.textContent = t("apagar"); }
      });
      c.appendChild(apagar);
    }
  }

  if (tipo === "moderacao" && (figurinha.status === "approved" || figurinha.status === "rejected")) {
    const btn = document.createElement("button");
    btn.type = "button"; btn.textContent = "🗑️ " + t("apagarFigurinhaMod"); btn.className = "botao-apagar-figurinha"; btn.style.marginTop = "8px";
    btn.addEventListener("click", async () => {
      if (!confirm(`${t("apagarFigurinha")} "${figurinha.title}"?`)) return;
      btn.disabled = true; btn.textContent = t("apagando");
      try {
        await api(`/api/moderador/figurinhas/${encodeURIComponent(figurinha.id)}`, { method: "DELETE" });
        await carregarHistoricoModeracao();
      } catch (e) { alert(e.message); btn.disabled = false; btn.textContent = "🗑️ " + t("apagarFigurinhaMod"); }
    });
    c.appendChild(btn);
  }
  return c;
}

async function carregarFigurinhas() {
  const l = $("lista"), v = $("vazio"), c = $("contador");
  if (!l) return;
  try {
    const r = await api("/api/figurinhas");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    l.replaceChildren();
    if (c) c.textContent = `${f.length} ${t("figurinhasCount")}`;
    if (v) v.hidden = f.length !== 0;
    f.forEach(i => l.appendChild(criarCard(i)));
    filtrarFigurinhas();
  } catch (e) { console.error(e); if (c) c.textContent = t("erro"); }
}

async function carregarMinhasFigurinhas() {
  const l = $("minhasFigurinhas"); if (!l) return;
  try {
    const r = await api("/api/minhas-figurinhas");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    l.replaceChildren();
    if (!f.length) { l.textContent = t("nenhumaFigurinha"); return; }
    f.forEach(i => l.appendChild(criarCard(i, "minha")));
  } catch (e) { l.textContent = e.message; }
}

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
  if (!notificacoesCarregadas.length) { l.appendChild(criarTexto(t("nenhumaNotificacao"), "notificacoes-vazias")); return; }
  const loc = currentLang === "pt" ? "pt-BR" : currentLang === "en" ? "en-US" : "es-ES";
  notificacoesCarregadas.forEach(n => {
    const i = document.createElement("article");
    i.className = "notificacao-item";
    const p = Boolean(n.channel_posted_at), a = n.status === "approved";
    i.classList.add(p || a ? "aprovada" : "recusada");
    const tit = document.createElement("strong");
    tit.textContent = p ? t("figPublicada") : a ? t("figAprovada") : t("figRecusada");
    i.appendChild(tit);
    i.appendChild(criarTexto(n.title || t("suaFigurinha"), "notificacao-titulo"));
    if (p) {
      i.appendChild(criarTexto(t("publicadaNoCanalWA"), "notificacao-mensagem"));
      if (n.channel_post_url) {
        const link = document.createElement("a");
        link.href = n.channel_post_url; link.textContent = t("verNoCanal");
        link.className = "notificacao-link-canal"; link.target = "_blank"; link.rel = "noopener noreferrer";
        i.appendChild(link);
      }
      const d = new Date(n.channel_posted_at);
      if (!Number.isNaN(d.getTime())) i.appendChild(criarTexto(`${t("publicadaEm")}: ${d.toLocaleString(loc)}`, "notificacao-data"));
    } else {
      if (!a && n.rejection_reason) i.appendChild(criarTexto(`${t("motivo")}: ${n.rejection_reason}`, "notificacao-motivo"));
      if (n.reviewed_at) {
        const d = new Date(n.reviewed_at);
        if (!Number.isNaN(d.getTime())) i.appendChild(criarTexto(d.toLocaleString(loc), "notificacao-data"));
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

$("btnVerSeguranca")?.addEventListener("click", async () => {
  const p = $("painelSeguranca"); if (!p) return;
  p.hidden = !p.hidden;
  if (!p.hidden) await carregarLogsSeguranca();
});

async function carregarLogsSeguranca() {
  const l = $("listaLogs"); if (!l) return;
  l.textContent = t("carregandoLogs");
  try {
    const logs = await api("/api/moderador/seguranca/logs");
    l.replaceChildren();
    const ignorar = ["127.0.0.1", "::1", "10.", "192.168.", "172."];
    const filtrados = logs.filter(x => !x.ip || !ignorar.some(p => x.ip.startsWith(p)));
    if (!filtrados.length) { l.textContent = t("nenhumaSuspeita"); return; }
    const loc = currentLang === "pt" ? "pt-BR" : currentLang === "en" ? "en-US" : "es-ES";
    filtrados.forEach(x => {
      const i = document.createElement("div");
      i.style.cssText = "border:1px solid var(--border);padding:10px;border-radius:6px;font-size:12px;";
      const d = new Date(x.criado_em).toLocaleString(loc);
      i.innerHTML = `<div style="color:#ff9da8;font-weight:bold;">${x.acao}</div><div style="color:var(--text-dim);margin:4px 0;">${x.detalhes}</div><div style="color:var(--text-mute);font-size:11px;">IP: ${x.ip} | ${x.username || '?'} | ${d}</div>`;
      const b = document.createElement("div"); b.style.cssText = "margin-top:8px;display:flex;gap:5px;";
      if (x.ip) {
        const bp = document.createElement("button"); bp.textContent = t("banirIP"); bp.style.cssText = "background:#e65a68;color:#fff;border:none;padding:5px 8px;border-radius:4px;font-size:11px;cursor:pointer;";
        bp.onclick = () => banir(x.ip, "ip"); b.appendChild(bp);
      }
      if (x.usuario_id) {
        const bu = document.createElement("button"); bu.textContent = t("banirConta"); bu.style.cssText = "background:#9f3441;color:#fff;border:none;padding:5px 8px;border-radius:4px;font-size:11px;cursor:pointer;";
        bu.onclick = () => banir(x.usuario_id, "usuario"); b.appendChild(bu);
      }
      i.appendChild(b); l.appendChild(i);
    });
  } catch (e) { l.textContent = t("erro") + ": " + e.message; }
}

async function banir(valor, tipo) {
  const m = prompt(t("banirPor10Anos"));
  if (!m) return;
  try {
    await api("/api/moderador/seguranca/banir", { method: "POST", body: { log_id: null, tipo, valor, motivo: m } });
    alert(t("banido")); await carregarLogsSeguranca();
  } catch (e) { alert(e.message); }
}

function alternarVisibilidadeSenha() {
  const s = $("senhaModerador"), b = $("mostrarSenhaModerador");
  if (!s || !b) return;
  const m = s.type === "password";
  s.type = m ? "text" : "password";
  b.textContent = m ? t("pararMostrarSenha") : t("mostrarSenha");
  b.setAttribute("aria-pressed", String(m));
}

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

function alterarZoom(v) { zoomPercent = Math.max(0, Math.min(100, Number(v) || 0)); atualizarZoom(); }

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

async function analisarFocoAutomatico() {
  const v = $("videoPrevia");
  if (!v || !tokenVideo || analisandoFoco) return;
  if (!v.videoWidth || !v.videoHeight) { mensagem("mensagemEditor", t("aguardeVideo"), true); return; }
  analisandoFoco = true;
  const to = v.currentTime, ep = v.paused;
  mensagem("mensagemEditor", t("analisando"));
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
    mensagem("mensagemEditor", t("focoAplicado"));
  } catch (e) {
    posicaoVideo = { x: 50, y: 50 };
    mensagem("mensagemEditor", t("falhaUsandoCentro"), true);
  } finally {
    try { if (Math.abs(v.currentTime - to) > 0.02) { const e = esperarEventoVideo(v, "seeked"); v.currentTime = to; await e; } } catch {}
    if (!ep) v.play().catch(() => {});
    analisandoFoco = false;
    v.style.objectFit = "cover"; v.style.transform = "scale(1)";
    v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
    atualizarModoMover();
  }
}

async function atualizarEnquadramento() {
  const v = $("videoPrevia"), e = $("enquadramento")?.value || "preencher";
  atualizarZoom();
  if (!v || !tokenVideo) return;
  if (e === "inteiro") {
    modoMover = false; posicaoVideo = { x: 50, y: 50 };
    v.style.objectFit = "contain"; v.style.objectPosition = "50% 50%"; v.style.transform = "scale(1)";
    atualizarModoMover(); mensagem("mensagemEditor", t("videoInteiro")); return;
  }
  if (e === "foco") {
    modoMover = false; v.style.objectFit = "cover"; v.style.transform = "scale(1)";
    v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
    atualizarModoMover(); await analisarFocoAutomatico(); return;
  }
  v.style.objectFit = "cover"; v.style.objectPosition = `${posicaoVideo.x}% ${posicaoVideo.y}%`;
  atualizarModoMover(); atualizarZoom();
  if (e === "zoom") mensagem("mensagemEditor", t("ajusteZoom"));
  else mensagem("mensagemEditor", t("preenchidoAjuste"));
}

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
  if ($("btnMoverVideo")) { $("btnMoverVideo").classList.remove("ativo"); $("btnMoverVideo").setAttribute("aria-pressed", "false"); $("btnMoverVideo").textContent = t("moverVideo"); }
  if ($("btnPreencher")) $("btnPreencher").classList.remove("ativo");
  atualizarModoMover();
}

async function buscarVideo(e) {
  e.preventDefault();
  if (!usuarioAtual || usuarioAtual.tipo === "moderador") { mensagem("resultadoLink", t("entreComoUsuario"), true); return; }
  const b = $("importarLink"), u = $("linkVideo")?.value.trim(), a = $("autorizadoVideo")?.checked === true;
  if (!u) { mensagem("resultadoLink", t("coleLink"), true); return; }
  if (!a) { mensagem("resultadoLink", t("confirmeAutorizacao"), true); return; }
  limparEditor();
  if (b) { b.disabled = true; b.textContent = t("buscando"); }
  mensagem("resultadoLink", t("buscando"));
  try {
    const d = await api("/api/preparar-video", { method: "POST", body: { url: u, autorizado: true } });
    if (!d.token || !d.preview_url) throw new Error(t("servidorNaoRetornou"));
    tokenVideo = d.token;
    const v = $("videoPrevia");
    v.crossOrigin = "anonymous"; v.src = d.preview_url;
    v.style.objectFit = "cover"; v.style.objectPosition = "50% 50%"; v.style.transform = "scale(1)";
    v.muted = !somPreviaAtivado; v.volume = 1;
    posicaoVideo = { x: 50, y: 50 }; zoomPercent = 0;
    if ($("enquadramento")) $("enquadramento").value = "preencher";
    if ($("nivelZoom")) $("nivelZoom").value = "0";
    atualizarZoom(); abrirPainel("editorFigurinha");
    if ($("enviarParaFila")) $("enviarParaFila").hidden = false;
    v.load(); atualizarEnquadramento(); atualizarBotaoSomPrevia();
    mensagem("resultadoLink", t("carregado"));
  } catch (err) { mensagem("resultadoLink", err.message, true); limparEditor(); }
  finally { if (b) { b.disabled = false; b.textContent = t("buscarVideo"); } }
}

function preencherVideo() {
  const v = $("videoPrevia"); if (!v || !tokenVideo) return;
  posicaoVideo = { x: 50, y: 50 }; modoMover = false; zoomPercent = 0;
  v.style.objectFit = "cover"; v.style.objectPosition = "50% 50%"; v.style.transform = "scale(1)";
  if ($("enquadramento")) $("enquadramento").value = "preencher";
  atualizarZoom(); atualizarModoMover();
  if ($("btnPreencher")) $("btnPreencher").classList.add("ativo");
  mensagem("mensagemEditor", t("preenchido"));
}

function atualizarModoMover() {
  const a = $("areaPrevia"), b = $("btnMoverVideo"), e = $("enquadramento")?.value || "preencher";
  const m = e !== "inteiro" && e !== "foco";
  if (!m) modoMover = false;
  if (a) a.classList.toggle("modo-mover", modoMover);
  if (b) {
    b.disabled = !tokenVideo || !m;
    b.classList.toggle("ativo", modoMover);
    b.setAttribute("aria-pressed", String(modoMover));
    b.textContent = modoMover ? t("concluir") : t("moverVideo");
  }
}

function alternarMoverVideo() {
  if (!tokenVideo) return;
  const e = $("enquadramento")?.value || "preencher";
  if (e === "inteiro" || e === "foco") { mensagem("mensagemEditor", t("soEmPreencherZoom"), true); return; }
  modoMover = !modoMover; atualizarModoMover();
  mensagem("mensagemEditor", modoMover ? t("arraste") : t("concluido"));
}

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

async function enviarParaFila() {
  if (!tokenVideo) { mensagem("mensagemEditor", t("busqueUmVideo"), true); return; }
  const b = $("enviarParaFila"), tt = $("tituloFigurinha")?.value.trim() || t("figurinha");
  const f = $("enquadramento")?.value || "preencher", a = $("autorizadoVideo")?.checked === true;
  if (!a) { mensagem("mensagemEditor", t("confirmeAutorizacao"), true); return; }
  if (!Number.isFinite(inicioTrecho) || !Number.isFinite(duracaoTrecho) || inicioTrecho < 0 || duracaoTrecho < 1 || duracaoTrecho > 25 || inicioTrecho + duracaoTrecho > duracaoOriginal + 0.05) { mensagem("mensagemEditor", t("confiraTrecho"), true); return; }
  if (b) { b.disabled = true; b.textContent = t("processando"); }
  mensagem("mensagemEditor", t("criandoFigurinha"), true);
  try {
    await api("/api/enviar-para-fila", { method: "POST", body: { token: tokenVideo, title: tt, framing: f, zoom: zoomPercent, start: inicioTrecho, duration: duracaoTrecho, position: { x: posicaoVideo.x, y: posicaoVideo.y }, autorizado: true } });
    mensagem("mensagemEditor", t("enviadaSucesso"));
    limparEditor();
    if ($("formCriar")) $("formCriar").reset();
    await carregarMinhasFigurinhas(); await carregarResumoMeuPerfil();
  } catch (e) { mensagem("mensagemEditor", e.message, true); }
  finally { if (b) { b.disabled = false; b.textContent = t("enviarParaFila"); } }
}

async function carregarPendentes() {
  const l = $("listaPendentes"); if (!l) return;
  try {
    const r = await api("/api/moderador/pendentes");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    l.replaceChildren();
    if (!f.length) { l.textContent = t("nenhumaAguardando"); return; }
    f.forEach(fig => {
      const c = criarCard(fig, "moderacao");
      const b = document.createElement("div"); b.className = "botoes-moderacao";
      if (fig.status === "pending") {
        const ap = document.createElement("button"); ap.type = "button"; ap.textContent = t("aprovar");
        ap.addEventListener("click", () => moderar(fig.id, "aprovar"));
        const rj = document.createElement("button"); rj.type = "button"; rj.textContent = t("rejeitar");
        rj.addEventListener("click", () => moderar(fig.id, "rejeitar"));
        b.append(ap, rj);
      } else if (fig.status === "approved" && !fig.channel_posted_at) {
        const pub = document.createElement("button"); pub.type = "button"; pub.textContent = t("marcarPublicada"); pub.className = "botao-publicada";
        pub.addEventListener("click", () => marcarComoPublicada(fig.id, pub));
        b.appendChild(pub);
        const env = document.createElement("button"); env.type = "button"; env.textContent = t("enviarWhats"); env.className = "botao-publicada";
        env.addEventListener("click", () => enviarFigurinhaParaWhatsApp(fig.id, env));
        b.appendChild(env);
        const av = criarTexto(t("aprovadaAguardando"), "status-pendente");
        c.appendChild(av);
      }
      if (b.children.length) c.appendChild(b);
      l.appendChild(c);
    });
  } catch (e) { l.textContent = e.message; }
}

function criarAreaHistoricoModeracao() {
  const f = $("figurinhas"); if (!f || $("historicoModeracao")) return;
  const a = document.createElement("section"); a.id = "historicoModeracao"; a.hidden = true;
  const t1 = document.createElement("h2"); t1.textContent = t("meuHistorico");
  const ta = document.createElement("h3"); ta.textContent = t("aprovadasPorMim");
  const ap = document.createElement("div"); ap.id = "historicoAprovadas"; ap.className = "grid";
  const tr = document.createElement("h3"); tr.textContent = t("recusadasPorMim");
  const rc = document.createElement("div"); rc.id = "historicoRecusadas"; rc.className = "grid";
  a.append(t1, ta, ap, tr, rc);
  const topo = f.querySelector(".topo");
  if (topo) topo.insertAdjacentElement("afterend", a); else f.prepend(a);
}

async function carregarHistoricoModeracao() {
  if (usuarioAtual?.tipo !== "moderador") return;
  criarAreaHistoricoModeracao();
  const a = $("historicoModeracao"), ap = $("historicoAprovadas"), rc = $("historicoRecusadas");
  if (!a || !ap || !rc) return;
  a.hidden = false; ap.textContent = t("carregando"); rc.textContent = t("carregando");
  try {
    const r = await api("/api/moderador/historico");
    const f = Array.isArray(r) ? r : r.figurinhas || [];
    ap.replaceChildren(); rc.replaceChildren();
    const la = f.filter(i => i.status === "approved");
    const lr = f.filter(i => i.status === "rejected");
    const loc = currentLang === "pt" ? "pt-BR" : currentLang === "en" ? "en-US" : "es-ES";
    function add(l, d, rj = false) {
      if (!l.length) { d.textContent = t("nenhuma"); return; }
      l.forEach(i => {
        const c = criarCard(i, "moderacao");
        c.appendChild(criarTexto(`${t("decididoEm")}: ${i.reviewed_at ? new Date(i.reviewed_at).toLocaleString(loc) : "?"}`, "notificacao-data"));
        if (rj && i.rejection_reason) c.appendChild(criarTexto(`${t("motivo")}: ${i.rejection_reason}`, "motivo-recusa"));
        d.appendChild(c);
      });
    }
    add(la, ap); add(lr, rc, true);
  } catch (e) { ap.textContent = e.message; rc.textContent = e.message; }
}

async function enviarFigurinhaParaWhatsApp(id, b) {
  if (b) { b.disabled = true; b.textContent = t("adicionando"); }
  try {
    const r = await api(`/api/moderador/figurinhas/${encodeURIComponent(id)}/enviar-whatsapp`, { method: "POST" });
    alert(r.mensagem || t("adicionei")); if (b) b.textContent = t("enviado");
  } catch (e) { alert(e.message); if (b) { b.disabled = false; b.textContent = t("enviarWhats"); } }
}

async function marcarComoPublicada(id, b) {
  const l = prompt(t("coleLinkPublicacao"));
  if (l === null) return;
  let u;
  try {
    u = new URL(l.trim());
    if (u.protocol !== "https:" || !["whatsapp.com", "www.whatsapp.com"].includes(u.hostname) || !u.pathname.startsWith("/channel/") || u.pathname.split("/").filter(Boolean).length < 3) throw new Error();
  } catch { alert(t("linkInvalido")); return; }
  if (b) { b.disabled = true; b.textContent = t("registrando"); }
  try {
    const r = await api(`/api/moderador/figurinhas/${encodeURIComponent(id)}/publicada`, { method: "POST", body: { channel_post_url: u.href } });
    alert(r.mensagem || t("publicada"));
    await carregarPendentes(); await carregarFigurinhas();
  } catch (e) { alert(e.message); if (b) { b.disabled = false; b.textContent = t("marcarPublicada"); } }
}

let figurinhaParaRejeitar = null;
let motivoSelecionado = "";

function abrirPainelMotivoRecusa(id) {
  figurinhaParaRejeitar = id;
  motivoSelecionado = "";
  if ($("detalheMotivo")) $("detalheMotivo").value = "";
  if ($("motivoSelecionado")) $("motivoSelecionado").textContent = "";
  document.querySelectorAll(".motivo-opcao").forEach(btn => {
    btn.style.background = ""; btn.style.borderColor = ""; btn.style.color = "";
  });
  abrirPainel("painelMotivoRecusa");
}

document.querySelectorAll(".motivo-opcao").forEach(btn => {
  btn.addEventListener("click", () => {
    motivoSelecionado = btn.getAttribute("data-motivo");
    document.querySelectorAll(".motivo-opcao").forEach(b => {
      b.style.background = ""; b.style.borderColor = ""; b.style.color = "";
    });
    btn.style.background = "rgba(124, 92, 255, 0.2)"; btn.style.borderColor = "var(--primary)"; btn.style.color = "#fff";
    if ($("motivoSelecionado")) {
      $("motivoSelecionado").textContent = `${t("motivoSelecionadoPrefix")}${motivoSelecionado}`;
      $("motivoSelecionado").style.color = "var(--primary-2)";
    }
  });
});

$("fecharMotivoRecusa")?.addEventListener("click", () => { fecharPainel("painelMotivoRecusa"); });
$("cancelarRecusa")?.addEventListener("click", () => { fecharPainel("painelMotivoRecusa"); });

$("confirmarRecusa")?.addEventListener("click", async () => {
  if (!motivoSelecionado) { alert(t("escolhaMotivo")); return; }
  if (!figurinhaParaRejeitar) return;
  const detalhe = $("detalheMotivo")?.value.trim() || "";
  const motivoFinal = detalhe ? `${motivoSelecionado} — ${detalhe}` : motivoSelecionado;
  const botao = $("confirmarRecusa");
  if (botao) { botao.disabled = true; botao.textContent = t("recusando"); }
  try {
    await api(`/api/moderador/figurinhas/${encodeURIComponent(figurinhaParaRejeitar)}/rejeitar`, { method: "POST", body: { reason: motivoFinal } });
    fecharPainel("painelMotivoRecusa");
    await carregarPendentes(); await carregarFigurinhas(); await carregarHistoricoModeracao();
  } catch (erro) { alert(erro.message); }
  finally { if (botao) { botao.disabled = false; botao.textContent = t("confirmarRecusa"); } }
});

async function moderar(id, acao) {
  if (acao === "rejeitar") { abrirPainelMotivoRecusa(id); return; }
  try {
    await api(`/api/moderador/figurinhas/${encodeURIComponent(id)}/aprovar`, { method: "POST" });
    await carregarPendentes(); await carregarFigurinhas(); await carregarHistoricoModeracao();
  } catch (erro) { alert(erro.message); }
}

function filtrarFigurinhas() {
  const c = $("pesquisa"); if (!c) return;
  const tt = c.value.toLowerCase().trim();
  document.querySelectorAll("#lista .figurinha-card").forEach(card => {
    const h = card.querySelector("h3")?.textContent.toLowerCase() || "";
    card.hidden = !h.includes(tt);
  });
}

function inicializarSite() {
  // Registra primeiro os eventos essenciais da conta.
  const botaoEntrarTopo = $("btnEntrar");
  if (botaoEntrarTopo && !botaoEntrarTopo.dataset.contaHandler) {
    botaoEntrarTopo.dataset.contaHandler = "1";
    botaoEntrarTopo.addEventListener("click", () => {
      modoConta = "login";
      atualizarConta();
      fecharPainel("moderacao");
      fecharPainel("criar");
      fecharPainel("perfil");
      fecharPainel("editarPerfil");
      abrirPainel("areaConta");
      $("username")?.focus();
    });
  }

  const formularioConta = $("formConta");
  if (formularioConta && !formularioConta.dataset.loginHandler) {
    formularioConta.dataset.loginHandler = "1";
    formularioConta.addEventListener("submit", entrarOuCadastrar);
  }

  adicionarEstiloBotaoSom(); adicionarLinkTermosUso(); adicionarEstiloPerfilPublico(); criarBotoesIdioma(); applyTranslations();
  atualizarBotaoModerador(); atualizarBotoesConta();
  
  carregarConfiguracoes();

  $("formCriar")?.addEventListener("submit", buscarVideo);
  $("formModerador")?.addEventListener("submit", loginModerador);
  
  
  $("btnModerador")?.addEventListener("click", () => {
    if (usuarioAtual?.tipo !== "moderador") return;
    fecharPainel("areaConta"); fecharPainel("criar"); fecharPainel("perfil"); fecharPainel("editarPerfil"); abrirPainel("moderacao");
    carregarHistoricoModeracao(); carregarStatusManutencaoModerador();
  });

  $("btnAbrirPersonalizacao")?.addEventListener("click", () => {
    fecharPainel("moderacao");
    abrirPainel("painelPersonalizacao");
    carregarConfiguracoes();
  });
  $("fecharPersonalizacao")?.addEventListener("click", () => { fecharPainel("painelPersonalizacao"); abrirPainel("moderacao"); });
  $("btnSalvarPersonalizacao")?.addEventListener("click", salvarConfiguracoes);
  
  $("linkPerfil")?.addEventListener("click", (e) => { e.preventDefault(); abrirPainel("perfil"); carregarMinhasFigurinhas(); });
  $("criarFigurinha")?.addEventListener("click", () => { fecharPainel("perfil"); abrirPainel("criar"); });
  
  $("sairConta")?.addEventListener("click", sair);
  $("sairModerador")?.addEventListener("click", sair);
  $("fecharConta")?.addEventListener("click", () => { fecharPainel("areaConta"); });
  $("fecharCriar")?.addEventListener("click", () => { fecharPainel("criar"); limparEditor(); });
  $("fecharModeracao")?.addEventListener("click", () => { fecharPainel("moderacao"); });
  $("btnNotificacoes")?.addEventListener("click", abrirNotificacoes);
  $("fecharNotificacoes")?.addEventListener("click", () => { fecharPainel("painelNotificacoes"); $("btnNotificacoes")?.setAttribute("aria-expanded", "false"); });
  
  document.body.addEventListener("click", (e) => {
    if (e.target && e.target.id === "mostrarSenhaModerador") {
      alternarVisibilidadeSenha();
    }
  });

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
  
  criarBotaoMostrarSenhaConta(); atualizarConta(); atualizarVisibilidadeNotificacoes();
  atualizarInterfacePerfil();

  atualizarZoom(); atualizarControlesTrecho(); atualizarBotaoReproducaoPrevia(); atualizarBotaoSomPrevia();
  const params = new URLSearchParams(window.location.search);
  const p = params.get("perfil");
  if (p) abrirPerfilPublico(p);

  // O link ?acesso=moderador abre o formulário de senha.
  if (params.get("acesso") === "moderador" && usuarioAtual?.tipo !== "moderador") {
    fecharPainel("areaConta");
    fecharPainel("perfil");
    fecharPainel("criar");
    abrirPainel("moderacao");
    if ($("formModerador")) $("formModerador").hidden = false;
    if ($("painelPendentes")) $("painelPendentes").hidden = true;
    $("senhaModerador")?.focus();
  }

  carregarUsuario().then(async () => {
    if (usuarioAtual?.tipo === "moderador") {
      if ($("formModerador")) $("formModerador").hidden = true;
      if ($("painelPendentes")) $("painelPendentes").hidden = false;
      abrirPainel("moderacao");
      await carregarPendentes();
      await carregarHistoricoModeracao();
      await carregarStatusManutencaoModerador();
    }
    await verificarManutencao();
  });
  carregarFigurinhas();
  setInterval(verificarManutencao, 30000);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", inicializarSite);
} else {
  inicializarSite();
    }
