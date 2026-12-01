(function () {
    "use strict";

    var imageDialog;

    function getImageDialog()
    {
        if (imageDialog)
            return imageDialog;

        imageDialog = document.createElement("dialog");
        imageDialog.className = "effect-image-dialog";
        imageDialog.setAttribute("aria-label", "Image preview");

        var closeButton = document.createElement("button");
        closeButton.className = "effect-image-dialog-close";
        closeButton.type = "button";
        closeButton.textContent = "×";
        closeButton.setAttribute("aria-label", "Close image preview");
        closeButton.addEventListener("click", function () {
            imageDialog.close();
        });

        var image = document.createElement("img");
        image.className = "effect-image-dialog-image";
        image.alt = "";

        var caption = document.createElement("p");
        caption.className = "effect-image-dialog-caption";

        imageDialog.appendChild(closeButton);
        imageDialog.appendChild(image);
        imageDialog.appendChild(caption);

        imageDialog.addEventListener("click", function (event) {
            if (event.target === imageDialog)
                imageDialog.close();
        });

        document.body.appendChild(imageDialog);

        return imageDialog;
    }

    function openImage(imageUrl, altText, captionText)
    {
        var dialog = getImageDialog();
        var image = dialog.querySelector(".effect-image-dialog-image");
        var caption = dialog.querySelector(".effect-image-dialog-caption");

        image.src = imageUrl;
        image.alt = altText;
        caption.textContent = captionText;
        dialog.showModal();
    }

    function openEffectImage(effect, imageUrl)
    {
        openImage(imageUrl, effect.description, effect.description);
    }

    function initFeatureImages()
    {
        document.querySelectorAll(".feature-image-link").forEach(function (link) {
            var img = link.querySelector("img");
            var card = link.closest(".feature-card");
            var title = card ? card.querySelector(".feature-title") : null;

            link.addEventListener("click", function (event) {
                event.preventDefault();

                if (!img || !img.complete || !img.naturalWidth)
                    return;

                openImage(img.currentSrc || img.src,
                          img.alt,
                          title ? title.textContent : img.alt);
            });
        });
    }

    function createTag(label, className)
    {
        var tag = document.createElement("span");
        tag.className = "effect-tag" + (className ? " " + className : "");
        tag.textContent = label;

        return tag;
    }

    function createEffectCard(effect)
    {
        var article = document.createElement("article");
        article.className = "effect-card";
        article.id = "effect-" + effect.id;

        var link = document.createElement("a");
        link.className = "effect-card-link";
        link.href = "/effects/#effect-" + encodeURIComponent(effect.id);
        link.setAttribute("aria-label", "View " + effect.description + " screenshot");

        var imageBox = document.createElement("div");
        imageBox.className = "effect-card-image";

        var img = document.createElement("img");
        img.src = effect.image;
        img.alt = effect.description;
        img.loading = "lazy";
        img.addEventListener("error", function () {
            img.remove();
            var placeholder = document.createElement("div");
            placeholder.className = "effect-image-placeholder";
            placeholder.textContent = "Screenshot coming soon";
            imageBox.appendChild(placeholder);
            link.removeAttribute("aria-label");
            link.setAttribute("aria-label", effect.description);
        }, {once: true});
        imageBox.appendChild(img);

        link.addEventListener("click", function (event) {
            if (!img.isConnected || !img.complete || !img.naturalWidth)
                return;

            event.preventDefault();
            openEffectImage(effect, img.src);
        });

        var content = document.createElement("div");
        content.className = "effect-card-content";

        var title = document.createElement("h2");
        title.className = "effect-card-title";
        title.textContent = effect.description;
        content.appendChild(title);

        var tags = document.createElement("div");
        tags.className = "effect-card-tags";
        tags.appendChild(createTag(effect.category === "basic" ? "Basic" : "Extra plugin",
                                   effect.category === "extra" ? "effect-tag-premium" : ""));

        if (!effect.stable)
            tags.appendChild(createTag("Daily Build", "effect-tag-development"));

        content.appendChild(tags);
        link.appendChild(imageBox);
        link.appendChild(content);
        article.appendChild(link);

        return article;
    }

    function renderEffects(container, effects, limit)
    {
        container.textContent = "";
        var selected = effects.slice(0, limit || effects.length);

        if (!selected.length) {
            var empty = document.createElement("p");
            empty.className = "effects-message";
            empty.textContent = "No effects match this filter.";
            container.appendChild(empty);
            return;
        }

        selected.forEach(function (effect) {
            container.appendChild(createEffectCard(effect));
        });
    }

    function sampleRandom(effects, count)
    {
        var shuffled = effects.slice();

        for (var i = shuffled.length - 1; i > 0; --i) {
            var j = Math.floor(Math.random() * (i + 1));
            var temporary = shuffled[i];
            shuffled[i] = shuffled[j];
            shuffled[j] = temporary;
        }

        return shuffled.slice(0, count);
    }

    function selectPreviewEffects(effects)
    {
        var basic = sampleRandom(effects.filter(function (effect) {
            return effect.category === "basic";
        }), 3);
        var extra = sampleRandom(effects.filter(function (effect) {
            return effect.category === "extra";
        }), 3);

        var selected = basic.concat(extra);

        if (selected.length < 6) {
            var selectedIds = new Set(selected.map(function (effect) {
                return effect.id;
            }));
            var remaining = effects.filter(function (effect) {
                return !selectedIds.has(effect.id);
            });
            selected = selected.concat(sampleRandom(remaining, 6 - selected.length));
        }

        return sampleRandom(selected, selected.length);
    }

    function loadEffects()
    {
        var catalogue = document.getElementById("effects-grid");
        var preview = document.getElementById("effects-preview-grid");

        if (!catalogue && !preview)
            return;

        fetch("/data/effects.json", {cache: "no-cache"})
            .then(function (response) {
                if (!response.ok)
                    throw new Error("Unable to load effects data");

                return response.json();
            })
            .then(function (data) {
                var effects = data.effects || [];
                var sortedEffects = effects.slice().sort(function (a, b) {
                    return a.description.localeCompare(b.description, "en", {
                        sensitivity: "base",
                        numeric: true
                    });
                });

                if (preview)
                    renderEffects(preview, selectPreviewEffects(effects));

                if (!catalogue)
                    return;

                var filters = document.getElementById("effects-filters");
                var activeFilter = "all";

                function applyFilter()
                {
                    var visible = sortedEffects.filter(function (effect) {
                        if (activeFilter === "basic" || activeFilter === "extra")
                            return effect.category === activeFilter;

                        if (activeFilter === "development")
                            return !effect.stable;

                        return true;
                    });

                    renderEffects(catalogue, visible);
                }

                if (filters) {
                    var hasDevelopment = effects.some(function (effect) {
                        return !effect.stable;
                    });
                    var developmentButton = filters.querySelector('[data-filter="development"]');

                    if (!hasDevelopment && developmentButton)
                        developmentButton.remove();

                    filters.querySelectorAll("[data-filter]").forEach(function (button) {
                        button.addEventListener("click", function () {
                            activeFilter = button.dataset.filter;
                            filters.querySelectorAll("[data-filter]").forEach(function (item) {
                                var selected = item === button;
                                item.classList.toggle("effect-filter-selected", selected);
                                item.setAttribute("aria-pressed", selected ? "true" : "false");
                            });
                            applyFilter();
                        });
                    });
                }

                applyFilter();
            })
            .catch(function () {
                [catalogue, preview].forEach(function (container) {
                    if (!container)
                        return;

                    container.textContent = "";
                    var message = document.createElement("p");
                    message.className = "effects-message";
                    message.textContent = "The effects catalogue is temporarily unavailable.";
                    container.appendChild(message);
                });
            });
    }

    function init()
    {
        initFeatureImages();
        loadEffects();
    }

    if (document.readyState === "loading")
        document.addEventListener("DOMContentLoaded", init);
    else
        init();
})();
