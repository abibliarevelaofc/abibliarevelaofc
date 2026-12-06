
/* =====================================================
   A BÍBLIA REVELA — SISTEMA DE ENQUETES
   Resultados nas alternativas
   Ver resposta independente
   Discussão completa em modal
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const container = document.getElementById("enqueteContainer");
    if (!container) return;

    const $ = id => document.getElementById(id);

    const elementoData = $("enqueteData");
    const elementoPergunta = $("enquetePergunta");
    const elementoAlternativas = $("enqueteAlternativas");
    const botaoVotar = $("enqueteBotaoVotar");
    const elementoMensagem = $("enqueteMensagem");
    const elementoResultados = $("enqueteResultados");
    const elementoParticipantes = $("enqueteParticipantes");
    const elementoResposta = $("enqueteRespostaCorreta");
    const elementoRespostaTitulo = $("enqueteRespostaTitulo");
    const elementoExplicacao = $("enqueteExplicacao");
    const elementoReferencia = $("enqueteReferencia");
    const botaoResposta = $("enqueteBotaoResposta");

    const API = "/api/enquetes";

  let enqueteAtual = null;
let enqueteDiscussaoAtual = null;
let opcaoSelecionada = null;
let enviandoVoto = false;

// CONTROLE DO DESAFIO DIÁRIO
let intervaloDesafio = null;
let elementoDesafio = null;
let desafioIniciando = false;
let prazoLocalDesafio = null;
let desafioTempoEsgotado = false;

    let botaoDiscussao = null;
    let modalDiscussao = null;
    let intervaloComentarios = null;
    let carregandoComentarios = false;
    let publicandoComentario = false;
    let comentarioRespondendo = null;
    let comentariosExpandidos = new Set();

   // =====================================================
// POSICIONAMENTO DOS BOTÕES DE RESULTADO
// =====================================================

if (elementoResultados) {
    elementoResultados.hidden = true;
}

let grupoBotoesResultado = null;

if (botaoResposta && botaoVotar) {

    // Cria o grupo que manterá os dois botões alinhados.
    grupoBotoesResultado = document.createElement("div");
    grupoBotoesResultado.className = "enquete-acoes-resultado";

    // Posiciona o grupo logo abaixo do botão de votação.
    botaoVotar.insertAdjacentElement(
        "afterend",
        grupoBotoesResultado
    );

    // Cria o botão de discussão.
    botaoDiscussao = document.createElement("button");

    botaoDiscussao.type = "button";
    botaoDiscussao.id = "enqueteBotaoDiscussao";
    botaoDiscussao.className = "enquete-botao-discussao";
    botaoDiscussao.textContent = "Abrir discussão";
    botaoDiscussao.hidden = true;

    // Coloca os dois botões dentro do mesmo grupo.
    grupoBotoesResultado.append(
        botaoResposta,
        botaoDiscussao
    );

    // A explicação fica abaixo dos dois botões.
    if (elementoResposta) {
        grupoBotoesResultado.insertAdjacentElement(
            "afterend",
            elementoResposta
        );
    }

    botaoDiscussao.addEventListener("click", abrirDiscussao);
}
   // =====================================================
// ESTILOS DAS ALTERNATIVAS E BOTÕES
// =====================================================

if (!document.getElementById("enquete-resultados-inline-style")) {

    const style = document.createElement("style");

    style.id = "enquete-resultados-inline-style";

    style.textContent = `
        /* =============================================
           ALTERNATIVAS
        ============================================= */

        .enquete-alternativa {
            position: relative;
            overflow: hidden;
            isolation: isolate;
        }

        .enquete-alternativa .enquete-opcao-progresso {
            position: absolute;
            inset: 0 auto 0 0;
            width: 0;
            z-index: 0;
            border-radius: inherit;
            opacity: .28;
            transition: width .65s ease;
            pointer-events: none;
        }

        .enquete-alternativa .enquete-opcao-conteudo {
            position: relative;
            z-index: 1;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            width: 100%;
        }

        .enquete-alternativa .enquete-opcao-texto {
            min-width: 0;
            overflow-wrap: anywhere;
        }

        .enquete-alternativa .enquete-opcao-percentual {
            flex: 0 0 auto;
            font-size: 11px;
            font-weight: 850;
            font-variant-numeric: tabular-nums;
        }


        /* =============================================
           INDICADORES DE RESULTADO
        ============================================= */

        .enquete-alternativa.resultado-correto {
            border-color: rgba(55, 217, 154, .85) !important;
            color: #b8f8d7 !important;
            background: rgba(34, 197, 126, .10) !important;
        }

        .enquete-alternativa.resultado-correto .enquete-opcao-progresso {
            background: #25c982;
            opacity: .25;
        }

        .enquete-alternativa.resultado-incorreto {
            border-color: rgba(239, 100, 100, .65) !important;
            color: #ffc0c0 !important;
            background: rgba(239, 68, 68, .08) !important;
        }

        .enquete-alternativa.resultado-incorreto .enquete-opcao-progresso {
            background: #e45b5b;
            opacity: .22;
        }

        .enquete-alternativa.resultado-neutro .enquete-opcao-progresso {
            background: #d6a84f;
            opacity: .22;
        }

        .enquete-alternativa.resultado-marcado {
            box-shadow: inset 0 0 0 1px rgba(214,168,79,.42);
        }


       /* =============================================
   GRUPO DOS BOTÕES DE RESULTADO
============================================= */

.enquete-acoes-resultado {
    display: flex;
    align-items: center;
    justify-content: space-between;

    width: 100%;
    gap: 6px;

    margin: 3px 0 0 !important;
    padding: 0 !important;

    box-sizing: border-box;
}

/* =============================================
   BOTÕES COM MESMO TAMANHO
============================================= */

.enquete-acoes-resultado .enquete-botao-resposta,
.enquete-acoes-resultado .enquete-botao-discussao {
    display: inline-flex !important;
    align-items: center;
    justify-content: center;

    flex: 1 1 0;
    min-width: 0;
    width: 0;

    height: 27px;
    min-height: 27px;
    max-height: 27px;

    margin: 0 !important;
    padding: 0 6px !important;

    box-sizing: border-box;

    border-radius: 6px;

    font-family: inherit;
    font-size: 10px;
    line-height: 1;
    font-weight: 800;

    white-space: nowrap;
    text-align: center;

    cursor: pointer;

    transition: background .2s ease, border-color .2s ease;
}

/* RESPOSTA — DOURADO */

.enquete-acoes-resultado .enquete-botao-resposta {
    border: 1px solid rgba(214,168,79,.38);
    background: rgba(214,168,79,.10);
    color: #e8c477;
}

.enquete-acoes-resultado .enquete-botao-resposta:hover {
    background: rgba(214,168,79,.19);
    border-color: rgba(214,168,79,.75);
}

/* DISCUSSÃO — VERDE */

