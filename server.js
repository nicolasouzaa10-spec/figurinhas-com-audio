
const express = require("express");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");
const { promisify } = require("util");

const app = express();
const execFileAsync = promisify(execFile);

const PORT = process.env.PORT || 3000;
const ffmpeg = require("ffmpeg-static");

const publicDir = path.join(__dirname, "public");
const stickersDir = path.join(publicDir, "figurinhas");
const generatedDir = path.join(publicDir, "geradas");

app.use(express.static(publicDir));

async function converter(video) {
  const nome = path.parse(video).name;

  const entrada = path.join(stickersDir, video);
  const imagem = path.join(generatedDir, `${nome}.webp`);
  const audio = path.join(generatedDir, `${nome}.mp3`);

  await fs.promises.mkdir(generatedDir, { recursive: true });

  const original = await fs.promises.stat(entrada);

  let precisaConverter = true;

  try {
    const imagemStat = await fs.promises.stat(imagem);
    const audioStat = await fs.promises.stat(audio);

    precisaConverter =
      imagemStat.mtimeMs < original.mtimeMs ||
      audioStat.mtimeMs < original.mtimeMs;
  } catch {
    precisaConverter = true;
  }

  if (precisaConverter) {
    await execFileAsync(ffmpeg, [
      "-y",
      "-i", entrada,
      "-vf",
      "fps=12,scale=512:512:force_original_aspect_ratio=decrease:flags=lanczos,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=black",
      "-c:v", "libwebp",
      "-lossless", "0",
      "-q:v", "60",
      "-loop", "0",
      "-an",
      imagem
    ]);

    await execFileAsync(ffmpeg, [
      "-y",
      "-i", entrada,
      "-map", "0:a:0",
      "-vn",
      "-c:a", "libmp3lame",
      "-q:a", "4",
      audio
    ]);
  }

  return {
    nome: nome: "Seja bem-vindo ano novo",
    imagem: `/geradas/${encodeURIComponent(nome)}.webp`,
    audio: `/geradas/${encodeURIComponent(nome)}.mp3`
  };
}

app.get("/api/figurinhas", async (req, res) => {
  try {
    if (!fs.existsSync(stickersDir)) {
      return res.json([]);
    }

    const arquivos = await fs.promises.readdir(stickersDir);

    const videos = arquivos.filter(arquivo =>
      /\.(mp4|mov|webm)$/i.test(arquivo)
    );

    const resultado = [];

    for (const video of videos) {
      try {
        resultado.push(await converter(video));
      } catch (erro) {
        console.error("Erro ao converter:", video, erro.message);
      }
    }

    res.json(resultado);
  } catch (erro) {
    console.error("Erro na API:", erro);
    res.status(500).json({
      erro: "Não foi possível carregar as figurinhas."
    });
  }
});

app.listen(PORT, () => {
  console.log(`Figurinhas com áudio rodando na porta ${PORT}`);
});
