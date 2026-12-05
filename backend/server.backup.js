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
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const cors = require("cors");
require("dotenv").config();

const app = express();

const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// =====================================================
// DATA E CALENDÃRIO DO BRASIL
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
// DEVOCIONAL â€” CONTROLE SEMANAL
// =====================================================

function obterSemanaDevocional() {
    const hoje = obterDataBrasil();
    const [ano, mes, dia] = hoje.split("-").map(Number);

    const data = new Date(Date.UTC(ano, mes - 1, dia));

    const diaSemana = data.getUTCDay();
    const diferenca = diaSemana === 0 ? 6 : diaSemana - 1;

    data.setUTCDate(data.getUTCDate() - diferenca);

    return data.toISOString().slice(0, 10);
}


async function registrarCheckinDevocional(usuarioId) {
    const hoje = obterDataBrasil();

    await DevocionalProgress.updateOne(
        {
            usuarioId,
            semana: obterSemanaDevocional()
        },
        {
            $setOnInsert: {
                leituraSegundos: 0,
                participacoesMural: 0,
                palavraConcluida: false
            },
            $addToSet: {
                checkins: hoje
            }
        },
        {
            upsert: true
        }
    );
}


async function registrarLeituraDevocional(
    usuarioId,
    segundos
) {
    const quantidade = Math.max(
        0,
        Number(segundos) || 0
    );

    if (!quantidade) return;

    await DevocionalProgress.updateOne(
        {
            usuarioId,
            semana: obterSemanaDevocional()
        },
        {
            $setOnInsert: {
                checkins: [],
                participacoesMural: 0,
                palavraConcluida: false
            },
            $inc: {
                leituraSegundos: quantidade
            }
        },
        {
            upsert: true
        }
    );
}


async function registrarParticipacaoMural(usuarioId) {
    await DevocionalProgress.updateOne(
        {
            usuarioId,
            semana: obterSemanaDevocional()
        },
        {
            $setOnInsert: {
                checkins: [],
                leituraSegundos: 0,
                palavraConcluida: false
            },
            $inc: {
                participacoesMural: 1
            }
        },
        {
            upsert: true
        }
    );
}


// =====================================================
// CONEXÃƒO COM MONGODB â€” VERCEL
// =====================================================

let conexaoMongoDB = null;

async function conectarMongoDB() {

    // JÃ¡ conectado
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    // JÃ¡ existe uma conexÃ£o em andamento
    if (conexaoMongoDB) {
        return conexaoMongoDB;
    }

    // Verificar variÃ¡vel de ambiente
    if (!process.env.MONGODB_URI) {
        throw new Error("MONGODB_URI nÃ£o configurada.");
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

        console.error("ERRO NA CONEXÃƒO MONGODB:", erro);

        throw erro;
    });

    return conexaoMongoDB;
}



 // =====================================================
 // MIDDLEWARE GLOBAL â€” GARANTIR MONGODB NAS ROTAS API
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

            mensagem: "Banco de dados temporariamente indisponÃ­vel."

        });

    }

});


// =====================================================
// ANALYTICS â€” CURSO CRIADOR PRO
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
                mensagem: "Tipo de evento invÃ¡lido."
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
// ANALYTICS â€” DADOS DO CURSO
// =====================================================

console.log(
    "ðŸ”¥ ROTA ANALYTICS CARREGADA NA VERCEL"
);

app.get("/api/curso/analytics", async (req, res) => {

    console.log(
        "ðŸ”¥ GET /api/curso/analytics FOI EXECUTADO"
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
// SISTEMA DE NÃVEL â€” XP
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
// CADASTRO DE USUÃRIO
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
                    "Nome, email e senha sÃ£o obrigatÃ³rios."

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
                    "Este email jÃ¡ estÃ¡ cadastrado."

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
                "UsuÃ¡rio cadastrado com sucesso!",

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
                "Erro ao cadastrar usuÃ¡rio.",

            erro:
                error.message

        });

    }

});


// =====================================================
// LOGIN DE USUÃRIO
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
                    "Email e senha sÃ£o obrigatÃ³rios."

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
// MIDDLEWARE â€” AUTENTICAÃ‡ÃƒO JWT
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
                        "Token nÃ£o informado."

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
                    "Token invÃ¡lido ou expirado."

            });

        }

    };


