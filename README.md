# QW 3D kitchen studio

An interactive 3D kitchen for client presentations. Walk or orbit around an L-shaped
kitchen with an island, hover a cabinet to open its drawers and doors and see the
organizers inside, then change the door style, finish, hardware, countertop and extras,
or remove cabinets, while the estimate updates live.

## Run it

Open `index.html` in a browser. There is no build step and no server.
The 3D engine (three.js) is bundled in `vendor/`, so the page also works offline;
only the web font is loaded from Google Fonts, with a system fallback.

## Presenting

| Action | How |
| --- | --- |
| Look around | Drag to rotate, scroll to zoom, right-drag (or Shift-drag) to pan, `W A S D` / arrow keys to move |
| Open a cabinet | Hover it. Click to keep it open and see its size and price |
| Walk through | **Walk** switches to eye level; drag to look, `W A S D` to walk |
| Guided tour | **Play tour** flies through the kitchen with captions |
| Change the design | Right-hand panel: door style, finish, hardware, countertop, extras |
| Remove or add back a cabinet | **Remove** on the cabinet card or in the cabinet list |
| Language | EN / TR switch, top right of the scene |

## Change prices, cabinets or copy

Everything a salesperson would edit is in `js/catalog.js`: cabinets, door styles,
finishes, hardware, countertops, extras, prices and all on-screen text (English and Turkish).

**All prices in the catalog are sample numbers.** Replace them with your price book.

    cabinet  = price x door-style mult x finish mult   (rounded to $5)
    hardware = handles x price each
    counter  = square feet x price per sq ft
    extras   = see "rates" and the "org" / "roll" amounts on each cabinet

## Files

    index.html         page layout and styles
    js/catalog.js      catalog, prices and copy
    js/app.js          3D scene, interaction, estimate
    vendor/            three.js r160 (MIT)
