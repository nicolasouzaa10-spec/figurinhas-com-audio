const express = require("express");
const path = require("path");
const os = require("os");
const fs = require("fs");
const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");
const https = require("https");
const { execFile } = require("child_process");
const { promisify } = require("util");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const execFileAsync = promisify(execFile);

const PORT = process.env.PORT || 3000;
const BUCKET = "stickers";
const MAX_VIDEO_SIZE = 30 * 1024 * 1024;
const MAX_DURATION = 25;
const DRAFT_MINUTES = 1440;

if (
  !process.env.SUPABASE_URL ||
  !process.env.SUPABASE_SECRET_KEY ||
  !process.env.JWT_SECRET ||
  !process.env.MODERATOR_PASSWORD
) {
  throw new Error("Configure as variáveis de ambiente no Render.");
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET precisa ter pelo menos 32 caracteres.");
}

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SECRET_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false
    }
  }
);

const ffmpeg = require("ffmpeg-static");

if (!ffmpeg) {
  throw new Error("FFmpeg não foi encontrado.");
}

app.set("trust proxy", 1);
app.use(express.json({ limit: "5mb" })); // Aumentado para 5mb para suportar fotos em Base64
app.use(express.static(path.join(__dirname, "public")));

// ---------- TERMOS DE USO ----------

app.get("/termos-de-uso", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "termos-de-uso.html"));
});

// ---------- SESSÃO ----------

function criarCookie(res, dados) {
  const token = jwt.sign(
    dados,
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  const secure =
    process.env.NODE_ENV === "production" ||
    process.env.RENDER === "true";

  res.setHeader(
    "Set-Cookie",
    `sessao=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure ? "; Secure" : ""}`
  );
}

function limparCookie(res) {
  const secure =
    process.env.NODE_ENV === "production" ||
    process.env.RENDER === "true";

  res.setHeader(
    "Set-Cookie",
    `sessao=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure ? "; Secure" : ""}`
  );
}

function lerCookie(req) {
  const cookies = (req.headers.cookie || "").split(";");

  const sessao = cookies.find(item =>
    item.trim().startsWith("sessao=")
  );

  return sessao
    ? decodeURIComponent(sessao.trim().slice(7))
    : null;
}

function autenticar(req, res, next) {
  try {
    const token = lerCookie(req);

    if (!token) {
      return res.status(401).json({
        erro: "Faça login para continuar."
      });
    }

    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({
      erro: "Sessão expirada. Entre novamente."
    });
  }
}

function usuarioComum(req, res, next) {
  autenticar(req, res, () => {
    if (req.usuario.tipo !== "usuario") {
      return res.status(403).json({
        erro: "Essa ação é permitida somente para usuários."
      });
    }

    next();
  });
}

function moderador(req, res, next) {
  autenticar(req, res, () => {
    if (req.usuario.tipo !== "moderador") {
      return res.status(403).json({
        erro: "Acesso permitido somente ao moderador."
      });
    }

    next();
  });
}

// ---------- LIMITE DE TENTATIVAS DO MODERADOR ----------

const tentativasModerador = new Map();

function limitarLoginModerador(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress;
  const agora = Date.now();
  const janela = 15 * 60 * 1000;
  const limite = 5;

  let registro = tentativasModerador.get(ip);

  if (!registro || agora - registro.inicio > janela) {
    registro = {
      inicio: agora,
      quantidade: 0
    };
  }

  if (registro.quantidade >= limite) {
    const restante = Math.ceil(
      (janela - (agora - registro.inicio)) / 1000
    );

    return res.status(429).json({
      erro: `Muitas tentativas. Aguarde ${restante} segundos.`
    });
  }

  registro.quantidade++;
  tentativasModerador.set(ip, registro);

  next();
}

// ---------- STORAGE ----------

async function criarUrlAssinada(caminho, validade = 3600) {
  if (!caminho) return null;

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(caminho, validade);

  if (error) throw error;

  return data.signedUrl;
}

async function removerArquivosStorage(caminhos) {
  const arquivos = [...new Set(
    (caminhos || []).filter(caminho =>
      typeof caminho === "string" && caminho.trim()
    )
  )];

  if (!arquivos.length) return;

  const { error } = await supabase.storage
    .from(BUCKET)
    .remove(arquivos);

  if (error) throw error;
}

// ---------- LIMPEZA DE RASCUNHOS EXPIRADOS ----------

async function limparRascunhosExpirados() {
  const agora = new Date().toISOString();

  const { data, error } = await supabase
    .from("video_drafts")
    .select("id, source_path")
    .lt("expires_at", agora)
    .limit(30);

  if (error) {
    console.error("Erro ao localizar rascunhos expirados:", error);
    return;
  }

  for (const rascunho of data || []) {
    try {
      const { error: storageError } = await supabase.storage
        .from(BUCKET)
        .remove([rascunho.source_path]);

      if (storageError) {
        console.error("Erro ao remover rascunho:", storageError);
        continue;
      }

      const { error: deleteError } = await supabase
        .from("video_drafts")
        .delete()
        .eq("id", rascunho.id);

      if (deleteError) {
        console.error("Erro ao excluir registro expirado:", deleteError);
      }
    } catch (erro) {
      console.error("Erro na limpeza de rascunho:", erro);
    }
  }
}

// ---------- VALIDAÇÃO DE IP ----------

function ipPrivado(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split(".").map(Number);

    return (
      p[0] === 0 ||
      p[0] === 10 ||
      p[0] === 127 ||
      p[0] >= 224 ||
      (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 169 && p[1] === 254) ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) ||
      (p[0] === 192 && p[1] === 0 && p[2] === 0) ||
      (p[0] === 192 && p[1] === 0 && p[2] === 2) ||
      (p[0] === 192 && p[1] === 88 && p[2] === 99) ||
      (p[0] === 198 && (p[1] === 18 || p[1] === 19)) ||
      (p[0] === 198 && p[1] === 51 && p[2] === 100) ||
      (p[0] === 203 && p[1] === 0 && p[2] === 113)
    );
  }

  if (net.isIPv6(ip)) {
    const normalizado = ip.toLowerCase();

    if (normalizado.startsWith("::ffff:")) {
      const convertido = normalizado.slice(7);

      if (net.isIPv4(convertido)) {
        return ipPrivado(convertido);
      }

      return true;
    }

    if (
      normalizado === "::" ||
      normalizado === "::1" ||
      normalizado.startsWith("fc") ||
      normalizado.startsWith("fd") ||
      /^fe[89ab]/.test(normalizado) ||
      normalizado.startsWith("2001:db8:")
    ) {
      return true;
    }

    return !/^[23]/.test(normalizado);
  }

  return true;
}

