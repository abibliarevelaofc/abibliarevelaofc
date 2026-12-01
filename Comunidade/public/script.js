

// ===== CONFIG =====

let comentariosAtuais = [];



// ===== CONTADOR =====
async function pegarInscritos(){

try{

let res = await fetch("/api/youtube");

let data = await res.json();


document.getElementById("contadorInscritos").innerHTML =
Number(data.inscritos).toLocaleString("pt-BR");


}catch(error){

console.log(error);

document.getElementById("contadorInscritos").innerHTML="Erro";

}

}

// ===== VÍDEOS AUTOMÁTICOS =====

async function criarVideos() {
    try {
        // =========================================
        // VÍDEOS RECENTES
        // =========================================

        const respostaRecentes = await fetch("/api/videos");

        if (!respostaRecentes.ok) {
            throw new Error(
                `Erro ao carregar vídeos recentes: HTTP ${respostaRecentes.status}`
            );
        }

        const listaRecentes = await respostaRecentes.json();

        console.log("🎬 Vídeos recentes:", listaRecentes);

      if (Array.isArray(listaRecentes) && listaRecentes.length > 0) {

    montarCarrossel(
        "videosRecentes",
        listaRecentes.slice(0, 5)
    );

} else {

    console.warn("⚠️ Nenhum vídeo recente encontrado.");

}

        // =========================================
        // MAIS VISTOS
        // =========================================

        const respostaPopulares =
            await fetch("/api/populares");

        if (!respostaPopulares.ok) {
            throw new Error(
                `Erro ao carregar mais vistos: HTTP ${respostaPopulares.status}`
            );
        }

        const listaPopulares =
            await respostaPopulares.json();

        console.log("🔥 Vídeos mais vistos:", listaPopulares);

        if (Array.isArray(listaPopulares)) {
            montarCarrossel(
                "maisVistos",
                listaPopulares
            );
        } else {
            console.warn(
                "⚠️ /api/populares não retornou uma lista."
            );
        }

    } catch (erro) {

        console.error(
            "❌ ERRO VIDEOS:",
            erro
        );
    }
}

function baixarFigurinhas() {
    registrarFluxo("baixarFigurinhas");

    window.open("/baixar-figurinhas", "_blank");
}

function copiarPix() {
    const pix = "00020126360014br.gov.bcb.pix0114+55219824996985204000053039865802BR5925MATHEUS LUCAS VIEIRA MASC6014RIO DE JANEIRO62170513ABIBLIAREVELA63047380";

    navigator.clipboard.writeText(pix)
        .then(() => {
            mostrarToastPix("PIX Copia e Cola copiado!");
        })
        .catch(() => {
            mostrarToastPix("Não foi possível copiar o PIX.", true);
        });
}



function copiarChavePix() {

    const chavePix = "21982499698";

    if (!navigator.clipboard) {

        mostrarToastPix(
            "Seu navegador não permite copiar automaticamente."
        );

        return;

    }

    navigator.clipboard.writeText(chavePix)

        .then(() => {

            registrarFluxo("copiarChavePix");

            mostrarToastPix(
                "A chave PIX foi copiada para sua área de transferência."
            );

        })

        .catch(() => {

            mostrarToastPix(
                "Não foi possível copiar a chave PIX.",
                true
            );

        });

}


function mostrarToastPix(mensagem, erro = false) {

    // Remove toast anterior
    const antigo = document.querySelector(".toast-pix");

    if (antigo) {
        antigo.remove();
    }

    // Cria o toast
    const toast = document.createElement("div");

    toast.className = "toast-pix";

    toast.innerHTML = `
        <div class="toast-pix-icone ${erro ? "erro" : ""}">
            <i class="fas ${erro ? "fa-times" : "fa-check"}"></i>
        </div>

        <div class="toast-pix-texto">
            <strong>${erro ? "ERRO AO COPIAR" : "PIX COPIADO"}</strong>
            <span>${mensagem}</span>
        </div>

        <button class="toast-pix-fechar" onclick="this.parentElement.remove()">
            <i class="fas fa-times"></i>
        </button>
    `;

    document.body.appendChild(toast);

    // Entrada
    requestAnimationFrame(() => {
        toast.classList.add("mostrar");
    });

    // Saída automática
    setTimeout(() => {

        if (!toast.isConnected) return;

        toast.classList.remove("mostrar");

        setTimeout(() => {
            if (toast.isConnected) {
                toast.remove();
            }
        }, 400);

    }, 3500);
}

