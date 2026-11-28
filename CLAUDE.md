# Jacob's Zombie Survival - project guide

A side-scrolling zombie shooter for Jacob and his friends. Plain HTML5 canvas + JavaScript, **no build step, no dependencies**: every picture and sound is made in code. It runs by double-clicking `index.html`, and on phones/tablets/computers over home Wi-Fi via `share-on-network.command`. The README is the player-facing guide (levels, zombies, weapons, armor, controls, Wi-Fi) and lists what each file does.

## Rules the owner cares about
- **Keep all three places up to date** (the owner asked for this on 2026-11-15): this folder on the Mac, the Claude Artifact, and GitHub (which also updates the public web page). After each finished and tested change: rebuild and publish the Artifact, then commit and `git push`, without asking first, and tell the owner it's done. Check that the three match (`git status` clean and HEAD = origin/main; the Artifact's published js files byte-for-byte the same as `js/`). End commit messages with the Co-Authored-By line from the system reminder.
  - This folder is a git repo, uploaded to the owner's public GitHub repo https://github.com/marknakasone85/Jacobs-Zombie-Survival.
  - Before every push, scan the changes for private details (Wi-Fi addresses, emails, names): the repo is public.
  - Commits use GitHub's private noreply address, set in this repo's git config. Never put the owner's Gmail in a commit: the repo is public.
  - `git push` signs in through the GitHub CLI (`gh`, account marknakasone85), set up in this repo's `.git/config`. If GitHub says it isn't signed in, run `gh auth login --hostname github.com --git-protocol https --web </dev/null` in a Terminal tab. It shows a one-time code for the owner to enter at github.com/login/device within 15 minutes.
- **License:** MIT (`LICENSE`, copyright Mark A. Nakasone). The owner chose it on 2026-11-07 because they want the game free to share, with the no-warranty protection.
- **Keep it easy to deploy:** no build tools, no npm, no backend beyond `tools/share_server.py`.
- **Security of the home-network share:** the server only serves `/index.html`, `/css/` and `/js/` (no hidden files like `.git`, no `tools/`, no folder listings), only this computer can host, joining needs the 4-digit code, and it switches off after 3 hours. Keep it that way.
  - Addresses are decoded once in `game_file()`. Never hand an undecoded path to `translate_path`, which decodes again: `/js/%252e%252e/%252egit/config` used to serve the whole folder. Only IP addresses and home names (localhost, *.local ...) get answers (`host_ok`, against DNS rebinding).
  - Look-ups by a name a guest sends (`WMAP`, `ARMOR_MAP`) have no prototype, so "constructor" or "__proto__" find nothing. Keep any new look-up table the same way, and pass guest names through `plainName()` (netgame.js): an array like `["minigun"]` would still find "minigun".
  - Limits added after a security review (2026-11-28), each tested by an attack script: a negative or too-big `Content-Length` gets 413 (it used to mean "read without limit"); devices other than this computer may send at most 8 KB (`GUEST_MAX_BODY`) and 60 messages a second (`GUEST_RATE`, 429 after a burst of 120; real play sends about 15); idle connections close after 20 s (`timeout`; the event stream pings every 10 s); one device may keep 24 connections (`ShareServer.verify_request`, this computer unlimited); the server asks macOS for more than 256 open files; after 100 wrong join codes from all devices together (`WRONG_CODE_BUDGET`) joining closes until the host presses HOST A GAME (new code), and the host sees a toast (`codeLocked`).
  - A guest's screen must never freeze on a strange message: `loop()` always schedules the next frame (`finally`), and snapshot fields are range-checked (the map's `mp`).
  - The `zombie-artifact-preview` test server is `tools/dev_server.py`: the whole folder, but only on 127.0.0.1, only for the names localhost/127.0.0.1, and never hidden files (.git, .claude).
- The owner adds requirements as they go; new requests usually extend the game rather than replace it. Never remove levels.

## How the owner plays
- Never write the family's real Wi-Fi address or network name in these files (the repo is public). Use `127.0.0.1` or `<wifi-network-address>`.
- Shares with `share-on-network.command` (port 8010). Host: `http://localhost:8010` -> WI-FI -> HOST A GAME. Friends: `http://<wifi-network-address>:8010`, 2-4 players, including iPhones.
- **Only one window may host.** A second HOST press stops the first window (it used to fight over the game and kick everyone). Don't host in the app's browser pane while the family hosts in their own browser.

