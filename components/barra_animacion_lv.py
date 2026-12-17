"""Barra compacta y animacion sincronizada de Lotka-Volterra.
Solo usa Dash, dash-bootstrap-components, numpy y el modelo ya existente.
La pagina principal mantiene sus graficos, sus estilos y sus callbacks.
Agrega dos marcadores sincronizados que siguen el cursor del mouse o el Play.
Los calculos y la preparacion de datos permanecen en Python.
La reproduccion y la exploracion se registran como callbacks del navegador.
"""

import dash_bootstrap_components as dbc
import numpy as np
from dash import ClientsideFunction, Input, Output, State, dcc, html

# A 1x, 120 cuadros cada 140 ms: aproximadamente 17 segundos.
NUM_FOTOGRAMAS = 120
INTERVALO_BASE_MS = 140
VELOCIDADES = {"0.5": 0.5, "1": 1.0, "1.5": 1.5, "2": 2.0, "4": 4.0, "6": 6.0}
ID_PLAY = "lv-animacion-play"
ID_PAUSA = "lv-animacion-pausa"
ID_REINICIAR = "lv-animacion-reiniciar"
ID_VELOCIDAD = "lv-animacion-velocidad"
ID_RELOJ = "lv-animacion-reloj"
ID_DATOS = "lv-animacion-datos"
CONTROLES_PARAMETROS = (
    "lv-alpha",
    "lv-beta",
    "lv-gamma",
    "lv-delta",
    "lv-presas-0",
    "lv-depredadores-0",
)


def crear_barra_animacion():
    """Botones operativos, conservando las clases CSS de la vista previa."""
    return html.Div(
        className="lv-animacion-vista",
        children=[
            html.Span("Animación", className="lv-animacion-titulo"),
            html.Div(
                className="lv-animacion-fila",
                children=[
                    html.Button(
                        "▶",
                        id=ID_PLAY,
                        n_clicks=0,
                        type="button",
                        className="lv-animacion-boton",
                        title="Reproducir los dos gráficos",
                        **{"aria-label": "Reproducir animación"},
                    ),
                    html.Button(
                        "❚❚",
                        id=ID_PAUSA,
                        n_clicks=0,
                        type="button",
                        className="lv-animacion-boton",
                        title="Pausar la animación",
                        **{"aria-label": "Pausar animación"},
                    ),
                    html.Button(
                        "↺",
                        id=ID_REINICIAR,
                        n_clicks=0,
                        type="button",
                        className="lv-animacion-boton",
                        title="Volver al inicio y pausar",
                        **{"aria-label": "Reiniciar animación"},
                    ),
                    dbc.Select(
                        id=ID_VELOCIDAD,
                        class_name="lv-animacion-select",
                        value="1",
                        options=[
                            {"label": "0.5×", "value": "0.5"},
                            {"label": "1×", "value": "1"},
                            {"label": "1.5×", "value": "1.5"},
                            {"label": "2×", "value": "2"},
                            {"label": "4×", "value": "4"},
                            {"label": "6×", "value": "6"},
                        ],
                        size="sm",
                    ),
                ],
            ),
            dcc.Interval(
                id=ID_RELOJ,
                interval=INTERVALO_BASE_MS,
                n_intervals=0,
                max_intervals=-1,
                disabled=True,
            ),
            dcc.Store(id=ID_DATOS, data=None, storage_type="memory"),
            dcc.Store(id="lv-animacion-figuras", storage_type="memory"),
            dcc.Store(id="lv-animacion-estado", storage_type="memory"),
        ],
    )


def crear_barra_animacion_vista_previa():
    """Nombre compatible con la importacion ya instalada (ahora operativo)."""
    return crear_barra_animacion()


def _intervalo(velocidad):
    return round(INTERVALO_BASE_MS / VELOCIDADES.get(str(velocidad), 1.0))