// =========================
// CONTROLE DE FLUXO
// =========================

async function registrarFluxo(tipo) {

    try {

        await fetch("/api/fluxo", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                tipo: tipo
            })

        });

        carregarFluxo();

    } catch (erro) {

        console.log("Erro ao registrar fluxo:", erro);

    }

}

async function carregarFluxo() {

    try {

        const resposta = await fetch("/api/fluxo");

        if (!resposta.ok) return;

        const dados = await resposta.json();

        document.getElementById("fluxoAcessos").textContent =
            dados.acessos || 0;

        document.getElementById("fluxoFigurinhas").textContent =
            dados.baixarFigurinhas || 0;

        document.getElementById("fluxoPix").textContent =
            dados.copiarPix || 0;

        document.getElementById("fluxoChave").textContent =
            dados.copiarChavePix || 0;

        document.getElementById("fluxoYoutube").textContent =
            dados.youtube || 0;

        document.getElementById("fluxoInstagram").textContent =
            dados.instagram || 0;

        document.getElementById("fluxoFacebook").textContent =
            dados.facebook || 0;

        document.getElementById("fluxoTiktok").textContent =
            dados.tiktok || 0;

        document.getElementById("fluxoCurso").textContent =
            dados.curso || 0;

    } catch (erro) {

        console.log(
            "Erro carregando fluxo:",
            erro
        );

    }

}

function montarCarrossel(id, videos){

const area=document.getElementById(id);


area.innerHTML="";


videos.forEach(video=>{


const div=document.createElement("div");


div.className="short";


div.innerHTML=`

<div class="imagem-video">

<img src="${video.imagem}">

<button class="assistir">
▶ Assistir
</button>

</div>


<p>
${video.titulo.substring(0,55)}...
</p>


<div class="views">

👁 ${video.views || "Muitas"} visualizações

</div>

`;



div.onclick=()=>{

window.open(
`https://youtube.com/watch?v=${video.id}`,
"_blank"
);

};



area.appendChild(div);


});


}

function moverCarrossel(id, direcao){

const area=document.getElementById(id);


area.scrollBy({

left: direcao * 300,

behavior:"smooth"

});

}

function tempoComentario(data){


const agora = new Date();


const publicado = new Date(data);



const segundos = Math.floor(
(agora - publicado) / 1000
);



const minutos = Math.floor(
segundos / 60
);



const horas = Math.floor(
minutos / 60
);



const dias = Math.floor(
horas / 24
);



const semanas = Math.floor(
dias / 7
);



const meses = Math.floor(
dias / 30
);



if(segundos < 60){

return "há poucos segundos";

}


if(minutos < 60){

return `há ${minutos} minuto${minutos>1?"s":""}`;

}


if(horas < 24){

return `há ${horas} hora${horas>1?"s":""}`;

}


if(dias < 7){

return `há ${dias} dia${dias>1?"s":""}`;

}


if(semanas < 5){

return `há ${semanas} semana${semanas>1?"s":""}`;

}


return `há ${meses} mês${meses>1?"es":""}`;


}


