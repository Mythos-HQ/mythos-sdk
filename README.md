# Mythos mini app SDK

The browser SDK that [Mythos](https://mythossleuth.com) mini apps use to talk to Mythos. Your app runs in a sandboxed iframe with no access to cookies or the member's account; every call goes through this bridge, and Mythos only allows what the community owner approved and each member agreed to.

You normally don't install this file. The sandbox serves it for you:

```html
<script src="/sdk/v1.js"></script>
```

This repository is the readable source of that file, so you can see exactly what it does.

```js
const ctx = await Mythos.ready();          // { app, install, community, channel, surface, viewer, ... }
await Mythos.storage.set('scores', { ann: 3 });
Mythos.realtime.on((data) => render(data));
const roll = await Mythos.dice.roll('1d20+5', 'Initiative');
```

- Full guide: [docs](https://github.com/Mythos-HQ/docs) · https://mythossleuth.com/developers/docs
- Start a new app: `npx create-mythos-app my-app`
- Security issues: see [SECURITY.md](https://github.com/Mythos-HQ/.github/blob/main/SECURITY.md). Please don't open public issues for them.

MIT licensed. Copyright (c) 2026 Sabien Brown (doing business as Mythos). "Mythos" and the Mythos emblem are trademarks of Sabien Brown and are not covered by the MIT licence.