// =====================================================
// ENQUETES â€” SISTEMA DIÃRIO COM GEMINI
// =====================================================

async function gerarEnqueteGemini() {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error("GEMINI_API_KEY nÃ£o configurada na Vercel.");
    }

    const modelo = "gemini-3.5-flash-lite";

 const prompt = `
Crie uma enquete bÃ­blica diÃ¡ria para a comunidade cristÃ£ A BÃ­blia Revela.

Regras:
- Crie uma pergunta interessante, clara e relacionada Ã  BÃ­blia.
- Crie exatamente 4 alternativas curtas e diferentes.
- Deve existir somente UMA alternativa correta.
- Informe o Ã­ndice da alternativa correta em respostaCorreta.
- O Ã­ndice comeÃ§a em 0:
  0 = primeira alternativa
  1 = segunda alternativa
  2 = terceira alternativa
  3 = quarta alternativa.
- Crie uma explicaÃ§Ã£o bÃ­blica clara sobre por que a alternativa estÃ¡ correta.
- Informe a referÃªncia bÃ­blica exata que fundamenta a resposta.
- NÃ£o invente referÃªncias bÃ­blicas.
- Retorne somente JSON vÃ¡lido, sem Markdown.

Formato obrigatÃ³rio:

{
  "pergunta": "Sua pergunta aqui?",
  "opcoes": [
    "OpÃ§Ã£o 1",
    "OpÃ§Ã£o 2",
    "OpÃ§Ã£o 3",
    "OpÃ§Ã£o 4"
  ],
  "respostaCorreta": 0,
  "explicacao": "ExplicaÃ§Ã£o bÃ­blica da resposta.",
  "referencia": "Livro capÃ­tulo:versÃ­culo"
}
`;

    const resposta = await fetch(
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

    if (!resposta.ok) {
        const detalhe = await resposta.text();
        throw new Error(`Erro Gemini (${resposta.status}): ${detalhe}`);
    }

    const resultado = await resposta.json();

    const texto =
        resultado.candidates?.[0]?.content?.parts
            ?.map(parte => parte.text || "")
            .join("")
            .trim();

    if (!texto) {
        throw new Error(
            "Gemini nÃ£o retornou conteÃºdo. " +
            JSON.stringify(resultado.promptFeedback || {})
        );
    }

    let dados;

    try {
        dados = JSON.parse(texto);
    } catch (erro) {
        throw new Error("Gemini retornou JSON invÃ¡lido: " + texto);
    }

  const pergunta = String(dados.pergunta || "").trim();

const opcoes = Array.isArray(dados.opcoes)
    ? dados.opcoes
        .map(opcao => String(opcao).trim())
        .filter(Boolean)
    : [];

const respostaCorreta = Number(dados.respostaCorreta);

const explicacao = String(
    dados.explicacao || ""
).trim();

const referencia = String(
    dados.referencia || ""
).trim();

if (
    !pergunta ||
    pergunta.length > 300 ||
    opcoes.length !== 4 ||
    opcoes.some(opcao => opcao.length > 120) ||
    !Number.isInteger(respostaCorreta) ||
    respostaCorreta < 0 ||
    respostaCorreta > 3 ||
    !explicacao ||
    explicacao.length > 1500 ||
    !referencia ||
    referencia.length > 150
) {
    throw new Error(
        "A enquete gerada pela Gemini Ã© invÃ¡lida."
    );
}

return {
    pergunta,
    opcoes: opcoes.map(texto => ({ texto })),
    respostaCorreta,
    explicacao,
    referencia
};

} // FECHA A FUNÃ‡ÃƒO gerarEnqueteGemini()


// =====================================================
// ENQUETES â€” GARANTIR ENQUETE DO DIA
// =====================================================
// =====================================================
// ENQUETES â€” GARANTIR ENQUETE DO DIA
// =====================================================