async function carregarComentarios(){


try{


const resposta = await fetch(
"/api/comentarios"
);


const comentarios =
await resposta.json();

const novos = comentarios.filter(c =>
    !comentariosAtuais.some(
        antigo =>
            antigo.nome === c.nome &&
            antigo.texto === c.texto &&
            antigo.data === c.data
    )
);

if(novos.length){

const aviso = document.getElementById("novoComentario");

aviso.innerHTML="✨ Novo comentário recebido";

aviso.style.opacity=1;

setTimeout(()=>{

aviso.style.opacity=0;

},2500);

}

comentariosAtuais = comentarios;

const area =
document.getElementById("comentarios");



area.innerHTML="";



comentarios.forEach(c=>{

const novo = novos.some(n =>
    n.nome === c.nome &&
    n.texto === c.texto &&
    n.data === c.data
);



area.innerHTML += `


<div class="comentario ${novo ? "novo" : ""}">


<img src="${c.foto}"
style="
width:35px;
height:35px;
border-radius:50%;
vertical-align:middle;
margin-right:10px;
">


<b>${c.nome}</b>


<p>
${c.texto}
</p>

<span class="data-comentario">
${tempoComentario(c.data)}
</span>


</div>


`;


});





}catch(error){

console.log(
"ERRO COMENTARIOS:",
error
);


}


}



// =====================================================
// RANKING DA COMUNIDADE — DADOS REAIS
// =====================================================

function obterTokenRanking() {
    return (
        localStorage.getItem("token") ||
        sessionStorage.getItem("token")
    );
}

function formatarPontosRanking(valor) {
    return Number(valor || 0).toLocaleString("pt-BR");
}

function criarAvatarRanking(container, foto, icone = "fa-user") {
    if (!container) return;

    container.innerHTML = "";

    if (foto) {
        const imagem = document.createElement("img");

        imagem.src = foto;
        imagem.alt = "Foto do membro";
        imagem.style.width = "100%";
        imagem.style.height = "100%";
        imagem.style.objectFit = "cover";
        imagem.style.borderRadius = "50%";

        imagem.onerror = () => {
            container.innerHTML = "";
            const iconeElemento = document.createElement("i");
            iconeElemento.className = `fas ${icone}`;
            container.appendChild(iconeElemento);
        };

        container.appendChild(imagem);
    } else {
        const iconeElemento = document.createElement("i");
        iconeElemento.className = `fas ${icone}`;
        container.appendChild(iconeElemento);
    }
}

function atualizarPodioRanking(ranking) {
    const lugares = [
        { classe: ".segundo", usuario: ranking[1], icone: "fa-user" },
        { classe: ".primeiro", usuario: ranking[0], icone: "fa-crown" },
        { classe: ".terceiro", usuario: ranking[2], icone: "fa-user" }
    ];

    lugares.forEach(item => {
        const card = document.querySelector(
            `.ranking-podio-item${item.classe}`
        );

        if (!card) return;

        const usuario = item.usuario;

        const nome = card.querySelector("strong");
        const pontos = card.querySelector("span:last-child");
        const avatar = card.querySelector(".ranking-podio-avatar");

        if (!usuario) {
            if (nome) nome.textContent = "Aguardando membro";
            if (pontos) pontos.textContent = "0 pontos";
            criarAvatarRanking(avatar, "", item.icone);
            return;
        }

        if (nome) {
            nome.textContent = usuario.nome || "Membro";
        }

        if (pontos) {
            pontos.textContent =
                `${formatarPontosRanking(usuario.pontos)} pontos`;
        }

        criarAvatarRanking(
            avatar,
            usuario.foto,
            item.icone
        );
    });
}