// ---------- VALIDAÇÃO DO DOWNLOAD ----------

async function validarEnderecoDownload(urlTexto) {
  let url;

  try {
    url = new URL(urlTexto);
  } catch {
    throw new Error("Endereço de download inválido.");
  }

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port
  ) {
    throw new Error("Endereço de download inválido.");
  }

  const host = url.hostname.toLowerCase().replace(/\.$/, "");

  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local")
  ) {
    throw new Error("Endereço de download não permitido.");
  }

  if (net.isIP(host)) {
    if (ipPrivado(host)) {
      throw new Error("Endereço de download não permitido.");
    }

    return {
      url,
      endereco: host,
      familia: net.isIP(host)
    };
  }

  const enderecos = await dns.lookup(host, {
    all: true,
    verbatim: true
  });

  if (
    !enderecos.length ||
    enderecos.some(item => ipPrivado(item.address))
  ) {
    throw new Error("Endereço de download não permitido.");
  }

  const escolhido = enderecos.find(item => item.family === 4);

  if (!escolhido) {
    throw new Error("Não foi encontrado um endereço IPv4 válido.");
  }

  return {
    url,
    endereco: escolhido.address,
    familia: escolhido.family
  };
}

// ---------- DOWNLOAD COM IP FIXADO ----------

async function requisicaoSegura(destino) {
  return new Promise((resolve, reject) => {
    const requisicao = https.request(
      {
        hostname: destino.url.hostname,
        port: 443,
        path: destino.url.pathname + destino.url.search,
        method: "GET",
        headers: {
          "User-Agent": "FigurinhasComAudio/1.0"
        },
        servername: destino.url.hostname,
        family: destino.familia,
        autoSelectFamily: false,

        lookup: (hostname, options, callback) => {
          const resultado = {
            address: destino.endereco,
            family: destino.familia
          };

          if (!resultado.address || !resultado.family) {
            return callback(
              new Error("Endereço IP não encontrado.")
            );
          }

          if (options && options.all) {
            return callback(null, [resultado]);
          }

          return callback(
            null,
            resultado.address,
            resultado.family
          );
        }
      },
      resposta => resolve(resposta)
    );

    requisicao.setTimeout(30000, () => {
      requisicao.destroy(
        new Error("Tempo de download esgotado.")
      );
    });

    requisicao.on("error", reject);
    requisicao.end();
  });
}

async function baixarVideoSeguro(urlInicial) {
  let destino = await validarEnderecoDownload(urlInicial);

  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const resposta = await requisicaoSegura(destino);

    if ([301, 302, 303, 307, 308].includes(resposta.statusCode)) {
      const local = resposta.headers.location;

      resposta.resume();

      if (!local) {
        throw new Error("Redirecionamento inválido.");
      }

      destino = await validarEnderecoDownload(
        new URL(local, destino.url).href
      );

      continue;
    }

    if (
      resposta.statusCode < 200 ||
      resposta.statusCode >= 300
    ) {
      resposta.resume();
      throw new Error("Não foi possível baixar o vídeo.");
    }

    const tamanho = Number(
      resposta.headers["content-length"] || 0
    );

    if (tamanho > MAX_VIDEO_SIZE) {
      resposta.destroy();
      throw new Error("O vídeo ultrapassa o limite de 30 MB.");
    }

    const partes = [];
    let total = 0;

    for await (const parte of resposta) {
      total += parte.length;

      if (total > MAX_VIDEO_SIZE) {
        resposta.destroy();
        throw new Error("O vídeo ultrapassa o limite de 30 MB.");
      }

      partes.push(Buffer.from(parte));
    }

    const tipo = String(
      resposta.headers["content-type"] || ""
    ).split(";")[0].trim().toLowerCase();

    return {
      buffer: Buffer.concat(partes),
      tipo
    };
  }

  throw new Error("O vídeo possui muitos redirecionamentos.");
}

// ---------- VALIDAR LINK DO TIKTOK OU INSTAGRAM ----------

function validarLinkSocial(texto) {
  let endereco;

  try {
    endereco = new URL(String(texto || "").trim());
  } catch {
    throw new Error("Link inválido.");
  }

  if (
    endereco.protocol !== "https:" ||
    endereco.username ||
    endereco.password ||
    endereco.port
  ) {
    throw new Error("Use um link HTTPS válido.");
  }

  const host = endereco.hostname
    .toLowerCase()
    .replace(/^www\./, "");

  const hostsTikTok = [
    "tiktok.com",
    "vm.tiktok.com",
    "vt.tiktok.com",
    "m.tiktok.com"
  ];

  const hostsInstagram = [
    "instagram.com",
    "m.instagram.com"
  ];

  const tiktok = hostsTikTok.includes(host);
  const instagram = hostsInstagram.includes(host);

  if (!tiktok && !instagram) {
    throw new Error("Use um link do TikTok ou Instagram.");
  }

  return {
    endereco,
    plataforma: tiktok ? "TikTok" : "Instagram"
  };
}

// ---------- OBTER VÍDEO PELA FASTSAVER ----------

async function obterVideoFastSaver(url) {
  if (!process.env.FASTSAVER_API_KEY) {
    throw new Error("A chave da FastSaver não está configurada no Render.");
  }

  const resposta = await fetch(
    "https://api.fastsaver.io/v1/fetch?url=" +
    encodeURIComponent(url),
    {
      headers: {
        "X-Api-Key": process.env.FASTSAVER_API_KEY
      },
      signal: AbortSignal.timeout(30000)
    }
  );

  const resultado = await resposta.json().catch(() => ({}));

  if (!resposta.ok || resultado.ok !== true) {
    throw new Error(
      "Não foi possível obter esse vídeo. Ele pode estar privado, removido ou indisponível."
    );
  }

  if (
    resultado.type !== "video" ||
    typeof resultado.download_url !== "string"
  ) {
    throw new Error("Esse link não contém um vídeo compatível.");
  }

  return resultado;
}