async function obterOuCriarEnqueteDoDia() {
    const hoje = obterDataBrasil();

    let enquete = await Enquete.findOne({ data: hoje });

    if (enquete) {
        return enquete;
    }

    const gerada = await gerarEnqueteGemini();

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
// ENQUETES â€” FORMATAR RESULTADO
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
        totalVotos,
        jaVotei: !!meuVoto,
        meuVoto: meuVoto ? meuVoto.opcao : null,
        criadaEm: enquete.createdAt
    };
}


// =====================================================
// ENQUETES â€” BUSCAR ENQUETE ATUAL
// =====================================================

app.get("/api/enquetes/atual", async (req, res) => {
    try {
        const enquete = await obterOuCriarEnqueteDoDia();

        let usuarioId = null;

        const authHeader = req.headers.authorization;

        if (authHeader && authHeader.startsWith("Bearer ")) {
            try {
                const token = authHeader.split(" ")[1];

                const decoded = jwt.verify(
                    token,
                    process.env.JWT_SECRET
                );

                usuarioId = decoded.id;

            } catch (erroToken) {
                usuarioId = null;
            }
        }

        return res.status(200).json({
            sucesso: true,
            enquete: formatarEnquete(enquete, usuarioId)
        });

    } catch (error) {
        console.error("ERRO AO BUSCAR ENQUETE ATUAL:", error);

        return res.status(500).json({
            sucesso: false,
            mensagem: "NÃ£o foi possÃ­vel carregar a enquete.",
            erro: error.message
        });
    }
});


// =====================================================
// ENQUETES â€” VOTAR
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
                    mensagem: "Enquete invÃ¡lida."
                });
            }

            if (!Number.isInteger(opcao) || opcao < 0 || opcao > 3) {
                return res.status(400).json({
                    sucesso: false,
                    mensagem: "OpÃ§Ã£o de voto invÃ¡lida."
                });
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
                        mensagem: "Enquete nÃ£o encontrada."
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
                        mensagem: "VocÃª jÃ¡ votou nesta enquete."
                    });
                }

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "NÃ£o foi possÃ­vel registrar seu voto."
                });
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
// ENQUETES â€” HISTÃ“RICO
// =====================================================

app.get("/api/enquetes/historico", async (req, res) => {
    try {
        const pagina = Math.max(
            1,
            Number.parseInt(req.query.pagina, 10) || 1
        );

        const limite = 20;

        const [enquetes, total] = await Promise.all([
            Enquete.find()
                .sort({ data: -1 })
                .skip((pagina - 1) * limite)
                .limit(limite)
                .lean(),

            Enquete.countDocuments()
        ]);

        return res.status(200).json({
            sucesso: true,
            enquetes: enquetes.map(enquete =>
                formatarEnquete(enquete)
            ),
            pagina,
            totalPaginas: Math.ceil(total / limite),
            totalEnquetes: total
        });

    } catch (error) {
        console.error("ERRO AO BUSCAR HISTÃ“RICO DE ENQUETES:", error);

        return res.status(500).json({
            sucesso: false,
            mensagem: "Erro ao carregar o histÃ³rico."
        });
    }
});


// =====================================================
// DEVOCIONAL â€” BUSCAR PROGRESSO SEMANAL
// =====================================================

app.get(
    "/api/devocional/progresso",
    autenticarToken,
    async (req, res) => {
        try {
            const semana = obterSemanaDevocional();

            const progresso = await DevocionalProgress.findOne({
                usuarioId: req.usuarioId,
                semana
            }).lean();

            const dados = progresso || {
                checkins: [],
                leituraSegundos: 0,
                participacoesMural: 0,
                palavraConcluida: false
            };

            const checkins = Math.min(
                7,
                (dados.checkins || []).length
            );

            const leituraSegundos = Math.min(
                180 * 60,
                Math.max(0, dados.leituraSegundos || 0)
            );

            const participacoesMural = Math.min(
                4,
                Math.max(0, dados.participacoesMural || 0)
            );

            const palavraConcluida =
                !!dados.palavraConcluida;

            const etapas = [
                checkins >= 7,
                leituraSegundos >= 180 * 60,
                participacoesMural >= 4,
                palavraConcluida
            ];

            const etapasConcluidas =
                etapas.filter(Boolean).length;

            const percentual = Math.round(
                (
                    Math.min(checkins / 7, 1) +
                    Math.min(leituraSegundos / (180 * 60), 1) +
                    Math.min(participacoesMural / 4, 1) +
                    (palavraConcluida ? 1 : 0)
                ) / 4 * 100
            );

            return res.json({
                sucesso: true,

                progresso: {
                    semana,

                    checkins,

                    leituraSegundos,

                    leituraMinutos: Math.floor(
                        leituraSegundos / 60
                    ),

                    participacoesMural,

                    palavraConcluida,

                    etapasConcluidas,

                    percentual,

                    concluido: etapas.every(Boolean)
                }
            });

        } catch (error) {
            console.error(
                "ERRO AO BUSCAR DEVOCIONAL:",
                error
            );

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao carregar o progresso devocional."
            });
        }
    }
);


