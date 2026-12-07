const express = require("express");
const mongoose = require("mongoose");
const User = require("./models/User");
const Activity = require("./models/Activity");
const ReadingSession = require("./models/ReadingSession");
const ChatMessage = require("./models/ChatMessage");
const MuralMessage = require("./models/MuralMessage");
const CourseAnalytics = require("./models/CourseAnalytics");
const DevocionalProgress = require("./models/DevocionalProgress");
const Enquete = require("./models/Enquete");
const EnqueteComentario = require("./models/EnqueteComentario");
const EnqueteDesafio = require("./models/EnqueteDesafio");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// =====================================================
// DATA E CALENDÁRIO DO BRASIL
// =====================================================

function obterDataBrasil(data = new Date()) {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "America/Sao_Paulo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(data);
}


function diferencaDiasBrasil(dataMaisRecente, dataMaisAntiga) {
    const maisRecente = Date.parse(
        `${obterDataBrasil(dataMaisRecente)}T00:00:00Z`
    );

    const maisAntiga = Date.parse(
        `${obterDataBrasil(dataMaisAntiga)}T00:00:00Z`
    );

    return Math.round(
        (maisRecente - maisAntiga) / 86400000
    );
}

// =====================================================
// DEVOCIONAL — CONTROLE SEMANAL
// =====================================================


const DURACAO_JORNADA_DEVOCIONAL =
    7 * 24 * 60 * 60 * 1000;

function jornadaDevocionalExpirada(progresso) {
    if (!progresso || !progresso.dataInicio) {
        return true;
    }

    return (
        Date.now() >=
        new Date(progresso.dataInicio).getTime() +
        DURACAO_JORNADA_DEVOCIONAL
    );
}

function obterDiaJornadaDevocional(progresso) {
    if (!progresso || !progresso.dataInicio) {
        return 0;
    }

    const inicio = new Date(progresso.dataInicio).getTime();
    const diferenca = Date.now() - inicio;

    return Math.min(
        7,
        Math.floor(diferenca / (24 * 60 * 60 * 1000)) + 1
    );
}

async function obterJornadaAtiva(usuarioId) {
    const progresso = await DevocionalProgress.findOne({
        usuarioId,
        ativa: true
    }).sort({ dataInicio: -1, createdAt: -1 });

    console.log("===== BUSCA JORNADA ATIVA =====");
    console.log("USUÁRIO:", String(usuarioId));
    console.log("DOCUMENTO:", progresso ? String(progresso._id) : "NENHUM");
    console.log("LEITURA:", progresso?.leituraSegundos);
    console.log("MURAL:", progresso?.participacoesMural);
    console.log("ATIVA:", progresso?.ativa);
    console.log("===============================");

    if (progresso && jornadaDevocionalExpirada(progresso)) {
        progresso.ativa = false;
        await progresso.save();
        return null;
    }

    return progresso;
}


async function registrarCheckinDevocional(usuarioId) {
    const progresso = await obterJornadaAtiva(usuarioId);
    if (!progresso) return;

    const hoje = obterDataBrasil();

    if (!progresso.checkins.includes(hoje)) {
        progresso.checkins.push(hoje);
        await progresso.save();
    }

    await verificarRecompensaDevocional(usuarioId);
}


async function registrarLeituraDevocional(usuarioId, segundos) {
    try {
        const segundosAdicionar = Math.max(0, Number(segundos) || 0);

        if (segundosAdicionar <= 0) return;

        console.log("===== REGISTRO DEVOCIONAL =====");
        console.log("USUÁRIO:", String(usuarioId));
        console.log("SEGUNDOS:", segundosAdicionar);

        // Usa exatamente a mesma jornada selecionada pelo mural.
        const progresso = await obterJornadaAtiva(usuarioId);

        if (!progresso) {
            console.log("ERRO: Nenhuma jornada ativa encontrada.");
            return;
        }

        console.log("DOCUMENTO SELECIONADO:", String(progresso._id));
        console.log("MURAL:", progresso.participacoesMural);
        console.log("TEMPO ANTES:", progresso.leituraSegundos);

        progresso.leituraSegundos = Math.min(
            (Number(progresso.leituraSegundos) || 0) + segundosAdicionar,
            180 * 60
        );

        await progresso.save();

        console.log("TEMPO DEPOIS:", progresso.leituraSegundos);
        console.log("DOCUMENTO ATUALIZADO:", String(progresso._id));
        console.log("===============================");

        await verificarRecompensaDevocional(usuarioId);

    } catch (erro) {
        console.error("ERRO AO REGISTRAR LEITURA DEVOCIONAL:", erro);
    }
}


async function registrarParticipacaoMural(usuarioId) {
    const progresso = await obterJornadaAtiva(usuarioId);
    if (!progresso) return;

    progresso.participacoesMural = Math.min(
        (progresso.participacoesMural || 0) + 1,
        4
    );

    await progresso.save();

    await verificarRecompensaDevocional(usuarioId);
}



// =====================================================
// DEVOCIONAL — RECOMPENSA SEMANAL
// =====================================================


async function verificarRecompensaDevocional(usuarioId) {
    const progresso = await obterJornadaAtiva(usuarioId);

    if (!progresso || progresso.recompensaConcedida) {
        return;
    }

    const checkins = (progresso.checkins || []).length;
    const leitura = progresso.leituraSegundos || 0;
    const mural = progresso.participacoesMural || 0;
    const palavra = progresso.palavraConcluida === true;

    const concluido =
        checkins >= 7 &&
        leitura >= 180 * 60 &&
        mural >= 4 &&
        palavra;

    if (!concluido) return;

    // Marca antes de entregar para evitar duplicidade.
    progresso.recompensaConcedida = true;
    await progresso.save();

    try {
        const usuario = await User.findById(usuarioId);

        if (!usuario) {
            progresso.recompensaConcedida = false;
            await progresso.save();
            return;
        }

        await adicionarRecompensa(
            usuario,
            270,
            200,
            "devocional_semanal",
            "Jornada devocional de 7 dias concluída"
        );

        await usuario.save();

    } catch (erro) {
        progresso.recompensaConcedida = false;
        await progresso.save();

        console.error("Erro ao entregar recompensa devocional:", erro);
    }
}



// =====================================================
// CONEXÃO COM MONGODB — VERCEL
// =====================================================

let conexaoMongoDB = null;

async function conectarMongoDB() {

    // Já conectado
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    // Já existe uma conexão em andamento
    if (conexaoMongoDB) {
        return conexaoMongoDB;
    }

    // Verificar variável de ambiente
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI não configurada.");
    }

    conexaoMongoDB = mongoose.connect(
        process.env.MONGODB_URI,
        {
            serverSelectionTimeoutMS: 10000
        }
    )
    .then(() => {
        console.log("MongoDB conectado com sucesso.");
        return mongoose.connection;
    })
    .catch((erro) => {

        conexaoMongoDB = null;

        console.error("ERRO NA CONEXÃO MONGODB:", erro);

        throw erro;
    });

    return conexaoMongoDB;
}



 // =====================================================
 // MIDDLEWARE GLOBAL — GARANTIR MONGODB NAS ROTAS API
 // =====================================================

app.use("/api", async (req, res, next) => {

    try {

        await conectarMongoDB();

        next();

    } catch (erro) {

        console.error(
            "ERRO AO CONECTAR MONGODB NA API:",
            erro
        );

        return res.status(503).json({

            sucesso: false,

            mensagem: "Banco de dados temporariamente indisponível."

        });

    }

});


// =====================================================
// ANALYTICS — CURSO CRIADOR PRO
// =====================================================

app.post("/api/curso/analytics", async (req, res) => {

    try {

        await conectarMongoDB();

        const { tipo, tempoAssistido } = req.body;

        const tiposPermitidos = [
            "acesso",
            "compra",
            "video_inicio",
            "video_tempo"
        ];

        if (!tiposPermitidos.includes(tipo)) {

            return res.status(400).json({
                sucesso: false,
                mensagem: "Tipo de evento inválido."
            });

        }

        const registro = await CourseAnalytics.create({

            tipo,

            tempoAssistido:
                Number(tempoAssistido) || 0

        });

        return res.status(201).json({

            sucesso: true,

            id: registro._id

        });

    } catch (erro) {

    console.error(
        "ERRO AO REGISTRAR ANALYTICS DO CURSO:"
    );

    console.error(erro);

    return res.status(500).json({

        sucesso: false,

        mensagem: "Erro ao registrar evento.",

        erro: erro.message,

        nome: erro.name

    });

}

});


// =====================================================
// ANALYTICS — DADOS DO CURSO
// =====================================================

console.log(
    "🔥 ROTA ANALYTICS CARREGADA NA VERCEL"
);

app.get("/api/curso/analytics", async (req, res) => {

    console.log(
        "🔥 GET /api/curso/analytics FOI EXECUTADO"
    );

    try {

        console.log(
            "ANALYTICS 1 - entrou no try"
        );

        await conectarMongoDB();

        console.log(
            "ANALYTICS 2 - Mongo conectado"
        );

        const resultados =
            await CourseAnalytics.aggregate([
                {
                    $group: {

                        _id: "$tipo",

                        total: {
                            $sum: 1
                        },

                        tempo: {
                            $sum: "$tempoAssistido"
                        }

                    }
                }
            ]);

        console.log(
            "ANALYTICS 3 - aggregate executado"
        );

        console.log(
            "RESULTADOS:",
            resultados
        );

        const dados = {

            acessos: 0,

            compras: 0,

            videoInicio: 0,

            tempoAssistido: 0

        };

        resultados.forEach(item => {

            if (item._id === "acesso") {

                dados.acessos =
                    item.total;

            }

            if (item._id === "compra") {

                dados.compras =
                    item.total;

            }

            if (item._id === "video_inicio") {

                dados.videoInicio =
                    item.total;

            }

            if (item._id === "video_tempo") {

                dados.tempoAssistido =
                    item.tempo;

            }

        });

        console.log(
            "ANALYTICS 4 - dados montados",
            dados
        );

        return res.status(200).json({

            sucesso: true,

            dados

        });

    } catch (erro) {

        console.error(
            "ERRO AO BUSCAR ANALYTICS DO CURSO:"
        );

        console.error(erro);

        return res.status(500).json({

            sucesso: false,

            mensagem:
                "Erro ao buscar analytics.",

            erro:
                process.env.NODE_ENV === "production"
                    ? undefined
                    : erro.message

        });

    }

});


// =====================================================
// SISTEMA DE NÍVEL — XP
// =====================================================