// ---------- DURAÇÃO DO VÍDEO ----------

async function obterDuracaoVideo(entrada) {
  let saida = "";

  try {
    await execFileAsync(ffmpeg, [
      "-hide_banner",
      "-i",
      entrada
    ]);
  } catch (erro) {
    saida = String(erro.stderr || "");
  }

  const resultado = saida.match(
    /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/
  );

  if (!resultado) {
    throw new Error("Não foi possível identificar a duração do vídeo.");
  }

  const horas = Number(resultado[1]);
  const minutos = Number(resultado[2]);
  const segundos = Number(resultado[3]);

  const duracao =
    horas * 3600 +
    minutos * 60 +
    segundos;

  if (!Number.isFinite(duracao) || duracao <= 0) {
    throw new Error("A duração do vídeo é inválida.");
  }

  return duracao;
}

// ---------- DURAÇÃO DE UM BUFFER ----------

async function obterDuracaoBuffer(buffer) {
  let pasta;

  try {
    pasta = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), "duracao-video-")
    );

    const entrada = path.join(pasta, "video");
    await fs.promises.writeFile(entrada, buffer);

    return await obterDuracaoVideo(entrada);
  } finally {
    if (pasta) {
      await fs.promises.rm(pasta, {
        recursive: true,
        force: true
      });
    }
  }
}

// ---------- PROCESSAMENTO DE VÍDEO ----------

async function processarVideo(
  req,
  buffer,
  titulo,
  enquadramento,
  tipoVideo = "application/octet-stream",
  posicao = { x: 50, y: 50 },
  zoomPercent = 0,
  inicioSegundos = 0,
  duracaoTrecho = 0
) {
  let pasta;
  const caminhosEnviados = [];

  try {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
      throw new Error("O vídeo está vazio ou inválido.");
    }

    if (buffer.length > MAX_VIDEO_SIZE) {
      throw new Error("O vídeo ultrapassa o limite de 30 MB.");
    }

    const sourceHash = crypto
      .createHash("sha256")
      .update(buffer)
      .digest("hex");

    const enquadramentos = [
      "zoom",
      "foco",
      "preencher",
      "inteiro"
    ];

    if (!enquadramentos.includes(enquadramento)) {
      throw new Error("Enquadramento inválido.");
    }

    const x = Number(posicao?.x ?? 50);
    const y = Number(posicao?.y ?? 50);
    const zoom = Number(zoomPercent ?? 0);

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 || x > 100 ||
      y < 0 || y > 100
    ) {
      throw new Error("A posição do vídeo é inválida.");
    }

    if (
      !Number.isFinite(zoom) ||
      zoom < 0 ||
      zoom > 100
    ) {
      throw new Error("O nível de zoom é inválido.");
    }

    pasta = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), "figurinha-")
    );

    const entrada = path.join(pasta, "video");
    const videoCortado = path.join(pasta, "video-cortado.mp4");
    const imagem = path.join(pasta, "imagem.webp");
    const audio = path.join(pasta, "audio.mp3");

    await fs.promises.writeFile(entrada, buffer);

    const duracaoOriginal = await obterDuracaoVideo(entrada);

    const inicio = Number(inicioSegundos);
    const duracao = Number(duracaoTrecho);

    if (
      !Number.isFinite(inicio) ||
      inicio < 0 ||
      inicio >= duracaoOriginal
    ) {
      throw new Error("O início do trecho escolhido é inválido.");
    }

    if (
      !Number.isFinite(duracao) ||
      duracao < 1 ||
      duracao > MAX_DURATION
    ) {
      throw new Error("A duração deve ser entre 1 e 25 segundos.");
    }

    if (inicio + duracao > duracaoOriginal + 0.05) {
      throw new Error(
        "A duração escolhida ultrapassa o tempo restante do vídeo."
      );
    }

    const tituloFinal =
      String(titulo || "").trim().slice(0, 80) || "Figurinha";

    let filtro;

    if (enquadramento === "inteiro") {
      filtro =
        "scale=512:512:force_original_aspect_ratio=decrease," +
        "pad=512:512:(ow-iw)/2:(oh-ih)/2";
    } else {
      const fator = enquadramento === "zoom"
        ? 1 + zoom / 50
        : 1;

      filtro =
        "scale=512:512:force_original_aspect_ratio=increase," +
        `scale=iw*${fator}:ih*${fator},` +
        `crop=512:512:(iw-512)*${x / 100}:(ih-512)*${y / 100}`;
    }

    await execFileAsync(ffmpeg, [
      "-y",
      "-ss", String(inicio),
      "-i", entrada,
      "-t", String(duracao),
      "-map", "0:v:0",
      "-map", "0:a?",
      "-c:v", "libx264",
      "-preset", "veryfast",
      "-crf", "23",
      "-c:a", "aac",
      "-b:a", "128k",
      "-movflags", "+faststart",
      videoCortado
    ]);

    await execFileAsync(ffmpeg, [
      "-y",
      "-ss", String(inicio),
      "-i", entrada,
      "-t", String(duracao),
      "-vf", `fps=12,${filtro}`,
      "-an",
      "-c:v", "libwebp",
      "-quality", "60",
      "-loop", "0",
      imagem
    ]);

    try {
      await execFileAsync(ffmpeg, [
        "-y",
        "-ss", String(inicio),
        "-i", entrada,
        "-t", String(duracao),
        "-map", "0:a:0",
        "-vn",
        "-c:a", "libmp3lame",
        "-q:a", "4",
        audio
      ]);
    } catch {
      throw new Error("Esse vídeo não possui uma faixa de áudio compatível.");
    }

    const identificador = crypto.randomUUID();
    const base = `${req.usuario.id}/${identificador}`;

    const arquivos = [
      {
        caminho: `${base}.mp4`,
        arquivo: await fs.promises.readFile(videoCortado),
        tipo: "video/mp4"
      },
      {
        caminho: `${base}.webp`,
        arquivo: await fs.promises.readFile(imagem),
        tipo: "image/webp"
      },
      {
        caminho: `${base}.mp3`,
        arquivo: await fs.promises.readFile(audio),
        tipo: "audio/mpeg"
      }
    ];

    for (const item of arquivos) {
      const { error } = await supabase.storage
        .from(BUCKET)
        .upload(item.caminho, item.arquivo, {
          contentType: item.tipo,
          upsert: false
        });

      if (error) throw error;

      caminhosEnviados.push(item.caminho);
    }

    const { data, error } = await supabase
      .from("stickers")
      .insert({
        user_id: req.usuario.id,
        title: tituloFinal,
        video_url: arquivos[0].caminho,
        image_url: arquivos[1].caminho,
        audio_url: arquivos[2].caminho,
        duration_seconds: duracao,
        framing: enquadramento,
        source_hash: sourceHash,
        status: "pending"
      })
      .select("id, title, status")
      .single();

    if (error) {
      if (error.code === "23505") {
        const duplicada = new Error(
          "Você já enviou esse vídeo e ele está aguardando aprovação ou já foi aprovado."
        );

        duplicada.status = 409;
        throw duplicada;
      }

      throw error;
    }

    return data;

  } catch (erro) {
    if (caminhosEnviados.length) {
      const { error } = await supabase.storage
        .from(BUCKET)
        .remove(caminhosEnviados);

      if (error) {
        console.error("Erro ao limpar arquivos:", error);
      }
    }

    throw erro;

  } finally {
    if (pasta) {
      await fs.promises.rm(pasta, {
        recursive: true,
        force: true
      });
    }
  }
}