.enquete-acoes-resultado .enquete-botao-discussao {
    border: 1px solid rgba(55,190,130,.38);
    background: rgba(35,145,95,.11);
    color: #55d99d;
}

.enquete-acoes-resultado .enquete-botao-discussao:hover {
    background: rgba(35,145,95,.21);
    border-color: rgba(55,190,130,.75);
}

/* ESTADOS OCULTOS */

.enquete-acoes-resultado button[hidden] {
    display: none !important;
}

/* =============================================
   EXPLICAÇÃO DA RESPOSTA
============================================= */

.enquete-resposta-correta {
    display: none;
    margin: 3px 0 0 !important;
    padding: 4px 0 0 !important;
}

        /* =============================================
           MENSAGEM DE VOTO SALVO
        ============================================= */

        #enqueteMensagem.enquete-mensagem {
            display: block;
            box-sizing: border-box;

            width: fit-content;
            max-width: 100%;

            margin: 3px auto 0 !important;
            padding: 3px 8px !important;

            min-height: 0 !important;

            border-radius: 5px;

            font-size: 9px !important;
            line-height: 1.2 !important;
            font-weight: 700;

            text-align: center;
        }

        #enqueteMensagem.enquete-mensagem.sucesso {
            color: #55d99d;
            background: rgba(35,145,95,.10);
            border: 1px solid rgba(55,190,130,.20);
        }

        #enqueteMensagem.enquete-mensagem.erro {
            color: #ff9292;
            background: rgba(220,65,65,.09);
            border: 1px solid rgba(239,100,100,.20);
        }

        #enqueteMensagem.enquete-mensagem:empty {
            display: none !important;
        }


        /* =============================================
           ESTADOS OCULTOS
        ============================================= */

        .enquete-botao-resposta[hidden],
        .enquete-resposta-correta[hidden],
        .enquete-botao-discussao[hidden] {
            display: none !important;
        }


        /* =============================================
           AJUSTES PARA TELAS PEQUENAS
        ============================================= */

        @media (max-width: 480px) {

            .enquete-botao-resposta,
            .enquete-botao-discussao {
                height: 27px;
                min-height: 27px;
                font-size: 9px;
                padding: 0 5px;
            }

            #enqueteMensagem.enquete-mensagem {
                font-size: 8px !important;
            }
        }
    `;

    document.head.appendChild(style);
}
    // =====================================================
    // FUNÇÕES GERAIS
    // =====================================================

    function obterToken() {
        return localStorage.getItem("token");
    }

    function mostrarMensagem(texto, tipo = "") {
        if (!elementoMensagem) return;

        elementoMensagem.textContent = texto;
        elementoMensagem.className = "enquete-mensagem";

        if (tipo) {
            elementoMensagem.classList.add(tipo);
        }
    }

    function formatarData(data) {
        if (!data) return "";

        const partes = String(data).split("-");

        if (partes.length !== 3) return data;

        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }



    function obterPercentual(opcao) {
        const valor = Number(opcao.percentual);

        if (Number.isFinite(valor)) {
            return Math.min(100, Math.max(0, valor));
        }

        const total = Number(enqueteAtual?.totalVotos || 0);
        const votos = Number(opcao.votos || 0);

        if (!total) return 0;

        return Math.min(100, Math.max(0, (votos / total) * 100));
    }

// =====================================================
// DESAFIO DIÁRIO — CONTAGEM REGRESSIVA
// =====================================================

function pararCronometroDesafio() {
    if (intervaloDesafio) {
        clearInterval(intervaloDesafio);
        intervaloDesafio = null;
    }
}

function criarAreaDesafio() {

    if (elementoDesafio) return;

    elementoDesafio = document.createElement("section");

    elementoDesafio.id = "enqueteDesafio";
    elementoDesafio.className = "enquete-desafio";

    container.prepend(elementoDesafio);
}

function mostrarDesafioBloqueado() {

    pararCronometroDesafio();
    criarAreaDesafio();

    elementoPergunta.textContent = "";
    elementoAlternativas.replaceChildren();

    botaoVotar.hidden = true;
    botaoVotar.disabled = true;

    if (elementoResultados) elementoResultados.hidden = true;
    if (elementoResposta) elementoResposta.hidden = true;
    if (botaoResposta) botaoResposta.hidden = true;
    if (botaoDiscussao) botaoDiscussao.hidden = true;

    elementoDesafio.hidden = false;

    elementoDesafio.innerHTML = `
        <div class="enquete-desafio-conteudo">
            <span class="enquete-desafio-icone">✦</span>

            <span class="enquete-desafio-etiqueta">
                DESAFIO BÍBLICO DO DIA
            </span>

            <h3>Você está preparado?</h3>

            <p>
                Teste seus conhecimentos bíblicos.
                Você terá 20 segundos para responder
                e descobrir se acertou!
            </p>

            <button type="button" id="iniciarDesafio">
                Iniciar desafio
            </button>
        </div>
    `;

    document
        .getElementById("iniciarDesafio")
        .addEventListener("click", iniciarDesafio);
}

async function iniciarDesafio() {

    if (desafioIniciando || !enqueteAtual) return;

    const token = obterToken();

    if (!token) {
        mostrarMensagem(
            "Entre na sua conta para iniciar o desafio.",
            "erro"
        );
        return;
    }

    desafioIniciando = true;

    const botao = document.getElementById("iniciarDesafio");

    if (botao) {
        botao.disabled = true;
        botao.textContent = "Preparando desafio...";
    }

    try {

        const resposta = await fetch(
            `${API}/${enqueteAtual.id}/iniciar`,
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso || !dados.enquete) {
            throw new Error(
                dados.mensagem || "Não foi possível iniciar o desafio."
            );
        }

        enqueteAtual = dados.enquete;
        opcaoSelecionada = null;

        prazoLocalDesafio = null;
desafioTempoEsgotado = false;

        renderizarEnquete();

    } catch (erro) {

        console.error("Erro ao iniciar desafio:", erro);

        mostrarMensagem(erro.message, "erro");

        if (botao) {
            botao.disabled = false;
            botao.textContent = "Tentar novamente";
        }

    } finally {
        desafioIniciando = false;
    }
}

function iniciarCronometroDesafio() {

    pararCronometroDesafio();

    // Usa o prazo do servidor ou cria um prazo local de 20 segundos.
    if (!prazoLocalDesafio) {

        const prazoServidor = enqueteAtual?.expiraEm
            ? new Date(enqueteAtual.expiraEm).getTime()
            : NaN;

        prazoLocalDesafio = Number.isFinite(prazoServidor)
            ? prazoServidor
            : Date.now() + 20000;
    }

    const atualizar = async () => {

        const restante = Math.max(
            0,
            prazoLocalDesafio - Date.now()
        );

        const segundos = Math.ceil(restante / 1000);

        const cronometro = document.getElementById(
            "enqueteDesafioCronometro"
        );

        if (cronometro) {
            cronometro.textContent = `${segundos}s`;
        }

        if (restante <= 0) {

            pararCronometroDesafio();

            desafioTempoEsgotado = true;

            // Bloqueia imediatamente qualquer tentativa de voto.
            botaoVotar.disabled = true;
            botaoVotar.textContent = "Não votou";

            elementoAlternativas
                .querySelectorAll(".enquete-alternativa")
                .forEach(alternativa => {
                    alternativa.disabled = true;
                });

            // Busca os resultados e a resposta correta no servidor.
            try {
                await carregarEnquete();
            } catch (erro) {
                console.error(
                    "Erro ao atualizar desafio expirado:",
                    erro
                );
            }
        }
    };

    atualizar();

    intervaloDesafio = setInterval(atualizar, 200);
}

    // =====================================================
    // MONTAR ALTERNATIVAS
    // =====================================================

    function montarAlternativa(opcao, indice, mostrarResultado) {

        const alternativa = document.createElement("button");

        alternativa.type = "button";
        alternativa.className = "enquete-alternativa";
        alternativa.setAttribute("aria-pressed", "false");

        const conteudo = document.createElement("span");
        conteudo.className = "enquete-opcao-conteudo";

        const texto = document.createElement("span");
        texto.className = "enquete-opcao-texto";
        texto.textContent = opcao.texto;

        conteudo.appendChild(texto);

        if (mostrarResultado) {

            const percentual = obterPercentual(opcao);

            const percentualEl = document.createElement("strong");
            percentualEl.className = "enquete-opcao-percentual";
            percentualEl.textContent = `${Math.round(percentual)}%`;

            const progresso = document.createElement("span");
            progresso.className = "enquete-opcao-progresso";
            progresso.setAttribute("aria-hidden", "true");
            progresso.style.width = `${percentual}%`;

            alternativa.appendChild(progresso);
            conteudo.appendChild(percentualEl);

            const correta = enqueteAtual.respostaCorreta;

            const temRespostaCorreta =
                correta !== undefined && correta !== null;

            if (temRespostaCorreta && indice === Number(correta)) {

                alternativa.classList.add("resultado-correto");

                alternativa.setAttribute(
                    "aria-label",
                    `${opcao.texto}, ${Math.round(percentual)}%, resposta correta`
                );

            } else if (
                temRespostaCorreta &&
                enqueteAtual.jaVotei &&
                Number(enqueteAtual.meuVoto) === indice
            ) {

                alternativa.classList.add("resultado-incorreto");

                alternativa.setAttribute(
                    "aria-label",
                    `${opcao.texto}, ${Math.round(percentual)}%, sua resposta incorreta`
                );

            } else {

                alternativa.classList.add("resultado-neutro");

                alternativa.setAttribute(
                    "aria-label",
                    `${opcao.texto}, ${Math.round(percentual)}%`
                );
            }

            if (
                enqueteAtual.jaVotei &&
                Number(enqueteAtual.meuVoto) === indice
            ) {
                alternativa.classList.add("resultado-marcado");
            }

            alternativa.disabled = true;

            alternativa.appendChild(conteudo);

        } else {

            alternativa.textContent = opcao.texto;

            alternativa.addEventListener("click", () => {

                if (enqueteAtual.jaVotei || enviandoVoto) return;

                opcaoSelecionada = indice;

                atualizarSelecao();
            });
        }

        return alternativa;
    }

    // =====================================================
    // CARREGAR ENQUETE ATUAL
    // =====================================================

    async function carregarEnquete() {

        try {

            elementoPergunta.textContent = "Carregando...";
            elementoData.textContent = "PREPARANDO ENQUETE...";
            elementoAlternativas.replaceChildren();

            if (elementoResultados) {
                elementoResultados.hidden = true;
            }

            if (elementoResposta) {
                elementoResposta.hidden = true;
            }

            if (botaoResposta) {
                botaoResposta.hidden = true;
            }

            if (botaoDiscussao) {
                botaoDiscussao.hidden = true;
            }

            botaoVotar.disabled = true;

            const token = obterToken();

            const resposta = await fetch(`${API}/atual`, {
                method: "GET",
                headers: token
                    ? { Authorization: `Bearer ${token}` }
                    : {},
                cache: "no-store"
            });

            const dados = await resposta.json();

            if (!resposta.ok || !dados.sucesso || !dados.enquete) {
                throw new Error(
                    dados.mensagem || "Não foi possível carregar a enquete."
                );
            }

            enqueteAtual = dados.enquete;
            opcaoSelecionada = null;

            renderizarEnquete();

        } catch (erro) {

            console.error("Erro ao carregar enquete:", erro);

            elementoPergunta.textContent =
                "Não foi possível carregar a enquete.";

            elementoData.textContent = "ENQUETE INDISPONÍVEL";

            mostrarMensagem(erro.message, "erro");
        }
    }

    // =====================================================
    // RENDERIZAR ENQUETE
    // =====================================================

    function renderizarEnquete() {

    if (!enqueteAtual) return;

    const jaVotei = Boolean(enqueteAtual.jaVotei);
    const desafioExpirado =
    Boolean(enqueteAtual.desafioExpirado) ||
    desafioTempoEsgotado;
    const desafioIniciado = Boolean(enqueteAtual.desafioIniciado);

    const mostrarResultados = jaVotei || desafioExpirado;

    // =====================================================
    // DESAFIO AINDA NÃO INICIADO — MANTER COBERTO
    // =====================================================

    if (!desafioIniciado && !mostrarResultados) {

        pararCronometroDesafio();

        mostrarMensagem("");
        mostrarDesafioBloqueado();

        return;
    }

    // =====================================================
    // PREPARAR TELA
    // =====================================================

    criarAreaDesafio();

    elementoDesafio.hidden = false;

    elementoData.textContent =
        `ENQUETE DO DIA • ${formatarData(enqueteAtual.data)}`;

    elementoPergunta.textContent = enqueteAtual.pergunta;

    elementoAlternativas.replaceChildren();

    if (elementoResultados) {
        elementoResultados.hidden = true;
    }

    if (elementoResposta) {
        elementoResposta.hidden = true;
        elementoResposta.style.display = "none";
    }

    if (botaoResposta) {
        botaoResposta.hidden = true;
    }

    if (botaoDiscussao) {
        botaoDiscussao.hidden = true;
    }

    mostrarMensagem("");

    // =====================================================
    // DESAFIO EM ANDAMENTO
    // =====================================================

    if (desafioIniciado && !mostrarResultados) {

        elementoDesafio.innerHTML = `
            <div class="enquete-desafio-cronometro">
                <span>⏱ TEMPO RESTANTE</span>

                <strong id="enqueteDesafioCronometro">
                    20s
                </strong>
            </div>
        `;

        botaoVotar.hidden = false;
        botaoVotar.disabled = opcaoSelecionada === null;
        botaoVotar.textContent = "Confirmar meu voto";

        enqueteAtual.opcoes.forEach((opcao, indice) => {

            elementoAlternativas.appendChild(
                montarAlternativa(opcao, indice, false)
            );
        });

        atualizarParticipantes();

        iniciarCronometroDesafio();

        return;
    }

    // =====================================================
    // DESAFIO FINALIZADO OU JÁ RESPONDIDO
    // =====================================================

    pararCronometroDesafio();

    elementoDesafio.innerHTML = `
        <div class="enquete-desafio-finalizado">
            <span>${desafioExpirado ? "⌛" : "✓"}</span>

            <strong>
                ${desafioExpirado
                    ? "Tempo encerrado!"
                    : "Desafio concluído!"}
            </strong>

            <p>
                ${desafioExpirado
                    ? "Confira a resposta correta e aprenda mais sobre a Palavra."
                    : "Confira os resultados e veja a explicação da resposta."}
            </p>
        </div>
    `;

    botaoVotar.hidden = false;
botaoVotar.disabled = true;

botaoVotar.textContent = desafioExpirado
    ? "Não votou"
    : "Desafio concluído!";

    enqueteAtual.opcoes.forEach((opcao, indice) => {

        elementoAlternativas.appendChild(
            montarAlternativa(opcao, indice, true)
        );
    });

    renderizarDadosDaResposta();

    atualizarParticipantes();

    if (desafioExpirado) {

        mostrarMensagem(
            "O tempo para responder terminou. Confira a resposta correta!",
            "erro"
        );

    } else {

        mostrarMensagem(
            "Seu voto já foi registrado! Confira o resultado nas alternativas.",
            "sucesso"
        );
    }
}

    // =====================================================
    // ATUALIZAR SELEÇÃO
    // =====================================================

    function atualizarSelecao() {

        const alternativas =
            elementoAlternativas.querySelectorAll(".enquete-alternativa");

        alternativas.forEach((alternativa, indice) => {

            const selecionada = indice === opcaoSelecionada;

            alternativa.classList.toggle("selecionada", selecionada);

            alternativa.setAttribute(
                "aria-pressed",
                String(selecionada)
            );
        });

        botaoVotar.disabled = opcaoSelecionada === null;
    }

    // =====================================================
    // REGISTRAR VOTO
    // =====================================================

    async function votar() {

        if (enviandoVoto || !enqueteAtual) return;

        if (opcaoSelecionada === null) {
            mostrarMensagem("Escolha uma alternativa.", "erro");
            return;
        }

        const token = obterToken();

        if (!token) {

            mostrarMensagem(
                "Entre na sua conta para participar da votação.",
                "erro"
            );

            return;
        }

        enviandoVoto = true;

        botaoVotar.disabled = true;
        botaoVotar.textContent = "Registrando voto...";

        try {

            const resposta = await fetch(
                `${API}/${enqueteAtual.id}/votar`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${token}`
                    },
                    body: JSON.stringify({
                        opcao: opcaoSelecionada
                    })
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok || !dados.sucesso || !dados.enquete) {
                throw new Error(
                    dados.mensagem || "Não foi possível registrar seu voto."
                );
            }

            enqueteAtual = dados.enquete;
            opcaoSelecionada = null;

            renderizarEnquete();

            mostrarMensagem(
                "Seu voto foi registrado com sucesso!",
                "sucesso"
            );

        } catch (erro) {

            console.error("Erro ao votar:", erro);

            mostrarMensagem(erro.message, "erro");

            botaoVotar.textContent = "Confirmar meu voto";
            botaoVotar.disabled = opcaoSelecionada === null;

        } finally {

            enviandoVoto = false;
        }
    }

    // =====================================================
    // PARTICIPANTES
    // =====================================================

    function atualizarParticipantes() {

        if (!elementoParticipantes) return;

        const total = Number(enqueteAtual?.totalVotos || 0);

        elementoParticipantes.textContent =
            total > 0
                ? `${total} ${total === 1 ? "participante" : "participantes"}`
                : "Participe!";
    }

    // =====================================================
    // VER RESPOSTA — MANTÉM A FUNÇÃO ORIGINAL
    // =====================================================

    function renderizarDadosDaResposta() {

        if (!enqueteAtual || !botaoResposta || !elementoResposta) return;

        const respostaCorreta = enqueteAtual.respostaCorreta;

        if (elementoRespostaTitulo) {

            if (respostaCorreta !== undefined && respostaCorreta !== null) {

                const acertou =
                    Number(enqueteAtual.meuVoto) === Number(respostaCorreta);

                elementoRespostaTitulo.textContent =
                    acertou ? "Você acertou!" : "Resposta correta";

            } else {

                elementoRespostaTitulo.textContent =
                    "Resposta e explicação";
            }
        }

        if (elementoExplicacao) {

            elementoExplicacao.textContent =
                enqueteAtual.explicacao ||
                "A explicação desta enquete ainda não foi cadastrada.";
        }

        if (elementoReferencia) {
            elementoReferencia.textContent =
                enqueteAtual.referencia || "";
        }

        botaoResposta.hidden = false;
       botaoResposta.style.display = "inline-flex";
        botaoResposta.textContent = "Ver resposta";
        botaoResposta.setAttribute("aria-expanded", "false");

        elementoResposta.hidden = true;
        elementoResposta.style.display = "none";

        // O segundo botão aparece separadamente.
        if (botaoDiscussao) {
            botaoDiscussao.hidden = false;
        }
    }

    // Abre e fecha somente a caixa da resposta.
    function alternarResposta() {

        if (!elementoResposta || !botaoResposta) return;

        const aberta = !elementoResposta.hidden;

        elementoResposta.hidden = aberta;
        elementoResposta.style.display = aberta ? "none" : "block";

        botaoResposta.textContent =
            aberta ? "Ver resposta" : "Ocultar resposta";

        botaoResposta.setAttribute(
            "aria-expanded",
            String(!aberta)
        );
    }

    // =====================================================
    // MODAL DE DISCUSSÃO
    // =====================================================

    function criarModalDiscussao() {

        if (modalDiscussao) return;

        const style = document.createElement("style");

        style.id = "enquete-discussao-style";

        style.textContent = `
            .discussao-overlay {
                position: fixed;
                inset: 0;
                z-index: 999999;
                background: rgba(0,0,0,.76);
                backdrop-filter: blur(8px);
                display: flex;
                align-items: center;
                justify-content: center;
                padding: 15px;
            }

            .discussao-overlay[hidden] {
                display: none !important;
            }

            .discussao-modal {
                width: 100%;
                max-width: 650px;
                height: min(760px,92vh);
                background: #101719;
                color: #fff;
                border: 1px solid rgba(255,255,255,.10);
                border-radius: 20px;
                display: flex;
                flex-direction: column;
                overflow: hidden;
                box-shadow: 0 25px 90px rgba(0,0,0,.55);
            }

            .discussao-cabecalho {
                display: flex;
                align-items: center;
                justify-content: space-between;
                padding: 18px 20px;
                border-bottom: 1px solid rgba(255,255,255,.09);
                flex-shrink: 0;
            }

            .discussao-titulo {
                font-size: 16px;
                font-weight: 850;
                margin: 0;
            }

            .discussao-subtitulo {
                color: #9eaaa9;
                font-size: 11px;
                margin-top: 4px;
            }

            .discussao-fechar {
                width: 38px;
                height: 38px;
                border: 0;
                border-radius: 50%;
                background: rgba(255,255,255,.09);
                color: #fff;
                font-size: 22px;
                cursor: pointer;
                flex-shrink: 0;
            }

            .discussao-fixado {
                padding: 17px 20px;
                background: #172222;
                border-bottom: 1px solid rgba(255,255,255,.08);
                flex-shrink: 0;
            }

            .discussao-pergunta {
                font-size: 15px;
                line-height: 1.5;
                font-weight: 750;
                margin-bottom: 12px;
            }

            .discussao-resposta {
                background: rgba(37,201,130,.10);
                border: 1px solid rgba(37,201,130,.28);
                border-radius: 12px;
                padding: 12px;
            }

            .discussao-resposta-titulo {
                color: #53dfa0;
                font-size: 12px;
                font-weight: 850;
                margin-bottom: 6px;
            }

            .discussao-resposta-texto {
                color: #fff;
                font-size: 13px;
                font-weight: 700;
            }

            .discussao-explicacao {
                color: #c1ceca;
                font-size: 12px;
                line-height: 1.6;
                margin-top: 9px;
            }

            .discussao-referencia {
                color: #6ed9a8;
                font-size: 11px;
                margin-top: 7px;
                font-weight: 700;
            }

            .discussao-area-comentarios {
                flex: 1;
                min-height: 0;
                overflow-y: auto;
                padding: 17px 20px;
                overscroll-behavior: contain;
            }

            .discussao-lista {
                display: flex;
                flex-direction: column;
                gap: 13px;
            }

            .discussao-comentario {
    display: flex;
    gap: 10px;
    align-items: flex-start;
    width: 100%;
}

.discussao-conteudo {
    flex: 1;
    min-width: 0;
}

.discussao-respostas[hidden] {
    display: none !important;
}

.discussao-ver-respostas {
    display: inline-block;
    margin-top: 9px;
    padding: 0;
    border: 0;
    background: transparent;
    color: #6ed9a8;
    font-size: 11px;
    font-weight: 800;
    cursor: pointer;
}

.discussao-ver-respostas:hover {
    color: #a0f0c5;
}

            .discussao-avatar {
                width: 35px;
                height: 35px;
                flex-shrink: 0;
                border-radius: 50%;
                background: linear-gradient(135deg,#287b59,#164c3b);
                display: flex;
                align-items: center;
                justify-content: center;
                color: #fff;
                font-size: 13px;
                font-weight: 850;
            }

            .discussao-balao {
                min-width: 0;
                flex: 1;
                background: #1b2728;
                border: 1px solid rgba(255,255,255,.05);
                border-radius: 4px 14px 14px 14px;
                padding: 10px 12px;
            }

            .discussao-autor {
                font-size: 12px;
                font-weight: 850;
                color: #7ce0ad;
                margin-bottom: 5px;
            }

            .discussao-texto {
                color: #e7eeeb;
                font-size: 13px;
                line-height: 1.55;
                overflow-wrap: anywhere;
                white-space: pre-wrap;
            }

            .discussao-horario {
                color: #84918e;
                font-size: 10px;
                margin-top: 7px;
            }

/* AÇÕES DOS COMENTÁRIOS */

.discussao-acoes {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    margin-top: 9px;
}

.discussao-acao {
    border: 0;
    padding: 2px 0;
    background: transparent;
    color: #a6b5af;
    font: inherit;
    font-size: 11px;
    font-weight: 750;
    cursor: pointer;
}

.discussao-acao:hover {
    color: #fff;
}

.discussao-acao.curtido {
    color: #ff7185;
}

.discussao-respostas {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 12px 0 0 14px;
    padding-left: 12px;
    border-left: 2px solid rgba(55,190,130,.22);
}

.discussao-resposta-item .discussao-avatar {
    width: 29px;
    height: 29px;
    font-size: 11px;
}

.discussao-resposta-item .discussao-balao {
    padding: 9px 10px;
}

.discussao-resposta-item .discussao-texto {
    font-size: 12px;
}

.discussao-responder-info {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    margin-bottom: 9px;
    padding: 8px 11px;
    border: 1px solid rgba(55,190,130,.25);
    border-radius: 9px;
    background: rgba(35,145,95,.10);
    color: #8de3b8;
    font-size: 11px;
}

.discussao-cancelar-resposta {
    border: 0;
    background: transparent;
    color: #fff;
    font-size: 17px;
    cursor: pointer;
    padding: 0 3px;
}

.discussao-resposta-info[hidden] {
    display: none !important;
}

            .discussao-vazio {
                text-align: center;
                padding: 35px 15px;
                color: #a3b0ac;
                font-size: 13px;
                line-height: 1.6;
            }

            .discussao-rodape {
                padding: 13px 16px;
                background: #121c1e;
                border-top: 1px solid rgba(255,255,255,.09);
                flex-shrink: 0;
            }

            .discussao-formulario {
                display: flex;
                align-items: flex-end;
                gap: 9px;
            }

            .discussao-input {
                flex: 1;
                min-width: 0;
                resize: none;
                max-height: 110px;
                min-height: 43px;
                border: 1px solid rgba(255,255,255,.12);
                border-radius: 13px;
                background: #202c2d;
                color: #fff;
                padding: 12px;
                outline: none;
                font: inherit;
                font-size: 13px;
            }

            .discussao-input:focus {
                border-color: #37bd83;
            }

            .discussao-enviar {
                height: 43px;
                padding: 0 17px;
                border: 0;
                border-radius: 12px;
                background: #21865c;
                color: #fff;
                font-size: 12px;
                font-weight: 850;
                cursor: pointer;
            }

            .discussao-enviar:disabled {
                opacity: .5;
                cursor: not-allowed;
            }

            .discussao-aviso {
                color: #94a29e;
                font-size: 10px;
                margin-top: 8px;
            }

            @media(max-width:600px) {
                .discussao-overlay {
                    padding: 0;
                    align-items: stretch;
                }

                .discussao-modal {
                    width: 100%;
                    height: 100%;
                    max-height: 100%;
                    border-radius: 0;
                    border: 0;
                }

                .discussao-cabecalho {
                    padding: 15px;
                }

                .discussao-fixado {
                    padding: 14px 15px;
                }

                .discussao-area-comentarios {
                    padding: 15px;
                }

                .discussao-rodape {
                    padding: 12px;
                    padding-bottom: max(12px,env(safe-area-inset-bottom));
                }
            }
        `;

        document.head.appendChild(style);

        modalDiscussao = document.createElement("div");

        modalDiscussao.className = "discussao-overlay";
        modalDiscussao.hidden = true;

        modalDiscussao.innerHTML = `
            <section class="discussao-modal"
                role="dialog"
                aria-modal="true"
                aria-label="Discussão da enquete">

                <header class="discussao-cabecalho">
                    <div>
                        <h3 class="discussao-titulo">
                            Discussão da enquete
                        </h3>

                        <div class="discussao-subtitulo">
                            Compartilhe sua opinião com a comunidade
                        </div>
                    </div>

                    <button type="button"
                        class="discussao-fechar"
                        aria-label="Fechar discussão">
                        ×
                    </button>
                </header>

                <div class="discussao-fixado">
                    <div class="discussao-pergunta"></div>

                    <div class="discussao-resposta">
                        <div class="discussao-resposta-titulo">
                            RESPOSTA CORRETA
                        </div>

                        <div class="discussao-resposta-texto"></div>

                        <div class="discussao-explicacao"></div>

                        <div class="discussao-referencia"></div>
                    </div>
                </div>

                <div class="discussao-area-comentarios">
                    <div class="discussao-lista"></div>
                </div>

                <footer class="discussao-rodape">

    <div class="discussao-resposta-info" hidden>
        <span class="discussao-resposta-destino"></span>

        <button
            type="button"
            class="discussao-cancelar-resposta"
            aria-label="Cancelar resposta">
            ×
        </button>
    </div>

    <form class="discussao-formulario">

                        <textarea
                            class="discussao-input"
                            placeholder="Escreva seu comentário..."
                            maxlength="1000"
                            rows="1"
                            required></textarea>

                        <button type="submit" class="discussao-enviar">
                            Enviar
                        </button>

                    </form>

                    <div class="discussao-aviso">
                        Seja respeitoso e compartilhe sua opinião com carinho.
                    </div>
                </footer>

            </section>
        `;

        document.body.appendChild(modalDiscussao);

        // CANCELAR RESPOSTA
modalDiscussao
    .querySelector(".discussao-cancelar-resposta")
    .addEventListener("click", cancelarResposta);

// AÇÕES DOS COMENTÁRIOS
modalDiscussao
    .querySelector(".discussao-lista")
    .addEventListener("click", tratarAcaoComentario);

        modalDiscussao.querySelector(".discussao-fechar")
            .addEventListener("click", fecharDiscussao);

        modalDiscussao.addEventListener("click", evento => {

            if (evento.target === modalDiscussao) {
                fecharDiscussao();
            }
        });

        modalDiscussao.querySelector(".discussao-formulario")
            .addEventListener("submit", publicarComentario);

        document.addEventListener("keydown", evento => {

            if (
                evento.key === "Escape" &&
                modalDiscussao &&
                !modalDiscussao.hidden
            ) {
                fecharDiscussao();
            }
        });
    }

    // =====================================================
    // ABRIR DISCUSSÃO
    // =====================================================

    async function abrirDiscussao(enqueteSelecionada = enqueteAtual) {

    if (!enqueteSelecionada || !enqueteSelecionada.id) {
        enqueteSelecionada = enqueteAtual;
    }

    if (!enqueteSelecionada || !enqueteSelecionada.id) return;

    enqueteDiscussaoAtual = enqueteSelecionada;

    criarModalDiscussao();

    const respostaCorreta = Number(enqueteDiscussaoAtual.respostaCorreta);
    const opcaoCorreta = enqueteDiscussaoAtual.opcoes[respostaCorreta];

    modalDiscussao.querySelector(".discussao-pergunta")
        .textContent = enqueteDiscussaoAtual.pergunta;

    modalDiscussao.querySelector(".discussao-resposta-texto")
        .textContent = opcaoCorreta?.texto || "Resposta não disponível.";

    modalDiscussao.querySelector(".discussao-explicacao")
        .textContent = enqueteDiscussaoAtual.explicacao || "";

    modalDiscussao.querySelector(".discussao-referencia")
        .textContent = enqueteDiscussaoAtual.referencia || "";

    modalDiscussao.hidden = false;

    document.body.style.overflow = "hidden";

    await carregarComentarios();

    if (intervaloComentarios) {
        clearInterval(intervaloComentarios);
    }

    intervaloComentarios = setInterval(() => {

        if (!modalDiscussao || modalDiscussao.hidden) return;

        carregarComentarios();

    }, 12000);

    modalDiscussao.querySelector(".discussao-input").focus();
}

    // =====================================================
    // FECHAR DISCUSSÃO
    // =====================================================

    function fecharDiscussao() {

        if (!modalDiscussao) return;

        modalDiscussao.hidden = true;

        document.body.style.overflow = "";

        if (intervaloComentarios) {
            clearInterval(intervaloComentarios);
            intervaloComentarios = null;
        }
    cancelarResposta();
enqueteDiscussaoAtual = null;}

    // =====================================================
    // CARREGAR COMENTÁRIOS
    // =====================================================

    async function carregarComentarios() {

    if (
        !enqueteDiscussaoAtual ||
        !modalDiscussao ||
        modalDiscussao.hidden ||
        carregandoComentarios
    ) {
        return;
    }

    carregandoComentarios = true;

    const lista = modalDiscussao.querySelector(".discussao-lista");
    const area = modalDiscussao.querySelector(".discussao-area-comentarios");

    try {

        const token = obterToken();

        const resposta = await fetch(
            `${API}/${enqueteDiscussaoAtual.id}/comentarios`,
            {
                method: "GET",
                headers: token
                    ? { Authorization: `Bearer ${token}` }
                    : {},
                cache: "no-store"
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(
                dados.mensagem || "Não foi possível carregar os comentários."
            );
        }

        const estavaNoTopo = area.scrollTop < 60;

        lista.replaceChildren();

        const comentarios = dados.comentarios || [];

        // Atualiza o contador no cabeçalho.
        const totalComentarios = contarComentarios(comentarios);

        modalDiscussao.querySelector(".discussao-subtitulo")
            .textContent =
                `${totalComentarios} ${totalComentarios === 1 ? "comentário" : "comentários"} • Compartilhe sua opinião`;

        if (comentarios.length === 0) {

            const vazio = document.createElement("div");

            vazio.className = "discussao-vazio";

            vazio.textContent =
                "Ainda não há comentários nesta discussão. Seja o primeiro a compartilhar sua opinião!";

            lista.appendChild(vazio);

            return;
        }

        // Renderiza comentários e respostas recursivamente.
        function renderizarComentario(comentario, nivel = 0) {

    const item = document.createElement("article");

    item.className = "discussao-comentario";

    if (nivel > 0) {
        item.classList.add("discussao-resposta-item");
    }

    const avatar = document.createElement("div");

    avatar.className = "discussao-avatar";

    avatar.textContent =
        String(comentario.nome || "M")
            .trim()
            .charAt(0)
            .toUpperCase();

    // CONTEÚDO VERTICAL DO COMENTÁRIO
    const conteudo = document.createElement("div");

    conteudo.className = "discussao-conteudo";

    const balao = document.createElement("div");

    balao.className = "discussao-balao";

    const autor = document.createElement("div");

    autor.className = "discussao-autor";
    autor.textContent = comentario.nome || "Membro";

    const texto = document.createElement("div");

    texto.className = "discussao-texto";
    texto.textContent = comentario.texto || "";

    const horario = document.createElement("div");

    horario.className = "discussao-horario";

    horario.textContent = comentario.criadoEm
        ? new Date(comentario.criadoEm).toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
        })
        : "";

    const acoes = document.createElement("div");

    acoes.className = "discussao-acoes";

    // CURTIR
    const botaoCurtir = document.createElement("button");

    botaoCurtir.type = "button";
    botaoCurtir.className = "discussao-acao";
    botaoCurtir.dataset.acao = "curtir";
    botaoCurtir.dataset.id = comentario.id;

    if (comentario.curtidoPorMim) {
        botaoCurtir.classList.add("curtido");
    }

    const totalCurtidas = Number(comentario.curtidas || 0);

    botaoCurtir.textContent =
        `${comentario.curtidoPorMim ? "♥" : "♡"} Curtir ${totalCurtidas}`;

    // RESPONDER
    const botaoResponder = document.createElement("button");

    botaoResponder.type = "button";
    botaoResponder.className = "discussao-acao";
    botaoResponder.dataset.acao = "responder";
    botaoResponder.dataset.id = comentario.id;
    botaoResponder.textContent = "Responder";

    acoes.append(botaoCurtir, botaoResponder);

    balao.append(
        autor,
        texto,
        horario,
        acoes
    );

    conteudo.appendChild(balao);

    // RESPOSTAS RECOLHIDAS INICIALMENTE
    const respostas = comentario.respostas || [];

    if (respostas.length > 0) {

        const expandido = comentariosExpandidos.has(
            String(comentario.id)
        );

        const botaoVerRespostas = document.createElement("button");

        botaoVerRespostas.type = "button";
        botaoVerRespostas.className = "discussao-ver-respostas";
        botaoVerRespostas.dataset.acao = "alternar-respostas";
        botaoVerRespostas.dataset.id = comentario.id;

        botaoVerRespostas.textContent = expandido
            ? `Ocultar respostas (${respostas.length})`
            : `Ver respostas (${respostas.length})`;

        conteudo.appendChild(botaoVerRespostas);

        const grupoRespostas = document.createElement("div");

        grupoRespostas.className = "discussao-respostas";
        grupoRespostas.hidden = !expandido;

        respostas.forEach(resposta => {

            grupoRespostas.appendChild(
                renderizarComentario(resposta, nivel + 1)
            );
        });

        conteudo.appendChild(grupoRespostas);
    }

    // AVATAR À ESQUERDA E TODO O CONTEÚDO ABAIXO DELE
    item.append(avatar, conteudo);

    return item;
}

        comentarios.forEach(comentario => {

            lista.appendChild(
                renderizarComentario(comentario)
            );
        });

        if (estavaNoTopo) {
            area.scrollTop = 0;
        }

    } catch (erro) {

        console.error("Erro ao carregar comentários:", erro);

        if (!lista.children.length) {

            const aviso = document.createElement("div");

            aviso.className = "discussao-vazio";
            aviso.textContent = erro.message;

            lista.appendChild(aviso);
        }

    } finally {

        carregandoComentarios = false;
    }
}

