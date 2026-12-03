const express = require("express");
const path = require("path");
const os = require("os");
const fs = require("fs");
const crypto = require("crypto");
const dns = require("dns").promises;
const net = require("net");
const { execFile } = require("child_process");
const { promisify } = require("util");
const multer = require("multer");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const execFileAsync = promisify(execFile);

const PORT = process.env.PORT || 3000;
const BUCKET = "stickers";
const MAX_VIDEO_SIZE = 30 * 1024 * 1024;
const MAX_DURATION = 15;

if (
  !process.env.SUPABASE_URL ||
  !process.env.SUPABASE_SECRET_KEY ||
  !process.env.JWT_SECRET ||
  !process.env.MODERATOR_PASSWORD
) {
  throw new Error("Configure as variáveis de ambiente no Render.");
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

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_SIZE
  },
  fileFilter: (req, file, cb) => {
    const tipos = [
      "video/mp4",
      "video/quicktime",
      "video/webm"
    ];

    if (!tipos.includes(file.mimetype)) {
      return cb(new Error("Envie um vídeo MP4, MOV ou WebM."));
    }

    cb(null, true);
  }
});

// ---------- SESSÃO ----------

function criarCookie(res, dados) {
  const token = jwt.sign(
    dados,
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

  const secure = process.env.NODE_ENV === "production"
    ? "; Secure"
    : "";

  res.setHeader(
    "Set-Cookie",
    `sessao=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure}`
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

async function criarUrlAssinada(caminho) {
  if (!caminho) return null;

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(caminho, 3600);

  if (error) throw error;

  return data.signedUrl;
}

// ---------- SEGURANÇA DE DOWNLOAD ----------

function ipPrivado(ip) {
  if (net.isIPv4(ip)) {
    const p = ip.split(".").map(Number);

    return (
      p[0] === 0 ||
      p[0] === 10 ||
      p[0] === 127 ||
      p[0] >= 224 ||
      (p[0] === 169 && p[1] === 254) ||
      (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) ||
      (p[0] === 100 && p[1] >= 64 && p[1] <= 127) ||
      (p[0] === 198 && (p[1] === 18 || p[1] === 19))
    );
  }

  if (net.isIPv6(ip)) {
    const normalizado = ip.toLowerCase();

    return (
      normalizado === "::" ||
      normalizado === "::1" ||
      normalizado.startsWith("fc") ||
      normalizado.startsWith("fd") ||
      /^fe[89ab]/.test(normalizado) ||
      normalizado.startsWith("::ffff:127.") ||
      normalizado.startsWith("::ffff:10.") ||
      normalizado.startsWith("::ffff:192.168.")
    );
  }

  return true;
}

async function validarEnderecoDownload(urlTexto) {
  const url = new URL(urlTexto);

  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port
  ) {
    throw new Error("Endereço de download inválido.");
  }

  const host = url.hostname.toLowerCase();

  if (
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

    return url;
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

  return url;
}

async function baixarVideoSeguro(urlInicial) {
  let url = await validarEnderecoDownload(urlInicial);

  for (let tentativa = 0; tentativa < 4; tentativa++) {
    const resposta = await fetch(url.href, {
      redirect: "manual",
      signal: AbortSignal.timeout(30000)
    });

    if ([301, 302, 303, 307, 308].includes(resposta.status)) {
      const local = resposta.headers.get("location");

      if (!local) {
        throw new Error("Redirecionamento inválido.");
      }

      url = await validarEnderecoDownload(
        new URL(local, url).href
      );

      continue;
    }

    if (!resposta.ok || !resposta.body) {
      throw new Error("Não foi possível baixar o vídeo.");
    }

    const tamanho = Number(
      resposta.headers.get("content-length") || 0
    );

    if (tamanho > MAX_VIDEO_SIZE) {
      throw new Error("O vídeo ultrapassa o limite de 30 MB.");
    }

    const leitor = resposta.body.getReader();
    const partes = [];
    let total = 0;

    while (true) {
      const { done, value } = await leitor.read();

      if (done) break;

      total += value.length;

      if (total > MAX_VIDEO_SIZE) {
        await leitor.cancel();
        throw new Error("O vídeo ultrapassa o limite de 30 MB.");
      }

      partes.push(Buffer.from(value));
    }

    return Buffer.concat(partes);
  }

  throw new Error("O vídeo possui muitos redirecionamentos.");
}

// ---------- PROCESSAMENTO DE VÍDEO ----------

async function processarVideo(
  req,
  buffer,
  titulo,
  enquadramento,
  tipoVideo = "video/mp4"
) {
  let pasta;
  const caminhosEnviados = [];

  try {
    const enquadramentos = [
      "zoom",
      "foco",
      "preencher",
      "inteiro"
    ];

    if (!enquadramentos.includes(enquadramento)) {
      throw new Error("Enquadramento inválido.");
    }

    pasta = await fs.promises.mkdtemp(
      path.join(os.tmpdir(), "figurinha-")
    );

    const entrada = path.join(pasta, "video");
    const imagem = path.join(pasta, "imagem.webp");
    const audio = path.join(pasta, "audio.mp3");

    await fs.promises.writeFile(entrada, buffer);

    const filtros = {
      zoom: "scale=512:512:force_original_aspect_ratio=increase,crop=512:512",
      foco: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2",
      preencher: "scale=512:512:force_original_aspect_ratio=increase,crop=512:512",
      inteiro: "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2"
    };

    await execFileAsync(ffmpeg, [
      "-y",
      "-i", entrada,
      "-t", String(MAX_DURATION),
      "-vf", `fps=12,${filtros[enquadramento]}`,
      "-an",
      "-c:v", "libwebp",
      "-quality", "60",
      "-loop", "0",
      imagem
    ]);

    try {
      await execFileAsync(ffmpeg, [
        "-y",
        "-i", entrada,
        "-t", String(MAX_DURATION),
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
        arquivo: buffer,
        tipo: tipoVideo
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
        title: titulo,
        video_url: arquivos[0].caminho,
        image_url: arquivos[1].caminho,
        audio_url: arquivos[2].caminho,
        duration_seconds: MAX_DURATION,
        framing: enquadramento,
        status: "pending"
      })
      .select("id, title, status")
      .single();

    if (error) throw error;

    return data;

  } catch (erro) {
    if (caminhosEnviados.length) {
      await supabase.storage
        .from(BUCKET)
        .remove(caminhosEnviados);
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
    let { username, password } = req.body;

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

    if (password.length < 8) {
      return res.status(400).json({
        erro: "A senha precisa ter pelo menos 8 caracteres."
      });
    }

    const senhaHash = await bcrypt.hash(password, 12);

    const { data, error } = await supabase
      .from("profiles")
      .insert({
        username: "@" + username,
        password_hash: senhaHash
      })
      .select("id, username")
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
    const username = "@" + String(req.body.username || "")
      .trim()
      .replace(/^@/, "")
      .toLowerCase();

    const password = String(req.body.password || "");

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, password_hash")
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
        username: data.username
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

app.post("/api/moderador/login", (req, res) => {
  const senha = String(req.body.password || "");

  if (senha !== process.env.MODERATOR_PASSWORD) {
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
});

// ---------- SAIR ----------

app.post("/api/logout", (req, res) => {
  res.setHeader(
    "Set-Cookie",
    "sessao=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0"
  );

  res.json({
    mensagem: "Você saiu da sua conta."
  });
});

// ---------- USUÁRIO LOGADO ----------

app.get("/api/eu", autenticar, (req, res) => {
  res.json({
    usuario: {
      id: req.usuario.id,
      username: req.usuario.username,
      tipo: req.usuario.tipo
    }
  });
});

// ---------- PERFIL ----------

app.get("/api/perfil/:username", async (req, res) => {
  try {
    const username = "@" + String(req.params.username)
      .replace(/^@/, "")
      .toLowerCase();

    const { data: perfil, error } = await supabase
      .from("profiles")
      .select("id, username, created_at")
      .eq("username", username)
      .single();

    if (error || !perfil) {
      return res.status(404).json({
        erro: "Perfil não encontrado."
      });
    }

    const { data: stickers, error: stickerError } = await supabase
      .from("stickers")
      .select("id, title, image_url, audio_url, created_at")
      .eq("user_id", perfil.id)
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (stickerError) throw stickerError;

    const resultado = await Promise.all(
      (stickers || []).map(async item => ({
        id: item.id,
        nome: item.title,
        imagem: await criarUrlAssinada(item.image_url),
        audio: await criarUrlAssinada(item.audio_url),
        created_at: item.created_at
      }))
    );

    res.json({
      perfil,
      figurinhas: resultado
    });
  } catch (erro) {
    console.error("Erro no perfil:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar o perfil."
    });
  }
});

// ---------- MINHAS FIGURINHAS ----------

app.get("/api/minhas-figurinhas", autenticar, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, status, created_at")
      .eq("user_id", req.usuario.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    res.json(data || []);
  } catch (erro) {
    console.error(erro);

    res.status(500).json({
      erro: "Não foi possível carregar suas figurinhas."
    });
  }
});

// ---------- IMPORTAÇÃO TIKTOK E INSTAGRAM ----------

app.post("/api/importar-link", autenticar, async (req, res) => {
  try {
    if (!process.env.FASTSAVER_API_KEY) {
      return res.status(500).json({
        erro: "A chave da FastSaver não está configurada no Render."
      });
    }

    if (req.body.autorizado !== true) {
      return res.status(400).json({
        erro: "Confirme que você tem autorização para usar este vídeo."
      });
    }

    const endereco = new URL(
      String(req.body.url || "").trim()
    );

    if (
      endereco.protocol !== "https:" ||
      endereco.username ||
      endereco.password ||
      endereco.port
    ) {
      return res.status(400).json({
        erro: "Use um link HTTPS válido."
      });
    }

    const host = endereco.hostname.toLowerCase().replace(/^www\./, "");

    const tiktok =
      host === "tiktok.com" ||
      host.endsWith(".tiktok.com");

    const instagram =
      host === "instagram.com" ||
      host.endsWith(".instagram.com");

    let plataforma;

    if (tiktok) {
      plataforma = "TikTok";
    } else if (instagram) {
      plataforma = "Instagram";
    } else {
      return res.status(400).json({
        erro: "Use um link do TikTok ou Instagram."
      });
    }

    const resposta = await fetch(
      "https://api.fastsaver.io/v1/fetch?url=" +
      encodeURIComponent(endereco.href),
      {
        headers: {
          "X-Api-Key": process.env.FASTSAVER_API_KEY
        },
        signal: AbortSignal.timeout(30000)
      }
    );

    const resultado = await resposta.json();

    if (!resposta.ok || resultado.ok !== true) {
      return res.status(400).json({
        erro: "Não foi possível obter esse vídeo. Ele pode estar privado, removido ou indisponível."
      });
    }

    if (
      resultado.type !== "video" ||
      typeof resultado.download_url !== "string"
    ) {
      return res.status(400).json({
        erro: "Esse link não contém um vídeo compatível."
      });
    }

    const video = await baixarVideoSeguro(
      resultado.download_url
    );

    const titulo = String(
      req.body.title || resultado.caption || "Minha figurinha"
    ).trim().slice(0, 80);

    const enquadramento = String(
      req.body.framing || "preencher"
    );

    const figurinha = await processarVideo(
      req,
      video,
      titulo,
      enquadramento,
      "video/mp4"
    );

    res.json({
      mensagem: "Figurinha criada e enviada para aprovação!",
      plataforma,
      figurinha
    });

  } catch (erro) {
    console.error("Erro na importação:", erro);

    res.status(400).json({
      erro: erro.message || "Não foi possível importar o vídeo."
    });
  }
});

// ---------- ENVIAR VÍDEO DO CELULAR ----------

app.post(
  "/api/figurinhas",
  autenticar,
  upload.single("video"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          erro: "Selecione um vídeo."
        });
      }

      const titulo = String(
        req.body.title || "Minha figurinha"
      ).trim().slice(0, 80);

      const enquadramento = String(
        req.body.framing || "preencher"
      );

      const figurinha = await processarVideo(
        req,
        req.file.buffer,
        titulo,
        enquadramento,
        req.file.mimetype
      );

      res.json({
        mensagem: "Figurinha enviada para aprovação!",
        figurinha
      });

    } catch (erro) {
      console.error("Erro ao criar figurinha:", erro);

      res.status(400).json({
        erro: erro.message || "Não foi possível criar a figurinha."
      });
    }
  }
);

// ---------- FIGURINHAS PÚBLICAS ----------

app.get("/api/figurinhas", async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, image_url, audio_url")
      .eq("status", "approved")
      .order("created_at", { ascending: false });

    if (error) throw error;

    const resultado = await Promise.all(
      (data || []).map(async item => ({
        id: item.id,
        nome: item.title,
        imagem: await criarUrlAssinada(item.image_url),
        audio: await criarUrlAssinada(item.audio_url)
      }))
    );

    res.json(resultado);
  } catch (erro) {
    console.error("Erro ao listar figurinhas:", erro);

    res.status(500).json({
      erro: "Não foi possível carregar as figurinhas."
    });
  }
});