// ---------- CADASTRO ----------

app.post("/api/cadastro", async (req, res) => {
  try {
    let { username, password } = req.body || {};

    username = String(username || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();

    password = String(password || "");

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({
        erro: "Use de 3 a 20 caracteres: letras, números ou _."
      });
    }

    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({
        erro: "A senha precisa ter entre 8 e 128 caracteres."
      });
    }

    const senhaHash = await bcrypt.hash(password, 12);

    const { data, error } = await supabase
      .from("profiles")
      .insert({
        username: "@" + username,
        password_hash: senhaHash
      })
      .select("id, username, nome_exibicao, foto_perfil")
      .single();

    if (error) {
      if (error.code === "23505") {
        return res.status(409).json({
          erro: "Esse nome de usuário já está sendo usado."
        });
      }

      throw error;
    }

    criarCookie(res, {
      id: data.id,
      username: data.username,
      tipo: "usuario"
    });

    res.json({
      mensagem: "Cadastro realizado!",
      usuario: data
    });

  } catch (erro) {
    console.error("Erro no cadastro:", erro);

    res.status(500).json({
      erro: "Não foi possível criar sua conta."
    });
  }
});

// ---------- LOGIN ----------

app.post("/api/login", async (req, res) => {
  try {
    const username = "@" + String(req.body?.username || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();

    const password = String(req.body?.password || "");

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, password_hash, nome_exibicao, foto_perfil")
      .eq("username", username)
      .single();

    if (error || !data) {
      return res.status(401).json({
        erro: "Usuário ou senha incorretos."
      });
    }

    const senhaCorreta = await bcrypt.compare(
      password,
      data.password_hash
    );

    if (!senhaCorreta) {
      return res.status(401).json({
        erro: "Usuário ou senha incorretos."
      });
    }

    criarCookie(res, {
      id: data.id,
      username: data.username,
      tipo: "usuario"
    });

    res.json({
      mensagem: "Login realizado!",
      usuario: {
        id: data.id,
        username: data.username,
        nome_exibicao: data.nome_exibicao,
        foto_perfil: data.foto_perfil
      }
    });

  } catch (erro) {
    console.error("Erro no login:", erro);

    res.status(500).json({
      erro: "Não foi possível entrar."
    });
  }
});

// ---------- LOGIN DO MODERADOR ----------

app.post(
  "/api/moderador/login",
  limitarLoginModerador,
  (req, res) => {
    const senha = String(req.body?.password || "");
    const senhaConfigurada = process.env.MODERATOR_PASSWORD;

    const hashRecebido = crypto
      .createHash("sha256")
      .update(senha)
      .digest();

    const hashCorreto = crypto
      .createHash("sha256")
      .update(senhaConfigurada)
      .digest();

    if (!crypto.timingSafeEqual(hashRecebido, hashCorreto)) {
      return res.status(401).json({
        erro: "Senha do moderador incorreta."
      });
    }

    criarCookie(res, {
      tipo: "moderador"
    });

    res.json({
      mensagem: "Login de moderador realizado!"
    });
  }
);

// ---------- SAIR ----------

app.post("/api/logout", (req, res) => {
  limparCookie(res);

  res.json({
    mensagem: "Você saiu da sua conta."
  });
});

// ---------- USUÁRIO LOGADO ----------

app.get("/api/eu", autenticar, async (req, res) => {
  if (req.usuario.tipo !== "usuario") {
    return res.json({ usuario: req.usuario });
  }

  try {
    // Busca os dados atualizados direto do banco
    const { data, error } = await supabase
      .from("profiles")
      .select("nome_exibicao, foto_perfil")
      .eq("id", req.usuario.id)
      .single();

    if (error) throw error;

    res.json({
      usuario: {
        id: req.usuario.id,
        username: req.usuario.username,
        tipo: req.usuario.tipo,
        nome_exibicao: data?.nome_exibicao || null,
        foto_perfil: data?.foto_perfil || null
      }
    });
  } catch (erro) {
    console.error("Erro ao buscar dados extras do usuário:", erro);
    // Se der erro, retorna o básico para não travar o login
    res.json({ usuario: req.usuario });
  }
});

// ---------- EDITAR PERFIL ----------

app.post("/api/perfil/editar", usuarioComum, async (req, res) => {
  try {
    const { nome_exibicao, username, foto_perfil } = req.body;
    
    // Validação básica
    if (!username) {
      return res.status(400).json({ erro: "O nome de usuário é obrigatório." });
    }

    const novoUsername = "@" + String(username).trim().replace(/^@/, "").toLowerCase();

    if (!/^@[a-z0-9_]{3,20}$/.test(novoUsername)) {
       return res.status(400).json({ erro: "Nome de usuário inválido. Use de 3 a 20 caracteres: letras, números ou _." });
    }

    // Verifica se o novo username já existe (se ele mudou)
    if (novoUsername !== req.usuario.username) {
      const { data: usernameEmUso } = await supabase
        .from("profiles")
        .select("id")
        .eq("username", novoUsername)
        .maybeSingle();

      if (usernameEmUso) {
        return res.status(400).json({ erro: "Este nome de usuário já está em uso." });
      }
    }

    // Atualiza no banco
    const { data, error } = await supabase
      .from("profiles")
      .update({
        username: novoUsername,
        nome_exibicao: String(nome_exibicao || "").trim() || null,
        foto_perfil: foto_perfil // Pode ser null ou Base64
      })
      .eq("id", req.usuario.id)
      .select("id, username, nome_exibicao, foto_perfil")
      .single();

    if (error) throw error;

    // Atualiza o cookie com o novo username
    criarCookie(res, {
      id: data.id,
      username: data.username,
      tipo: "usuario"
    });

    res.json({ 
      sucesso: true,
      usuario: {
        id: data.id,
        username: data.username,
        nome_exibicao: data.nome_exibicao,
        foto_perfil: data.foto_perfil,
        tipo: "usuario"
      }
    });

  } catch (erro) {
    console.error("Erro ao editar perfil:", erro);
    res.status(500).json({ erro: "Erro interno ao salvar o perfil." });
  }
});

// ---------- PERFIL PÚBLICO SEM FIGURINHAS ----------

app.get("/api/perfil/:username", async (req, res) => {
  try {
    const username = "@" + String(req.params.username)
      .replace(/^@/, "")
      .toLowerCase();

    if (!/^@[a-z0-9_]{3,20}$/.test(username)) {
      return res.status(400).json({
        erro: "Nome de usuário inválido."
      });
    }

    const { data: perfil, error } = await supabase
      .from("profiles")
      .select("username, created_at, nome_exibicao, foto_perfil")
      .eq("username", username)
      .maybeSingle();

    if (error) throw error;

    if (!perfil) {
      return res.status(404).json({
        erro: "Perfil não encontrado."
      });
    }

    res.json({
      perfil,
      figurinhas: []
    });

  } catch (erro) {
    console.error("Erro no perfil público:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar o perfil."
    });
  }
});

