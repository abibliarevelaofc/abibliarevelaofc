

/* =====================================================
   PROJETOR HOLOGRÁFICO — CONTROLE DAS PROJEÇÕES
===================================================== */

(() => {
    "use strict";

    const projetor = document.getElementById("comunidadeCarrossel");

    if (!projetor) return;

    const slides = [...projetor.querySelectorAll(".projetor-slide")];

    const indicadores = [
        ...projetor.querySelectorAll(".projetor-indicadores button")
    ];

    const anterior = projetor.querySelector(".projetor-anterior");
    const proximo = projetor.querySelector(".projetor-proximo");

    if (!slides.length) return;

    let indiceAtual = 0;
    let temporizador = null;

    // 10 segundos de exibição para cada projeção
    const TEMPO_PROJECAO = 10000;

    function mostrarProjecao(indice) {

        indiceAtual = (indice + slides.length) % slides.length;

        slides.forEach((slide, i) => {
            slide.classList.toggle("ativo", i === indiceAtual);
        });

        indicadores.forEach((botao, i) => {
            botao.classList.toggle("ativo", i === indiceAtual);
        });

    }

    function proximaProjecao() {
        mostrarProjecao(indiceAtual + 1);
    }

    function projecaoAnterior() {
        mostrarProjecao(indiceAtual - 1);
    }

    function iniciarAutomatico() {

        pararAutomatico();

        temporizador = setInterval(() => {
            proximaProjecao();
        }, TEMPO_PROJECAO);

    }

    function pararAutomatico() {

        if (temporizador !== null) {
            clearInterval(temporizador);
            temporizador = null;
        }

    }

    proximo?.addEventListener("click", () => {
        proximaProjecao();
        iniciarAutomatico();
    });

    anterior?.addEventListener("click", () => {
        projecaoAnterior();
        iniciarAutomatico();
    });

    indicadores.forEach((botao, i) => {

        botao.addEventListener("click", () => {
            mostrarProjecao(i);
            iniciarAutomatico();
        });

    });

    projetor.addEventListener("mouseenter", pararAutomatico);
    projetor.addEventListener("mouseleave", iniciarAutomatico);

    mostrarProjecao(0);
    iniciarAutomatico();

})();
