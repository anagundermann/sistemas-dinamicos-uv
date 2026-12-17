/* Bienvenida y pantalla completa de Sistemas Dinámicos UV. Sin callbacks de Dash. */
(() => {
    'use strict';
    const KEY = 'sd:fullscreen:welcome:v1';
    const BUTTON_ID = 'lv-fullscreen-toggle';
    const root = document.documentElement;
    const supported = () => Boolean(document.fullscreenEnabled && root.requestFullscreen && document.exitFullscreen);
    const icon = (exit = false) => `<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="${exit ? 'M9 3v6H3m12-6v6h6M3 15h6v6m12-6h-6v6' : 'M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6'}"/></svg>`;
    let seen = false;
    try { seen = sessionStorage.getItem(KEY) === '1'; } catch (_) { /* storage may be blocked */ }
    function remember() {
        seen = true;
        try { sessionStorage.setItem(KEY, '1'); } catch (_) { /* session-local fallback */ }
    }
    function mount() {
        const header = document.getElementById('sd-fullscreen-slot');
        if (!header) return false;
        if (!supported() || document.getElementById(BUTTON_ID)) return true;
        const button = document.createElement('button');
        button.id = BUTTON_ID;
        button.className = 'lv-fs-toggle';
        button.type = 'button';
        const status = document.createElement('span');
        status.className = 'lv-fs-status';
        status.setAttribute('role', 'status');
        status.setAttribute('aria-live', 'polite');
        const actions = document.createElement('div');
        actions.className = 'lv-fs-actions';
        actions.append(button, status);
        header.append(actions);
        function sync() {
            const active = Boolean(document.fullscreenElement);
            const label = active ? 'Salir de pantalla completa' : 'Pantalla completa';
            button.innerHTML = icon(active);
            button.title = label;
            button.setAttribute('aria-label', label);
            button.setAttribute('aria-pressed', String(active));
            status.textContent = '';
        }
        sync();
        document.addEventListener('fullscreenchange', sync);
        button.addEventListener('click', async () => {
            try {
                if (document.fullscreenElement) await document.exitFullscreen();
                else await root.requestFullscreen();
            } catch (_) {
                status.textContent = 'No se pudo cambiar la pantalla completa. En un computador puedes usar F11.';
            }
        });
        if (seen || document.fullscreenElement || !window.HTMLDialogElement || !HTMLDialogElement.prototype.showModal) return true;
        const dialog = document.createElement('dialog');
        dialog.className = 'lv-fs-welcome';
        dialog.setAttribute('aria-labelledby', 'lv-fs-title');
        dialog.setAttribute('aria-describedby', 'lv-fs-description');
        dialog.innerHTML = `
            <button type="button" class="lv-fs-close" aria-label="Cerrar bienvenida" title="Cerrar bienvenida">&#215;</button>
            <div class="lv-fs-emblem">${icon()}</div>
            <p class="lv-fs-eyebrow">SISTEMAS DINÁMICOS UV</p>
            <h2 id="lv-fs-title">Una experiencia interactiva</h2>
            <p id="lv-fs-description">Explora los cuatro laboratorios interactivos en pantalla completa para aprovechar mejor el espacio de trabajo.</p>
            <div class="lv-fs-options">
                <button type="button" class="lv-fs-primary" autofocus>${icon()}<span>Explorar en pantalla completa</span></button>
                <button type="button" class="lv-fs-secondary">Continuar en el navegador</button>
            </div>
            <p class="lv-fs-hint">Presiona Esc para salir de pantalla completa.</p>
            <p class="lv-fs-error" role="status" aria-live="polite"></p>`;
        document.body.append(dialog);
        const primary = dialog.querySelector('.lv-fs-primary');
        const secondary = dialog.querySelector('.lv-fs-secondary');
        const error = dialog.querySelector('.lv-fs-error');
        dialog.addEventListener('close', () => {
            remember();
            dialog.remove();
            button.focus({ preventScroll: true });
        });
        const dismiss = () => { if (dialog.open) dialog.close(); };
        dialog.querySelector('.lv-fs-close').addEventListener('click', dismiss);
        secondary.addEventListener('click', dismiss);
        dialog.addEventListener('cancel', (event) => { event.preventDefault(); dismiss(); });
        primary.addEventListener('click', async () => {
            primary.disabled = true;
            try {
                // Must be called directly from the click (transient user activation).
                await root.requestFullscreen();
                dismiss();
            } catch (_) {
                error.textContent = 'El navegador no permitió activar la pantalla completa. Puedes continuar normalmente o usar F11 en un computador.';
                primary.disabled = false;
            }
        });
        try { dialog.showModal(); remember(); }
        catch (_) { dialog.remove(); }
        return true;
    }
    function init() {
        if (mount()) return;
        // Dash creates the header asynchronously. Stop observing once mounted.
        const observer = new MutationObserver(() => { if (mount()) observer.disconnect(); });
        observer.observe(document.body, { childList: true, subtree: true });
        if (mount()) observer.disconnect();
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
    else init();
})();