function atualizarListaRanking(ranking) {

    const lista = document.querySelector(".ranking-lista");

    if (!lista) return;

    lista.innerHTML = "";

    ranking = Array.isArray(ranking) ? ranking : [];

    // Guarda a lista completa para o modal
window.rankingCompleto = ranking;

    // Criar sempre as posições de 4 até 20
    for (let posicao = 4; posicao <= 20; posicao++) {

        const usuario =
            ranking.find(u => Number(u.posicao) === posicao) ||
            ranking[posicao - 1] ||
            null;

        const item = document.createElement("div");
        item.className = "ranking-item";

        if (!usuario) {
            item.classList.add("ranking-item-vazio");
        }

        // Número da posição
        const numero = document.createElement("span");
        numero.className = "ranking-item-numero";
        numero.textContent = posicao;

        // Avatar
        const avatar = document.createElement("div");
        avatar.className = "ranking-item-avatar";

        if (usuario && usuario.foto) {

            const imagem = document.createElement("img");

            imagem.src = usuario.foto;
            imagem.alt = usuario.nome || "Participante";

            imagem.style.width = "100%";
            imagem.style.height = "100%";
            imagem.style.objectFit = "cover";
            imagem.style.borderRadius = "50%";

            avatar.appendChild(imagem);

        } else {

            avatar.innerHTML = '<i class="fas fa-user"></i>';

        }

        // Informações
        const informacoes = document.createElement("div");
        informacoes.className = "ranking-item-info";

        const nome = document.createElement("strong");
        nome.textContent = usuario
            ? usuario.nome || "Membro"
            : "Aguardando participante";

        const pontos = document.createElement("span");
        pontos.textContent = usuario
            ? `${formatarPontosRanking(usuario.pontos)} pontos`
            : "— pontos";

        informacoes.appendChild(nome);
        informacoes.appendChild(pontos);

        // Montar item
        item.appendChild(numero);
        item.appendChild(avatar);
        item.appendChild(informacoes);

        lista.appendChild(item);
    }
}



function abrirRankingCompleto() {

    const ranking = window.rankingCompleto || [];

    let modal = document.getElementById("modalRankingCompleto");

    if (!modal) {

        modal = document.createElement("div");

        modal.id = "modalRankingCompleto";
        modal.className = "ranking-modal";

        modal.innerHTML = `
            <div class="ranking-modal-caixa">

                <div class="ranking-modal-header">

                    <div class="ranking-modal-titulo">
                        <span class="ranking-modal-icone">
                            <i class="fas fa-trophy"></i>
                        </span>

                        <div>
                            <span>COMUNIDADE A BÍBLIA REVELA</span>
                            <h2>Ranking completo</h2>
                            <p>Os participantes que fazem a diferença.</p>
                        </div>
                    </div>

                    <button
                        class="ranking-modal-fechar"
                        type="button"
                        onclick="fecharRankingCompleto()"
                        aria-label="Fechar ranking"
                    >
                        <i class="fas fa-times"></i>
                    </button>

                </div>

                <div class="ranking-modal-resumo">
                    <i class="fas fa-users"></i>
                    <span id="rankingModalTotal">0 participantes</span>
                    <span class="ranking-modal-atualizado">
                        <i class="fas fa-circle"></i>
                        Atualizado
                    </span>
                </div>

                <div class="ranking-modal-lista" id="rankingModalLista"></div>

                <div class="ranking-modal-rodape">
                    <i class="fas fa-star"></i>
                    Continue participando e conquiste sua posição!
                </div>

            </div>
        `;

        document.body.appendChild(modal);

        modal.addEventListener("click", function(event) {
            if (event.target === modal) {
                fecharRankingCompleto();
            }
        });
    }

    const lista = document.getElementById("rankingModalLista");
    const total = document.getElementById("rankingModalTotal");

    lista.innerHTML = "";

    total.textContent =
        `${ranking.length} ${ranking.length === 1 ? "participante" : "participantes"}`;

    if (ranking.length === 0) {

        lista.innerHTML = `
            <div class="ranking-modal-vazio">
                <i class="fas fa-users"></i>
                <strong>Nenhum participante ainda</strong>
                <span>Seja um dos primeiros a participar!</span>
            </div>
        `;

    } else {

        ranking.forEach((usuario, index) => {

            const posicao = Number(usuario.posicao) || index + 1;

            const item = document.createElement("div");
            item.className = "ranking-modal-item";

            if (posicao <= 3) {
                item.classList.add("ranking-modal-top");
                item.classList.add(`ranking-modal-pos-${posicao}`);
            }

            const numero = document.createElement("span");
            numero.className = "ranking-modal-numero";
            numero.textContent = String(posicao).padStart(2, "0");

            if (posicao === 1) numero.innerHTML = '<i class="fas fa-crown"></i>';
            if (posicao === 2) numero.innerHTML = '<i class="fas fa-medal"></i>';
            if (posicao === 3) numero.innerHTML = '<i class="fas fa-medal"></i>';

            const avatar = document.createElement("div");
            avatar.className = "ranking-modal-avatar";

            if (usuario.foto) {
                const img = document.createElement("img");
                img.src = usuario.foto;
                img.alt = usuario.nome || "Participante";
                img.loading = "lazy";
                avatar.appendChild(img);
            } else {
                avatar.innerHTML = '<i class="fas fa-user"></i>';
            }

            const info = document.createElement("div");
            info.className = "ranking-modal-info";

            const nome = document.createElement("strong");
            nome.textContent = usuario.nome || "Membro";

            const nivel = document.createElement("span");
            nivel.textContent = `Nível ${usuario.nivel || 1}`;

            info.appendChild(nome);
            info.appendChild(nivel);

            const pontos = document.createElement("div");
            pontos.className = "ranking-modal-pontos";

            const valor = document.createElement("strong");
            valor.textContent = formatarPontosRanking(usuario.pontos || 0);

            const legenda = document.createElement("span");
            legenda.textContent = "PONTOS";

            pontos.appendChild(valor);
            pontos.appendChild(legenda);

            item.appendChild(numero);
            item.appendChild(avatar);
            item.appendChild(info);
            item.appendChild(pontos);

            lista.appendChild(item);

        });

    }

    modal.classList.add("ativo");
    document.body.style.overflow = "hidden";
}

