# Images

Original pixel art for Decodify: Signal Lost, one PNG per texture key.
`hero.png` (the red robot Courier: idle, 4 run frames, jump, fall, hurt) was
drawn by our team. The rest were rendered from the game's drawing code (`src/core/textures.ts`,
`src/core/signalTextures.ts`). `BootScene` loads every file listed in
`src/core/imageFiles.ts`. Strips (`hero`, `walker`, `sig-relay`, `sig-drone`)
are sliced into 32×32 frames.

Edit a PNG to restyle that sprite. Delete it and the game draws the texture in
code again.