function calcularProgressoNivel(xp) {

    const NIVEL_MAXIMO = 100;

    const xpTotalParaNivel = (nivel) => {

        if (nivel <= 1) {
            return 0;
        }

        return Math.floor(
            50 * Math.pow(nivel - 1, 1.55)
        );
    };

    if (xp >= xpTotalParaNivel(NIVEL_MAXIMO)) {

        return {

            nivel: NIVEL_MAXIMO,

            xpNoNivel:
                xpTotalParaNivel(NIVEL_MAXIMO),

            xpNecessario: 0,

            progressoNivel: 100

        };

    }

    let nivel = 1;

    while (
        nivel < NIVEL_MAXIMO &&
        xp >= xpTotalParaNivel(nivel + 1)
    ) {

        nivel++;

    }

    const xpInicioNivel =
        xpTotalParaNivel(nivel);

    const xpProximoNivel =
        xpTotalParaNivel(nivel + 1);

    const xpNoNivel =
        xp - xpInicioNivel;

    const xpNecessario =
        xpProximoNivel - xpInicioNivel;

    const progressoNivel = Math.min(
        Math.max(
            Math.floor(
                (xpNoNivel / xpNecessario) * 100
            ),
            0
        ),
        100
    );

    return {

        nivel,

        xpNoNivel,

        xpNecessario,

        progressoNivel

    };

}


async function adicionarRecompensa(
    usuario,
    xpGanho = 0,
    pontosGanhos = 0,
    tipo = "recompensa",
    descricao = "Recompensa recebida"
) {

    usuario.xp =
        (usuario.xp || 0) + xpGanho;

    usuario.pontos =
        (usuario.pontos || 0) + pontosGanhos;

    const progresso =
        calcularProgressoNivel(usuario.xp);

    usuario.nivel =
        progresso.nivel;

    await Activity.create({

        usuarioId:
            usuario._id,

        tipo,

        descricao,

        xp:
            xpGanho,

        pontos:
            pontosGanhos

    });

    return progresso;

}


// =====================================================
// CADASTRO DE USUÁRIO
// =====================================================

app.post("/api/users/register", async (req, res) => {

    try {

        await conectarMongoDB();

        const {
            nome,
            email,
            senha
        } = req.body;

        if (!nome || !email || !senha) {

            return res.status(400).json({

                sucesso: false,

                mensagem:
                    "Nome, email e senha são obrigatórios."

            });

        }

        if (senha.length < 6) {

            return res.status(400).json({

                sucesso: false,

                mensagem:
                    "A senha precisa ter pelo menos 6 caracteres."

            });

        }

        const emailNormalizado =
            email.toLowerCase().trim();

        const usuarioExistente =
            await User.findOne({
                email: emailNormalizado
            });

        if (usuarioExistente) {

            return res.status(409).json({

                sucesso: false,

                mensagem:
                    "Este email já está cadastrado."

            });

        }

        const senhaHash =
            await bcrypt.hash(senha, 10);

        const usuario =
            await User.create({

                nome:
                    nome.trim(),

                email:
                    emailNormalizado,

                senha:
                    senhaHash

            });

        const token =
            jwt.sign(

                {
                    id:
                        usuario._id.toString()
                },

                process.env.JWT_SECRET,

                {
                    expiresIn: "7d"
                }

            );

        return res.status(201).json({

            sucesso: true,

            mensagem:
                "Usuário cadastrado com sucesso!",

            token,

            usuario: {

                id:
                    usuario._id,

                nome:
                    usuario.nome,

                email:
                    usuario.email,

                foto:
                    usuario.foto,

                pontos:
                    usuario.pontos,

                nivel:
                    usuario.nivel,

                diasLogados:
                    usuario.diasLogados,

                capitulosBibliaLidos:
                    usuario.capitulosBibliaLidos,

                missoesConcluidas:
                    usuario.missoesConcluidas,

                criadoEm:
                    usuario.criadoEm

            }

        });

    } catch (error) {

        console.error(
            "ERRO AO CADASTRAR USUARIO:"
        );

        console.error(error);

        return res.status(500).json({

            sucesso: false,

            mensagem:
                "Erro ao cadastrar usuário.",

            erro:
                error.message

        });

    }

});


// =====================================================
// LOGIN DE USUÁRIO
// =====================================================

app.post("/api/users/login", async (req, res) => {

    try {

  await conectarMongoDB();

        const {
            email,
            senha
        } = req.body;

        if (!email || !senha) {

            return res.status(400).json({

                sucesso: false,

                mensagem:
                    "Email e senha são obrigatórios."

            });

        }

        const emailNormalizado =
            email.toLowerCase().trim();

        const usuario =
            await User.findOne({

                email:
                    emailNormalizado

            });

        if (!usuario) {

            return res.status(401).json({

                sucesso: false,

                mensagem:
                    "Email ou senha incorretos."

            });

        }

        const senhaCorreta =
            await bcrypt.compare(
                senha,
                usuario.senha
            );

        if (!senhaCorreta) {

            return res.status(401).json({

                sucesso: false,

                mensagem:
                    "Email ou senha incorretos."

            });

        }

        const token =
            jwt.sign(

                {
                    id:
                        usuario._id.toString()
                },

                process.env.JWT_SECRET,

                {
                    expiresIn: "7d"
                }

            );

        return res.status(200).json({

            sucesso: true,

            mensagem:
                "Login realizado com sucesso!",

            token,

            usuario: {

                id:
                    usuario._id,

                nome:
                    usuario.nome,

                email:
                    usuario.email,

                foto:
                    usuario.foto,

                pontos:
                    usuario.pontos,

                nivel:
                    usuario.nivel,

                diasLogados:
                    usuario.diasLogados,

                ultimoCheckin:
                    usuario.ultimoCheckin,

                capitulosBibliaLidos:
                    usuario.capitulosBibliaLidos,

                missoesConcluidas:
                    usuario.missoesConcluidas,

                criadoEm:
                    usuario.criadoEm

            }

        });

    } catch (error) {

        console.error(
            "ERRO AO FAZER LOGIN:"
        );

        console.error(error);

        return res.status(500).json({

            sucesso: false,

            mensagem:
                "Erro ao realizar login.",

            erro:
                error.message

        });

    }

});


// =====================================================
// MIDDLEWARE — AUTENTICAÇÃO JWT
// =====================================================

const autenticarToken =
    (req, res, next) => {

        try {

            const authHeader =
                req.headers.authorization;

            if (
                !authHeader ||
                !authHeader.startsWith("Bearer ")
            ) {

                return res.status(401).json({

                    sucesso: false,

                    mensagem:
                        "Token não informado."

                });

            }

            const token =
                authHeader.split(" ")[1];

            const decoded =
                jwt.verify(
                    token,
                    process.env.JWT_SECRET
                );

            req.usuarioId =
                decoded.id;

            next();

        } catch (error) {

            return res.status(401).json({

                sucesso: false,

                mensagem:
                    "Token inválido ou expirado."

            });

        }

    };


// =====================================================
// ENQUETES — SISTEMA DIÁRIO COM GEMINI
// =====================================================