function fecharRankingCompleto() {

    const modal = document.getElementById("modalRankingCompleto");

    if (modal) {
        modal.classList.remove("ativo");
    }

    document.body.style.overflow = "";
}

// Fechar com ESC
document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {
        fecharRankingCompleto();
    }

});



function atualizarMeuRanking(meuRanking) {
    const card = document.querySelector(".ranking-meu-card");

    if (!card) return;

    const nome = card.querySelector(".ranking-meu-info strong");
    const pontos = card.querySelector(".ranking-meus-pontos strong");
    const avatar = card.querySelector(".ranking-meu-avatar");

    if (!meuRanking) {
        if (nome) nome.textContent = "Faça login para participar";
        if (pontos) pontos.textContent = "0";

        criarAvatarRanking(avatar, "", "fa-user");
        return;
    }

    if (nome) {
        nome.textContent =
            `${meuRanking.posicao}º lugar — ${meuRanking.nome}`;
    }

    if (pontos) {
        pontos.textContent =
            formatarPontosRanking(meuRanking.pontos);
    }

    criarAvatarRanking(
        avatar,
        meuRanking.foto,
        "fa-user"
    );
}

async function carregarRanking() {
    try {
        const token = obterTokenRanking();

        const cabecalhos = {};

        if (token) {
            cabecalhos.Authorization = `Bearer ${token}`;
        }

        const resposta = await fetch("/api/ranking", {
            method: "GET",
            headers: cabecalhos
        });

        const dados = await resposta.json();

        if (!resposta.ok || !dados.sucesso) {
            throw new Error(
                dados.mensagem || "Não foi possível carregar o ranking."
            );
        }

        const ranking = Array.isArray(dados.ranking)
            ? dados.ranking
            : [];

        // Atualiza os três primeiros colocados
        atualizarPodioRanking(ranking);

        // Atualiza os demais colocados
        atualizarListaRanking(ranking);

        // Atualiza o cartão do usuário logado
        atualizarMeuRanking(dados.meuRanking);

        // Atualiza o total de pontos
        const totalPontos = document.querySelector(
            ".ranking-fe-total-numero"
        );

        if (totalPontos) {
            totalPontos.textContent =
                formatarPontosRanking(dados.totalPontos);
        }

        // Atualiza o total de membros
        const legenda = document.querySelector(
            ".ranking-fe-total-rodape span"
        );

        if (legenda) {
            legenda.textContent =
                `${formatarPontosRanking(dados.totalUsuarios)} membros na comunidade`;
        }

        // Não exibe um número diário fictício
        const rodape = document.querySelector(
            ".ranking-fe-total-rodape strong"
        );

        if (rodape) {
            rodape.textContent = "Ranking atualizado";
        }

    } catch (erro) {
        console.error("ERRO AO CARREGAR RANKING:", erro);
    }
}