// =====================================================
// DEVOCIONAL â€” CONCLUIR PALAVRA SEMANAL
// =====================================================

app.post(
    "/api/devocional/concluir-palavra",
    autenticarToken,
    async (req, res) => {
        try {
            const semana = obterSemanaDevocional();

            await DevocionalProgress.updateOne(
                {
                    usuarioId: req.usuarioId,
                    semana
                },
                {
                    $setOnInsert: {
                        checkins: [],
                        leituraSegundos: 0,
                        participacoesMural: 0
                    },
                    $set: {
                        palavraConcluida: true
                    }
                },
                {
                    upsert: true
                }
            );

            return res.json({
                sucesso: true,
                mensagem: "ReflexÃ£o semanal concluÃ­da!"
            });

        } catch (error) {
            console.error(
                "ERRO AO CONCLUIR PALAVRA:",
                error
            );

            return res.status(500).json({
                sucesso: false,
                mensagem: "NÃ£o foi possÃ­vel concluir a reflexÃ£o."
            });
        }
    }
);

// =====================================================
// USUÃRIO LOGADO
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
                        "UsuÃ¡rio nÃ£o encontrado."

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
            // ATUALIZA O PROGRESSO DIÃRIO DA BÃBLIA
            // =========================================

            const progressoBiblia =
                await verificarRecompensasBiblia(
                    usuario,
                    0
                );

            // Salva alteraÃ§Ãµes do progresso diÃ¡rio
            await usuario.save();
            
            // =========================================
            // CALCULA O NÃVEL DO USUÃRIO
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
                    // PROGRESSO DIÃRIO DA BÃBLIA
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
                "ERRO AO BUSCAR USUÃRIO:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao carregar dados do usuÃ¡rio."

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
                        "UsuÃ¡rio nÃ£o encontrado."

                });

            }

            if (nome !== undefined) {

                if (!nome.trim()) {

                    return res.status(400).json({

                        sucesso: false,

                        mensagem:
                            "O nome nÃ£o pode ficar vazio."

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
// CHECK-IN DIÃRIO â€” CICLO DE 7 DIAS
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
                    mensagem: "UsuÃ¡rio nÃ£o encontrado."
                });
            }

            const agora = new Date();
            const hoje = obterDataBrasil(agora);

            // Verifica se jÃ¡ realizou o check-in hoje
            if (usuario.ultimoCheckin) {
                const ultimoDia = obterDataBrasil(
                    usuario.ultimoCheckin
                );

                if (ultimoDia === hoje) {
                    return res.status(200).json({
                        sucesso: true,
                        jaFezHoje: true,
                        mensagem: "VocÃª jÃ¡ fez seu check-in hoje!",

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

            // Define o dia da sequÃªncia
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
                    // Perdeu um dia: comeÃ§a novamente no Dia 1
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
                `Check-in diÃ¡rio â€” Dia ${sequenciaAtual}`
            );

            usuario.diasLogados =
                (usuario.diasLogados || 0) + 1;

            usuario.ultimoCheckin = agora;

            // ApÃ³s o Dia 7, o prÃ³ximo check-in serÃ¡ Dia 1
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
// RECOMPENSAS DIÃRIAS DA BÃBLIA
// =====================================================

async function verificarRecompensasBiblia(
    usuario,
    segundosAdicionar = 0
) {
    const hoje = obterDataBrasil();

    // Inicializa os campos para usuÃ¡rios antigos
    if (!usuario.missoesBiblia) {
        usuario.missoesBiblia = {
            nivel1: false,
            nivel2: false,
            nivel3: false
        };
    }

    // Se mudou o dia, reinicia somente o progresso diÃ¡rio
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

// Registra tambÃ©m o tempo no Devocional semanal
if (segundosAdicionar > 0) {
    await registrarLeituraDevocional(
        usuario._id,
        segundosAdicionar
    );
}

    const tempoTotalSegundos =
        usuario.tempoLeituraHojeSegundos;

    // MISSÃƒO NÃVEL 1 â€” 10 MINUTOS
    if (
        tempoTotalSegundos >= 10 * 60 &&
        !usuario.missoesBiblia.nivel1
    ) {
        await adicionarRecompensa(
            usuario,
            0,
            15,
            "biblia",
            "MissÃ£o BÃ­blia nÃ­vel 1 â€” 10 minutos de leitura"
        );

        usuario.missoesBiblia.nivel1 = true;

        usuario.missoesConcluidas =
            (usuario.missoesConcluidas || 0) + 1;
    }

    // MISSÃƒO NÃVEL 2 â€” 30 MINUTOS
    if (
        tempoTotalSegundos >= 30 * 60 &&
        !usuario.missoesBiblia.nivel2
    ) {
        await adicionarRecompensa(
            usuario,
            0,
            35,
            "biblia",
            "MissÃ£o BÃ­blia nÃ­vel 2 â€” 30 minutos de leitura"
        );

        usuario.missoesBiblia.nivel2 = true;

        usuario.missoesConcluidas =
            (usuario.missoesConcluidas || 0) + 1;
    }

    // MISSÃƒO NÃVEL 3 â€” 60 MINUTOS
    if (
        tempoTotalSegundos >= 60 * 60 &&
        !usuario.missoesBiblia.nivel3
    ) {
        await adicionarRecompensa(
            usuario,
            0,
            70,
            "biblia",
            "MissÃ£o BÃ­blia nÃ­vel 3 â€” 60 minutos de leitura"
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
// BÃBLIA â€” INICIAR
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
                        "UsuÃ¡rio nÃ£o encontrado."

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
                        "SessÃ£o de leitura jÃ¡ estÃ¡ ativa.",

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
                    "SessÃ£o de leitura iniciada.",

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
                "ERRO AO INICIAR LEITURA DA BÃBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao iniciar sessÃ£o de leitura."

            });

        }

    }
);


// =====================================================
// BÃBLIA â€” ATIVIDADE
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
                        "Nenhuma sessÃ£o de leitura ativa."

                });

            }

            if (sessao.pausada) {

                return res.status(200).json({

                    sucesso: true,

                    pausada: true,

                    mensagem:
                        "SessÃ£o estÃ¡ pausada. Nenhum tempo foi contabilizado.",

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
                "ERRO AO REGISTRAR ATIVIDADE DA BÃBLIA:"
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
// BÃBLIA â€” ENCERRAR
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
                        "Nenhuma sessÃ£o de leitura ativa."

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

            // Atualiza o tempo da sessÃ£o
            sessao.tempoAtivoSegundos +=
                segundosPassados;

            sessao.ultimaAtividadeEm =
                agora;

            sessao.ativa =
                false;

            sessao.encerradaEm =
                agora;

            await sessao.save();

            // Atualiza as recompensas diÃ¡rias da BÃ­blia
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
                    "SessÃ£o de leitura encerrada.",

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
                "ERRO AO ENCERRAR LEITURA DA BÃBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao encerrar sessÃ£o de leitura."

            });

        }

    }
);


