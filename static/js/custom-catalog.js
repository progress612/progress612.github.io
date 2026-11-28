/**
 * [CUSTOM JS] Hover Auto-Show/Hide Post Catalog (TOC) Drawer
 *
 * Loaded via hugo.toml [params].custom_js — zero edits to upstream
 * themes/hugo-theme-cleanwhite/layouts/single.html or footer.html.
 */
(function () {
    document.addEventListener('DOMContentLoaded', function () {
        var catalogContainer = document.querySelector('.catalog-container');
        var sideCatalog = document.querySelector('.side-catalog');
        var catalogBody = document.querySelector('.catalog-body');

        if (!catalogContainer || !sideCatalog || !catalogBody) {
            return;
        }

        // Hide the catalog completely when the post has no headings
        var headingItems = catalogBody.querySelectorAll('li');
        if (!headingItems || headingItems.length === 0) {
            catalogContainer.style.setProperty('display', 'none', 'important');
            return;
        }

        catalogContainer.classList.add('toc-has-items');
        sideCatalog.classList.add('toc-hover-drawer');
        sideCatalog.classList.remove('fold');

        // Wrap existing catalog elements into .toc-drawer-panel
        var panel = document.createElement('div');
        panel.className = 'toc-drawer-panel';
        while (sideCatalog.firstChild) {
            panel.appendChild(sideCatalog.firstChild);
        }

        // Create right-edge hover trigger tab
        var tab = document.createElement('div');
        tab.className = 'toc-drawer-tab';
        tab.setAttribute('role', 'button');
        tab.setAttribute('tabindex', '0');
        tab.setAttribute('aria-label', '展开或收起文章目录');
        tab.innerHTML = '<i class="fas fa-list-ul" aria-hidden="true"></i><span>目录</span>';

        sideCatalog.appendChild(tab);
        sideCatalog.appendChild(panel);

        var closeTimer = null;

        function openDrawer() {
            if (closeTimer) {
                clearTimeout(closeTimer);
                closeTimer = null;
            }
            sideCatalog.classList.add('is-open');
        }

        function scheduleCloseDrawer() {
            if (sideCatalog.classList.contains('is-pinned')) {
                return;
            }
            if (closeTimer) {
                clearTimeout(closeTimer);
            }
            closeTimer = setTimeout(function () {
                sideCatalog.classList.remove('is-open');
            }, 220);
        }

        sideCatalog.addEventListener('mouseenter', openDrawer);
        sideCatalog.addEventListener('mouseleave', scheduleCloseDrawer);

        sideCatalog.addEventListener('focusin', openDrawer);
        sideCatalog.addEventListener('focusout', function (e) {
            if (!sideCatalog.contains(e.relatedTarget)) {
                scheduleCloseDrawer();
            }
        });

        // Allow clicking the tab to toggle open/close (helpful on touch/trackpad)
        tab.addEventListener('click', function () {
            if (sideCatalog.classList.contains('is-open')) {
                sideCatalog.classList.remove('is-open', 'is-pinned');
            } else {
                openDrawer();
            }
        });
        tab.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                tab.click();
            }
        });

        // Override upstream .catalog-toggle click (which toggled .fold) to toggle pin state
        var catalogToggle = sideCatalog.querySelector('.catalog-toggle');
        if (catalogToggle) {
            if (window.jQuery) {
                window.jQuery(catalogToggle).off('click');
            }
            catalogToggle.setAttribute('title', '点击固定/取消固定目录');
            catalogToggle.addEventListener('click', function (e) {
                e.preventDefault();
                sideCatalog.classList.remove('fold');
                var pinned = sideCatalog.classList.toggle('is-pinned');
                if (pinned) {
                    openDrawer();
                    catalogToggle.setAttribute('title', '取消固定（恢复悬停显隐）');
                } else {
                    catalogToggle.setAttribute('title', '点击固定目录');
                }
            });
        }
    });
})();
