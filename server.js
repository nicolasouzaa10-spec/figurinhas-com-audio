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
const youtubedl = require("youtube-dl-exec");

const app = express();
const execFileAsync = promisify(execFile);

// ---------- CORS PARA O FRONTEND CLOUDFLARE ----------
// A API usa cookies de sessão em requisições feitas pelo site.
const ORIGEM_FRONTEND = "https://nicolasfigurinhas.pages.dev";
app.use((req, res, next) => {
  const origem = req.headers.origin;
  if (origem === ORIGEM_FRONTEND) {
    res.setHeader("Access-Control-Allow-Origin", ORIGEM_FRONTEND);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  }

  if (req.method === "OPTIONS") {
    if (origem !== ORIGEM_FRONTEND) {
      return res.status(403).end();
    }
    return res.status(204).end();
  }
  next();
});

const PORT = process.env.PORT || 3000;
const BUCKET = "stickers";
const MAX_VIDEO_SIZE = 30 * 1024 * 1024;
const MAX_DURATION = 25;
const DRAFT_MINUTES = 1440;

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SECRET_KEY || !process.env.JWT_SECRET || !process.env.MODERATOR_PASSWORD) {
  throw new Error("Configure as variáveis de ambiente no Render.");
}

if (process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET precisa ter pelo menos 32 caracteres.");
}

const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false }
});

const ffmpeg = require("ffmpeg-static");
if (!ffmpeg) throw new Error("FFmpeg não foi encontrado.");

app.set("trust proxy", 1);
app.use(express.json({ limit: "5mb" }));
app.use(express.static(path.join(__dirname, "public")));

// ---------- SEGURANÇA E AUDITORIA ----------

async function registrarLog(req, acao, detalhes, usuario = null) {
  try {
    const ip = req.ip || req.socket.remoteAddress;
    const userAgent = req.headers['user-agent'] || 'Desconhecido';
    let userId = null, userNome = null;
    if (usuario) { userId = usuario.id; userNome = usuario.username; }
    else if (req.usuario) { userId = req.usuario.id; userNome = req.usuario.username || 'Moderador'; }
    await supabase.from("logs_seguranca").insert({ ip, user_agent: userAgent, usuario_id: userId, username: userNome, acao, detalhes });
  } catch (erro) { console.error("Falha ao registrar log:", erro); }
}

async function verificarBanimento(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress;
  const agora = new Date().toISOString();
  try {
    const { data: banIp } = await supabase.from("banimentos").select("id").eq("ip", ip).gt("banido_ate", agora).maybeSingle();
    if (banIp) return res.status(403).json({ erro: "IP banido." });
    const token = lerCookie(req);
    if (token) {
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        if (decoded.id) {
          const { data: banUser } = await supabase.from("banimentos").select("id").eq("usuario_id", decoded.id).gt("banido_ate", agora).maybeSingle();
          if (banUser) { limparCookie(res); return res.status(403).json({ erro: "Conta banida." }); }
        }
      } catch (e) {}
    }
    next();
  } catch (erro) { next(); }
}

app.use(verificarBanimento);

// ---------- MODO MANUTENÇÃO ----------

app.get("/api/manutencao", async (req, res) => {
  try {
    const { data, error } = await supabase.from("configuracoes").select("valor").eq("chave", "modo_manutencao").maybeSingle();
    if (error) throw error;
    res.json({ ativo: data?.valor === "on" });
  } catch (erro) {
    console.error("Erro ao buscar manutenção:", erro);
    res.json({ ativo: false });
  }
});

app.get("/api/moderador/manutencao", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase.from("configuracoes").select("valor, atualizado_em").eq("chave", "modo_manutencao").maybeSingle();
    if (error) throw error;
    res.json({ ativo: data?.valor === "on", atualizado_em: data?.atualizado_em || null });
  } catch (erro) {
    console.error("Erro ao buscar manutenção:", erro);
    res.status(500).json({ erro: "Erro ao consultar estado." });
  }
});

app.post("/api/moderador/manutencao", moderador, async (req, res) => {
  try {
    const ativo = req.body?.ativo === true;
    const valor = ativo ? "on" : "off";
    const { error } = await supabase.from("configuracoes").upsert({
      chave: "modo_manutencao",
      valor: valor,
      atualizado_em: new Date().toISOString()
    }, { onConflict: "chave" });
    if (error) throw error;
    await registrarLog(req, "Ação Administrativa", ativo ? "Modo manutenção ATIVADO" : "Modo manutenção DESATIVADO");
    res.json({ mensagem: ativo ? "Modo manutenção ativado!" : "Modo manutenção desativado!", ativo });
  } catch (erro) {
    console.error("Erro ao alterar manutenção:", erro);
    res.status(500).json({ erro: "Erro ao alterar manutenção." });
  }
});

// ---------- TERMOS ----------

app.get("/termos-de-uso", (req, res) => { res.sendFile(path.join(__dirname, "public", "termos-de-uso.html")); });

// ---------- SESSÃO ----------

function criarCookie(res, dados) {
  const token = jwt.sign(dados, process.env.JWT_SECRET, { expiresIn: "7d" });
  const secure = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
  res.setHeader("Set-Cookie", `sessao=${token}; HttpOnly; SameSite=None; Path=/; Max-Age=604800${secure ? "; Secure" : ""}`);
}

function limparCookie(res) {
  const secure = process.env.NODE_ENV === "production" || process.env.RENDER === "true";
  res.setHeader("Set-Cookie", `sessao=; HttpOnly; SameSite=None; Path=/; Max-Age=0${secure ? "; Secure" : ""}`);
}

function lerCookie(req) {
  const cookies = (req.headers.cookie || "").split(";");
  const sessao = cookies.find(item => item.trim().startsWith("sessao="));
  return sessao ? decodeURIComponent(sessao.trim().slice(7)) : null;
}

