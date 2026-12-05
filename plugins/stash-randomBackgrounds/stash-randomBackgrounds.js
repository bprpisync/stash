(() => {
"use strict";
if (window.__stashRandomBackgroundsCombined) return;
window.__stashRandomBackgroundsCombined = true;
console.log("[Random Backgrounds] v1.1.0 loaded");

const GRAPHQL_URL = "/graphql";

/**
 * Extract page context from URL.
 * Adjust regexes if your Stash version uses different routes.
 */
function getPageContext() {
    const path = window.location.pathname;

    let match;

    if ((match = path.match(/^\/performers\/(\d+)/))) {
        return {
            type: "performer",
            id: match[1]
        };
    }

    if ((match = path.match(/^\/studios\/(\d+)/))) {
        return {
            type: "studio",
            id: match[1]
        };
    }

    if ((match = path.match(/^\/galleries\/(\d+)/))) {
        return {
            type: "gallery",
            id: match[1]
        };
    }

    if ((match = path.match(/^\/groups\/(\d+)/))) {
        return {
            type: "group",
            id: match[1]
        };
    }

    if ((match = path.match(/^\/tags\/(\d+)/))) {
        return {
            type: "tag",
            id: match[1]
        };
    }

    return {
        type: "home"
    };
}

async function graphql(query, variables = {}) {
    const res = await fetch(GRAPHQL_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json"
        },
        body: JSON.stringify({
            query,
            variables
        })
    });

    if (!res.ok) throw new Error(`GraphQL HTTP ${res.status}`);
    const json = await res.json();

    if (json.errors) {
        console.error("GraphQL errors:", json.errors);
    }

    return json.data;
}

function randomItem(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}

function injectBackgroundStyles() {
if (!document.getElementById("stash-background-style")) {
    const style = document.createElement("style");
    style.id = "stash-background-style";

    style.textContent = `
        body::after {
            content: "";
            position: fixed;
            inset: 0;
            z-index: -1;

            background-image: var(--stash-bg-image);
            background-size: cover;
            background-position: center;
            background-repeat: no-repeat;

            pointer-events: none;
        }
    `;

    document.head.appendChild(style);
}
}

/**
 * Fallback images:
 * Images tagged "background"
 */

async function getBackgroundTagId() {
    const data = await graphql(`
        query {
            findTags(
                tag_filter: {
                    name: {
                        value: "background"
                        modifier: EQUALS
                    }
                }
                filter: { per_page: 1 }
            ) {
                tags {
                    id
                }
            }
        }
    `);

    return data?.findTags?.tags?.[0]?.id;
}

async function getFallbackImages() {

    const tagId = await getBackgroundTagId();

    if (!tagId) {
        console.error("Background tag not found");
        return [];
    }

    const data = await graphql(`
        query($tagId: ID!) {
            findImages(
                image_filter: {
                    tags: {
                        value: [$tagId]
                        modifier: INCLUDES
                    }
                }
                filter: { per_page: 1000 }
            ) {
                images {
                    paths {
                        image
                        thumbnail
                    }
                }
            }
        }
    `, {
        tagId
    });

    return data?.findImages?.images || [];
}

async function getContextImages(context) {

    switch (context.type) {

        case "tag":
            return (
                await graphql(`
                    query($id: ID!) {
                        findImages(
                            image_filter: {
                                tags: {
                                    value: [$id]
                                    modifier: INCLUDES
                                }
                            }
                            filter: { per_page: 1000 }
                        ) {
                            images {
                                paths {
                                    image
                                    thumbnail
                                }
                            }
                        }
                    }
                `, {
                    id: context.id
                })
            ) ?.findImages?.images || [];

        case "performer":
            return (
                await graphql(`
                    query($id: ID!) {
                        findImages(
                            image_filter: {
                                performers: {
                                    value: [$id]
                                    modifier: INCLUDES
                                }
                            }
                            filter: { per_page: 1000 }
                        ) {
                            images {
                                paths {
                                    image
                                    thumbnail
                                }
                            }
                        }
                    }
                `, {
                    id: context.id
                })
            ) ?.findImages?.images || [];

        case "studio":
            return (
                await graphql(`
                    query($id: ID!) {
                        findImages(
                            image_filter: {
                                studios: {
                                    value: [$id]
                                    modifier: INCLUDES
                                }
                            }
                            filter: { per_page: 1000 }
                        ) {
                            images {
                                paths {
                                    image
                                    thumbnail
                                }
                            }
                        }
                    }
                `, {
                    id: context.id
                })
            ) ?.findImages?.images || [];

        case "gallery":
            return (
                await graphql(`
                    query($id: ID!) {
                        findImages(
                            image_filter: {
                                galleries: {
                                    value: [$id]
                                    modifier: INCLUDES
                                }
                            }
                            filter: { per_page: 1000 }
                        ) {
                            images {
                                paths {
                                    image
                                    thumbnail
                                }
                            }
                        }
                    }
                `, {
                    id: context.id
                })
            ) ?.findImages?.images || [];

        case "group":
            return (
                await graphql(`
                    query($id: ID!) {
                        findImages(
                            image_filter: {
                                groups: {
                                    value: [$id]
                                    modifier: INCLUDES
                                }
                            }
                            filter: { per_page: 1000 }
                        ) {
                            images {
                                paths {
                                    image
                                    thumbnail
                                }
                            }
                        }
                    }
                `, {
                    id: context.id
                })
            ) ?.findImages?.images || [];

        default:
            return [];
    }
}


// The displayed background is the single source of truth for View BG.
let currentBackground = null;
let revision = 0;
let currentUrl = null;
let activeOverlay = null;
let lastButton = null;
const BUTTON_ID = "stash-random-backgrounds-view";
const OVERLAY_ID = "stash-random-backgrounds-spotlight";

