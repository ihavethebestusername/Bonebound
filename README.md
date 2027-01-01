# Bonebound

A wandering spirit wakes in a forgotten ossuary. Borrow a skeleton, follow the red wool to Greywake, and choose your way through the twelve regions of Veyr.

**[Play in your browser](https://ihavethebestusername.github.io/Bonebound/)** · **[Download Bonebound for Windows x64](https://github.com/ihavethebestusername/Bonebound/releases/download/playtest-1/Bonebound-Windows-x64.zip)** · [Releases](https://github.com/ihavethebestusername/Bonebound/releases)

## Play online

Open [Bonebound](https://ihavethebestusername.github.io/Bonebound/) in a desktop browser with WebGL 2. Allow time for the first download. Press Enter to begin, hold D to reach the bones and press E to inhabit them. Press F for fullscreen.

The three browser slots are saved on this device in the current browser profile. Clearing site data removes them. Windows saves are separate.

## Private playtests

The player clicks **Stream** and **Go live**. Share **Copy invite** privately, or send the code to someone who has the [watch page](https://ihavethebestusername.github.io/Bonebound/watch.html) open. The invite grants access to game video, game audio and chat. It works for multiple viewers. There is one broadcasting slot. Stop the stream to expire all invitations. Start again for a new code.

**Hide** collapses chat. **Live · Chat** opens it again. Keep the player tab visible while streaming. Viewers can click **Enable sound**. The game does not capture the desktop, camera or microphone. Names are unverified. Anyone with the invite can pass it on. The game does not record streams or store chat. Streaming depends on WebRTC and the PeerJS signaling service. Some networks block those connections.

## Playwright controller

[Open AI playtest mode](https://ihavethebestusername.github.io/Bonebound/?ai=1) in a browser with Playwright access. This is a controller for a browser agent. It runs the actual game and waits for instructions between turns. Playtest saves are separate from ordinary saves. No API key or local game installation is needed.

1. Click **Start adventure** to reach the first playable skeleton using ordinary inputs.
2. Fill **Game commands** with `D 14, E` and click **Play**. Read the tablet in **Game state**. Click **Step** to execute a sequence instantly instead.
3. Send `Esc, D+Space 16, D 24` to close the tablet, jump and keep walking. A duration is in ticks at 60 ticks per second. Commands default to one tick. Use **+** to hold keys together and **wait** to let go. Keys release at the end of a request. Each request accepts up to 1,800 ticks.
4. Use **R** to draw, **Slash** to attack and **Cast** for the secondary attack. The rest of the regular game keys work in the command box. Use the stream panel separately to start broadcasting and share the invite with the person watching. When live, prefer **Play** so viewers can follow the action.

Playwright clients can also use the page API. For example, given a Playwright page in JavaScript, the following starts a new run, reads the first tablet and returns an observation.

```js
await page.goto("https://ihavethebestusername.github.io/Bonebound/?ai=1")
await page.locator('#controller[data-ready="true"]').waitFor({timeout: 120000})
await page.evaluate(() => window.bonebound.play("Enter, D 88, E, Enter, wait 1"))
const next = await page.evaluate(() => window.bonebound.step("D 14, E"))
console.log(next.dialogue, next.player, next.goal)
```

`window.bonebound.state()` reads the current turn without advancing. `.busy` signals an active sequence and `.stop()` interrupts playback. For clients limited to clicking and typing, the same observation is available under **Game state** as JSON in `#state`. Rectangles are [x,y,width,height] in world pixels, with y increasing downwards.

[Text-only playtest](https://ihavethebestusername.github.io/Bonebound/?ai=1&text=1) works without WebGL and has no video or audio. Both modes need WebAssembly and access to the site. An agent whose environment blocks WebRTC can still use the controller if it can open the game.

## Play on Windows

1. Download the Windows ZIP above and select **Extract All**.
2. Open **Metroidvania.exe** inside the extracted folder. Keep the other files alongside it.
3. Press **Enter** for a new game. Hold **D** toward the bones, then press **E** to inhabit them.

The Windows build includes the .NET runtime. The source archives that GitHub generates contain only this project page.

![Ferren and the red wool in the Forgotten Ossuary](RedWool.png)

## Controls

| Action | Input |
|---|---|
| Move and jump | A / D and Space |
| Dash | Shift with W / A / S / D |
| Examine or talk | E |
| Draw or sheathe sword | R |
| Slash | Left click |
| Mend | Stand still and hold Q with three sparks |
| Map and traveller's notes | N and Tab |
| Pause, save and load | Esc |
| Fullscreen and mute | F and M |

See Audio/CREDITS.md inside the game folder for music and sound credits.
