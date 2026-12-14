(function (global) {
  "use strict";
  if (global.ElastycCommerce) { global.ElastycCommerce.scan(); return; }
  var state = null, csrf = "", endpoint = "", queue = Promise.resolve(), quote = null;
  var items = new WeakMap(), variantReads = new WeakMap(), viewRoots = [], busy = false, channel = null, pendingMutations = 0;
  var authGeneration = 0, refreshingAuth = false;
  var stateRead = null, stateReadGeneration = -1, stateReadView = "", lastStateAt = 0, requestSequence = 0, appliedSequence = 0;
  var inquiryDrafts = new WeakMap();
  var guestCart = null, guestBootstrap = null, guestBase = null, localMode = false, guestMigration = null, guestStateRead = null, guestStateKey = "", checkoutLocalSnapshot = null, importingLocal = null;
  var guestPreviewKey = "";
  function paintCount(selector, value, label) {
    var count = Number.isInteger(value) && value > 0 ? value : 0;
    document.querySelectorAll(selector).forEach(function (el) {
      var text = count > 99 ? "99+" : String(count);
      if (el.textContent !== text) el.textContent = text;
      el.hidden = count === 0;
      var link = el.closest("[data-wf-cart-link],[data-wf-favorites-link]");
      if (link) link.setAttribute("aria-label", count ? label + ", broj stavki: " + count : label);
    });
  }
  function paintCounts(cartCount, favoriteCount, favoritesEnabled) {
    paintCount("[data-wf-cart-count]", cartCount, "Korpa");
    paintCount("[data-wf-favorite-count],[data-wf-favorites-count]", favoriteCount, "Favoriti");
    document.querySelectorAll("[data-wf-favorites-link]").forEach(function (el) {
      el.hidden = !favoritesEnabled || !(favoriteCount > 0);
    });
  }
  function checkoutView() { return viewRoots.some(function (root) { return root.isConnected && root.dataset.wfShopView === "checkout"; }); }
  function guestPageView() { return viewRoots.some(function (root) { return root.isConnected && ["cart", "favorites"].indexOf(root.dataset.wfShopView) >= 0; }); }
  function listView() {
    var roots=viewRoots.filter(function(root){return root.isConnected;});
    if(!roots.length || document.querySelector('[data-commerce-enabled="true"]'))return "";
    var view=roots[0].dataset.wfShopView;
    return ["cart","favorites"].indexOf(view)>=0 && roots.every(function(root){return root.dataset.wfShopView===view;})?view:"";
  }
  function ownsLegacySource() { return !!(guestCart && guestBootstrap && guestBootstrap.legacyKey && !guestCart.needsMigration(guestBootstrap.legacyKey)); }
  function guestBody(snapshot) { return {lines:snapshot.lines, favorites:snapshot.favorites}; }
  function guestFetch(operation, data) {
    var generation = authGeneration, url = new URL(endpoint, global.location.href), options = {credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}};
    url.searchParams.set("operation", operation);
    if (readView() !== "full") url.searchParams.set("wf_commerce_view", readView());
    if (operation === "guest-preview") { options.method = "POST"; options.headers["Content-Type"] = "application/json"; options.body = JSON.stringify(data); }
    else Object.keys(data || {}).forEach(function (name) { url.searchParams.set(name, data[name]); });
    return readJson(url.toString(), options, true).then(function (result) { var response=result.response,payload=result.payload;
      if (generation !== authGeneration || !localMode) { var stale = new Error("Prijava je promenjena."); stale.silent = true; throw stale; }
      if (!response.ok || !payload.ok) throw new Error(payload.message || "Provera korpe nije uspela."); return payload;
    });
  }
  function migrateGuest() {
    if (!localMode || !guestCart || !guestBootstrap || !guestCart.needsMigration(guestBootstrap.legacyKey)) return Promise.resolve();
    if (guestMigration) return guestMigration;
    guestMigration = guestFetch("guest-export", {}).then(function (result) { return guestCart.migrate(guestBootstrap.legacyKey, result.selection); });
    var pendingMigration = guestMigration; var clearMigration = function () { if (guestMigration === pendingMigration) guestMigration = null; }; pendingMigration.then(clearMigration,clearMigration); return pendingMigration;
  }
  function paintGuestCounts() {
    if (!localMode || !guestCart) return;
    var local = guestCart.snapshot();
    paintCounts(local.lines.length, local.favorites.length, !!(guestBase && guestBase.favoritesEnabled));
  }
  function guestChanged() {
    if (!localMode || !guestBase) return;
    paintGuestCounts();
    if (checkoutView() || inquiryView()) return;
    if (guestPageView()) {
      var pendingSelection = guestCart.snapshot(), needsRows=viewRoots.some(function(root){return root.isConnected && (root.dataset.wfShopView==='cart' && pendingSelection.lines.length || root.dataset.wfShopView==='favorites' && pendingSelection.favorites.length);});
      if (guestPreviewKey !== pendingSelection.key && needsRows) {
        viewRoots.forEach(function (root) { if (["cart","favorites"].indexOf(root.dataset.wfShopView)>=0) renderPending(root); });
        return;
      }
    }
    state = guestCart.apply(guestBase); if (readView() !== "full") state.view = readView(); render();
  }
  function guestState() {
    if (guestBase && guestBase.inactiveProductIds) return guestCart.pruneInactive(guestBase.inactiveProductIds).then(function () { guestBase.inactiveProductIds = null; return guestState(); });
    var current = guestCart.snapshot(), identity = current.key + ":" + readView();
    if (guestStateRead && guestStateKey === identity) return guestStateRead;
    var generation = authGeneration;
    var pending = migrateGuest().then(function () {
      if (generation !== authGeneration || !localMode) { var stale = new Error("Prijava je promenjena."); stale.silent = true; throw stale; }
      guestChanged(); var snapshot = guestCart.snapshot();
      var favoritesView = viewRoots.some(function (root) { return root.isConnected && root.dataset.wfShopView === "favorites"; });
      var cartView = viewRoots.some(function (root) { return root.isConnected && root.dataset.wfShopView === "cart"; });
      if (!guestPageView() || !(favoritesView && snapshot.favorites.length || cartView && snapshot.lines.length)) { lastStateAt = Date.now(); return {ok:true,localGuest:true,state:state}; }
      return guestFetch("guest-preview", {lines:cartView ? snapshot.lines : [], favorites:favoritesView ? snapshot.favorites : []}).then(function (payload) {
        if (snapshot.key !== guestCart.snapshot().key) return {ok:true,state:state};
        return guestCart.pruneInactive(payload.state.inactiveProductIds).then(function () {
        var local = guestCart.apply(guestBase);
        state = Object.assign(local, payload.state, {view:readView(),revision:local.revision,cartCount:local.cartCount,favoriteCount:local.favoriteCount,favorites:favoritesView ? payload.state.favorites : local.favorites});
        guestPreviewKey = guestCart.snapshot().key;
        lastStateAt = Date.now(); render(); return {ok:true,localGuest:true,state:state};
        });
      });
    }).catch(function (error) { if(generation===authGeneration && localMode) readFailure(error); throw error; });
    guestStateRead = pending; guestStateKey = identity; var clear = function () { if (guestStateRead === pending) guestStateRead = null; }; pending.then(clear,clear); return pending;
  }
  function initializeGuest(host) {
    if (!global.ElastycGuestCart || !host.dataset.wfCommerceBootstrap) return;
    try {
      var encoded = host.dataset.wfCommerceBootstrap.replace(/-/g,"+").replace(/_/g,"/");
      var bootstrap = JSON.parse(decodeURIComponent(Array.from(atob(encoded), function (c) { return "%" + c.charCodeAt(0).toString(16).padStart(2,"0"); }).join("")));
      if (bootstrap.version !== 1 || typeof bootstrap.authenticated !== "boolean" || !bootstrap.state || typeof bootstrap.siteKey !== "string") return;
      guestBootstrap = bootstrap; guestBase = bootstrap.state; localMode = !bootstrap.authenticated && !new URLSearchParams(global.location.search).has("purchase");
      guestCart = global.ElastycGuestCart.create(bootstrap, guestChanged, function (text) { notify(text, true); });
      paintGuestCounts();
      global.addEventListener("storage", function () { if (localMode && guestPageView() && !global.document.hidden) guestState().catch(function (error) { if (!error.silent) notify(error.message,true); }); });
    } catch (error) { notify("Lokalna korpa trenutno nije dostupna. Pokušajte ponovo.", true); }
  }
  function synchronizeLocal() {
    if (!guestCart || !state || inquiryView() || new URLSearchParams(global.location.search).has("purchase")) return Promise.resolve();
    if (importingLocal) return importingLocal;
    var snapshot;
    if (!state.authenticated && !checkoutView()) return Promise.resolve();
    var action = state.authenticated ? "import" : "sync-local", generation = authGeneration;
    importingLocal = migrateGuest().then(function () {
      snapshot = state.authenticated ? guestCart.pending(!!state.mergeAvailable && ownsLegacySource(),state.favoritesEnabled) : guestCart.snapshot();
      if (!snapshot) return;
      return performRequest(action,Object.assign(guestBody(snapshot),{idempotencyKey:snapshot.key},action === "import" ? {legacyKey:snapshot.legacyKey || ""} : {}),true,false).catch(function (error) {
        if (error.status !== 409) throw error;
        return performRequest("state",{},false,false).then(function () { return performRequest(action,Object.assign(guestBody(snapshot),{idempotencyKey:snapshot.key},action === "import" ? {legacyKey:snapshot.legacyKey || ""} : {}),true,false); });
      });
    }).then(function (result) {
      if (generation !== authGeneration || !snapshot) return;
      if (state.authenticated) return guestCart.consume(snapshot,result && result.favoritesImported === false);
      checkoutLocalSnapshot = snapshot;
      viewRoots.forEach(function (root) { if (root.dataset.wfShopView === "checkout") root.dataset.rendered = "false"; }); render();
    });
    var pending = importingLocal; var clear = function () { if (importingLocal === pending) importingLocal = null; }; pending.then(clear,clear); return pending;
  }

  function inquiryView() { return viewRoots.some(function (root) { return root.isConnected && root.dataset.wfShopView === "request"; }) && !viewRoots.some(function (root) { return root.isConnected && ["cart", "checkout", "favorites", "account"].indexOf(root.dataset.wfShopView) >= 0; }) && !document.querySelector('[data-commerce-enabled="true"]'); }
  function catalogView() { return !viewRoots.some(function (root) { return root.isConnected; }) && !!document.querySelector('[data-commerce-enabled="true"]'); }
  function readView() { return inquiryView() ? "inquiry" : listView() || (catalogView() ? "catalog" : "full"); }
  /** Bound display reads only. Mutations keep their existing idempotency/retry lifecycle. */
  function readJson(url, options, bounded) {
    var timer=0,controller=bounded && global.AbortController?new global.AbortController():null;
    if(controller)options.signal=controller.signal;
    var pending=fetch(url,options).then(function(response){return response.json().then(function(payload){return {response:response,payload:payload};});});
    if(!bounded)return pending;
    var deadline=new Promise(function(resolve,reject){timer=global.setTimeout(function(){var error=new Error("Učitavanje traje predugo. Pokušajte ponovo.");reject(error);if(controller)controller.abort();},20000);});
    return Promise.race([pending,deadline]).finally(function(){global.clearTimeout(timer);});
  }
  function themeContrast(host) {
    var raw = global.getComputedStyle(host).getPropertyValue("--wf-color-primary").trim();
    if (/^#[a-f0-9]{3}$/i.test(raw)) raw = "#" + raw.slice(1).split("").map(function (x) { return x + x; }).join("");
    if (!/^#[a-f0-9]{6}$/i.test(raw)) return;
    var rgb = [1, 3, 5].map(function (offset) {
      var v = parseInt(raw.slice(offset, offset + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    var luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    document.documentElement.style.setProperty("--wf-shop-on-accent", luminance > 0.179 ? "#111111" : "#ffffff");
  }
  function protectionTheme(root) {
    var style = global.getComputedStyle(root), raw = style.getPropertyValue("--wf-color-surface").trim() || style.backgroundColor;
    if (!raw || raw === "transparent" || /^rgba\([^)]*,\s*0\s*\)$/.test(raw)) raw = "#ffffff";
    var rgb = /^#([a-f0-9]{6})$/i.exec(raw), short = /^#([a-f0-9]{3})$/i.exec(raw);
    if (short) rgb = ["", short[1].split("").map(function (x) { return x + x; }).join("")];
    var values = rgb ? [0,2,4].map(function (i) { return parseInt(rgb[1].slice(i,i+2),16); }) : (raw.match(/[\d.]+/g) || []).slice(0,3).map(Number);
    return values.length === 3 && (values[0]*.2126 + values[1]*.7152 + values[2]*.0722) < 128 ? "dark" : "light";
  }
  function node(tag, cls, text) {
    var el = document.createElement(tag); if (cls) el.className = cls;
    if (text !== undefined) el.textContent = text; return el;
  }
  function icon(name) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor"); svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(svg.namespaceURI, "path");
    path.setAttribute("d", name === "heart" ? "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z" : "M2 3h3l3 12h11l3-9H6M9 20a1 1 0 1 0 0 .01M19 20a1 1 0 1 0 0 .01");
    svg.appendChild(path); return svg;
  }
  function money(value, currency) {
    return new Intl.NumberFormat("sr-RS", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0) + "\u00a0" + (currency || "RSD");
  }
  function key() {
    var bytes = new Uint8Array(16); global.crypto.getRandomValues(bytes);
    return Array.from(bytes, function (x) { return x.toString(16).padStart(2, "0"); }).join("");
  }
  function safePath(path) { return typeof path === "string" && /^\/(?!\/)[^\s\\]*$/.test(path) ? path : "/"; }
  function linkTo(path, params) {
    var url = new URL(safePath(path), global.location.origin);
    Object.keys(params || {}).forEach(function (key) { url.searchParams.set(key, params[key]); });
    if (state && state.preview) {
      var route = url.pathname; url.pathname = "/page.php";
      url.searchParams.set("wf_path", route); url.searchParams.set("channel", "candidate");
    }
    return url.pathname + url.search;
  }
  function notify(text, error) {
    var el = document.querySelector("[data-wf-commerce-notice]");
    if (!el) { el = node("div", "wf-shop-notice"); el.setAttribute("role", "status"); el.setAttribute("data-wf-commerce-notice", ""); document.body.appendChild(el); }
    el.dataset.error = error ? "true" : "false"; el.textContent = text;
    global.clearTimeout(notify.timer); notify.timer = global.setTimeout(function () { el.textContent = ""; }, 6500);
  }
  function request(action, data, mutation, authChecked) {
    if (localMode && guestCart && !inquiryView() && !checkoutView()) {
      if (!mutation && action === "state") return guestState();
      if (!mutation && action === "variants") return guestFetch("guest-variants", data);
      if (mutation && action === "selection") return guestFetch("guest-preview", {lines:[{lineId:key(),productId:data.productId,variantId:data.variantId || "",quantity:data.quantity}],favorites:[]}).then(function (payload) { if (!payload.state.lines[0] || !payload.state.lines[0].eligible) throw new Error("Varijanta nije dostupna."); return {ok:true,selection:payload.state.lines[0]}; });
      if (mutation && ["add","set","remove","favorite"].indexOf(action) >= 0) return guestCart.mutate(action,data).then(function () { guestChanged(); return guestPageView() ? guestState() : {ok:true,state:state}; });
    }

    if (!mutation && action === "state" && !authChecked) {
      var view = readView();
      if (stateRead && stateReadGeneration === authGeneration && stateReadView === view) return stateRead;
      var pending = performRequest(action, data, false, false);
      stateRead = pending; stateReadGeneration = authGeneration; stateReadView = view;
      var clear = function () { if (stateRead === pending) stateRead = null; };
      pending.then(clear, clear); return pending;
    }
    return performRequest(action, data, mutation, authChecked);
  }
  function performRequest(action, data, mutation, authChecked) {
    if (!endpoint) return Promise.reject(new Error("Otvorite direktan pregled stranice da koristite korpu."));
    var generation = authGeneration, sequence = ++requestSequence;
    var url = new URL(endpoint, global.location.href), options = { credentials: "same-origin", headers: { Accept: "application/json" }, cache: "no-store" };
    if (guestCart && !mutation && action === "state" && !inquiryView() && !checkoutView()) action = "local-state";
    if (readView() !== "full") url.searchParams.set("wf_commerce_view", readView());
    var purchase = new URLSearchParams(global.location.search).get("purchase");
    if (purchase) { if (!/^[a-f0-9]{32}$/.test(purchase)) return Promise.reject(new Error("Odobrenje kupovine nije validno.")); url.searchParams.set("purchase", purchase); }
    if (authChecked) options.headers["X-WF-Auth-Checked"] = "1";
    if (mutation) {
      options.method = "POST"; options.headers["Content-Type"] = "application/json";
      options.headers["X-WF-Commerce-CSRF"] = csrf;
      options.body = JSON.stringify(Object.assign({}, data, { action: action, expectedRevision: state ? state.revision : 0, idempotencyKey: data && data.idempotencyKey || key() }));
    } else { url.searchParams.set("operation", action); Object.keys(data || {}).forEach(function (name) { url.searchParams.set(name, data[name]); }); }
    return readJson(url.toString(), options, !mutation).then(function (result) { var response=result.response,payload=result.payload;
        if (generation !== authGeneration) { var stale = new Error("Prijava je promenjena."); stale.silent = true; throw stale; }
        if (payload.refreshAuth && !authChecked) {
          return fetch("/incKomponente/auth/config.php", { credentials: "same-origin", cache: "no-store", headers: { Accept: "application/json" } }).then(function (authResponse) {
            if (generation !== authGeneration) { var stale = new Error("Prijava je promenjena."); stale.silent = true; throw stale; }
            if (!authResponse.ok) throw new Error("Prijava trenutno nije dostupna. Pokušajte ponovo.");
            return performRequest(action, data, mutation, true);
          });
        }
        if (!response.ok || !payload.ok) { var error = new Error(payload.message || "Zahtev nije uspeo. Pokušajte ponovo."); error.status = response.status; throw error; }
        if (!mutation && payload.state && payload.state.view && payload.state.view !== readView()) return request("state", {}, false);
        if (payload.csrf) csrf = payload.csrf;
        if (guestBootstrap && /^[a-f0-9]{64}$/.test(payload.localMigrationKey || "")) guestBootstrap.legacyKey = payload.localMigrationKey;
        if (!mutation && action === "state" && localMode && guestCart && payload.state && !payload.state.authenticated && !inquiryView() && guestCart.needsMigration(guestBootstrap.legacyKey)) {
          guestMigration = guestCart.migrate(guestBootstrap.legacyKey,{lines:payload.state.lines,favorites:payload.state.favorites.map(function (f) { return f.productId; })});
          var seeding = guestMigration; var clearSeed = function () { if (guestMigration === seeding) guestMigration = null; }; seeding.then(clearSeed,clearSeed);
        }
        if (payload.localGuest && guestCart) { localMode = true; guestBase = payload.state; payload.state = guestCart.apply(guestBase); if (readView() !== "full") payload.state.view = readView(); }
        else if (payload.state && payload.state.authenticated) localMode = false;
        if (action === "submit" && payload.receipt && !payload.receipt.preview && guestCart && localMode && checkoutView() && checkoutLocalSnapshot) guestCart.consume(checkoutLocalSnapshot,true).catch(function (error) { notify(error.message,true); });
        if (payload.state && sequence >= appliedSequence) { appliedSequence = sequence; lastStateAt = Date.now(); state = payload.state; render(); }
        if (payload.stateUnavailable) { notify("Promena je sačuvana. Osvežavanje pregleda trenutno nije dostupno."); global.setTimeout(function () { request("state", {}, false).catch(function () {}); }, 1000); }
        return payload;
    });
  }
  function mutate(action, data, success) {
    if (localMode && checkoutView() && guestCart && ["quote","submit"].indexOf(action) >= 0 && (!checkoutLocalSnapshot || JSON.stringify(guestCart.snapshot().lines) !== JSON.stringify(checkoutLocalSnapshot.lines))) { var changed = new Error("Korpa je promenjena. Otvorite korpu i ponovo proverite porudžbinu."); notify(changed.message,true); return Promise.reject(changed); }

    var operationKey = key(), generation = authGeneration; pendingMutations++; busy = true; renderBusy();
    var run = queue.catch(function () {}).then(function () {
      if (generation !== authGeneration) { var stale = new Error("Prijava je promenjena."); stale.silent = true; throw stale; }
      return request(action, Object.assign({}, data, { idempotencyKey: operationKey }), true).then(function (result) {
        if (channel && !localMode) channel.postMessage("refresh"); if (success) success(result); return result;
      }).catch(function (error) {
        if (error.status === 409) request("state", {}, false).catch(function () {});
        if (!error.silent) notify(error.message, true); throw error;
      }).finally(function () { if (generation === authGeneration) { pendingMutations = Math.max(0, pendingMutations - 1); busy = pendingMutations > 0; renderBusy(); } });
    }); queue = run; return run;
  }
  function button(text, action, cls) {
    var b = node("button", cls || "wf-shop-btn", text); b.type = "button";
    b.addEventListener("click", function () {
      if (b.disabled || b.getAttribute("aria-busy") === "true") return;
      b.disabled = true; b.setAttribute("aria-busy", "true");
      var label = b.textContent; if (text) b.textContent = text === "Dodaj u korpu" ? "Dodajem…" : text === "Pokušaj ponovo" ? "Učitavanje…" : "Sačekajte…";
      Promise.resolve().then(function () { return action(b); }).catch(function () {}).finally(function () {
        b.removeAttribute("aria-busy"); if (text) b.textContent = label; b.disabled = false;
      });
    }); return b;
  }
  function quantity(value) {
    var input = node("input", "wf-shop-qty"); input.type = "number"; input.min = "0.001"; input.max = "100000"; input.step = "0.001"; input.value = value || "1";
    input.setAttribute("aria-label", "Količina"); input.inputMode = "decimal"; return input;
  }
  function actionFor(item, qty) {
    if (item.active === false) return "unavailable";
    var mode = item["ordering-mode"], known = item["stock-known"] === true, available = known && Number(item.stock) > 0 && Number(item.stock) >= (Number(qty) || 0);
    if (mode === "Ponuda") return "inquiry";
    if (mode === "Dozvoljeno") return "buy";
    if (mode === "Ponuda kad nije dostupno") return known ? (available ? "buy" : "inquiry") : "unknown";
    if (mode === "Dozvoljeno kad je dostupno") return available ? "buy" : "unavailable";
    return "unavailable";
  }
  function hasVariantName(value) { return typeof value === "string" && value.trim() !== ""; }
  function mount(host, products) {
    if (!host || !host.querySelector("[data-commerce-enabled=true]")) return;
    var store = items.get(host); if (!store) { store = new Map(); items.set(host, store); }
    (products || []).forEach(function (item) { if (item && item.id) store.set(String(item.id), Object.assign({}, item, { selectionVariant: "", selectionPending: false })); });
    host.querySelectorAll("[data-wf-item-id]").forEach(function (card) {
      if (card.closest("[data-wf-related]") || card.matches("a")) return;
      var id = card.getAttribute("data-wf-item-id"), item = store.get(id); if (!item) return;
      var slot = card.querySelector("[data-wf-shop-actions]");
      if (!slot) { slot = node("div", "wf-shop-actions"); slot.setAttribute("data-wf-shop-actions", ""); (card.querySelector(".wf-detail__summary") || card).appendChild(slot); }
      if (item.active === false) { slot.replaceChildren(node("p", "wf-shop-help", "Proizvod više nije dostupan.")); slot.dataset.wfUnavailable = "true"; return; }
      var root = host.querySelector("[data-commerce-enabled=true]");
      if(root.classList.contains("wf-detail") && Array.isArray(item["variant-options"]) && item["variant-options"].length && global.ElastycDetailVariants){
        global.ElastycDetailVariants.mount(host,item,{ready:!!state,generation:authGeneration,paths:state&&state.paths||{},actionFor:actionFor,url:linkTo,read:function(){return request("variants",{productId:item.id},false).then(function(result){if(!Array.isArray(result.variants))throw new Error("Varijante trenutno nisu dostupne.");return result.variants;});},add:function(data){return mutate("add",data);}});
        var favorite=state&&state.favoritesEnabled&&state.favorites.some(function(f){return f.productId===id;});var favoriteSignature=JSON.stringify([!!state,state&&state.favoritesEnabled,!!favorite]);
        if(slot.dataset.detailFavorite!==favoriteSignature){slot.dataset.detailFavorite=favoriteSignature;slot.replaceChildren();if(state&&state.favoritesEnabled){var heart=button("",function(){return mutate("favorite",{productId:id,selected:!favorite});},"wf-shop-heart");heart.appendChild(icon("heart"));heart.setAttribute("aria-label",favorite?"Ukloni iz favorita":"Sačuvaj u favorite");heart.setAttribute("aria-pressed",favorite?"true":"false");slot.appendChild(heart);}}return;
      }
      var hasVariants = Number(item["variant-count"]) > 0 || Array.isArray(item.variants) && item.variants.length > 0;
      var namedVariants = Array.isArray(item.variants) ? item.variants.filter(function (v) { return hasVariantName(v.label); }) : [];
      if (root.classList.contains("wf-detail") && root.dataset.variantDisplay === "Lista" && hasVariants) { root.dataset.hasVariants = "true"; renderVariantList(host, card, item, slot); return; }
      var detailOnly = root.classList.contains("wf-catalog") && (root.dataset.listCartEnabled !== "true" || hasVariants || item["commerce-known"] === false)
        || root.classList.contains("wf-detail") && hasVariants && !namedVariants.length;
      if (root.classList.contains("wf-catalog")) slot.dataset.wfListCart = detailOnly ? "false" : "true";
      slot.dataset.wfVariants = Array.isArray(item.variants) && item.variants.length ? "true" : "false";
      var signature = JSON.stringify([!!state, detailOnly, actionFor(item), item.variants || [], item.unit, item["commerce-known"], item.selectionPending, item.selectionVariant, state && state.favoritesEnabled, state && state.favorites && state.favorites.some(function (x) { return x.productId === id; })]);
      if (slot.dataset.signature === signature) return;
      var previousQty = slot.querySelector(".wf-shop-qty"), previousVariant = slot.querySelector(".wf-shop-variant");
      var qtyValue = previousQty ? previousQty.value : "1", variantValue = previousVariant ? previousVariant.value : "";
      slot.dataset.signature = signature; slot.replaceChildren();
      var variant = null, qty = quantity(qtyValue), line = node("div", "wf-shop-actions__row");
      if (!detailOnly && Array.isArray(item.variants) && item.variants.length) {
        variant = node("select", "wf-shop-variant"); variant.setAttribute("aria-label", "Varijanta");
        variant.appendChild(new Option("Izaberite varijantu", "")); namedVariants.forEach(function (v) { variant.appendChild(new Option(v.label, v.id)); }); variant.value = variantValue; slot.appendChild(variant);
      }
      var action = actionFor(item), main = button(action === "inquiry" ? "Pošalji upit" : action === "unavailable" ? "Trenutno nedostupno" : "Dodaj u korpu", function () {
        if (!qty.reportValidity() || (variant && !variant.value)) { if (variant) { variant.setCustomValidity("Izaberite varijantu."); variant.reportValidity(); } return; }
        var data = { productId: id, variantId: variant ? variant.value : "", quantity: qty.value };
        if (actionFor(store.get(id), qty.value) === "inquiry") { global.location.assign(linkTo(state.paths.request, data)); return; }
        return mutate("add", data, function () { notify("Proizvod je dodat u korpu."); });
      });
      if (variant) variant.addEventListener("change", function () {
        variant.setCustomValidity(""); var selected = variant.value, item = store.get(id), selectionKey = key();
        item.selectionVariant = ""; item.selectionPending = !!selected; item.selectionKey = selectionKey;
        mount(host, []); if (!selected) return;
        mutate("selection", { productId: id, variantId: selected, quantity: qty.value }, function (result) {
          if (store.get(id).selectionKey !== selectionKey) return;
          var s = result.selection, offer = { id: id, selectionVariant: selected, selectionPending: false, "commerce-known": true, "ordering-mode": s.orderingMode,
            "price-known": s.priceKnown, price: Number(s.unitPrice), "regular-price": Number(s.regularPrice), "discount-percent": Number(s.discountPercent), "discount-active": Number(s.discountPercent) > 0,
            currency: s.currency, unit: s.unit, "stock-known": s.stockKnown, stock: s.stock };
          var root = host.querySelector("[data-commerce-enabled=true]");
          if (global.ElastycCatalogOffers && global.ElastycCatalogOffers.apply) global.ElastycCatalogOffers.apply(root, offer); else applyOffers(root, offer);
        }).catch(function () { if (store.get(id).selectionKey === selectionKey) { store.get(id).selectionPending = false; mount(host, []); } });
      });
      function refreshMain() {
        var current = store.get(id), currentAction = actionFor(current, qty.value);
        main.textContent = currentAction === "inquiry" ? "Pošalji upit" : currentAction === "unavailable" ? "Trenutno nedostupno" : "Dodaj u korpu";
        main.disabled = !state || current["commerce-known"] === false || current.selectionPending || (variant && !current.selectionVariant) || currentAction === "unavailable" || currentAction === "unknown";
        main.title = currentAction === "unknown" ? "Čeka se potvrda raspoloživosti." : "";
      }
      refreshMain(); qty.addEventListener("input", refreshMain);
      if (detailOnly) {
        slot.dataset.wfVariants = "false";
      } else {
        if (action === "buy" || action === "inquiry") { line.appendChild(qty); if (item.unit) { var unit = node("span", "wf-shop-unit", item.unit); line.appendChild(unit); } }
        line.appendChild(main);
      }
      if (state && state.favoritesEnabled) {
        var active = state.favorites.some(function (x) { return x.productId === id; });
        var heart = button("", function () { return mutate("favorite", { productId: id, selected: !active }); }, "wf-shop-heart");
        heart.appendChild(icon("heart")); heart.setAttribute("aria-label", active ? "Ukloni iz favorita" : "Sačuvaj u favorite"); heart.setAttribute("aria-pressed", active ? "true" : "false"); line.appendChild(heart);
      }
      slot.hidden = !line.childNodes.length;
      if (!slot.hidden) slot.appendChild(line);
    });
  }
  function applyOffers(root, item) {
    var host = root.closest(".wf-instance"), store = host && items.get(host);
    var old = store && store.get(String(item.id)); if (!old) return true;
    if (old.selectionVariant && item.selectionVariant !== old.selectionVariant) return false;
    store.set(String(item.id), Object.assign({}, old, item)); if (host) mount(host, []);
    return true;
  }
  function renderVariantList(host, card, item, slot) {
    var active = !!(state && state.favoritesEnabled && state.favorites.some(function (x) { return x.productId === item.id; }));
    var favoriteKey = JSON.stringify([!!state, state && state.favoritesEnabled, active]);
    if (slot.dataset.favoriteKey !== favoriteKey) {
      slot.dataset.favoriteKey = favoriteKey; slot.replaceChildren(); slot.dataset.wfVariants = "false";
      if (state && state.favoritesEnabled) {
        var heart = button("", function () { return mutate("favorite", { productId: item.id, selected: !active }); }, "wf-shop-heart");
        heart.appendChild(icon("heart")); heart.setAttribute("aria-label", active ? "Ukloni iz favorita" : "Sačuvaj u favorite"); heart.setAttribute("aria-pressed", active ? "true" : "false"); slot.appendChild(heart);
      }
    }
    var section = card.querySelector("[data-wf-variant-list]");
    if (!section) {
      section = node("section", "wf-variants"); section.setAttribute("data-wf-variant-list", ""); section.setAttribute("aria-label", "Varijante proizvoda");
      var layout = card.querySelector(".wf-detail__layout"); if (layout) layout.after(section); else card.appendChild(section);
    }
    var records = variantReads.get(host); if (!records) { records = new Map(); variantReads.set(host, records); }
    var record = records.get(item.id);
    if (!state) { if (!section.children.length) section.appendChild(node("p", "wf-shop-help", "Učitavanje varijanti…")); return; }
    if (!record || record.generation !== authGeneration) {
      record = { generation: authGeneration, status: "loading" }; records.set(item.id, record);
      section.hidden = false;
      section.replaceChildren(node("h2", "", "Varijante"), node("p", "wf-shop-help", "Učitavanje cena i raspoloživosti…")); section.setAttribute("aria-busy", "true");
      request("variants", { productId: item.id }, false).then(function (result) {
        if (!Array.isArray(result.variants)) throw new Error("Varijante trenutno nisu dostupne.");
        record.rows = result.variants; record.status = "ready"; mount(host, []);
      }).catch(function (error) {
        if (error.silent || record.generation !== authGeneration) return;
        record.status = "error"; section.removeAttribute("aria-busy"); section.replaceChildren(node("h2", "", "Varijante"), node("p", "wf-shop-help", error.message));
        section.appendChild(button("Pokušaj ponovo", function () { records.delete(item.id); mount(host, []); }));
      }); return;
    }
    if (record.status !== "ready" || section.dataset.renderedGeneration === item.id + ":" + record.generation) return;
    section.dataset.renderedGeneration = item.id + ":" + record.generation; section.removeAttribute("aria-busy"); section.replaceChildren(node("h2", "", "Varijante"));
    var namedRows = record.rows.filter(function (row) { return hasVariantName(row.variantLabel); });
    section.hidden = record.rows.length > 0 && !namedRows.length;
    if (section.hidden) { section.replaceChildren(); return; }
    if (!record.rows.length) { section.appendChild(node("p", "wf-shop-help", "Varijante su promenjene. Osvežite stranicu za aktuelni prikaz.")); return; }
    var list = node("div", "wf-variants__list"); list.setAttribute("role", "list"); section.appendChild(list);
    namedRows.forEach(function (row) {
      var line = node("div", "wf-variants__row"), info = node("div", "wf-variants__info"), controls = node("div", "wf-variants__controls"), qty = quantity("1");
      line.setAttribute("role", "listitem"); info.appendChild(node("h3", "", row.variantLabel));
      info.appendChild(node("strong", "wf-variants__price", row.priceKnown ? money(row.unitPrice, row.currency) + (row.unit ? " / " + row.unit : "") : "Cena na upit"));
      info.appendChild(node("p", "wf-shop-help", row.issue || (row.stockKnown ? Number(row.stock) > 0 ? "Na stanju" : "Dostupno na upit" : "Raspoloživost na upit")));
      qty.setAttribute("aria-label", "Količina — " + row.variantLabel);
      var status = node("p", "wf-variants__status"); status.setAttribute("role", "status");
      function action() { return actionFor({ "ordering-mode": row.orderingMode, "stock-known": row.stockKnown, stock: row.stock }, qty.value); }
      var main = button(action() === "inquiry" ? "Pošalji upit" : "Dodaj u korpu", function () {
        if (!qty.reportValidity()) return; status.textContent = "";
        var data = { productId: item.id, variantId: row.variantId, quantity: qty.value };
        if (action() === "inquiry") { global.location.assign(linkTo(state.paths.request, data)); return; }
        return mutate("add", data, function () { status.textContent = "Dodato u korpu."; }).catch(function (error) { if (!error.silent) status.textContent = error.message; });
      });
      function refresh() { var current = action(); main.textContent = current === "inquiry" ? "Pošalji upit" : current === "buy" ? "Dodaj u korpu" : "Trenutno nedostupno"; main.disabled = !row.eligible || current !== "inquiry" && (current !== "buy" || !row.priceKnown); main.setAttribute("aria-label", main.textContent + " — " + row.variantLabel); }
      refresh(); qty.addEventListener("input", refresh); controls.appendChild(qty); controls.appendChild(main); line.appendChild(info); line.appendChild(controls); line.appendChild(status); list.appendChild(line);
    });
  }
  var phoneLoader = null, phoneControls = new Map();
  function loadPhone() {
    if (!document.getElementById("elastyc-intl-tel-css")) {
      var css = node("link"); css.id = "elastyc-intl-tel-css"; css.rel = "stylesheet";
      css.href = "/common/intl-tel-input/dist/css/intlTelInput.min.css?v=29.1.2"; document.head.appendChild(css);
    }
    if (global.intlTelInput && global.intlTelInput.utils) return Promise.resolve(global.intlTelInput);
    if (phoneLoader) return phoneLoader;
    phoneLoader = new Promise(function (resolve, reject) {
      var script = node("script"), timer = global.setTimeout(failed, 15000);
      function failed() {
        global.clearTimeout(timer); script.onload = script.onerror = null; script.remove(); phoneLoader = null;
        reject(new Error("Kontrola telefona nije učitana. Pokušajte ponovo."));
      }
      script.src = "/common/intl-tel-input/dist/js/intlTelInputWithUtils.min.js?v=29.1.2";
      script.onerror = failed;
      script.onload = function () {
        if (!global.intlTelInput || !global.intlTelInput.utils) { failed(); return; }
        global.clearTimeout(timer); resolve(global.intlTelInput);
      };
      document.head.appendChild(script);
    });
    return phoneLoader;
  }
  function phoneControl(input) {
    var active = true, widget = null, observer = null, failed = false;
    var help = node("span", "wf-shop-help"), retry = node("button", "wf-shop-link", "Ponovo učitaj telefon");
    help.setAttribute("role", "status"); retry.type = "button"; retry.hidden = true;
    input.parentNode.appendChild(help); input.parentNode.appendChild(retry);
    function fit() {
      if (!active || !widget) return;
      var button = input.parentNode.querySelector(".iti__selected-country");
      if (button) input.style.setProperty("padding-left", (button.offsetWidth + 12) + "px", "important");
      var list = input.parentNode.querySelector(".iti__country-selector");
      if (list && input.offsetWidth) list.style.width = input.offsetWidth + "px";
    }
    function validity() {
      if (!input.value.trim()) return "";
      if (!widget) return failed ? "Ponovo učitajte kontrolu telefona pre slanja." : "Sačekajte učitavanje kontrole telefona.";
      return widget.isValidNumber() ? "" : "Unesite ispravan broj telefona za izabranu zemlju.";
    }
    function start() {
      failed = false; retry.hidden = true; help.hidden = false; help.textContent = "Učitavanje telefona…";
      loadPhone().then(function (factory) {
        if (!active || !input.isConnected) return;
        widget = factory(input, {
          initialCountry: "rs", countryOrder: ["rs", "ba", "hr", "me", "si", "mk"],
          countrySelectorMode: "DROPDOWN", countryNameLocale: "sr-Latn", separateDialCode: true,
          numberDisplayFormat: "NATIONAL", placeholderNumberPolicy: "OFF", strictMode: true,
          allowedNumberTypes: ["MOBILE", "FIXED_LINE"], allowNumberExtensions: false, allowPhonewords: false,
          uiTranslations: { searchPlaceholder: "Pretraga zemlje", selectedCountryAriaLabel: "Izaberite zemlju za telefonski broj",
            noCountrySelected: "Zemlja nije izabrana", countryListAriaLabel: "Zemlje", clearSearchAriaLabel: "Očisti pretragu", searchEmptyState: "Nema rezultata" }
        });
        widget.setDisabled(input.disabled); widget.setReadonly(input.readOnly); fit();
        help.textContent = ""; help.hidden = true; input.setCustomValidity(validity());
        if (global.ResizeObserver) {
          observer = new global.ResizeObserver(fit); observer.observe(input);
          var countryButton = input.parentNode.querySelector(".iti__selected-country"); if (countryButton) observer.observe(countryButton);
        }
      }).catch(function () {
        if (!active) return;
        failed = true; help.textContent = "Kontrola telefona nije učitana."; retry.hidden = false;
        input.setCustomValidity(validity());
      });
    }
    retry.addEventListener("click", start);
    input.addEventListener("countrychange", function () { input.setCustomValidity(validity()); fit(); });
    var control = {
      validate: function (format) {
        input.setCustomValidity(validity());
        if (format && widget && input.value.trim() && input.checkValidity()) widget.setNumber(widget.getNumber());
      },
      value: function () { return input.value.trim() && widget ? widget.getNumber() : ""; },
      setDisabled: function (disabled) { if (widget) widget.setDisabled(disabled); },
      destroy: function () { active = false; if (observer) observer.disconnect(); if (widget) widget.destroy(); phoneControls.delete(input); }
    };
    phoneControls.set(input, control); start(); return control;
  }
  function clearPhones(root) {
    phoneControls.forEach(function (control, input) { if (root.contains(input)) control.destroy(); });
  }
  var emailControls = new WeakMap();
  function emailControl(input) {
    var touched = false, error = node("span", "wf-shop-error");
    error.id = "wf-email-error-" + key(); error.hidden = true; error.setAttribute("aria-live", "polite");
    input.setAttribute("aria-describedby", error.id); input.inputMode = "email";
    input.setAttribute("autocapitalize", "none"); input.spellcheck = false;
    input.parentNode.appendChild(error);
    function validate(format, show) {
      if (format) input.value = input.value.trim();
      var value = input.value.trim(), parts = value.split("@"), local = parts[0], domain = parts[1] || "";
      var atom = /^[a-z0-9!#$%&'*+\/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+\/=?^_`{|}~-]+)*$/i;
      var labels = domain.split("."), valid = parts.length === 2 && local.length <= 64 && atom.test(local) && labels.length > 1 && labels.every(function (label) { return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label); });
      var message = !value ? input.required ? "Unesite email adresu." : "" : !valid || value.length > input.maxLength ? "Unesite ispravnu email adresu." : "";
      input.setCustomValidity(message);
      if (!message && input.validity.typeMismatch) message = "Unesite ispravnu email adresu.";
      touched = touched || !!show;
      error.textContent = touched ? message : ""; error.hidden = !error.textContent;
      if (touched && message) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    }
    input.addEventListener("input", function () { validate(false, false); });
    input.addEventListener("focusout", function () { validate(true, true); });
    var control = { validate: validate }; emailControls.set(input, control); return control;
  }
  function contactValidity(form, format) {
    var email = form.querySelector('[name="email"]'), phone = form.querySelector('[name="phone"]');
    if (email) {
      emailControls.get(email).validate(format, format);
    }
    if (phone) {
      var control = phoneControls.get(phone);
      if (control) control.validate(format);
    }
  }
  function field(form, label, name, type, required, autocomplete) {
    var wrap = node(type === "tel" ? "div" : "label", "wf-shop-field"), input = node(type === "textarea" ? "textarea" : "input");
    var caption = node(type === "tel" ? "label" : "span", "", label + (required ? " *" : ""));
    if (type === "tel") { input.id = "wf-phone-" + key(); caption.htmlFor = input.id; }
    wrap.appendChild(caption); input.name = name;
    if (type !== "textarea") input.type = type || "text"; input.required = !!required; input.maxLength = type === "textarea" ? 2000 : 160;
    if (type === "tel") { input.maxLength = 60; input.inputMode = "tel"; }
    if (autocomplete) input.autocomplete = autocomplete; wrap.appendChild(input); form.appendChild(wrap);
    if (type === "email") emailControl(input);
    return input;
  }
  function selected(root, name) { var input = root.querySelector('[name="' + name + '"]'); return input ? input.value.trim() : ""; }
  function detailsData(form) {
    var result = {}; ["firstName", "lastName", "email", "phone", "street", "number", "postalCode", "city", "note", "delivery", "pickup", "payment", "addressId"].forEach(function (name) { result[name] = name === "phone" ? phoneControls.get(form.querySelector('[name="phone"]')).value() : selected(form, name); }); return result;
  }
  function optionField(form, label, name, options) {
    if (!options || !options.length) return null;
    var wrap = node("label", "wf-shop-field"), select = node("select"); select.name = name; select.required = true;
    wrap.appendChild(node("span", "", label)); options.forEach(function (option) { select.appendChild(new Option(option.label, option.id)); }); wrap.appendChild(select); form.appendChild(wrap); return select;
  }
  function renderInquiryPending(root) {
    if (root.dataset.pendingInquiry === "true") return;
    root.dataset.pendingInquiry = "true"; root.replaceChildren();
    var form = node("form", "wf-shop-form"), draft = {};
    inquiryDrafts.set(root, draft); form.setAttribute("aria-busy", "true");
    field(form, "Ime", "firstName", "text", true, "given-name"); field(form, "Prezime", "lastName", "text", true, "family-name");
    field(form, "Email", "email", "email", true, "email"); field(form, "Telefon (opciono)", "phone", "tel", false, "tel");
    field(form, "Napomena (opciono)", "note", "textarea", false);
    form.addEventListener("input", function (event) { if (event.target.name) draft[event.target.name] = event.target.value; });
    form.addEventListener("submit", function (event) { event.preventDefault(); });
    var send = node("button", "wf-shop-btn", "Pošalji upit za ponudu"); send.type = "submit"; send.disabled = true;
    form.appendChild(send); var status = node("p", "wf-shop-help", "Učitavanje podataka forme…"); status.setAttribute("role", "status");
    root.appendChild(form); root.appendChild(status);
  }
  function cartRows(root, editable, source) {
    var list = node("div", "wf-shop-lines"); (source || state.lines).forEach(function (line) {
      var row = node("article", "wf-shop-line");
      if (line.imageUrl) { var img = node("img"); img.src = line.imageUrl; img.alt = ""; img.loading = "lazy"; row.appendChild(img); }
      var body = node("div", "wf-shop-line__body"), title = node("a", "", line.name || line.productId);
      title.href = linkTo(state.paths.product, { id: line.productId }); body.appendChild(title);
      body.appendChild(node("small", "", [line.variantLabel || "", line.productId].filter(Boolean).join(" · ")));
      body.appendChild(node("span", "", line.priceKnown ? money(line.unitPrice, line.currency) + (line.unit ? " / " + line.unit : "") : "Cena na upit"));
      if (line.issue) body.appendChild(node("p", "wf-shop-error", line.issue)); row.appendChild(body);
      var controls = node("div", "wf-shop-line__controls");
      if (editable) {
        var q = quantity(line.quantity); controls.appendChild(q);
        controls.appendChild(button("Sačuvaj", function () { if (!q.reportValidity()) return; return mutate("set", { lineId: line.lineId, quantity: q.value }); }, "wf-shop-link"));
        controls.appendChild(button("Ukloni", function () { return mutate("remove", { lineId: line.lineId }); }, "wf-shop-link"));
      } else controls.appendChild(node("span", "", line.quantity + " " + (line.unit || "kom")));
      controls.appendChild(node("strong", "", line.priceKnown ? money(line.total, line.currency) : "—")); row.appendChild(controls); list.appendChild(row);
    }); root.appendChild(list);
  }
  function totals(root, totals) {
    if (!totals) return; var box = node("div", "wf-shop-totals");
    [["Osnovica", totals.net], ["PDV", totals.tax], ["Ukupno", totals.gross]].forEach(function (pair) {
      var row = node("div"); row.appendChild(node("span", "", pair[0])); row.appendChild(node("strong", "", money(pair[1], totals.currency))); box.appendChild(row);
    }); root.appendChild(box);
    root.appendChild(node("p", "wf-shop-help", "Cene uključuju PDV. Eventualni trošak dostave potvrđuje prodaja prilikom obrade porudžbine."));
  }
  function renderCart(root) {
    if (!state.lines.length) { root.appendChild(node("p", "wf-shop-empty", "Vaša korpa je prazna.")); var back = node("a", "wf-shop-btn", "Pogledaj ponudu"); back.href = linkTo(state.paths.catalog); root.appendChild(back); return; }
    cartRows(root, true); totals(root, state.totals);
    var next = node("a", "wf-shop-btn", "Nastavi ka porudžbini"); next.href = linkTo(state.paths.checkout); root.appendChild(next);
  }
  function renderFavorites(root) {
    if (!state.favoritesEnabled) { root.appendChild(node("p", "wf-shop-empty", "Favoriti nisu uključeni za ovaj sajt.")); return; }
    if (!state.favorites.length) { root.appendChild(node("p", "wf-shop-empty", "Sačuvajte proizvode koji vas zanimaju klikom na srce.")); return; }
    state.favorites.forEach(function (item) {
      var row = node("article", "wf-shop-line"), a = node(item.available === false ? "span" : "a", "", item.name || item.productId);
      if (item.imageUrl) { var img = node("img"); img.src = item.imageUrl; img.alt = ""; img.loading = "lazy"; row.appendChild(img); }
      if (item.available !== false) a.href = linkTo(state.paths.product, { id: item.productId }); row.appendChild(a);
      row.appendChild(button("Ukloni", function () { return mutate("favorite", { productId: item.productId, selected: false }); }, "wf-shop-link")); root.appendChild(row);
    });
  }
  function renderCheckout(root, inquiry) {
    var returnedPayment = new URLSearchParams(global.location.search).get("paymentAttempt");
    if (!inquiry && returnedPayment && /^[a-f0-9]{32}$/.test(returnedPayment)) {
      root.appendChild(node("p", "wf-shop-help", "Provera statusa plaćanja…"));
      mutate("payment-status", { attemptId: returnedPayment }, function (result) { renderPayment(root, result.payment); }).catch(function (error) { root.replaceChildren(node("p", "wf-shop-error", error.message)); });
      return;
    }
    var rollbackTest = state.testMode === "rollback", realPurchase = !!state.purchase;
    if (realPurchase) root.appendChild(node("p", "wf-shop-preview", "Stvarna probna kupovina · " + money(state.purchase.amount, state.purchase.currency) + ". Jedan artikal, preuzimanje u objektu. Postojeća korpa ostaje sačuvana. Porudžbinu i plaćanje potvrđujete zasebno."));
    if (rollbackTest && state.authenticated) {
      root.appendChild(node("p", "wf-shop-preview", "Za ograničeni test odjavite kupca. CMS prijava ostaje aktivna.")); return;
    }
    if (!inquiry && !state.lines.length) { renderCart(root); return; }
    if (!inquiry && !state.authenticated && !state.guestCheckout) {
      root.appendChild(node("p", "", "Prijavite se da nastavite poručivanje.")); var login = node("a", "wf-shop-btn", "Prijava"); login.href = linkTo(state.paths.account); root.appendChild(login); return;
    }
    if (inquiry) {
      var params = new URLSearchParams(global.location.search); var productId = params.get("productId") || "";
      if (!productId) { root.appendChild(node("p", "wf-shop-error", "Izaberite proizvod za upit.")); return; }
      root.appendChild(node("p", "wf-shop-help", "Upit za artikal " + productId + (rollbackTest ? "." : ". Odgovor ćemo poslati na vaš email.")));
    }
    if (rollbackTest) root.appendChild(node("p", "wf-shop-preview", "Ograničeni test: koristi označene test podatke, proverava zaštitu i vraća poslovni upis. Nema slanja kupcu."));
    var form = node("form", "wf-shop-form"), panels = [], currentStep = 0, stepButtons = [], furthestStep = 0;
    form.noValidate = true; form.dataset.inquiry = inquiry ? "true" : "false";
    var contactPanel = form, deliveryPanel = form, paymentPanel = form;
    if (!inquiry) {
      var stepsNav = node("nav", "wf-shop-steps"); stepsNav.setAttribute("aria-label", "Koraci porudžbine");
      ["Kontakt i podaci", "Isporuka", "Plaćanje i potvrda"].forEach(function (title, index) {
        var control = button((index + 1) + ". " + title, function () { if (index <= furthestStep) goStep(index); }, "wf-shop-step");
        control.setAttribute("aria-controls", "wf-checkout-step-" + index); stepsNav.appendChild(control); stepButtons.push(control);
        var panel = node("section", "wf-shop-step-panel"); panel.id = "wf-checkout-step-" + index;
        var heading = node("h2", "", title); heading.tabIndex = -1; panel.appendChild(heading); panels.push(panel);
      });
      root.appendChild(stepsNav); contactPanel = panels[0]; deliveryPanel = panels[1]; paymentPanel = panels[2];
      panels.forEach(function (panel) { form.appendChild(panel); });
      if (!state.authenticated) contactPanel.appendChild(node("p", "wf-shop-help", "Nastavite bez naloga ili se prijavite da koristite svoje podatke i sačuvane adrese."));
    }
    field(contactPanel, "Ime", "firstName", "text", true, "given-name"); field(contactPanel, "Prezime", "lastName", "text", true, "family-name");
    field(contactPanel, "Email", "email", "email", true, "email"); field(contactPanel, "Telefon (opciono)", "phone", "tel", false, "tel");
    var customer = state.customer || {}, profileContact = customer.contact || {};
    ["firstName", "lastName", "email", "phone"].forEach(function (name) { var input = contactPanel.querySelector('[name="' + name + '"]'); if (input && typeof profileContact[name] === "string") input.value = profileContact[name]; });
    if (!inquiry) {
      var delivery = optionField(deliveryPanel, "Isporuka / preuzimanje", "delivery", state.deliveryOptions), address = node("div", "wf-shop-address");
      var addresses = Array.isArray(customer.addresses) ? customer.addresses : [], savedAddress = null;
      if (addresses.length) {
        var choices = [{id:"",label:"Unesi novu adresu"}].concat(addresses.map(function (item) { return {id:item.id,label:[item.label, item.street + " " + item.number, item.postalCode + " " + item.city].filter(Boolean).join(" · ")}; }));
        savedAddress = optionField(deliveryPanel, "Adresa za isporuku", "addressId", choices); savedAddress.required = false;
      }
      field(address, "Ulica", "street", "text", true, "address-line1"); field(address, "Broj", "number", "text", true, "address-line2");
      field(address, "Poštanski broj", "postalCode", "text", true, "postal-code"); field(address, "Mesto", "city", "text", true, "address-level2"); deliveryPanel.appendChild(address);
      if (savedAddress) {
        var newAddress = {};
        savedAddress.addEventListener("change", function () {
          var chosen = addresses.find(function (item) { return item.id === savedAddress.value; });
          ["street", "number", "postalCode", "city"].forEach(function (name) { var input = address.querySelector('[name="' + name + '"]'); if (chosen) { if (!input.readOnly) newAddress[name] = input.value; input.value = chosen[name]; } else input.value = newAddress[name] || ""; input.readOnly = !!chosen; });
          invalidateQuote();
        });
      }
      if (state.authenticated) {
        deliveryPanel.appendChild(button("Nova adresa", function () {
          if (savedAddress) { savedAddress.value = ""; savedAddress.dispatchEvent(new Event("change")); }
          address.querySelector("input").focus();
        }, "wf-shop-link wf-shop-new-address"));
        address.appendChild(node("p", "wf-shop-help", "Nova adresa biće sačuvana u vašim dostavnim adresama nakon potvrde porudžbine."));
      }
      var pickup = optionField(deliveryPanel, "Mesto preuzimanja", "pickup", state.pickupOptions);
      function toggleAddress() {
        var pick = delivery && delivery.value === "pickup"; address.hidden = pick;
        address.querySelectorAll("input").forEach(function (el) { el.required = !pick; });
        if (savedAddress) savedAddress.parentNode.hidden = pick;
        if (pickup) { pickup.parentNode.hidden = !pick; pickup.required = !!pick; }
      } if (delivery) delivery.addEventListener("change", toggleAddress); toggleAddress();
      var paymentSelect = optionField(paymentPanel, "Način plaćanja", "payment", state.paymentOptions);
      if ((state.paymentOptions || []).some(function (item) { return item.kind === "card"; })) paymentPanel.appendChild(node("p", "wf-shop-help", realPurchase ? "Kartica: AllSecure — stvarno plaćanje. Podatke kartice unosite na stranici banke." : "Kartica: Bankart TEST. Podatke kartice unosite na stranici banke."));
    }
    field(paymentPanel, "Napomena (opciono)", "note", "textarea", false);
    if(inquiry){var displayNote=(new URLSearchParams(global.location.search).get("note")||"").slice(0,300);if(displayNote)form.elements.namedItem("note").value=displayNote;}
    if (inquiry && inquiryDrafts.has(root)) {
      var pendingDraft = inquiryDrafts.get(root);
      Object.keys(pendingDraft).forEach(function (name) { var input = form.elements.namedItem(name); if (input) input.value = pendingDraft[name]; });
      inquiryDrafts.delete(root); delete root.dataset.pendingInquiry;
    }
    if (rollbackTest) {
      var testValues = {firstName:"Webfront",lastName:"TEST",email:"commerce-test@example.invalid",phone:"",street:"Test",number:"1",postalCode:"11000",city:"Test",note:"[WEBFRONT TEST " + state.testRunId + "]"};
      Object.keys(testValues).forEach(function (name) {
        var input = form.elements.namedItem(name);
        if (input) { input.value = testValues[name]; input.readOnly = true; input.autocomplete = "off"; }
      });
    }
    var errorBox = node("p", "wf-shop-error"); errorBox.setAttribute("role", "alert"); form.appendChild(errorBox);
    var sendingStatus = node("p", "wf-shop-help wf-shop-sending"); sendingStatus.setAttribute("role", "status"); sendingStatus.hidden = true; form.appendChild(sendingStatus);
    var review = node("div", "wf-shop-review"), submit = node("button", "wf-shop-btn", inquiry ? (rollbackTest ? "Pokreni test upita" : "Pošalji upit za ponudu") : "Proveri i prikaži pregled"); submit.type = "submit";
    var navigation = node("div", "wf-shop-step-actions"), back = null;
    if (!inquiry) { back = button("Nazad", function () { goStep(Math.max(0, currentStep - 1)); }, "wf-shop-link"); navigation.appendChild(back); }
    navigation.appendChild(submit); form.appendChild(navigation);
    var widgetId = null, confirm = null, confirming = false, requestingQuote = false, challenge = null, lockedFields = [];
    var needsProtection = realPurchase || ((!state.preview || rollbackTest) && (!state.authenticated || rollbackTest));
    var protectionReady = !needsProtection, protectionStatus = null, retryProtection = null;
    function pendingButton(control, pending, label) {
      if (!control) return;
      if (pending) {
        if (!control.hasAttribute("aria-busy")) control.dataset.idleLabel = control.textContent;
        control.setAttribute("aria-busy", "true"); control.textContent = label;
      } else if (control.hasAttribute("aria-busy")) {
        control.removeAttribute("aria-busy"); control.textContent = control.dataset.idleLabel; delete control.dataset.idleLabel;
      }
    }
    function updateConfirmation() {
      if (confirm) confirm.disabled = confirming || !quote || !protectionReady;
      if (inquiry) submit.disabled = requestingQuote || confirming || !protectionReady;
      pendingButton(submit, requestingQuote || (inquiry && confirming), inquiry ? "Šaljem upit…" : "Proveravam podatke…");
      pendingButton(confirm, confirming, inquiry ? "Šaljem upit…" : "Šaljem porudžbinu…");
      sendingStatus.hidden = !requestingQuote && !confirming;
      sendingStatus.textContent = sendingStatus.hidden ? "" : inquiry ? "Šaljemo vaš upit. Sačekajte potvrdu." : confirming ? "Šaljemo porudžbinu. Sačekajte potvrdu." : "Proveravamo podatke. Sačekajte.";
    }
    function protectionState(ready, message, retry) {
      protectionReady = ready;
      if (protectionStatus) {
        protectionStatus.textContent = message; protectionStatus.hidden = inquiry && ready;
        if (ready) delete protectionStatus.dataset.wfProtectionError;
      }
      if (retryProtection) retryProtection.hidden = !retry;
      updateConfirmation();
    }
    function invalidateQuote() { quote = null; confirm = null; review.replaceChildren(); submit.hidden = false; }
    function validStep(index) {
      contactValidity(form, true);
      var invalid = Array.from(panels[index].querySelectorAll("input,select,textarea")).find(function (input) { return !input.checkValidity(); });
      if (!invalid) return true;
      if (panels[index].hidden) goStep(index, false);
      invalid.reportValidity(); return false;
    }
    function goStep(index, focus) {
      currentStep = index; furthestStep = Math.max(furthestStep, index);
      panels.forEach(function (panel, i) { panel.hidden = i !== index; stepButtons[i].setAttribute("aria-current", i === index ? "step" : "false"); stepButtons[i].disabled = i > furthestStep; });
      back.hidden = index === 0; review.hidden = index !== 2;
      submit.textContent = index === 0 ? "Nastavi na isporuku" : index === 1 ? "Nastavi na plaćanje" : "Proveri i prikaži pregled";
      submit.hidden = index === 2 && !!quote;
      if (index === 2 && needsProtection && state.protection && state.protection.provider === "turnstile") loadProtection();
      if (focus !== false) panels[index].querySelector("h2").focus();
    }
    function resetProtection() {
      if (!needsProtection) return;
      protectionState(false, "Provera zaštite je u toku…", false);
      try {
        if (widgetId !== null && global.turnstile) global.turnstile.reset(widgetId);
        else loadProtection();
      } catch (error) { protectionState(false, "Zaštita nije uspela. Ponovite proveru pre slanja.", true); }
    }
    function submitQuote() {
      if (!quote || confirming || !protectionReady) return;
      var token = selected(form, "cf-turnstile-response");
      if (needsProtection && !token) { protectionState(false, "Potvrdite zaštitu pre slanja.", true); return; }
      confirming = true; updateConfirmation();
      return mutate("submit", { quoteId: quote.id, protectionToken: token }, function (result) {
        var test = result.receipt.test;
        clearPhones(root);
        if (widgetId !== null && global.turnstile) { try { global.turnstile.remove(widgetId); } catch (error) {} widgetId = null; }
        if (result.receipt.paymentRequired && !test) {
          var livePayment = result.receipt.paymentEnvironment === "live";
          root.replaceChildren(); root.appendChild(node("h2", "", livePayment ? "Porudžbina je primljena" : "Pregled je potvrđen"));
          root.appendChild(node("p", "wf-shop-preview", livePayment ? "Porudžbina " + result.receipt.caseKey + " je kreirana. Plaćanje još nije potvrđeno. Nastavite na bezbednu AllSecure stranicu." : "Bankart TEST: nastavite na test stranicu banke. Poslovna narudžbina nije kreirana."));
          root.appendChild(button(livePayment ? "Nastavi na AllSecure plaćanje" : "Nastavi na Bankart TEST", function () { return mutate("payment-start", { checkoutId: result.receipt.checkoutId }, function (reply) { renderPayment(root, reply.payment); if (reply.payment.redirectUrl) global.location.assign(reply.payment.redirectUrl); }); }));
          return;
        }
        root.replaceChildren(); root.appendChild(node("h2", "", test && test.rolledBack ? "Stvarni test je prošao" : result.receipt.preview ? "Provera je uspešna" : inquiry ? "Upit je poslat" : "Porudžbina je primljena"));
        root.appendChild(node("p", "", test && test.rolledBack ? "Zaštita je potvrđena. Provereni su predmet, dokument, stavke i veza. Test upis je vraćen." : result.receipt.preview ? "Ovo je pregled. Stvarna poslovna dokumenta nisu kreirana." : "Vaš broj: " + result.receipt.caseKey));
      }).catch(function (error) {
        errorBox.textContent = error.message;
        if (error.status === 409) invalidateQuote();
        resetProtection();
      }).finally(function () { confirming = false; updateConfirmation(); });
    }
    form.addEventListener("input", function (event) {
      if (event.target && event.target.name === "cf-turnstile-response") return;
      if (inquiry && (requestingQuote || confirming)) return;
      contactValidity(form, false); invalidateQuote();
    });
    form.addEventListener("countrychange", function () { if (!requestingQuote && !confirming) invalidateQuote(); });
    form.addEventListener("focusout", function () { contactValidity(form, true); });
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (requestingQuote || confirming) return;
      contactValidity(form, true);
      if (!inquiry && currentStep < 2) { if (validStep(currentStep)) goStep(currentStep + 1); return; }
      if (!inquiry) { for (var index = 0; index < panels.length; index++) { if (!validStep(index)) return; } }
      else if (!form.reportValidity()) return;
      var data = { contact: detailsData(form), kind: inquiry ? "inquiry" : "order" };
      if (inquiry) { var p = new URLSearchParams(global.location.search); data.productId = p.get("productId"); data.variantId = p.get("variantId") || ""; data.quantity = p.get("quantity") || "1"; }
      if (inquiry && !protectionReady) return;
      errorBox.textContent = "";
      requestingQuote = true; submit.disabled = true; updateConfirmation();
      // Prevent edits from changing the contact between quote validation and submission.
      if (inquiry) {
        lockedFields = Array.from(form.elements).map(function (input) { return { input: input, disabled: input.disabled }; });
        lockedFields.forEach(function (field) { field.input.disabled = true; });
        phone.setDisabled(true);
      }
      var quoteRequest = inquiry && quote ? Promise.resolve() : mutate("quote", data, function (result) {
        quote = result.quote;
        if (inquiry) return;
        review.replaceChildren(); submit.hidden = true;
        review.appendChild(node("h2", "", inquiry ? "Pregled upita" : "Pregled porudžbine"));
        if (!inquiry) {
          var details = detailsData(form), summary = node("div", "wf-shop-confirmation-details");
          summary.appendChild(node("p", "", details.firstName + " " + details.lastName + " · " + details.email));
          summary.appendChild(node("p", "", details.delivery === "pickup" ? "Preuzimanje: " + ((state.pickupOptions || []).find(function (item) { return item.id === details.pickup; }) || {}).label : [details.street + " " + details.number, details.postalCode + " " + details.city].join(", ")));
          summary.appendChild(node("p", "", "Plaćanje: " + (((state.paymentOptions || []).find(function (item) { return item.id === details.payment; }) || {}).label || "Po dogovoru")));
          review.appendChild(summary);
        }
        cartRows(review, false, quote.lines); if (!inquiry) totals(review, quote.totals);
        if (quote.realPurchase) review.appendChild(node("p", "wf-shop-preview", "Potvrdom se kreira stvarna porudžbina. Kartično plaćanje pokrećete tek na sledećem ekranu."));
        if (quote.preview && !quote.realPurchase && !rollbackTest) review.appendChild(node("p", "wf-shop-preview", "Candidate pregled: završni korak proverava tok bez kreiranja stvarne porudžbine ili ponude."));
        confirm = node("button", "wf-shop-btn", rollbackTest ? (inquiry ? "Pokreni test upita" : "Pokreni test porudžbine") : (inquiry ? "Pošalji upit za ponudu" : quote.realPurchase ? "Potvrdi stvarnu porudžbinu" : "Potvrdi porudžbinu"));
        confirm.type = "button";
        confirm.addEventListener("click", submitQuote); review.appendChild(confirm); updateConfirmation();
      });
      quoteRequest.then(function () { if (inquiry && form.isConnected) return submitQuote(); })
        .catch(function (error) { errorBox.textContent = error.message; })
        .finally(function () {
          requestingQuote = false;
          if (inquiry) { lockedFields.forEach(function (field) { field.input.disabled = field.disabled; }); phone.setDisabled(false); }
          submit.disabled = false; updateConfirmation();
        });
    }); root.appendChild(form); root.appendChild(review);
    var protectionScript = null;
    function loadProtection() {
      if (!form.isConnected) return;
      if (global.turnstile) { challengeRender(); return; }
      if (protectionScript) return;
      var script = node("script"); protectionScript = script;
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; script.async = true;
      script.onload = function () {
        protectionScript = null;
        if (!form.isConnected) return;
        if (global.turnstile) challengeRender();
        else protectionState(false, "Zaštita se nije učitala. Ponovite proveru.", true);
      };
      script.onerror = function () { script.remove(); protectionScript = null; if (form.isConnected) protectionState(false, "Zaštita se nije učitala. Ponovite proveru.", true); };
      document.head.appendChild(script);
    }
    function challengeRender() {
      if (!form.isConnected || widgetId !== null) return;
      try {
        widgetId = global.turnstile.render(challenge, {
          sitekey: state.protection.siteKey, action: "case-form", cData: "commerce-checkout", appearance: inquiry ? "interaction-only" : "always",
          theme: protectionTheme(root),
          retry: "auto", "retry-interval": 8000, "refresh-expired": "auto", "refresh-timeout": "auto",
          callback: function (token) { if (form.isConnected) protectionState(typeof token === "string" && token !== "", token ? "Zaštita je potvrđena." : "Potvrdite zaštitu pre slanja.", !token); },
          "error-callback": function (code) {
            if (form.isConnected) {
              var reference = typeof code === "string" && /^[0-9]{6}$/.test(code) ? code : "unknown";
              protectionStatus.dataset.wfProtectionError = reference;
              var configurationError = /^(110100|110110|110200|400020|400021|400070)$/.test(reference);
              protectionState(false, configurationError ? "Zaštita sajta trenutno nije dostupna. Pokušajte kasnije." : "Provera zaštite je prekinuta. Automatski pokušavamo ponovo…", true);
            }
            return true;
          },
          "expired-callback": function () { if (form.isConnected) protectionState(false, "Obnavljamo proveru zaštite…", true); },
          "timeout-callback": function () { if (form.isConnected) protectionState(false, "Provera zaštite je istekla. Automatski pokušavamo ponovo…", true); }
        });
      } catch (error) { protectionState(false, "Zaštita nije uspela. Ponovite proveru pre slanja.", true); }
    }
    if (needsProtection) {
      var protection = node("div", "wf-shop-protection" + (inquiry ? " wf-shop-protection--quiet" : ""));
      challenge = node("div", "wf-shop-protection__widget");
      protectionStatus = node("p", "wf-shop-help", "Provera zaštite je u toku…"); protectionStatus.setAttribute("role", "status");
      retryProtection = node("button", "wf-shop-link", "Ponovi proveru"); retryProtection.type = "button"; retryProtection.hidden = true;
      retryProtection.addEventListener("click", resetProtection);
      protection.appendChild(challenge); protection.appendChild(protectionStatus); protection.appendChild(retryProtection); paymentPanel.appendChild(protection);
      if (state.protection && state.protection.provider === "turnstile") { if (inquiry || currentStep === 2) loadProtection(); }
      else protectionState(false, "Zaštita trenutno nije dostupna. Pokušajte ponovo kasnije.", false);
    }
    var phone = phoneControl(form.querySelector('[name="phone"]'));
    contactValidity(form, true); updateConfirmation();
    if (!inquiry) {
      goStep(0, false);
      if (savedAddress && savedAddress.value) savedAddress.dispatchEvent(new Event("change"));
    }
  }
  function renderPayment(root, payment) {
    var live = payment.environment === "live";
    root.replaceChildren(); root.appendChild(node("h2", "", live ? "AllSecure — plaćanje" : "Bankart / NLB — test plaćanje"));
    var labels = {starting:"Provera pokrenutog plaćanja je u toku.",redirect:"Nastavite plaćanje na stranici banke.",pending:"Banka obrađuje plaćanje.",unknown:"Ishod još nije potvrđen. Proverite status pre novog pokušaja.",authorized:"Predautorizacija je potvrđena. Sredstva nisu konačno naplaćena.",captured:"Plaćanje je potvrđeno.",failed:"Banka nije odobrila plaćanje.",cancelled:"Plaćanje je otkazano.",expired:"Plaćanje je isteklo."};
    root.appendChild(node("p", "wf-shop-preview", (live ? "Stvarno plaćanje · " : "TEST režim · ") + money(payment.amount, payment.currency)));
    root.appendChild(node("p", "", labels[payment.state] || "Proverite status plaćanja."));
    if (payment.redirectUrl) { var next = node("a", "wf-shop-btn", live ? "Otvori AllSecure plaćanje" : "Otvori Bankart TEST"); next.href = payment.redirectUrl; next.rel = "noreferrer"; root.appendChild(next); }
    root.appendChild(button("Proveri status plaćanja", function () { return mutate("payment-status", {attemptId:payment.id}, function (reply) {renderPayment(root, reply.payment);}); }, "wf-shop-link"));
    if (payment.retryAllowed) root.appendChild(button("Pokušaj ponovo", function () { return mutate("payment-start", {checkoutId:payment.checkoutId}, function (reply) {renderPayment(root, reply.payment);if(reply.payment.redirectUrl) global.location.assign(reply.payment.redirectUrl);}); }));
  }
  function renderAccount(root) {
    if (!global.ElastycFrontAuth) { root.appendChild(node("p", "", "Prijava se učitava…")); var script = node("script"); script.src = "/common/Elastyc/FrontAuth/front-auth.js"; script.onload = function () { root.replaceChildren(); renderAccount(root); }; script.onerror = function () { root.textContent = "Prijava trenutno nije dostupna."; }; document.head.appendChild(script); return; }
    global.ElastycFrontAuth.session({ apiBase: "" }).then(function (user) {
      root.replaceChildren();
      if (user) {
        root.appendChild(node("p", "", "Prijavljeni ste. Korpa i favoriti čuvaju se uz vaš nalog."));
        root.appendChild(button("Odjavi se", function () {
          return global.ElastycFrontAuth.logout({ apiBase: "" }).then(function (ok) {
            if (!ok) throw new Error("Odjava nije uspela.");
            // Do not leave account contents visible while a guest session is established.
            state = null; root.replaceChildren(); root.dataset.rendered = "false";
            return request("state", {}, false);
          }).catch(function (error) { notify(error.message, true); });
        })); return;
      }
      global.ElastycFrontAuth.init({ host: root, apiBase: "", returnUrl: linkTo(state.paths.cart), onSuccess: function () {
        return request("state", {}, false).then(function () { if (state.mergeAvailable && !ownsLegacySource()) return mutate("resume", {}, function () {}); }).then(function () { return synchronizeLocal(); }).then(function () { global.location.assign(linkTo(state.paths.cart)); });
      } });
    }).catch(function () { root.textContent = "Prijava trenutno nije dostupna."; });
  }
  function renderBusy() { document.querySelectorAll("[data-wf-shop-view]").forEach(function (root) { root.setAttribute("aria-busy", busy || refreshingAuth || root.dataset.pending === "true" ? "true" : "false"); }); }
  function renderPending(root) {
    var oldError=root.querySelector('[data-wf-shop-read-error]');if(oldError)oldError.remove();
    root.dataset.pending = "true"; root.setAttribute("aria-busy", "true");
    if (root.dataset.rendered === "true") {
      if (!root.querySelector("[data-wf-shop-updating]")) { var updating=node("p","wf-shop-help",root.dataset.wfShopView === "favorites"?"Osvežavanje omiljenih proizvoda…":"Obnavljanje proizvoda i cena…"); updating.dataset.wfShopUpdating="true"; updating.setAttribute("role","status"); root.prepend(updating); }
      return;
    }
    var box = node("div", "wf-shop-loading"); box.setAttribute("role", "status");
    box.appendChild(node("p", "wf-shop-help", root.dataset.wfShopView === "favorites" ? "Učitavanje omiljenih proizvoda…" : root.dataset.wfShopView === "cart" ? "Provera proizvoda i cena u korpi…" : "Priprema porudžbine…"));
    var skeleton = node("div", "wf-shop-loading__rows"); skeleton.setAttribute("aria-hidden", "true");
    var count=3;if(localMode && guestCart && ["cart","favorites"].indexOf(root.dataset.wfShopView)>=0){var local=guestCart.snapshot();count=Math.min(3,root.dataset.wfShopView === "favorites"?local.favorites.length:local.lines.length);}
    for (var i=0;i<count;i++) skeleton.appendChild(node("div", "wf-shop-loading__row"));
    box.appendChild(skeleton); root.replaceChildren(box);
  }
  function initialRead() {
    viewRoots.forEach(function (root) { if (["cart","favorites","checkout"].indexOf(root.dataset.wfShopView)>=0) renderPending(root); });
    return request("state", {}, false).then(function () {
      if (state.mergeAvailable && !ownsLegacySource()) return mutate("resume", {}, function () {});
    }).then(function () { return synchronizeLocal(); }).catch(readFailure);
  }
  function readFailure(error) {
      if (error && error.silent) return;
      viewRoots.forEach(function (root) {
        if (root.dataset.pending !== "true") return;
        delete root.dataset.pending; root.setAttribute("aria-busy", "false");
        var updating=root.querySelector('[data-wf-shop-updating]');if(updating)updating.remove();
        var message=node("p","wf-shop-error",root.dataset.rendered === "true"?"Osvežavanje nije uspelo. Prikazani su prethodno potvrđeni podaci.":"Učitavanje nije uspelo. Pokušajte ponovo."); message.setAttribute("role","alert");
        var failure=node("div");failure.dataset.wfShopReadError="true";failure.appendChild(message);failure.appendChild(button("Pokušaj ponovo",initialRead,"wf-shop-btn"));
        if(root.dataset.rendered === "true")root.prepend(failure);else root.replaceChildren(failure);
      });
      if (!error.silent) notify(error.message, true);
  }
  function authChanged(announce) {
    guestPreviewKey = "";
    document.documentElement.dataset.wfShopAuthenticated = "false";
    global.dispatchEvent(new CustomEvent("elastyc:commerce-auth-changed"));
    if (!endpoint) return Promise.resolve();
    var generation = ++authGeneration;
    state = null; localMode = false; guestStateRead = null; guestStateKey = ""; checkoutLocalSnapshot = null; csrf = ""; quote = null; busy = false; pendingMutations = 0; variantReads = new WeakMap(); refreshingAuth = true; queue = Promise.resolve(); stateRead = null; lastStateAt = 0;
    if (channel && announce !== false) channel.postMessage("auth-change");
    paintCounts(0, 0, false);
    viewRoots.forEach(function (root) {
      if (root.dataset.wfShopView === "account") return;
      clearPhones(root);
      inquiryDrafts.delete(root); delete root.dataset.pendingInquiry;
      root.replaceChildren(node("p", "wf-shop-help", "Učitavanje…")); root.dataset.rendered = "false";
    });
    document.querySelectorAll(".wf-instance").forEach(function (host) { mount(host, []); });
    renderBusy();
    return request("state", {}, false).then(function () {
      if (state && state.mergeAvailable && !ownsLegacySource()) return mutate("resume", {}, function () {});
    }).then(function () { return synchronizeLocal(); }).then(function () { if (localMode && !checkoutView() && !inquiryView()) return guestState(); }).catch(function (error) {
      if (!error.silent) notify("Obnova korpe nije završena. Osvežite stranicu da pokušate ponovo.", true);
      throw error;
    }).finally(function () { if (generation === authGeneration) { refreshingAuth = false; renderBusy(); } });
  }
  function render() {
    if (!state) return;
    document.documentElement.dataset.wfShopAuthenticated = state.authenticated ? "true" : "false";
    var contact = state.customer && state.customer.contact || {};
    global.dispatchEvent(new CustomEvent("elastyc:commerce-profile", {detail:{authenticated:!!state.authenticated,accountUrl:state.paths.account,displayName:[contact.firstName,contact.lastName].filter(Boolean).join(" ") || "Moj nalog"}}));
    paintCounts(Number.isInteger(state.cartCount) ? state.cartCount : state.lines.length,
      Number.isInteger(state.favoriteCount) ? state.favoriteCount : state.favorites.length, state.favoritesEnabled);
    document.querySelectorAll("[data-wf-favorites-link]").forEach(function (el) { el.href = linkTo(state.paths.favorites); });
    document.querySelectorAll("[data-wf-cart-link]").forEach(function (el) { el.href = linkTo(state.paths.cart); });
    document.querySelectorAll("a[href]").forEach(function (el) {
      var url; try { url = new URL(el.getAttribute("href"), global.location.href); } catch (error) { return; }
      if (url.origin === global.location.origin && url.pathname === state.paths.account && !url.search && !url.hash) el.href = linkTo(state.paths.account);
    });
    document.querySelectorAll(".wf-instance").forEach(function (host) { mount(host, []); });
    viewRoots.forEach(function (root) {
      if (localMode && guestCart && root.dataset.wfShopView === "checkout" && !checkoutLocalSnapshot) { if (root.dataset.localPending !== "true") { root.dataset.localPending = "true"; root.replaceChildren(node("p","wf-shop-help","Provera lokalne korpe…")); } root.dataset.rendered = "false"; return; }
      // Preserve form fields, focus and a reviewed quote during unrelated state updates.
      if (root.dataset.rendered === "true" && ["checkout", "request", "account"].indexOf(root.dataset.wfShopView) >= 0) return;
      var pendingFocus = root.dataset.pendingInquiry === "true" && root.contains(document.activeElement) ? document.activeElement.name : "";
      if (inquiryDrafts.has(root)) root.querySelectorAll("input,textarea").forEach(function (input) { if (input.name && input.value !== "" && !Object.prototype.hasOwnProperty.call(inquiryDrafts.get(root), input.name)) inquiryDrafts.get(root)[input.name] = input.value; });
      clearPhones(root); root.replaceChildren(); root.dataset.rendered = "true";
      delete root.dataset.pending;
      if (root.dataset.wfShopView === "cart") renderCart(root);
      if (root.dataset.wfShopView === "favorites") renderFavorites(root);
      if (root.dataset.wfShopView === "checkout") renderCheckout(root, false);
      if (root.dataset.wfShopView === "request") renderCheckout(root, true);
      if (root.dataset.wfShopView === "account") renderAccount(root);
      if (pendingFocus) { var restored = root.querySelector('[name="' + pendingFocus + '"]'); if (restored) restored.focus({preventScroll:true}); }
    }); paintGuestCounts(); renderBusy();
  }
  function scan() {
    document.querySelectorAll("[data-wf-shop-view]").forEach(function (root) { if (viewRoots.indexOf(root) < 0) viewRoots.push(root); });
    if (endpoint) { if (state && state.view && state.view !== readView()) request("state", {}, false).catch(function (error) { notify(error.message, true); }); else render(); return; }
    var host = document.querySelector("[data-wf-commerce-url]"); if (!host) { viewRoots.forEach(function (root) { root.textContent = "Za proveru korpe i formi otvorite direktan Candidate pregled."; }); return; }
    themeContrast(host);
    if (global.parent !== global && host.dataset.wfCatalogBridge === "true") { viewRoots.forEach(function (root) { root.textContent = "Za interaktivnu proveru korpe otvorite direktan Candidate pregled."; }); return; }
    endpoint = host.dataset.wfCommerceUrl;
    initializeGuest(host);
    if (inquiryView()) viewRoots.forEach(function (root) { if (root.dataset.wfShopView === "request") renderInquiryPending(root); });
    initialRead();
    if (global.BroadcastChannel) { channel = new BroadcastChannel("wf-commerce-" + (new URL(endpoint, global.location.href).searchParams.get("channel") || "production")); channel.onmessage = function (event) { (event.data === "auth-change" ? authChanged(false) : localMode && !guestPageView() ? Promise.resolve() : document.hidden ? Promise.resolve() : request("state", {}, false)).catch(function () {}); }; }
    global.addEventListener("focus", function () { if ((!localMode || guestPageView()) && !busy && !refreshingAuth && (!lastStateAt || Date.now() - lastStateAt >= 15000)) request("state", {}, false).then(function () { return synchronizeLocal(); }).catch(function () {}); });
  }
  global.ElastycCommerce = { scan: scan, mount: mount, applyOffers: applyOffers, actionFor: actionFor, url: linkTo, authChanged: authChanged };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan); else scan();
})(window);
