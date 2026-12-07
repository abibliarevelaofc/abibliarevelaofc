
/* =====================================================
   MURAL DE TESTEMUNHOS E ORAÇÕES
   A BÍBLIA REVELA
===================================================== */

document.addEventListener("DOMContentLoaded", () => {

    const API_URL = "http://localhost:3000";

    /*
       ROTAS DO MURAL

       Estas rotas precisam existir no backend.
       Elas ainda não aparecem no script.js enviado.
    */

    const ROTAS = {
        listar: `${API_URL}/api/mural`,
        publicar: `${API_URL}/api/mural`,
        curtir: id => `${API_URL}/api/mural/${encodeURIComponent(id)}/curtir`,
        respostas: id => `${API_URL}/api/mural/${encodeURIComponent(id)}/respostas`
    };

    const lista = document.getElementById("muralLista");

    if (!lista) return;

    const total = document.getElementById("muralTotal");
    const vazio = document.getElementById("muralVazio");
    const erro = document.getElementById("muralErro");

    const modalCriar = document.getElementById("muralModalCriar");
    const modalDetalhe = document.getElementById("muralModalDetalhe");

    const formCriar = document.getElementById("muralFormCriar");
    const formResposta = document.getElementById("muralFormResposta");

    const textoCriar = document.getElementById("muralTexto");
    const textoResposta = document.getElementById("muralTextoResposta");

    const feedbackCriar = document.getElementById("muralCriarFeedback");
    const feedbackResposta = document.getElementById("muralRespostaFeedback");

    const botaoPublicar = document.getElementById("muralEnviar");
    const botaoResposta = document.getElementById("muralEnviarResposta");

    const filtros = document.querySelectorAll("[data-mural-filtro]");

    let mensagens = [];
    let filtroAtual = "todos";
    let mensagemSelecionada = null;

    /* =====================================================
   DESTAQUES — CARROSSEL + POSTS FIXADOS
===================================================== */

let indiceMembroDestaque = 0;
let intervaloMembros = null;



function renderizarMembrosDestaque() {

    const container = document.getElementById("muralMembroAtual");
    const indicadores = document.getElementById("muralMembroIndicadores");

    if (!container || !indicadores) return;

    // Reúne autores diferentes que possuem foto
    const membros = [];
    const vistos = new Set();

    mensagens.forEach(mensagem => {

        const nome = obterNome(mensagem);
        const foto = obterFoto(mensagem);
        const identificador = String(
            mensagem.usuario?._id ||
            mensagem.autor?._id ||
            nome
        );

        if (!foto || vistos.has(identificador)) return;

        vistos.add(identificador);
        membros.push({ nome, foto });
    });


    // =====================================================
    // MEMBROS FICTÍCIOS — TESTE VISUAL DO CARROSSEL
    // REMOVER DEPOIS DO TESTE
    // =====================================================

    const membrosTeste = [
        {
            nome: "Ana Oliveira",
            foto: "https://i.pravatar.cc/150?img=47"
        },
        {
            nome: "Carlos Henrique",
            foto: "https://i.pravatar.cc/150?img=12"
        },
        {
            nome: "Maria Santos",
            foto: "https://i.pravatar.cc/150?img=44"
        },
        {
            nome: "João Pedro",
            foto: "https://i.pravatar.cc/150?img=13"
        },
        {
            nome: "Fernanda Lima",
            foto: "https://i.pravatar.cc/150?img=49"
        },
        {
            nome: "Roberto Alves",
            foto: "https://i.pravatar.cc/150?img=14"
        },
        {
            nome: "Juliana Costa",
            foto: "https://i.pravatar.cc/150?img=45"
        },
        {
            nome: "Lucas Martins",
            foto: "https://i.pravatar.cc/150?img=15"
        }
    ];

    membrosTeste.forEach(membro => {
        membros.push(membro);
    });


    if (!membros.length) {
        container.innerHTML = `
            <span class="mural-membro-vazio">
                Nossa comunidade em oração
            </span>
        `;
        indicadores.innerHTML = "";
        return;
    }

    indiceMembroDestaque %= membros.length;

    const membro = membros[indiceMembroDestaque];

    container.innerHTML = `
        <img
            src="${escaparHTML(membro.foto)}"
            alt="${escaparHTML(membro.nome)}"
            onerror="this.style.display='none'"
        >
        <div>
            <strong>${escaparHTML(membro.nome)}</strong>
            <span>Faz parte da nossa comunidade</span>
        </div>
    `;

    indicadores.innerHTML = membros.map((_, index) => `
        <span class="${index === indiceMembroDestaque ? "active" : ""}"></span>
    `).join("");

    if (!intervaloMembros) {
        intervaloMembros = setInterval(() => {
            indiceMembroDestaque =
                (indiceMembroDestaque + 1) % membros.length;

            renderizarMembrosDestaque();
        }, 3500);
    }
}



function renderizarPostsFixados() {

    const grade = document.getElementById("muralFixadosGrade");
    const secao = document.getElementById("muralPostsFixados");

    if (!grade || !secao) return;

    // TODOS OS POSTS FIXADOS — SEM LIMITE
    const fixadosReais = mensagens.filter(
        mensagem => mensagem.fixado === true
    );

    // =====================================================
    // POSTS FICTÍCIOS — SOMENTE PARA TESTAR O CARROSSEL
    // REMOVA ESTE BLOCO QUANDO TERMINAR O TESTE
    // =====================================================

    const postsTeste = [
        {
            _id: "teste-mural-1",
            nome: "Ana Oliveira",
            tipo: "testemunho",
            texto: "Quero agradecer a Deus por uma grande bênção que recebi. Passei por momentos difíceis, mas nunca perdi a fé. Hoje posso dizer que Deus ouviu minhas orações e cuidou de cada detalhe. Toda honra e glória seja dada ao Senhor!",
            curtidas: 24,
            totalRespostas: 5,
            createdAt: new Date().toISOString()
        },
        {
            _id: "teste-mural-2",
            nome: "Carlos Henrique",
            tipo: "oracao",
            texto: "Peço oração pela minha família. Estamos enfrentando algumas dificuldades e precisamos da direção de Deus. Que o Senhor nos dê força, sabedoria e união para superar essa fase.",
            curtidas: 18,
            totalRespostas: 3,
            createdAt: new Date().toISOString()
        },
        {
            _id: "teste-mural-3",
            nome: "Maria Santos",
            tipo: "testemunho",
            texto: "Depois de muitas noites de oração, uma porta se abriu na minha vida. Aprendi que o tempo de Deus é perfeito e que não devemos desistir quando as respostas parecem demorar. Deus é fiel!",
            curtidas: 37,
            totalRespostas: 8,
            createdAt: new Date().toISOString()
        },
        {
            _id: "teste-mural-4",
            nome: "João Pedro",
            tipo: "oracao",
            texto: "Gostaria de pedir oração pela minha saúde e pela minha recuperação. Que Deus renove minhas forças e também abençoe todos aqueles que estão passando por um momento difícil.",
            curtidas: 12,
            totalRespostas: 4,
            createdAt: new Date().toISOString()
        },
        {
            _id: "teste-mural-5",
            nome: "Fernanda Lima",
            tipo: "testemunho",
            texto: "Deus transformou minha história. Eu estava sem esperança, mas encontrei na Palavra do Senhor a força para continuar. Hoje tenho motivos de sobra para agradecer. Nunca deixe de confiar!",
            curtidas: 42,
            totalRespostas: 11,
            createdAt: new Date().toISOString()
        },
        {
            _id: "teste-mural-6",
            nome: "Roberto Alves",
            tipo: "oracao",
            texto: "Orem pelo meu trabalho e pelas minhas decisões. Que Deus abra as portas certas, feche aquelas que não são da vontade dele e me ajude a permanecer firme na fé.",
            curtidas: 9,
            totalRespostas: 2,
            createdAt: new Date().toISOString()
        },
        {
            _id: "teste-mural-7",
            nome: "Juliana Costa",
            tipo: "testemunho",
            texto: "Hoje quero compartilhar minha gratidão. Minha família passou por uma situação muito complicada, mas Deus nos sustentou. Continuem orando, porque o Senhor continua realizando maravilhas!",
            curtidas: 31,
            totalRespostas: 7,
            createdAt: new Date().toISOString()
        }
    ];

    // Junta os fixados verdadeiros com os fictícios de demonstração
    const fixados = [...fixadosReais, ...postsTeste];

    grade.innerHTML = "";

    if (!fixados.length) {
        secao.hidden = true;
        return;
    }

    secao.hidden = false;

    fixados.forEach(mensagem => {
        const card = criarCard(mensagem);
        card.classList.add("mural-card-fixado");
        grade.appendChild(card);
    });

    atualizarIcones();
}



function atualizarDestaques() {
    renderizarMembrosDestaque();
    renderizarPostsFixados();
}


    /* =====================================================
       AUTENTICAÇÃO
    ===================================================== */

    function obterToken() {
        return (
            localStorage.getItem("token") ||
            sessionStorage.getItem("token") ||
            ""
        );
    }


    function obterUsuario() {
        try {
            return JSON.parse(
                localStorage.getItem("usuario") ||
                sessionStorage.getItem("usuario") ||
                "null"
            );
        } catch {
            return null;
        }
    }


    function abrirLogin() {
        const loginModal = document.getElementById("loginModal");

        if (loginModal) {
            loginModal.classList.add("active");
            document.body.style.overflow = "hidden";
            return;
        }

        mostrarToast("Entre na sua conta para continuar.");
    }


    function exigirLogin() {
        if (obterToken()) return true;

        mostrarToast("Faça login para participar do mural.");
        abrirLogin();

        return false;
    }


    /* =====================================================
       REQUISIÇÕES
    ===================================================== */

    async function requisicao(url, opcoes = {}) {

        const token = obterToken();

        const headers = {
            ...(opcoes.headers || {})
        };

        if (opcoes.body && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        const resposta = await fetch(url, {
            ...opcoes,
            headers
        });

        let dados = {};

        try {
            dados = await resposta.json();
        } catch {
            dados = {};
        }

        if (!resposta.ok) {
            throw new Error(
                dados.mensagem ||
                dados.erro ||
                `Erro na requisição (${resposta.status}).`
            );
        }

        if (dados.sucesso === false) {
            throw new Error(
                dados.mensagem || "Não foi possível concluir a operação."
            );
        }

        return dados;
    }


    /* =====================================================
       UTILITÁRIOS
    ===================================================== */

    function escaparHTML(valor) {
        return String(valor ?? "").replace(/[&<>"']/g, caractere => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[caractere]);
    }


    function formatarData(data) {
        if (!data) return "Agora";

        const dataPublicacao = new Date(data);

        if (isNaN(dataPublicacao.getTime())) return "";

        return dataPublicacao.toLocaleDateString("pt-BR", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }


    function tempoRelativo(data) {
        if (!data) return "";

        const dataPublicacao = new Date(data);

        if (isNaN(dataPublicacao.getTime())) return "";

        const segundos = Math.max(
            0,
            Math.floor((Date.now() - dataPublicacao.getTime()) / 1000)
        );

        if (segundos < 60) return "Agora mesmo";

        const minutos = Math.floor(segundos / 60);

        if (minutos < 60) return `Há ${minutos} min`;

        const horas = Math.floor(minutos / 60);

        if (horas < 24) return `Há ${horas} h`;

        const dias = Math.floor(horas / 24);

        if (dias < 30) return `Há ${dias} dia${dias > 1 ? "s" : ""}`;

        return formatarData(data);
    }


    function obterNome(mensagem) {
        return (
            mensagem.nome ||
            mensagem.usuario?.nome ||
            mensagem.autor?.nome ||
            "Membro da comunidade"
        );
    }


    function obterFoto(mensagem) {
        return (
            mensagem.foto ||
            mensagem.usuario?.foto ||
            mensagem.autor?.foto ||
            ""
        );
    }


    function obterId(mensagem) {
        return mensagem._id || mensagem.id;
    }


    function obterTexto(mensagem) {
        return mensagem.texto || mensagem.mensagem || "";
    }


    function obterTipo(mensagem) {
        return mensagem.tipo === "oracao" ? "oracao" : "testemunho";
    }


    function obterCurtidas(mensagem) {
        return Number(
            mensagem.curtidas ??
            mensagem.totalCurtidas ??
            mensagem.likes ??
            0
        );
    }


    function usuarioCurtiu(mensagem) {
        return Boolean(
            mensagem.curtiu ||
            mensagem.usuarioCurtiu ||
            mensagem.liked
        );
    }


    function mostrarToast(texto) {
        const toast = document.getElementById("muralToast");

        if (!toast) return;

        toast.textContent = texto;
        toast.classList.add("show");

        clearTimeout(toast._timer);

        toast._timer = setTimeout(() => {
            toast.classList.remove("show");
        }, 3000);
    }


    function atualizarIcones() {
        if (window.lucide) {
            window.lucide.createIcons();
        }
    }


    /* =====================================================
       MODAIS
    ===================================================== */

    function abrirModal(modal) {
        if (!modal) return;

        modal.classList.add("active");
        modal.setAttribute("aria-hidden", "false");
        document.body.style.overflow = "hidden";
    }


    function fecharModal(modal) {
        if (!modal) return;

        modal.classList.remove("active");
        modal.setAttribute("aria-hidden", "true");

        const outroAberto = document.querySelector(
            ".mural-modal.active"
        );

        if (!outroAberto) {
            document.body.style.overflow = "";
        }
    }


    document.querySelectorAll("[data-mural-fechar]").forEach(botao => {
        botao.addEventListener("click", () => {
            fecharModal(botao.closest(".mural-modal"));
        });
    });


    document.addEventListener("keydown", event => {
        if (event.key !== "Escape") return;

        fecharModal(modalCriar);
        fecharModal(modalDetalhe);
    });


    function abrirFormulario() {
        if (!exigirLogin()) return;

        formCriar.reset();
        feedbackCriar.textContent = "";
        feedbackCriar.classList.remove("success");

        atualizarContadorCaracteres();

        abrirModal(modalCriar);
    }


    document.getElementById("muralAbrirFormulario")
        ?.addEventListener("click", abrirFormulario);

    document.getElementById("muralCriarPrimeira")
        ?.addEventListener("click", abrirFormulario);


    /* =====================================================
       CONTADOR DE CARACTERES
    ===================================================== */

    function atualizarContadorCaracteres() {
        const contador = document.getElementById("muralCaracteres");

        if (contador && textoCriar) {
            contador.textContent = textoCriar.value.length;
        }
    }


    textoCriar?.addEventListener("input", atualizarContadorCaracteres);


    /* =====================================================
       AVATAR
    ===================================================== */

    function criarAvatar(foto, nome) {
        const inicial = escaparHTML(
            (nome || "M").trim().charAt(0).toUpperCase()
        );

        const fotoSegura = /^https?:\/\//i.test(foto || "")
            ? escaparHTML(foto)
            : "";

        if (fotoSegura) {
            return `
                <div class="mural-avatar">
                    <img src="${fotoSegura}"
                         alt="${escaparHTML(nome)}"
                         loading="lazy"
                         onerror="this.remove(); this.parentElement.textContent='${inicial}'">
                </div>
            `;
        }

        return `
            <div class="mural-avatar">${inicial}</div>
        `;
    }


    /* =====================================================
       CARD DA MENSAGEM
    ===================================================== */

   
/* =====================================================
   CARD DA MENSAGEM
===================================================== */

function criarCard(mensagem) {

    const id = obterId(mensagem);
    const nome = obterNome(mensagem);
    const foto = obterFoto(mensagem);
    const texto = obterTexto(mensagem);
    const tipo = obterTipo(mensagem);
    const curtidas = obterCurtidas(mensagem);
    const curtiu = usuarioCurtiu(mensagem);

    const tipoTexto = tipo === "oracao"
        ? "Pedido de oração"
        : "Testemunho";

    const tipoIcone = tipo === "oracao"
        ? "hand-heart"
        : "sun";

    const artigo = document.createElement("article");

    artigo.className = "mural-card";
    artigo.dataset.id = id;

    artigo.innerHTML = `
        <div class="mural-card-top">

            ${criarAvatar(foto, nome)}

            <div class="mural-user-info">
                <strong>${escaparHTML(nome)}</strong>
                <span>${escaparHTML(tempoRelativo(mensagem.data || mensagem.createdAt))}</span>
            </div>

            <span class="mural-type ${tipo}">
                <i data-lucide="${tipoIcone}"></i>
                ${tipoTexto}
            </span>

        </div>

        <div class="mural-card-text">
            ${escaparHTML(texto)}
        </div>

        <button type="button"
                class="mural-read-button"
                data-acao="abrir"
                data-id="${escaparHTML(id)}">

            Ler mensagem completa
            <i data-lucide="arrow-right"></i>

        </button>

        <div class="mural-card-divider"></div>

        <div class="mural-card-actions">

            <button type="button"
                    class="mural-action ${curtiu ? "liked" : ""}"
                    data-acao="curtir"
                    data-id="${escaparHTML(id)}"
                    aria-label="Curtir mensagem">

                <i data-lucide="heart"></i>
                <span>${curtidas}</span>

            </button>

            <button type="button"
                    class="mural-action"
                    data-acao="responder"
                    data-id="${escaparHTML(id)}">

                <i data-lucide="message-circle"></i>
                <span>${Number(mensagem.totalRespostas || mensagem.respostas?.length || 0)} respostas</span>

            </button>

        </div>
    `;

    return artigo;
}



    /* =====================================================
       RENDERIZAR LISTA
    ===================================================== */

    function renderizarMensagens() {

        lista.innerHTML = "";

        let filtradas = mensagens;

        if (filtroAtual !== "todos") {
            filtradas = mensagens.filter(
                mensagem => obterTipo(mensagem) === filtroAtual
            );
        }

        if (total) {
            total.textContent = mensagens.length.toLocaleString("pt-BR");
        }

        vazio.hidden = filtradas.length !== 0;
        erro.hidden = true;

        if (filtradas.length === 0) {
            lista.style.display = "none";
            atualizarIcones();
            return;
        }

        lista.style.display = "";

        filtradas.forEach(mensagem => {
            lista.appendChild(criarCard(mensagem));
        });

        atualizarIcones();
    }


    /* =====================================================
       CARREGAR MURAL
    ===================================================== */

    async function carregarMural() {

        lista.style.display = "";
        lista.innerHTML = `
            <div class="mural-loading">
                <span class="mural-spinner"></span>
                <p>Carregando mensagens da comunidade...</p>
            </div>
        `;

        vazio.hidden = true;
        erro.hidden = true;

        try {

            const dados = await requisicao(ROTAS.listar);

          mensagens = Array.isArray(dados)
    ? dados
    : (
        dados.mensagens ||
        dados.publicacoes ||
        dados.mural ||
        []
    );

atualizarDestaques();
renderizarMensagens();

        } catch (error) {

            console.error("ERRO AO CARREGAR MURAL:", error);

            lista.innerHTML = "";
            lista.style.display = "none";

            vazio.hidden = true;
            erro.hidden = false;
        }
    }


    document.getElementById("muralTentarNovamente")
        ?.addEventListener("click", carregarMural);


    /* =====================================================
       FILTROS
    ===================================================== */

    filtros.forEach(botao => {

        botao.addEventListener("click", () => {

            filtros.forEach(item => {
                item.classList.remove("active");
            });

            botao.classList.add("active");

            filtroAtual = botao.dataset.muralFiltro || "todos";

            renderizarMensagens();
        });

    });


    /* =====================================================
       PUBLICAR MENSAGEM
    ===================================================== */

    formCriar?.addEventListener("submit", async event => {

        event.preventDefault();

        if (!exigirLogin()) return;

        const tipo = document.getElementById("muralTipo").value;
        const texto = textoCriar.value.trim();

        if (!texto) {
            feedbackCriar.textContent = "Escreva sua mensagem antes de publicar.";
            return;
        }

        if (texto.length < 5) {
            feedbackCriar.textContent = "Sua mensagem precisa ter pelo menos 5 caracteres.";
            return;
        }

        botaoPublicar.disabled = true;
        botaoPublicar.textContent = "Publicando...";

        feedbackCriar.textContent = "";
        feedbackCriar.classList.remove("success");

        try {

            await requisicao(ROTAS.publicar, {
                method: "POST",
                body: JSON.stringify({
                    tipo,
                    texto
                })
            });

            feedbackCriar.textContent = "Sua mensagem foi publicada!";
            feedbackCriar.classList.add("success");

            formCriar.reset();
            atualizarContadorCaracteres();

            await carregarMural();

            setTimeout(() => {
                fecharModal(modalCriar);
                mostrarToast("Mensagem publicada com sucesso!");
            }, 700);

        } catch (error) {

            console.error("ERRO AO PUBLICAR:", error);

            feedbackCriar.textContent = error.message ||
                "Não foi possível publicar sua mensagem.";

        } finally {

            botaoPublicar.disabled = false;

            botaoPublicar.innerHTML = `
                <i data-lucide="send"></i>
                Publicar mensagem
            `;

            atualizarIcones();
        }

    });


    /* =====================================================
       ABRIR MENSAGEM COMPLETA
    ===================================================== */

    async function abrirDetalhe(id) {

        const mensagem = mensagens.find(
            item => String(obterId(item)) === String(id)
        );

        if (!mensagem) return;

        mensagemSelecionada = mensagem;

        const nome = obterNome(mensagem);
        const tipo = obterTipo(mensagem);
        const texto = obterTexto(mensagem);
        const foto = obterFoto(mensagem);

        const tipoTexto = tipo === "oracao"
            ? "Pedido de oração"
            : "Testemunho";

        const detalhe = document.getElementById("muralDetalheConteudo");

        detalhe.innerHTML = `
            <div class="mural-card-top">

                ${criarAvatar(foto, nome)}

                <div class="mural-user-info">
                    <strong>${escaparHTML(nome)}</strong>
                    <span>${escaparHTML(tempoRelativo(mensagem.data || mensagem.createdAt))}</span>
                </div>

                <span class="mural-type ${tipo}">
                    ${tipoTexto}
                </span>

            </div>

            <div class="mural-detail-message">
                ${escaparHTML(texto)}
            </div>
        `;

        document.getElementById("muralRespostas").innerHTML = `
            <p class="mural-replies-loading">Carregando respostas...</p>
        `;

        feedbackResposta.textContent = "";
        textoResposta.value = "";

        abrirModal(modalDetalhe);

        atualizarIcones();

        await carregarRespostas(id);
    }


    /* =====================================================
       RESPOSTAS
    ===================================================== */

    async function carregarRespostas(id) {

        const container = document.getElementById("muralRespostas");

        try {

            const dados = await requisicao(ROTAS.respostas(id));

            const respostas = Array.isArray(dados)
                ? dados
                : (dados.respostas || []);

            if (!respostas.length) {
                container.innerHTML = `
                    <p class="mural-no-replies">
                        Ainda não há respostas. Seja a primeira pessoa a enviar uma palavra de apoio.
                    </p>
                `;
                return;
            }

            container.innerHTML = "";

            respostas.forEach(resposta => {

                const nome =
                    resposta.nome ||
                    resposta.usuario?.nome ||
                    "Membro";

                const foto =
                    resposta.foto ||
                    resposta.usuario?.foto ||
                    "";

                const texto =
                    resposta.texto ||
                    resposta.mensagem ||
                    "";

                const item = document.createElement("div");

                item.className = "mural-reply";

                item.innerHTML = `
                    ${criarAvatar(foto, nome)}

                    <div class="mural-reply-content">
                        <strong>${escaparHTML(nome)}</strong>
                        <p>${escaparHTML(texto)}</p>
                    </div>
                `;

                container.appendChild(item);
            });

            atualizarIcones();

        } catch (error) {

            console.error("ERRO AO CARREGAR RESPOSTAS:", error);

            container.innerHTML = `
                <p class="mural-no-replies">
                    Não foi possível carregar as respostas.
                </p>
            `;
        }
    }


    formResposta?.addEventListener("submit", async event => {

        event.preventDefault();

        if (!exigirLogin()) return;

        if (!mensagemSelecionada) return;

        const id = obterId(mensagemSelecionada);
        const texto = textoResposta.value.trim();

        if (!texto) return;

        if (texto.length < 2) {
            feedbackResposta.textContent = "Escreva uma resposta válida.";
            return;
        }

        botaoResposta.disabled = true;
        botaoResposta.textContent = "Enviando...";

        feedbackResposta.textContent = "";

        try {

            await requisicao(ROTAS.respostas(id), {
                method: "POST",
                body: JSON.stringify({ texto })
            });

            textoResposta.value = "";

            feedbackResposta.textContent = "Resposta enviada!";
            feedbackResposta.classList.add("success");

            await carregarRespostas(id);
            await carregarMural();

            mostrarToast("Sua resposta foi enviada!");

        } catch (error) {

            console.error("ERRO AO ENVIAR RESPOSTA:", error);

            feedbackResposta.textContent = error.message ||
                "Não foi possível enviar sua resposta.";

        } finally {

            botaoResposta.disabled = false;

            botaoResposta.innerHTML = `
                <i data-lucide="send"></i>
                Enviar resposta
            `;

            atualizarIcones();
        }

    });


    /* =====================================================
       CURTIDAS
    ===================================================== */

    async function curtirMensagem(id, botao) {

        if (!exigirLogin()) return;

        if (botao.disabled) return;

        botao.disabled = true;

        try {

            const dados = await requisicao(ROTAS.curtir(id), {
                method: "POST"
            });

            /*
               A API deve devolver:
               { sucesso: true, curtidas: 10, curtiu: true }
            */

            const mensagem = mensagens.find(
                item => String(obterId(item)) === String(id)
            );

            if (mensagem) {

                if (dados.curtidas !== undefined) {
                    mensagem.curtidas = dados.curtidas;
                }

                if (dados.curtiu !== undefined) {
                    mensagem.curtiu = dados.curtiu;
                }
            }

            await carregarMural();

        } catch (error) {

            console.error("ERRO AO CURTIR:", error);

            mostrarToast(error.message || "Não foi possível curtir.");

        } finally {

            botao.disabled = false;
        }
    }


    /* =====================================================
       CLIQUES NOS CARDS
    ===================================================== */

    lista.addEventListener("click", event => {

        const botao = event.target.closest("[data-acao]");

        if (!botao) return;

        const acao = botao.dataset.acao;
        const id = botao.dataset.id;

        if (!id) return;

        if (acao === "abrir" || acao === "responder") {
            abrirDetalhe(id);
            return;
        }

        if (acao === "curtir") {
            curtirMensagem(id, botao);
        }

    });

// Os cards fixados usam as mesmas ações do mural
document.getElementById("muralFixadosGrade")
    ?.addEventListener("click", event => {

        const botao = event.target.closest("[data-acao]");

        if (!botao) return;

        const acao = botao.dataset.acao;
        const id = botao.dataset.id;

        if (!id) return;

        if (acao === "abrir" || acao === "responder") {
            abrirDetalhe(id);
            return;
        }

        if (acao === "curtir") {
            curtirMensagem(id, botao);
        }
    });


    /* =====================================================
       INICIALIZAÇÃO
    ===================================================== */

    atualizarContadorCaracteres();

carregarMural();

});