// =====================================================
// BÃBLIA â€” PAUSAR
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
                        "Nenhuma sessÃ£o de leitura ativa."

                });

            }

            if (sessao.pausada) {

                return res.status(200).json({

                    sucesso: true,

                    jaEstavaPausada: true,

                    mensagem:
                        "SessÃ£o de leitura jÃ¡ estÃ¡ pausada.",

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
                    "SessÃ£o de leitura pausada.",

                tempoAtivoSegundos:
                    sessao.tempoAtivoSegundos,

                tempoAtivoMinutos:
                    Math.floor(
                        sessao.tempoAtivoSegundos / 60
                    )

            });

        } catch (error) {

            console.error(
                "ERRO AO PAUSAR LEITURA DA BÃBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao pausar sessÃ£o de leitura."

            });

        }

    }
);


// =====================================================
// BÃBLIA â€” RETOMAR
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
                        "Nenhuma sessÃ£o de leitura ativa."

                });

            }

            if (!sessao.pausada) {

                return res.status(200).json({

                    sucesso: true,

                    jaEstavaAtiva: true,

                    mensagem:
                        "SessÃ£o de leitura jÃ¡ estÃ¡ ativa.",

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
                    "SessÃ£o de leitura retomada.",

                tempoAtivoSegundos:
                    sessao.tempoAtivoSegundos,

                tempoAtivoMinutos:
                    Math.floor(
                        sessao.tempoAtivoSegundos / 60
                    )

            });

        } catch (error) {

            console.error(
                "ERRO AO RETOMAR LEITURA DA BÃBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao retomar sessÃ£o de leitura."

            });

        }

    }
);