// ---------- MINHAS FIGURINHAS ----------

app.get("/api/minhas-figurinhas", usuarioComum, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, status, video_url, image_url, audio_url, rejection_reason, reviewed_at, notification_seen_at, channel_posted_at, channel_post_url, created_at")
      .eq("user_id", req.usuario.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    const resultado = await Promise.all(
      (data || []).map(async item => {
        const videoUrl = await criarUrlAssinada(item.video_url);
        const imagemUrl = await criarUrlAssinada(item.image_url);
        const audioUrl = await criarUrlAssinada(item.audio_url);

        return {
          id: item.id,
          nome: item.title,
          title: item.title,
          status: item.status,
          video_url: videoUrl,
          video: videoUrl,
          imagem: imagemUrl,
          image_url: imagemUrl,
          audio: audioUrl,
          audio_url: audioUrl,
          rejection_reason: item.rejection_reason,
          reviewed_at: item.reviewed_at,
          notification_seen_at: item.notification_seen_at,
          channel_posted_at: item.channel_posted_at,
          channel_post_url: item.channel_post_url,
          created_at: item.created_at
        };
      })
    );

    res.json(resultado);

  } catch (erro) {
    console.error("Erro ao carregar minhas figurinhas:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar suas figurinhas."
    });
  }
});

// ---------- EXCLUIR FIGURINHA APROVADA OU REJEITADA ----------

app.delete(
  "/api/minhas-figurinhas/:id",
  usuarioComum,
  async (req, res) => {
    try {
      const { data: figurinha, error: buscaError } = await supabase
        .from("stickers")
        .select("id, video_url, image_url, audio_url")
        .eq("id", req.params.id)
        .eq("user_id", req.usuario.id)
        .in("status", ["approved", "rejected"])
        .maybeSingle();

      if (buscaError) throw buscaError;

      if (!figurinha) {
        return res.status(404).json({
          erro: "Figurinha não encontrada ou não pode ser excluída."
        });
      }

      const { error: jobsError } = await supabase
        .from("whatsapp_delivery_jobs")
        .delete()
        .eq("sticker_id", figurinha.id);

      if (jobsError) throw jobsError;

      const { data: removida, error: deleteError } = await supabase
        .from("stickers")
        .delete()
        .eq("id", figurinha.id)
        .eq("user_id", req.usuario.id)
        .in("status", ["approved", "rejected"])
        .select("id")
        .maybeSingle();

      if (deleteError) throw deleteError;

      if (!removida) {
        return res.status(404).json({
          erro: "A figurinha não pôde ser excluída."
        });
      }

      try {
        await removerArquivosStorage([
          figurinha.video_url,
          figurinha.image_url,
          figurinha.audio_url
        ]);
      } catch (erroStorage) {
        console.error(
          "Erro ao remover arquivos da figurinha:",
          erroStorage
        );
      }

      res.json({
        mensagem: "Figurinha excluída com sucesso!"
      });

    } catch (erro) {
      console.error("Erro ao excluir figurinha:", erro);

      res.status(500).json({
        erro: "Não foi possível excluir a figurinha."
      });
    }
  }
);

// ---------- NOTIFICAÇÕES DO USUÁRIO ----------

app.get("/api/notificacoes", usuarioComum, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, status, rejection_reason, reviewed_at, notification_seen_at, channel_posted_at, channel_post_url")
      .eq("user_id", req.usuario.id)
      .in("status", ["approved", "rejected"])
      .not("reviewed_at", "is", null)
      .order("reviewed_at", { ascending: false });

    if (error) throw error;

    res.json(data || []);

  } catch (erro) {
    console.error("Erro ao carregar notificações:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar as notificações."
    });
  }
});

// ---------- MARCAR NOTIFICAÇÕES COMO VISUALIZADAS ----------