// Conta comentários e todas as respostas.
function contarComentarios(comentarios) {

    return (comentarios || []).reduce((total, comentario) => {

        return total +
            1 +
            contarComentarios(comentario.respostas || []);

    }, 0);
}

// Seleciona um comentário para responder.
function selecionarResposta(comentario) {

    comentarioRespondendo = {
        id: comentario.id,
        nome: comentario.nome || "Membro"
    };

    const info = modalDiscussao.querySelector(".discussao-resposta-info");
    const destino = modalDiscussao.querySelector(".discussao-resposta-destino");
    const campo = modalDiscussao.querySelector(".discussao-input");

    destino.textContent = `Respondendo a ${comentarioRespondendo.nome}`;

    info.hidden = false;

    campo.placeholder = `Responder a ${comentarioRespondendo.nome}...`;
    campo.focus();
}

// Cancela o modo de resposta.
function cancelarResposta() {

    comentarioRespondendo = null;

    if (!modalDiscussao) return;

    const info = modalDiscussao.querySelector(".discussao-resposta-info");
    const campo = modalDiscussao.querySelector(".discussao-input");

    info.hidden = true;

    campo.placeholder = "Escreva seu comentário...";
}

// Localiza um comentário dentro da árvore.
function localizarComentario(comentarios, id) {

    for (const comentario of comentarios || []) {

        if (String(comentario.id) === String(id)) {
            return comentario;
        }

        const encontrado = localizarComentario(
            comentario.respostas || [],
            id
        );

        if (encontrado) return encontrado;
    }

    return null;
}