// ===== INIT =====


pegarInscritos();

criarVideos();



carregarComentarios();

carregarFluxo();

registrarFluxo("acessos");

carregarMensagensChat();

carregarRanking();

// Atualiza o ranking automaticamente a cada 60 segundos
setInterval(() => {
    carregarRanking();
}, 60000);

// inscritos a cada 5 minutos

setInterval(()=>{

pegarInscritos();

},300000);




// vídeos a cada 3 horas

setInterval(()=>{

criarVideos();

},10800000);




// comentários a cada 30 segundos

setInterval(()=>{

carregarComentarios();

},30000);


function abrirAbaComunidade(aba) {

    // Esconde todas as abas
    document.querySelectorAll(".aba-comunidade").forEach(secao => {
        secao.classList.remove("ativa");
    });

    // Remove o ativo de todos os botões
    document.querySelectorAll(".menu-comunidade-btn").forEach(botao => {
        botao.classList.remove("ativo");
    });

    // Abre a aba escolhida
    const secao = document.getElementById("aba-" + aba);

    if (secao) {
        secao.classList.add("ativa");
    }

    // Ativa o botão correspondente
    document.querySelectorAll(".menu-comunidade-btn").forEach(botao => {

        const onclick = botao.getAttribute("onclick");

        if (onclick && onclick.includes("'" + aba + "'")) {
            botao.classList.add("ativo");
        }

    });

    // Carrega o ranking sempre que a aba for aberta
    if (aba === "ranking") {
        carregarRanking();
    }

    // Volta para o topo da comunidade
    window.scrollTo({
        top: 0,
        behavior: "smooth"
    });
}