app.post(
  "/api/notificacoes/visualizadas",
  usuarioComum,
  async (req, res) => {
    try {
      const { error } = await supabase
        .from("stickers")
        .update({
          notification_seen_at: new Date().toISOString()
        })
        .eq("user_id", req.usuario.id)
        .in("status", ["approved", "rejected"])
        .not("reviewed_at", "is", null)
        .is("notification_seen_at", null);

      if (error) throw error;

      res.json({
        mensagem: "Notificações visualizadas."
      });

    } catch (erro) {
      console.error("Erro ao marcar notificações:", erro);

      res.status(500).json({
        erro: "Não foi possível atualizar as notificações."
      });
    }
  }
);

// ---------- PREPARAR VÍDEO PARA EDIÇÃO ----------

app.post("/api/preparar-video", usuarioComum, async (req, res) => {
  let caminhoEnviado = null;
  let rascunhoCriado = false;
  let token = null;

  try {
    if (req.body?.autorizado !== true) {
      return res.status(400).json({
        erro: "Confirme que você tem autorização para usar este vídeo."
      });
    }

    await limparRascunhosExpirados();

    const { endereco, plataforma } = validarLinkSocial(req.body?.url);
    const resultado = await obterVideoFastSaver(endereco.href);

    const download = await baixarVideoSeguro(resultado.download_url);

    const tiposPermitidos = [
      "video/mp4",
      "video/quicktime",
      "video/webm",
      "application/octet-stream"
    ];

    const tipoVideo = tiposPermitidos.includes(download.tipo)
      ? download.tipo
      : "application/octet-stream";

    const duracaoOriginal = await obterDuracaoBuffer(download.buffer);

    if (duracaoOriginal < 1) {
      throw new Error("O vídeo precisa ter pelo menos 1 segundo.");
    }

    token = crypto.randomUUID();

    caminhoEnviado =
      `drafts/${req.usuario.id}/${token}.source`;

    const { error: uploadError } = await supabase.storage
      .from(BUCKET)
      .upload(caminhoEnviado, download.buffer, {
        contentType: tipoVideo,
        upsert: false
      });

    if (uploadError) throw uploadError;

    const expiracao = new Date(
      Date.now() + DRAFT_MINUTES * 60 * 1000
    ).toISOString();

    const { error: insertError } = await supabase
      .from("video_drafts")
      .insert({
        id: token,
        user_id: req.usuario.id,
        source_path: caminhoEnviado,
        source_type: tipoVideo,
        status: "ready",
        expires_at: expiracao
      });

    if (insertError) throw insertError;

    rascunhoCriado = true;

    const previewUrl = await criarUrlAssinada(
      caminhoEnviado,
      DRAFT_MINUTES * 60
    );

    res.json({
      token,
      preview_url: previewUrl,
      duration_seconds: duracaoOriginal,
      max_duration: Math.min(MAX_DURATION, duracaoOriginal),
      plataforma,
      mensagem: "Vídeo pronto para edição. Você tem 24 horas para finalizar."
    });

  } catch (erro) {
    console.error("Erro ao preparar vídeo:", erro);

    if (rascunhoCriado && token) {
      const { error: deleteError } = await supabase
        .from("video_drafts")
        .delete()
        .eq("id", token)
        .eq("user_id", req.usuario.id);

      if (deleteError) {
        console.error("Erro ao remover registro de rascunho:", deleteError);
      }
    }

    if (caminhoEnviado) {
      const { error: removeError } = await supabase.storage
        .from(BUCKET)
        .remove([caminhoEnviado]);

      if (removeError) {
        console.error("Erro ao remover arquivo de rascunho:", removeError);
      }
    }

    res.status(400).json({
      erro: erro.message || "Não foi possível preparar o vídeo."
    });
  }
});

// ---------- ENVIAR VÍDEO EDITADO PARA A FILA ----------

app.post("/api/enviar-para-fila", usuarioComum, async (req, res) => {
  let rascunho = null;

  try {
    if (req.body?.autorizado !== true) {
      return res.status(400).json({
        erro: "Confirme que você tem autorização para usar este vídeo."
      });
    }

    const token = String(req.body?.token || "").trim();

    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)
    ) {
      return res.status(400).json({
        erro: "Rascunho inválido. Busque o vídeo novamente."
      });
    }

    const titulo = String(req.body?.title || "")
      .trim()
      .slice(0, 80) || "Figurinha";

    const enquadramento = String(
      req.body?.framing || "preencher"
    );

    if (!["preencher", "zoom", "foco", "inteiro"].includes(enquadramento)) {
      return res.status(400).json({
        erro: "Enquadramento inválido."
      });
    }

    const x = Number(req.body?.position?.x ?? 50);
    const y = Number(req.body?.position?.y ?? 50);
    const zoom = Number(req.body?.zoom ?? 0);

    const inicio = Number(req.body?.start ?? 0);
    const duracao = Number(req.body?.duration ?? 0);

    if (
      !Number.isFinite(inicio) ||
      inicio < 0
    ) {
      return res.status(400).json({
        erro: "O início do trecho é inválido."
      });
    }

    if (
      !Number.isFinite(duracao) ||
      duracao < 1 ||
      duracao > MAX_DURATION
    ) {
      return res.status(400).json({
        erro: "A duração deve ser entre 1 e 25 segundos."
      });
    }

    if (
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 || x > 100 ||
      y < 0 || y > 100
    ) {
      return res.status(400).json({
        erro: "A posição escolhida é inválida."
      });
    }

    if (
      !Number.isFinite(zoom) ||
      zoom < 0 ||
      zoom > 100
    ) {
      return res.status(400).json({
        erro: "O nível de zoom é inválido."
      });
    }

    const posicao = { x, y };
    const agora = new Date().toISOString();

    const { data, error } = await supabase
      .from("video_drafts")
      .update({ status: "processing" })
      .eq("id", token)
      .eq("user_id", req.usuario.id)
      .eq("status", "ready")
      .gt("expires_at", agora)
      .select("id, source_path, source_type")
      .maybeSingle();

    if (error) throw error;

    if (!data) {
      return res.status(410).json({
        erro: "Esse vídeo expirou ou já foi enviado. Busque o link novamente."
      });
    }

    rascunho = data;

    const { data: arquivo, error: downloadError } = await supabase.storage
      .from(BUCKET)
      .download(rascunho.source_path);

    if (downloadError || !arquivo) {
      throw new Error("Não foi possível recuperar o vídeo preparado.");
    }

    const buffer = Buffer.from(await arquivo.arrayBuffer());

    if (!buffer.length || buffer.length > MAX_VIDEO_SIZE) {
      throw new Error("O vídeo está vazio ou ultrapassa o limite de 30 MB.");
    }

    const figurinha = await processarVideo(
      req,
      buffer,
      titulo,
      enquadramento,
      rascunho.source_type,
      posicao,
      zoom,
      inicio,
      duracao
    );

    const { error: removeError } = await supabase.storage
      .from(BUCKET)
      .remove([rascunho.source_path]);

    if (removeError) {
      console.error("Erro ao remover arquivo temporário:", removeError);
    }

    const { error: deleteError } = await supabase
      .from("video_drafts")
      .delete()
      .eq("id", rascunho.id)
      .eq("user_id", req.usuario.id);

    if (deleteError) {
      console.error("Erro ao remover registro temporário:", deleteError);
    }

    res.json({
      mensagem: "Figurinha enviada para aprovação!",
      figurinha
    });

  } catch (erro) {
    console.error("Erro ao enviar para fila:", erro);

    if (rascunho) {
      const { error } = await supabase
        .from("video_drafts")
        .update({ status: "ready" })
        .eq("id", rascunho.id)
        .eq("user_id", req.usuario.id)
        .eq("status", "processing")
        .gt("expires_at", new Date().toISOString());

      if (error) {
        console.error("Erro ao liberar rascunho:", error);
      }
    }

    res.status(erro.status || 400).json({
      erro: erro.message || "Não foi possível enviar a figurinha."
    });
  }
});