def preparar_datos_animacion(tiempo, presas, depredadores):
    """Prepara los fotogramas y los rangos a partir de UNA solucion existente.

    La integracion con solve_ivp se realiza solo en actualizar_laboratorio.
    El margen del 10 % depende de la amplitud completa de cada poblacion.
    """
    tiempo = np.asarray(tiempo, dtype=float)
    presas = np.asarray(presas, dtype=float)
    depredadores = np.asarray(depredadores, dtype=float)

    if not (
        tiempo.ndim == presas.ndim == depredadores.ndim == 1
        and len(tiempo) >= 2
        and len(tiempo) == len(presas) == len(depredadores)
        and np.all(np.diff(tiempo) > 0)
    ):
        raise ValueError(
            "La simulacion debe devolver series de igual longitud y tiempos crecientes."
        )
    if not (
        np.isfinite(tiempo).all()
        and np.isfinite(presas).all()
        and np.isfinite(depredadores).all()
    ):
        raise ValueError("La simulacion contiene valores no finitos.")

    # Una sola solucion, con dos resoluciones de visualizacion.
    tiempos_fotogramas = np.linspace(tiempo[0], tiempo[-1], NUM_FOTOGRAMAS)
    presas_fotogramas = np.interp(tiempos_fotogramas, tiempo, presas)
    depredadores_fotogramas = np.interp(tiempos_fotogramas, tiempo, depredadores)

    tiempos_curva = np.linspace(tiempo[0], tiempo[-1], 401)
    presas_curva = np.interp(tiempos_curva, tiempo, presas)
    depredadores_curva = np.interp(tiempos_curva, tiempo, depredadores)

    # Un margen del 10 % sobre el recorrido total observado en la solucion.
    def rango_poblacion(valores):
        minimo = float(np.min(valores))
        maximo = float(np.max(valores))
        amplitud = maximo - minimo
        margen = 0.10 * amplitud if amplitud > 0 else max(1.0, 0.10 * abs(maximo))
        # Solo es un margen del eje: no modifica los datos del modelo.
        # Se permite un limite visual negativo para separar la curva del borde.
        return [minimo - margen, maximo + margen]

    poblaciones_juntas = np.concatenate((presas, depredadores))
    duracion = float(tiempo[-1] - tiempo[0])
    return {
        # Se conserva la solucion original de 801 muestras como fuente comun.
        "tiempo_completo": tiempo.tolist(),
        "presas_completas": presas.tolist(),
        "depredadores_completos": depredadores.tolist(),
        "t": tiempos_fotogramas.tolist(),
        "x": presas_fotogramas.tolist(),
        "y": depredadores_fotogramas.tolist(),
        "t_curva": tiempos_curva.tolist(),
        "x_curva": presas_curva.tolist(),
        "y_curva": depredadores_curva.tolist(),
        # Dejar un 10 % antes de t=0 y despues de t=40.
        # Asi la linea t=0 se separa de los numeros del eje vertical.
        "rango_t": [
            float(tiempo[0]) - 0.10 * duracion,
            float(tiempo[-1]) + 0.10 * duracion,
        ],
        "rango_poblacion": rango_poblacion(poblaciones_juntas),
        "rango_x_fases": rango_poblacion(presas),
        "rango_y_fases": rango_poblacion(depredadores),
    }


def crear_formas_guia(t, x, y, datos, activa):
    """Genera guias sincronizadas sin alterar limites ni datos numericos.

    La guia temporal sigue t. Las proyecciones del plano de fases
    llegan al borde inferior e izquierdo del area de dibujo.
    """
    if not activa or not datos:
        return [], []

    t, x, y = float(t), float(x), float(y)
    x_min = float(datos["rango_x_fases"][0])
    y_min = float(datos["rango_y_fases"][0])
    estilo = {"color": "rgba(100, 116, 139, 0.75)", "width": 1.5, "dash": "dot"}

    guia_tiempo = [
        {
            "type": "line",
            "xref": "x",
            "yref": "paper",
            "x0": t,
            "x1": t,
            "y0": 0,
            "y1": 1,
            "line": estilo,
            "layer": "above",
        }
    ]
    guias_fases = [
        {
            "type": "line",
            "xref": "x",
            "yref": "y",
            "x0": x_min,
            "x1": x,
            "y0": y,
            "y1": y,
            "line": estilo,
            "layer": "below",
        },
        {
            "type": "line",
            "xref": "x",
            "yref": "y",
            "x0": x,
            "x1": x,
            "y0": y_min,
            "y1": y,
            "line": estilo,
            "layer": "below",
        },
    ]
    return guia_tiempo, guias_fases


