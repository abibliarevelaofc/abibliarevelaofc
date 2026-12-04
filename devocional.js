// =====================================================
// A BÍBLIA REVELA — DEVOCIONAL SEMANAL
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
                dados.mensagem || "Não foi possível carregar o Devocional."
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
        const checkins = dados.checkins || 0;

        const minutos = dados.leituraMinutos || 0;

        const participacoes =
            dados.participacoesMural || 0;

        const palavra =
            !!dados.palavraConcluida;

        const checkinConcluido =
            checkins >= 7;

        const leituraConcluida =
            (dados.leituraSegundos || 0) >= 10800;

        const muralConcluido =
            participacoes >= 4;

        const jornadaConcluida =
            !!dados.concluido;


        // =============================================
        // PERCENTUAL GERAL
        // =============================================

        elemento("devocionalPercentual").textContent =
            `${dados.percentual || 0}%`;

        atualizarBarra(
            "devocionalBarraGeral",
            dados.percentual || 0
        );

        elemento("devocionalEtapasConcluidas").textContent =
            `${dados.etapasConcluidas || 0} de 4 etapas concluídas`;

        elemento("devocionalStatus").textContent =
            jornadaConcluida
                ? "Jornada concluída!"
                : "Jornada em andamento";


        // =============================================
        // INDICADORES SUPERIORES
        // =============================================

        elemento("devocionalCheckin").textContent =
            `${checkins}/7`;

        elemento("devocionalLeitura").textContent =
            `${minutos}/180`;

        elemento("devocionalMural").textContent =
            `${participacoes}/4`;

        elemento("devocionalPalavra").textContent =
            palavra ? "Concluída" : "Pendente";


        // =============================================
        // ATIVIDADE 1 — CHECK-IN
        // =============================================

        atualizarBarra(
            "devocionalBarraCheckin",
            (checkins / 7) * 100
        );

        elemento("devocionalTextoCheckin").textContent =
            `${checkins} de 7 dias concluídos`;

        atualizarStatus(
            "devocionalStatusCheckin",
            checkinConcluido
        );


        // =============================================
        // ATIVIDADE 2 — LEITURA
        // =============================================

        atualizarBarra(
            "devocionalBarraLeitura",
            ((dados.leituraSegundos || 0) / 10800) * 100
        );

        elemento("devocionalTextoLeitura").textContent =
            `${minutos} de 180 minutos`;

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

        elemento("devocionalTextoMural").textContent =
            `${participacoes} de 4 participações`;

        atualizarStatus(
            "devocionalStatusMural",
            muralConcluido
        );


        // =============================================
        // ATIVIDADE 4 — PALAVRA SEMANAL
        // =============================================

        elemento("devocionalTextoPalavra").textContent =
            palavra
                ? "Leitura e reflexão concluídas!"
                : "Leitura e reflexão pendentes";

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
            botao.disabled = palavra;

            botao.innerHTML = palavra
                ? `
                    <i data-lucide="check-circle-2"></i>
                    Reflexão concluída
                `
                : `
                    <i data-lucide="check-circle-2"></i>
                    Concluir leitura e reflexão
                `;
        }


        // =============================================
        // CONCLUSÃO DA JORNADA
        // =============================================

        elemento("devocionalConclusaoStatus").textContent =
            jornadaConcluida
                ? "Jornada semanal concluída!"
                : "Jornada em andamento";

        const conclusao =
            elemento("devocionalConclusao");

        if (conclusao) {
            conclusao.classList.toggle(
                "concluido",
                jornadaConcluida
            );
        }


        // Atualiza os ícones Lucide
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

            elemento("devocionalStatus").textContent =
                erro.message;
        }
    }


    // =================================================
    // CONCLUIR PALAVRA SEMANAL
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

        const botao =
            elemento("devocionalConcluirPalavra");

        if (botao) {
            botao.addEventListener(
                "click",
                concluirPalavra
            );
        }

        carregarDevocional();

        // Atualiza quando o usuário abrir a aba
        document.addEventListener(
            "click",
            (evento) => {
                const aba = evento.target.closest(
                    '[data-tab="devocional"], [data-home-tab="devocional"]'
                );

                if (aba) {
                    carregarDevocional();
                }
            }
        );

        // Atualiza quando a página volta a ficar visível
        document.addEventListener(
            "visibilitychange",
            () => {
                if (!document.hidden) {
                    carregarDevocional();
                }
            }
        );
    }


    if (document.readyState === "loading") {
        document.addEventListener(
            "DOMContentLoaded",
            iniciarDevocional
        );
    } else {
        iniciarDevocional();
    }

})();