// ---------- FIGURINHAS PÚBLICAS DESATIVADAS ----------

app.get("/api/figurinhas", (req, res) => {
  res.json([]);
});

// ---------- MODERAÇÃO ----------

app.get("/api/moderador/pendentes", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, status, video_url, image_url, audio_url, created_at, channel_posted_at")
      .or("status.eq.pending,and(status.eq.approved,channel_posted_at.is.null)")
      .order("created_at", { ascending: true });

    if (error) throw error;

    const resultado = await Promise.all(
      (data || []).map(async item => ({
        ...item,
        video_url: await criarUrlAssinada(item.video_url),
        image_url: await criarUrlAssinada(item.image_url),
        audio_url: await criarUrlAssinada(item.audio_url)
      }))
    );

    res.json(resultado);

  } catch (erro) {
    console.error("Erro na moderação:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar as figurinhas pendentes."
    });
  }
});

// ---------- HISTÓRICO DA MODERAÇÃO ----------

app.get("/api/moderador/historico", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, status, video_url, image_url, audio_url, rejection_reason, reviewed_at, created_at")
      .in("status", ["approved", "rejected"])
      .not("reviewed_at", "is", null)
      .order("reviewed_at", { ascending: false });

    if (error) throw error;

    const resultado = await Promise.all(
      (data || []).map(async item => ({
        ...item,
        video_url: await criarUrlAssinada(item.video_url),
        image_url: await criarUrlAssinada(item.image_url),
        audio_url: await criarUrlAssinada(item.audio_url)
      }))
    );

    res.json(resultado);

  } catch (erro) {
    console.error("Erro ao carregar histórico da moderação:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar o histórico."
    });
  }
});

// ---------- APROVAR ----------

app.post(
  "/api/moderador/figurinhas/:id/aprovar",
  moderador,
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("stickers")
        .update({
          status: "approved",
          reviewed_at: new Date().toISOString(),
          notification_seen_at: null,
          rejection_reason: null,
          channel_posted_at: null
        })
        .eq("id", req.params.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({
          erro: "Figurinha não encontrada ou já analisada."
        });
      }

      res.json({
        mensagem: "Figurinha aprovada!"
      });

    } catch (erro) {
      console.error("Erro ao aprovar:", erro);

      res.status(500).json({
        erro: "Não foi possível aprovar."
      });
    }
  }
);

// ---------- MARCAR COMO PUBLICADA NO CANAL ----------

app.post(
  "/api/moderador/figurinhas/:id/publicada",
  moderador,
  async (req, res) => {
    try {
      const linkInformado = String(req.body?.channel_post_url || "").trim();
      let linkPublicacao;

      try {
        linkPublicacao = new URL(linkInformado);

        if (
          linkPublicacao.protocol !== "https:" ||
          !["whatsapp.com", "www.whatsapp.com"].includes(linkPublicacao.hostname) ||
          !linkPublicacao.pathname.startsWith("/channel/") ||
          linkPublicacao.pathname.split("/").filter(Boolean).length < 3
        ) {
          throw new Error("Link inválido");
        }
      } catch {
        return res.status(400).json({
          erro: "Informe o link de uma publicação específica do canal."
        });
      }

      const horario = new Date().toISOString();

      const { data, error } = await supabase
        .from("stickers")
        .update({
          channel_posted_at: horario,
          channel_post_url: linkPublicacao.href,
          notification_seen_at: null
        })
        .eq("id", req.params.id)
        .eq("status", "approved")
        .is("channel_posted_at", null)
        .select("id, title, channel_posted_at, channel_post_url")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({
          erro: "Figurinha não encontrada, não aprovada ou já marcada como publicada."
        });
      }

      res.json({
        mensagem: "Figurinha marcada como publicada no canal!",
        figurinha: {
          id: data.id,
          title: data.title,
          channel_posted_at: data.channel_posted_at,
          channel_post_url: data.channel_post_url
        }
      });

    } catch (erro) {
      console.error("Erro ao marcar publicação no canal:", erro);

      res.status(500).json({
        erro: "Não foi possível registrar a publicação."
      });
    }
  }
);

// ---------- ENVIO DE FIGURINHAS PARA O WHATSAPP ----------

function autenticarBotWhatsApp(req, res, next) {
  const esperado = process.env.WHATSAPP_BOT_TOKEN;
  const recebido = String(req.get("authorization") || "")
    .replace(/^Bearer\s+/i, "");

  if (!esperado) {
    return res.status(503).json({
      erro: "Token do bot não configurado no servidor."
    });
  }

  const a = Buffer.from(esperado);
  const b = Buffer.from(recebido);

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({
      erro: "Não autorizado."
    });
  }

  next();
}