abrirAbaComunidade('posts');

  
let versiculoAtual = null;
function carregarVersiculoDoDia() {

    const versiculos = [
    {
        texto: "O Senhor é a minha força e o meu escudo; nele o meu coração confia.",
        referencia: "Salmos 28:7"
    },
    {
        texto: "Tudo posso naquele que me fortalece.",
        referencia: "Filipenses 4:13"
    },
    {
        texto: "O Senhor é o meu pastor; nada me faltará.",
        referencia: "Salmos 23:1"
    },
    {
        texto: "Entrega o teu caminho ao Senhor; confia nele, e ele tudo fará.",
        referencia: "Salmos 37:5"
    },
    {
        texto: "Não temas, porque eu sou contigo; não te assombres, porque eu sou o teu Deus.",
        referencia: "Isaías 41:10"
    },
    {
        texto: "Buscai primeiro o Reino de Deus e a sua justiça, e todas estas coisas vos serão acrescentadas.",
        referencia: "Mateus 6:33"
    },
    {
        texto: "O Senhor pelejará por vós, e vós vos calareis.",
        referencia: "Êxodo 14:14"
    },
    {
        texto: "Confia no Senhor de todo o teu coração e não te estribes no teu próprio entendimento.",
        referencia: "Provérbios 3:5"
    },
    {
        texto: "A minha graça te basta, porque o meu poder se aperfeiçoa na fraqueza.",
        referencia: "2 Coríntios 12:9"
    },
    {
        texto: "Sede fortes e corajosos; não temais, nem vos atemorizeis.",
        referencia: "Deuteronômio 31:6"
    },
    {
        texto: "Clama a mim, e responder-te-ei e anunciar-te-ei coisas grandes e firmes.",
        referencia: "Jeremias 33:3"
    },
    {
        texto: "Aquietai-vos e sabei que eu sou Deus.",
        referencia: "Salmos 46:10"
    },
    {
        texto: "O Senhor é bom, uma fortaleza no dia da angústia; e conhece os que nele confiam.",
        referencia: "Naum 1:7"
    },
    {
        texto: "Em paz me deito e logo adormeço, porque só tu, Senhor, me fazes repousar seguro.",
        referencia: "Salmos 4:8"
    },
    {
        texto: "O choro pode durar uma noite, mas a alegria vem pela manhã.",
        referencia: "Salmos 30:5"
    },
    {
        texto: "Deleita-te também no Senhor, e ele te concederá o que deseja o teu coração.",
        referencia: "Salmos 37:4"
    },
    {
        texto: "Porque para Deus nada será impossível.",
        referencia: "Lucas 1:37"
    },
    {
        texto: "Eu sou o caminho, e a verdade, e a vida.",
        referencia: "João 14:6"
    },
    {
        texto: "Permanecei em mim, e eu permanecerei em vós.",
        referencia: "João 15:4"
    },
    {
        texto: "Vinde a mim, todos os que estais cansados e oprimidos, e eu vos aliviarei.",
        referencia: "Mateus 11:28"
    },
    {
        texto: "Bem-aventurados os que têm fome e sede de justiça, porque serão fartos.",
        referencia: "Mateus 5:6"
    },
    {
        texto: "O Senhor firma os passos do homem bom e no seu caminho se compraz.",
        referencia: "Salmos 37:23"
    },
    {
        texto: "Lança o teu cuidado sobre o Senhor, e ele te susterá.",
        referencia: "Salmos 55:22"
    },
    {
        texto: "Aquele que habita no esconderijo do Altíssimo, à sombra do Onipotente descansará.",
        referencia: "Salmos 91:1"
    },
    {
        texto: "Mil cairão ao teu lado, e dez mil à tua direita, mas tu não serás atingido.",
        referencia: "Salmos 91:7"
    },
    {
        texto: "O Senhor te guardará de todo mal; ele guardará a tua alma.",
        referencia: "Salmos 121:7"
    },
    {
        texto: "O Senhor guardará a tua entrada e a tua saída, desde agora e para sempre.",
        referencia: "Salmos 121:8"
    },
    {
        texto: "Não andeis ansiosos por coisa alguma; antes, em tudo sejam conhecidas diante de Deus as vossas petições.",
        referencia: "Filipenses 4:6"
    },
    {
        texto: "E a paz de Deus, que excede todo o entendimento, guardará os vossos corações e os vossos pensamentos.",
        referencia: "Filipenses 4:7"
    },
    {
        texto: "Sede firmes, inabaláveis e sempre abundantes na obra do Senhor.",
        referencia: "1 Coríntios 15:58"
    }
];

    // Cria um número baseado na data atual
    const hoje = new Date();

    const numeroDoDia =
        hoje.getFullYear() * 10000 +
        (hoje.getMonth() + 1) * 100 +
        hoje.getDate();

    // Escolhe o versículo do dia
    const indice = numeroDoDia % versiculos.length;

    const versiculo = versiculos[indice];
     versiculoAtual = versiculo;

    // Atualiza o texto na tela
    const textoElemento = document.getElementById('versiculoDoDia');
    const referenciaElemento = document.getElementById('referenciaVersiculo');

    if (textoElemento) {
        textoElemento.textContent = versiculo.texto;
    }

    if (referenciaElemento) {
        referenciaElemento.textContent = versiculo.referencia;
    }
}

