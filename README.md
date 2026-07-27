# ECHO — a message, held in time

A single-page time capsule. Write a note to your future self, choose the day it
opens, seal it in light, and let it wait in a vault of glass objects until its
moment arrives.

Everything runs in the browser. No build step, no dependencies, no server, no
network calls of any kind. Your capsules live in `localStorage` and never leave
the device.

---

## Run it

**Double-click `index.html`.** That is the whole procedure. There is nothing to
install and nothing to build.

From a terminal on Windows:

```bash
cmd.exe //c start index.html
```

It also works over HTTP if you would rather serve it — any static server will do,
but none is required, and the app deliberately makes no network requests either
way.

Tested in current Chrome / Edge. Firefox and Safari work too; `backdrop-filter`
support is what makes the glass read correctly.

---

## The experience

**Landing** — a live aurora rendered to canvas at one-seventh scale and blown up
through a CSS blur, drifting light motes with pointer parallax, film grain, and a
floating glass monolith with orbiting rings.

**Compose** — an editorial writing surface, five moods that re-tint the entire
application in real time, quick durations or a custom date, and an optional
image that is downscaled and re-encoded on-device before it is stored.

**Seal** — your lines of text collapse into a filament of light, glass grows
around it, two rings lock with a shockwave and a particle burst, a procedural
sigil is stamped into the shell, and the capsule departs for the vault.

**Vault** — capsules as 3D-tilting glass objects sorted by unlock date, each with
a live countdown, a progress track, and its own mood palette. Locked capsules
refuse to open and say how long is left. When a countdown reaches zero the card
blooms and announces itself.

**Open** — rings unlock and spin away, the shell splits, light floods out, and
the message is typed back into the world character by character. Click to skip
ahead. An attached image resolves out of blur once the text lands.

**Constellation** — every capsule becomes a star, placed on a golden-angle
spiral with the soonest to open at the heart of the sky. Stars brighten as their
day approaches and grow diffraction spikes once read. Shooting stars pass.

---

## Details worth knowing

- **Capsules stay shut.** A locked capsule's text is never handed to the UI, and
  it is stored XOR-obfuscated against a key derived from its id. This is a seal,
  not encryption — a determined person with devtools can open it early. That is
  a choice about tone, not a security claim.
- **Sigils are procedural.** Each capsule's mark is drawn from a hash of its id
  across a twelve-spoke, three-ring lattice, so a capsule always wears the same
  face. See `assets/js/sigil.js`.
- **Images are processed locally.** Anything you attach is drawn to a canvas,
  capped at 1280px on the long edge, and re-encoded as JPEG — stepping quality
  down until it fits the storage budget.
- **Reduced motion is real.** `prefers-reduced-motion` is honoured before the
  JavaScript even runs, and can be toggled by hand from the ⋮ menu. In calm mode
  the canvases render a single frame, the seal ceremony becomes a short
  dissolve, and the typewriter resolves instantly.
- **Keyboard.** `N` compose · `V` vault · `S` constellation · `H` home · `Esc`
  closes any overlay · `⌘/Ctrl + Enter` seals while composing · `←`/`→` moves
  between stars. Focusing a star reveals a visible chip rail over the canvas.
- **Your data is portable.** Export the vault to JSON and import it back from
  the ⋮ menu.
- **Try it quickly.** The composer offers a `60 seconds` duration so you can
  watch a capsule seal, count down, unlock, and open without waiting a year.

---

## Layout

```
index.html                 markup, icon sprite, templates
assets/css/tokens.css      colour, type scale, rhythm, easing, mood palettes
assets/css/base.css        reset, typography, controls, chrome
assets/css/atmosphere.css  aurora, motes, grain, vignette
assets/css/capsule.css     every capsule object: hero, card, forge, reveal
assets/css/screens.css     landing, composer, vault, constellation, letter
assets/css/motion.css      the reduced-motion policy
assets/js/util.js          dom, dates, spans, sealing, toasts, focus trap, tick
assets/js/store.js         localStorage persistence, sorting, import/export
assets/js/sigil.js         procedural per-capsule mark
assets/js/atmosphere.js    aurora + mote canvases
assets/js/constellation.js the star map
assets/js/composer.js      writing surface, mood, date, attachment
assets/js/vault.js         capsule cards, countdowns, filters
assets/js/seal.js          the sealing ceremony
assets/js/reveal.js        the opening sequence and typewriter
assets/js/app.js           routing, chrome, keyboard, boot
```

The `?v=` query on each asset is a cache-busting handle — bump it when you edit a
file and browsers will pick the change up immediately.