function autenticar(req, res, next) {
  try {
    const token = lerCookie(req);
    if (!token) { registrarLog(req, "Acesso negado", `Tentou acessar ${req.originalUrl} sem login`); return res.status(401).json({ erro: "Faça login." }); }
    req.usuario = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch { return res.status(401).json({ erro: "Sessão expirada." }); }
}

function usuarioComum(req, res, next) {
  autenticar(req, res, () => {
    if (req.usuario.tipo !== "usuario") { registrarLog(req, "Acesso negado", `Tentou acessar ${req.originalUrl} como moderador`); return res.status(403).json({ erro: "Somente usuários." }); }
    next();
  });
}

function moderador(req, res, next) {
  autenticar(req, res, () => {
    if (req.usuario.tipo !== "moderador") { registrarLog(req, "Acesso negado", `Tentou acessar ${req.originalUrl} sem ser moderador`); return res.status(403).json({ erro: "Somente moderador." }); }
    next();
  });
}

// ---------- LIMITE DE TENTATIVAS ----------

const tentativasModerador = new Map();
function limitarLoginModerador(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress;
  const agora = Date.now();
  const janela = 15 * 60 * 1000;
  const limite = 5;
  let registro = tentativasModerador.get(ip);
  if (!registro || agora - registro.inicio > janela) registro = { inicio: agora, quantidade: 0 };
  if (registro.quantidade >= limite) {
    const restante = Math.ceil((janela - (agora - registro.inicio)) / 1000);
    return res.status(429).json({ erro: `Aguarde ${restante}s.` });
  }
  registro.quantidade++;
  tentativasModerador.set(ip, registro);
  next();
}

// ---------- STORAGE ----------

async function criarUrlAssinada(caminho, validade = 3600) {
  if (!caminho) return null;
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(caminho, validade);
  if (error) throw error;
  return data.signedUrl;
}

async function removerArquivosStorage(caminhos) {
  const arquivos = [...new Set((caminhos || []).filter(c => typeof c === "string" && c.trim()))];
  if (!arquivos.length) return;
  const { error } = await supabase.storage.from(BUCKET).remove(arquivos);
  if (error) throw error;
}

// ---------- LIMPEZA DE RASCUNHOS ----------

async function limparRascunhosExpirados() {
  const agora = new Date().toISOString();
  const { data, error } = await supabase.from("video_drafts").select("id, source_path").lt("expires_at", agora).limit(30);
  if (error) return;
  for (const r of data || []) {
    try {
      await supabase.storage.from(BUCKET).remove([r.source_path]);
      await supabase.from("video_drafts").delete().eq("id", r.id);
    } catch {}
  }
}

// ---------- VALIDAÇÕES DE IP E DOWNLOAD ----------

function ipPrivado(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split(".").map(Number);
    return (p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 || (p[0] === 100 && p[1] >= 64 && p[1] <= 127) || (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) || (p[0] === 192 && p[1] === 168) || (p[0] === 192 && p[1] === 0 && p[2] === 0) || (p[0] === 192 && p[1] === 0 && p[2] === 2) || (p[0] === 192 && p[1] === 88 && p[2] === 99) || (p[0] === 198 && (p[1] === 18 || p[1] === 19)) || (p[0] === 198 && p[1] === 51 && p[2] === 100) || (p[0] === 203 && p[1] === 0 && p[2] === 113));
  }
  if (net.isIPv6(ip)) {
    const n = ip.toLowerCase();
    if (n.startsWith("::ffff:")) return ipPrivado(n.slice(7));
    if (n === "::" || n === "::1" || n.startsWith("fc") || n.startsWith("fd") || /^fe[89ab]/.test(n) || n.startsWith("2001:db8:")) return true;
    return !/^[23]/.test(n);
  }
  return true;
}

async function validarEnderecoDownload(urlTexto) {
  let url;
  try { url = new URL(urlTexto); } catch { throw new Error("URL inválida."); }
  if (url.protocol !== "https:" || url.username || url.password || url.port) throw new Error("URL inválida.");
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) throw new Error("URL não permitida.");
  if (net.isIP(host)) {
    if (ipPrivado(host)) throw new Error("URL não permitida.");
    return { url, endereco: host, familia: net.isIP(host) };
  }
  const enderecos = await dns.lookup(host, { all: true, verbatim: true });
  if (!enderecos.length || enderecos.some(i => ipPrivado(i.address))) throw new Error("URL não permitida.");
  const e = enderecos.find(i => i.family === 4);
  if (!e) throw new Error("IPv4 não encontrado.");
  return { url, endereco: e.address, familia: e.family };
}

async function requisicaoSegura(destino) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      hostname: destino.url.hostname, port: 443, path: destino.url.pathname + destino.url.search, method: "GET",
      headers: { "User-Agent": "FigurinhasComAudio/1.0" }, servername: destino.url.hostname, family: destino.familia, autoSelectFamily: false,
      lookup: (hostname, options, callback) => {
        const r = { address: destino.endereco, family: destino.familia };
        if (!r.address || !r.family) return callback(new Error("IP não encontrado."));
        if (options && options.all) return callback(null, [r]);
        return callback(null, r.address, r.family);
      }
    }, res => resolve(res));
    req.setTimeout(30000, () => req.destroy(new Error("Timeout.")));
    req.on("error", reject);
    req.end();
  });
}

async function baixarVideoSeguro(urlInicial) {
  let destino = await validarEnderecoDownload(urlInicial);
  for (let t = 0; t < 4; t++) {
    const res = await requisicaoSegura(destino);
    if ([301, 302, 303, 307, 308].includes(res.statusCode)) {
      const local = res.headers.location; res.resume();
      if (!local) throw new Error("Redirect inválido.");
      destino = await validarEnderecoDownload(new URL(local, destino.url).href);
      continue;
    }
    if (res.statusCode < 200 || res.statusCode >= 300) { res.resume(); throw new Error("Falha no download."); }
    const tam = Number(res.headers["content-length"] || 0);
    if (tam > MAX_VIDEO_SIZE) { res.destroy(); throw new Error("Vídeo > 30MB."); }
    const partes = []; let total = 0;
    for await (const p of res) {
      total += p.length;
      if (total > MAX_VIDEO_SIZE) { res.destroy(); throw new Error("Vídeo > 30MB."); }
      partes.push(Buffer.from(p));
    }
    const tipo = String(res.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
    return { buffer: Buffer.concat(partes), tipo };
  }
  throw new Error("Muitos redirecionamentos.");
}

function validarLinkSocial(texto) {
  let e; try { e = new URL(String(texto || "").trim()); } catch { throw new Error("Link inválido."); }
  if (e.protocol !== "https:" || e.username || e.password || e.port) throw new Error("HTTPS inválido.");
  const host = e.hostname.toLowerCase().replace(/^www\./, "");
  const t = ["tiktok.com", "vm.tiktok.com", "vt.tiktok.com", "m.tiktok.com"].includes(host);
  const i = ["instagram.com", "m.instagram.com"].includes(host);
  if (!t && !i) throw new Error("Use TikTok ou Instagram.");
  return { endereco: e, plataforma: t ? "TikTok" : "Instagram" };
}

async function resolverLinkEncurtado(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (host === "vt.tiktok.com" || host === "vm.tiktok.com") {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        headers: { "User-Agent": "Mozilla/5.0 (Linux; Android 10; SM-G975F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Mobile Safari/537.36" },
        signal: AbortSignal.timeout(15000)
      });
      if (res.url && res.url.includes("tiktok.com")) return res.url;
    }
  } catch (e) {
    console.error("Erro ao resolver link encurtado:", e.message);
  }
  return url;
}

