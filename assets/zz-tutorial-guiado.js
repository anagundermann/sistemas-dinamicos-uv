
/* SISTEMAS DINAMICOS UV - TUTORIAL GUIADO
   Tarjeta movible por paso, resaltado de varios controles y regreso al inicio.
   Depredador-Presa: desplazamiento minimo y objetivos especificos.
*/
(function () {
    'use strict';

    var escenaActual = null;
    var claveAnterior = '';
    var pendientePosicion = false;
    var guiaEnfocada = false;
    var arrastre = null;
    var posiciones = {};
    // Nueva revision: las posiciones elegidas prevalecen sobre arrastres anteriores.
    var claveStorage = 'sd-guia-posiciones-v2';
    var navegacionPendiente = false;
    var temporizadorNavegacion = null;

    try {
        posiciones = JSON.parse(sessionStorage.getItem(claveStorage) || '{}') || {};
    } catch (error) {
        posiciones = {};
    }

    function limite(valor, maximo) {
        return Math.min(Math.max(0, valor), maximo);
    }

    function espacioTarjeta(tarjeta) {
        return {
            x: Math.max(0, window.innerWidth - tarjeta.offsetWidth),
            y: Math.max(0, window.innerHeight - tarjeta.offsetHeight)
        };
    }

    function colocarTarjeta(tarjeta, x, y) {
        var espacio = espacioTarjeta(tarjeta);
        tarjeta.classList.add('sd-guia-tarjeta-movil');
        tarjeta.style.left = limite(x, espacio.x) + 'px';
        tarjeta.style.top = limite(y, espacio.y) + 'px';
    }

    // Coordenadas relativas al espacio libre de la tarjeta y margenes
    // verticales relativos a la ventana. Pasos internos numerados desde cero.
    function posicionElegida(escena) {
        if (!escena || !escena.abierta) return null;
        var paso = Number(escena.paso);
        if (!Number.isInteger(paso) || paso < 0) return null;
        if (escena.pagina === 'pendulo_simple' && paso < 9) {
            return paso < 6 ? { x: 0.446, borde: 'bottom', margen: 0.03 }
                : { x: 0.972, borde: 'bottom', margen: 0.04 };
        }
        if (escena.pagina === 'pendulo_doble' && paso < 10) {
            return paso < 6 ? { x: 0.452, borde: 'bottom', margen: 0.04 }
                : { x: 0.985, borde: 'bottom', margen: 0.038 };
        }
        if (escena.pagina === 'depredador_presa') {
            if (paso === 0) return { x: 0.493, borde: 'top', margen: 0.011 };
            if (paso === 1) return { x: 0, borde: 'bottom', margen: 0 };
        }
        if (escena.pagina === 'sir' && paso === 2) {
            return { x: 0, borde: 'bottom', margen: 0 };
        }
        // Todos los demas pasos conservan su posicion original.
        return null;
    }

    function restaurarTarjeta() {
        var tarjeta = document.getElementById('sd-guia-tarjeta');
        if (!tarjeta) return;
        var guardada = posiciones[claveAnterior];
        var elegida = posicionElegida(escenaActual);
        if (escenaActual && escenaActual.abierta && guardada &&
            Number.isFinite(guardada.x) && Number.isFinite(guardada.y)) {
            var espacio = espacioTarjeta(tarjeta);
            colocarTarjeta(tarjeta, guardada.x * espacio.x, guardada.y * espacio.y);
        } else if (elegida) {
            var libre = espacioTarjeta(tarjeta);
            var margen = Math.min(libre.y, window.innerHeight * elegida.margen);
            colocarTarjeta(tarjeta, libre.x * elegida.x,
                elegida.borde === 'top' ? margen : libre.y - margen);
        } else {
            tarjeta.classList.remove('sd-guia-tarjeta-movil');
            tarjeta.style.removeProperty('left');
            tarjeta.style.removeProperty('top');
        }
    }

    function guardarTarjeta(tarjeta) {
        var espacio = espacioTarjeta(tarjeta);
        var rect = tarjeta.getBoundingClientRect();
        posiciones[claveAnterior] = {
            x: espacio.x ? limite(rect.left, espacio.x) / espacio.x : 0,
            y: espacio.y ? limite(rect.top, espacio.y) / espacio.y : 0
        };
        try {
            sessionStorage.setItem(claveStorage, JSON.stringify(posiciones));
        } catch (error) { /* La memoria de la pagina sigue disponible. */ }
    }

    function terminarArrastre(evento) {
        if (!arrastre || (evento && evento.pointerId !== arrastre.id)) return;
        var actual = arrastre;
        arrastre = null;
        actual.tarjeta.classList.remove('sd-guia-arrastrando');
        if (actual.cabecera.hasPointerCapture(actual.id)) {
            actual.cabecera.releasePointerCapture(actual.id);
        }
        if (actual.movido && actual.clave === claveAnterior) {
            guardarTarjeta(actual.tarjeta);
        }
    }

    document.addEventListener('pointerdown', function (evento) {
        if (!escenaActual || !escenaActual.abierta || arrastre ||
            !evento.isPrimary || evento.button !== 0) return;
        var origen = evento.target;
        if (!origen || !origen.closest || origen.closest('button, a, input')) return;
        var cabecera = origen.closest('.sd-guia-cabecera');
        var tarjeta = document.getElementById('sd-guia-tarjeta');
        if (!cabecera || !tarjeta || !tarjeta.contains(cabecera)) return;
        var rect = tarjeta.getBoundingClientRect();
        arrastre = {
            id: evento.pointerId, tarjeta: tarjeta, cabecera: cabecera,
            clave: claveAnterior, x: evento.clientX, y: evento.clientY,
            left: rect.left, top: rect.top, movido: false
        };
        cabecera.setPointerCapture(evento.pointerId);
        tarjeta.focus({ preventScroll: true });
        evento.preventDefault();
    });

    document.addEventListener('pointermove', function (evento) {
        if (!arrastre || evento.pointerId !== arrastre.id) return;
        var dx = evento.clientX - arrastre.x;
        var dy = evento.clientY - arrastre.y;
        if (!arrastre.movido && Math.hypot(dx, dy) < 3) return;
        arrastre.movido = true;
        arrastre.tarjeta.classList.add('sd-guia-arrastrando');
        colocarTarjeta(arrastre.tarjeta, arrastre.left + dx, arrastre.top + dy);
    });
    document.addEventListener('pointerup', terminarArrastre);
    document.addEventListener('pointercancel', terminarArrastre);
    document.addEventListener('lostpointercapture', terminarArrastre);

    function liberarNavegacion() {
        navegacionPendiente = false;
        clearTimeout(temporizadorNavegacion);
    }

    // Solo Depredador-Presa: no agregar espacio al documento ni centrar
    // controles que ya estan visibles. Respetar la cabecera fija.
    function moverDepredador(objetivo) {
        // La pestana lateral es fija: desplazar la pagina no la mueve.
        if (Number(escenaActual.paso) === 4) return;

        var r = objetivo.rect;
        var cabecera = document.querySelector('.sd-encabezado');
        var superior = cabecera
            ? Math.max(12, cabecera.getBoundingClientRect().bottom + 8)
            : 12;
        var inferior = window.innerHeight - 8;
        if (inferior <= superior) return;

        var delta = 0;
        if (r.bottom - r.top > inferior - superior) {
            // Si el objetivo no cabe completo, mostrar su comienzo sin
            // desplazarlo si ya ocupa toda la zona util de la pantalla.
            if (r.top > superior || r.bottom < inferior) delta = r.top - superior;
        } else if (r.top < superior) {
            delta = r.top - superior;
        } else if (r.bottom > inferior) {
            delta = r.bottom - inferior;
        }

        if (Math.abs(delta) > 2) {
            var scroll = document.scrollingElement || document.documentElement;
            var maximo = Math.max(0, scroll.scrollHeight - scroll.clientHeight);
            var destino = limite(scroll.scrollTop + delta, maximo);
            if (Math.abs(destino - scroll.scrollTop) > 2) {
                window.scrollTo({ top: destino, behavior: 'smooth' });
            }
        }
    }

    function obtenerObjetivo() {
        if (!escenaActual || !escenaActual.objetivo) return null;

        var elementos;

        try {
            elementos = document.querySelectorAll(escenaActual.objetivo);
        } catch (error) {
            return null;
        }

        var visibles = Array.from(elementos).map(function (elemento) {
            return {
                elemento: elemento,
                rect: elemento.getBoundingClientRect()
            };
        }).filter(function (dato) {
            return dato.rect.width >= 5 && dato.rect.height >= 5;
        });

        if (!visibles.length) return null;

        return {
            elemento: visibles[0].elemento,
            multiple: visibles.length > 1,
            rect: {
                left: Math.min.apply(null, visibles.map(function (e) {
                    return e.rect.left;
                })),
                top: Math.min.apply(null, visibles.map(function (e) {
                    return e.rect.top;
                })),
                right: Math.max.apply(null, visibles.map(function (e) {
                    return e.rect.right;
                })),
                bottom: Math.max.apply(null, visibles.map(function (e) {
                    return e.rect.bottom;
                }))
            }
        };
    }

    function posicionar() {
        pendientePosicion = false;

        var marco = document.getElementById('sd-guia-resalte');
        var tarjeta = document.getElementById('sd-guia-tarjeta');

        if (!marco || !tarjeta) return;

        if (!escenaActual || !escenaActual.abierta) {
            marco.style.display = 'none';
            tarjeta.classList.remove('sd-guia-tarjeta-arriba');
            return;
        }

        tarjeta.classList.add('sd-guia-tarjeta-arriba');

        var objetivo = obtenerObjetivo();

        if (!objetivo) {
            marco.style.display = 'none';
            return;
        }

        var r = objetivo.rect;
        var izq = Math.max(4, r.left - 7);
        var sup = Math.max(4, r.top - 7);
        var der = Math.min(window.innerWidth - 4, r.right + 7);
        var inf = Math.min(window.innerHeight - 4, r.bottom + 7);

        if (der <= izq || inf <= sup) {
            marco.style.display = 'none';
            return;
        }

        marco.style.display = 'block';
        marco.style.left = izq + 'px';
        marco.style.top = sup + 'px';
        marco.style.width = (der - izq) + 'px';
        marco.style.height = (inf - sup) + 'px';
    }

    function solicitarPosicion() {
        if (pendientePosicion) return;

        pendientePosicion = true;
        requestAnimationFrame(posicionar);
    }

    function moverAlObjetivo(clave) {
        if (
            !escenaActual ||
            !escenaActual.abierta ||
            clave !== claveAnterior
        ) return;

        var objetivo = obtenerObjetivo();
        if (!objetivo) return;

        var r = objetivo.rect;
        if (escenaActual.pagina === 'depredador_presa') {
            moverDepredador(objetivo);
        } else if (
            r.bottom > window.innerHeight - 24 ||
            r.top < 20
        ) {
            if (objetivo.multiple) {
                var altura = r.bottom - r.top;

                var diferencia = altura > window.innerHeight - 48
                    ? r.top - 30
                    : (r.top + r.bottom) / 2 - window.innerHeight / 2;

                window.scrollBy({
                    top: diferencia,
                    behavior: 'smooth'
                });

            } else {
                objetivo.elemento.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center',
                    inline: 'nearest'
                });
            }
        }

        solicitarPosicion();
    }

    function actualizar(escena) {
        terminarArrastre();
        liberarNavegacion();
        escenaActual = escena || null;

        var tarjeta = document.getElementById('sd-guia-tarjeta');
        var overlay = document.getElementById('sd-guia-overlay');

        var pendulo = Boolean(
            escenaActual && escenaActual.abierta &&
            (
                escenaActual.pagina === 'pendulo_simple' ||
                escenaActual.pagina === 'pendulo_doble'
            )
        );

        if (overlay) {
            overlay.classList.toggle('sd-guia-explorable', pendulo);
        }

        if (tarjeta) {
            var cabecera = tarjeta.querySelector('.sd-guia-cabecera');
            if (cabecera) cabecera.title = 'Arrastra esta cabecera para mover la tarjeta';
            tarjeta.classList.toggle(
                'sd-guia-tarjeta-extendida',
                pendulo
            );

            tarjeta.setAttribute(
                'aria-modal',
                pendulo ? 'false' : 'true'
            );

            tarjeta.setAttribute(
                'role',
                pendulo ? 'region' : 'dialog'
            );
        }


        if (!escenaActual || !escenaActual.abierta) {
            claveAnterior = '';
            guiaEnfocada = false;
            restaurarTarjeta();
            solicitarPosicion();
            return;
        }

        if (tarjeta) {
            tarjeta.classList.add('sd-guia-tarjeta-arriba');
        }

        var clave = String(escenaActual.pagina) + ':' +
            String(escenaActual.paso);

        if (clave !== claveAnterior) {
            claveAnterior = clave;
            restaurarTarjeta();
            requestAnimationFrame(function () {
                if (clave === claveAnterior && !arrastre) restaurarTarjeta();
            });

            setTimeout(function () {
                moverAlObjetivo(clave);
            }, 200);
        }

        if (!guiaEnfocada) {
            guiaEnfocada = true;

            setTimeout(function () {
                var panel = document.getElementById(
                    'sd-guia-tarjeta'
                );

                var capa = document.getElementById(
                    'sd-guia-overlay'
                );

                if (
                    panel &&
                    capa &&
                    capa.classList.contains('sd-guia-visible')
                ) {
                    panel.focus({ preventScroll: true });
                }
            }, 180);
        }

        solicitarPosicion();
        setTimeout(solicitarPosicion, 120);
        setTimeout(solicitarPosicion, 350);
        setTimeout(solicitarPosicion, 700);
    }

    // ========================================================
    // REGRESAR AL INICIO AL FINALIZAR LA GUIA
    // ========================================================

    function regresarAlInicio() {
        setTimeout(function () {
            var inicio = Date.now();
            var scroll = document.scrollingElement || document.documentElement;

            window.scrollTo({ top: 0, left: 0, behavior: 'smooth' });

            function revisar() {
                if (scroll.scrollTop <= 3 || Date.now() - inicio > 1400) {
                    if (scroll.scrollTop > 3) window.scrollTo(0, 0);
                    solicitarPosicion();
                    return;
                }
                requestAnimationFrame(revisar);
            }
            requestAnimationFrame(revisar);
        }, 200);
    }

    window.addEventListener('resize', function () {
        terminarArrastre();
        restaurarTarjeta();
        solicitarPosicion();
    }, { passive: true });

    window.addEventListener('scroll', solicitarPosicion, {
        passive: true,
        capture: true
    });

    document.addEventListener('keydown', function (evento) {
        if (!escenaActual || !escenaActual.abierta || evento.defaultPrevented) return;
        if (evento.key === 'Escape') {
            var cerrar = document.getElementById('sd-guia-cerrar');
            if (cerrar) {
                evento.preventDefault();
                cerrar.click();
            }
            return;
        }
        if (evento.key !== 'ArrowLeft' && evento.key !== 'ArrowRight') return;
        if (evento.altKey || evento.ctrlKey || evento.metaKey || evento.shiftKey ||
            evento.isComposing) return;
        var origen = evento.target;
        // No robar las flechas de sliders, entradas o controles de los experimentos.
        if (origen && origen.closest && origen.closest(
            'input, textarea, select, [contenteditable]:not([contenteditable="false"]), ' +
            '[role="slider"], [role="spinbutton"], [role="combobox"], [role="listbox"], ' +
            '[role="tab"], [role="radio"], [role="option"]'
        )) return;
        if (origen && origen.closest && origen.closest('.js-plotly-plot')) return;
        var boton = document.getElementById(evento.key === 'ArrowLeft'
            ? 'sd-guia-anterior' : 'sd-guia-siguiente');
        if (!boton) return;
        evento.preventDefault();
        if (evento.repeat || navegacionPendiente || boton.disabled) return;
        navegacionPendiente = true;
        temporizadorNavegacion = setTimeout(liberarNavegacion, 1500);
        boton.click();
    });

    // ========================================================
    // FINALIZAR GUIA
    // ========================================================

    document.addEventListener('click', function (evento) {
        var origen = evento.target;

        var boton = origen && origen.closest
            ? origen.closest('button')
            : null;

        var tarjeta = document.getElementById(
            'sd-guia-tarjeta'
        );

        if (
            !boton ||
            !tarjeta ||
            !tarjeta.contains(boton)
        ) return;

        var texto = (boton.textContent || '')
            .replace(/\s+/g, ' ')
            .trim();

        if (!/^finalizar\b/i.test(texto)) return;

        regresarAlInicio();

    }, true);

    window.SDTutorial = {
        actualizar: actualizar,
        // Exportacion opcional para documentar las posiciones, sin alterar la interfaz.
        posiciones: function () { return JSON.parse(JSON.stringify(posiciones)); }
    };
})();