// =====================================================
// BÃBLIA â€” PROGRESSO DIÃRIO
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
                    mensagem: "UsuÃ¡rio nÃ£o encontrado."
                });
            }

            // Verifica a data e reinicia o progresso se necessÃ¡rio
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
                "ERRO AO BUSCAR PROGRESSO DA BÃBLIA:"
            );

            console.error(error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao buscar progresso da BÃ­blia."
            });
        }
    }
);


// =====================================================
// BÃBLIA â€” PROGRESSO DOS CAPÃTULOS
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
                        "UsuÃ¡rio nÃ£o encontrado."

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
                "ERRO AO BUSCAR PROGRESSO DOS CAPÃTULOS:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao buscar progresso da BÃ­blia."

            });

        }

    }
);


// =====================================================
// BÃBLIA â€” MARCAR CAPÃTULO COMO LIDO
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
                        "UsuÃ¡rio nÃ£o encontrado."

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
                        "CapÃ­tulo nÃ£o informado."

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
                        "Este capÃ­tulo jÃ¡ estÃ¡ marcado como lido.",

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
                    "CapÃ­tulo marcado como lido.",

                capitulo,

                capitulosBiblia:
                    usuario.capitulosBiblia,

                totalCapitulosLidos:
                    usuario.capitulosBiblia.length

            });

        } catch (error) {

            console.error(
                "ERRO AO MARCAR CAPÃTULO COMO LIDO:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao marcar capÃ­tulo como lido."

            });

        }

    }
);