// ---------- MODERAÇÃO ----------

app.get("/api/moderador/pendentes", moderador, async (req, res) => {
  try {
    const { data, error } = await supabase
      .from("stickers")
      .select("id, title, video_url, image_url, audio_url, created_at")
      .eq("status", "pending")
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

app.post(
  "/api/moderador/figurinhas/:id/aprovar",
  moderador,
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("stickers")
        .update({ status: "approved" })
        .eq("id", req.params.id)
        .eq("status", "pending")
        .select("id")
        .single();

      if (error || !data) {
        return res.status(404).json({
          erro: "Figurinha não encontrada ou já analisada."
        });
      }

      res.json({
        mensagem: "Figurinha aprovada!"
      });
    } catch (erro) {
      console.error(erro);

      res.status(500).json({
        erro: "Não foi possível aprovar."
      });
    }
  }
);

app.post(
  "/api/moderador/figurinhas/:id/rejeitar",
  moderador,
  async (req, res) => {
    try {
      const { data, error } = await supabase
        .from("stickers")
        .update({ status: "rejected" })
        .eq("id", req.params.id)
        .eq("status", "pending")
        .select("id")
        .single();

      if (error || !data) {
        return res.status(404).json({
          erro: "Figurinha não encontrada ou já analisada."
        });
      }

      res.json({
        mensagem: "Figurinha rejeitada."
      });
    } catch (erro) {
      console.error(erro);

      res.status(500).json({
        erro: "Não foi possível rejeitar."
      });
    }
  }
);

// ---------- ERROS ----------

app.use((erro, req, res, next) => {
  console.error("Erro no servidor:", erro.message);

  if (erro instanceof multer.MulterError) {
    return res.status(400).json({
      erro: erro.code === "LIMIT_FILE_SIZE"
        ? "O vídeo ultrapassa o limite de 30 MB."
        : "Erro ao enviar o vídeo."
    });
  }

  res.status(400).json({
    erro: erro.message || "Ocorreu um erro."
  });
});

// ---------- INICIAR SERVIDOR ----------

app.listen(PORT, () => {
  console.log(`Figurinhas com áudio rodando na porta ${PORT}`);
});