async function obterVideoFastSaver(url) {
  const alvo = await resolverLinkEncurtado(url);
  const hostAlvo = new URL(alvo).hostname.toLowerCase();

  // 1) TikTok: tenta primeiro o yt-dlp.
  if (hostAlvo === "tiktok.com" || hostAlvo.endsWith(".tiktok.com")) {
    let pasta = null;

    try {
      console.log("[YT-DLP-EXEC] Tentando baixar vídeo do TikTok.");
      pasta = await fs.promises.mkdtemp(path.join(os.tmpdir(), "ytdlp-"));
      const saida = path.join(pasta, "video.mp4");

      await youtubedl(alvo, {
        output: saida,
        format: "best[ext=mp4]/best",
        noPlaylist: true,
        noWarnings: true
      });

      const buffer = await fs.promises.readFile(saida);
      if (!buffer.length) throw new Error("O yt-dlp gerou um arquivo vazio.");

      console.log(
        "[YT-DLP-EXEC] Download concluído. Tamanho:",
        (buffer.length / 1024 / 1024).toFixed(2),
        "MB"
      );

      return {
        ok: true,
        type: "video",
        download_url: "data:video/mp4;base64," + buffer.toString("base64")
      };
    } catch (e) {
      console.error(
        "[YT-DLP-EXEC] Falhou; tentando FastSaver como alternativa:",
        e && e.message ? e.message : String(e)
      );
    } finally {
      if (pasta) {
        await fs.promises.rm(pasta, { recursive: true, force: true }).catch((erro) => {
          console.error("[YT-DLP-EXEC] Falha ao limpar pasta temporária:", erro.message);
        });
      }
    }
  }

  // 2) FastSaver: Instagram e alternativa para TikTok.
  const apiKey = process.env.FASTSAVER_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    console.error("[FASTSAVER] FASTSAVER_API_KEY não está configurada.");
    throw new Error("Serviço de download não configurado.");
  }

  let res;
  let corpoTexto;
  try {
    res = await fetch(
      "https://api.fastsaver.io/v1/fetch?url=" + encodeURIComponent(alvo),
      {
        method: "GET",
        headers: {
          "X-Api-Key": apiKey.trim(),
          "Accept": "application/json"
        },
        signal: AbortSignal.timeout(30000)
      }
    );
    corpoTexto = await res.text();
  } catch (e) {
    console.error(
      "[FASTSAVER] Falha na conexão com a API:",
      e && e.message ? e.message : String(e)
    );
    throw new Error("Não foi possível conectar ao serviço de download.");
  }

  let resposta;
  try {
    resposta = corpoTexto ? JSON.parse(corpoTexto) : {};
  } catch {
    resposta = null;
  }

  // Diagnóstico sem registrar a chave secreta.
  console.log("[FASTSAVER] Status HTTP:", res.status);
  console.log(
    "[FASTSAVER] Content-Type:",
    res.headers.get("content-type") || "não informado"
  );

  if (!resposta) {
    console.error(
      "[FASTSAVER] A API não retornou JSON válido. Resposta:",
      (corpoTexto || "(vazia)").slice(0, 1500)
    );
    throw new Error(
      "O serviço de download retornou uma resposta inválida (HTTP " + res.status + ")."
    );
  }

  console.log("[FASTSAVER] Campo ok:", resposta.ok);
  console.log("[FASTSAVER] Tipo retornado:", resposta.type || "não informado");

  if (!res.ok || resposta.ok !== true) {
    console.error(
      "[FASTSAVER] API recusou o pedido. Resposta:",
      JSON.stringify(resposta).slice(0, 1500)
    );
    throw new Error(
      "FastSaver recusou o vídeo (HTTP " + res.status + "). Consulte os logs do Render."
    );
  }

  if (
    resposta.type !== "video" ||
    typeof resposta.download_url !== "string" ||
    !resposta.download_url
  ) {
    console.error(
      "[FASTSAVER] Resposta sem link de vídeo válido:",
      JSON.stringify(resposta).slice(0, 1500)
    );
    throw new Error("FastSaver não retornou um link de vídeo válido.");
  }

  console.log("[FASTSAVER] Link de vídeo recebido com sucesso.");
  return resposta;
}

async function obterDuracaoVideo(entrada) {
  let s = "";
  try { await execFileAsync(ffmpeg, ["-hide_banner", "-i", entrada]); } catch (e) { s = String(e.stderr || ""); }
  const m = s.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  if (!m) throw new Error("Duração não encontrada.");
  const d = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  if (!Number.isFinite(d) || d <= 0) throw new Error("Duração inválida.");
  return d;
}

async function obterDuracaoBuffer(buffer) {
  let p;
  try {
    p = await fs.promises.mkdtemp(path.join(os.tmpdir(), "dv-"));
    const e = path.join(p, "video");
    await fs.promises.writeFile(e, buffer);
    return await obterDuracaoVideo(e);
  } finally {
    if (p) await fs.promises.rm(p, { recursive: true, force: true });
  }
}

// ---------- PROCESSAMENTO DE VÍDEO ----------

