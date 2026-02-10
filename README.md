# Lightning Boost Widget

A press-and-hold button that sends sats via Lightning. Embeddable on any website with one script tag.

**Live demo:** [boost.maximumsats.com](https://boost.maximumsats.com)

## Quick Start

Add the script and a boost button to your HTML:

```html
<div data-boost data-ln-address="you@getalby.com"></div>
<script src="https://boost.maximumsats.com/boost-widget.js"></script>
```

Press and hold the button to charge up sats. Release to send.

## How It Works

1. User presses and holds the boost button
2. A counter ticks up — 1 sat per 200ms (configurable)
3. A fill bar shows progress toward the maximum
4. On release, the widget requests a Lightning invoice via the recipient's Lightning Address
5. Payment is sent through the user's WebLN provider (Alby, Zeus, etc.)

## Configuration

| Attribute | Description | Default |
|-----------|-------------|---------|
| `data-boost` | Required. Marks the element as a boost button. | — |
| `data-ln-address` | Lightning Address to pay (e.g. `you@getalby.com`) | — |
| `data-pubkey` | Node pubkey for keysend payments | — |
| `data-max` | Maximum sats per boost | `1000` |
| `data-rate` | Milliseconds per sat increment | `200` |
| `data-start` | Starting sats on press | `1` |

Use either `data-ln-address` or `data-pubkey`, not both.

## Payment Methods

**Lightning Address** — Fetches an LNURL-pay invoice from `/.well-known/lnurlp/` and pays via `webln.sendPayment()`.

**Keysend** — Sends directly to a node pubkey via `webln.keysend()`. No invoice needed.

## Features

- Press-and-hold interaction with visual fill bar
- Lightning Address and keysend support
- WebLN native (works with Alby, Zeus, and others)
- Zero dependencies, vanilla JavaScript
- Under 4KB, self-contained styles
- Touch-friendly (mobile support)
- Success/error states with auto-reset

## Self-Hosting

The widget is a single JavaScript file. Serve `boost-widget.js` from any static host, or deploy the Cloudflare Worker:

```bash
npx wrangler deploy
```

## Stack

- Vanilla JavaScript (no frameworks)
- Cloudflare Workers (demo page + CDN)
- WebLN for wallet interaction
- LNURL-pay for Lightning Address resolution