async function gerarEnqueteGemini() {

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error("GEMINI_API_KEY não configurada na Vercel.");
    }

    const modelo = "gemini-3.5-flash-lite";

    const prompt = `
Crie uma enquete bíblica diária para a comunidade cristã A Bíblia Revela.

Regras:
- Crie uma pergunta interessante, clara e relacionada à Bíblia.
- Crie exatamente 4 alternativas curtas e diferentes.
- Deve existir somente UMA alternativa correta.
- Informe o índice da alternativa correta em respostaCorreta.
- O índice começa em 0.
- Crie uma explicação bíblica clara.
- Informe a referência bíblica exata.
- Retorne somente JSON válido, sem Markdown.

Formato:

{
  "pergunta": "Sua pergunta aqui?",
  "opcoes": [
    "Opção 1",
    "Opção 2",
    "Opção 3",
    "Opção 4"
  ],
  "respostaCorreta": 0,
  "explicacao": "Explicação bíblica.",
  "referencia": "Livro capítulo:versículo"
}
`;

    let resposta;

    const maxTentativas = 3;
    const esperaEntreTentativas = 15000;

    for (
        let tentativa = 1;
        tentativa <= maxTentativas;
        tentativa++
    ) {

        try {

            resposta = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${modelo}:generateContent`,
                {
                    method: "POST",

                    headers: {
                        "Content-Type": "application/json",
                        "x-goog-api-key": apiKey
                    },

                    body: JSON.stringify({
                        contents: [{
                            parts: [{
                                text: prompt
                            }]
                        }],

                        generationConfig: {
                            responseMimeType: "application/json",
                            temperature: 0.8,
                            maxOutputTokens: 500
                        }
                    })
                }
            );

            if (resposta.ok) {
                break;
            }

            const detalhe = await resposta.text();

            const erroTemporario = [
                429, 500, 502, 503, 504
            ].includes(resposta.status);

            if (!erroTemporario || tentativa === maxTentativas) {
                throw new Error(
                    `Erro Gemini (${resposta.status}): ${detalhe}`
                );
            }

            console.warn(
                `Gemini indisponível. Tentativa ${tentativa}/${maxTentativas}.`
            );

        } catch (erro) {

            if (
                erro.message.startsWith("Erro Gemini") ||
                tentativa === maxTentativas
            ) {
                throw erro;
            }

            console.warn(
                "Falha de conexão com Gemini:",
                erro.message
            );
        }

        await new Promise(resolve =>
            setTimeout(resolve, esperaEntreTentativas)
        );
    }

    if (!resposta || !resposta.ok) {
        throw new Error("Gemini não conseguiu gerar a enquete.");
    }

    const resultado = await resposta.json();

    const texto = resultado.candidates?.[0]?.content?.parts
        ?.map(parte => parte.text || "")
        .join("")
        .trim();

    if (!texto) {
        throw new Error("Gemini não retornou conteúdo.");
    }

    let dados;

    try {
        dados = JSON.parse(texto);
    } catch (erro) {
        throw new Error("Gemini retornou JSON inválido: " + texto);
    }

    const pergunta = String(dados.pergunta || "").trim();

    const opcoes = Array.isArray(dados.opcoes)
        ? dados.opcoes.map(opcao => String(opcao).trim())
        : [];

    const respostaCorreta = Number(dados.respostaCorreta);

    const explicacao = String(dados.explicacao || "").trim();

    const referencia = String(dados.referencia || "").trim();

    if (
        !pergunta ||
        pergunta.length > 300 ||
        opcoes.length !== 4 ||
        opcoes.some(opcao => !opcao || opcao.length > 120) ||
        new Set(opcoes.map(opcao => opcao.toLowerCase())).size !== 4 ||
        !Number.isInteger(respostaCorreta) ||
        respostaCorreta < 0 ||
        respostaCorreta > 3 ||
        !explicacao ||
        explicacao.length > 1500 ||
        !referencia ||
        referencia.length > 150
    ) {
        throw new Error("A enquete gerada pela Gemini é inválida.");
    }

    // EMBARALHAR ALTERNATIVAS PRESERVANDO A RESPOSTA CORRETA

    const alternativas = opcoes.map((texto, indice) => ({
        texto,
        correta: indice === respostaCorreta
    }));

    // Fisher-Yates

    for (let i = alternativas.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [alternativas[i], alternativas[j]] =
            [alternativas[j], alternativas[i]];
    }

    const opcoesEmbaralhadas = alternativas.map(item => ({
        texto: item.texto
    }));

    const novaRespostaCorreta = alternativas.findIndex(
        item => item.correta
    );

    console.log(
        `Resposta correta posicionada na alternativa ${novaRespostaCorreta + 1}`
    );

    return {
        pergunta,
        opcoes: opcoesEmbaralhadas,
        respostaCorreta: novaRespostaCorreta,
        explicacao,
        referencia
    };
}

// =====================================================
// ENQUETES — GARANTIR ENQUETE DO DIA
// =====================================================



// =====================================================
// ENQUETES — GARANTIR ENQUETE DO DIA
// =====================================================

function normalizarPerguntaEnquete(texto) {
    const ignorar = new Set([
        "qual", "quais", "foi", "foram", "uma", "um",
        "de", "da", "do", "das", "dos", "em", "no",
        "na", "nos", "nas", "que", "quem", "como",
        "onde", "quando", "por", "para", "com", "ao",
        "aos", "e", "ou", "o", "a", "os", "as"
    ]);

    return String(texto || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^\w\s]/g, " ")
        .split(/\s+/)
        .filter(p => p.length > 2 && !ignorar.has(p));
}

function calcularSimilaridadePerguntas(a, b) {
    const A = new Set(normalizarPerguntaEnquete(a));
    const B = new Set(normalizarPerguntaEnquete(b));
    const iguais = [...A].filter(p => B.has(p));
    const total = new Set([...A, ...B]).size;

    return total ? iguais.length / total : 0;
}


async function gerarEnqueteSemRepetir(hoje) {
    const anteriores = await Enquete.find({})
        .select("pergunta")
        .sort({ data: -1 })
        .limit(50)
        .lean();

    let melhorEnquete = null;
    let menorSimilaridade = Infinity;

    for (let tentativa = 1; tentativa <= 3; tentativa++) {
        const gerada = await gerarEnqueteGemini();

        const maiorSimilaridade = anteriores.reduce((maior, enquete) => {
            const similaridade = calcularSimilaridadePerguntas(
                gerada.pergunta,
                enquete.pergunta
            );

            return Math.max(maior, similaridade);
        }, 0);

        console.log(
            `Tentativa ${tentativa}/3 — similaridade: ${(maiorSimilaridade * 100).toFixed(1)}%`
        );

        if (maiorSimilaridade < menorSimilaridade) {
            menorSimilaridade = maiorSimilaridade;
            melhorEnquete = gerada;
        }

        if (maiorSimilaridade < 0.55) {
            console.log("Enquete aprovada: sem repetição forte.");
            return gerada;
        }
    }

    console.log(
        `Limite de tentativas atingido. Utilizando a melhor pergunta: ${(menorSimilaridade * 100).toFixed(1)}% de similaridade.`
    );

    return melhorEnquete;
}

async function obterOuCriarEnqueteDoDia() {
    const hoje = obterDataBrasil();

    let enquete = await Enquete.findOne({ data: hoje });

    if (enquete) {
        return enquete;
    }

    const gerada = await gerarEnqueteSemRepetir(hoje);

    try {
        enquete = await Enquete.create({
            data: hoje,
            pergunta: gerada.pergunta,
            opcoes: gerada.opcoes,

            // Novos dados gerados pela Gemini
            respostaCorreta: gerada.respostaCorreta,
            explicacao: gerada.explicacao,
            referencia: gerada.referencia,

            votos: []
        });

        return enquete;

    } catch (error) {
        if (error.code === 11000) {
            enquete = await Enquete.findOne({ data: hoje });

            if (enquete) {
                return enquete;
            }
        }

        throw error;
    }
}


// =====================================================
// ENQUETES — FORMATAR RESULTADO
// =====================================================


function formatarEnquete(enquete, usuarioId = null) {
    const totalVotos = enquete.votos.length;

    const opcoes = enquete.opcoes.map((opcao, indice) => {
        const quantidade = enquete.votos.filter(
            voto => voto.opcao === indice
        ).length;

        return {
            indice,
            texto: opcao.texto,
            votos: quantidade,
            percentual: totalVotos > 0
                ? Math.round((quantidade / totalVotos) * 100)
                : 0
        };
    });

    const meuVoto = usuarioId
        ? enquete.votos.find(
            voto => voto.usuarioId.toString() === usuarioId.toString()
        )
        : null;

    return {
        id: enquete._id,
        data: enquete.data,
        pergunta: enquete.pergunta,
        opcoes,

        // RESPOSTA E EXPLICAÇÃO GERADAS PELO GEMINI
        respostaCorreta: enquete.respostaCorreta,
        explicacao: enquete.explicacao || "",
        referencia: enquete.referencia || "",

        totalVotos,
        jaVotei: !!meuVoto,
        meuVoto: meuVoto ? meuVoto.opcao : null,
        criadaEm: enquete.createdAt
    };
}


// =====================================================
// ENQUETES — OCULTAR PERGUNTA E RESPOSTA
// =====================================================

function obterUsuarioIdOpcional(req) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return null;
    }

    try {
        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        return decoded.id;

    } catch (erro) {
        return null;
    }
}


function formatarEnqueteBloqueada(enquete) {
    const resultado = formatarEnquete(enquete, null);

    return {
        ...resultado,
        pergunta: null,
        opcoes: [],
        respostaCorreta: null,
        explicacao: "",
        referencia: "",
        totalVotos: 0,
        jaVotei: false,
        meuVoto: null,
        desafioIniciado: false
    };
}


function formatarEnqueteEmAndamento(enquete, usuarioId) {
    const resultado = formatarEnquete(enquete, usuarioId);

    return {
        ...resultado,

        opcoes: resultado.opcoes.map(opcao => ({
            indice: opcao.indice,
            texto: opcao.texto,
            votos: 0,
            percentual: 0
        })),

        respostaCorreta: null,
        explicacao: "",
        referencia: "",
        totalVotos: 0,
        desafioIniciado: true
    };
}


// =====================================================
// ENQUETES — BUSCAR ENQUETE ATUAL
// =====================================================
app.get("/api/enquetes/atual", async (req, res) => {

    try {

        const enquete = await obterOuCriarEnqueteDoDia();

        const usuarioId = obterUsuarioIdOpcional(req);

        // Visitante ainda não iniciou o desafio.
        if (!usuarioId) {
            return res.json({
                sucesso: true,
                enquete: formatarEnqueteBloqueada(enquete),
                desafioIniciado: false
            });
        }

        // Verifica se já votou.
        const voto = enquete.votos.find(
            item => item.usuarioId.toString() === usuarioId.toString()
        );

        if (voto) {
            return res.json({
                sucesso: true,
                enquete: formatarEnquete(enquete, usuarioId),
                desafioConcluido: true
            });
        }

        const tentativa = await EnqueteDesafio.findOne({
            enqueteId: enquete._id,
            usuarioId
        });

        // Ainda não iniciou.
        if (!tentativa) {
            return res.json({
                sucesso: true,
                enquete: formatarEnqueteBloqueada(enquete),
                desafioIniciado: false
            });
        }

        const expiraEm =
            new Date(tentativa.iniciadoEm.getTime() + 20000);

        const restante = expiraEm.getTime() - Date.now();

        // Tempo encerrado.
        if (
            tentativa.status === "expirado" ||
            restante <= 0
        ) {

            if (tentativa.status === "iniciado") {
                tentativa.status = "expirado";
                await tentativa.save();
            }

            return res.json({
                sucesso: true,
                enquete: formatarEnquete(enquete, usuarioId),
                desafioExpirado: true
            });
        }

        // Desafio ainda está em andamento.
        if (tentativa.status === "iniciado") {
            return res.json({
                sucesso: true,
                enquete: formatarEnqueteEmAndamento(
                    enquete,
                    usuarioId
                ),
                desafioIniciado: true,
                iniciadoEm: tentativa.iniciadoEm,
                expiraEm,
                tempoRestanteMs: restante
            });
        }

        return res.json({
            sucesso: true,
            enquete: formatarEnquete(enquete, usuarioId),
            desafioConcluido: true
        });

    } catch (error) {

        console.error("ERRO AO BUSCAR ENQUETE ATUAL:", error);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Não foi possível carregar a enquete."
        });
    }
});


// =====================================================
// ENQUETES — BUSCAR HISTÓRICO
// =====================================================

app.get("/api/enquetes/historico", async (req, res) => {

    try {

        const hoje = obterDataBrasil();

        const usuarioId = obterUsuarioIdOpcional(req);

        const pagina = Math.max(
            1,
            Number.parseInt(req.query.pagina, 10) || 1
        );

        const limite = 20;

        const [enquetes, total] = await Promise.all([

            Enquete.find({
                data: { $lt: hoje }
            })
                .sort({ data: -1 })
                .skip((pagina - 1) * limite)
                .limit(limite)
                .lean(),

            Enquete.countDocuments({
                data: { $lt: hoje }
            })

        ]);

        return res.status(200).json({

            sucesso: true,

            enquetes: enquetes.map(enquete =>
                formatarEnquete(enquete, usuarioId)
            ),

            pagina,

            totalPaginas: Math.ceil(total / limite),

            totalEnquetes: total

        });

    } catch (error) {

        console.error(
            "ERRO AO BUSCAR HISTÓRICO DE ENQUETES:",
            error
        );

        return res.status(500).json({

            sucesso: false,

            mensagem: "Erro ao carregar o histórico."

        });

    }

});



// =====================================================
// ENQUETES — INICIAR DESAFIO DE 20 SEGUNDOS
// =====================================================

app.post(
    "/api/enquetes/:id/iniciar",
    autenticarToken,
    async (req, res) => {

        try {

            const { id } = req.params;

            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Enquete inválida."
                });
            }

            const enquete = await Enquete.findById(id);

            if (!enquete) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Enquete não encontrada."
                });
            }

            // Só a enquete do dia possui cronômetro.
            if (enquete.data !== obterDataBrasil()) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Esta enquete não utiliza cronômetro."
                });
            }

            const jaVotou = enquete.votos.some(
                voto =>
                    voto.usuarioId.toString() ===
                    req.usuarioId.toString()
            );

            if (jaVotou) {
                return res.status(409).json({
                    sucesso: false,
                    mensagem: "Você já respondeu à enquete."
                });
            }

            let tentativa = await EnqueteDesafio.findOne({
                enqueteId: id,
                usuarioId: req.usuarioId
            });

            if (!tentativa) {

                try {

                    tentativa = await EnqueteDesafio.create({
                        enqueteId: id,
                        usuarioId: req.usuarioId,
                        iniciadoEm: new Date(),
                        status: "iniciado"
                    });

                } catch (erro) {

                    // Protege contra dois cliques simultâneos.
                    if (erro.code !== 11000) throw erro;

                    tentativa = await EnqueteDesafio.findOne({
                        enqueteId: id,
                        usuarioId: req.usuarioId
                    });
                }
            }

            if (!tentativa || tentativa.status !== "iniciado") {
                return res.status(409).json({
                    sucesso: false,
                    desafioExpirado: tentativa?.status === "expirado",
                    mensagem: "Este desafio já foi encerrado."
                });
            }

            const expiraEm = new Date(
                tentativa.iniciadoEm.getTime() + 20000
            );

            const restante = expiraEm.getTime() - Date.now();

            if (restante <= 0) {

                tentativa.status = "expirado";
                await tentativa.save();

                return res.status(410).json({
                    sucesso: false,
                    desafioExpirado: true,
                    mensagem: "Seu tempo acabou!"
                });
            }

            return res.json({
                sucesso: true,
                desafioIniciado: true,
                iniciadoEm: tentativa.iniciadoEm,
                expiraEm,
                tempoRestanteMs: restante,
                enquete: formatarEnqueteEmAndamento(
                    enquete,
                    req.usuarioId
                )
            });

        } catch (error) {

            console.error("ERRO AO INICIAR DESAFIO:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Não foi possível iniciar o desafio."
            });
        }
    }
);

// =====================================================
// ENQUETES — VOTAR
// =====================================================

app.post(
    "/api/enquetes/:id/votar",
    autenticarToken,
    async (req, res) => {
        try {
            const { id } = req.params;
            const opcao = Number(req.body.opcao);

            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Enquete inválida."
                });
            }

            if (!Number.isInteger(opcao) || opcao < 0 || opcao > 3) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Opção de voto inválida."
                });
            }

// =====================================================
// VALIDAR PRAZO DO DESAFIO DIÁRIO
// =====================================================

const enqueteAlvo = await Enquete.findById(id);

if (!enqueteAlvo) {
    return res.status(404).json({
        sucesso: false,
        mensagem: "Enquete não encontrada."
    });
}

let desafioDiario = false;

// A enquete atual exige desafio iniciado.
// Enquetes antigas continuam permitindo votação livre.
if (enqueteAlvo.data === obterDataBrasil()) {

    desafioDiario = true;

    const tentativa = await EnqueteDesafio.findOne({
        enqueteId: id,
        usuarioId: req.usuarioId
    });

    if (!tentativa || tentativa.status !== "iniciado") {
        return res.status(403).json({
            sucesso: false,
            mensagem: "Você precisa iniciar o desafio primeiro."
        });
    }

    const limite =
        tentativa.iniciadoEm.getTime() + 20000;

    if (Date.now() > limite) {

        tentativa.status = "expirado";
        await tentativa.save();

        return res.status(410).json({
            sucesso: false,
            desafioExpirado: true,
            mensagem: "Seu tempo acabou! Você perdeu a oportunidade de responder."
        });
    }
}


            const enquete = await Enquete.findOneAndUpdate(
                {
                    _id: id,
                    "votos.usuarioId": {
                        $ne: req.usuarioId
                    }
                },
                {
                    $push: {
                        votos: {
                            usuarioId: req.usuarioId,
                            opcao,
                            votadoEm: new Date()
                        }
                    }
                },
                {
                    new: true,
                    runValidators: true
                }
            );

            if (!enquete) {
                const existente = await Enquete.findById(id);

                if (!existente) {
                    return res.status(404).json({
                        sucesso: false,
                        mensagem: "Enquete não encontrada."
                    });
                }

                const jaVotou = existente.votos.some(
                    voto =>
                        voto.usuarioId.toString() ===
                        req.usuarioId.toString()
                );

                if (jaVotou) {
                    return res.status(409).json({
                        sucesso: false,
                        jaVotei: true,
                        mensagem: "Você já votou nesta enquete."
                    });
                }

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Não foi possível registrar seu voto."
                });
            }

if (desafioDiario) {

    await EnqueteDesafio.updateOne(
        {
            enqueteId: id,
            usuarioId: req.usuarioId
        },
        {
            $set: {
                status: "respondido"
            }
        }
    );

}

            return res.status(200).json({
                sucesso: true,
                mensagem: "Seu voto foi registrado!",
                enquete: formatarEnquete(enquete, req.usuarioId)
            });

        } catch (error) {
            console.error("ERRO AO REGISTRAR VOTO:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao registrar seu voto."
            });
        }
    }
);



// =====================================================
// ENQUETES — BUSCAR COMENTÁRIOS
// =====================================================


app.get("/api/enquetes/:id/comentarios", async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                sucesso: false,
                mensagem: "Enquete inválida."
            });
        }

        const enquete = await Enquete.findById(id);

        if (!enquete) {
            return res.status(404).json({
                sucesso: false,
                mensagem: "Enquete não encontrada."
            });
        }

        const usuarioId = obterUsuarioIdOpcional(req);

        const comentarios = await EnqueteComentario.find({
            enqueteId: id
        })
            .sort({ criadoEm: 1 })
            .lean();

        const mapa = new Map();

        comentarios.forEach(comentario => {
            const item = {
                id: comentario._id.toString(),
                usuarioId: comentario.usuarioId?.toString(),
                nome: comentario.nome,
                texto: comentario.texto,
                criadoEm: comentario.criadoEm,
                curtidas: (comentario.curtidas || []).length,
                curtidoPorMim: usuarioId
                    ? (comentario.curtidas || []).some(
                        usuario => usuario.toString() === usuarioId.toString()
                    )
                    : false,
                respostas: []
            };

            mapa.set(item.id, item);
        });

        const comentariosPrincipais = [];

        comentarios.forEach(comentario => {
            const item = mapa.get(comentario._id.toString());
            const paiId = comentario.respostaA?.toString();

            if (paiId && mapa.has(paiId)) {
                mapa.get(paiId).respostas.push(item);
            } else {
                comentariosPrincipais.push(item);
            }
        });

        return res.json({
            sucesso: true,
            comentarios: comentariosPrincipais
        });

    } catch (erro) {
        console.error("Erro ao buscar comentários da enquete:", erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Erro ao carregar os comentários."
        });
    }
});


// =====================================================
// ENQUETES — PUBLICAR COMENTÁRIO
// =====================================================


app.post(
    "/api/enquetes/:id/comentarios",
    autenticarToken,
    async (req, res) => {
        try {
            const { id } = req.params;
            const { texto, respostaA } = req.body;

            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Enquete inválida."
                });
            }

            const mensagem = String(texto || "").trim();

            if (!mensagem) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Digite um comentário."
                });
            }

            if (mensagem.length > 1000) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "O comentário deve ter até 1000 caracteres."
                });
            }

            const enquete = await Enquete.findById(id);

            if (!enquete) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Enquete não encontrada."
                });
            }

            // Se for uma resposta, verifica se o comentário original existe.
            if (respostaA) {
                if (!mongoose.Types.ObjectId.isValid(respostaA)) {
                    return res.status(400).json({
                        sucesso: false,
                        mensagem: "Comentário original inválido."
                    });
                }

                const comentarioPai = await EnqueteComentario.findOne({
                    _id: respostaA,
                    enqueteId: id
                });

                if (!comentarioPai) {
                    return res.status(404).json({
                        sucesso: false,
                        mensagem: "Comentário original não encontrado."
                    });
                }
            }

            const usuario = await User.findById(req.usuarioId);

            if (!usuario) {
                return res.status(401).json({
                    sucesso: false,
                    mensagem: "Usuário não encontrado."
                });
            }

            const comentario = await EnqueteComentario.create({
                enqueteId: id,
                usuarioId: req.usuarioId,
                nome: usuario.nome || usuario.name || usuario.username || "Membro",
                texto: mensagem,
                respostaA: respostaA || null
            });

            return res.status(201).json({
                sucesso: true,
                mensagem: respostaA
                    ? "Resposta publicada!"
                    : "Comentário publicado!",
                comentario: {
                    id: comentario._id,
                    usuarioId: comentario.usuarioId,
                    nome: comentario.nome,
                    texto: comentario.texto,
                    criadoEm: comentario.criadoEm,
                    curtidas: 0,
                    curtidoPorMim: false,
                    respostaA: comentario.respostaA,
                    respostas: []
                }
            });

        } catch (erro) {
            console.error("Erro ao publicar comentário:", erro);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Não foi possível publicar seu comentário."
            });
        }
    }
);



app.post(
    "/api/enquetes/:id/comentarios/:comentarioId/curtir",
    autenticarToken,
    async (req, res) => {
        try {
            const { id, comentarioId } = req.params;

            if (
                !mongoose.Types.ObjectId.isValid(id) ||
                !mongoose.Types.ObjectId.isValid(comentarioId)
            ) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Identificação inválida."
                });
            }

            const comentario = await EnqueteComentario.findOne({
                _id: comentarioId,
                enqueteId: id
            });

            if (!comentario) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Comentário não encontrado."
                });
            }

            const jaCurtiu = comentario.curtidas.some(
                usuarioId =>
                    usuarioId.toString() === req.usuarioId.toString()
            );

            if (jaCurtiu) {
                comentario.curtidas.pull(req.usuarioId);
            } else {
                comentario.curtidas.addToSet(req.usuarioId);
            }

            await comentario.save();

            return res.json({
                sucesso: true,
                curtido: !jaCurtiu,
                totalCurtidas: comentario.curtidas.length
            });

        } catch (erro) {
            console.error("Erro ao curtir comentário:", erro);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Não foi possível atualizar a curtida."
            });
        }
    }
);




// =====================================================
// DEVOCIONAL — BUSCAR PROGRESSO SEMANAL
// =====================================================



app.get("/api/devocional/progresso", autenticarToken, async (req, res) => {
    try {
        const progresso = await obterJornadaAtiva(req.usuarioId);

        if (!progresso) {
            return res.json({
                sucesso: true,
                progresso: {
                    iniciada: false,
                    diaAtual: 0,
                    diasRestantes: 7,
                    checkins: 0,
                    leituraSegundos: 0,
                    leituraMinutos: 0,
                    participacoesMural: 0,
                    palavraConcluida: false,
                    etapasConcluidas: 0,
                    percentual: 0,
                    concluido: false,
                    recompensaConcedida: false
                }
            });
        }

        const checkins = Math.min(progresso.checkins.length, 7);
        const leituraSegundos = Math.min(
            progresso.leituraSegundos || 0,
            180 * 60
        );
        const participacoesMural = Math.min(
            progresso.participacoesMural || 0,
            4
        );
        const palavraConcluida = progresso.palavraConcluida === true;

        const etapasConcluidas =
            (checkins >= 7 ? 1 : 0) +
            (leituraSegundos >= 180 * 60 ? 1 : 0) +
            (participacoesMural >= 4 ? 1 : 0) +
            (palavraConcluida ? 1 : 0);

        const percentual = Math.round(
            (etapasConcluidas / 4) * 100
        );

        const diaAtual = obterDiaJornadaDevocional(progresso);

        return res.json({
            sucesso: true,
            progresso: {
                iniciada: true,
                dataInicio: progresso.dataInicio,
                diaAtual,
                diasRestantes: Math.max(0, 7 - diaAtual),
                checkins,
                leituraSegundos,
                leituraMinutos: Math.floor(leituraSegundos / 60),
                participacoesMural,
                palavraConcluida,
                etapasConcluidas,
                percentual,
                concluido: progresso.recompensaConcedida,
                recompensaConcedida: progresso.recompensaConcedida
            }
        });

    } catch (erro) {
        console.error("Erro ao carregar progresso devocional:", erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Erro ao carregar progresso."
        });
    }
});



// =====================================================
// DEVOCIONAL — CONCLUIR PALAVRA SEMANAL
// =====================================================


app.post("/api/devocional/concluir-palavra", autenticarToken, async (req, res) => {
    try {
        const progresso = await obterJornadaAtiva(req.usuarioId);

        if (!progresso) {
            return res.status(400).json({
                sucesso: false,
                mensagem: "Inicie sua jornada devocional primeiro."
            });
        }

        progresso.palavraConcluida = true;
        await progresso.save();

        await verificarRecompensaDevocional(req.usuarioId);

        return res.json({
            sucesso: true,
            mensagem: "Palavra concluída!"
        });

    } catch (erro) {
        console.error("Erro ao concluir palavra:", erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Não foi possível concluir a palavra."
        });
    }
});




app.post("/api/devocional/iniciar", autenticarToken, async (req, res) => {
    try {
        const usuarioId = req.usuarioId;

        // PRIMEIRO: procura uma jornada ativa existente.
        const jornadaExistente = await obterJornadaAtiva(usuarioId);

        // Se já existe, mantém o documento e o tempo acumulado.
        if (jornadaExistente) {
            return res.json({
                sucesso: true,
                mensagem: "Você já possui uma jornada ativa.",
                progresso: jornadaExistente,
                jornadaExistente: true
            });
        }

        // SOMENTE CRIA UMA NOVA JORNADA SE NÃO EXISTIR UMA ATIVA.
        const progresso = await DevocionalProgress.create({
            usuarioId,
            semana: `JORNADA-${new mongoose.Types.ObjectId()}`,
            dataInicio: new Date(),
            ativa: true,
            checkins: [],
            leituraSegundos: 0,
            participacoesMural: 0,
            palavraConcluida: false,
            recompensaConcedida: false
        });

        return res.json({
            sucesso: true,
            mensagem: "Sua nova jornada devocional começou!",
            progresso,
            jornadaExistente: false
        });

    } catch (erro) {
        console.error("Erro ao iniciar devocional:", erro);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Não foi possível iniciar o devocional."
        });
    }
});

// =====================================================
// USUÁRIO LOGADO
// =====================================================
app.get(
    "/api/users/me",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            // =========================================
            // VERIFICA SE PERDEU UM DIA DE CHECK-IN
            // =========================================

            if (usuario.ultimoCheckin) {

                const diasSemCheckin =
                    diferencaDiasBrasil(
                        new Date(),
                        usuario.ultimoCheckin
                    );

                if (
                    diasSemCheckin > 1 &&
                    usuario.checkinDia !== 0
                ) {

                    usuario.checkinDia = 0;

                }

            }

            // =========================================
            // ATUALIZA O PROGRESSO DIÁRIO DA BÍBLIA
            // =========================================

            const progressoBiblia =
                await verificarRecompensasBiblia(
                    usuario,
                    0
                );

            // Salva alterações do progresso diário
            await usuario.save();
            
            // =========================================
            // CALCULA O NÍVEL DO USUÁRIO
            // =========================================

            const progresso =
                calcularProgressoNivel(
                    usuario.xp || 0
                );

            return res.status(200).json({

                sucesso: true,

                usuario: {

                    id:
                        usuario._id,

                    nome:
                        usuario.nome,

                    email:
                        usuario.email,

                    foto:
                        usuario.foto || "",

                    xp:
                        usuario.xp || 0,

                    nivel:
                        progresso.nivel,

                    xpNoNivel:
                        progresso.xpNoNivel,

                    xpNecessario:
                        progresso.xpNecessario,

                    progressoNivel:
                        progresso.progressoNivel,

                    pontos:
                        usuario.pontos || 0,

                    diasLogados:
                        usuario.diasLogados || 0,

                    ultimoCheckin:
                        usuario.ultimoCheckin,

                    checkinDia:
                        usuario.checkinDia || 0,

                    capitulosBibliaLidos:
                        usuario.capitulosBibliaLidos || 0,

                    missoesConcluidas:
                        usuario.missoesConcluidas || 0,

                    // =================================
                    // PROGRESSO DIÁRIO DA BÍBLIA
                    // =================================

                    tempoLeituraHojeSegundos:
                        progressoBiblia.tempoTotalSegundos,

                    missoesBiblia: {

                        nivel1:
                            progressoBiblia.nivel1,

                        nivel2:
                            progressoBiblia.nivel2,

                        nivel3:
                            progressoBiblia.nivel3

                    },

                    criadoEm:
                        usuario.criadoEm

                }

            });

        } catch (error) {

            console.error(
                "ERRO AO BUSCAR USUÁRIO:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao carregar dados do usuário."

            });

        }

    }
);


app.get(
    "/api/users/me/activities",
    autenticarToken,
    async (req, res) => {

        try {

            const atividades =
                await Activity
                    .find({
                        usuarioId:
                            req.usuarioId
                    })
                    .sort({
                        criadoEm: -1
                    });

            return res.status(200).json({

                sucesso: true,

                atividades

            });

        } catch (error) {

            console.error(
                "ERRO AO BUSCAR ATIVIDADES:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao buscar atividades."

            });

        }

    }
);


app.put(
    "/api/users/me",
    autenticarToken,
    async (req, res) => {

        try {

            const {
                nome,
                foto
            } = req.body;

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            if (nome !== undefined) {

                if (!nome.trim()) {

                    return res.status(400).json({

                        sucesso: false,

                        mensagem:
                            "O nome não pode ficar vazio."

                    });

                }

                usuario.nome =
                    nome.trim();

            }

            if (foto !== undefined) {

                usuario.foto =
                    foto;

            }

            await usuario.save();

            return res.status(200).json({

                sucesso: true,

                mensagem:
                    "Perfil atualizado com sucesso!",

                usuario: {

                    id:
                        usuario._id,

                    nome:
                        usuario.nome,

                    email:
                        usuario.email,

                    foto:
                        usuario.foto,

                    pontos:
                        usuario.pontos,

                    nivel:
                        usuario.nivel,

                    diasLogados:
                        usuario.diasLogados,

                    ultimoCheckin:
                        usuario.ultimoCheckin,

                    capitulosBibliaLidos:
                        usuario.capitulosBibliaLidos,

                    missoesConcluidas:
                        usuario.missoesConcluidas,

                    criadoEm:
                        usuario.criadoEm

                }

            });

        } catch (error) {

            console.error(
                "ERRO AO ATUALIZAR PERFIL:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao atualizar perfil."

            });

        }

    }
);


// =====================================================
// CHECK-IN DIÁRIO — CICLO DE 7 DIAS
// =====================================================

app.post(
    "/api/users/checkin",
    autenticarToken,
    async (req, res) => {
        try {
            const usuario = await User.findById(req.usuarioId);

            if (!usuario) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Usuário não encontrado."
                });
            }

            const agora = new Date();
            const hoje = obterDataBrasil(agora);

            // Verifica se já realizou o check-in hoje
            if (usuario.ultimoCheckin) {
                const ultimoDia = obterDataBrasil(
                    usuario.ultimoCheckin
                );

                if (ultimoDia === hoje) {
                    return res.status(200).json({
                        sucesso: true,
                        jaFezHoje: true,
                        mensagem: "Você já fez seu check-in hoje!",

                        usuario: {
                            id: usuario._id,
                            nome: usuario.nome,
                            xp: usuario.xp || 0,
                            pontos: usuario.pontos || 0,
                            nivel: usuario.nivel,
                            diasLogados: usuario.diasLogados || 0,
                            ultimoCheckin: usuario.ultimoCheckin,
                            checkinDia: usuario.checkinDia || 0
                        }
                    });
                }
            }

            // Define o dia da sequência
            let sequenciaAtual = 1;

            if (usuario.ultimoCheckin) {
                const diferencaDias = diferencaDiasBrasil(
                    agora,
                    usuario.ultimoCheckin
                );

                if (diferencaDias === 1) {
                    sequenciaAtual =
                        (usuario.checkinDia || 0) + 1;

                    if (sequenciaAtual > 7) {
                        sequenciaAtual = 1;
                    }
                } else {
                    // Perdeu um dia: começa novamente no Dia 1
                    sequenciaAtual = 1;
                }
            }

            const recompensasCheckin = {
                1: { pontos: 5, xp: 10 },
                2: { pontos: 15, xp: 20 },
                3: { pontos: 20, xp: 30 },
                4: { pontos: 35, xp: 40 },
                5: { pontos: 35, xp: 50 },
                6: { pontos: 50, xp: 60 },
                7: { pontos: 70, xp: 70 }
            };

            const recompensa =
                recompensasCheckin[sequenciaAtual];

            const progresso = await adicionarRecompensa(
                usuario,
                recompensa.xp,
                recompensa.pontos,
                "checkin",
                `Check-in diário — Dia ${sequenciaAtual}`
            );

            usuario.diasLogados =
                (usuario.diasLogados || 0) + 1;

            usuario.ultimoCheckin = agora;

            // Após o Dia 7, o próximo check-in será Dia 1
            usuario.checkinDia =
                sequenciaAtual === 7 ? 0 : sequenciaAtual;

            await usuario.save();

            return res.status(200).json({
                sucesso: true,
                jaFezHoje: false,

                diaCheckin: sequenciaAtual,

                proximoDia:
                    sequenciaAtual === 7
                        ? 1
                        : sequenciaAtual + 1,

                recompensa: {
                    pontos: recompensa.pontos,
                    xp: recompensa.xp
                },

                mensagem:
                    `Check-in do Dia ${sequenciaAtual} realizado! +${recompensa.pontos} pontos e +${recompensa.xp} XP.`,

                usuario: {
                    id: usuario._id,
                    nome: usuario.nome,
                    xp: usuario.xp,
                    pontos: usuario.pontos,
                    nivel: progresso.nivel,
                    diasLogados: usuario.diasLogados,
                    ultimoCheckin: usuario.ultimoCheckin,
                    checkinDia: usuario.checkinDia,
                    xpNoNivel: progresso.xpNoNivel,
                    xpNecessario: progresso.xpNecessario,
                    progressoNivel: progresso.progressoNivel
                }
            });

        } catch (error) {
            console.error("ERRO AO REALIZAR CHECK-IN:");
            console.error(error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao realizar check-in."
            });
        }
    }
);

// =====================================================
// RECOMPENSAS DIÁRIAS DA BÍBLIA
// =====================================================

async function verificarRecompensasBiblia(
    usuario,
    segundosAdicionar = 0
) {
    const hoje = obterDataBrasil();

    // Inicializa os campos para usuários antigos
    if (!usuario.missoesBiblia) {
        usuario.missoesBiblia = {
            nivel1: false,
            nivel2: false,
            nivel3: false
        };
    }

    // Se mudou o dia, reinicia somente o progresso diário
    if (usuario.dataMissoesBiblia !== hoje) {
        usuario.dataMissoesBiblia = hoje;

        usuario.tempoLeituraHojeSegundos = 0;

        usuario.missoesBiblia = {
            nivel1: false,
            nivel2: false,
            nivel3: false
        };
    }

    // Soma somente os segundos registrados nesta atividade
    usuario.tempoLeituraHojeSegundos =
        Math.max(0, Number(usuario.tempoLeituraHojeSegundos || 0)) +
        Math.max(0, Number(segundosAdicionar || 0));

// Registra também o tempo no Devocional semanal
if (segundosAdicionar > 0) {
    await registrarLeituraDevocional(
        usuario._id,
        segundosAdicionar
    );
}
    const tempoTotalSegundos =
        usuario.tempoLeituraHojeSegundos;

    // MISSÃO NÍVEL 1 — 10 MINUTOS
    if (
        tempoTotalSegundos >= 10 * 60 &&
        !usuario.missoesBiblia.nivel1
    ) {
        await adicionarRecompensa(
            usuario,
            0,
            15,
            "biblia",
            "Missão Bíblia nível 1 — 10 minutos de leitura"
        );

        usuario.missoesBiblia.nivel1 = true;

        usuario.missoesConcluidas =
            (usuario.missoesConcluidas || 0) + 1;
    }

    // MISSÃO NÍVEL 2 — 30 MINUTOS
    if (
        tempoTotalSegundos >= 30 * 60 &&
        !usuario.missoesBiblia.nivel2
    ) {
        await adicionarRecompensa(
            usuario,
            0,
            35,
            "biblia",
            "Missão Bíblia nível 2 — 30 minutos de leitura"
        );

        usuario.missoesBiblia.nivel2 = true;

        usuario.missoesConcluidas =
            (usuario.missoesConcluidas || 0) + 1;
    }

    // MISSÃO NÍVEL 3 — 60 MINUTOS
    if (
        tempoTotalSegundos >= 60 * 60 &&
        !usuario.missoesBiblia.nivel3
    ) {
        await adicionarRecompensa(
            usuario,
            0,
            70,
            "biblia",
            "Missão Bíblia nível 3 — 60 minutos de leitura"
        );

        usuario.missoesBiblia.nivel3 = true;

        usuario.missoesConcluidas =
            (usuario.missoesConcluidas || 0) + 1;
    }

    return {
        tempoTotalSegundos,

        tempoTotalMinutos: Math.floor(
            tempoTotalSegundos / 60
        ),

        nivel1: !!usuario.missoesBiblia.nivel1,
        nivel2: !!usuario.missoesBiblia.nivel2,
        nivel3: !!usuario.missoesBiblia.nivel3
    };
}


// =====================================================
// BÍBLIA — INICIAR
// =====================================================

app.post(
    "/api/biblia/iniciar",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            const sessaoExistente =
                await ReadingSession.findOne({

                    usuarioId:
                        req.usuarioId,

                    ativa: true

                });

            if (sessaoExistente) {

                return res.status(200).json({

                    sucesso: true,

                    jaExistia: true,

                    mensagem:
                        "Sessão de leitura já está ativa.",

                    sessao: {

                        id:
                            sessaoExistente._id,

                        iniciadaEm:
                            sessaoExistente.iniciadaEm,

                        ultimaAtividadeEm:
                            sessaoExistente.ultimaAtividadeEm,

                        tempoAtivoSegundos:
                            sessaoExistente.tempoAtivoSegundos

                    }

                });

            }

            const sessao =
                await ReadingSession.create({

                    usuarioId:
                        req.usuarioId,

                    iniciadaEm:
                        new Date(),

                    ultimaAtividadeEm:
                        new Date(),

                    tempoAtivoSegundos:
                        0,

                    ativa:
                        true

                });

            return res.status(201).json({

                sucesso: true,

                jaExistia: false,

                mensagem:
                    "Sessão de leitura iniciada.",

                sessao: {

                    id:
                        sessao._id,

                    iniciadaEm:
                        sessao.iniciadaEm,

                    ultimaAtividadeEm:
                        sessao.ultimaAtividadeEm,

                    tempoAtivoSegundos:
                        sessao.tempoAtivoSegundos

                }

            });

        } catch (error) {

            console.error(
                "ERRO AO INICIAR LEITURA DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao iniciar sessão de leitura."

            });

        }

    }
);


// =====================================================
// BÍBLIA — ATIVIDADE
// =====================================================

app.post(
    "/api/biblia/atividade",
    autenticarToken,
    async (req, res) => {

        try {

            const sessao =
                await ReadingSession.findOne({

                    usuarioId:
                        req.usuarioId,

                    ativa:
                        true

                });

            if (!sessao) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Nenhuma sessão de leitura ativa."

                });

            }

            if (sessao.pausada) {

                return res.status(200).json({

                    sucesso: true,

                    pausada: true,

                    mensagem:
                        "Sessão está pausada. Nenhum tempo foi contabilizado.",

                    tempoAtivoSegundos:
                        sessao.tempoAtivoSegundos,

                    tempoAtivoMinutos:
                        Math.floor(
                            sessao.tempoAtivoSegundos / 60
                        )

                });

            }

            const agora =
                new Date();

            const ultimaAtividade =
                new Date(
                    sessao.ultimaAtividadeEm
                );

            let segundosPassados =
                Math.floor(

                    (
                        agora.getTime() -
                        ultimaAtividade.getTime()
                    ) / 1000

                );

            if (segundosPassados < 0) {

                segundosPassados = 0;

            }

            if (segundosPassados > 30) {

                segundosPassados = 30;

            }

            sessao.tempoAtivoSegundos +=
                segundosPassados;

            sessao.ultimaAtividadeEm =
                agora;

            await sessao.save();



           const usuario = await User.findById(req.usuarioId);

let recompensasBiblia = null;

if (usuario) {
    recompensasBiblia =
        await verificarRecompensasBiblia(
            usuario,
            segundosPassados
        );

    await usuario.save();
    
}

            return res.status(200).json({

                sucesso: true,

                mensagem:
                    "Atividade de leitura registrada.",

                tempoAtivoSegundos:
                    sessao.tempoAtivoSegundos,

                tempoAtivoMinutos:
                    Math.floor(
                        sessao.tempoAtivoSegundos / 60
                    ),

                recompensasBiblia

            });

        } catch (error) {

            console.error(
                "ERRO AO REGISTRAR ATIVIDADE DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao registrar atividade de leitura."

            });

        }

    }
);


// =====================================================
// BÍBLIA — ENCERRAR
// =====================================================

app.post(
    "/api/biblia/encerrar",
    autenticarToken,
    async (req, res) => {

        try {

            const sessao =
                await ReadingSession.findOne({

                    usuarioId:
                        req.usuarioId,

                    ativa:
                        true

                });

            if (!sessao) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Nenhuma sessão de leitura ativa."

                });

            }

            const agora =
                new Date();

            const ultimaAtividade =
                new Date(
                    sessao.ultimaAtividadeEm
                );

            let segundosPassados =
                Math.floor(

                    (
                        agora.getTime() -
                        ultimaAtividade.getTime()
                    ) / 1000

                );

            if (segundosPassados < 0) {

                segundosPassados = 0;

            }

            if (segundosPassados > 30) {

                segundosPassados = 30;

            }

            // Atualiza o tempo da sessão
            sessao.tempoAtivoSegundos +=
                segundosPassados;

            sessao.ultimaAtividadeEm =
                agora;

            sessao.ativa =
                false;

            sessao.encerradaEm =
                agora;

            await sessao.save();

            // Atualiza as recompensas diárias da Bíblia
            const usuario =
                await User.findById(req.usuarioId);

            let recompensasBiblia = null;

            if (usuario) {

                recompensasBiblia =
                    await verificarRecompensasBiblia(
                        usuario,
                        segundosPassados
                    );

                await usuario.save();

            }

            return res.status(200).json({

                sucesso: true,

                mensagem:
                    "Sessão de leitura encerrada.",

                sessao: {

                    id:
                        sessao._id,

                    tempoAtivoSegundos:
                        sessao.tempoAtivoSegundos,

                    tempoAtivoMinutos:
                        Math.floor(
                            sessao.tempoAtivoSegundos / 60
                        ),

                    iniciadaEm:
                        sessao.iniciadaEm,

                    encerradaEm:
                        sessao.encerradaEm

                },

                // Retorna as recompensas atualizadas
                recompensasBiblia:
                    recompensasBiblia

            });

        } catch (error) {

            console.error(
                "ERRO AO ENCERRAR LEITURA DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao encerrar sessão de leitura."

            });

        }

    }
);


// =====================================================
// BÍBLIA — PAUSAR
// =====================================================

app.post(
    "/api/biblia/pausar",
    autenticarToken,
    async (req, res) => {

        try {

            const sessao =
                await ReadingSession.findOne({

                    usuarioId:
                        req.usuarioId,

                    ativa:
                        true

                });

            if (!sessao) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Nenhuma sessão de leitura ativa."

                });

            }

            if (sessao.pausada) {

                return res.status(200).json({

                    sucesso: true,

                    jaEstavaPausada: true,

                    mensagem:
                        "Sessão de leitura já está pausada.",

                    tempoAtivoSegundos:
                        sessao.tempoAtivoSegundos

                });

            }

            sessao.pausada =
                true;

            sessao.ultimaAtividadeEm =
                new Date();

            await sessao.save();

            return res.status(200).json({

                sucesso: true,

                jaEstavaPausada: false,

                mensagem:
                    "Sessão de leitura pausada.",

                tempoAtivoSegundos:
                    sessao.tempoAtivoSegundos,

                tempoAtivoMinutos:
                    Math.floor(
                        sessao.tempoAtivoSegundos / 60
                    )

            });

        } catch (error) {

            console.error(
                "ERRO AO PAUSAR LEITURA DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao pausar sessão de leitura."

            });

        }

    }
);


// =====================================================
// BÍBLIA — RETOMAR
// =====================================================

app.post(
    "/api/biblia/retomar",
    autenticarToken,
    async (req, res) => {

        try {

            const sessao =
                await ReadingSession.findOne({

                    usuarioId:
                        req.usuarioId,

                    ativa:
                        true

                });

            if (!sessao) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Nenhuma sessão de leitura ativa."

                });

            }

            if (!sessao.pausada) {

                return res.status(200).json({

                    sucesso: true,

                    jaEstavaAtiva: true,

                    mensagem:
                        "Sessão de leitura já está ativa.",

                    tempoAtivoSegundos:
                        sessao.tempoAtivoSegundos,

                    tempoAtivoMinutos:
                        Math.floor(
                            sessao.tempoAtivoSegundos / 60
                        )

                });

            }

            sessao.pausada =
                false;

            sessao.ultimaAtividadeEm =
                new Date();

            await sessao.save();

            return res.status(200).json({

                sucesso: true,

                jaEstavaAtiva: false,

                mensagem:
                    "Sessão de leitura retomada.",

                tempoAtivoSegundos:
                    sessao.tempoAtivoSegundos,

                tempoAtivoMinutos:
                    Math.floor(
                        sessao.tempoAtivoSegundos / 60
                    )

            });

        } catch (error) {

            console.error(
                "ERRO AO RETOMAR LEITURA DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao retomar sessão de leitura."

            });

        }

    }
);


// =====================================================
// BÍBLIA — PROGRESSO DIÁRIO
// =====================================================

app.get(
    "/api/biblia/progresso",
    autenticarToken,
    async (req, res) => {
        try {
            const usuario = await User.findById(req.usuarioId);

            if (!usuario) {
                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Usuário não encontrado."
                });
            }

            // Verifica a data e reinicia o progresso se necessário
            const progressoBiblia =
                await verificarRecompensasBiblia(usuario, 0);

            await usuario.save();

            return res.status(200).json({
                sucesso: true,

                biblia: {
                    tempoTotalSegundos:
                        progressoBiblia.tempoTotalSegundos,

                    tempoTotalMinutos:
                        progressoBiblia.tempoTotalMinutos,

                    missoesBiblia: {
                        nivel1: progressoBiblia.nivel1,
                        nivel2: progressoBiblia.nivel2,
                        nivel3: progressoBiblia.nivel3
                    }
                }
            });

        } catch (error) {
            console.error(
                "ERRO AO BUSCAR PROGRESSO DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao buscar progresso da Bíblia."
            });
        }
    }
);


// =====================================================
// BÍBLIA — PROGRESSO DOS CAPÍTULOS
// =====================================================

app.get(
    "/api/biblia/progresso-capitulos",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            return res.status(200).json({

                sucesso: true,

                capitulosBiblia:
                    usuario.capitulosBiblia || [],

                totalCapitulosLidos:
                    (
                        usuario.capitulosBiblia || []
                    ).length

            });

        } catch (error) {

            console.error(
                "ERRO AO BUSCAR PROGRESSO DOS CAPÍTULOS:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao buscar progresso da Bíblia."

            });

        }

    }
);


// =====================================================
// BÍBLIA — MARCAR CAPÍTULO COMO LIDO
// =====================================================

app.post(
    "/api/biblia/marcar-lido",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            const {
                capitulo
            } = req.body;

            if (
                !capitulo ||
                typeof capitulo !== "string"
            ) {

                return res.status(400).json({

                    sucesso: false,

                    mensagem:
                        "Capítulo não informado."

                });

            }

            if (
                usuario.capitulosBiblia.includes(
                    capitulo
                )
            ) {

                return res.status(200).json({

                    sucesso: true,

                    jaEstavaLido: true,

                    mensagem:
                        "Este capítulo já está marcado como lido.",

                    capitulosBiblia:
                        usuario.capitulosBiblia,

                    totalCapitulosLidos:
                        usuario.capitulosBiblia.length

                });

            }

            usuario.capitulosBiblia.push(
                capitulo
            );

            usuario.capitulosBibliaLidos =
                usuario.capitulosBiblia.length;

            await usuario.save();

            return res.status(200).json({

                sucesso: true,

                jaEstavaLido: false,

                mensagem:
                    "Capítulo marcado como lido.",

                capitulo,

                capitulosBiblia:
                    usuario.capitulosBiblia,

                totalCapitulosLidos:
                    usuario.capitulosBiblia.length

            });

        } catch (error) {

            console.error(
                "ERRO AO MARCAR CAPÍTULO COMO LIDO:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao marcar capítulo como lido."

            });

        }

    }
);


// =====================================================
// BÍBLIA — DESTAQUES
// =====================================================

app.get(
    "/api/biblia/destaques",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                ).select(
                    "destaquesBiblia"
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            return res.status(200).json({

                sucesso: true,

                destaquesBiblia:
                    usuario.destaquesBiblia || []

            });

        } catch (error) {

            console.error(
                "ERRO AO BUSCAR DESTAQUES DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao buscar destaques da Bíblia."

            });

        }

    }
);


app.post(
    "/api/biblia/destaque",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            const {
                capitulo,
                versiculo,
                cor
            } = req.body;

            if (
                !capitulo ||
                typeof capitulo !== "string" ||
                !versiculo ||
                typeof versiculo !== "number" ||
                !cor ||
                typeof cor !== "string"
            ) {

                return res.status(400).json({

                    sucesso: false,

                    mensagem:
                        "Dados do destaque inválidos."

                });

            }

            if (
                !Array.isArray(
                    usuario.destaquesBiblia
                )
            ) {

                usuario.destaquesBiblia =
                    [];

            }

            const indiceExistente =
                usuario.destaquesBiblia.findIndex(

                    destaque =>
                        destaque.capitulo ===
                            capitulo &&

                        destaque.versiculo ===
                            versiculo

                );

            if (indiceExistente !== -1) {

                usuario
                    .destaquesBiblia[
                        indiceExistente
                    ]
                    .cor =
                        cor;

            } else {

                usuario.destaquesBiblia.push({

                    capitulo,

                    versiculo,

                    cor

                });

            }

            await usuario.save();

            return res.status(200).json({

                sucesso: true,

                mensagem:
                    "Versículo destacado com sucesso.",

                destaquesBiblia:
                    usuario.destaquesBiblia

            });

        } catch (error) {

            console.error(
                "ERRO AO SALVAR DESTAQUE DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao salvar destaque."

            });

        }

    }
);


app.delete(
    "/api/biblia/destaque",
    autenticarToken,
    async (req, res) => {

        try {

            const usuario =
                await User.findById(
                    req.usuarioId
                );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            const {
                capitulo,
                versiculo
            } = req.body;

            if (
                !capitulo ||
                typeof capitulo !== "string" ||
                !versiculo ||
                typeof versiculo !== "number"
            ) {

                return res.status(400).json({

                    sucesso: false,

                    mensagem:
                        "Dados do destaque inválidos."

                });

            }

            if (
                !Array.isArray(
                    usuario.destaquesBiblia
                )
            ) {

                usuario.destaquesBiblia =
                    [];

            }

            usuario.destaquesBiblia =
                usuario.destaquesBiblia.filter(

                    destaque =>
                        !(
                            destaque.capitulo ===
                                capitulo &&

                            destaque.versiculo ===
                                versiculo
                        )

                );

            await usuario.save();

            return res.status(200).json({

                sucesso: true,

                mensagem:
                    "Destaque removido com sucesso.",

                destaquesBiblia:
                    usuario.destaquesBiblia

            });

        } catch (error) {

            console.error(
                "ERRO AO REMOVER DESTAQUE DA BÍBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao remover destaque."

            });

        }

    }
);


// =====================================================
// CHAT AO VIVO — COMUNIDADE
// =====================================================

app.get(
    "/api/chat/mensagens",
    autenticarToken,
    async (req, res) => {

        try {

            const mensagens =
                await ChatMessage
                    .find()
                    .sort({
                        createdAt: -1
                    })
                    .limit(50)
                    .lean();

            mensagens.reverse();

            return res.status(200).json({

                sucesso: true,

                mensagens

            });

        } catch (error) {

            console.error(
                "ERRO AO BUSCAR MENSAGENS DO CHAT:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao carregar mensagens do chat."

            });

        }

    }
);


app.post(
    "/api/chat/mensagens",
    autenticarToken,
    async (req, res) => {

        try {

            const {
                texto
            } = req.body;

            if (
                !texto ||
                typeof texto !== "string"
            ) {

                return res.status(400).json({

                    sucesso: false,

                    mensagem:
                        "Digite uma mensagem."

                });

            }

            const textoLimpo =
                texto.trim();

            if (!textoLimpo) {

                return res.status(400).json({

                    sucesso: false,

                    mensagem:
                        "Digite uma mensagem."

                });

            }

            if (textoLimpo.length > 500) {

                return res.status(400).json({

                    sucesso: false,

                    mensagem:
                        "A mensagem pode ter no máximo 500 caracteres."

                });

            }

            const usuario =
                await User
                    .findById(
                        req.usuarioId
                    )
                    .select(
                        "nome foto"
                    );

            if (!usuario) {

                return res.status(404).json({

                    sucesso: false,

                    mensagem:
                        "Usuário não encontrado."

                });

            }

            const mensagem =
                await ChatMessage.create({

                    usuarioId:
                        usuario._id,

                    nome:
                        usuario.nome,

                    foto:
                        usuario.foto || "",

                    texto:
                        textoLimpo

                });

            return res.status(201).json({

                sucesso: true,

                mensagem

            });

        } catch (error) {

            console.error(
                "ERRO AO ENVIAR MENSAGEM DO CHAT:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao enviar mensagem."

            });

        }

    }
);




// =====================================================
// MURAL DE TESTEMUNHOS E ORAÇÕES
// =====================================================


// FORMATAR MENSAGEM PARA O FRONTEND

function formatarMensagemMural(mensagem, usuarioId = null) {

    const curtidas = mensagem.curtidas || [];

    return {
        id: mensagem._id,
        _id: mensagem._id,

        usuarioId: mensagem.usuarioId,

        nome: mensagem.nome,
        foto: mensagem.foto || "",

        tipo: mensagem.tipo,
        texto: mensagem.texto,
        fixado: mensagem.fixado === true,

        curtidas: curtidas.length,

        curtidoPorMim: usuarioId
            ? curtidas.some(id => id.toString() === usuarioId.toString())
            : false,

        respostas: (mensagem.respostas || []).length,

        createdAt: mensagem.createdAt,
        updatedAt: mensagem.updatedAt
    };
}


// =====================================================
// LISTAR MENSAGENS DO MURAL
// =====================================================

app.get("/api/mural", async (req, res) => {

    try {

        const mensagens = await MuralMessage
            .find()
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        let usuarioId = null;

        // Identifica usuário caso esteja logado
        try {

            const authHeader = req.headers.authorization;

            if (authHeader && authHeader.startsWith("Bearer ")) {

                const token = authHeader.split(" ")[1];

                const decoded = jwt.verify(
                    token,
                    process.env.JWT_SECRET
                );

                usuarioId = decoded.id;
            }

        } catch (erroToken) {
            // O mural continua público mesmo sem login.
        }

        return res.status(200).json({

            sucesso: true,

            mensagens: mensagens.map(mensagem =>
                formatarMensagemMural(mensagem, usuarioId)
            )

        });

    } catch (error) {

        console.error("ERRO AO CARREGAR MURAL:", error);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Erro ao carregar o mural."
        });

    }

});


// =====================================================
// PUBLICAR TESTEMUNHO OU ORAÇÃO
// =====================================================

app.post(
    "/api/mural",
    autenticarToken,
    async (req, res) => {

        try {

            const { tipo, texto } = req.body;

            const tiposPermitidos = [
                "testemunho",
                "oracao"
            ];

            if (!tiposPermitidos.includes(tipo)) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Tipo de publicação inválido."
                });

            }

            if (
                typeof texto !== "string" ||
                !texto.trim()
            ) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Digite sua mensagem."
                });

            }

            const textoLimpo = texto.trim();

            if (textoLimpo.length > 2000) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "A mensagem pode ter no máximo 2.000 caracteres."
                });

            }

            const usuario = await User
                .findById(req.usuarioId)
                .select("nome foto");

            if (!usuario) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Usuário não encontrado."
                });

            }

            const mensagem = await MuralMessage.create({

                usuarioId: usuario._id,

                nome: usuario.nome,

                foto: usuario.foto || "",

                tipo,

                texto: textoLimpo

            });

            await registrarParticipacaoMural(usuario._id);

            return res.status(201).json({

                sucesso: true,

                mensagem: "Publicação realizada com sucesso!",

                publicacao: formatarMensagemMural(mensagem, req.usuarioId)

            });

        } catch (error) {

            console.error("ERRO AO PUBLICAR NO MURAL:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao publicar mensagem."
            });

        }

    }
);


// =====================================================
// CURTIR / REMOVER CURTIDA
// =====================================================

app.post(
    "/api/mural/:id/curtir",
    autenticarToken,
    async (req, res) => {

        try {

            const { id } = req.params;

            if (!mongoose.Types.ObjectId.isValid(id)) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Publicação inválida."
                });

            }

            const mensagem = await MuralMessage.findById(id);

            if (!mensagem) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Publicação não encontrada."
                });

            }

            const usuarioId = req.usuarioId.toString();

            const jaCurtiu = mensagem.curtidas.some(
                usuario => usuario.toString() === usuarioId
            );

            if (jaCurtiu) {

                mensagem.curtidas = mensagem.curtidas.filter(
                    usuario => usuario.toString() !== usuarioId
                );

            } else {

                mensagem.curtidas.push(req.usuarioId);

            }

           await mensagem.save();

return res.status(200).json({
    sucesso: true,
    curtido: !jaCurtiu,
    totalCurtidas: mensagem.curtidas.length,
    mensagem: jaCurtiu
        ? "Curtida removida."
        : "Você curtiu esta publicação."
});

            return res.status(200).json({

                sucesso: true,

                curtido: !jaCurtiu,

                totalCurtidas: mensagem.curtidas.length,

                mensagem: jaCurtiu
                    ? "Curtida removida."
                    : "Você curtiu esta publicação."

            });

        } catch (error) {

            console.error("ERRO AO CURTIR PUBLICAÇÃO:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao registrar curtida."
            });

        }

    }
);


// =====================================================
// LISTAR RESPOSTAS DE UMA PUBLICAÇÃO
// =====================================================

app.get(
    "/api/mural/:id/respostas",
    async (req, res) => {

        try {

            const { id } = req.params;

            if (!mongoose.Types.ObjectId.isValid(id)) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Publicação inválida."
                });

            }

            const mensagem = await MuralMessage
                .findById(id)
                .select("respostas");

            if (!mensagem) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Publicação não encontrada."
                });

            }

            return res.status(200).json({

                sucesso: true,

                respostas: mensagem.respostas || []

            });

        } catch (error) {

            console.error("ERRO AO BUSCAR RESPOSTAS:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao carregar respostas."
            });

        }

    }
);


// =====================================================
// RESPONDER UMA PUBLICAÇÃO
// =====================================================

app.post(
    "/api/mural/:id/respostas",
    autenticarToken,
    async (req, res) => {

        try {

            const { id } = req.params;
            const { texto } = req.body;

            if (!mongoose.Types.ObjectId.isValid(id)) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Publicação inválida."
                });

            }

            if (
                typeof texto !== "string" ||
                !texto.trim()
            ) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "Digite sua resposta."
                });

            }

            const textoLimpo = texto.trim();

            if (textoLimpo.length > 500) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "A resposta pode ter no máximo 500 caracteres."
                });

            }

            const usuario = await User
                .findById(req.usuarioId)
                .select("nome foto");

            if (!usuario) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Usuário não encontrado."
                });

            }

            const mensagem = await MuralMessage.findById(id);

            if (!mensagem) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "Publicação não encontrada."
                });

            }

            mensagem.respostas.push({

                usuarioId: usuario._id,

                nome: usuario.nome,

                foto: usuario.foto || "",

                texto: textoLimpo

            });

            await mensagem.save();

// Registra uma participação no Devocional semanal
await registrarParticipacaoMural(usuario._id);

const respostaCriada =
    mensagem.respostas[mensagem.respostas.length - 1];

            return res.status(201).json({

                sucesso: true,

                mensagem: "Resposta enviada com sucesso!",

                resposta: respostaCriada,

                totalRespostas: mensagem.respostas.length

            });

        } catch (error) {

            console.error("ERRO AO RESPONDER PUBLICAÇÃO:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao enviar resposta."
            });

        }

    }
);



// =====================================================
// RANKING DA COMUNIDADE — USUÁRIOS REAIS
// =====================================================

app.get("/api/ranking", async (req, res) => {
    try {
        // Busca os usuários sem expor dados privados
        const ranking = await User.find()
            .select("nome foto pontos xp nivel criadoEm")
            .sort({
                pontos: -1,
                xp: -1,
                criadoEm: 1,
                _id: 1
            })
            .lean();

        // Soma todos os Pontos da Fé
        const totais = await User.aggregate([
            {
                $group: {
                    _id: null,
                    totalPontos: {
                        $sum: { $ifNull: ["$pontos", 0] }
                    },
                    totalUsuarios: {
                        $sum: 1
                    }
                }
            }
        ]);

        const totalPontos = totais[0]?.totalPontos || 0;
        const totalUsuarios = totais[0]?.totalUsuarios || 0;

        // Identifica o usuário logado, caso exista
        let meuRanking = null;

        const authHeader = req.headers.authorization;

        if (
            authHeader &&
            authHeader.startsWith("Bearer ")
        ) {
            try {
                const token = authHeader.split(" ")[1];

                const decoded = jwt.verify(
                    token,
                    process.env.JWT_SECRET
                );

                const usuario = await User.findById(decoded.id)
                    .select("nome foto pontos xp nivel criadoEm")
                    .lean();

                if (usuario) {
                    const pontos = usuario.pontos || 0;
                    const xp = usuario.xp || 0;
                    const criadoEm = usuario.criadoEm || new Date(0);

                    const usuariosNaFrente = await User.countDocuments({
                        $or: [
                            { pontos: { $gt: pontos } },
                            {
                                pontos,
                                xp: { $gt: xp }
                            },
                            {
                                pontos,
                                xp,
                                criadoEm: { $lt: criadoEm }
                            },
                            {
                                pontos,
                                xp,
                                criadoEm,
                                _id: { $lt: usuario._id }
                            }
                        ]
                    });

                    meuRanking = {
                        posicao: usuariosNaFrente + 1,
                        nome: usuario.nome,
                        foto: usuario.foto || "",
                        pontos,
                        xp,
                        nivel: usuario.nivel || 1
                    };
                }
            } catch (erroToken) {
                // O ranking público continua funcionando
                // mesmo quando não existe um token válido.
            }
        }

        return res.status(200).json({
            sucesso: true,
            ranking: ranking.map((usuario, index) => ({
                posicao: index + 1,
                id: usuario._id,
                nome: usuario.nome,
                foto: usuario.foto || "",
                pontos: usuario.pontos || 0,
                xp: usuario.xp || 0,
                nivel: usuario.nivel || 1
            })),
            totalUsuarios,
            totalPontos,
            meuRanking
        });

    } catch (error) {
        console.error("ERRO AO CARREGAR RANKING:", error);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Erro ao carregar ranking."
        });
    }
});


// =====================================================
// ARQUIVOS DO SITE
// =====================================================


const path =
    require("path");

const pastaSite =
    path.join(
        __dirname,
        ".."
    );

app.use(
    express.static(
        pastaSite
    )
);


// =====================================================
// PÁGINA PRINCIPAL
// =====================================================

app.get("/", (req, res) => {

    res.sendFile(
        path.join(
            pastaSite,
            "index.html"
        )
    );

});


// =====================================================
// STATUS DA API
// =====================================================

app.get(
    "/api/status",
    (req, res) => {

        res.json({

            online: true,

            backend:
                "A Bíblia Revela",

            banco:
                mongoose.connection.readyState === 1
                    ? "MongoDB conectado"
                    : "MongoDB desconectado"

        });

    }
);


// =====================================================
// EXPORTAR APP
// =====================================================

module.exports = app;


// SUBSTITUIR ENQUETE ATUAL PELO GEMINI
async function substituirEnqueteAtualGemini() {
    await Enquete.db.asPromise();

    const hoje = obterDataBrasil();

    const enqueteAnterior = await Enquete.findOne({ data: hoje })
        .select("respostaCorreta")
        .lean();

    const gerada = await gerarEnqueteSemRepetir(hoje);

    if (
        enqueteAnterior &&
        gerada.respostaCorreta === enqueteAnterior.respostaCorreta
    ) {
        const destino = (enqueteAnterior.respostaCorreta + 1) % 4;

        [
            gerada.opcoes[gerada.respostaCorreta],
            gerada.opcoes[destino]
        ] = [
            gerada.opcoes[destino],
            gerada.opcoes[gerada.respostaCorreta]
        ];

        gerada.respostaCorreta = destino;
    }

    const enquete = await Enquete.findOneAndUpdate(
        { data: hoje },
        {
            $set: {
                pergunta: gerada.pergunta,
                opcoes: gerada.opcoes,
                respostaCorreta: gerada.respostaCorreta,
                explicacao: gerada.explicacao,
                referencia: gerada.referencia,
                votos: []
            }
        },
        {
            new: true,
            upsert: true,
            setDefaultsOnInsert: true
        }
    );

    return enquete;
}

module.exports.substituirEnqueteAtualGemini = substituirEnqueteAtualGemini;
module.exports.gerarEnqueteGemini = gerarEnqueteGemini;
module.exports.obterOuCriarEnqueteDoDia = obterOuCriarEnqueteDoDia;