async function processarVideo(req, buffer, titulo, enquadramento, tipoVideo = "application/octet-stream", posicao = { x: 50, y: 50 }, zoomPercent = 0, inicioSegundos = 0, duracaoTrecho = 0) {
  let pasta;
  const enviados = [];

  try {
    if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new Error("Vídeo inválido.");
    if (buffer.length > MAX_VIDEO_SIZE) throw new Error("Vídeo > 30MB.");

    const hash = crypto.createHash("sha256").update(buffer).digest("hex");
    if (!["zoom", "foco", "preencher", "inteiro"].includes(enquadramento)) throw new Error("Enquadramento inválido.");

    const x = Number(posicao?.x ?? 50), y = Number(posicao?.y ?? 50), zoom = Number(zoomPercent ?? 0);
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) throw new Error("Posição inválida.");
    if (!Number.isFinite(zoom) || zoom < 0 || zoom > 100) throw new Error("Zoom inválido.");

    pasta = await fs.promises.mkdtemp(path.join(os.tmpdir(), "fig-"));
    const entrada = path.join(pasta, "video");
    const videoCortado = path.join(pasta, "video-cortado.mp4");
    const imagem = path.join(pasta, "imagem.webp");
    const audio = path.join(pasta, "audio.mp3");

    await fs.promises.writeFile(entrada, buffer);
    const durOriginal = await obterDuracaoVideo(entrada);
    const inicio = Number(inicioSegundos), duracao = Number(duracaoTrecho);

    if (!Number.isFinite(inicio) || inicio < 0 || inicio >= durOriginal) throw new Error("Início inválido.");
    if (!Number.isFinite(duracao) || duracao < 1 || duracao > MAX_DURATION) throw new Error("Duração 1-25s.");
    if (inicio + duracao > durOriginal + 0.05) throw new Error("Duração > vídeo.");

    const tituloFinal = String(titulo || "").trim().slice(0, 80) || "Figurinha";

    let filtro;
    if (enquadramento === "inteiro") {
      filtro = "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2";
    } else {
      const f = enquadramento === "zoom" ? 1 + zoom / 50 : 1;
      filtro = "scale=512:512:force_original_aspect_ratio=increase," + `scale=iw*${f}:ih*${f},` + `crop=512:512:(iw-512)*${x / 100}:(ih-512)*${y / 100}`;
    }

    await execFileAsync(ffmpeg, ["-y", "-ss", String(inicio), "-i", entrada, "-t", String(duracao), "-map", "0:v:0", "-map", "0:a?", "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart", videoCortado]);
    await execFileAsync(ffmpeg, ["-y", "-ss", String(inicio), "-i", entrada, "-t", String(duracao), "-vf", `fps=12,${filtro}`, "-an", "-c:v", "libwebp", "-quality", "60", "-loop", "0", imagem]);

    try {
      await execFileAsync(ffmpeg, ["-y", "-ss", String(inicio), "-i", entrada, "-t", String(duracao), "-map", "0:a:0", "-vn", "-c:a", "libmp3lame", "-q:a", "4", audio]);
    } catch { throw new Error("Vídeo sem áudio."); }

    const id = crypto.randomUUID();
    const base = `${req.usuario.id}/${id}`;

    const gifTemporario = path.join(pasta, "temp.gif");
    const webpAnimado = path.join(pasta, "sticker.webp");

    await execFileAsync(ffmpeg, [
      "-y", "-i", videoCortado,
      "-t", String(duracao),
      "-vf", `fps=10,scale=400:400:force_original_aspect_ratio=increase,crop=400:400,split[a][b];[a]palettegen=stats_mode=full[p];[b][p]paletteuse=dither=bayer`,
      "-gifflags", "-transdiff",
      "-an",
      gifTemporario
    ]);

    await execFileAsync(ffmpeg, [
      "-y", "-i", gifTemporario,
      "-vcodec", "libwebp",
      "-lossless", "0",
      "-compression_level", "4",
      "-quality", "50",
      "-loop", "0",
      webpAnimado
    ]);

    try {
      const stats = await fs.promises.stat(webpAnimado);
      console.log(`[DEBUG] WebP gerado: ${(stats.size / 1024).toFixed(2)} KB`);
      try {
        const info = await execFileAsync(ffmpeg, ["-hide_banner", "-i", webpAnimado]);
        console.log("[DEBUG] Info do WebP:", info.stderr || info.stdout);
      } catch (e) {
        console.log("[DEBUG] Info do WebP:", e.stderr || e.stdout);
      }
    } catch (e) {
      console.log("[DEBUG] Erro ao verificar WebP:", e.message);
    }

    const arquivos = [
      { caminho: `${base}.mp4`, arquivo: await fs.promises.readFile(videoCortado), tipo: "video/mp4" },
      { caminho: `${base}.webp`, arquivo: await fs.promises.readFile(imagem), tipo: "image/webp" },
      { caminho: `${base}.mp3`, arquivo: await fs.promises.readFile(audio), tipo: "audio/mpeg" },
      { caminho: `${base}-animado.webp`, arquivo: await fs.promises.readFile(webpAnimado), tipo: "image/webp" }
    ];

    for (const a of arquivos) {
      const { error } = await supabase.storage.from(BUCKET).upload(a.caminho, a.arquivo, { contentType: a.tipo, upsert: false });
      if (error) throw error;
      enviados.push(a.caminho);
    }

    const { data, error } = await supabase.from("stickers").insert({
      user_id: req.usuario.id, title: tituloFinal, video_url: arquivos[0].caminho,
      image_url: arquivos[1].caminho, audio_url: arquivos[2].caminho, webp_url: arquivos[3].caminho,
      duration_seconds: duracao, framing: enquadramento, source_hash: hash, status: "pending"
    }).select("id, title, status").single();

    if (error) {
      if (error.code === "23505") { const e = new Error("Vídeo já enviado."); e.status = 409; throw e; }
      throw error;
    }
    return data;

  } catch (erro) {
    if (enviados.length) await supabase.storage.from(BUCKET).remove(enviados).catch(() => {});
    throw erro;
  } finally {
    if (pasta) await fs.promises.rm(pasta, { recursive: true, force: true });
  }
}

// ---------- CADASTRO ----------

app.post("/api/cadastro", async (req, res) => {
  try {
    let { username, password } = req.body || {};
    username = String(username || "").trim().replace(/^@/, "").toLowerCase();
    password = String(password || "");
    if (!/^[a-z0-9_]{3,20}$/.test(username)) return res.status(400).json({ erro: "Use de 3 a 20 caracteres." });
    if (password.length < 8 || password.length > 128) return res.status(400).json({ erro: "Senha 8-128." });
    const hash = await bcrypt.hash(password, 12);
    const { data, error } = await supabase.from("profiles").insert({ username: "@" + username, password_hash: hash }).select("id, username, nome_exibicao, foto_perfil").single();
    if (error) { if (error.code === "23505") return res.status(409).json({ erro: "Usuário já usado." }); throw error; }
    criarCookie(res, { id: data.id, username: data.username, tipo: "usuario" });
    res.json({ mensagem: "Cadastro OK!", usuario: data });
  } catch (erro) { console.error(erro); res.status(500).json({ erro: "Erro no cadastro." }); }
});

