# D.S. Sanitary walkthrough

Open the repository’s **index.html** in a current WebGL 2 browser. The app works offline. It uses the same 84 catalogue entries, the original room furniture and the existing full-size inspection viewer. No setup or account is needed.

## In the showroom

- Choose **360° House Walkthrough** or use **Walk 360°** from Room Designer. Use the room menu for a direct jump. The **Guided views** button still opens the original tour.
- Press W and S to move forward and back, A and D to move sideways, and Q and E to turn. Arrow keys, drag, the on-screen joystick and pinch zoom also work. Shift speeds up walking. Drag up or down to see the ceiling or the floor.
- Face the open entrance and go straight through the gate into the hall. The flight is on the right. Approach the foot of the stairs, face the steps and continue forward to climb. At the top turn left for the lounge or right for the bathroom. **Enter house** and **Walk upstairs** also follow the route for you.
- **Design** opens finishes for the current area. Select a surface and a tile. Use the magnifier for the original catalogue surface inspector. **Wall design** includes strips, two tiles with a border, paint and half-height tiling. **Furniture** adjusts the featured item in supported rooms.
- **My room** uses independent dimensions in feet and keeps the architectural walkthrough intact. Use **My photo** to load a local photo, select Wall or Floor and drag the four corners to fit each plane. Toggle the original to compare. The photo stays in browser memory. Switch between day and night lighting with the sun or moon button.
- **Save view** saves a PNG. The camera renders at 3840 × 2160. Photo overlays use the source dimensions up to 2304 pixels on the long side. The 3D surface detail and photo perspective are simulations. Check physical samples and measurements before ordering.

### Applying a tile set

Choose a set in **Tiles**. The wall uses all its catalogue prints in one layout, including both highlights when present. Indoor sets with a linked floor apply that floor automatically. Other sets keep your floor. You can still pick a different floor afterwards. To use just one print, select its name below **Full set**. Click **Full set** again to restore the layout and its matching floor. For an independent accent or border, use **Wall design**.

In **My photo**, a paired set also enables the floor plane. Adjust each surface using the four orange handles. In the original Room Designer, one undo restores both previous surfaces together.

## Development

Edit this directory and run the following commands at the repository root with Node 22 or newer.

```sh
node tour/build.mjs
node --test tour/movement.test.mjs
node tour/browser.mjs
```

The browser test launches a disposable local Chrome profile using the DevTools pipe. Set CHROME_BIN to the browser executable if necessary. No npm dependencies are needed. The source modules share a closure inside the designer. The builder removes its previous marked sections, embeds the current modules, validates JavaScript syntax and checks that removing those additions recovers the original input exactly. Commit the regenerated index.html alongside source updates. Customer photos and per-session preferences are never embedded in the build.