app.post(
  "/api/moderador/figurinhas/:id/enviar-whatsapp",
  moderador,
  async (req, res) => {
    try {
      const { data: figurinha, error: erroFigurinha } = await supabase
        .from("stickers")
        .select("id, title, status")
        .eq("id", req.params.id)
        .eq("status", "approved")
        .maybeSingle();

      if (erroFigurinha) throw erroFigurinha;

      if (!figurinha) {
        return res.status(404).json({
          erro: "Figurinha não encontrada ou não aprovada."
        });
      }

      const { data: existente, error: erroExistente } = await supabase
        .from("whatsapp_delivery_jobs")
        .select("id, status")
        .eq("sticker_id", figurinha.id)
        .in("status", ["pending", "processing"])
        .limit(1)
        .maybeSingle();

      if (erroExistente) throw erroExistente;

      if (existente) {
        return res.status(409).json({
          erro: "Esta figurinha já está aguardando envio."
        });
      }

      const { data: pedido, error: erroPedido } = await supabase
        .from("whatsapp_delivery_jobs")
        .insert({ sticker_id: figurinha.id })
        .select("id")
        .single();

      if (erroPedido) throw erroPedido;

      res.json({
        mensagem: "Figurinha adicionada à fila de envio para o WhatsApp!",
        pedido: pedido.id
      });
    } catch (erro) {
      console.error("Erro ao criar envio para WhatsApp:", erro);
      res.status(500).json({
        erro: "Não foi possível solicitar o envio."
      });
    }
  }
);

app.get(
  "/api/bot/whatsapp-fila",
  autenticarBotWhatsApp,
  async (req, res) => {
    let pedidoId = null;

    try {
      const { data: pedidos, error: erroFila } = await supabase
        .rpc("claim_whatsapp_delivery_job");

      if (erroFila) throw erroFila;

      const pedido = Array.isArray(pedidos) ? pedidos[0] : null;

      if (!pedido) {
        return res.json({ job: null });
      }

      pedidoId = pedido.id;

      const { data: figurinha, error: erroFigurinha } = await supabase
        .from("stickers")
        .select("id, title, image_url, audio_url, status")
        .eq("id", pedido.sticker_id)
        .maybeSingle();

      if (erroFigurinha) throw erroFigurinha;

      if (!figurinha || figurinha.status !== "approved") {
        await supabase
          .from("whatsapp_delivery_jobs")
          .update({
            status: "failed",
            processed_at: new Date().toISOString(),
            locked_at: null,
            error: "Figurinha não encontrada ou não aprovada."
          })
          .eq("id", pedido.id);

        return res.json({ job: null });
      }

      res.json({
        job: {
          id: pedido.id,
          sticker_id: figurinha.id,
          title: figurinha.title,
          image_url: await criarUrlAssinada(figurinha.image_url, 900),
          audio_url: figurinha.audio_url
            ? await criarUrlAssinada(figurinha.audio_url, 900)
            : null
        }
      });
    } catch (erro) {
      console.error("Erro ao buscar fila do WhatsApp:", erro);

      if (pedidoId) {
        await supabase
          .from("whatsapp_delivery_jobs")
          .update({
            status: "failed",
            processed_at: new Date().toISOString(),
            locked_at: null,
            error: "Falha ao preparar os arquivos para envio."
          })
          .eq("id", pedidoId);
      }

      res.status(500).json({
        erro: "Não foi possível consultar a fila."
      });
    }
  }
);

app.post(
  "/api/bot/whatsapp-fila/:id/concluir",
  autenticarBotWhatsApp,
  async (req, res) => {
    try {
      if (typeof req.body?.success !== "boolean") {
        return res.status(400).json({
          erro: "Informe o resultado do envio."
        });
      }

      const sucesso = req.body.success;
      const atualizacao = {
        status: sucesso ? "sent" : "failed",
        processed_at: new Date().toISOString(),
        locked_at: null,
        error: sucesso
          ? null
          : String(
              req.body.error ||
              "O bot não conseguiu enviar a figurinha."
            ).slice(0, 500)
      };

      const { data, error } = await supabase
        .from("whatsapp_delivery_jobs")
        .update(atualizacao)
        .eq("id", req.params.id)
        .eq("status", "processing")
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({
          erro: "Pedido não encontrado ou já concluído."
        });
      }

      res.json({
        mensagem: sucesso ? "Envio confirmado." : "Falha registrada."
      });
    } catch (erro) {
      console.error("Erro ao concluir envio do WhatsApp:", erro);
      res.status(500).json({
        erro: "Não foi possível registrar o resultado."
      });
    }
  }
);

// ---------- REJEITAR ----------

app.post(
  "/api/moderador/figurinhas/:id/rejeitar",
  moderador,
  async (req, res) => {
    try {
      const motivo = String(req.body?.reason || "")
        .trim()
        .slice(0, 500);

      if (!motivo) {
        return res.status(400).json({
          erro: "Informe o motivo da recusa."
        });
      }

      const { data, error } = await supabase
        .from("stickers")
        .update({
          status: "rejected",
          rejection_reason: motivo,
          reviewed_at: new Date().toISOString(),
          notification_seen_at: null
        })
        .eq("id", req.params.id)
        .eq("status", "pending")
        .select("id")
        .maybeSingle();

      if (error) throw error;

      if (!data) {
        return res.status(404).json({
          erro: "Figurinha não encontrada ou já analisada."
        });
      }

      res.json({
        mensagem: "Figurinha rejeitada."
      });

    } catch (erro) {
      console.error("Erro ao rejeitar:", erro);

      res.status(500).json({
        erro: "Não foi possível rejeitar."
      });
    }
  }
);

// ---------- ERROS ----------

app.use((erro, req, res, next) => {
  console.error("Erro no servidor:", erro.message);

  if (res.headersSent) {
    return next(erro);
  }

  res.status(400).json({
    erro: erro.message || "Ocorreu um erro."
  });
});

// ---------- INICIAR SERVIDOR ----------

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Figurinhas com áudio rodando na porta ${PORT}`);
});