// ---------- LOGIN ----------

app.post("/api/login", async (req, res) => {
  console.log("[LOGIN] Rota recebida pelo Render");

  try {
    const u = "@" + String(req.body?.username || "").trim().replace(/^@/, "").toLowerCase();
    const p = String(req.body?.password || "");
    const { data, error } = await supabase.from("profiles").select("id, username, password_hash, nome_exibicao, foto_perfil").eq("username", u).single();
    if (error || !data) return res.status(401).json({ erro: "Usuário ou senha incorretos." });
    const senhaValida = await bcrypt.compare(p, data.password_hash);

    console.log("[LOGIN] Resultado da validação:", senhaValida);

    if (!senhaValida) {
      return res.status(401).json({ erro: "Usuário ou senha incorretos." });
    }
    criarCookie(res, { id: data.id, username: data.username, tipo: "usuario" });
    const nomeSalvo = String(data.nome_exibicao || "").trim();
    const nomeUsuario = String(data.username || "").replace(/^@/, "").trim();
    const nomeFinal = nomeSalvo || (nomeUsuario ? nomeUsuario.charAt(0).toUpperCase() + nomeUsuario.slice(1) : "Usuário");
    res.json({ mensagem: "Login OK!", usuario: { id: data.id, username: data.username, nome_exibicao: nomeFinal, foto_perfil: data.foto_perfil } });
  } catch (erro) { console.error(erro); res.status(500).json({ erro: "Erro no login." }); }
});

// ---------- LOGIN MODERADOR ----------

app.post("/api/moderador/login", limitarLoginModerador, (req, res) => {
  const s = String(req.body?.password || "");
  const c = process.env.MODERATOR_PASSWORD;
  const ip = req.ip || req.socket.remoteAddress;
  const h1 = crypto.createHash("sha256").update(s).digest();
  const h2 = crypto.createHash("sha256").update(c).digest();
  if (!crypto.timingSafeEqual(h1, h2)) {
    const reg = tentativasModerador.get(ip);
    if (reg && reg.quantidade >= 3) registrarLog(req, "Tentativa de invasão", "Errou senha moderador 3+ vezes");
    return res.status(401).json({ erro: "Senha incorreta." });
  }
  tentativasModerador.delete(ip);
  criarCookie(res, { tipo: "moderador" });
  res.json({ mensagem: "Moderador logado!" });
});

// ---------- SAIR ----------

app.post("/api/logout", (req, res) => { limparCookie(res); res.json({ mensagem: "Saiu." }); });

// ---------- USUÁRIO LOGADO ----------

