
// =====================================================
// A BÍBLIA REVELA — DEVOCIONAL
// JORNADA INDIVIDUAL DE 7 DIAS
// =====================================================

(() => {
    "use strict";

    const API = "/api/devocional";

    const elemento = (id) =>
        document.getElementById(id);


    // =================================================
    // TOKEN DO USUÁRIO
    // =================================================

    function obterToken() {
        return (
            localStorage.getItem("token") ||
            localStorage.getItem("authToken") ||
            localStorage.getItem("jwtToken") ||
            ""
        );
    }


    // =================================================
    // REQUISIÇÕES
    // =================================================

    async function requisicao(url, opcoes = {}) {
        const token = obterToken();

        if (!token) {
            throw new Error(
                "Faça login para acompanhar seu Devocional."
            );
        }

        const resposta = await fetch(url, {
            ...opcoes,

            headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${token}`,
                ...(opcoes.headers || {})
            }
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(
                dados.mensagem ||
                "Não foi possível carregar o Devocional."
            );
        }

        return dados;
    }


    // =================================================
    // BARRAS DE PROGRESSO
    // =================================================

    function atualizarBarra(id, percentual) {
        const barra = elemento(id);

        if (!barra) return;

        const valor = Math.max(
            0,
            Math.min(100, percentual)
        );

        barra.style.width = `${valor}%`;
    }


    // =================================================
    // STATUS DAS ATIVIDADES
    // =================================================

    function atualizarStatus(id, concluido) {
        const status = elemento(id);

        if (!status) return;

        status.classList.toggle(
            "concluido",
            concluido
        );

        status.classList.toggle(
            "em-andamento",
            !concluido
        );

        status.innerHTML = concluido
            ? `
                <i data-lucide="check-circle-2"></i>
                <span>Concluído</span>
            `
            : `
                <i data-lucide="clock"></i>
                <span>Em andamento</span>
            `;
    }


    // =================================================
    // ATUALIZAR TELA
    // =================================================

    function atualizarTela(dados) {

        const jornadaIniciada =
            dados.iniciada === true;

        const checkins = dados.checkins || 0;

        const leituraSegundos = Math.max(
    0,
    Number(dados.leituraSegundos) || 0
);

const minutos = leituraSegundos > 0
    ? Math.floor(leituraSegundos / 60)
    : Math.floor(Number(dados.leituraMinutos) || 0);

        const participacoes =
            dados.participacoesMural || 0;

        const palavra =
            !!dados.palavraConcluida;

        const checkinConcluido =
            checkins >= 7;

        const leituraConcluida =
    leituraSegundos >= 10800;

        const muralConcluido =
            participacoes >= 4;

        const jornadaConcluida =
            !!dados.concluido;


        // =============================================
        // INÍCIO DA JORNADA
        // =============================================

        const inicioJornada =
            elemento("devocionalInicio");

        const botaoIniciar =
            elemento("devocionalBotaoIniciar");

        const mensagemInicio =
            elemento("devocionalInicioMensagem");

        if (inicioJornada) {
            inicioJornada.style.display =
                jornadaIniciada ? "none" : "";
        }

        if (botaoIniciar) {
            botaoIniciar.disabled = false;
        }

        if (mensagemInicio && jornadaIniciada) {
            mensagemInicio.textContent =
                `Você está no dia ${dados.diaAtual || 1} da sua jornada de 7 dias.`;
        }


        // =============================================
        // MISSÃO — DEVOCIONAL
        // =============================================

        const missaoDevocionalPercentual = Math.max(
            0,
            Math.min(100, Number(dados.percentual) || 0)
        );

        const missaoDevocionalBarra =
            elemento("devotionalMissionProgress");

        const missaoDevocionalTexto =
            elemento("devotionalMissionProgressText");

        const missaoDevocionalBotao =
            elemento("devotionalMissionGoButton");

        const missaoDevocionalCard =
            elemento("devotionalMissionCard");

        if (missaoDevocionalBarra) {
            missaoDevocionalBarra.style.width =
                `${missaoDevocionalPercentual}%`;
        }

        if (missaoDevocionalTexto) {
            missaoDevocionalTexto.textContent =
                jornadaConcluida
                    ? "Jornada de 7 dias concluída!"
                    : jornadaIniciada
                        ? `${dados.etapasConcluidas || 0} de 4 etapas concluídas`
                        : "Inicie sua jornada devocional";
        }

        if (missaoDevocionalBotao) {
            missaoDevocionalBotao.innerHTML =
                jornadaConcluida
                    ? `<i data-lucide="check-circle-2"></i><span>DEVOCIONAL CONCLUÍDO</span>`
                    : `<i data-lucide="heart"></i><span>FAZER DEVOCIONAL</span>`;
        }

        if (missaoDevocionalCard) {
            missaoDevocionalCard.classList.toggle(
                "concluida",
                jornadaConcluida
            );
        }


        // =============================================
        // PERCENTUAL GERAL
        // =============================================

        const percentual = dados.percentual || 0;

        const percentualElemento =
            elemento("devocionalPercentual");

        if (percentualElemento) {
            percentualElemento.textContent =
                `${percentual}%`;
        }

        atualizarBarra(
            "devocionalBarraGeral",
            percentual
        );

        const etapasElemento =
            elemento("devocionalEtapasConcluidas");

        if (etapasElemento) {
            etapasElemento.textContent =
                `${dados.etapasConcluidas || 0} de 4 etapas concluídas`;
        }

        const statusGeral =
            elemento("devocionalStatus");

        if (statusGeral) {
            statusGeral.textContent =
                !jornadaIniciada
                    ? "Aguardando início da jornada"
                    : jornadaConcluida
                        ? "Jornada concluída!"
                        : "Jornada em andamento";
        }


        // =============================================
        // INDICADORES SUPERIORES
        // =============================================

        const checkinElemento =
            elemento("devocionalCheckin");

        if (checkinElemento) {
            checkinElemento.textContent =
                `${checkins}/7`;
        }

        const leituraElemento =
            elemento("devocionalLeitura");

        if (leituraElemento) {
            leituraElemento.textContent =
                `${minutos}/180`;
        }

        const muralElemento =
            elemento("devocionalMural");

        if (muralElemento) {
            muralElemento.textContent =
                `${participacoes}/4`;
        }

        const palavraElemento =
            elemento("devocionalPalavra");

        if (palavraElemento) {
            palavraElemento.textContent =
                palavra ? "Concluída" : "Pendente";
        }


        // =============================================
        // ATIVIDADE 1 — CHECK-IN
        // =============================================

        atualizarBarra(
            "devocionalBarraCheckin",
            (checkins / 7) * 100
        );

        const textoCheckin =
            elemento("devocionalTextoCheckin");

        if (textoCheckin) {
            textoCheckin.textContent =
                `${checkins} de 7 dias concluídos`;
        }

        atualizarStatus(
            "devocionalStatusCheckin",
            checkinConcluido
        );


        // =============================================
        // ATIVIDADE 2 — LEITURA
        // =============================================

        atualizarBarra(
            "devocionalBarraLeitura",
            (leituraSegundos / 10800) * 100
        );

        const textoLeitura =
            elemento("devocionalTextoLeitura");

        if (textoLeitura) {
            textoLeitura.textContent =
                `${minutos} de 180 minutos`;
        }

        atualizarStatus(
            "devocionalStatusLeitura",
            leituraConcluida
        );


        // =============================================
        // ATIVIDADE 3 — MURAL
        // =============================================

        atualizarBarra(
            "devocionalBarraMural",
            (participacoes / 4) * 100
        );

        const textoMural =
            elemento("devocionalTextoMural");

        if (textoMural) {
            textoMural.textContent =
                `${participacoes} de 4 participações`;
        }

        atualizarStatus(
            "devocionalStatusMural",
            muralConcluido
        );


        // =============================================
        // ATIVIDADE 4 — PALAVRA
        // =============================================

        const textoPalavra =
            elemento("devocionalTextoPalavra");

        if (textoPalavra) {
            textoPalavra.textContent =
                palavra
                    ? "Leitura e reflexão concluídas!"
                    : "Leitura e reflexão pendentes";
        }

        atualizarStatus(
            "devocionalStatusPalavra",
            palavra
        );


        // =============================================
        // BOTÃO DE CONCLUSÃO
        // =============================================

        const botao =
            elemento("devocionalConcluirPalavra");

        if (botao) {

            botao.disabled =
                !jornadaIniciada || palavra;

            botao.innerHTML = palavra
                ? `
                    <i data-lucide="check-circle-2"></i>
                    Reflexão concluída
                `
                : !jornadaIniciada
                    ? `
                        <i data-lucide="lock"></i>
                        Inicie sua jornada primeiro
                    `
                    : `
                        <i data-lucide="check-circle-2"></i>
                        Concluir leitura e reflexão
                    `;
        }


        // =============================================
        // CONCLUSÃO DA JORNADA
        // =============================================

        const conclusaoStatus =
            elemento("devocionalConclusaoStatus");

        if (conclusaoStatus) {
            conclusaoStatus.textContent =
                jornadaConcluida
                    ? "Jornada de 7 dias concluída!"
                    : !jornadaIniciada
                        ? "Inicie sua jornada para participar"
                        : "Jornada em andamento";
        }

        const conclusao =
            elemento("devocionalConclusao");

        if (conclusao) {
            conclusao.classList.toggle(
                "concluido",
                jornadaConcluida
            );
        }


        // =============================================
        // ATUALIZAR ÍCONES LUCIDE
        // =============================================

        if (window.lucide) {
            window.lucide.createIcons();
        }
    }


    // =================================================
    // CARREGAR PROGRESSO DO SERVIDOR
    // =================================================

    async function carregarDevocional() {

        const painel =
            elemento("homeTabDevocional");

        if (!painel) return;

        try {

            const resposta = await requisicao(
                `${API}/progresso`
            );

            atualizarTela(resposta.progresso);

        } catch (erro) {

            console.error(
                "ERRO NO DEVOCIONAL:",
                erro
            );

            const status =
                elemento("devocionalStatus");

            if (status) {
                status.textContent = erro.message;
            }
        }
    }


    // =================================================
    // INICIAR JORNADA DEVOCIONAL
    // =================================================

    async function iniciarJornadaDevocional() {

        const botao =
            elemento("devocionalBotaoIniciar");

        const mensagem =
            elemento("devocionalInicioMensagem");

        if (!botao || botao.disabled) return;

        botao.disabled = true;

        botao.innerHTML = `
            <i data-lucide="loader-circle"></i>
            Iniciando sua jornada...
        `;

        if (window.lucide) {
            window.lucide.createIcons();
        }

        try {

            const resposta = await requisicao(
                `${API}/iniciar`,
                {
                    method: "POST",
                    body: JSON.stringify({})
                }
            );

            if (mensagem) {
                mensagem.textContent =
                    resposta.mensagem ||
                    "Sua jornada começou!";
            }

            await carregarDevocional();

        } catch (erro) {

            console.error(
                "ERRO AO INICIAR DEVOCIONAL:",
                erro
            );

            alert(erro.message);

            botao.disabled = false;

            botao.innerHTML = `
                <i data-lucide="play-circle"></i>
                Iniciar meu devocional
            `;

            if (window.lucide) {
                window.lucide.createIcons();
            }
        }
    }


    // =================================================
    // CONCLUIR PALAVRA
    // =================================================

    async function concluirPalavra() {

        const botao =
            elemento("devocionalConcluirPalavra");

        if (!botao || botao.disabled) return;

        botao.disabled = true;

        try {

            await requisicao(
                `${API}/concluir-palavra`,
                {
                    method: "POST",
                    body: JSON.stringify({})
                }
            );

            await carregarDevocional();

        } catch (erro) {

            console.error(
                "ERRO AO CONCLUIR REFLEXÃO:",
                erro
            );

            alert(erro.message);

            botao.disabled = false;
        }
    }


    // =================================================
    // INICIALIZAÇÃO
    // =================================================

    function iniciarDevocional() {

        const painel =
            elemento("homeTabDevocional");

        if (!painel) return;


        // =============================================
        // BOTÃO — CONCLUIR PALAVRA
        // =============================================

        const botao =
            elemento("devocionalConcluirPalavra");

        if (botao) {
            botao.addEventListener(
                "click",
                concluirPalavra
            );
        }


        // =============================================
        // BOTÃO — INICIAR JORNADA
        // =============================================

        const botaoIniciar =
            elemento("devocionalBotaoIniciar");

        if (botaoIniciar) {
            botaoIniciar.addEventListener(
                "click",
                iniciarJornadaDevocional
            );
        }


        // =============================================
        // BOTÃO DA MISSÃO — ABRIR DEVOCIONAL
        // =============================================

        const botaoMissao =
            elemento("devotionalMissionGoButton");

        if (botaoMissao) {

            botaoMissao.addEventListener("click", () => {

                const abaDevocional =
                    document.querySelector(
                        '[data-tab="devocional"], [data-home-tab="devocional"]'
                    );

                if (abaDevocional) {
                    abaDevocional.click();
                }

            });
        }


        // =============================================
        // CARREGAR PROGRESSO INICIAL
        // =============================================

        carregarDevocional();


        // =============================================
        // ATUALIZAR AO ABRIR A ABA
        // =============================================

        document.addEventListener(
            "click",
            (evento) => {

                const alvo = evento.target;

                if (!alvo || !alvo.closest) return;

                const aba = alvo.closest(
                    '[data-tab="devocional"], [data-home-tab="devocional"]'
                );

                if (aba) {
                    carregarDevocional();
                }
            }
        );


        // =============================================
        // ATUALIZAR AO VOLTAR PARA A PÁGINA
        // =============================================

        document.addEventListener(
            "visibilitychange",
            () => {

                if (!document.hidden) {
                    carregarDevocional();
                }
            }
        );
    }


    // =================================================
    // EXECUTAR
    // =================================================

    if (document.readyState === "loading") {

        document.addEventListener(
            "DOMContentLoaded",
            iniciarDevocional
        );

    } else {

        iniciarDevocional();
    }

})();