function abrirCompartilharVersiculo() {

    const modal = document.getElementById(
        'modalCompartilharVersiculo'
    );

    if (modal) {
        modal.classList.add('aberto');

        document.body.style.overflow = 'hidden';
    }
}


function fecharCompartilharVersiculo() {

    const modal = document.getElementById(
        'modalCompartilharVersiculo'
    );

    if (modal) {
        modal.classList.remove('aberto');

        document.body.style.overflow = '';
    }
}


  function selecionarTemplateVersiculo(numero) {

    if (!versiculoAtual) {
        carregarVersiculoDoDia();
    }

    console.log("Modelo escolhido:", numero);
    console.log("Versículo:", versiculoAtual.texto);
    console.log("Referência:", versiculoAtual.referencia);

    fecharCompartilharVersiculo();

    abrirPreviewVersiculo(numero);
}

function abrirPreviewVersiculo(numero) {

    const modal = document.getElementById(
        'modalPreviewVersiculo'
    );

    const texto = document.getElementById(
        'previewVersiculoTexto'
    );

    const referencia = document.getElementById(
        'previewVersiculoReferencia'
    );

    const arte = document.getElementById(
        'previewArteVersiculo'
    );

    if (!modal || !texto || !referencia || !arte) {
        console.error("Elementos da prévia não encontrados.");
        return;
    }

    texto.textContent = versiculoAtual.texto;
    referencia.textContent = versiculoAtual.referencia;

    // Remove templates anteriores
    arte.classList.remove(
        'preview-template-1',
        'preview-template-2',
        'preview-template-3'
    );

    // Aplica o template escolhido
    arte.classList.add(
        'preview-template-' + numero
    );

    modal.classList.add('aberto');

    document.body.style.overflow = 'hidden';
}

function fecharPreviewVersiculo() {

    const modal = document.getElementById(
        'modalPreviewVersiculo'
    );

    if (modal) {
        modal.classList.remove('aberto');

        document.body.style.overflow = '';
    }
}



// =====================================================
// CHAT AO VIVO — CARREGAR MENSAGENS
// =====================================================

async function carregarMensagensChat() {

    try {

        const token =
            localStorage.getItem("token") ||
            sessionStorage.getItem("token");

        if (!token) {
            console.log("CHAT: usuário não está logado.");
            return;
        }

        const resposta = await fetch(
            "/api/chat/mensagens",
            {
                method: "GET",

                headers: {
                    "Authorization": `Bearer ${token}`
                }
            }
        );

        const dados = await resposta.json();

        console.log("CHAT: resposta:", dados);

        if (!resposta.ok || !dados.sucesso) {

            console.error(
                "CHAT: erro ao carregar mensagens:",
                dados
            );

            return;
        }

        const container =
            document.getElementById("chatMensagens");

        if (!container) {

            console.error(
                "CHAT: elemento #chatMensagens não encontrado."
            );

            return;
        }

        container.innerHTML = "";

        dados.mensagens.forEach(mensagem => {

            const elemento =
                document.createElement("div");

            elemento.className = "chat-mensagem";

            elemento.innerHTML = `

                <div class="chat-avatar">

                    ${
                        mensagem.foto

                            ? `
                                <img
                                    src="${mensagem.foto}"
                                    alt="${mensagem.nome}"
                                >
                              `

                            : `
                                <i class="fas fa-user"></i>
                              `
                    }

                </div>

                <div class="chat-mensagem-corpo">

                    <div class="chat-mensagem-topo">

                        <strong>
                            ${mensagem.nome}
                        </strong>

                        <span>
                            agora
                        </span>

                    </div>

                    <p>
                        ${mensagem.texto}
                    </p>

                </div>

            `;

            container.appendChild(elemento);

        });

        container.scrollTop =
            container.scrollHeight;

    } catch (erro) {

        console.error(
            "CHAT: erro ao carregar mensagens:",
            erro
        );

    }
}