app.get("/api/eu", autenticar, async (req, res) => {
  try {
    if (req.usuario.tipo !== "usuario") {
      return res.json({ usuario: req.usuario });
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, nome_exibicao, foto_perfil, created_at")
      .eq("id", req.usuario.id)
      .single();

    if (error || !data) {
      console.error("Erro ao buscar perfil em /api/eu:", error);
      return res.status(404).json({ erro: "Perfil não encontrado." });
    }

    const nomeSalvo = String(data.nome_exibicao || "").trim();
    const nomeUsuario = String(data.username || "").replace(/^@/, "").trim();
    const nomeFinal = nomeSalvo || (
      nomeUsuario
        ? nomeUsuario.charAt(0).toUpperCase() + nomeUsuario.slice(1)
        : "Usuário"
    );

    res.set("Cache-Control", "no-store");
    res.json({
      usuario: {
        id: data.id,
        username: data.username,
        nome_exibicao: nomeFinal,
        foto_perfil: data.foto_perfil,
        created_at: data.created_at,
        tipo: req.usuario.tipo
      }
    });
  } catch (error) {
    console.error("Erro ao carregar perfil:", error);
    res.status(500).json({ erro: "Erro ao carregar perfil." });
  }
});

// ---------- EDITAR PERFIL ----------

app.post("/api/perfil/editar", usuarioComum, async (req, res) => {
  try {
    const { nome_exibicao, username, foto_perfil } = req.body;
    if (!username) return res.status(400).json({ erro: "Username obrigatório." });
    const novo = "@" + String(username).trim().replace(/^@/, "").toLowerCase();
    if (!/^@[a-z0-9_]{3,20}$/.test(novo)) return res.status(400).json({ erro: "Username inválido." });
    if (novo !== req.usuario.username) {
      const { data: emUso } = await supabase.from("profiles").select("id").eq("username", novo).maybeSingle();
      if (emUso) return res.status(400).json({ erro: "Username em uso." });
    }
    const { data, error } = await supabase.from("profiles").update({ username: novo, nome_exibicao: String(nome_exibicao || "").trim() || null, foto_perfil }).eq("id", req.usuario.id).select("id, username, nome_exibicao, foto_perfil").single();
    if (error) throw error;
    criarCookie(res, { id: data.id, username: data.username, tipo: "usuario" });
    res.json({ sucesso: true, usuario: { id: data.id, username: data.username, nome_exibicao: data.nome_exibicao, foto_perfil: data.foto_perfil, tipo: "usuario" } });
  } catch (erro) { console.error(erro); res.status(500).json({ erro: "Erro ao salvar." }); }
});

// ---------- PERFIL PÚBLICO ----------

app.get("/api/perfil/:username", async (req, res) => {
  try {
    const u = "@" + String(req.params.username).replace(/^@/, "").toLowerCase();
    if (!/^@[a-z0-9_]{3,20}$/.test(u)) return res.status(400).json({ erro: "Usuário inválido." });
    const { data: p, error } = await supabase.from("profiles").select("username, created_at, nome_exibicao, foto_perfil").eq("username", u).maybeSingle();
    if (error) throw error;
    if (!p) return res.status(404).json({ erro: "Não encontrado." });
    res.json({ perfil: p, figurinhas: [] });
  } catch (erro) { res.status(500).json({ erro: "Erro." }); }
});

// ---------- MINHAS FIGURINHAS ----------

app.get("/api/minhas-figurinhas", usuarioComum, async (req, res) => {
  try {
    const { data, error } = await supabase.from("stickers").select("id, title, status, video_url, image_url, audio_url, rejection_reason, reviewed_at, notification_seen_at, channel_posted_at, channel_post_url, created_at").eq("user_id", req.usuario.id).order("created_at", { ascending: false });
    if (error) throw error;
    const r = await Promise.all((data || []).map(async i => {
      const v = await criarUrlAssinada(i.video_url);
      const im = await criarUrlAssinada(i.image_url);
      const a = await criarUrlAssinada(i.audio_url);
      return {
        id: i.id, nome: i.title, title: i.title, status: i.status,
        video_url: v, video: v, imagem: im, image_url: im, audio: a, audio_url: a,
        rejection_reason: i.rejection_reason, reviewed_at: i.reviewed_at, notification_seen_at: i.notification_seen_at,
        channel_posted_at: i.channel_posted_at, channel_post_url: i.channel_post_url, created_at: i.created_at
      };
    }));
    res.json(r);
  } catch (erro) { res.status(500).json({ erro: "Erro." }); }
});

// ---------- USUÁRIO EXCLUI FIGURINHA ----------

app.delete("/api/minhas-figurinhas/:id", usuarioComum, async (req, res) => {
  try {
    const { data: f, error: bE } = await supabase.from("stickers").select("id, title, status, video_url, image_url, audio_url").eq("id", req.params.id).eq("user_id", req.usuario.id).in("status", ["approved", "rejected"]).maybeSingle();
    if (bE) throw bE;
    if (!f) return res.status(404).json({ erro: "Não encontrada." });
    await supabase.from("whatsapp_delivery_jobs").delete().eq("sticker_id", f.id);
    const { data: rem, error: dE } = await supabase.from("stickers").delete().eq("id", f.id).eq("user_id", req.usuario.id).in("status", ["approved", "rejected"]).select("id").maybeSingle();
    if (dE) throw dE;
    if (!rem) return res.status(404).json({ erro: "Não removida." });
    await removerArquivosStorage([f.video_url, f.image_url, f.audio_url]).catch(() => {});
    const detalhe = `O usuário @${req.usuario.username.replace(/^@/, "")} apagou a figurinha "${f.title}" (status: ${f.status}).`;
    await registrarLog(req, "Exclusão de figurinha", detalhe);
    res.json({ mensagem: "Excluída com sucesso!" });
  } catch (erro) { console.error(erro); res.status(500).json({ erro: "Erro ao excluir." }); }
});

// ---------- MODERADOR EXCLUI FIGURINHA ----------

app.delete("/api/moderador/figurinhas/:id", moderador, async (req, res) => {
  try {
    const { data: f, error: bE } = await supabase.from("stickers").select("id, title, status, video_url, image_url, audio_url").eq("id", req.params.id).in("status", ["approved", "rejected"]).maybeSingle();
    if (bE) throw bE;
    if (!f) return res.status(404).json({ erro: "Figurinha não encontrada." });
    await supabase.from("whatsapp_delivery_jobs").delete().eq("sticker_id", f.id);
    const { data: rem, error: dE } = await supabase.from("stickers").delete().eq("id", f.id).in("status", ["approved", "rejected"]).select("id").maybeSingle();
    if (dE) throw dE;
    if (!rem) return res.status(404).json({ erro: "Não removida." });
    await removerArquivosStorage([f.video_url, f.image_url, f.audio_url]).catch(() => {});
    await registrarLog(req, "Moderador excluiu figurinha", `Moderador apagou a figurinha "${f.title}" (status: ${f.status}).`);
    res.json({ mensagem: "Figurinha apagada pelo moderador!" });
  } catch (erro) { console.error(erro); res.status(500).json({ erro: "Erro ao excluir." }); }
});

// ---------- NOTIFICAÇÕES ----------

app.get("/api/notificacoes", usuarioComum, async (req, res) => {
  try {
    const { data, error } = await supabase.from("stickers").select("id, title, status, rejection_reason, reviewed_at, notification_seen_at, channel_posted_at, channel_post_url").eq("user_id", req.usuario.id).in("status", ["approved", "rejected"]).not("reviewed_at", "is", null).order("reviewed_at", { ascending: false });
    if (error) throw error;
    res.json(data || []);
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.post("/api/notificacoes/visualizadas", usuarioComum, async (req, res) => {
  try {
    const { error } = await supabase.from("stickers").update({ notification_seen_at: new Date().toISOString() }).eq("user_id", req.usuario.id).in("status", ["approved", "rejected"]).not("reviewed_at", "is", null).is("notification_seen_at", null);
    if (error) throw error;
    res.json({ mensagem: "OK." });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

// ---------- PREPARAR VÍDEO ----------

app.post("/api/preparar-video", usuarioComum, async (req, res) => {
  let caminho = null, rCriado = false, token = null;
  try {
    if (req.body?.autorizado !== true) return res.status(400).json({ erro: "Confirme autorização." });
    await limparRascunhosExpirados();
    const { endereco, plataforma } = validarLinkSocial(req.body?.url);
    const r = await obterVideoFastSaver(endereco.href);

    let d;
    if (typeof r.download_url === "string" && r.download_url.startsWith("data:video/mp4;base64,")) {
      const base64 = r.download_url.split("base64,")[1];
      d = { buffer: Buffer.from(base64, "base64"), tipo: "video/mp4" };
    } else {
      d = await baixarVideoSeguro(r.download_url);
    }

    const permitidos = ["video/mp4", "video/quicktime", "video/webm", "application/octet-stream"];
    const tipo = permitidos.includes(d.tipo) ? d.tipo : "application/octet-stream";
    const dur = await obterDuracaoBuffer(d.buffer);
    if (dur < 1) throw new Error("Mínimo 1s.");
    token = crypto.randomUUID();
    caminho = `drafts/${req.usuario.id}/${token}.source`;
    const { error: uE } = await supabase.storage.from(BUCKET).upload(caminho, d.buffer, { contentType: tipo, upsert: false });
    if (uE) throw uE;
    const exp = new Date(Date.now() + DRAFT_MINUTES * 60 * 1000).toISOString();
    const { error: iE } = await supabase.from("video_drafts").insert({ id: token, user_id: req.usuario.id, source_path: caminho, source_type: tipo, status: "ready", expires_at: exp });
    if (iE) throw iE;
    rCriado = true;
    const preview = await criarUrlAssinada(caminho, DRAFT_MINUTES * 60);
    res.json({ token, preview_url: preview, duration_seconds: dur, max_duration: Math.min(MAX_DURATION, dur), plataforma, mensagem: "Pronto para edição." });
  } catch (erro) {
    console.error(erro);
    if (rCriado && token) await supabase.from("video_drafts").delete().eq("id", token).eq("user_id", req.usuario.id).catch(() => {});
    if (caminho) await supabase.storage.from(BUCKET).remove([caminho]).catch(() => {});
    res.status(400).json({ erro: erro.message || "Erro." });
  }
});

// ---------- ENVIAR PARA FILA ----------

app.post("/api/enviar-para-fila", usuarioComum, async (req, res) => {
  let rascunho = null;
  try {
    if (req.body?.autorizado !== true) return res.status(400).json({ erro: "Confirme." });
    const t = String(req.body?.token || "").trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) return res.status(400).json({ erro: "Rascunho inválido." });
    const tit = String(req.body?.title || "").trim().slice(0, 80) || "Figurinha";
    const enf = String(req.body?.framing || "preencher");
    if (!["preencher", "zoom", "foco", "inteiro"].includes(enf)) return res.status(400).json({ erro: "Enquadramento inválido." });
    const x = Number(req.body?.position?.x ?? 50), y = Number(req.body?.position?.y ?? 50), z = Number(req.body?.zoom ?? 0);
    const ini = Number(req.body?.start ?? 0), dur = Number(req.body?.duration ?? 0);
    if (!Number.isFinite(ini) || ini < 0) return res.status(400).json({ erro: "Início inválido." });
    if (!Number.isFinite(dur) || dur < 1 || dur > MAX_DURATION) return res.status(400).json({ erro: "Duração 1-25s." });
    if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) return res.status(400).json({ erro: "Posição inválida." });
    if (!Number.isFinite(z) || z < 0 || z > 100) return res.status(400).json({ erro: "Zoom inválido." });
    const agora = new Date().toISOString();
    const { data, error } = await supabase.from("video_drafts").update({ status: "processing" }).eq("id", t).eq("user_id", req.usuario.id).eq("status", "ready").gt("expires_at", agora).select("id, source_path, source_type").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(410).json({ erro: "Vídeo expirou." });
    rascunho = data;
    const { data: arq, error: dE } = await supabase.storage.from(BUCKET).download(rascunho.source_path);
    if (dE || !arq) throw new Error("Falha ao baixar.");
    const buf = Buffer.from(await arq.arrayBuffer());
    if (!buf.length || buf.length > MAX_VIDEO_SIZE) throw new Error("Vídeo inválido.");
    const fig = await processarVideo(req, buf, tit, enf, rascunho.source_type, { x, y }, z, ini, dur);
    await supabase.storage.from(BUCKET).remove([rascunho.source_path]).catch(() => {});
    try {
      await supabase.from("video_drafts").delete().eq("id", rascunho.id).eq("user_id", req.usuario.id);
    } catch (e) {
      console.error("Erro ao excluir rascunho:", e);
    }
    res.json({ mensagem: "Enviado!", figurinha: fig });
  } catch (erro) {
    console.error(erro);
    if (rascunho) {
      try { await supabase.from("video_drafts").update({ status: "ready" }).eq("id", rascunho.id).eq("user_id", req.usuario.id).eq("status", "processing").gt("expires_at", new Date().toISOString()); }
      catch (e) { console.error("Erro ao liberar rascunho:", e); }
    }
    res.status(erro.status || 400).json({ erro: erro.message || "Erro." });
  }
});

// ---------- FIGURINHAS ----------

app.get("/api/figurinhas", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, status, video_url, image_url, audio_url, created_at, channel_posted_at")
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const figurinhas = await Promise.all((data || []).map(async (figurinha) => ({
      ...figurinha,
      video_url: await criarUrlAssinada(figurinha.video_url),
      image_url: await criarUrlAssinada(figurinha.image_url),
      audio_url: await criarUrlAssinada(figurinha.audio_url)
    })));

    res.set("Cache-Control", "no-store");
    res.json(figurinhas);
  } catch (erro) {
    console.error("Erro ao carregar figurinhas públicas:", erro);
    res.status(500).json({ erro: "Não foi possível carregar as figurinhas." });
  }
});

// ---------- MODERAÇÃO ----------

app.get("/api/moderador/pendentes", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase.from("stickers").select("id, title, status, video_url, image_url, audio_url, created_at, channel_posted_at").or("status.eq.pending,and(status.eq.approved,channel_posted_at.is.null)").order("created_at", { ascending: true });
    if (error) throw error;
    const r = await Promise.all((data || []).map(async i => ({ ...i, video_url: await criarUrlAssinada(i.video_url), image_url: await criarUrlAssinada(i.image_url), audio_url: await criarUrlAssinada(i.audio_url) })));
    res.json(r);
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.get("/api/moderador/historico", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase.from("stickers").select("id, title, status, video_url, image_url, audio_url, rejection_reason, reviewed_at, created_at").in("status", ["approved", "rejected"]).not("reviewed_at", "is", null).order("reviewed_at", { ascending: false });
    if (error) throw error;
    const r = await Promise.all((data || []).map(async i => ({ ...i, video_url: await criarUrlAssinada(i.video_url), image_url: await criarUrlAssinada(i.image_url), audio_url: await criarUrlAssinada(i.audio_url) })));
    res.json(r);
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.post("/api/moderador/figurinhas/:id/aprovar", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase.from("stickers").update({ status: "approved", reviewed_at: new Date().toISOString(), notification_seen_at: null, rejection_reason: null, channel_posted_at: null }).eq("id", req.params.id).eq("status", "pending").select("id").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ erro: "Não encontrada." });
    res.json({ mensagem: "Aprovada!" });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.post("/api/moderador/figurinhas/:id/publicada", moderador, async (req, res) => {
  try {
    const link = String(req.body?.channel_post_url || "").trim();
    let u;
    try {
      u = new URL(link);
      if (u.protocol !== "https:" || !["whatsapp.com", "www.whatsapp.com"].includes(u.hostname) || !u.pathname.startsWith("/channel/") || u.pathname.split("/").filter(Boolean).length < 3) throw new Error();
    } catch { return res.status(400).json({ erro: "Link inválido." }); }
    const h = new Date().toISOString();
    const { data, error } = await supabase.from("stickers").update({ channel_posted_at: h, channel_post_url: u.href, notification_seen_at: null }).eq("id", req.params.id).eq("status", "approved").is("channel_posted_at", null).select("id, title, channel_posted_at, channel_post_url").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ erro: "Não encontrada." });
    res.json({ mensagem: "Marcada!", figurinha: data });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.post("/api/moderador/figurinhas/:id/rejeitar", moderador, async (req, res) => {
  try {
    const m = String(req.body?.reason || "").trim().slice(0, 500);
    if (!m) return res.status(400).json({ erro: "Informe motivo." });
    const { data, error } = await supabase.from("stickers").update({ status: "rejected", rejection_reason: m, reviewed_at: new Date().toISOString(), notification_seen_at: null }).eq("id", req.params.id).eq("status", "pending").select("id").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ erro: "Não encontrada." });
    res.json({ mensagem: "Rejeitada." });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

// ---------- WHATSAPP ----------

function autenticarBotWhatsApp(req, res, next) {
  const e = process.env.WHATSAPP_BOT_TOKEN;
  const r = String(req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!e) return res.status(503).json({ erro: "Token não configurado." });
  const a = Buffer.from(e), b = Buffer.from(r);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ erro: "Não autorizado." });
  next();
}

app.post("/api/moderador/figurinhas/:id/enviar-whatsapp", moderador, async (req, res) => {
  try {
    const { data: f, error: fE } = await supabase.from("stickers").select("id, title, status").eq("id", req.params.id).eq("status", "approved").maybeSingle();
    if (fE) throw fE;
    if (!f) return res.status(404).json({ erro: "Não aprovada." });
    const { data: ex, error: eE } = await supabase.from("whatsapp_delivery_jobs").select("id, status").eq("sticker_id", f.id).in("status", ["pending", "processing"]).limit(1).maybeSingle();
    if (eE) throw eE;
    if (ex) return res.status(409).json({ erro: "Já aguardando envio." });
    const { data: p, error: pE } = await supabase.from("whatsapp_delivery_jobs").insert({ sticker_id: f.id }).select("id").single();
    if (pE) throw pE;
    res.json({ mensagem: "Adicionada à fila!", pedido: p.id });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.get("/api/bot/whatsapp-fila", autenticarBotWhatsApp, async (req, res) => {
  let pid = null;
  try {
    const { data: ps, error: fE } = await supabase.rpc("claim_whatsapp_delivery_job");
    if (fE) throw fE;
    const p = Array.isArray(ps) ? ps[0] : null;
    if (!p) return res.json({ job: null });
    pid = p.id;
    const { data: f, error: fgE } = await supabase.from("stickers").select("id, title, webp_url, image_url, audio_url, status").eq("id", p.sticker_id).maybeSingle();
    if (fgE) throw fgE;
    if (!f || f.status !== "approved") {
      await supabase.from("whatsapp_delivery_jobs").update({ status: "failed", processed_at: new Date().toISOString(), locked_at: null, error: "Não aprovada." }).eq("id", p.id);
      return res.json({ job: null });
    }
    res.json({ job: { id: p.id, sticker_id: f.id, title: f.title, webp_url: await criarUrlAssinada(f.webp_url, 900), image_url: await criarUrlAssinada(f.image_url, 900), audio_url: f.audio_url ? await criarUrlAssinada(f.audio_url, 900) : null } });
  } catch (erro) {
    console.error(erro);
    if (pid) await supabase.from("whatsapp_delivery_jobs").update({ status: "failed", processed_at: new Date().toISOString(), locked_at: null, error: "Falha." }).eq("id", pid).catch(() => {});
    res.status(500).json({ erro: "Erro." });
  }
});

app.post("/api/bot/whatsapp-fila/:id/concluir", autenticarBotWhatsApp, async (req, res) => {
  try {
    if (typeof req.body?.success !== "boolean") return res.status(400).json({ erro: "Informe resultado." });
    const s = req.body.success;
    const at = { status: s ? "sent" : "failed", processed_at: new Date().toISOString(), locked_at: null, error: s ? null : String(req.body.error || "Falha no envio.").slice(0, 500) };
    const { data, error } = await supabase.from("whatsapp_delivery_jobs").update(at).eq("id", req.params.id).eq("status", "processing").select("id").maybeSingle();
    if (error) throw error;
    if (!data) return res.status(404).json({ erro: "Não encontrado." });
    res.json({ mensagem: s ? "OK." : "Falha registrada." });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

// ---------- SEGURANÇA ----------

app.get("/api/moderador/seguranca/logs", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase.from("logs_seguranca").select("*").order("criado_em", { ascending: false }).limit(100);
    if (error) throw error;
    res.json(data || []);
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.get("/api/moderador/seguranca/banimentos", moderador, async (req, res) => {
  try {
    const a = new Date().toISOString();
    const { data, error } = await supabase.from("banimentos").select("*").gt("banido_ate", a).order("criado_em", { ascending: false });
    if (error) throw error;
    res.json(data || []);
  } catch { res.status(500).json({ erro: "Erro." }); }
});

app.post("/api/moderador/seguranca/banir", moderador, async (req, res) => {
  const { log_id, tipo, valor, motivo } = req.body;
  if (!motivo || !tipo || !valor) return res.status(400).json({ erro: "Preencha tudo." });
  try {
    const d = new Date(); d.setFullYear(d.getFullYear() + 10);
    const nb = { motivo, banido_ate: d.toISOString() };
    if (tipo === "ip") nb.ip = valor; else nb.usuario_id = valor;
    const { error } = await supabase.from("banimentos").insert(nb);
    if (error) throw error;
    registrarLog(req, "Ação Administrativa", `Baniu ${tipo} ${valor}: ${motivo}`);
    res.json({ mensagem: "Banido por 10 anos." });
  } catch { res.status(500).json({ erro: "Erro." }); }
});

// ---------- ERROS ----------

app.use((erro, req, res, next) => {
  console.error(erro.message);
  if (res.headersSent) return next(erro);
  res.status(400).json({ erro: erro.message || "Erro." });
});

// ---------- INICIAR ----------

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Rodando na porta ${PORT}`);
});