## The Claude Artifact
- Published at https://claude.ai/artifact/TEJW7sM1nCrghUcRUBMBfJ ("Zombie Survival"), like Matthew-SurviveBob's "Survive Bob". It is private until the owner shares it.
- It is `artifact.html` plus the `js/` files. The page holds `css/style.css` and its fonts itself, because an Artifact can't load font files. `artifact.html` is made from `index.html` by `python3 tools/make_artifact.py`, which also prints the `files` list to publish. Both made pages are in `.gitignore`.
- To update after a change: run the script, then publish `artifact.html` with that `files` list and `url` set to the link above. Read the artifact first in a new conversation, or the publish is refused.
- In the Artifact there is no WI-FI button (it can't reach the share server). The last publish removed the old `css/style.css` file with `"css/style.css": null`, and `confirm()`/`alert()` don't work, so ask "are you sure?" on the page itself, like the two-press Reset button. Saves are per browser and separate from the home copy.
- Test it first with `zombie-artifact-preview` in `.claude/launch.json` (127.0.0.1:8782/artifact-preview.html, which looks like the published page). That server shows the whole folder, so it only listens on this computer; stop it after testing.

## The public web page (GitHub Pages)
- https://marknakasone85.github.io/Jacobs-Zombie-Survival/ is served by GitHub Pages straight from `main` (the whole repo, with `.nojekyll` so GitHub serves the files as they are). Every `git push` updates it within a minute or two.
- No WI-FI button there: `Net.onPublicWebsite()` says any name that isn't an IP address or a home name (localhost, *.local ...) is a public website, the same rule as the share server's `host_ok`.
- Fonts come from `css/fonts` (SIL Open Font License files next to them), not from Google, so the page contacts no other website. Keep it that way: no outside scripts, fonts, trackers or analytics.
- `index.html` has a Content-Security-Policy `<meta>` that enforces this. It lists `file:` so double-clicking `index.html` still works (Safari gives file pages no 'self'), `blob:` for the Wi-Fi background timer (a Worker) and `data:` for the icons drawn in code. A new kind of file or connection must be added there or the browser blocks it. `make_artifact.py` leaves it out of the Artifact (it only copies the title, stylesheet links and body).
- Everything in the repo can be read on the page too (README, CLAUDE.md, tools), so never put private details in any tracked file.

## Home screen and offline (the public web page only)
- Added 2026-11-15 on the owner's request: the GitHub Pages game can go on a phone's home screen and works with no internet. `manifest.webmanifest` (name, landscape, full screen), `icons/` (drawn by `python3 tools/make_icons.py` with `tools/icon_art.js`: the game's own walker in front of the moon; `maskable-512` keeps it inside Android's circle) and `sw.js` (the offline helper).
- `setupApp()` at the end of `js/game.js` adds the manifest and icon links and registers `sw.js`, but only on https + `Net.onPublicWebsite()` + not inside a frame. So nothing happens in the Artifact or on itch.io (both frames), on the Wi-Fi share (http, and it only serves index.html, css/ and js/, keep it that way) or in a double-clicked copy. The links are not in `index.html` because `make_artifact.py` copies every `<link>` in the head, and the share server would answer them with 404s.
- `sw.js` gets every file fresh online (`cache: 'no-cache'`, so updates arrive at once and old and new files never mix) and keeps the copy for offline. It reads its file list from `index.html` (css/ and js/ links) and `css/style.css` (fonts), so new js files are kept automatically. A new kind of file outside css/, js/ and icons/ must be added to `gameFiles()`.
- The CSP already allows this (manifest under `default-src 'self'`, the worker under `worker-src 'self'`). An iPhone home-screen app keeps its own save, separate from Safari's.
- Testing: the `zombie-survival` server doesn't serve `sw.js`, so use `zombie-artifact-preview` (8782, the whole folder, this computer only). Run the body of `setupApp()` by hand, check `caches.open('zombie-survival')`, stop the server and reload: the game must still start. Afterwards unregister the helper and `caches.delete('zombie-survival')`, because it stays in the pane's browser.

## Sound on phones
- Phones and tablets (`(pointer: coarse)`) get a lighter mix in `js/audio.js` (`PHONE`). Deep booms are filtered out before the limiter: the speaker can't play them, but the limiter still ducked everything after each shot, and the owner heard the sound "pulse" on a phone. Phones also get a shorter reverb, no oversampling, 3 zombie voices and a budget of new sounds (`busy()`).
- Every sound's mixer (`bus()`) is unplugged after `life` seconds (3.5 s, longer than any sound), or phones pile them up and the sound breaks up as a fight goes on. A new sound longer than about 3 s needs a bigger `life`. Loops unplug their own bus.
- `Sound.stats()` shows the phone mix, the mixers still plugged in, voices and limiter squash (dB) for testing. In the pane, the mobile preset turns on the phone mix (reload after resizing), and a real click is needed before sound starts.

## Guns, bosses and the kill counter
- Everyone starts with the 9mm Pistol (`pistol`, price 0 = the starter that can't be sold). Older saves keep their shotgun; the save code always adds the pistol.
- Melee, cheap to deadly (2026-11-28, the owner's wish for "diversity of types" without overcomplicating): Baseball Bat 25 (24, huge knockback, `homeRun` text), Sword 80 (40), Fire Axe 150 (80), War Hammer 250 (130, shockwave `quakeDmg` 0.5), Laser Sword 500 (110, reach 150, `cuts` riot shields). A swing hits every zombie in reach in front (`meleeSwing`); `slash`/`spark` are its colours.
- 2026-11-28 (the owner asked): the Bolt-Action Rifle (`bolt`, 200, 150 damage through 4) came in, and the old 200-coin Sniper became the Anti-Materiel Rifle at 400 (same id `sniper`, same stats, so saves keep it). Selling refunds the current price, so someone who bought it at 200 gets 400 back once. Guns are listed by price in `WEAPONS`; Wi-Fi sends guns by their place in that list, which is fine because everyone loads the same files.
- Every level has a boss in its last wave. The newer ones (`mower`, `ratking`, `yeti`, `kingbloat`) are drawn in `js/bosses.js`; their stats are in `ZTYPES`. Things bosses throw are `G.shots` (snapshot `es`).
- The kill counter is `G.run.kills` out of `G.killGoal`, set at every `startWave` from `waveSize()`. A boss that releases zombies when it dies lists how many in `minis`, so the total is right from the start. Anything new that spawns zombies outside the wave queue must be counted the same way. Guests get both numbers in the snapshot (`kc`).

## The vehicle levels and the ending
- `vehicle: 'truck'` (Highway Escape), `'heli'` (Sky Escape) or `'boat'` (River Escape) puts every player in one (`js/vehicles.js`): `p.veh` = 'truck', 'heli' or 'boat', `p.vface` = which way it faces, and `p.facing` = which way the rider aims. `makePlayer` calls `enterVehicle`. Walking is `walk()`, driving is `driveTruck()`, `driveBoat()` and flying is `flyHeli()`; all are called from `updatePlayer`. Where the rider stands is `RIDE`.
- Bites on a truck or boat (2026-11-28, the owner found the truck "bounced" on every hit): `hurtPlayer` gives them `VEHICLE_HIT` (60%) of the damage and calls `rocked()` (a small push and a wobble, `p.rock`) instead of throwing them into the air. `bossStomp` doesn't launch them either. The helicopter still gets knocked about (the owner likes it as it is).
- Levels are saved by number (`save.unlocked`, `save.beaten`). New York City and Sky Escape (lv 2), then Sewer Escape (lv 3), were put in before Highway Escape, Zombie Beach and the Shopping Mall (lv 4) after the Zoo, and River Escape (lv 5) before Highway Escape, so `loadSave` moves old saves (`save.lv`). Put any new level before the last one, and move saves the same way (raise `lv`). To open every level in one browser for testing: `save.unlocked = LEVELS.length; writeSave(); location.reload()`. `shoulder()` and grenade throws start from the truck bed. Guests get `vface` as the last item of each player in the snapshot.
- A level with `finale: true` (Highway Escape) has a twist after its last wave: `startFinale()` in `js/finale.js` ("IT'S NOT OVER!", a flood with giant bosses that keeps coming until `FIN.floodEnd`, two jet passes with bombs, the stealth bomber, three heavy bombers, then gunships), and only then `waveCleared()`. The times are in `FIN`. Everything in the sky comes from `G.finale` (t, x, jx, bx, hx, gx, endT, slow) and the clock, so guests get just those (snapshot `fn`). `bombList(F)` lists every bomb (about 120).
- Slow motion: `startSlowMo(seconds)` (real seconds); `step()` runs the world at `dt * slowMo(dt)` and guests use `G.finale.slow`. Only the finale uses it so far. Players can't drop below 1 health while `G.finale` is set. When testing by jumping `G.finale.t` ahead, also set `boomed`/`dropped` to `bombList(F).length`, or all the bombs go off at once.
- Phones: `bus()` mixers live 2.6 s (3.5 on computers) and `bigboom` plays at most every 0.3 s (0.07 s on computers), because the bomb runs make dozens of booms a second.
- The last level ends with `startRescue()` (`js/rescue.js`, state `'rescue'`, 11.5 s), then `showWin()`. Guests get `rs` = [time, x]. A new last level should still end this way. The level list shows a "THE END: Rescue!" card once the last level is beaten.
- Bullet kinds `gl` (Grenade Launcher: lobbed, bounces once; `lobAim` arcs auto-aim) and `hrocket` (Quad Rocket System: goes through `pierce` zombies, then `explode` with `blast` damage). New kinds go at the end of `BULLET_KINDS` (netgame.js).

## Version 1.0 (2026-11-28) and Part 2
- This is the first edition, **Version 1.0** (`VERSION` in js/util.js, shown on the title screen and in the credits). Releases: raise `VERSION`, run `python3 tools/make_release.py` (dist/, gitignored: only the game, the Wi-Fi share, README and LICENSE), then `gh release create v<version> dist/....zip`, after the commit is pushed. Look inside the ZIP for private details first.
- **Part 2 is a new game** (a fortress survival game) with its own local folder, its own GitHub repo and its own page (the owner decided on 2026-11-28). Don't build it in this folder. This game's end credits say "Part 2 is coming".
- End credits (`js/credits.js`): state `'credits'` after the rescue, `G.credT`, any key/tap/fresh controller press skips (host only), then `showWin()`. Wi-Fi: snapshot `cr`. New levels and bosses show up in the credits by themselves (from `LEVELS`).
- Save codes (`Move my progress` on the title screen, js/game.js): `ZS1-` + base64 of the save. A pasted code is someone else's text: it goes through `loadSave(obj)` and then `cleanProfile` (the same checks as a Wi-Fi friend's save), and loading asks "press again" on the page. Text boxes don't send keys to the game.

## The escape map between levels (`js/escape.js`)
- Added 2026-11-28 (the owner: "a map of your escape... a little more story"; the levels themselves must not change). After every beaten level but the last, `afterClear` calls `startEscapeMap(i)`: state `'map'`, `G.mapT`, `G.mapFrom`. `render()` draws only the map in that state. It ends with any key, click or tap (after `MAP_SKIP`), a fresh controller press (a button still held from the fight doesn't count), or by itself after `MAP_TIME`, then opens the shop as before.
- `ESCAPE_STOPS` has each level by name: where it is on the map, its ink picture, how you travel on (`go`: walk truck plane boat bus heli) and the story line shown when you leave it. **A new level needs a line there**, or the map is skipped for it. The paper, land, sea and scenery are drawn once (`mapBase`).
- Wi-Fi: the host sends `mp` = [mapT, mapFrom]; guests draw the same map, and only the host can go on.

## River Escape and the boat (`js/river.js`)
- Level 16 (before Highway Escape). `water: true` = the zombies wade: the theme's front layer draws the river over the bottom `WATER` (34) pixels of everything, so nothing's hit area changed. Zombies wade at 80% speed. Little ones (rats, crabs, snakes, dogs) would vanish under the water, so the level doesn't use them.
- Boats (`BOAT`, `driveBoat`, `drawBoat`) glide on when you let go, hop with Jump and splash down (`splash()`), never land on platforms (docks, rafts and wrecks are for the zombies), and ram wading zombies through `ramZombies`.
- Boss `catfish` (Old Whiskers): body `catfish` (`drawCatfish`), hops through `rooHop` (it's in the hop lists in `updateZombies`), lands with `bossStomp` + a splash, and spits `junk`.

## More creatures and maps (`js/creatures.js`, `js/beachmall.js`)
- Penguin (Frozen Forest), snake (Desert), spider (Graveyard) were added in place of walkers; crab, gull, mannequin and the bosses `capcrab` and `mascot` belong to Zombie Beach and the Shopping Mall.
- `T.lunge = [wind-up, lunge time, speed, range]` makes anything charge through `sheepCharge` (penguins slide, snakes strike, Captain Crab scuttles). `T.hop`/`T.hopGap` make it hop through `rooHop` (the mascot). `T.scuttle` = bursts of speed.
- Spiders (`T.drops`) start high near a player and come down at `SPIDER_DROP` (`z.dropping`, pose 3 = draw the thread). Mannequins (`T.statue`) stand still (pose 3, blank face) while any player faces them within 700 px.

## Zombies with tricks and sewer creatures (`js/specials.js`, `js/sewer.js`)
- Bomb Carrier (`bombie`, not "bomber": the finale already has `drawBomber`, `drawBomb` and `bombBoom`), Junk Thrower (`thrower`, throws `brick`/`can`/`boot` through `bossThrowAI`), Riot Zombie (`riot`, `T.shield`), Screamer (`screamer`, sets `z.rage` on zombies nearby). Sewer creatures: `rat`, `bat`, `croc` (drawn as a small gator), `slime` and `blob`; boss `sludge`. They are in the Sewer level and sprinkled into Downtown, Army Base, Carnival, NYC, Sky Escape and Highway (in place of some walkers, so those totals didn't change).
- Splitting: `T.minis` + `T.mini` (what comes out). `brood(type)` counts a zombie plus everything that pops out of it, and the kill counter (`waveSize`, the finale's queue cut) uses it. A new zombie that spawns others must be counted the same way.
- The shield: `hurtZombie` returns true when the shield stopped a hit from the front (`kx` against `z.facing`); bullets then stop. Blasts, lasers and truck rams set `G.noShield` and go round it. `blastZombies` loops over a copy of `G.zombies`, so blobs born in a blast aren't hit by it too.
- A bomb goes off `BOMB.delay` after its carrier dies (`z.boomT`, in the dead branch of `updateZombies`), so bombs set each other off one by one. When it was the last zombie of the wave, the wave is already 'cleared' and the blast can't hurt players.
- Wi-Fi: zombies carry the shield left (index 21, 0..1) and rage (22). Pose 1 = fuse lit / winding up a throw / screaming.

## Barrels
- `js/barrels.js`: the barrels on each map (`barrels: [[kind, x]]` in `js/levels.js`). Every explosion calls `blastBarrels()` (grenades, rockets, bolts, bloaters, barrels), so add it to any new explosion. Bullets, lasers and melee call `hitBarrel()`.
- Wi-Fi guests get barrels in the snapshot (`ba`), puddle kinds (`po`) and two zombie flags (stuck in slime, shocked). Lightning is a `zap` particle, so it reaches guests like other effects. `BARRELS` and `GOO_COLS` have no prototype.
- The city's burning barrels in the background are scenery (`drawFireBarrel`), not barrels you can shoot.
- Two functions with the same name in different files don't cause an error: the later one silently wins. That is how the desert's small tumbleweeds vanished in the controllers update. Search for a name before adding a function.

## Game controllers
- `js/gamepad.js` turns controller buttons into pretend keys (`pad0:jump` ...) that are listed in `CONTROLS` (`js/util.js`), so they reach every place keys do, Wi-Fi guests included. Start calls `onKey('p')`. Two players with one controller: it is P2's.
- Test with a fake `navigator.getGamepads = () => [pad]` (buttons with `pressed`/`value`, `axes`), then `pollPads()` and `step()`.

## Testing
- The app's browser pane: `.claude/launch.json` has `zombie-survival` (local only, port 8781), `zombie-survival-wifi` (port 8010) and `zombie-artifact-preview` (port 8782).
- The app may stop a server it started (the Wi-Fi share once stopped mid-session), so check `preview_list` before telling the owner a link still works.
- A hidden pane doesn't animate: drive the game with `step(dt)` from the page, or `startHostTicker()`.
- Several Wi-Fi players in one browser: give each its own origin (`localhost`, `127.0.0.1`, the Mac's Wi-Fi address, `zombie.localhost`) so their saves don't mix, and call `startHostTicker()` on each guest.
- Tests change the save (`localStorage` key `jacob-zombie-survival.v1`): back it up first and put it back afterwards, on every origin you used. Set the page's in-memory `save` too (`Object.assign(save, ...)`) before reloading, or the page writes the test save back.
- When the app window isn't open, pane screenshots don't refresh. Take pictures with headless Chrome instead (`--headless=new --screenshot`, its own `--user-data-dir` in the scratchpad) of a scratch copy of `index.html` with a `<base href>` to this folder and the CSP line removed, plus a small script that sets up the scene with `startLevel`, `spawnZombie` and `step`.
- Republishing the Artifact may be refused until you read the changed files with the Artifact tool (`action: read`, `paths`).

## README pictures
- The README shows eleven pictures from `screenshots/` (1280x720 JPEG, about 150 KB each; the owner asked for them on 2026-11-14; River Escape and the escape map came on 2026-11-28). `python3 tools/take_screenshots.py [scene ...]` retakes them: headless Chrome at 2x with a fresh temporary profile (no saves touched), then macOS `sips`. The scenes are in `tools/screenshot_scenes.js`, and `scene,seconds` tries another moment.
- Zombies move a little differently every run: look at a picture before committing it, and take a few to pick the best. The air strike waits on `G.finale.t`, not on real seconds (slow motion makes them differ).
- The scenes start levels by number (`startLevel(16)` = Highway Escape, `#map,14` = the map after level 15): change them when levels move. Retake a picture when its level, the HUD or the shop changes a lot.
