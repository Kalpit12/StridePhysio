# Stride Physiotherapy — website

Website for **Stride Physiotherapy**, Hookwood Square, Brookside Grove, Nairobi.
*Rebuild. Recharge. Return stronger.*

A static, single-page site. There is no build step and no backend: every enquiry opens WhatsApp (+254 741 254477) with a pre-filled message.

## What's on the page

- Hero with the clinic photo, rotating logo badge and live "open now" status (Nairobi time)
- Services: all 9 services, each with an "Ask about this" WhatsApp link
- "Where does it hurt?" interactive 3D body map (three.js)
- Our approach, with the clinic reel
- Team: Hiral Maru and Khushali Vaya
- Booking form that writes the WhatsApp message, opening hours, address and directions
- Light and dark themes, responsive down to 360px

## Run locally

The page loads its own files with `fetch` and ES modules, so it needs a local server rather than opening the file directly:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Deploy

Any static host works. On Vercel: import this repository, choose **Other** as the framework preset, and leave the build command empty.

## Editing common details

All in `index.html`:

| What | Where |
| --- | --- |
| WhatsApp number | `const WA='254741254477'` in the main script |
| Opening hours | "Opening hours" table, plus the `hours` logic in the main script |
| Services | the `S` array in the main script |
| Body-map conditions | the `A` array in the main script |
| Team bios | the `#team` section |

Body-map hotspot positions are set in `ANCHORS` in `body3d.js`.

## Project structure

```
index.html            page, styles and main script
body3d.js             3D body map
assets/               photos, logo, clinic reel, 3D model
vendor/               three.js r170 (MIT) and the loaders the body map uses
```

## Credits

- 3D model: "3D Male Base Mesh" by orange-juice-games, CC0 (public domain), via [BoQsc/Godot-Male-Base-Mesh](https://github.com/BoQsc/Godot-Male-Base-Mesh). It's stored in `assets/body.json` as a base64-encoded GLB.
- [three.js](https://threejs.org), MIT licence.
- Fonts: Cinzel, Cormorant Garamond and Manrope, from Google Fonts.
- Photos, logo and video © Stride Physiotherapy.