function updateButton() {
    const button = document.getElementById(BUTTON_ID);
    if (button) {
        button.disabled = !currentBackground;
        button.title = currentBackground ? "View current background" : "No background available";
    }
}

function injectSpotlightStyles() {
    const id = "stash-random-backgrounds-spotlight-style";
    if (document.getElementById(id)) return;
    const style = document.createElement("style");
    style.id = id;
    style.textContent = `
        #${OVERLAY_ID} {
            position: fixed; inset: 0; z-index: 999999;
            background: rgba(0,0,0,.95);
            display: flex; align-items: center; justify-content: center;
            animation: stashRandomBgFade .25s ease;
        }
        @keyframes stashRandomBgFade { from { opacity: 0; } to { opacity: 1; } }
        #${OVERLAY_ID} .rb-panel {
            width: 96vw; height: 96vh; box-sizing: border-box;
            padding-top: 40px; min-height: 0;
            display: flex; align-items: center; justify-content: center;
            pointer-events: none;
        }
        #${OVERLAY_ID} .rb-image {
            max-width: 100%; max-height: 100%; width: auto; height: auto;
            object-fit: contain; pointer-events: auto;
        }
        #${OVERLAY_ID} .rb-close {
            position: absolute; top: 8px; right: 20px; z-index: 1;
            border: none; background: transparent; color: white;
            font-size: 2rem; cursor: pointer; line-height: 1.2;
        }
        #${OVERLAY_ID} .rb-error { color: white; text-align: center; }
    `;
    document.head.appendChild(style);
}

function closeSpotlight() {
    if (!activeOverlay) return;
    activeOverlay.remove();
    activeOverlay = null;
    document.removeEventListener("keydown", onSpotlightKey, true);
    if (lastButton?.isConnected) lastButton.focus();
    lastButton = null;
}

function onSpotlightKey(event) {
    if (event.key === "Escape" && activeOverlay) {
        event.preventDefault();
        event.stopPropagation();
        closeSpotlight();
    }
}

function openSpotlight(button) {
    if (!currentBackground || activeOverlay) return;
    injectSpotlightStyles();
    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-label", "Current background");
    const close = document.createElement("button");
    close.type = "button";
    close.className = "rb-close";
    close.textContent = "×";
    close.setAttribute("aria-label", "Close background spotlight");
    close.addEventListener("click", closeSpotlight);
    const panel = document.createElement("div");
    panel.className = "rb-panel";
    const image = document.createElement("img");
    image.className = "rb-image";
    image.alt = "Current background";
    image.addEventListener("error", () => {
        const message = document.createElement("div");
        message.className = "rb-error";
        message.textContent = "Could not load the current background image.";
        image.replaceWith(message);
    }, { once: true });
    // Snapshot the exact same URL used by the background, not a new random image.
    image.src = currentBackground;
    panel.appendChild(image);
    overlay.append(close, panel);
    overlay.addEventListener("click", event => {
        if (event.target === overlay) closeSpotlight();
    });
    lastButton = button;
    activeOverlay = overlay;
    document.body.appendChild(overlay);
    document.addEventListener("keydown", onSpotlightKey, true);
    close.focus();
}

function injectViewButton() {
    if (document.getElementById(BUTTON_ID)) return;
    // Original Stash navbar selector, with a less class-order-dependent fallback.
    const nav = document.querySelector(".navbar-buttons.flex-row.ml-auto.order-xl-2.navbar-nav")
        || document.querySelector(".navbar-buttons.navbar-nav")
        || document.querySelector(".navbar-buttons");
    if (!nav) return;
    const container = document.createElement("div");
    container.className = "mr-2";
    const button = document.createElement("button");
    button.id = BUTTON_ID;
    button.type = "button";
    button.className = "btn btn-primary";
    button.textContent = "View BG";
    button.addEventListener("click", () => openSpotlight(button));
    container.appendChild(button);
    nav.appendChild(container);
    updateButton();
}

async function setBackground() {
    const request = ++revision;
    const requestedUrl = location.href;
    const context = getPageContext();
    let images = [];
    try {
        if (context.type === "home") {
            images = await getFallbackImages();
        } else {
            images = await getContextImages(context);
            if (!images.length) images = await getFallbackImages();
        }
        // Do not let a slow response for a previous page overwrite the current page.
        if (request !== revision || requestedUrl !== location.href) return;
        const candidates = images.filter(image => image?.paths?.image || image?.paths?.thumbnail);
        if (!candidates.length) {
            console.warn("[Random Backgrounds] No background images found.");
            return;
        }
        const image = randomItem(candidates);
        const url = image.paths.image || image.paths.thumbnail;
        // JSON string escaping keeps the URL safely quoted in the CSS value.
        document.body.style.setProperty("--stash-bg-image", `url(${JSON.stringify(url)})`);
        currentBackground = url;
        // Kept for compatibility with other custom scripts.
        try { sessionStorage.setItem("curbgurl", url); } catch (error) {
            console.warn("[Random Backgrounds] sessionStorage unavailable", error);
        }
        updateButton();
    } catch (error) {
        if (request === revision) console.error("[Random Backgrounds] Background update failed", error);
    }
}

function initialize() {
    injectBackgroundStyles();
    injectViewButton();
    currentUrl = location.href;
    setBackground();
    // Stash is an SPA: reinsert the button if React replaces the navbar.
    setInterval(() => {
        injectViewButton();
        if (location.href !== currentUrl) {
            currentUrl = location.href;
            closeSpotlight();
            setBackground();
        }
    }, 500);
}

if (document.body) initialize();
else document.addEventListener("DOMContentLoaded", initialize, { once: true });

})();