// Trata os cliques em curtir e responder.
async function tratarAcaoComentario(evento) {

    const botao = evento.target.closest("[data-acao]");

    if (!botao || !enqueteDiscussaoAtual) return;

    const acao = botao.dataset.acao;
    const comentarioId = botao.dataset.id;

    // ABRIR OU RECOLHER RESPOSTAS
if (acao === "alternar-respostas") {

    const id = String(comentarioId);

    if (comentariosExpandidos.has(id)) {
        comentariosExpandidos.delete(id);
    } else {
        comentariosExpandidos.add(id);
    }

    await carregarComentarios();

    return;
}

    if (!comentarioId) return;

    if (acao === "responder") {

        const token = obterToken();

        if (!token) {
            alert("Entre na sua conta para responder.");
            return;
        }

        // Busca os comentários mais recentes para obter o nome.
        try {

            const resposta = await fetch(
                `${API}/${enqueteDiscussaoAtual.id}/comentarios`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    },
                    cache: "no-store"
                }
            );

            const dados = await resposta.json();

            const comentario = localizarComentario(
                dados.comentarios || [],
                comentarioId
            );

            if (comentario) {
                selecionarResposta(comentario);
            }

        } catch (erro) {

            console.error("Erro ao selecionar resposta:", erro);
        }

        return;
    }

    if (acao === "curtir") {

        const token = obterToken();

        if (!token) {
            alert("Entre na sua conta para curtir comentários.");
            return;
        }

        if (botao.disabled) return;

        botao.disabled = true;

        try {

            const resposta = await fetch(
                `${API}/${enqueteDiscussaoAtual.id}/comentarios/${comentarioId}/curtir`,
                {
                    method: "POST",
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            const dados = await resposta.json();

            if (!resposta.ok || !dados.sucesso) {
                throw new Error(
                    dados.mensagem || "Não foi possível registrar sua curtida."
                );
            }

            // Atualiza a lista com a situação atualizada.
            await carregarComentarios();

        } catch (erro) {

            console.error("Erro ao curtir comentário:", erro);

            alert(erro.message);

        } finally {

            botao.disabled = false;
        }
    }
}

    // =====================================================
    // PUBLICAR COMENTÁRIO
    // =====================================================

    async function publicarComentario(evento) {

    evento.preventDefault();

    if (publicandoComentario || !enqueteDiscussaoAtual) return;

    const token = obterToken();

    if (!token) {
        alert("Entre na sua conta para comentar.");
        return;
    }

    const campo = modalDiscussao.querySelector(".discussao-input");
    const botao = modalDiscussao.querySelector(".discussao-enviar");

    const texto = campo.value.trim();

    if (!texto) return;

    if (texto.length > 1000) {
        alert("Seu comentário deve ter até 1000 caracteres.");
        return;
    }

    publicandoComentario = true;

    botao.disabled = true;
    botao.textContent = "Enviando...";

    try {

        const resposta = await fetch(
            `${API}/${enqueteDiscussaoAtual.id}/comentarios`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${token}`
                },
                body: JSON.stringify({
                    texto,
                    respostaA: comentarioRespondendo?.id || null
                })
            }
        );

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(
                dados.mensagem || "Não foi possível publicar."
            );
        }

        campo.value = "";

        // Sai do modo de resposta após publicar.
        cancelarResposta();

        await carregarComentarios();

        // Leva a discussão até a mensagem mais recente.
        const area = modalDiscussao.querySelector(
            ".discussao-area-comentarios"
        );

        area.scrollTop = area.scrollHeight;

    } catch (erro) {

        console.error("Erro ao publicar comentário:", erro);

        alert(erro.message);

    } finally {

        publicandoComentario = false;

        botao.disabled = false;
        botao.textContent = "Enviar";
    }
}


// =====================================================
// ABRIR DISCUSSÃO DE UMA ENQUETE DO HISTÓRICO
// =====================================================

async function abrirDiscussaoHistorica(enquete) {

    if (!enquete || !enquete.id) {
        console.error("ID da enquete histórica não encontrado.");
        return;
    }

    await abrirDiscussao(enquete);
}

    // =====================================================
    // CARREGAR HISTÓRICO DE ENQUETES
    // =====================================================

    async function carregarHistorico() {

        try {

            const resposta = await fetch(`${API}/historico`, {
                method: "GET",
                cache: "no-store"
            });

            const dados = await resposta.json();

            if (!resposta.ok || !dados.sucesso) {
                throw new Error("Não foi possível carregar o histórico.");
            }

            let historico = document.getElementById("enqueteHistorico");

            if (!historico) {

                historico = document.createElement("section");

                historico.id = "enqueteHistorico";
                historico.className = "enquete-historico";

                container.insertAdjacentElement("afterend", historico);
            }

            historico.replaceChildren();

            const titulo = document.createElement("h3");

            titulo.className = "enquete-historico-titulo";
            titulo.textContent = "Enquetes anteriores";

            historico.appendChild(titulo);

            const lista = document.createElement("div");

            lista.className = "enquete-historico-lista";

            historico.appendChild(lista);

            if (!dados.enquetes || dados.enquetes.length === 0) {

                const vazio = document.createElement("p");

                vazio.textContent = "Ainda não existem enquetes anteriores.";

                lista.appendChild(vazio);

                return;
            }

            dados.enquetes.forEach(enquete => {

                const card = document.createElement("article");
                card.className = "enquete-historico-card";

                const data = document.createElement("span");

                data.className = "enquete-historico-data";
                data.textContent = `ENQUETE • ${formatarData(enquete.data)}`;

                const pergunta = document.createElement("h4");

                pergunta.className = "enquete-historico-pergunta";
                pergunta.textContent = enquete.pergunta;

                card.appendChild(data);
                card.appendChild(pergunta);

                const total = Number(enquete.totalVotos || 0);

                const alternativas = document.createElement("div");

                alternativas.className = "enquete-historico-alternativas";

                (enquete.opcoes || []).forEach((opcao, indice) => {

                    const votos = Number(opcao.votos || 0);

                    const percentual = Number.isFinite(Number(opcao.percentual))
                        ? Number(opcao.percentual)
                        : total > 0
                            ? (votos / total) * 100
                            : 0;

                    const linha = document.createElement("div");

                    linha.className = "enquete-historico-alternativa";

                    if (
                        enquete.respostaCorreta !== undefined &&
                        enquete.respostaCorreta !== null &&
                        indice === Number(enquete.respostaCorreta)
                    ) {
                        linha.classList.add("historico-correta");
                    }

                    const texto = document.createElement("span");

                    texto.textContent = opcao.texto || opcao;

                    const resultado = document.createElement("strong");

                    resultado.textContent = `${Math.round(percentual)}%`;

                    linha.appendChild(texto);
                    linha.appendChild(resultado);

                    alternativas.appendChild(linha);
                });

                card.appendChild(alternativas);

                const participantes = document.createElement("div");

                participantes.className = "enquete-historico-participantes";

                participantes.textContent =
                    `${total} ${total === 1 ? "participante" : "participantes"}`;

                card.appendChild(participantes);

                if (enquete.explicacao) {

                    const explicacao = document.createElement("p");

                    explicacao.className = "enquete-historico-explicacao";
                    explicacao.textContent = enquete.explicacao;

                    card.appendChild(explicacao);
                }

                if (enquete.referencia) {

                    const referencia = document.createElement("span");

                    referencia.className = "enquete-historico-referencia";
                    referencia.textContent = enquete.referencia;

                    card.appendChild(referencia);
                }

               // BOTÃO ABRIR DISCUSSÃO
const botaoDiscussaoHistorica = document.createElement("button");

botaoDiscussaoHistorica.type = "button";
botaoDiscussaoHistorica.className = "enquete-botao-discussao";
botaoDiscussaoHistorica.textContent = "Abrir discussão";

botaoDiscussaoHistorica.addEventListener("click", () => {
    abrirDiscussaoHistorica(enquete);
});

card.appendChild(botaoDiscussaoHistorica);

lista.appendChild(card);
            });

        } catch (erro) {

            console.error("Erro ao carregar histórico:", erro);
        }
    }
// =====================================================
// EVENTOS E INICIALIZAÇÃO
// =====================================================

botaoVotar.addEventListener("click", votar);

if (botaoResposta) {
    botaoResposta.addEventListener("click", alternarResposta);
}

carregarEnquete();
carregarHistorico();

});