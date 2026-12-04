/* =====================================================
   A BÍBLIA REVELA — SISTEMA DE ENQUETES
   Resultados dentro das próprias alternativas
   Caixa de resposta bíblica independente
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
    let opcaoSelecionada = null;
    let enviandoVoto = false;

    // Mantém a caixa de resposta independente do painel antigo.
    if (elementoResultados) {
        elementoResultados.hidden = true;

        if (botaoResposta && elementoResposta) {
            botaoVotar.insertAdjacentElement("afterend", botaoResposta);
            botaoResposta.insertAdjacentElement("afterend", elementoResposta);
        }
    }

    // Estilos dos resultados dentro das alternativas.
    if (!document.getElementById("enquete-resultados-inline-style")) {
        const style = document.createElement("style");
        style.id = "enquete-resultados-inline-style";
        style.textContent = `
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

            .enquete-botao-resposta {
                width: 100%;
                margin-top: 10px;
            }

            .enquete-resposta-correta {
                margin-top: 12px;
            }

            .enquete-botao-resposta[hidden],
            .enquete-resposta-correta[hidden] {
                display: none !important;
            }
        `;

        document.head.appendChild(style);
    }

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

        } else {
            alternativa.textContent = opcao.texto;

            alternativa.addEventListener("click", () => {
                if (enqueteAtual.jaVotei || enviandoVoto) return;

                opcaoSelecionada = indice;
                atualizarSelecao();
            });
        }

        if (mostrarResultado) {
            alternativa.appendChild(conteudo);
        }

        return alternativa;
    }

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

    function renderizarEnquete() {
        if (!enqueteAtual) return;

        elementoData.textContent =
            `ENQUETE DO DIA • ${formatarData(enqueteAtual.data)}`;

        elementoPergunta.textContent = enqueteAtual.pergunta;

        elementoAlternativas.replaceChildren();

        // Não exibe painel separado de resultados.
        if (elementoResultados) {
            elementoResultados.hidden = true;
        }

        if (elementoResposta) {
            elementoResposta.hidden = true;
        }

        if (botaoResposta) {
            botaoResposta.hidden = true;
            botaoResposta.textContent = "Ver resposta";
        }

        mostrarMensagem("");

        const jaVotei = Boolean(enqueteAtual.jaVotei);

        enqueteAtual.opcoes.forEach((opcao, indice) => {
            elementoAlternativas.appendChild(
                montarAlternativa(opcao, indice, jaVotei)
            );
        });

        if (jaVotei) {
            botaoVotar.disabled = true;
            botaoVotar.textContent = "Você já participou";

            renderizarDadosDaResposta();

            mostrarMensagem(
                "Seu voto já foi registrado! Confira o resultado nas alternativas.",
                "sucesso"
            );

        } else {
            botaoVotar.disabled = opcaoSelecionada === null;
            botaoVotar.textContent = "Confirmar meu voto";
        }

        atualizarParticipantes();
    }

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

    function atualizarParticipantes() {
        if (!elementoParticipantes) return;

        const total = Number(enqueteAtual?.totalVotos || 0);

        elementoParticipantes.textContent =
            total > 0
                ? `${total} ${total === 1 ? "participante" : "participantes"}`
                : "Participe!";
    }

   function renderizarDadosDaResposta() {
    if (!enqueteAtual || !botaoResposta || !elementoResposta) return;

    const respostaCorreta = enqueteAtual.respostaCorreta;

    // Define o título sem depender da existência do campo respostaCorreta.
    if (elementoRespostaTitulo) {
        if (respostaCorreta !== undefined && respostaCorreta !== null) {
            const acertou =
                Number(enqueteAtual.meuVoto) === Number(respostaCorreta);

            elementoRespostaTitulo.textContent =
                acertou ? "Você acertou!" : "Resposta correta";
        } else {
            elementoRespostaTitulo.textContent = "Resposta e explicação";
        }
    }

    if (elementoExplicacao) {
        elementoExplicacao.textContent =
            enqueteAtual.explicacao || "A explicação desta enquete ainda não foi cadastrada.";
    }

    if (elementoReferencia) {
        elementoReferencia.textContent =
            enqueteAtual.referencia || "";
    }

    // O botão aparece sempre que o usuário já votou.
    botaoResposta.hidden = false;
    botaoResposta.style.display = "block";
    botaoResposta.textContent = "Ver resposta";
    botaoResposta.setAttribute("aria-expanded", "false");

    elementoResposta.hidden = true;
}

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

    botaoVotar.addEventListener("click", votar);

    if (botaoResposta) {
        botaoResposta.addEventListener("click", alternarResposta);
    }

    carregarEnquete();
});