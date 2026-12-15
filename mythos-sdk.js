/*! Mythos mini-app SDK v1 — https://mythossleuth.com/developers/docs
 * Load it in your app's index.html:   <script src="/sdk/v1.js"></script>   (served by the app sandbox)
 * Your app runs in a sandboxed iframe with no network access; everything goes through this bridge to Mythos,
 * which checks the permissions ("scopes") the community owner approved and each member consented to.
 */
(function (root) {
  'use strict';
  var pending = {}; var seq = 0; var handlers = {}; var context = null; var readyWaiters = [];
  function send(msg) { root.parent.postMessage(Object.assign({ mythos: 1 }, msg), '*'); }
  function call(method, params) {
    return new Promise(function (resolve, reject) {
      var id = 'r' + (++seq) + '-' + Math.random().toString(36).slice(2, 8);
      pending[id] = { resolve: resolve, reject: reject };
      send({ id: id, method: method, params: params || {} });
      setTimeout(function () { if (pending[id]) { delete pending[id]; reject(new Error('Mythos did not answer ' + method)); } }, 15000);
    });
  }
  function emit(event, data) { (handlers[event] || []).slice().forEach(function (fn) { try { fn(data); } catch (e) { console.error(e); } }); }
  root.addEventListener('message', function (e) {
    if (e.source !== root.parent) return; // only the host page may talk to the app
    var m = e.data; if (!m || m.mythos !== 1) return;
    if (m.id && pending[m.id]) { var p = pending[m.id]; delete pending[m.id]; if (m.error) p.reject(new Error(m.error)); else p.resolve(m.result); return; }
    if (m.event === 'context') { context = m.data; readyWaiters.splice(0).forEach(function (fn) { fn(context); }); }
    if (m.event) emit(m.event, m.data);
  });
  var Mythos = {
    version: 1,
    /** Resolves with { app, install, community, channel, surface, viewer, scopes } once Mythos has connected. */
    ready: function () { return context ? Promise.resolve(context) : new Promise(function (r) { readyWaiters.push(r); send({ hello: 1 }); }); },
    get context() { return context; },
    /** Listen to events: 'realtime' (messages from other people using the app here), 'context' (updated context). */
    on: function (event, fn) { (handlers[event] = handlers[event] || []).push(fn); return function () { handlers[event] = (handlers[event] || []).filter(function (f) { return f !== fn; }); }; },
    storage: {
      /** scope 'shared' (everyone using this install, default) or 'user' (only the current member). Needs the "storage" scope. */
      get: function (key, opts) { return call('storage.get', { key: key, scope: (opts && opts.scope) || 'shared' }); },
      set: function (key, value, opts) { return call('storage.set', { key: key, value: value, scope: (opts && opts.scope) || 'shared' }); },
      delete: function (key, opts) { return call('storage.delete', { key: key, scope: (opts && opts.scope) || 'shared' }); },
      list: function (opts) { return call('storage.list', { scope: (opts && opts.scope) || 'shared', prefix: (opts && opts.prefix) || '' }); }
    },
    realtime: {
      /** Broadcast JSON to everyone with the app open in the same place. Needs the "realtime" scope. */
      send: function (data) { return call('realtime.send', { data: data }); },
      on: function (fn) { return Mythos.on('realtime', fn); }
    },
    /** Post a message to the channel as the current member, labelled with your app. Needs "chat:write" (members are asked once). */
    chat: { post: function (text) { return call('chat.post', { text: text }); } },
    /** Fair server-side dice, e.g. "2d20kh1+5". Needs the "dice" scope. */
    dice: { roll: function (expr, label) { return call('dice.roll', { expr: expr, label: label }); } },
    ui: {
      resize: function (height) { send({ ui: 'resize', height: Math.max(80, Math.min(2000, Math.round(height))) }); },
      toast: function (text) { send({ ui: 'toast', text: String(text).slice(0, 200) }); },
      /** Ask the member for consent to a scope the owner enabled (e.g. 'profile', 'chat:write', 'notifications'). */
      requestScope: function (scope) { return call('scope.request', { scope: scope }); },
      /** Full-screen (true) or back inline (false). */
      expand: function (on) { send({ ui: 'expand', on: on !== false }); },
      alert: function (text) { return call('ui.alert', { text: String(text).slice(0, 500) }); },
      /** Resolves true/false. */
      confirm: function (text) { return call('ui.confirm', { text: String(text).slice(0, 500) }); }
    },
    /** Signed launch data for your server (verify with your app's signing secret — see the docs). */
    get initData() { return context && context.initData; },
    /** The start parameter from a deep link or share card (e.g. a game room id). */
    get startParam() { return context && context.startParam; },
    /** Mythos colours, so your app matches the community. */
    get theme() { return context && context.theme; },
    /** A big button under your app, styled by Mythos (like Telegram's MainButton). */
    mainButton: {
      _s: { text: 'Continue', visible: false, enabled: true },
      _sync: function () { send({ ui: 'mainButton', state: this._s }); },
      setText: function (t) { this._s.text = String(t).slice(0, 40); this._sync(); return this; },
      show: function () { this._s.visible = true; this._sync(); return this; },
      hide: function () { this._s.visible = false; this._sync(); return this; },
      enable: function () { this._s.enabled = true; this._sync(); return this; },
      disable: function () { this._s.enabled = false; this._sync(); return this; },
      onClick: function (fn) { return Mythos.on('mainButton', fn); }
    },
    /** A back arrow in the app's header (for your in-app navigation). */
    backButton: {
      show: function () { send({ ui: 'backButton', visible: true }); }, hide: function () { send({ ui: 'backButton', visible: false }); },
      onClick: function (fn) { return Mythos.on('backButton', fn); }
    },
    /** 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' (vibrates on phones that support it). */
    haptic: function (type) { send({ ui: 'haptic', type: type || 'light' }); },
    /** Opens a link in a new tab after the member confirms (apps can't navigate Mythos itself). */
    openLink: function (url) { return call('ui.openLink', { url: String(url) }); },
    clipboard: { write: function (text) { return call('ui.clipboard', { text: String(text).slice(0, 5000) }); } },
    /** Post a card to the community chat that opens your app with a start parameter (deep link). */
    share: function (opts) { opts = opts || {}; return call('share', { text: opts.text || '', startParam: opts.startParam || '' }); },
    notifications: {
      /** Ask the member to allow notifications from your app (your server sends them via the Server API). */
      requestPermission: function () { return call('scope.request', { scope: 'notifications' }); }
    },
    payments: {
      /** Your products: [{ sku, title, description, price_cents, consumable }]. Needs the "payments" scope. */
      products: function () { return call('payments.products', {}); },
      /** What the current member owns: [{ sku, consumable, consumed, purchasedAt }]. */
      entitlements: function () { return call('payments.entitlements', {}); },
      /** Opens secure Stripe checkout (the member confirms). Listen for Mythos.on('payments') and re-check entitlements. */
      purchase: function (sku) { return call('payments.request', { sku: String(sku) }); }
    }
  };
  root.Mythos = Mythos;
  if (typeof module !== 'undefined' && module.exports) module.exports = Mythos;
})(typeof window !== 'undefined' ? window : this);
