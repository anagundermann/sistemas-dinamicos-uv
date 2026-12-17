/* Reproduccion local de Lotka–Volterra. No integra ni aproxima las EDO:
 * consume las mismas muestras preparadas por Python. Un unico callback
 * controla reloj, figuras, cursor, guias y seleccion de extremos. */
(function () {
    'use strict';
    const baseMs = 140;
    const no = () => window.dash_clientside.no_update;
    const sinCambios = () => Array(10).fill(no());
    const punto = (d, i, completo = false) => completo
        ? [d.tiempo_completo[i], d.presas_completas[i], d.depredadores_completos[i]]
        : [d.t[i], d.x[i], d.y[i]];
    const formato = n => Number(n).toFixed(1);
    const velocidadValida = v => [0.5, 1, 1.5, 2, 4, 6].includes(Number(v)) ? Number(v) : 1;
    const intervalo = v => Math.max(40, Math.round(baseMs / v));

    function guias(t, x, y, d, activa) {
        if (!activa) return [[], [], []];
        const linea = {color:'rgba(100, 116, 139, 0.75)', width:1.5, dash:'dot'};
        const forma = (xref, yref, x0, x1, y0, y1, layer) =>
            ({type:'line', xref, yref, x0, x1, y0, y1, line:linea, layer});
        const [xmin, xmax] = d.rango_x_fases, [ymin, ymax] = d.rango_y_fases;
        const fx = (x-xmin)/Math.max(xmax-xmin, 1e-12), fy = (y-ymin)/Math.max(ymax-ymin, 1e-12);
        const xa = fx < 0.10 ? 'left' : fx > 0.90 ? 'right' : 'center';
        const arriba = fy > 0.88;
        const estilo = {showarrow:false, font:{family:'Arial, sans-serif',size:11,color:'#334155'},
            bgcolor:'rgba(243, 246, 250, 0.97)',bordercolor:'rgba(203, 213, 225, 0.90)',
            borderwidth:1,borderpad:3,captureevents:false};
        return [[forma('x','paper',t,t,0,1,'above')],
            [forma('x','y',xmin,x,y,y,'below'),forma('x','y',x,x,ymin,y,'below')],
            [{...estilo,text:formato(x),xref:'x',yref:'paper',x,y:0,xanchor:xa,yanchor:'bottom',
                xshift:xa==='left'?5:xa==='right'?-5:0,yshift:6},
             {...estilo,text:formato(y),xref:'paper',yref:'y',x:0,y,xanchor:'left',
                yanchor:arriba?'top':'bottom',xshift:7,yshift:arriba?-4:4}]];
    }
    function indiceCercano(a,t) {
        let lo=0, hi=a.length-1;
        while(lo<hi){const mid=(lo+hi)>>1;if(a[mid]<t)lo=mid+1;else hi=mid;}
        return lo>0 && Math.abs(a[lo-1]-t)<=Math.abs(a[lo]-t) ? lo-1:lo;
    }
    function cursorHover(h,d,s) {
        const ps=(h&&h.points)||[];
        const p=ps.find(q=>[0,1].includes(q.curveNumber)&&Number.isFinite(Number(q.x)));
        if(!p)return null;
        const completo=s.modo==='completo';
        const ts=completo?d.tiempo_completo:d.t;
        const limite=completo?ts.length-1:Math.floor(s.pos);
        const i=indiceCercano(ts,Number(p.x));
        if(i>limite)return null;
        return punto(d,i,completo);
    }
    function extremo(c,d,s,guia) {
        if(!guia||!['completo','terminado'].includes(s.modo))return null;
        for(const p of ((c&&c.points)||[])) {
            if(![4,5].includes(p.curveNumber)||!Array.isArray(p.customdata))continue;
            const i=Number(p.customdata[1]);
            if(!Number.isInteger(i)||i<0||i>=d.tiempo_completo.length)continue;
            const poblacion=p.curveNumber===4?'presas':'depredadores';
            if(s.seleccion&&s.seleccion.indice===i&&s.seleccion.poblacion===poblacion)return null;
            return {indice:i,poblacion,tipo:String(p.customdata[0]),punto:punto(d,i,true)};
        }
        return null;
    }
    function figuras(b,d,s,guia) {
        const temporal={...b.tiempo,data:b.tiempo.data.map(q=>({...q})),layout:{...b.tiempo.layout}};
        const fases={...b.fases,data:b.fases.data.map(q=>({...q})),layout:{...b.fases.layout}};
        const completo=s.modo==='completo';
        const n=Math.min(d.t.length-1,Math.max(0,Math.floor(s.pos)));
        if(!completo){
            const t=d.t[n];
            temporal.data[0].x=d.t.slice(0,n+1); temporal.data[0].y=d.x.slice(0,n+1);
            temporal.data[1].x=d.t.slice(0,n+1); temporal.data[1].y=d.y.slice(0,n+1);
            let hasta=0; while(hasta<d.t_curva.length&&d.t_curva[hasta]<=t)hasta++;
            const x=d.x_curva.slice(0,hasta), y=d.y_curva.slice(0,hasta);
            if(!hasta||Math.abs(d.t_curva[hasta-1]-t)>1e-10){x.push(d.x[n]);y.push(d.y[n]);}
            fases.data[0].x=x; fases.data[0].y=y;
        }
        const [t,x,y]=s.cursor||punto(d,n);
        Object.assign(temporal.data[2],{x:[t],y:[x],visible:false});
        Object.assign(temporal.data[3],{x:[t],y:[y],visible:false});
        const extremos=Boolean(guia&&(completo||s.modo==='terminado'));
        temporal.data[4].visible=extremos; temporal.data[5].visible=extremos;
        temporal.layout.hovermode=guia?'x':'closest';
        if(s.marcador)fases.data.push({type:'scatter',mode:'markers',showlegend:true,name:'Estado actual',
            x:[x],y:[y],marker:{size:12,color:'#C0267D',line:{color:'#FFFFFF',width:2}},hoverinfo:'skip'});
        const [gt,gf,an]=guias(t,x,y,d,guia);
        temporal.layout.shapes=gt; fases.layout.shapes=gf; fases.layout.annotations=an;
        return [temporal,fases,'t = '+formato(t),formato(x),formato(y)];
    }
    function avanzar(s,d,ahora) {
        if(s.modo!=='reproduciendo')return;
        s.pos=Math.min(d.t.length-1,s.pos+Math.max(0,ahora-s.stamp)*s.vel/baseMs);
        s.stamp=ahora; s.cursor=punto(d,Math.floor(s.pos));s.marcador=true;
        if(s.pos>=d.t.length-1)s.modo='terminado';
    }
    function actualizar(d,b,tick,play,pausa,reset,vel,guia,hover,click,anterior) {
        if(!d||!d.t||d.t.length<2||!b||!b.tiempo||!b.fases)return sinCambios();
        const cambios=new Set((window.dash_clientside.callback_context.triggered||[]).map(p=>p.prop_id));
        const cambio=id=>cambios.has(id);
        const ahora=performance.now(), v=velocidadValida(vel);
        const nueva=!anterior||cambio('lv-animacion-datos.data')||cambio('lv-animacion-figuras.data');
        let s=nueva?{modo:'completo',pos:0,stamp:ahora,vel:v,cursor:punto(d,0),marcador:false,seleccion:null}:{...anterior};
        let redibujar=true;
        if(!nueva){
            const antes=s.modo, anteriorFotograma=Math.floor(s.pos);
            if(cambio('lv-animacion-reiniciar.n_clicks')){
                Object.assign(s,{modo:'pausado',pos:0,stamp:ahora,cursor:punto(d,0),marcador:true,seleccion:null});
            }else if(cambio('lv-animacion-play.n_clicks')){
                avanzar(s,d,ahora);
                if(s.modo==='completo'||s.modo==='terminado'){s.pos=0;s.cursor=punto(d,0);}
                s.modo='reproduciendo';s.stamp=ahora;s.marcador=true;s.seleccion=null;
                s.cursor=punto(d,Math.floor(s.pos));
            }else if(cambio('lv-animacion-pausa.n_clicks')){
                avanzar(s,d,ahora);
                if(antes==='reproduciendo'&&s.modo!=='terminado')s.modo='pausado';
                else if(antes==='pausado'){s.modo='reproduciendo';s.stamp=ahora;}
                else if(antes==='completo'||antes==='terminado')return sinCambios();
            }else if(cambio('lv-animacion-velocidad.value')){
                avanzar(s,d,ahora);
            }else if(cambio('lv-guia-vertical.value')){
                s.seleccion=null;avanzar(s,d,ahora);
            }else if(cambio('lv-grafico-tiempo.clickData')){
                if(s.modo==='reproduciendo')return sinCambios();
                s.seleccion=extremo(click,d,s,guia);
                if(s.seleccion){s.cursor=s.seleccion.punto;s.marcador=true;}
            }else if(cambio('lv-animacion-reloj.n_intervals')&&s.modo==='reproduciendo'){
                avanzar(s,d,ahora);
                redibujar=Math.floor(s.pos)!==anteriorFotograma||s.modo!==antes;
            }else if(cambio('lv-grafico-tiempo.hoverData')){
                if(s.modo==='reproduciendo'||s.seleccion)return sinCambios();
                const p=cursorHover(hover,d,s);if(!p)return sinCambios();
                if(s.marcador&&s.cursor&&p.every((val,i)=>val===s.cursor[i]))return sinCambios();
                s.cursor=p;s.marcador=true;
            }else return sinCambios();
        }
        s.vel=v;
        const etiqueta=s.seleccion&&guia?s.seleccion:null;
        const firma=etiqueta?`${etiqueta.poblacion}:${etiqueta.indice}`:'';
        const firmaAnterior=anterior&&anterior.seleccion?`${anterior.seleccion.poblacion}:${anterior.seleccion.indice}`:'';
        let label=no(),style=no();
        if(nueva||firma!==firmaAnterior||cambio('lv-guia-vertical.value')){
            label=etiqueta?[{namespace:'dash_html_components',type:'Span',props:{children:etiqueta.tipo.startsWith('Máximo')?'▲':'▼',style:{color:etiqueta.poblacion==='presas'?'#0D9488':'#7C3AED'}}},
                ` ${etiqueta.tipo} de ${etiqueta.poblacion} · t = ${formato(etiqueta.punto[0])}`]:'';
            style={display:etiqueta?'inline-flex':'none'};
        }
        const detenido=s.modo!=='reproduciendo';
        const disabled=nueva||!anterior||detenido!==(anterior.modo!=='reproduciendo')?detenido:no();
        const ms=nueva||!anterior||v!==anterior.vel?intervalo(v):no();
        return [...(redibujar?figuras(b,d,s,guia):Array(5).fill(no())),disabled,ms,s,label,style];
    }
    window.dash_clientside=Object.assign({},window.dash_clientside,{lv_animacion:{actualizar}});
})();
