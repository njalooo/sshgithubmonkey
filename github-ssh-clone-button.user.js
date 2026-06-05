// ==UserScript==
// @name         GitHub SSH Clone Tab
// @namespace    https://tampermonkey.net/
// @version      3.0.0
// @description  Restores an SSH tab in GitHub's green "Code" dropdown (git clone git@github.com:user/repo.git)
// @author       njalooo
// @match        https://github.com/*
// @grant        GM_setClipboard
// @run-at       document-idle
// ==/UserScript==

(function () {
    'use strict';

    const TAB_CLASS = 'tm-ssh-tab';

    // https://github.com/owner/repo.git -> git clone git@github.com:owner/repo.git
    function httpsToSshCommand(httpsUrl) {
        const m = httpsUrl.match(/^https?:\/\/github\.com\/([^/]+)\/(.+?)(?:\.git)?\/?$/i);
        if (!m) return null;
        return `git clone git@github.com:${m[1]}/${m[2]}.git`;
    }

    function tryInject() {
        // Stable anchors: the nav aria-label and the clone input id.
        const nav = document.querySelector('nav[aria-label="Remote URL selector"]');
        const input = document.getElementById('clone-with-https');
        if (!nav || !input) return;

        const ul = nav.querySelector('ul');
        if (!ul || ul.querySelector('.' + TAB_CLASS)) return;

        const httpsUrl = input.getAttribute('value') || input.value || '';
        const sshCommand = httpsToSshCommand(httpsUrl);
        if (!sshCommand) return;

        const template = ul.querySelector('li');
        if (!template) return;

        // Clone an existing tab <li> so styling matches exactly.
        const li = template.cloneNode(true);
        li.classList.add(TAB_CLASS);

        const anchor = li.querySelector('a');
        const label = li.querySelector('[data-component="text"]');
        if (!anchor || !label) return;

        anchor.setAttribute('href', '#');
        anchor.setAttribute('aria-label', 'Clone with SSH');
        anchor.removeAttribute('aria-current');
        label.textContent = 'SSH';
        label.setAttribute('data-content', 'SSH');

        // Selecting SSH puts the full clone command in the shared input;
        // GitHub's own copy button then copies that value.
        anchor.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            input.value = sshCommand;
            input.setAttribute('value', sshCommand);
            ul.querySelectorAll('a[aria-current]').forEach((a) => a.removeAttribute('aria-current'));
            anchor.setAttribute('aria-current', 'page');
            try { input.focus(); input.select(); } catch (_) {}
        });

        // Clicking the native HTTPS / GitHub CLI tabs deactivates SSH again
        // (GitHub rewrites the input value itself for those).
        ul.querySelectorAll('li:not(.' + TAB_CLASS + ') a').forEach((a) => {
            a.addEventListener('click', () => anchor.removeAttribute('aria-current'));
        });

        ul.appendChild(li);
    }

    // Dropdown is lazy-rendered; watch DOM and react when it opens.
    let debounce = null;
    new MutationObserver(() => {
        clearTimeout(debounce);
        debounce = setTimeout(tryInject, 100);
    }).observe(document.documentElement, { childList: true, subtree: true });

    document.addEventListener('click', () => setTimeout(tryInject, 200), true);
    tryInject();
})();