def crear_anotaciones_guia(x, y, datos, activa):
    """Muestra las coordenadas de la proyeccion dentro del plano de fases.

    Las etiquetas viven dentro del area del grafico, sin afectar escalas,
    leyendas, titulos o margenes. Se eliminan junto con la Guia.
    """
    if not activa or not datos:
        return []

    x = float(x)
    y = float(y)
    x_min, x_max = map(float, datos["rango_x_fases"])
    y_min, y_max = map(float, datos["rango_y_fases"])
    fraccion_x = (x - x_min) / max(x_max - x_min, 1e-12)
    fraccion_y = (y - y_min) / max(y_max - y_min, 1e-12)

    # Para estados proximos al borde, abrir las etiquetas hacia el interior.
    ancla_x = (
        "left" if fraccion_x < 0.10 else "right" if fraccion_x > 0.90 else "center"
    )
    desplazamiento_x = 5 if ancla_x == "left" else -5 if ancla_x == "right" else 0
    cerca_arriba = fraccion_y > 0.88

    estilo = {
        "showarrow": False,
        "font": {"family": "Arial, sans-serif", "size": 11, "color": "#334155"},
        "bgcolor": "rgba(243, 246, 250, 0.97)",
        "bordercolor": "rgba(203, 213, 225, 0.90)",
        "borderwidth": 1,
        "borderpad": 3,
        "captureevents": False,
    }
    return [
        {
            **estilo,
            "text": f"{x:.1f}",
            "xref": "x",
            "yref": "paper",
            "x": x,
            "y": 0,
            "xanchor": ancla_x,
            "yanchor": "bottom",
            "xshift": desplazamiento_x,
            "yshift": 6,
        },
        {
            **estilo,
            "text": f"{y:.1f}",
            "xref": "paper",
            "yref": "y",
            "x": 0,
            "y": y,
            "xanchor": "left",
            "yanchor": "top" if cerca_arriba else "bottom",
            "xshift": 7,
            "yshift": -4 if cerca_arriba else 4,
        },
    ]


def registrar_callbacks_animacion(app):
    """Un solo propietario de las figuras y el reloj, en el navegador."""
    app.clientside_callback(
        ClientsideFunction(namespace="lv_animacion", function_name="actualizar"),
        Output("lv-grafico-tiempo", "figure"),
        Output("lv-grafico-fases", "figure"),
        Output("lv-estado-tiempo", "children"),
        Output("lv-estado-presas", "children"),
        Output("lv-estado-depredadores", "children"),
        Output(ID_RELOJ, "disabled"),
        Output(ID_RELOJ, "interval"),
        Output("lv-animacion-estado", "data"),
        Output("lv-extremo-etiqueta", "children"),
        Output("lv-extremo-etiqueta", "style"),
        Input(ID_DATOS, "data"),
        Input("lv-animacion-figuras", "data"),
        Input(ID_RELOJ, "n_intervals"),
        Input(ID_PLAY, "n_clicks"),
        Input(ID_PAUSA, "n_clicks"),
        Input(ID_REINICIAR, "n_clicks"),
        Input(ID_VELOCIDAD, "value"),
        Input("lv-guia-vertical", "value"),
        Input("lv-grafico-tiempo", "hoverData"),
        Input("lv-grafico-tiempo", "clickData"),
        State("lv-animacion-estado", "data"),
    )