// =====================================================
// BÃBLIA â€” DESTAQUES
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
                        "UsuÃ¡rio nÃ£o encontrado."

                });

            }

            return res.status(200).json({

                sucesso: true,

                destaquesBiblia:
                    usuario.destaquesBiblia || []

            });

        } catch (error) {

            console.error(
                "ERRO AO BUSCAR DESTAQUES DA BÃBLIA:"
            );

            console.error(error);

            return res.status(500).json({

                sucesso: false,

                mensagem:
                    "Erro ao buscar destaques da BÃ­blia."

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
                        "UsuÃ¡rio nÃ£o encontrado."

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
                        "Dados do destaque invÃ¡lidos."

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
                    "VersÃ­culo destacado com sucesso.",

                destaquesBiblia:
                    usuario.destaquesBiblia

            });

        } catch (error) {

            console.error(
                "ERRO AO SALVAR DESTAQUE DA BÃBLIA:"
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
                        "UsuÃ¡rio nÃ£o encontrado."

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
                        "Dados do destaque invÃ¡lidos."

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
                "ERRO AO REMOVER DESTAQUE DA BÃBLIA:"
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
// CHAT AO VIVO â€” COMUNIDADE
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
                        "A mensagem pode ter no mÃ¡ximo 500 caracteres."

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
                        "UsuÃ¡rio nÃ£o encontrado."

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
// MURAL DE TESTEMUNHOS E ORAÃ‡Ã•ES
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

        // Identifica usuÃ¡rio caso esteja logado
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
            // O mural continua pÃºblico mesmo sem login.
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
// PUBLICAR TESTEMUNHO OU ORAÃ‡ÃƒO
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
                    mensagem: "Tipo de publicaÃ§Ã£o invÃ¡lido."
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
                    mensagem: "A mensagem pode ter no mÃ¡ximo 2.000 caracteres."
                });

            }

            const usuario = await User
                .findById(req.usuarioId)
                .select("nome foto");

            if (!usuario) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "UsuÃ¡rio nÃ£o encontrado."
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

                mensagem: "PublicaÃ§Ã£o realizada com sucesso!",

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
                    mensagem: "PublicaÃ§Ã£o invÃ¡lida."
                });

            }

            const mensagem = await MuralMessage.findById(id);

            if (!mensagem) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "PublicaÃ§Ã£o nÃ£o encontrada."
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
        : "VocÃª curtiu esta publicaÃ§Ã£o."
});

            return res.status(200).json({

                sucesso: true,

                curtido: !jaCurtiu,

                totalCurtidas: mensagem.curtidas.length,

                mensagem: jaCurtiu
                    ? "Curtida removida."
                    : "VocÃª curtiu esta publicaÃ§Ã£o."

            });

        } catch (error) {

            console.error("ERRO AO CURTIR PUBLICAÃ‡ÃƒO:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao registrar curtida."
            });

        }

    }
);


// =====================================================
// LISTAR RESPOSTAS DE UMA PUBLICAÃ‡ÃƒO
// =====================================================

app.get(
    "/api/mural/:id/respostas",
    async (req, res) => {

        try {

            const { id } = req.params;

            if (!mongoose.Types.ObjectId.isValid(id)) {

                return res.status(400).json({
                    sucesso: false,
                    mensagem: "PublicaÃ§Ã£o invÃ¡lida."
                });

            }

            const mensagem = await MuralMessage
                .findById(id)
                .select("respostas");

            if (!mensagem) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "PublicaÃ§Ã£o nÃ£o encontrada."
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
// RESPONDER UMA PUBLICAÃ‡ÃƒO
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
                    mensagem: "PublicaÃ§Ã£o invÃ¡lida."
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
                    mensagem: "A resposta pode ter no mÃ¡ximo 500 caracteres."
                });

            }

            const usuario = await User
                .findById(req.usuarioId)
                .select("nome foto");

            if (!usuario) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "UsuÃ¡rio nÃ£o encontrado."
                });

            }

            const mensagem = await MuralMessage.findById(id);

            if (!mensagem) {

                return res.status(404).json({
                    sucesso: false,
                    mensagem: "PublicaÃ§Ã£o nÃ£o encontrada."
                });

            }

            mensagem.respostas.push({

                usuarioId: usuario._id,

                nome: usuario.nome,

                foto: usuario.foto || "",

                texto: textoLimpo

            });

            await mensagem.save();

// Registra uma participaÃ§Ã£o no Devocional semanal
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

            console.error("ERRO AO RESPONDER PUBLICAÃ‡ÃƒO:", error);

            return res.status(500).json({
                sucesso: false,
                mensagem: "Erro ao enviar resposta."
            });

        }

    }
);



// =====================================================
// RANKING DA COMUNIDADE â€” USUÃRIOS REAIS
// =====================================================

app.get("/api/ranking", async (req, res) => {
    try {
        // Busca os usuÃ¡rios sem expor dados privados
        const ranking = await User.find()
            .select("nome foto pontos xp nivel criadoEm")
            .sort({
                pontos: -1,
                xp: -1,
                criadoEm: 1,
                _id: 1
            })
            .lean();

        // Soma todos os Pontos da FÃ©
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

        // Identifica o usuÃ¡rio logado, caso exista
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
                // O ranking pÃºblico continua funcionando
                // mesmo quando nÃ£o existe um token vÃ¡lido.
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
// PÃGINA PRINCIPAL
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
                "A BÃ­blia Revela",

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
    const gerada = await gerarEnqueteGemini();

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
