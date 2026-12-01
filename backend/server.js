const express = require("express");
const mongoose = require("mongoose");
const User = require("./models/User");
const Activity = require("./models/Activity");
const ReadingSession = require("./models/ReadingSession");
const ChatMessage = require("./models/ChatMessage");
const CourseAnalytics = require("./models/CourseAnalytics");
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

